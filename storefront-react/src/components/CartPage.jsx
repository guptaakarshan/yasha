import {navigate} from '../services/router';
export default function CartPage({shopping}){
 const {cart,loading}=shopping;
 return <section className="max-w-5xl mx-auto p-6 md:p-12 text-cocoa-ink"><h1 className="font-serif text-4xl mb-6">Your shopping cart</h1>
 {loading&&<p role="status">Updating cart...</p>}
 {!loading&&!shopping.cartReady&&<p role="status">Your cart is unavailable. <button type="button" className="underline" onClick={shopping.retry}>Retry cart</button></p>}
 {!loading&&shopping.cartReady&&!cart.length&&<p>Your cart is empty. Explore the pantry to add products.</p>}
 {cart.map(item=><article key={item.id} className="flex flex-wrap gap-5 border-b border-border-warm py-6"><img src={item.image} alt={item.name} className="w-24 h-24 object-cover rounded-lg"/><div className="flex-1 min-w-0 break-words"><h2>{item.name}</h2><p>{item.variantName} | {item.sku}</p><p>INR {(item.sellingPricePaise/100).toFixed(2)}</p><div className="flex gap-4"><button disabled={loading} onClick={()=>shopping.quantity(item.id,-1)} aria-label={`Decrease ${item.name}`}>-</button><span>{item.qty}</span><button disabled={loading||item.qty>=item.availableStock} onClick={()=>shopping.quantity(item.id,1)} aria-label={`Increase ${item.name}`}>+</button><button disabled={loading} onClick={()=>shopping.remove(item.id)}>Remove</button></div></div><p>INR {(item.subtotalPaise/100).toFixed(2)}</p></article>)}
 {shopping.cartReady&&<p className="my-6">{cart.reduce((n,i)=>n+i.qty,0)} items | Subtotal INR {(cart.reduce((n,i)=>n+i.subtotalPaise,0)/100).toFixed(2)}</p>}
 <div className="flex flex-wrap gap-6"><button disabled={loading||!cart.length} onClick={()=>navigate('/checkout')} className="bg-terracotta-accent text-white rounded-lg px-5 py-3">Proceed to checkout</button><button disabled={loading||!shopping.cartReady} onClick={shopping.revalidate}>Check prices and availability</button><button disabled={loading||!cart.length} onClick={shopping.clear}>Clear cart</button></div></section>;
}
