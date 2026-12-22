import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const origin = 'https://yashanaturals.com';
const output = fileURLToPath(new URL('../../storefront-react/public/images/yasha-catalog/', import.meta.url));
const categoryMap = { 'flours-sattu-millets': 'Flours', 'ground-spices': 'Spices', 'namkeen-snacks': 'Roasted Namkeen' };
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '\u2013', mdash: '\u2014', rsquo: '\u2019', lsquo: '\u2018', rdquo: '\u201d', ldquo: '\u201c', hellip: '\u2026' };

export function plain(value = '') {
  return value.replace(/<\/?(?:p|div|li|br|tr|h[1-6])\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, name) => {
      if (name[0] !== '#') return entities[name] ?? match;
      const code = name[1].toLowerCase() === 'x' ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }).split('\n').map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
}

export function pack(value) {
  const match = value.match(/(\d+(?:\.\d+)?)\s*(kg|g)\b/i);
  if (!match) throw new Error('No published gram or kilogram pack weight: ' + value);
  const packageSize = Number(match[1]);
  const unit = match[2].toLowerCase();
  if (!Number.isFinite(packageSize) || packageSize <= 0) throw new Error('Invalid package weight');
  return { packageSize, unit, weightGrams: unit === 'kg' ? packageSize * 1000 : packageSize };
}

function priceOf(prices) {
  if (prices?.currency_code !== 'INR' || prices.currency_minor_unit !== 2) throw new Error('Expected INR in paise');
  const sellingPricePaise = Number(prices.price);
  const mrpPaise = Number(prices.regular_price);
  if (![sellingPricePaise, mrpPaise].every(Number.isSafeInteger) || sellingPricePaise <= 0 || mrpPaise < sellingPricePaise) {
    throw new Error('Missing or invalid published price/MRP');
  }
  return { sellingPricePaise, mrpPaise };
}

export async function collect(manifestPath) {
  await mkdir(output, { recursive: true });
  let accessRules;
  async function get(url) {
    const target = new URL(url, origin);
    if (target.origin !== origin || (accessRules && !accessRules.test(target.pathname + target.search))) {
      throw new Error('Source URL is outside the allowed public catalog: ' + target);
    }
    await delay(250);
    const response = await fetch(target, { redirect: 'error', signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw Object.assign(new Error('HTTP ' + response.status + ' for ' + target), { status: response.status });
    return response;
  }
  const robots = await (await get('/robots.txt')).text();
  const rules = [...robots.matchAll(/^\s*(Allow|Disallow):\s*([^\s#]+)/gim)].map(([, kind, path]) => ({
    allow: kind.toLowerCase() === 'allow', path,
    pattern: new RegExp('^' + path.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replaceAll('*', '.*').replace(/\\\$$/, '$')),
  })).sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  accessRules = { test: path => rules.find(rule => rule.pattern.test(path))?.allow ?? true };

  async function pages(path) {
    const rows = [];
    let expected;
    for (let page = 1; page <= 100; page++) {
      const url = new URL(path, origin);
      url.searchParams.set('per_page', '25');
      url.searchParams.set('page', String(page));
      const response = await get(url);
      const rawTotal = response.headers.get('x-wp-total');
      if (rawTotal !== null) expected ??= Number(rawTotal);
      const entries = await response.json();
      if (!Array.isArray(entries)) throw new Error('Unexpected catalog response');
      rows.push(...entries);
      const rawPages = response.headers.get('x-wp-totalpages');
      if ((rawPages !== null && page >= Number(rawPages)) || entries.length < 25) {
        if ((expected !== undefined && rows.length !== expected) || new Set(rows.map(row => row.id)).size !== rows.length) {
          throw new Error('Pagination count or uniqueness check failed for ' + path);
        }
        return rows;
      }
    }
    throw new Error('Pagination limit exceeded for ' + path);
  }

  const parents = await pages('/wp-json/wc/store/v1/products');
  const variations = await pages('/wp-json/wc/store/v1/products?type=variation');
  const categories = await pages('/wp-json/wc/store/v1/products/categories');
  const failures = [];
  const noImage = [];
  const files = new Map();
  const cached = new Map();
  try {
    const previous = JSON.parse(await readFile(manifestPath, 'utf8'));
    for (const entry of previous.images || []) cached.set(entry.source, entry);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  async function saveImage(image) {
    if (!image?.src || /placeholder/i.test(image.src)) return null;
    const source = [...(image.srcset || '').matchAll(/(https:\/\/[^\s,]+)\s+(\d+)w/g)]
      .sort((a, b) => Number(b[2]) - Number(a[2]))[0]?.[1] || image.src;
    if (!files.has(source)) {
      try {
        const old = cached.get(source);
        let entry;
        if (old && /^[a-f0-9]{64}\.(png|jpg|webp)$/.test(old.file)) {
          try {
            const data = await readFile(resolve(output, old.file));
            if (createHash('sha256').update(data).digest('hex') === old.file.split('.')[0]) entry = old;
          } catch (error) { if (error.code !== 'ENOENT') throw error; }
        }
        if (!entry) {
          const response = await get(source);
          const data = Buffer.from(await response.arrayBuffer());
          const extension = data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) && data.length > 33 ? 'png'
            : data.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) && data.at(-2) === 255 && data.at(-1) === 217 ? 'jpg'
            : data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP' ? 'webp' : null;
          if (!extension || !response.headers.get('content-type')?.startsWith('image/')) throw new Error('Invalid image response');
          const file = createHash('sha256').update(data).digest('hex') + '.' + extension;
          const destination = resolve(output, file);
          try { await writeFile(destination, data, { flag: 'wx' }); }
          catch (error) {
            if (error.code !== 'EEXIST') throw error;
            if (!(await readFile(destination)).equals(data)) throw new Error('Existing image checksum mismatch: ' + file);
          }
          entry = { source, file, bytes: data.length };
        }
        files.set(source, entry);
      } catch (error) {
        if ([401, 403, 429].includes(error.status)) throw error;
        failures.push({ source, reason: error.message });
        files.set(source, null);
      }
    }
    const result = files.get(source);
    return result && { id: String(image.id || result.file), label: plain(image.name || '') || 'Product photo',
      alt: plain(image.alt || ''), src: '/images/yasha-catalog/' + result.file };
  }

  async function gallery(images = []) {
    const result = [];
    for (const item of images) {
      const saved = await saveImage(item);
      if (saved && !result.some(entry => entry.src === saved.src)) result.push(saved);
    }
    return result;
  }

  const products = [];
  for (const product of parents) {
    const matches = product.type === 'variable' ? variations.filter(variant => variant.parent === product.id) : [product];
    if (!matches.length || (product.type === 'variable' &&
      (matches.length !== product.variations.length || product.variations.some(entry => !matches.some(row => row.id === entry.id))))) {
      throw new Error('Incomplete variants for ' + product.slug);
    }
    const category = categoryMap[product.categories[0]?.slug];
    if (!category || !/^[a-z0-9-]+$/.test(product.slug)) throw new Error('Unmapped category or slug for ' + product.name);
    let photos = await gallery(product.images);
    if (!photos.length) {
      // Inspect only the product gallery, excluding the logo and WooCommerce fallback.
      const html = await (await get(product.permalink)).text();
      const candidates = [...html.matchAll(/data-large_image="([^"]+)"/gi)]
        .map(([, source]) => ({ src: plain(source), name: plain(product.name) }));
      photos = await gallery(candidates);
    }
    const mapped = [];
    for (const variant of matches) {
      const weight = pack(variant.variation || product.name);
      mapped.push({ variantId: 'woo-' + variant.id, sku: 'YASHA-WOO-' + variant.id, name: weight.packageSize + weight.unit,
        ...weight, ...priceOf(variant.prices), sourceInStock: variant.is_in_stock ?? null,
        sourceBackorder: variant.is_on_backorder ?? null, available: true,
        images: (variant === product ? [] : await gallery(variant.images)).map(({ src, alt }) => ({ src, alt })) });
    }
    if (!photos.length) photos = [...new Map(mapped.flatMap(variant => variant.images).map(photo => [photo.src, {
      ...photo, id: photo.src.split('/').at(-1), label: 'Package photo',
    }])).values()];
    if (!photos.length) noImage.push(product.slug);
    const name = plain(product.name);
    const detailedDescription = plain(product.description);
    const shortDescription = plain(product.short_description);
    products.push({ id: 'woo-' + product.id, slug: product.slug, name, category,
      displayCategory: plain(product.categories[0].name), shortDescription, detailedDescription,
      desc: shortDescription || detailedDescription || name,
      image: photos[0]?.src || '', galleryImages: photos, size: mapped.map(row => row.name).join(' / '),
      price: Math.min(...mapped.map(row => row.sellingPricePaise)) / 100,
      sourceUrl: product.permalink, sourceCategories: product.categories.map(row => ({
        id: row.id, name: plain(row.name), slug: row.slug, parent: categories.find(entry => entry.id === row.id)?.parent ?? null,
      })), variants: mapped });
  }

  const manifest = { source: origin, extractedAt: new Date().toISOString(), products, categories, noImage, failures,
    images: [...files.values()].filter(Boolean) };
  const temporary = manifestPath + '.' + randomUUID() + '.tmp';
  await writeFile(temporary, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
  await rename(temporary, manifestPath);
  console.log(JSON.stringify({ products: products.length, variants: products.reduce((sum, row) => sum + row.variants.length, 0),
    uniqueImages: new Set(manifest.images.map(row => row.file)).size, noImage, failures }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await collect(resolve(process.argv[2] || 'yasha-catalog.json')); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
