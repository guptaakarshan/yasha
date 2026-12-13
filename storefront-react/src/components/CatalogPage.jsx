import { apiFetch, readJson } from '../services/client';
import { useEffect, useState } from 'react';
import { ProductCard } from './AllProductsPage';
import { loadCatalog } from '../services/catalog';
import { navigate, useRoute, categorySlug } from '../services/router';
export default function CatalogPage({ onSelectProduct, addToCart, wishlist, onToggleWishlist }) {
 const route = useRoute(); const query = new URLSearchParams(route.split('?')[1]);
 const categoryPath = route.split('?')[0].startsWith('/category/') ? route.split('?')[0].slice(10) : '';
 const [categories, setCategories] = useState(null);
 const [categoryError,setCategoryError] = useState('');
 const category = categories?.find(name => categorySlug(name) === categoryPath);
 const waitingForCategory = !!categoryPath && !categories && !categoryError;
 const categoryUnavailable = !!categoryPath && !category && !waitingForCategory;
 const [result, setResult] = useState({ data: [], total: 0, pages: 0 });
 const [loading,setLoading] = useState(true); const [error,setError] = useState(''); const [retry,setRetry] = useState(0);
 const [term,setTerm] = useState(query.get('search') || '');
 const update = (key,value, replace = false) => { const params = new URLSearchParams(window.location.search); if (value) params.set(key,value); else params.delete(key); if (key !== 'page') params.delete('page'); navigate(`${window.location.pathname}?${params}`,replace); };
 useEffect(() => { setTerm(new URLSearchParams(route.split('?')[1]).get('search') || ''); },[route]);
 useEffect(() => { const timer = setTimeout(() => { if (term !== (new URLSearchParams(window.location.search).get('search') || '')) update('search',term,true); },300); return () => clearTimeout(timer); },[term]);
 useEffect(() => {
  const controller = new AbortController(); setLoading(true); setError('');
  const params = new URLSearchParams(route.split('?')[1]); params.set('limit','12');
  if (categoryPath && !category) return () => controller.abort();
  if (category) params.set('category',category);
  loadCatalog(params,controller.signal).then(data => { if(!controller.signal.aborted) setResult(data); }).catch(e => { if(!controller.signal.aborted && e.name !== 'AbortError') setError(e.message); }).finally(() => { if(!controller.signal.aborted) setLoading(false); });
  return () => controller.abort();
 },[route,retry,categoryPath,category]);
 useEffect(() => {
  const controller = new AbortController();
  setCategoryError('');
  readJsonResult();
  async function readJsonResult() { try {
    const data = await readJson(await apiFetch('/api/products/stats/categories', { signal:controller.signal }));
    if(!controller.signal.aborted) { setCategories(Object.keys(data.data).filter(c=>c !== 'All Products')); setCategoryError(''); }
  } catch(e) { if(!controller.signal.aborted && e.name !== 'AbortError') setCategoryError(e.message); } }
  return ()=>controller.abort();
 },[retry]);

 return <section className="max-w-[1320px] mx-auto px-6 md:px-14 py-10 text-[#5D4336]">
  <h1 className="font-serif text-4xl mb-8">{categoryPath ? category || 'Category' : 'Our Pantry'}</h1>
  <div className="flex flex-wrap gap-3 mb-8">
   <input aria-label="Search products" placeholder="Search products" maxLength={200} value={term} onChange={e => setTerm(e.target.value)} className="rounded-lg border p-3" />
   <select aria-label="Category" disabled={!categories} value={categoryPath ? category || '' : query.get('category') || ''} onChange={e => {
    if(!categoryPath){update('category',e.target.value);return;}
    const params=new URLSearchParams(window.location.search);
    params.delete('page');
    if(e.target.value)params.set('category',e.target.value);else params.delete('category');
    navigate(`/products${params.size?'?'+params:''}`);
   }} className="rounded-lg border p-3 max-w-full"><option value="">All categories</option>{(categories||[]).map(c => <option key={c} value={c}>{c}</option>)}</select>
   <select aria-label="Price" value={query.get('filter') || ''} onChange={e => update('filter',e.target.value)} className="rounded-lg border p-3"><option value="">All prices</option><option value="under-200">Under INR 200</option><option value="200-300">INR 200 to 300</option><option value="above-300">Above INR 300</option></select>
   <select aria-label="Availability" value={query.get('availability') || ''} onChange={e => update('availability',e.target.value)} className="rounded-lg border p-3"><option value="">All availability</option><option value="in-stock">In stock</option><option value="out-of-stock">Out of stock</option></select>
   <select aria-label="Sort" value={query.get('sort') || 'newest'} onChange={e => update('sort',e.target.value)} className="rounded-lg border p-3"><option value="newest">Newest</option><option value="name">Name</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></select>
  </div>
  {categoryError && <p role="alert">{categoryError} <button onClick={()=>setRetry(n=>n+1)}>Retry categories</button></p>}
  {categoryUnavailable ? (!categoryError&&<p>Category not found. <button className="underline" onClick={()=>navigate('/products')}>Browse products</button></p>) : loading || waitingForCategory ? <div role="status" aria-label="Loading products" className="grid grid-cols-2 md:grid-cols-4 gap-6">{[1,2,3,4].map(n => <div key={n} className="animate-pulse bg-[#F4ECE2] h-80 rounded-xl" />)}</div> : error ? <div role="alert">{error} <button onClick={() => setRetry(n=>n+1)}>Retry</button></div> : <><p className="mb-4">{result.total} products</p>{!result.data.length && <p>No matching products. Try changing your filters.</p>}<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">{result.data.map(p => <ProductCard key={p.id} product={p} onSelectProduct={onSelectProduct} onAddToCart={()=>addToCart(p)} isWishlisted={wishlist.includes(p.id)} onToggleWishlist={()=>onToggleWishlist(p.id)} />)}</div><nav aria-label="Pagination" className="flex gap-6 mt-8"><button disabled={+(query.get('page')||1)<=1} onClick={()=>update('page',String(+(query.get('page')||1)-1))}>Previous</button><span>Page {query.get('page')||1} of {Math.max(result.pages,1)}</span><button disabled={+(query.get('page')||1)>=result.pages} onClick={()=>update('page',String(+(query.get('page')||1)+1))}>Next</button></nav></>}
 </section>;
}
