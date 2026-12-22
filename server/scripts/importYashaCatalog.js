import { readFile, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { databaseConfig } from '../src/config/env.js';
import { connectDB } from '../src/config/db.js';
import Product from '../src/models/Product.js';
import Variant from '../src/models/Variant.js';
import { transaction } from '../src/services/orderPlacement.js';

const source = 'https://yashanaturals.com';
const imageDirectory = fileURLToPath(new URL('../../storefront-react/public/images/yasha-catalog/', import.meta.url));
const [manifestFile, ...flags] = process.argv.slice(2);
const apply = flags.includes('--apply');
const archiveSamples = flags.includes('--archive-samples');
const sampleTag = 'repository-catalog-v1';

const productFields = ['id', 'slug', 'name', 'category', 'displayCategory', 'shortDescription',
  'detailedDescription', 'desc', 'image', 'galleryImages', 'size', 'price', 'sourceUrl', 'sourceCategories'];
const variantFields = ['variantId', 'sku', 'name', 'packageSize', 'unit', 'weightGrams',
  'sellingPricePaise', 'mrpPaise', 'sourceInStock', 'sourceBackorder', 'available', 'images'];

function requireFields(value, fields, label) {
  if (!value || Object.keys(value).some(key => !fields.includes(key))) {
    throw new Error('Unexpected fields in ' + label);
  }
}

async function main() {
  if (!manifestFile || flags.some(flag => !['--apply', '--archive-samples'].includes(flag))) {
    throw new Error('Usage: node scripts/importYashaCatalog.js <manifest.json> [--apply] [--archive-samples]');
  }
  const manifest = JSON.parse(await readFile(resolve(manifestFile), 'utf8'));
  if (manifest.source !== source || !Array.isArray(manifest.products) || !manifest.products.length || !Array.isArray(manifest.failures) || manifest.failures.length) {
    throw new Error('A complete source manifest without failed downloads is required');
  }
  const ids = new Set();
  const slugs = new Set();
  const variants = new Set();
  const images = new Set();
  const verifyImage = async url => {
    if (!url) return;
    const match = url.match(/^\/images\/yasha-catalog\/([a-f0-9]{64})\.(png|jpg|webp)$/);
    if (!match) throw new Error('Invalid local catalog image path: ' + url);
    if (images.has(url)) return;
    const data = await readFile(resolve(imageDirectory, match[0].split('/').at(-1)));
    if (createHash('sha256').update(data).digest('hex') !== match[1]) throw new Error('Image checksum mismatch: ' + url);
    images.add(url);
  };

  for (const entry of manifest.products) {
    const { variants: rows, ...product } = entry;
    requireFields(product, productFields, 'product');
    const sourceUrl = new URL(product.sourceUrl);
    if (!/^woo-\d+$/.test(product.id) || !/^[a-z0-9-]+$/.test(product.slug) ||
      sourceUrl.href !== source + '/product/' + product.slug + '/' || ids.has(product.id) || slugs.has(product.slug) ||
      !Array.isArray(rows) || !rows.length) {
      throw new Error('Invalid or duplicate product: ' + product.id);
    }
    ids.add(product.id);
    slugs.add(product.slug);
    const candidate = new Product({ ...product, catalogVersion: 2, status: 'published' });
    await candidate.validate();
    for (const url of [product.image, ...product.galleryImages.map(photo => photo.src)]) await verifyImage(url);
    for (const row of rows) {
      requireFields(row, variantFields, 'variant');
      if (typeof row.available !== 'boolean' || ![null, true, false].includes(row.sourceInStock)
        || ![null, true, false].includes(row.sourceBackorder)) throw new Error('Invalid source stock state');
      if (!/^woo-\d+$/.test(row.variantId) || row.sku !== 'YASHA-WOO-' + row.variantId.slice(4) || variants.has(row.variantId)) {
        throw new Error('Invalid or duplicate variant: ' + row.variantId);
      }
      variants.add(row.variantId);
      await new Variant({ ...row, product: candidate._id, onHand: 0, reserved: 0 }).validate();
      for (const photo of row.images) await verifyImage(photo.src);
    }
  }
  const summary = { products: ids.size, variants: variants.size, images: images.size, missingImages: manifest.products.filter(product => !product.image).length };
  if (!apply) { console.log(JSON.stringify({ dryRun: true, ...summary })); return; }

  const { dbName } = databaseConfig();
  const isTest = process.env.NODE_ENV === 'test';
  if (!isTest && (process.env.NODE_ENV !== 'development' || /prod|live/i.test(dbName) || process.env.SEED_DEVELOPMENT_DB !== dbName)) {
    throw new Error('Apply requires an explicitly confirmed development database');
  }
  await connectDB();
  try {
    if (mongoose.connection.name !== dbName) throw new Error('Database target mismatch');
    await Promise.all([Product.init(), Variant.init()]);
    const result = await transaction(async session => {
      const removedProduct = await Product.exists({ id: { $regex: /^woo-\d+$/, $nin: [...ids] },
        sourceUrl: { $regex: /^https:\/\/yashanaturals\.com\/product\// }, status: 'published' }).session(session);
      if (removedProduct) throw new Error('Source snapshot omits an existing published source product. Review before importing.');
      const existing = await Product.find({ $or: [{ id: { $in: [...ids] } }, { slug: { $in: [...slugs] } },
        ...(archiveSamples ? [{ seedSource: sampleTag, status: { $ne: 'archived' } }] : [])] }).session(session).lean();
      const sampleRows = existing.filter(row => archiveSamples && row.seedSource === sampleTag && (row.status !== 'archived' || slugs.has(row.slug)));
      for (const row of existing) {
        if (ids.has(row.id) && !row.sourceUrl?.startsWith(source + '/product/')) throw new Error('Conflicting product ID: ' + row.id);
        if (slugs.has(row.slug) && !ids.has(row.id) && (!archiveSamples || row.seedSource !== sampleTag)) {
          throw new Error('Conflicting managed slug: ' + row.slug);
        }
      }
      const oldVariants = await Variant.find({ product: { $in: existing.map(row => row._id) } }).session(session).lean();
      const removedVariant = oldVariants.find(row => /^woo-\d+$/.test(row.variantId) && !row.archived && !variants.has(row.variantId));
      if (removedVariant) throw new Error('Source snapshot omits an existing active variant: ' + removedVariant.variantId);
      const backup = resolve(tmpdir(), 'yasha-catalog-backup-' + randomUUID() + '.json');
      await writeFile(backup, mongoose.mongo.BSON.EJSON.stringify({ database: dbName, products: existing, variants: oldVariants }, { relaxed: false }), { flag: 'wx' });

      for (const row of sampleRows) {
        const update = { status: 'archived' };
        if (slugs.has(row.slug)) update.slug = row.slug + '-legacy-' + row._id;
        await Product.updateOne({ _id: row._id }, { $set: update, $inc: { __v: 1 } }, { session });
      }

      let newProducts = 0;
      let newVariants = 0;
      for (const entry of manifest.products) {
        const { variants: rows, ...fields } = entry;
        let product = await Product.findOne({ id: fields.id }).session(session);
        if (product) {
          product.set(fields);
          await product.save({ session });
        } else {
          [product] = await Product.create([{ ...fields, catalogVersion: 2, status: 'published' }], { session });
          newProducts++;
        }
        for (const row of rows) {
          const { available, ...values } = row;
          const variant = await Variant.findOne({ variantId: row.variantId }).session(session);
          if (variant) {
            if (!variant.product.equals(product._id)) throw new Error('Variant identity conflict: ' + row.variantId);
            variant.set(values);
            if (values.sourceInStock === false || values.sourceBackorder === true) variant.available = false;
            await variant.save({ session });
          } else {
            await Variant.create([{ ...values, product: product._id, available: available && values.sourceInStock !== false && values.sourceBackorder !== true, onHand: 0, reserved: 0 }], { session });
            newVariants++;
          }
        }
      }
      return { ...summary, newProducts, newVariants, archivedSamples: sampleRows.length, backup };
    });
    console.log(JSON.stringify(result));
  } finally {
    await mongoose.disconnect();
  }
}

try { await main(); }
catch (error) { console.error(error.message); process.exitCode = 1; }
