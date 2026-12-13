import { z } from 'zod';
import Order from '../models/Order.js';
import { digest, fail } from '../services/checkoutPricing.js';
import { changeStock, guestOrderToken, placeOrder, transaction } from '../services/orderPlacement.js';
import { sendOrderConfirmationEmail } from '../services/emailService.js';

const guestCookie = 'yasha_order_access';
const placementInput = z.object({ quoteId: z.string().uuid(), cartRevision: z.number().int().nonnegative().optional() }).strict();
const statusInput = z.object({ status: z.enum(['confirmed', 'processing', 'shipped', 'delivered', 'cancelled']) }).strict();
const collectionInput = z.object({ collectionReference: z.string().trim().min(1).max(120) }).strict();

function handle(work) {
  return async (req, res, next) => {
    try {
      await work(req, res);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ success: false, error: 'ValidationError', message: 'Check the order request',
          messages: error.issues.map(issue => issue.path.join('.') + ' ' + issue.message) });
      }
      if (error.checkoutCode) return res.status(error.status).json({ success: false, error: error.checkoutCode, message: error.message });
      next(error);
    }
  };
}

const data = (res, order, status = 200) => res.status(status).json({ success: true, data: publicOrder(order) });
function publicOrder(order) {
  const { _id, orderNumber, customer, items, pricing, snapshot, status, orderStatus, fulfillmentStatus, paymentMethod,
    paymentStatus, confirmationEmailStatus, createdAt, updatedAt, cartCleared } = order;
  const statusHistory = order.statusHistory?.map(({ at, event, orderStatus, fulfillmentStatus, paymentStatus }) =>
    ({ at, event, orderStatus, fulfillmentStatus, paymentStatus }));
  return { _id, orderNumber, customer, items, pricing, snapshot, status, orderStatus, fulfillmentStatus, paymentMethod,
    paymentStatus, confirmationEmailStatus, createdAt, updatedAt, statusHistory, cartCleared };
}

function hasGuestToken(req) {
  return /^[a-f0-9]{64}$/.test(req.cookies[guestCookie] || '');
}

async function findOrder(req, session = null) {
  const orderNumber = z.string().regex(/^[a-z0-9-]{1,64}$/i).parse(req.params.orderNumber);
  const query = { orderNumber };
  if (!req.user) {
    if (!hasGuestToken(req)) fail(401, 'Sign in or open this order from the browser used at checkout', 'Unauthorized');
    Object.assign(query, { user: null, guestAccessHash: digest(req.cookies[guestCookie]),
      guestAccessExpiresAt: { $gt: new Date() } });
  }
  const order = await Order.findOne(query).session(session);
  if (!order) fail(404, 'Order not found', 'NotFound');
  if (req.user && req.user.role !== 'admin' && String(order.user) !== String(req.user._id)) {
    fail(403, 'You are not authorized to access this order', 'Forbidden');
  }
  return order;
}

async function sendConfirmation(order, retryFailed = false) {
  const now = new Date();
  const leaseUntil = new Date(now.getTime() + 60000);
  const eligible = retryFailed ? ['pending', 'failed', 'unconfigured'] : ['pending'];
  // Stay within the provider's 24-hour idempotency window even after an ambiguous send.
  const oldest = new Date(now.getTime() - 23 * 60 * 60 * 1000);
  let claimed;
  try {
    claimed = await Order.updateOne({
      _id: order._id, createdAt: { $gte: oldest }, status: { $ne: 'cancelled' },
      confirmationEmailStatus: { $in: eligible },
      $or: [{ confirmationEmailLeaseUntil: { $exists: false } }, { confirmationEmailLeaseUntil: { $lte: now } }],
    }, { $set: { confirmationEmailStatus: 'pending', confirmationEmailLeaseUntil: leaseUntil } });
  } catch {
    console.error('Order confirmation email claim failed');
    return false;
  }
  if (!claimed.matchedCount) return false;

  let status = 'failed';
  try {
    const result = await sendOrderConfirmationEmail({ to: order.customer.email, name: order.customer.name, order });
    status = result.preview ? 'unconfigured' : result.success ? 'sent' : 'failed';
  } catch {
    console.error('Order confirmation email delivery failed');
  }
  try {
    const saved = await Order.updateOne({ _id: order._id, confirmationEmailLeaseUntil: leaseUntil },
      { $set: { confirmationEmailStatus: status }, $unset: { confirmationEmailLeaseUntil: '' } });
    if (saved.matchedCount) order.confirmationEmailStatus = status;
  } catch {
    console.error('Order confirmation email status update failed');
  }
  return true;
}

export const createOrder = handle(async (req, res) => {
  const input = placementInput.parse(req.body);
  const idempotencyKey = z.string().uuid().parse(req.get('Idempotency-Key'));
  const guest = req.cookies.yasha_checkout_guest;
  const guestHash = /^[a-f0-9]{64}$/.test(guest || '') ? digest(guest) : null;
  const { order, created } = await placeOrder({ ...input, idempotencyKey, user: req.user, guestHash });
  const accessToken = !req.user && guestOrderToken(order, guestHash);
  if (accessToken && order.guestAccessExpiresAt > new Date() && digest(accessToken) === order.guestAccessHash) {
    res.cookie(guestCookie, accessToken, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === 'true',
      sameSite: process.env.COOKIE_SAME_SITE || 'lax', path: '/api/orders/' + order.orderNumber,
      expires: order.guestAccessExpiresAt,
    });
  }
  if (order.confirmationEmailStatus === 'pending') await sendConfirmation(order);
  data(res, order, created ? 201 : 200);
});

export const retryConfirmationEmail = handle(async (req, res) => {
  const order = await findOrder(req);
  if (!order.snapshot || !await sendConfirmation(order, true)) {
    fail(409, 'Order email is already sent, in progress, or outside the retry window', 'EmailRetryUnavailable');
  }
  data(res, order);
});

export const getOrderByNumber = handle(async (req, res) => data(res, await findOrder(req)));

async function listOrders(res, filter) {
  const orders = await Order.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, count: orders.length, data: orders.map(publicOrder) });
}
export const getMyOrders = handle((req, res) => listOrders(res, { user: req.user._id }));
export const getAllOrders = handle((_req, res) => listOrders(res, {}));

function record(order, user, event) {
  const { orderStatus, fulfillmentStatus, paymentStatus } = order;
  order.statusHistory.push({ at: new Date(), actor: user?._id, event, orderStatus, fulfillmentStatus, paymentStatus });
}

async function cancel(order, user, session) {
  if (order.orderStatus === 'cancelled') return order;
  if (!order.snapshot || order.orderStatus !== 'confirmed' || order.paymentMethod !== 'cod' ||
    order.paymentStatus !== 'pending' || !['unfulfilled', 'processing'].includes(order.fulfillmentStatus)) {
    fail(409, 'This order cannot be cancelled', 'TransitionNotAllowed');
  }
  for (const item of [...order.snapshot.items].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
    await changeStock(item, item.qty, order.orderNumber, session);
  }
  order.inventoryRestoredAt = new Date();
  order.status = order.orderStatus = order.fulfillmentStatus = 'cancelled';
  order.paymentStatus = 'cancelled';
  record(order, user, 'cancelled');
  return order.save({ session });
}

export const cancelOrder = handle(async (req, res) => {
  data(res, await transaction(async session => cancel(await findOrder(req, session), req.user, session)));
});

const nextStatus = { pending: 'confirmed', confirmed: 'processing', processing: 'shipped', shipped: 'delivered' };
export const updateOrderStatus = handle(async (req, res) => {
  const { status } = statusInput.parse(req.body);
  const updated = await transaction(async session => {
    const order = await findOrder(req, session);
    if (status === 'cancelled') {
      if (order.snapshot) return cancel(order, req.user, session);
      if (order.status === 'cancelled') return order;
      if (!['pending', 'confirmed', 'processing'].includes(order.status) || order.paymentStatus === 'paid') {
        fail(409, 'This order cannot be cancelled', 'TransitionNotAllowed');
      }
      order.status = 'cancelled';
      order.paymentStatus = 'cancelled';
      record(order, req.user, 'cancelled');
      return order.save({ session });
    }
    if (status === order.status) return order;
    if (status !== nextStatus[order.status]) fail(409, 'This status transition is unavailable', 'TransitionNotAllowed');
    order.status = status;
    if (order.snapshot) {
      order.fulfillmentStatus = status;
      if (status === 'delivered') order.orderStatus = 'completed';
    }
    record(order, req.user, 'fulfillment-updated');
    return order.save({ session });
  });
  data(res, updated);
});

export const verifyCollection = handle(async (req, res) => {
  const { collectionReference } = collectionInput.parse(req.body);
  const updated = await transaction(async session => {
    const order = await findOrder(req, session);
    if (order.paymentStatus === 'paid' && order.collectionVerification?.reference === collectionReference) return order;
    if (!order.snapshot || order.paymentMethod !== 'cod' || order.paymentStatus !== 'pending' || order.fulfillmentStatus !== 'delivered') {
      fail(409, 'Payment collection can only be verified for a delivered COD order awaiting payment', 'TransitionNotAllowed');
    }
    order.paymentStatus = 'paid';
    order.collectionVerification = { reference: collectionReference, verifiedAt: new Date(), verifiedBy: req.user._id };
    record(order, req.user, 'collection-verified');
    return order.save({ session });
  });
  data(res, updated);
});
