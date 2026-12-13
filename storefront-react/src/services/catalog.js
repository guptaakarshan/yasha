import { apiFetch, readJson } from './client.js';
export const adaptProduct = p => ({ ...p, desc: p.shortDescription || p.desc, price: p.minimumPricePaise == null ? null : p.minimumPricePaise / 100 });
export async function loadCatalog(query, signal) {
 const result = await readJson(await apiFetch(`/api/products?${query}`, { signal }));
 return { ...result, data: result.data.map(adaptProduct) };
}
