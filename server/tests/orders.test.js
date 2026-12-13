import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { Resend } from 'resend';
import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import Product from '../src/models/Product.js';
import Variant from '../src/models/Variant.js';
import User from '../src/models/User.js';
import Order from '../src/models/Order.js';
import StoreSettings from '../src/models/StoreSettings.js';
import Cart from '../src/models/Cart.js';
import CheckoutQuote from '../src/models/CheckoutQuote.js';
import { signAccessToken } from '../src/utils/tokenUtils.js';
import { developmentCheckoutRules } from '../src/seeds/checkoutDevelopmentRules.js';

const address = { fullName: 'Order QA', phone: '9999911111', addressLine1: '10 Test Lane',
  city: 'New Delhi', state: 'Delhi', pinCode: '110001', country: 'IN' };
const fixture = variantId => ({ contact: { name: 'Order QA', email: 'qa@example.com', phone: address.phone },
  shippingAddress: address, billingSame: false, billingAddress: { ...address, addressLine1: 'Billing Lane' },
  deliveryMethod: 'standard', paymentMethod: 'cod', items: [{ variantId, qty: 1 }] });

test('COD with replica-set transactions', async t => {
  await connectDB();
  try {
    await Promise.all([Order.init(), User.init(), Product.init(), Variant.init(), Cart.init(), CheckoutQuote.init(), StoreSettings.init()]);
    await StoreSettings.create({ environment: 'development', source: 'development-example', rules: developmentCheckoutRules });
    const [buyer, other, admin] = await User.create([
      { name: 'Buyer', email: 'buyer@example.com' }, { name: 'Other', email: 'other@example.com' },
      { name: 'Operator', email: 'operator@example.com', role: 'admin' },
    ]);
    function as(user, method, path) {
      return request(app)[method](path).set('Authorization', 'Bearer ' + signAccessToken(user));
    }
    async function product(id, onHand = 1, reserved = 0) {
      const p = await Product.create({ id, slug: id, category: 'Spices', name: 'Test food',
        status: 'published', catalogVersion: 2, desc: 'Fixture', size: '100g', image: '/test.png', price: 100 });
      return Variant.create({ product: p._id, variantId: id + '-100g', sku: id + '-sku', packageSize: 100,
        unit: 'g', weightGrams: 100, name: '100g', sellingPricePaise: 10000, mrpPaise: 12000, onHand, reserved, available: true });
    }
    async function quote(agent, variant, user) {
      const call = user ? as(user, 'post', '/api/checkout/quotes') : agent.post('/api/checkout/quotes');
      const result = await call.send(fixture(variant.variantId));
      assert.equal(result.status, 201, JSON.stringify(result.body));
      return result.body.data.quoteId;
    }
    function place(agent, quoteId, key = quoteId, extras = {}, user) {
      const call = user ? as(user, 'post', '/api/orders') : agent.post('/api/checkout/orders');
      return call.set('Idempotency-Key', key).send({ quoteId, ...extras });
    }

    await t.test('rejects input tampering, invalid quantities, unknown variants, expired quotes and changed prices', async () => {
      const variant = await product('validation', 3, 1);
      const guest = request.agent(app);
      const payload = fixture(variant.variantId);
      assert.equal((await guest.post('/api/checkout/quotes').send({ ...payload, totalPaise: 0 })).status, 400);
      for (const qty of [0, -1, 1.5, '1', 10001]) {
        assert.equal((await guest.post('/api/checkout/quotes').send({ ...payload, items: [{ variantId: variant.variantId, qty }] })).status, 400);
      }
      assert.equal((await guest.post('/api/checkout/quotes').send(fixture('invalid-sku'))).status, 409);
      const id = await quote(guest, variant);
      assert.equal((await place(guest, id, id, { paymentStatus: 'paid' })).status, 400);
      assert.equal((await place(guest, id, id, { totalPaise: 1 })).status, 400);
      assert.equal((await place(guest, id, 'bad-key')).status, 400);
      await CheckoutQuote.updateOne({ quoteId: id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
      assert.ok([404, 410].includes((await place(guest, id)).status));
      const fresh = await quote(guest, variant);
      await Variant.updateOne({ _id: variant._id }, { $set: { sellingPricePaise: 11000 } });
      assert.equal((await place(guest, fresh)).body.error, 'QuoteChanged');
      assert.equal(await Order.countDocuments({}), 0);
      assert.equal((await Variant.findById(variant._id)).onHand, 3);
    });

    await t.test('simultaneous customers cannot purchase the last unreserved unit', async () => {
      const variant = await product('scarce', 2, 1);
      const guests = [request.agent(app), request.agent(app)];
      const quotes = await Promise.all(guests.map(agent => quote(agent, variant)));
      const responses = await Promise.all(guests.map((agent, index) => place(agent, quotes[index])));
      assert.deepEqual(responses.map(r => r.status).sort(), [201, 409], JSON.stringify(responses.map(r => r.body)));
      const saved = await Variant.findById(variant._id);
      assert.equal(saved.onHand, 1);
      assert.equal(saved.reserved, 1);
      assert.equal(saved.adjustments.filter(a => a.delta === -1).length, 1);
      assert.equal(await Order.countDocuments({ 'snapshot.items.variantId': variant.variantId }), 1);
    });

    await t.test('replays once, scopes guest access and restores stock exactly once', async () => {
      const variant = await product('replay', 4);
      const guest = request.agent(app);
      const id = await quote(guest, variant);
      const [a, b] = await Promise.all([place(guest, id), place(guest, id)]);
      assert.deepEqual([a.status, b.status].sort(), [200, 201], JSON.stringify([a.body,b.body]));
      const order = a.body.data;
      assert.equal(order.orderNumber, b.body.data.orderNumber);
      assert.match(order.orderNumber, /^YN-[0-9A-F]{24}$/);
      assert.equal(order.snapshot.totals.totalPaise, 14900);
      assert.equal(order.paymentStatus, 'pending');
      assert.equal(order.snapshot.billingAddress.addressLine1, 'Billing Lane');
      for (const field of ['guestAccessHash', 'placementScope', 'idempotencyKey']) assert.equal(order[field], undefined);
      assert.equal((await place(guest, id, randomUUID())).body.error, 'QuoteAlreadyPlaced');
      const another = await quote(guest, variant);
      assert.equal((await place(guest, another, id)).body.error, 'IdempotencyConflict');
      assert.equal((await place(request.agent(app), id)).status, 404);
      const path = '/api/orders/' + order.orderNumber;
      assert.equal((await request(app).get(path)).status, 401);
      assert.equal((await request(app).get(path).set('Cookie', 'yasha_order_access=' + 'a'.repeat(64))).status, 404);
      assert.equal((await as(other, 'get', path)).status, 403);
      assert.equal((await guest.get(path)).status, 200);
      assert.match(a.headers['set-cookie'][0], new RegExp('Path=' + path + '.*HttpOnly'));
      await assert.rejects(Order.updateOne({orderNumber:order.orderNumber}, {$set:{'snapshot.totals.totalPaise':1}}), /immutable/);
      const snapshotOwner=await Order.findOne({orderNumber:order.orderNumber});
      snapshotOwner.snapshot.totals.totalPaise=1;
      snapshotOwner.markModified('snapshot');
      await assert.rejects(snapshotOwner.save(), /immutable/);
      await Variant.updateOne({ _id: variant._id }, { $set: { sellingPricePaise: 11000 } });
      assert.equal((await guest.get(path)).body.data.snapshot.items[0].sellingPricePaise, 10000);
      const orderedVariant = await Variant.findById(variant._id);
      assert.equal(orderedVariant.onHand, 3);
      const cancelled = await Promise.all([guest.post(path + '/cancel'), guest.post(path + '/cancel')]);
      assert.deepEqual(cancelled.map(r => r.status), [200, 200]);
      const final = await Order.findOne({ orderNumber: order.orderNumber });
      assert.equal(final.orderStatus, 'cancelled');
      assert.equal(final.paymentStatus, 'cancelled');
      assert.equal(final.statusHistory.filter(row => row.event === 'cancelled').length, 1);
      assert.deepEqual((await Variant.findById(variant._id)).adjustments.map(row => row.delta), [-1, 1]);
      // The browser may retain a cookie longer than the server allows its use.
      await Order.collection.updateOne({_id:final._id},{$set:{guestAccessExpiresAt:new Date(0)}});
      assert.equal((await guest.get(path)).status,404);
      assert.equal((await Variant.findById(variant._id)).onHand, 4);
    });

    await t.test('persists the order and clears the matching account cart if email fails', async sub => {
      const variant = await product('email', 3);
      const cartItems = [{ productId: 'email', variantId: variant.variantId, qty: 1 }];
      const cart = await Cart.create({ user: buyer._id, items: cartItems, revision: 7 });
      const id = await quote(null, variant, buyer);
      const env = process.env.RESEND_API_KEY;
      process.env.RESEND_API_KEY = 'test-case-provider-stub';
      let unavailable=true;
      const delivery = sub.mock.method(Resend.prototype, 'fetchRequest', async () => {
        if (unavailable) throw new Error('Provider unavailable');
        return { data: { id: 'recovered' }, error: null };
      });
      try {
        assert.equal((await place(null, id, id, {}, other)).status, 404);
        const placed = await place(null, id, id, { cartRevision: cart.revision }, buyer);
        assert.equal(placed.status, 201, JSON.stringify(placed.body));
        const path = '/api/orders/' + placed.body.data.orderNumber;
        const order = await Order.findOne({ orderNumber: placed.body.data.orderNumber });
        assert.equal(String(order.user), String(buyer._id));
        assert.equal(order.confirmationEmailStatus, 'failed');
        assert.deepEqual((await Cart.findById(cart._id)).items, []);
        assert.equal((await Variant.findById(variant._id)).onHand, 2);
        assert.equal((await place(null, id, id, {}, buyer)).status, 200);
        assert.equal(delivery.mock.callCount(), 1);
        assert.equal((await as(other, 'get', path)).status, 403);
        assert.equal((await as(buyer, 'get', path)).status, 200);

        await Cart.updateOne({ _id: cart._id }, { $set: { items: cartItems }, $inc: { revision: 1 } });
        const change = await quote(null, variant, buyer);
        const later = await place(null, change, change, { cartRevision: cart.revision }, buyer);
        assert.equal(later.body.error, 'CartChanged');
        assert.equal((await Cart.findById(cart._id)).items.length, 1);
        assert.equal((await Variant.findById(variant._id)).onHand, 2);
        assert.equal((await as(buyer, 'post', path + '/confirmation-email/retry')).status, 403);
        // A crashed process left a lease. While current, it blocks a concurrent send.
        await Order.updateOne({ _id: order._id }, { $set: { confirmationEmailStatus: 'pending',
          confirmationEmailLeaseUntil: new Date(Date.now() + 60000) } });
        assert.equal((await as(admin, 'post', path + '/confirmation-email/retry')).status, 409);
        await Order.updateOne({ _id: order._id }, { $set: { confirmationEmailLeaseUntil: new Date(0) } });
        unavailable=false;
        const retries=await Promise.all([as(admin, 'post', path + '/confirmation-email/retry'),
          as(admin, 'post', path + '/confirmation-email/retry')]);
        assert.deepEqual(retries.map(r=>r.status).sort(), [200,409]);
        assert.equal((await Order.findById(order._id)).confirmationEmailStatus, 'sent');
        assert.equal(delivery.mock.callCount(), 2);
      } finally { process.env.RESEND_API_KEY = env; }
    });

    await t.test('two quotes for the same account cart revision cannot produce two orders', async () => {
      const variant = await product('account-race', 4);
      const cart = await Cart.create({ user: other._id, items: [{ productId: 'account-race', variantId: variant.variantId, qty: 1 }], revision: 1 });
      const quotes = await Promise.all([quote(null, variant, other), quote(null, variant, other)]);
      const responses = await Promise.all(quotes.map(id => place(null, id, id, { cartRevision: cart.revision }, other)));
      assert.deepEqual(responses.map(r => r.status).sort(), [201, 409]);
      assert.equal(responses.find(r => r.status === 409).body.error, 'CartChanged');
      assert.equal((await Cart.findById(cart._id)).items.length, 0);
      assert.equal((await Variant.findById(variant._id)).onHand, 3);
    });

    await t.test('a failed multi-line restoration rolls back stock and keeps the order active', async () => {
      const first=await product('restore-a', 2);
      const second=await product('restore-b', 2);
      const guest=request.agent(app);
      const payload=fixture(first.variantId);
      payload.items.push({variantId:second.variantId,qty:1});
      const quoted=await guest.post('/api/checkout/quotes').send(payload);
      const placed=await place(guest,quoted.body.data.quoteId);
      assert.equal(placed.status,201);
      const path='/api/orders/'+placed.body.data.orderNumber;
      await Variant.deleteOne({_id:second._id});
      assert.equal((await guest.post(path+'/cancel')).status,409);
      assert.equal((await Variant.findById(first._id)).onHand,1);
      assert.equal((await guest.get(path)).body.data.status,'confirmed');
    });

    await t.test('admin can cancel an eligible historical order without inventing stock movements', async () => {
      const old=await Order.create({orderNumber:'YN-LEGACY-QA',user:buyer._id,status:'confirmed',
        customer:{name:'Buyer',email:'buyer@example.com',phone:address.phone},
        items:[{productId:'legacy',name:'Legacy item',price:100,subtotal:100}],pricing:{subtotal:100,total:100}});
      const path='/api/orders/'+old.orderNumber;
      assert.equal((await as(buyer,'get',path)).status,200);
      const response=await as(admin,'patch',path+'/status').send({status:'cancelled'});
      assert.equal(response.body.data.status,'cancelled');
      assert.equal((await Order.findById(old._id)).inventoryRestoredAt,undefined);
    });

    await t.test('sends an escaped COD confirmation using the configured provider contract', async sub => {
      const variant = await product('confirmation', 1);
      const guest = request.agent(app);
      const payload = fixture(variant.variantId);
      payload.contact.name = '<Test Buyer>';
      const quoted = await guest.post('/api/checkout/quotes').send(payload);
      const env = process.env.RESEND_API_KEY;
      process.env.RESEND_API_KEY = 'test-case-provider-stub';
      const delivery = sub.mock.method(Resend.prototype, 'fetchRequest', async () => ({ data: { id: 'provider-test' }, error: null }));
      try {
        const result = await place(guest, quoted.body.data.quoteId);
        assert.equal(result.status, 201);
        assert.equal(result.body.data.confirmationEmailStatus, 'sent');
        assert.equal(delivery.mock.callCount(), 1);
        const [endpoint, options] = delivery.mock.calls[0].arguments;
        assert.equal(endpoint, '/emails');
        assert.equal(options.headers.get('Idempotency-Key'), 'confirmation/' + result.body.data.orderNumber);
        const email = JSON.parse(options.body);
        assert.match(email.html, /Amount due on delivery: INR 149\.00/);
        assert.match(email.html, /&lt;Test Buyer&gt;/);
        assert.ok(email.html.includes('/orders/' + result.body.data.orderNumber));
        assert.equal(email.to[0], payload.contact.email);
      } finally { process.env.RESEND_API_KEY = env; }
    });

    await t.test('enforces COD policy and administrator-only fulfillment and collection', async () => {
      const variant = await product('policy', 4);
      const guest = request.agent(app);
      const initial = await quote(guest, variant);
      await StoreSettings.updateOne({ environment: 'development' }, { $set: { 'rules.cod.maxTotalPaise': 12000 } });
      assert.equal((await place(guest, initial)).body.error, 'CodUnavailable');
      assert.equal((await guest.post('/api/checkout/quotes').send(fixture(variant.variantId))).status, 422);
      await StoreSettings.updateOne({ environment: 'development' }, { $set: { 'rules.cod.enabled': false } });
      assert.equal((await guest.get('/api/checkout/options')).status, 503);
      await StoreSettings.updateOne({ environment: 'development' }, { $set: { 'rules.cod': developmentCheckoutRules.cod } });
      const id = await quote(guest, variant);
      const order = (await place(guest, id)).body.data;
      const path = '/api/orders/' + order.orderNumber;
      const status = value => as(admin, 'patch', path + '/status').send({ status: value });
      const collect = user => as(user, 'patch', path + '/payment').send({ collectionReference: 'courier-receipt-test' });
      assert.equal((await collect(buyer)).status, 403);
      assert.equal((await collect(admin)).status, 409);
      assert.equal((await status('delivered')).status, 409);
      for (const next of ['processing', 'shipped', 'delivered']) {
        const response = await status(next);
        assert.equal(response.status, 200, JSON.stringify(response.body));
        assert.equal(response.body.data.paymentStatus, 'pending');
      }
      assert.equal((await guest.post(path + '/cancel')).status, 409);
      const paid = await collect(admin);
      assert.equal(paid.status, 200);
      assert.equal(paid.body.data.orderStatus, 'completed');
      assert.equal(paid.body.data.paymentStatus, 'paid');
      assert.equal(paid.body.data.collectionVerification, undefined);
      assert.equal((await collect(admin)).body.data.statusHistory.filter(row => row.event === 'collection-verified').length, 1);
    });
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
