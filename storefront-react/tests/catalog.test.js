import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adaptProduct, loadCatalog } from '../src/services/catalog.js';
test('catalog display adapter converts paise and preserves SKU data', () => {
 const product = adaptProduct({ id: 'test', minimumPricePaise: 12345, shortDescription: 'Food', variants: [{variantId:'sku-id',sku:'SKU'}] });
 assert.equal(product.price,123.45); assert.equal(product.desc,'Food'); assert.equal(product.variants[0].variantId,'sku-id');
 assert.equal(adaptProduct({minimumPricePaise:null}).price,null);
});
test('catalog forwards combined filters and never falls back to demo data', async () => {
 const original = globalThis.fetch;
 globalThis.fetch = async url => { assert.ok(url.includes('search=flour')); assert.ok(url.includes('availability=in-stock')); return new Response(JSON.stringify({success:true,data:[],total:0,pages:0})); };
 try { assert.equal((await loadCatalog('search=flour&availability=in-stock')).total,0); } finally { globalThis.fetch=original; }
});
