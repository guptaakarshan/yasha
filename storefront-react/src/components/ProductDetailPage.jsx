import { apiFetch, readJson } from '../services/client';
import { useState, useMemo, useEffect } from 'react';
import { navigate } from '../services/router';
import ProductInfo from './ProductInfo';
import ProductGallery from './ProductGallery';
import { ProductCard } from './AllProductsPage';

const priceFormatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const formatPrice = price => priceFormatter.format(price);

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
  const currentProduct = product;

  // Gallery images logic
  const [buying, setBuying] = useState(false);

  // Variant selector logic
  const variants = useMemo(() => (currentProduct.variants || []).filter(v => v.variantId && v.sku).map(v => ({
    ...v, id: v.variantId, price: v.sellingPricePaise / 100, originalPrice: v.mrpPaise / 100,
  })), [currentProduct]);

  const defaultVariant = variants[1]?.inStock ? variants[1] : variants.find(variant => variant.inStock) || variants[0];
  const [selectedVariantId, setSelectedVariantId] = useState(defaultVariant?.id);
  const [quantity, setQuantity] = useState(1);

  // Reset variant, image index, and quantity whenever product changes
  useEffect(() => {
    setQuantity(1);
    setSelectedVariantId(defaultVariant?.id);
  }, [currentProduct.id, defaultVariant]);

  const selectedVariant = variants.find((v) => v.id === selectedVariantId) || variants[0] || { name: 'Unavailable', price: 0, originalPrice: 0, inStock: false };
  const variantImages = (selectedVariant.images || []).filter(image => image.src);
  const productImages = (currentProduct.galleryImages || []).filter(image => image.src);
  const galleryImages = (variantImages.length ? variantImages : productImages.length ? productImages : [{ src: currentProduct.image }])
    .filter((image, index, images) => image.src && images.findIndex(candidate => candidate.src === image.src) === index)
    .map(image => ({ ...image, alt: image.alt || image.label || currentProduct.name }));
  const unitPrice = selectedVariant.price;
  const originalPrice = selectedVariant.originalPrice;
  const discountPercent = originalPrice ? Math.round(((originalPrice - unitPrice) / originalPrice) * 100) : 0;
  const totalPrice = unitPrice * quantity;

  const description = currentProduct.shortDescription || currentProduct.desc;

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

  const canPurchase = selectedVariant.inStock && quantity <= selectedVariant.availableStock;
  const handleAddToCart = () => {
    if (!selectedVariant.inStock || quantity > selectedVariant.availableStock) return;
    return addToCart({
      id: `${currentProduct.id}-${selectedVariant.id}`,
      productId: currentProduct.id, variantId: selectedVariant.id, sku: selectedVariant.sku,
      sellingPricePaise: selectedVariant.sellingPricePaise, currency: 'INR',
      name: `${currentProduct.name} (${selectedVariant.name})`,
      price: unitPrice,
      qty: quantity,
      image: currentProduct.image,
    });
  };

  async function buyNow() {
    setBuying(true);
    try {
      if (await handleAddToCart()) navigate('/checkout');
    } finally {
      setBuying(false);
    }
  }

  return (
    <div className="bg-[#FFF9F0] text-[#5D4336] font-body-md antialiased min-h-screen">
      {relatedError && <p role="alert" className="p-4">Related products: {relatedError} <button onClick={()=>setRelatedRetry(n=>n+1)}>Retry</button></p>}
      {/* ── Breadcrumb Bar ────────────────────────────────────────── */}
      <nav aria-label="Breadcrumb" className="w-full bg-[#FFF9F0] border-b border-[#EADBCC]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 lg:px-12 h-12 flex items-center justify-between gap-4 text-[13px]">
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

      <div className="mx-auto max-w-6xl px-5 py-7 sm:px-8 sm:py-10 lg:px-12">
        <div className="mx-auto grid max-w-[53rem] items-start gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-5 lg:gap-7">
          <ProductGallery key={`${currentProduct.id}:${selectedVariant.id}`} images={galleryImages} name={currentProduct.name} />

          <section aria-labelledby="product-title" className="min-w-0">
            <p className="mb-2 text-xs font-semibold tracking-wide text-[#8C5844]">{currentProduct.category}</p>
            <h1 id="product-title" className="break-words font-serif text-[clamp(1.85rem,3.5vw,2.55rem)] leading-[1.05] tracking-tight text-[#3D2C24]">
              {currentProduct.name}
            </h1>
            {description && <p className="mt-3 text-sm leading-relaxed text-[#715849] sm:text-base">{description}</p>}

            <div className="mt-3 space-y-3">
              {selectedVariant.id && (
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-[#EADBCC] pb-3">
                  <span className="text-2xl font-semibold text-[#3D2C24]">{formatPrice(unitPrice)}</span>
                  {discountPercent > 0 && <>
                    <span aria-label={`MRP ${formatPrice(originalPrice)}`} className="text-sm text-[#715849] line-through">{formatPrice(originalPrice)}</span>
                    <span className="rounded-full bg-[#F6E9DF] px-2.5 py-1 text-xs font-semibold text-[#844A3A]">Save {discountPercent}%</span>
                  </>}
                </div>
              )}

              {/* Select Vessel & Size Variant Picker */}
              <div className="space-y-2.5">
                <div className="text-sm font-semibold">
                  Select package size
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {variants.map((v) => {
                    const isSelected = selectedVariantId === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        aria-pressed={isSelected}
                        disabled={!v.inStock || buying}
                        onClick={() => { setSelectedVariantId(v.id); setQuantity(1); }}
                        className={`relative p-3 rounded-xl border text-left transition-colors disabled:opacity-60 ${
                          isSelected
                            ? 'border-[#8C5844] bg-[#F7EFE6] shadow-2xs ring-1 ring-[#8C5844]'
                            : 'border-[#EADBCC] bg-white hover:border-[#8C5844]/60'
                        }`}
                      >
                        <span className="block text-sm font-medium leading-tight">{v.name}</span>
                        <span className="mt-1 block text-sm font-semibold">{formatPrice(v.price)}</span>
                        {!v.inStock && <span className="mt-1 block text-xs text-[#715849]">Out of stock</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className={`text-sm font-semibold ${selectedVariant.inStock ? 'text-[#2C5B3E]' : 'text-[#8C5844]'}`} role="status">
                {selectedVariant.inStock ? 'In stock' : 'Out of stock'}
              </p>

              {/* Quantity & Add to Cart Row */}
              <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2 pt-1">
                {/* Stepper Quantity Control */}
                <div className="bg-[#F4ECE2] border border-[#EADBCC] rounded-lg h-12 flex items-center justify-between px-1 w-24 text-[14px] font-semibold text-[#4A3B32] shrink-0">
                  <button
                    disabled={quantity <= 1 || !selectedVariant.inStock}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-8 h-10 flex items-center justify-center text-[#7A6A60] hover:text-[#3D2C24] transition-colors cursor-pointer text-lg font-bold disabled:opacity-40"
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  <span className="select-none">{quantity}</span>
                  <button
                    disabled={!selectedVariant.inStock || quantity >= selectedVariant.availableStock}
                    onClick={() => setQuantity((q) => Math.min(q + 1, selectedVariant.availableStock || 1))}
                    className="w-8 h-10 flex items-center justify-center text-[#7A6A60] hover:text-[#3D2C24] transition-colors cursor-pointer text-lg font-bold disabled:opacity-40"
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>

                {/* Add to Cart button */}
                <button
                  disabled={!canPurchase || buying}
                  onClick={handleAddToCart}
                  className="col-start-2 row-start-1 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#9C533F] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#814132] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C5844] sm:col-span-1 sm:col-start-2 sm:row-start-1"
                >
                  <span className="material-symbols-outlined text-[18px]">shopping_bag</span>
                  <span>{selectedVariant.inStock ? `Add to Cart ${formatPrice(totalPrice)}` : 'Out of stock'}</span>
                </button>

                {/* Wishlist Button */}
                <button
                  onClick={() => onToggleWishlist(currentProduct.id)}
                  className={`col-start-3 row-start-1 w-12 h-12 rounded-lg border border-[#EADBCC] bg-white flex items-center justify-center transition-all cursor-pointer shadow-xs shrink-0 ${
                    isWishlisted
                      ? 'text-terracotta-accent border-terracotta-accent bg-[#F9ECE5]'
                      : 'text-[#5D4336] hover:text-terracotta-accent hover:border-terracotta-accent'
                  }`}
                  title={isWishlisted ? 'Saved in Favourites' : 'Add to Favourites'}
                  aria-label="Toggle wishlist"
                  aria-pressed={isWishlisted}
                >
                  <span
                    className="material-symbols-outlined text-[22px]"
                    style={{ fontVariationSettings: isWishlisted ? "'FILL' 1" : "'FILL' 0" }}
                  >
                    favorite
                  </span>
                </button>
              </div>
              <button type="button" onClick={buyNow} disabled={!canPurchase || buying}
                className="min-h-11 w-full rounded-lg border border-[#8C5844] text-sm font-semibold text-[#8C5844] hover:bg-[#F6E9DF] disabled:opacity-50">
                {buying ? 'Adding to cart...' : 'Buy Now'}
              </button>
            </div>
          </section>
        </div>

        <div className="mx-auto mt-7 max-w-[53rem] border-t border-[#EADBCC]">
          <ProductInfo product={currentProduct} />
        </div>
      </div>

      {/* ── Similar Items You May Love ────────────────────────────── */}
      {similarProducts.length > 0 && <section className="w-full bg-[#FAF6EE] border-t border-[#EADBCC] py-10 sm:py-12">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <h2 className="font-serif text-[28px] md:text-[36px] text-[#3D2C24] font-normal leading-tight mt-1">
                More from {currentProduct.category}
              </h2>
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
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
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
      </section>}
    </div>
  );
}
