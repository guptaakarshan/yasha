import mongoose from 'mongoose';
import { createHmac, randomBytes } from 'node:crypto';
import Order, { placementIndexFilter } from '../models/Order.js';
import CheckoutQuote from '../models/CheckoutQuote.js';
import Product from '../models/Product.js';
import Variant from '../models/Variant.js';
import Cart from '../models/Cart.js';
import StoreSettings from '../models/StoreSettings.js';
import { validateCart } from './shopping.js';
import { calculateQuote, checkoutEnvironment, digest, fail } from './checkoutPricing.js';

export const guestAccessMs = 30 * 24 * 60 * 60 * 1000;
export function guestOrderToken(order, guestHash) {
  return createHmac('sha256', process.env.ACCESS_TOKEN_SECRET)
    .update(JSON.stringify([order.orderNumber, guestHash])).digest('hex');
}

export async function transaction(work) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session), {
      readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' },
      readPreference: 'primary',
    });
  } catch (error) {
    if (error.code === 20 || error.code === 263) {
      fail(503, 'Order placement requires a transaction-capable MongoDB deployment', 'TransactionsUnavailable');
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

export async function changeStock(item, delta, orderNumber, session) {
  const constraints = delta < 0
    ? { available: true, archived: false, sellingPricePaise: item.sellingPricePaise,
        $expr: { $gte: [{ $subtract: ['$onHand', '$reserved'] }, -delta] } }
    : { onHand: { $lte: Number.MAX_SAFE_INTEGER - delta } };
  const updated = await Variant.updateOne({ variantId: item.variantId, ...constraints }, [{
    $set: {
      onHand: { $add: ['$onHand', delta] },
      __v: { $add: [{ $ifNull: ['$__v', 0] }, 1] },
      adjustments: { $concatArrays: [{ $ifNull: ['$adjustments', []] }, [{
        delta, at: new Date(), reason: { $literal: (delta < 0 ? 'Order placed ' : 'Order cancelled ') + orderNumber },
        resultingOnHand: { $add: ['$onHand', delta] },
      }]] },
    },
  }], { session });
  if (!updated.matchedCount) fail(409, 'Inventory changed. Review the current stock and try again.', 'InventoryChanged');
}

function identity(user, guestHash) {
  if (user) return 'user:' + user._id;
  if (!guestHash) fail(404, 'Quote not found');
  return 'guest:' + guestHash;
}

async function checkOrderIndexes() {
  await Order.init();
  let indexes;
  try {
    indexes = await Order.collection.indexes();
  } catch (error) {
    if (error.code !== 26) throw error;
    indexes = [];
  }
  const unique = (key, matches) => indexes.some(index =>
    index.unique && Object.keys(index.key).join(',') === key && matches(index));
  if (!unique('orderNumber', index => !index.sparse && !index.partialFilterExpression) ||
    !unique('quoteId', index => index.sparse && !index.partialFilterExpression) ||
    !unique('placementScope,idempotencyKey', index => {
      const filter = index.partialFilterExpression;
      return filter && Object.keys(filter).length === Object.keys(placementIndexFilter).length &&
        Object.keys(placementIndexFilter).every(field => filter[field]?.$type === placementIndexFilter[field].$type);
    })) fail(503, 'Required order indexes have not been provisioned', 'OrderIndexesUnavailable');
}

export async function placeOrder({ quoteId, idempotencyKey, cartRevision, user, guestHash }) {
  const placementScope = identity(user, guestHash);
  await checkOrderIndexes();
  const orderNumber = 'YN-' + randomBytes(12).toString('hex').toUpperCase();
  const findReplay = async (session = null) => {
    const byKey = await Order.findOne({ placementScope, idempotencyKey }).select('+guestAccessExpiresAt +guestAccessHash').session(session);
    if (byKey && byKey.quoteId !== quoteId) {
      fail(409, 'This checkout already has an order from another quote. Check your order confirmation.', 'IdempotencyConflict');
    }
    if (byKey) {
      if (byKey.snapshot.environment !== checkoutEnvironment()) fail(404, 'Quote not found');
      return byKey;
    }
    if (await Order.exists({ placementScope, quoteId }).session(session)) {
      fail(409, 'This quote already has an order. Retry with the original idempotency key.', 'QuoteAlreadyPlaced');
    }
    return null;
  };
  try {
    return await transaction(async session => {
      const replay = await findReplay(session);
      if (replay) return { order: replay, created: false };
      const quote = await CheckoutQuote.findOne({
        quoteId, user: user?._id ?? null, ...(!user && { guestHash }),
      }).session(session);
      if (!quote || quote.result.environment !== checkoutEnvironment()) fail(404, 'Quote not found');
      if (quote.expiresAt <= new Date()) fail(410, 'Quote expired. Generate a new quote.', 'QuoteExpired');

      const { result, fingerprint, settings } = await calculateQuote(quote.input, session);
      if (quote.expiresAt <= new Date()) fail(410, 'Quote expired. Generate a new quote.', 'QuoteExpired');
      if (fingerprint !== quote.fingerprint) fail(409, 'Prices or store rules changed. Generate a new quote.', 'QuoteChanged');
      const { cod } = settings;
      const total = result.totals.totalPaise;
      if (result.paymentMethod !== 'cod' || !cod.enabled || total < cod.minTotalPaise
        || (cod.maxTotalPaise != null && total > cod.maxTotalPaise)) {
        fail(422, 'Cash on Delivery is unavailable for this total or configuration', 'CodUnavailable');
      }

      let cart;
      if (user && cartRevision !== undefined) {
        cart = await Cart.findOne({ user: user._id, revision: cartRevision }).session(session);
        if (!cart) fail(409, 'Your cart changed. Review it before placing the order.', 'CartChanged');
        const current = await validateCart(cart.items.map(({ productId, variantId, qty }) => ({ productId, variantId, qty })), session);
        if (current.items.length !== result.items.length || !result.items.every(item =>
          current.items.some(line => line.variantId === item.variantId && line.productId === item.productId && line.qty === item.qty))) {
          fail(409, 'Your cart changed. Review it before placing the order.', 'CartChanged');
        }
      }

      // Write the same documents that policy, publication and stock edits update.
      // MongoDB retries a transaction that conflicts with those concurrent writes.
      await StoreSettings.updateOne({ _id: settings._id }, { $inc: { placementVersion: 1 } }, { session, timestamps: false });
      for (const id of [...new Set(result.items.map(item => item.productId))].sort()) {
        const product = await Product.updateOne({ id, status: 'published', catalogVersion: 2 },
          { $inc: { __v: 1 } }, { session, timestamps: false });
        if (!product.matchedCount) fail(409, 'A product is no longer available', 'InventoryChanged');
      }
      for (const item of [...result.items].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
        await changeStock(item, -item.qty, orderNumber, session);
      }

      if (cart) {
        const cleared = await Cart.updateOne({ _id: cart._id, revision: cartRevision },
          { $set: { items: [] }, $inc: { revision: 1 } }, { session });
        if (!cleared.matchedCount) fail(409, 'Your cart changed. Review it before placing the order.', 'CartChanged');
      }
      const { contact, shippingAddress, totals } = result;
      const [order] = await Order.create([{
        orderNumber, quoteId, placementScope, idempotencyKey, user: user?._id,
        guestAccessHash: user ? undefined : digest(guestOrderToken({ orderNumber }, guestHash)),
        guestAccessExpiresAt: user ? undefined : new Date(Date.now() + guestAccessMs),
        snapshot: { ...result, items: result.items.map(({ availableStock: _stock, ...item }) => item) },
        customer: { ...contact, address: { street: shippingAddress.addressLine1, city: shippingAddress.city,
          state: shippingAddress.state, pincode: shippingAddress.pinCode } },
        items: result.items.map(item => ({ ...item, price: item.sellingPricePaise / 100, subtotal: item.subtotalPaise / 100 })),
        pricing: { subtotal: totals.subtotalPaise / 100, shippingFee: totals.shippingPaise / 100,
          discount: totals.discountPaise / 100, total: total / 100 },
        status: 'confirmed', orderStatus: 'confirmed', fulfillmentStatus: 'unfulfilled',
        paymentMethod: 'cod', paymentStatus: 'pending', confirmationEmailStatus: 'pending', cartCleared: Boolean(cart),
        statusHistory: [{ at: new Date(), actor: user?._id, event: 'placed', orderStatus: 'confirmed',
          fulfillmentStatus: 'unfulfilled', paymentStatus: 'pending' }],
      }], { session });
      return { order, created: true };
    });
  } catch (error) {
    if (error.code === 11000 || error.hasErrorLabel?.('UnknownTransactionCommitResult')) {
      const replay = await findReplay();
      if (replay) return { order: replay, created: false };
    }
    throw error;
  }
}
