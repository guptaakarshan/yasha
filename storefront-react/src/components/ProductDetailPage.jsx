import { apiFetch, readJson } from '../services/client';
import { useState, useMemo, useEffect } from 'react';
import { ProductCard } from './AllProductsPage';

export default function ProductDetailPage({
  product,
  products: _products = [],
  onBackToHome,
  onBackToCatalog,
  onSelectProduct,
  isWishlisted,
  wishlist = [],
  onToggleWishlist,
  addToCart,
}) {
  // If no product is provided, fallback to first item (Turmeric / Garam Masala)
  const currentProduct = product;

  // Gallery images logic
  const [activeImgIndex, setActiveImgIndex] = useState(0);

  // Variant selector logic
  const variants = useMemo(() => (currentProduct.variants || []).filter(v => v.variantId && v.sku).map(v => ({
    ...v, id: v.variantId, price: v.sellingPricePaise / 100, originalPrice: v.mrpPaise / 100,
  })), [currentProduct]);

  const defaultVariant = variants[1]?.inStock ? variants[1] : variants.find(variant => variant.inStock) || variants[0];
  const [selectedVariantId, setSelectedVariantId] = useState(defaultVariant?.id);
  const [quantity, setQuantity] = useState(1);

  // Reset variant, image index, and quantity whenever product changes
  useEffect(() => {
    setActiveImgIndex(0);
    setQuantity(1);
    setSelectedVariantId(defaultVariant?.id);
  }, [currentProduct.id, defaultVariant]);

  const selectedVariant = variants.find((v) => v.id === selectedVariantId) || variants[0] || { name: 'Unavailable', price: 0, originalPrice: 0, inStock: false };
  const galleryImages = selectedVariant.images?.length ? selectedVariant.images : currentProduct.galleryImages?.length ? currentProduct.galleryImages : [{ id: 'main', src: currentProduct.image, alt: currentProduct.name, label: 'Overview' }];
  const unitPrice = selectedVariant.price;
  const originalPrice = selectedVariant.originalPrice;
  const discountPercent = originalPrice ? Math.round(((originalPrice - unitPrice) / originalPrice) * 100) : 0;
  const totalPrice = unitPrice * quantity;

  // Provenance metadata based on category
  const provenance = { origin: '', purity: '', heirloom: '' };

  // Similar items from the same category
  const [similarProducts,setSimilarProducts] = useState([]);
  const [relatedError,setRelatedError] = useState('');
  const [relatedRetry,setRelatedRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    readJsonResult();
    async function readJsonResult() { try {
      const result = await readJson(await apiFetch(`/api/products/${encodeURIComponent(currentProduct.slug || currentProduct.id)}/similar`, {signal:controller.signal}));
      if(!controller.signal.aborted) { setRelatedError(''); setSimilarProducts(result.data.map(p=>({...p,price:p.minimumPricePaise == null ? null : p.minimumPricePaise/100}))); }
    } catch(error) { if(!controller.signal.aborted) { setSimilarProducts([]); setRelatedError(error.message); } } }
    return ()=>controller.abort();
  },[currentProduct.id,currentProduct.slug,relatedRetry]);

  const handleAddToCart = () => {
    if (!selectedVariant.inStock || quantity > selectedVariant.availableStock) return;
    addToCart({
      id: `${currentProduct.id}-${selectedVariant.id}`,
      productId: currentProduct.id, variantId: selectedVariant.id, sku: selectedVariant.sku,
      sellingPricePaise: selectedVariant.sellingPricePaise, currency: 'INR',
      name: `${currentProduct.name} (${selectedVariant.name})`,
      price: unitPrice,
      qty: quantity,
      image: currentProduct.image,
    });
  };

  return (
    <div className="bg-[#FFF9F0] text-[#5D4336] font-body-md antialiased min-h-screen">
      {relatedError && <p role="alert" className="p-4">Related products: {relatedError} <button onClick={()=>setRelatedRetry(n=>n+1)}>Retry</button></p>}
      {/* ── Breadcrumb Bar ────────────────────────────────────────── */}
      <nav className="w-full bg-[#FFF9F0] border-b border-[#EADBCC]">
        <div className="max-w-[1320px] mx-auto px-6 md:px-12 h-12 flex items-center justify-between text-[13px]">
          <div className="flex items-center gap-2 text-[#7A6A60] overflow-x-auto whitespace-nowrap scrollbar-none">
            <button
              onClick={onBackToHome}
              className="hover:text-terracotta-accent transition-colors cursor-pointer"
            >
              Home
            </button>
            <span>/</span>
            <button
              onClick={onBackToCatalog}
              className="hover:text-terracotta-accent transition-colors cursor-pointer"
            >
              {currentProduct.category}
            </button>
            <span>/</span>
            <span className="text-[#4A3B32] font-semibold truncate max-w-[240px] sm:max-w-none">
              {currentProduct.name}
            </span>
          </div>

          <button
            onClick={onBackToCatalog}
            className="hidden sm:flex items-center gap-1.5 text-terracotta-accent font-semibold hover:text-[#B45D40] transition-colors cursor-pointer text-[12px] uppercase tracking-wider"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            <span>Back to All Products</span>
          </button>
        </div>
      </nav>

      {/* ── Main Product Overview Section ─────────────────────────── */}
      <div className="max-w-[1320px] mx-auto px-6 md:px-12 py-10 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">

          {/* LEFT COLUMN: Gallery & Provenance Badges (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Main Stage Image */}
            <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#F4ECE2] border border-[#EADBCC] shadow-xs group">
              {/* Badges top-left */}
              <div className="absolute top-3.5 left-3.5 z-10 flex flex-wrap gap-2">
                {currentProduct.badge1 && (
                  <span className="bg-[#FAF2DC]/95 text-[#78622A] px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-xs backdrop-blur-xs border border-[#E8DEC8]">
                    {currentProduct.badge1}
                  </span>
                )}
                {currentProduct.badge2 && (
                  <span className="bg-white/90 text-[#4A3B32] px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-xs backdrop-blur-xs border border-[#EADBCC]">
                    {currentProduct.badge2}
                  </span>
                )}
                {!currentProduct.badge2 && (
                  <span className="bg-white/90 text-[#4A3B32] px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-xs backdrop-blur-xs border border-[#EADBCC]">
                    AMBIENT STONE-GROUND
                  </span>
                )}
              </div>

              {/* Archival Closeup Pill bottom-right */}
              <div className="absolute bottom-3.5 right-3.5 z-10">
                <div className="bg-white/95 text-[#4A3B32] px-3.5 py-1.5 rounded-full text-[11px] font-semibold flex items-center gap-1.5 shadow-sm border border-[#EADBCC] select-none">
                  <span className="material-symbols-outlined text-[15px] text-terracotta-accent">search</span>
                  <span className="uppercase tracking-wider text-[10px]">Archival Closeup</span>
                </div>
              </div>

              {/* Main Image */}
              <img
                src={galleryImages[activeImgIndex]?.src || currentProduct.image}
                alt={(galleryImages[activeImgIndex] || galleryImages[0]).alt || currentProduct.name}
                className="w-full h-full object-cover transition-all duration-500 group-hover:scale-105"
              />
            </div>

            {/* Thumbnails Row (4 cards) */}
            <div className="grid grid-cols-4 gap-3">
              {galleryImages.map((img, idx) => {
                const isActive = activeImgIndex === idx;
                return (
                  <button
                    key={img.id || img.src}
                    onClick={() => setActiveImgIndex(idx)}
                    className={`relative rounded-xl overflow-hidden aspect-[4/3] border-2 transition-all cursor-pointer group bg-[#F4ECE2] ${
                      isActive
                        ? 'border-[#8C5844] shadow-sm ring-2 ring-[#8C5844]/20'
                        : 'border-[#EADBCC] opacity-80 hover:opacity-100 hover:border-[#8C5844]/50'
                    }`}
                  >
                    <img
                      src={img.src}
                      alt={img.label}
                      className="w-full h-full object-cover"
                    />
                    {/* Bottom label banner */}
                    <div className="absolute inset-x-0 bottom-0 bg-[#4A3B32]/85 text-white text-[9px] font-bold tracking-widest text-center py-1 uppercase truncate px-1">
                      {img.label}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Provenance Strip below thumbnails */}
            <div className="bg-[#FAF3EA] border border-[#E8DEC8] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-left shadow-2xs">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#F9ECE5] flex items-center justify-center text-terracotta-accent shrink-0">
                  <span className="material-symbols-outlined text-[18px]">landscape</span>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#7A6A60]">
                    Origin Harvest
                  </div>
                  <div className="text-[12px] font-semibold text-[#4A3B32] leading-tight">
                    {provenance.origin}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 sm:border-l sm:border-[#E8DEC8] sm:pl-3">
                <div className="w-9 h-9 rounded-lg bg-[#E1EDE1] flex items-center justify-center text-[#2C5B3E] shrink-0">
                  <span className="material-symbols-outlined text-[18px]">verified</span>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#7A6A60]">
                    Purity Tested
                  </div>
                  <div className="text-[12px] font-semibold text-[#4A3B32] leading-tight">
                    {provenance.purity}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 sm:border-l sm:border-[#E8DEC8] sm:pl-3">
                <div className="w-9 h-9 rounded-lg bg-[#FAF2DC] flex items-center justify-center text-[#78622A] shrink-0">
                  <span className="material-symbols-outlined text-[18px]">eco</span>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#7A6A60]">
                    Natural Heirloom
                  </div>
                  <div className="text-[12px] font-semibold text-[#4A3B32] leading-tight">
                    {provenance.heirloom}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Details & Order Controls (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <h1 className="font-serif text-[34px] md:text-[42px] text-[#3D2C24] font-normal leading-tight">
                {currentProduct.name}
              </h1>
              <div className="font-serif italic text-[18px] md:text-[20px] text-[#8C5844] mt-1">
                {currentProduct.badge1 ? `(${currentProduct.badge1})` : ''}
              </div>

            </div>

            {/* Pricing Row */}
            <div className="flex items-baseline justify-between flex-wrap gap-2 pt-2 border-t border-[#EADBCC]">
              <div className="flex items-baseline gap-3">
                <span className="font-serif text-[32px] md:text-[36px] font-bold text-[#3D2C24]">
                  ₹{unitPrice}
                </span>
                <span className="text-[18px] text-[#9E8E83] line-through font-normal">
                  ₹{originalPrice}
                </span>
                <span className="bg-[#F9ECE5] text-[#844A3A] px-2.5 py-0.5 rounded-[4px] text-[11px] font-bold tracking-wider uppercase">
                  SAVE {discountPercent}%
                </span>
              </div>
              <span className="text-[10px] text-[#A6978C] tracking-wider uppercase font-semibold">
                Inclusive of all taxes
              </span>
            </div>

            {/* Editorial Description */}
            <p className="text-[14px] md:text-[15px] text-[#6E5A4E] leading-relaxed">
              {currentProduct.desc ||
                'Sun-cured and slow-pounded under 45 RPM in traditional granite mortars. Retains vibrant natural volatile oils, warm cedar notes, earthy aroma, and rich wholesome nutrients.'}
            </p>

            {/* Select Vessel & Size Variant Picker */}
            <div className="space-y-2.5 pt-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold uppercase tracking-wider text-[#7A6A60]">
                  SELECT VESSEL & SIZE
                </span>
                <span className="italic text-[#8C5844] font-medium text-[12px]">
                  {selectedVariant.name} {selectedVariant.tag && `(${selectedVariant.tag})`}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {variants.map((v) => {
                  const isSelected = selectedVariantId === v.id;
                  return (
                    <button
                      key={v.id}
                      onClick={() => { setSelectedVariantId(v.id); setActiveImgIndex(0); setQuantity(1); }}
                      className={`relative p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[#8C5844] bg-[#F7EFE6] shadow-2xs ring-1 ring-[#8C5844]'
                          : 'border-[#EADBCC] bg-white hover:border-[#8C5844]/60'
                      }`}
                    >
                      {/* Checkmark badge if selected */}
                      {isSelected && (
                        <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-[#8C5844] text-white flex items-center justify-center text-[10px]">
                          ✓
                        </span>
                      )}
                      <div className="text-[12px] font-semibold text-[#3D2C24] pr-4 leading-tight">
                        {v.name}
                      </div>
                      <div className="text-[14px] font-serif font-bold text-[#4A3B32] mt-1.5">
                        ₹{v.price}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity & Add to Cart Row */}
            <div className="flex items-center gap-3 pt-2">
              {/* Stepper Quantity Control */}
              <div className="bg-[#F4ECE2] border border-[#EADBCC] rounded-lg h-12 flex items-center justify-between px-3 w-28 text-[14px] font-semibold text-[#4A3B32] shrink-0">
                <button
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-6 h-6 flex items-center justify-center text-[#7A6A60] hover:text-[#3D2C24] transition-colors cursor-pointer text-lg font-bold"
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span className="select-none">{quantity}</span>
                <button
                  disabled={quantity >= selectedVariant.availableStock}
                  onClick={() => setQuantity((q) => Math.min(q + 1, selectedVariant.availableStock || 1))}
                  className="w-6 h-6 flex items-center justify-center text-[#7A6A60] hover:text-[#3D2C24] transition-colors cursor-pointer text-lg font-bold"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>

              {/* Add to Cart button */}
              <button
                disabled={!selectedVariant.inStock || quantity > selectedVariant.availableStock}
                onClick={handleAddToCart}
                className="bg-[#D38B74] hover:bg-[#C07860] active:scale-[0.98] text-white h-12 px-6 rounded-lg font-medium text-[14px] flex-1 flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">shopping_bag</span>
                <span>{selectedVariant.inStock ? `Add to Cart ? INR ${totalPrice.toFixed(2)}` : 'Out of stock'}</span>
              </button>

              {/* Wishlist Button */}
              <button
                onClick={() => onToggleWishlist(currentProduct.id)}
                className={`w-12 h-12 rounded-lg border border-[#EADBCC] bg-white flex items-center justify-center transition-all cursor-pointer shadow-xs shrink-0 ${
                  isWishlisted
                    ? 'text-terracotta-accent border-terracotta-accent bg-[#F9ECE5]'
                    : 'text-[#5D4336] hover:text-terracotta-accent hover:border-terracotta-accent'
                }`}
                title={isWishlisted ? 'Saved in Favourites' : 'Add to Favourites'}
                aria-label="Toggle wishlist"
              >
                <span
                  className="material-symbols-outlined text-[22px]"
                  style={{ fontVariationSettings: isWishlisted ? "'FILL' 1" : "'FILL' 0" }}
                >
                  favorite
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-[#EADBCC] text-[12px] text-[#6E5A4E]">
              {(currentProduct.verifiedInformation || []).map(info => <p key={info}>{info}</p>)}
            </div>
            <div className="space-y-3 text-sm">
              {currentProduct.detailedDescription && <p>{currentProduct.detailedDescription}</p>}
              {currentProduct.ingredients?.length > 0 && <p>Ingredients: {currentProduct.ingredients.join(', ')}</p>}
              {currentProduct.allergens?.length > 0 && <p>Allergens: {currentProduct.allergens.join(', ')}</p>}
              {currentProduct.manufacturer && <p>Manufacturer: {currentProduct.manufacturer}</p>}
              {currentProduct.storageInstructions && <p>Storage: {currentProduct.storageInstructions}</p>}
              {currentProduct.shelfLifeDays != null && <p>Shelf life: {currentProduct.shelfLifeDays} days</p>}
              {currentProduct.nutrition && <div><p>Nutrition: {currentProduct.nutrition.basis}</p>{currentProduct.nutrition.entries.map(entry => <p key={entry.name}>{entry.name}: {entry.amount} {entry.unit}</p>)}</div>}
            </div>

          </div>

        </div>
      </div>

      {/* ── Similar Items You May Love ────────────────────────────── */}
      <section className="w-full bg-[#FAF6EE] border-t border-[#EADBCC] py-16">
        <div className="max-w-[1320px] mx-auto px-6 md:px-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-terracotta-accent">
                Same Traditional Craft
              </span>
              <h2 className="font-serif text-[28px] md:text-[36px] text-[#3D2C24] font-normal leading-tight mt-1">
                More from our {currentProduct.category} Collection
              </h2>
              <p className="text-[14px] text-[#6E5A4E] mt-1">
                Handcrafted pantry staples, stone ground and packed fresh from the same harvest batch.
              </p>
            </div>

            <button
              onClick={onBackToCatalog}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#8C5844] hover:text-[#B45D40] transition-colors cursor-pointer shrink-0"
            >
              <span>View All {currentProduct.category}</span>
              <span className="material-symbols-outlined text-[16px]">east</span>
            </button>
          </div>

          {/* 4-Column Product Grid of Similar Items */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {similarProducts.map((simProd) => (
              <ProductCard
                key={simProd.id}
                product={simProd}
                isWishlisted={wishlist.includes(simProd.id)}
                onToggleWishlist={() => onToggleWishlist(simProd.id)}
                onAddToCart={() => addToCart(simProd)}
                onSelectProduct={() => onSelectProduct(simProd)}
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
