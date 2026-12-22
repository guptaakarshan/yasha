import { navigate } from '../services/router';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const formatPrice = paise => inr.format(paise / 100);
const textButton = 'font-semibold text-cocoa-ink underline decoration-[#D8B4A0] underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8C5844] disabled:opacity-50';
const primaryButton = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#9C533F] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#814132] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8C5844] disabled:opacity-50';

function Icon({ children }) {
  return <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{children}</span>;
}

export default function CartPage({ shopping }) {
  const { cart, cartReady, loading } = shopping;
  const itemCount = cart.reduce((total, item) => total + item.qty, 0);
  const subtotal = cart.reduce((total, item) => total + item.subtotalPaise, 0);
  const itemLabel = itemCount === 1 ? '1 item' : `${itemCount} items`;

  return (
    <section className="mx-auto max-w-[1320px] px-5 py-9 text-cocoa-ink sm:px-8 sm:py-12 lg:px-14 lg:py-16">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-border-warm pb-6 sm:mb-9">
        <h1 className="font-serif text-[clamp(2.5rem,6vw,4rem)] leading-none tracking-tight">Your shopping cart</h1>
        <a href="/products" onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          navigate('/products');
        }} className={`inline-flex min-h-11 items-center gap-2 text-sm ${textButton}`}>
          <Icon>west</Icon> Continue shopping
        </a>
      </header>

      {loading && <p role="status" className="mb-4 text-sm text-[#715849]">Updating cart...</p>}

      {!cart.length ? (
        <div className="rounded-2xl border border-border-warm bg-[#FFFCF7] px-6 py-12 text-center sm:py-16">
          <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-[#F6E9DF] text-[#9C533F]"><Icon>shopping_bag</Icon></div>
          {cartReady ? (
            <>
              <h2 className="font-serif text-3xl">Your cart is empty</h2>
              <p className="mb-6 mt-2 text-sm text-[#715849]">Explore the pantry to add products.</p>
              <button type="button" className={primaryButton} onClick={() => navigate('/products')}>Browse products <Icon>east</Icon></button>
            </>
          ) : loading ? (
            <p className="font-serif text-3xl">Loading your cart</p>
          ) : (
            <>
              <h2 className="mb-5 font-serif text-3xl">Your cart is unavailable</h2>
              <button type="button" className={primaryButton} onClick={shopping.retry}>Retry cart</button>
            </>
          )}
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] xl:grid-cols-[minmax(0,1fr)_24rem] xl:gap-9">
          <div className="min-w-0 rounded-2xl border border-border-warm bg-[#FFFCF7]">
            <div className="flex items-center justify-between gap-4 border-b border-border-warm px-4 py-4 sm:px-6">
              <h2 className="font-serif text-2xl">Cart items</h2>
              <p className="rounded-full bg-[#F4ECE2] px-3 py-1 text-xs font-semibold text-[#715849]">{itemLabel}</p>
            </div>

            <div className="divide-y divide-border-warm">
              {cart.map(item => (
                <article key={item.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-x-4 gap-y-2 px-4 py-5 sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:gap-x-5 sm:px-6">
                  {item.image ? <img src={item.image} alt={item.name} className="row-span-2 aspect-square w-full rounded-xl bg-[#F4ECE2] object-cover sm:row-span-1" />
                    : <span className="row-span-2 grid aspect-square place-items-center rounded-xl bg-[#F4ECE2] p-1 text-center text-[10px] sm:row-span-1">Photo unavailable</span>}
                  <div className="min-w-0">
                    <h3 className="break-words font-serif text-[1.65rem] leading-tight">{item.name}</h3>
                    <p className="mt-1 text-sm font-medium text-[#715849]">{item.variantName}</p>
                    <p className="mt-1 break-all text-xs text-[#715849]">{item.sku}</p>
                    {item.qty > 1 && <p className="mt-1 text-xs text-[#715849]">{formatPrice(item.sellingPricePaise)} each</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                      <div role="group" aria-label={`Quantity for ${item.name}, ${item.variantName}`} className="inline-flex items-center overflow-hidden rounded-lg border border-[#E5D5C5] bg-[#FBF6ED]">
                        <button type="button" disabled={loading} onClick={() => shopping.quantity(item.id, -1)} aria-label={`Decrease ${item.name}`} className="grid size-11 place-items-center text-lg hover:bg-[#F2E5D8] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#8C5844] disabled:opacity-40">−</button>
                        <span className="min-w-7 text-center text-sm font-semibold tabular-nums" aria-live="polite">{item.qty}</span>
                        <button type="button" disabled={loading || item.qty >= item.availableStock} onClick={() => shopping.quantity(item.id, 1)} aria-label={`Increase ${item.name}`} className="grid size-11 place-items-center text-lg hover:bg-[#F2E5D8] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#8C5844] disabled:opacity-40">+</button>
                      </div>
                      <button type="button" disabled={loading} onClick={() => shopping.remove(item.id)} aria-label={`Remove ${item.name}, ${item.variantName}`} className={`min-h-11 text-xs ${textButton}`}>Remove</button>
                    </div>
                  </div>
                  <p className="col-start-2 text-base font-semibold tabular-nums sm:col-start-3 sm:row-start-1 sm:pt-1 sm:text-right">{formatPrice(item.subtotalPaise)}</p>
                </article>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-5 border-t border-border-warm px-4 py-2 sm:px-6">
              <button type="button" disabled={loading || !cartReady} onClick={shopping.revalidate} className={`min-h-11 text-xs sm:text-sm ${textButton}`}>Check prices and availability</button>
              <button type="button" disabled={loading} onClick={shopping.clear} className={`min-h-11 text-xs sm:text-sm ${textButton}`}>Clear cart</button>
            </div>
          </div>

          <aside aria-labelledby="cart-summary-title" className="rounded-2xl border border-border-warm bg-[#F7EFE3] p-5 sm:p-6 lg:sticky lg:top-28">
            <h2 id="cart-summary-title" className="font-serif text-3xl">Order summary</h2>
            <dl className="mt-5 border-y border-border-warm py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <dt className="text-sm font-semibold">Subtotal</dt>
                <dd className="font-serif text-3xl leading-none tabular-nums">{formatPrice(subtotal)}</dd>
              </div>
            </dl>
            <p className="mb-5 mt-3 text-sm leading-relaxed text-[#715849]">Delivery charges and applicable taxes are calculated at checkout.</p>
            <button type="button" disabled={loading || !cartReady} onClick={() => navigate('/checkout')} className={`w-full ${primaryButton}`}>
              Proceed to checkout<span aria-hidden="true" className="material-symbols-outlined text-[20px] after:content-['east']" />
            </button>
          </aside>
        </div>
      )}
    </section>
  );
}
