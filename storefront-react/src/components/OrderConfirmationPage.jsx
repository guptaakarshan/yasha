import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, readJson } from '../services/client';

const money = paise => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(paise / 100);

export default function OrderConfirmationPage({ orderNumber }) {
  const { isLoading } = useAuth();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [cancelling, setCancelling] = useState(false);
  const requestVersion = useRef(0);
  const endpoint = '/api/orders/' + encodeURIComponent(orderNumber);

  useEffect(() => {
    if (isLoading) return;
    const controller = new AbortController();
    const version = ++requestVersion.current;
    const isCurrent = () => !controller.signal.aborted && version === requestVersion.current;
    apiFetch(endpoint, { signal: controller.signal }).then(readJson)
      .then(result => { if (isCurrent()) setOrder(result.data); })
      .catch(failure => {
        if (!isCurrent()) return;
        if ([401, 403, 404].includes(failure.status)) setOrder(null);
        setError(failure.message);
      });
    return () => controller.abort();
  }, [endpoint, isLoading, retry]);

  async function cancel() {
    if (cancelling || !window.confirm('Cancel this order?')) return;
    ++requestVersion.current;
    setCancelling(true);
    setError('');
    try {
      const result = await readJson(await apiFetch(endpoint + '/cancel', { method: 'POST' }));
      setOrder(result.data);
    } catch (failure) {
      setError(failure.message);
      setRetry(n => n + 1);
    } finally {
      setCancelling(false);
    }
  }

  const snapshot = order?.snapshot;
  const address = snapshot?.shippingAddress;
  const canCancel = order?.orderStatus === 'confirmed' && order.paymentStatus === 'pending' &&
    ['unfulfilled', 'processing'].includes(order.fulfillmentStatus);

  return <section className="max-w-3xl mx-auto px-6 py-10 text-cocoa-ink break-words">
    <h1 className="font-serif text-4xl mb-4">{order?.status === 'cancelled' ? 'Order cancelled' : order ? 'Order details' : 'Your order'}</h1>
    {!order && !error && <p role="status">Loading order...</p>}
    {error && <div className="mb-4"><p role="alert">{error}</p><button type="button" className="underline" onClick={() => { setError(''); setRetry(n => n + 1); }}>Retry</button></div>}
    {order && <div className="bg-white/60 p-5 sm:p-7 rounded-xl border border-border-warm space-y-4">
      <p className="font-semibold">{order.orderNumber}</p>
      {order.status === 'confirmed' && <p role="status">Your order is confirmed.</p>}
      <dl className="grid sm:grid-cols-3 gap-3 capitalize">
        <div><dt>Order</dt><dd>{order.orderStatus || order.status}</dd></div>
        {order.fulfillmentStatus && <div><dt>Fulfillment</dt><dd>{order.fulfillmentStatus}</dd></div>}
        <div><dt>Payment</dt><dd>{order.paymentStatus}</dd></div>
      </dl>
      {address && <div><h2 className="font-semibold">Shipping address</h2><p>{[address.fullName, address.addressLine1, address.addressLine2,
        address.city, address.state, address.pinCode, address.country].filter(Boolean).join(', ')}</p>
        <p>{snapshot.delivery.label} · {snapshot.delivery.minBusinessDays}–{snapshot.delivery.maxBusinessDays} business days</p></div>}
      <ul className="space-y-2">{(snapshot?.items || order.items).map((item, index) =>
        <li key={item.variantId || index}>{item.name} · {item.variantName} × {item.qty} <span className="font-semibold">{money(item.subtotalPaise ?? item.subtotal * 100)}</span></li>)}</ul>
      <p className="font-semibold">{order.status !== 'cancelled' && order.paymentMethod === 'cod' && order.paymentStatus === 'pending'
        ? 'Amount due on delivery' : 'Order total'} {money(snapshot?.totals.totalPaise ?? order.pricing.total * 100)}</p>
      {order.confirmationEmailStatus === 'pending' && <p>Confirmation email is pending. <button type="button" className="underline" onClick={() => setRetry(n => n + 1)}>Check email status</button></p>}
      {order.confirmationEmailStatus === 'sent' && <p>Confirmation email sent to {order.customer.email}.</p>}
      {['failed', 'unconfigured'].includes(order.confirmationEmailStatus) && <p>Email confirmation is unavailable. Save this order reference.</p>}
      {canCancel && <button type="button" disabled={cancelling} onClick={cancel} className="underline">{cancelling ? 'Cancelling...' : 'Cancel order'}</button>}
    </div>}
    <a className="inline-block underline mt-5" href="/products">Continue shopping</a>
  </section>;
}
