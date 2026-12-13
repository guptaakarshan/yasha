import { databaseConfig } from '../src/config/env.js';
databaseConfig();
import 'dotenv/config';
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import User from '../src/models/User.js';
import RefreshSession from '../src/models/RefreshSession.js';
import PasswordResetToken from '../src/models/PasswordResetToken.js';
import Order from '../src/models/Order.js';
import Product from '../src/models/Product.js';
import { connectDB } from '../src/config/db.js';
import { signAccessToken } from '../src/utils/tokenUtils.js';

describe('Production-Oriented JWT Authentication & Authorization Tests', () => {
  let customerToken = '';
  let customerRefreshTokenCookie = '';
  let adminToken = '';
  let otherCustomerToken = '';
  let otherOrderId = '';

  const googleOnlyUser = {
    name: 'Aarav Google',
    email: 'google.only@example.com',
    googleId: 'google-oauth2-test-id-12345',
  };

  const extractCookie = (setCookieHeaders) => {
    if (!setCookieHeaders) return '';
    const first = Array.isArray(setCookieHeaders) ? setCookieHeaders[0] : setCookieHeaders;
    return first.split(';')[0];
  };

  const testCustomer = {
    name: 'Priya Sharma',
    email: 'priya.sharma@example.com',
    password: 'Password123!',
  };

  const testOtherCustomer = {
    name: 'Rohan Verma',
    email: 'rohan.verma@example.com',
    password: 'Password123!',
  };

  const testAdmin = {
    name: 'Yasha Admin',
    email: 'admin@yashanaturals.com',
    password: 'AdminPassword123!',
  };

  before(async () => {
    process.env.NODE_ENV = 'test';
    await connectDB();

    // Clean test data
    await User.deleteMany({ email: { $in: [testCustomer.email, testOtherCustomer.email, testAdmin.email, googleOnlyUser.email] } });
    await RefreshSession.deleteMany({});
    await PasswordResetToken.deleteMany({});
    await Order.deleteMany({ 'customer.email': { $in: [testCustomer.email, testOtherCustomer.email, testAdmin.email] } });
    await Product.deleteMany({ id: 'test-admin-spice' });
  });

  after(async () => {
    // Clean up test data
    await User.deleteMany({ email: { $in: [testCustomer.email, testOtherCustomer.email, testAdmin.email, googleOnlyUser.email] } });
    await RefreshSession.deleteMany({});
    await PasswordResetToken.deleteMany({});
    await Order.deleteMany({ 'customer.email': { $in: [testCustomer.email, testOtherCustomer.email, testAdmin.email] } });
    await Product.deleteMany({ id: 'test-admin-spice' });
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
  });

  // 1. REGISTRATION TESTS
  test('1. Successful registration with customer role', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: testCustomer.name,
        email: testCustomer.email,
        password: testCustomer.password,
        role: 'admin', // Malicious attempt to self-promote to admin
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.accessToken, 'Access token should be returned');
    assert.equal(res.body.user.role, 'customer', 'User role must remain customer');
    assert.equal(res.body.user.email, testCustomer.email.toLowerCase());
    assert.equal(res.body.user.passwordHash, undefined, 'passwordHash must never be returned');

    // Verify cookie was set
    const cookies = res.headers['set-cookie'];
    assert.ok(cookies, 'Set-Cookie header should be present');
    assert.ok(cookies[0].includes('yasha_refresh_token'), 'Cookie should contain yasha_refresh_token');
    assert.ok(cookies[0].includes('HttpOnly'), 'Cookie must be HttpOnly');

    customerToken = res.body.accessToken;
    customerRefreshTokenCookie = extractCookie(cookies);
  });

  test('2. Duplicate email registration rejected with 409', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Another Priya',
        email: testCustomer.email.toUpperCase(), // Test case-insensitive duplicate
        password: 'Password123!',
      });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error, 'EmailAlreadyExists');
  });

  test('3. Invalid registration input validation (short password, invalid email)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'A', // Too short
        email: 'invalid-email',
        password: 'short', // Too short and lacks number
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error, 'Validation Error');
  });

  // 2. LOGIN TESTS
  test('4. Successful login returns in-memory access token & HttpOnly cookie', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: testCustomer.email,
        password: testCustomer.password,
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.accessToken);
    assert.equal(res.body.user.email, testCustomer.email.toLowerCase());
    assert.equal(res.body.user.passwordHash, undefined);

    customerToken = res.body.accessToken;
    customerRefreshTokenCookie = extractCookie(res.headers['set-cookie']);
  });

  test('5. Incorrect password fails with 401 generic error', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: testCustomer.email,
        password: 'WrongPassword999!',
      });

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error, 'InvalidCredentials');
  });

  test('6. Inactive account rejected with 403', async () => {
    // Temporarily deactivate user
    await User.updateOne({ email: testCustomer.email }, { isActive: false });

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: testCustomer.email,
        password: testCustomer.password,
      });

    assert.equal(res.status, 403);
    assert.equal(res.body.error, 'AccountDeactivated');

    // Reactivate user
    await User.updateOne({ email: testCustomer.email }, { isActive: true });
  });

  // 3. ACCESS TOKEN VERIFICATION & CLAIMS
  test('7. Missing token on protected route /api/auth/me returns 401', async () => {
    const res = await request(app).get('/api/auth/me');
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'Unauthorized');
  });

  test('8. Invalid token signature returns 401', async () => {
    const fakeToken = customerToken.slice(0, -6) + 'abcdef';
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${fakeToken}`);

    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'InvalidToken');
  });

  test('9. Valid token access on /api/auth/me returns user profile', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${customerToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.user.email, testCustomer.email.toLowerCase());
  });

  // 4. REFRESH TOKEN ROTATION & REUSE DETECTION
  test('10. Successful refresh rotates refresh token and returns new access token', async () => {
    const res = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', customerRefreshTokenCookie);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.accessToken);

    const newCookie = extractCookie(res.headers['set-cookie']);
    assert.ok(newCookie);
    assert.notEqual(newCookie, customerRefreshTokenCookie, 'Cookie must be rotated with new token');

    // Save previous (now rotated/spent) cookie to test reuse detection
    const spentCookie = customerRefreshTokenCookie;

    // Update active cookie and access token
    customerRefreshTokenCookie = newCookie;
    customerToken = res.body.accessToken;

    // TEST 11: Token Reuse Detection
    // Presenting the previously used (spent) cookie must trigger reuse detection and revoke family!
    const reuseRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', spentCookie);

    assert.equal(reuseRes.status, 403);
    assert.equal(reuseRes.body.error, 'TokenReuseDetected');

    // Confirm that the entire family was invalidated: even the newer cookie is now rejected
    const invalidatedRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', customerRefreshTokenCookie);

    assert.equal(invalidatedRes.status, 403);
  });

  // 5. LOGOUT & REVOCATION
  test('12. Logout revokes active session and clears cookie', async () => {
    // Sign in fresh to get a new session
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: testCustomer.email, password: testCustomer.password });

    const activeCookie = extractCookie(loginRes.headers['set-cookie']);

    // Call logout
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', activeCookie);

    assert.equal(logoutRes.status, 200);
    assert.equal(logoutRes.body.success, true);

    // Refreshing with logged out cookie must fail
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', activeCookie);

    assert.equal(refreshRes.status, 403); // Revoked session
  });

  // 6. PASSWORD RESET FLOW
  test('13. Password reset request is single-use and expires', async () => {
    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: testCustomer.email });

    assert.equal(forgotRes.status, 200);
    assert.equal(forgotRes.body.success, true);
    const resetToken = forgotRes.body.debugResetToken;
    assert.ok(resetToken, 'Debug reset token returned in test environment');

    // Reset password with new password
    const newPassword = 'NewSecretPassword123!';
    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: resetToken, password: newPassword });

    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.body.success, true);

    // Single-use check: reusing same reset token must fail
    const reuseReset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: resetToken, password: 'AnotherPassword123!' });

    assert.equal(reuseReset.status, 400);

    // Verify login with new password succeeds
    const newLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: testCustomer.email, password: newPassword });

    assert.equal(newLoginRes.status, 200);
    customerToken = newLoginRes.body.accessToken;
    customerRefreshTokenCookie = extractCookie(newLoginRes.headers['set-cookie']);
  });

  // 7. ROLE-BASED ACCESS CONTROL (RBAC) & OWNERSHIP CHECKS
  test('14. Customer cannot access admin endpoints (POST /api/products) -> 403 Forbidden', async () => {
    const res = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        id: 'fake-spice',
        name: 'Unauthorized Product',
        category: 'Spices',
        price: 999,
        size: '100g',
        desc: 'Testing',
        image: 'https://example.com/img.jpg',
      });

    assert.equal(res.status, 403);
    assert.equal(res.body.error, 'Forbidden');
  });

  test('15. Admin can access admin endpoints (POST /api/products, GET /api/orders)', async () => {
    // Create admin user
    await User.create({
      name: testAdmin.name,
      email: testAdmin.email,
      passwordHash: await User.hashPassword(testAdmin.password),
      role: 'admin',
      isActive: true,
      emailVerified: true,
    });

    // Login as admin
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: testAdmin.email, password: testAdmin.password });

    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.body.accessToken;

    // Admin creates product
    const createRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        id: 'test-admin-spice',
        name: 'Admin Special Cardamom',
        category: 'Spices',
        price: 350,
        size: '100g Jar',
        desc: 'Created via admin test',
        image: 'https://lh3.googleusercontent.com/test.jpg',
      });

    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.name, 'Admin Special Cardamom');

    // Admin views all orders
    const ordersRes = await request(app)
      .get('/api/orders')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(ordersRes.status, 200);
    assert.ok(Array.isArray(ordersRes.body.data));
  });

  test('16. Customer ownership check: Customer cannot view another customer order', async () => {
    // 1. Register other customer
    const regOther = await request(app)
      .post('/api/auth/register')
      .send(testOtherCustomer);

    assert.equal(regOther.status, 201);
    otherCustomerToken = regOther.body.accessToken;

    // Historical order fixture: creation is gated until the order-placement phase.
    const fixtureUser=await User.findOne({email:testOtherCustomer.email});
    const order=await Order.create({orderNumber:'AUTH-OWNERSHIP-FIXTURE',user:fixtureUser._id,customer:{name:testOtherCustomer.name,email:testOtherCustomer.email,phone:'9999911111'},items:[{productId:'test-admin-spice',name:'Admin Special Cardamom',price:350,qty:1,subtotal:350}],pricing:{subtotal:350,shippingFee:50,discount:0,total:400}});
    otherOrderId=order.orderNumber;

    // 3. Other customer CAN view their own order
    const viewOwn = await request(app)
      .get(`/api/orders/${otherOrderId}`)
      .set('Authorization', `Bearer ${otherCustomerToken}`);

    assert.equal(viewOwn.status, 200);

    // 4. First customer ATTEMPTS to view other customer's order -> 403 Forbidden!
    const viewOther = await request(app)
      .get(`/api/orders/${otherOrderId}`)
      .set('Authorization', `Bearer ${customerToken}`);

    assert.equal(viewOther.status, 403);
    assert.equal(viewOther.body.error, 'Forbidden');
  });

  test('17. Customer can view their own orders via /api/orders/my-orders', async () => {
    const res = await request(app)
      .get('/api/orders/my-orders')
      .set('Authorization', `Bearer ${otherCustomerToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.count, 1);
    assert.equal(res.body.data[0].orderNumber, otherOrderId);
  });

  test('18. Email verification with single-use token and replay protection', async () => {
    const email = `verify.test.${Date.now()}@example.com`;
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Verification User',
        email,
        password: 'Password123!',
      });

    assert.equal(regRes.status, 201);
    const token = regRes.body.debugVerificationToken;
    assert.ok(token);

    // Verify email with valid token
    const verifyRes = await request(app)
      .post('/api/auth/verify-email')
      .send({ token });

    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.user.emailVerified, true);

    // Replay check: same token must fail with 400
    const replayRes = await request(app)
      .post('/api/auth/verify-email')
      .send({ token });

    assert.equal(replayRes.status, 400);
    assert.equal(replayRes.body.error, 'InvalidToken');
  });

  // ── 5. ACCOUNT-TYPE-AWARE PASSWORD MANAGEMENT TESTS ───────────────────────
  test('19. Email/password account: hasPassword is true, googleLinked is false, passwordHash is hidden', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${customerToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.user.hasPassword, true, 'hasPassword must be true');
    assert.equal(res.body.user.googleLinked, false, 'googleLinked must be false');
    assert.equal(res.body.user.passwordHash, undefined, 'passwordHash must NEVER be exposed');
  });

  test('20. Account with password cannot call /api/auth/set-password (fails with 400 PasswordAlreadySet)', async () => {
    const res = await request(app)
      .post('/api/auth/set-password')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ password: 'AnotherNewPassword123!' });

    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'PasswordAlreadySet');
  });

  test('21. Google-only account: hasPassword is false, googleLinked is true, passwordHash is hidden', async () => {
    // Create Google-only account (simulating OAuth registration)
    const googleUserDoc = await User.create({
      name: googleOnlyUser.name,
      email: googleOnlyUser.email,
      role: 'customer',
      isActive: true,
      emailVerified: true,
      googleId: googleOnlyUser.googleId,
      googleLinkedAt: new Date(),
    });

    const googleUserToken = signAccessToken(googleUserDoc);

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${googleUserToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.user.hasPassword, false, 'hasPassword must be false for Google-only account');
    assert.equal(res.body.user.googleLinked, true, 'googleLinked must be true for Google-only account');
    assert.equal(res.body.user.passwordHash, undefined, 'passwordHash must never be exposed');
  });

  test('22. Google-only account cannot call /api/auth/change-password (fails with 400 NoPasswordSet)', async () => {
    const googleUserDoc = await User.findOne({ email: googleOnlyUser.email });
    const googleUserToken = signAccessToken(googleUserDoc);

    const res = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${googleUserToken}`)
      .send({ currentPassword: 'SomePassword123!', newPassword: 'NewPassword123!' });

    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'NoPasswordSet');
  });

  test('23. Google-only account calling /api/auth/forgot-password returns safe generic response with NO reset token created', async () => {
    // Invalidate any existing reset tokens
    await PasswordResetToken.deleteMany({});

    const res = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: googleOnlyUser.email });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    // Crucial: no reset token should be issued in debug or database
    assert.equal(res.body.debugResetToken, undefined, 'No debugResetToken should be generated for Google-only accounts');

    const tokenCount = await PasswordResetToken.countDocuments({});
    assert.equal(tokenCount, 0, 'No PasswordResetToken document should be created in DB for Google-only accounts');
  });

  test('24. Google-only account sets initial password via /api/auth/set-password: hasPassword becomes true and Google remains linked', async () => {
    const googleUserDoc = await User.findOne({ email: googleOnlyUser.email });
    const googleUserToken = signAccessToken(googleUserDoc);

    const res = await request(app)
      .post('/api/auth/set-password')
      .set('Authorization', `Bearer ${googleUserToken}`)
      .send({ password: 'MyBrandNewPassword123!' });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.user.hasPassword, true, 'hasPassword must now be true');
    assert.equal(res.body.user.googleLinked, true, 'googleLinked must remain true');
    assert.equal(res.body.user.passwordHash, undefined, 'passwordHash must never be exposed');

    // Verify existing user record was updated in place (no duplicate user created)
    const userCount = await User.countDocuments({ email: googleOnlyUser.email });
    assert.equal(userCount, 1, 'Only 1 user record should exist with this email');

    const updatedUser = await User.findOne({ email: googleOnlyUser.email }).select('+passwordHash');
    assert.ok(updatedUser.passwordHash, 'passwordHash must be stored in DB');
    assert.equal(updatedUser.googleId, googleOnlyUser.googleId, 'googleId must be preserved');
    assert.ok(await updatedUser.comparePassword('MyBrandNewPassword123!'), 'User must be able to verify new password');
  });

  test('25. Linked account (both auth methods): can change password and cannot call set-password again', async () => {
    const googleUserDoc = await User.findOne({ email: googleOnlyUser.email });
    const userToken = signAccessToken(googleUserDoc);

    // 1. Cannot call set-password anymore
    const setAgainRes = await request(app)
      .post('/api/auth/set-password')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ password: 'YetAnotherPassword123!' });

    assert.equal(setAgainRes.status, 400);
    assert.equal(setAgainRes.body.error, 'PasswordAlreadySet');

    // 2. CAN change password using change-password endpoint
    const changeRes = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        currentPassword: 'MyBrandNewPassword123!',
        newPassword: 'UpdatedPassword999!',
      });

    assert.equal(changeRes.status, 200);
    assert.equal(changeRes.body.success, true);
    assert.equal(changeRes.body.user.hasPassword, true);
    assert.equal(changeRes.body.user.googleLinked, true);
  });
  test('refresh token is consumed at most once under concurrent requests', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: testOtherCustomer.email, password: testOtherCustomer.password });
    assert.equal(login.status, 200);
    const cookie = extractCookie(login.headers['set-cookie']);
    const responses = await Promise.all(Array.from({ length: 4 }, () => request(app).post('/api/auth/refresh').set('Cookie', cookie)));
    assert.equal(responses.filter(response => response.status === 200).length, 1);
    assert.ok(responses.every(response => [200, 403, 409].includes(response.status)));
  });

});

