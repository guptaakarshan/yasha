import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apiFetch, readJson, configureSession } from '../src/services/client.js';
test('authenticated request retries once after refresh', async () => {
  let calls = 0; let refreshes = 0;
  configureSession({ getToken: () => 'old', refresh: async () => { refreshes++; return 'new'; } });
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => { calls++; assert.equal(options.headers.get('Authorization'), calls === 1 ? 'Bearer old' : 'Bearer new'); return new Response('{}', { status: calls === 1 ? 401 : 200 }); };
  try { assert.equal((await apiFetch('/api/orders')).status, 200); assert.equal(calls, 2); assert.equal(refreshes, 1); }
  finally { globalThis.fetch = original; }
});
test('JSON errors retain server code and reject malformed responses', async () => {
  await assert.rejects(readJson(new Response(JSON.stringify({ message: 'Denied', error: 'Forbidden' }), { status: 403 })), e => e.error === 'Forbidden' && e.status === 403);
  await assert.rejects(readJson(new Response('<html>')), /invalid response/);
});
test('network failures are actionable', async () => {
  const original = globalThis.fetch; globalThis.fetch = async () => { throw new Error('network'); };
  try { await assert.rejects(apiFetch('/api/products'), /Unable to reach/); } finally { globalThis.fetch = original; }
});

test('credentials never go to unrelated URLs', async () => {
  await assert.rejects(apiFetch('https://untrusted.example/path'), /Only application/);
});
test('authenticated auth endpoints refresh and concurrent failures share refresh', async () => {
  let token = 'expired'; let refreshes = 0;
  configureSession({ getToken: () => token, refresh: async () => { refreshes++; await new Promise(resolve => setTimeout(resolve, 10)); token = 'fresh'; return token; } });
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => new Response('{}', { status: options.headers.get('Authorization') === 'Bearer fresh' ? 200 : 401 });
  try {
    const responses = await Promise.all([apiFetch('/api/auth/me'), apiFetch('/api/orders'), apiFetch('/api/auth/change-password')]);
    assert.ok(responses.every(response => response.status === 200)); assert.equal(refreshes, 1);
  } finally { globalThis.fetch = original; }
});
test('empty JSON and server failures are safely rejected, 204 is supported', async () => {
  await assert.rejects(readJson(new Response('null')), /invalid response/);
  assert.deepEqual(await readJson(new Response(null, { status: 204 })), {});
});

test('auth service exports preserve refresh, logout and reset contracts', async () => {
  const service = await import('../src/services/authService.js');
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ success: true, accessToken: 'valid' }));
  try {
    assert.equal((await service.refreshSession()).accessToken, 'valid');
    assert.equal((await service.logoutUser()).success, true);
    assert.equal((await service.logoutAllDevices('valid')).success, true);
    assert.equal((await service.requestPasswordReset('qa@example.com')).success, true);
    assert.equal((await service.resetPasswordWithToken('token', 'Password123!')).success, true);
  } finally { globalThis.fetch = original; }
});

test('JSON cancellation stays an AbortError rather than a failed server response',async()=>{
 const abort=new DOMException('Aborted','AbortError');
 await assert.rejects(readJson({status:200,ok:true,json:async()=>{throw abort;}}),error=>error.name==='AbortError');
});

test('API validation errors retain field messages for checkout correction',async()=>{
 await assert.rejects(readJson(new Response(JSON.stringify({success:false,error:'ValidationError',message:'Check fields',messages:['shippingAddress.pinCode: Invalid PIN']}),{status:400})),e=>e.messages?.[0].includes('pinCode')&&e.status===400);
});


test('a delayed authorization failure cannot replay a cart mutation under another account', async () => {
  const jwt = sub => 'header.' + btoa(JSON.stringify({sub})) + '.signature';
  const previousFetch = globalThis.fetch;
  let token = jwt('customer-a');
  let calls = 0;
  configureSession({getToken: () => token, refresh: async () => token});
  globalThis.fetch = async () => {
    calls++;
    token = jwt('customer-b');
    return new Response('{}', {status:401});
  };
  try {
    assert.equal((await apiFetch('/api/cart', {method:'PUT',body:'{}'})).status, 401);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = previousFetch;
  }
});
