import { useState, useMemo, useEffect } from 'react';
import { ALL_PRODUCTS, ProductCard } from './AllProductsPage';

export default function ProductDetailPage({
  product,
  onBackToHome,
  onBackToCatalog,
  onSelectProduct,
  isWishlisted,
  onToggleWishlist,
  addToCart,
}) {
  // If no product is provided, fallback to first item (Turmeric / Garam Masala)
  const currentProduct = product || ALL_PRODUCTS[1] || ALL_PRODUCTS[0];

  // Gallery images logic
  const galleryImages = useMemo(() => {
    const mainImg = currentProduct.image;
    // Contextual secondary photos from existing high-res asset bank
    const imgHarvest =
      'https://lh3.googleusercontent.com/aida-public/AB6AXuBxLAOTTjmhBa06d1BqsxPYyogAwbDhkrY55mVnQwyHNiwYkPB0DR6iq1JGI1UF95SnGXSXXbjX054ez3U31iXWti8SBhGQ5trpOGGiphVPBCOWsi2LncOpqa3YC5pFz_iOKIP6wjD2gg5X8Jans7DVmNIprLoSa-15op5JMH6GUmf1Cj77x7gkfpcA3nLCkyvYbH3bj61olXszQVcTb8Q5RU6lOJgL7mqQh29hTeFiSgpYP4CLuxab';
    const imgCrush =
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAwGVZkQqh6a76cJpbBl8kwy0SGnfcQuUID7iHmI33xoBdWEcBlgK_vOARq_2BRqYAnj-RaCSW5N5j1brxD4G_h_yoIX7xRzuF625GMk2yR0hyKdgAreAqnJ4Kl8HLXyFdoqVi5QNpQ8T2kA73M_9eD5tqnVTHSJpzf3kbB_93Tdg4n_MJp5D-_TjRglPo-CBpQHHpUzgHrzWboUfy7ukZfc5aubxhiHNXnrxGbmzyfvupuYK1tr-HR';
    const imgCulinary =
      'https://lh3.googleusercontent.com/aida-public/AB6AXuDShuENREWs3FTnIa3qB08-JGrqul3yWoJzQ-_fxWySlsI7C2PM3_u6LtrNrTEmeTW2PJhT-xRpIsKSuLQjaZjgbDvX58CwILGdhdTHISR8UZo1bfERrc92Ri0V8WVhJdTWdv8RzNJbIgvIrP0KX2-ZDtt5SFToXGNHd2pKZXdUsGM1tf7rv9QvjGj6dYF8WJJATgvgt8oTZMZfMjiNxovq_7COveOSmzYmz8qzvy83L7HVutoC4P7S1wl0PWa280-sgg';

    return [
      { id: 'overview', label: 'OVERVIEW', src: mainImg },
      { id: 'rhizomes', label: 'RAW HARVEST', src: imgHarvest },
      { id: 'granite', label: 'STONE CRUSH', src: imgCrush },
      { id: 'latte', label: 'CULINARY USE', src: imgCulinary },
    ];
  }, [currentProduct]);

  const [activeImgIndex, setActiveImgIndex] = useState(0);

  // Variant selector logic
  const variants = useMemo(() => {
    const basePrice = currentProduct.price || 240;
    const cat = currentProduct.category;

    if (cat === 'Spices') {
      return [
        {
          id: 'v1',
          name: '100g Glass Jar',
          price: Math.round(basePrice * 0.85),
          originalPrice: Math.round(basePrice * 0.85 * 1.18),
          tag: '',
        },
        {
          id: 'v2',
          name: '200g Eco Tin',
          price: basePrice,
          originalPrice: Math.round(basePrice * 1.18),
          tag: 'Most Popular',
        },
        {
          id: 'v3',
          name: '500g Refill',
          price: Math.round(basePrice * 2.2),
          originalPrice: Math.round(basePrice * 2.2 * 1.2),
          tag: 'Best Value',
        },
      ];
    } else if (cat === 'Millets') {
      return [
        {
          id: 'v1',
          name: '500g Pack',
          price: Math.round(basePrice * 0.6),
          originalPrice: Math.round(basePrice * 0.6 * 1.15),
          tag: '',
        },
        {
          id: 'v2',
          name: '1 kg Cloth Bag',
          price: basePrice,
          originalPrice: Math.round(basePrice * 1.18),
          tag: 'Most Popular',
        },
        {
          id: 'v3',
          name: '2.5 kg Pantry Sack',
          price: Math.round(basePrice * 2.3),
          originalPrice: Math.round(basePrice * 2.3 * 1.2),
          tag: 'Family Pack',
        },
      ];
    } else if (cat === 'Flours') {
      return [
        {
          id: 'v1',
          name: '1 kg Pouch',
          price: Math.round(basePrice * 0.65),
          originalPrice: Math.round(basePrice * 0.65 * 1.15),
          tag: '',
        },
        {
          id: 'v2',
          name: '2 kg Pouch',
          price: basePrice,
          originalPrice: Math.round(basePrice * 1.18),
          tag: 'Most Popular',
        },
        {
          id: 'v3',
          name: '5 kg Chakki Box',
          price: Math.round(basePrice * 2.35),
          originalPrice: Math.round(basePrice * 2.35 * 1.2),
          tag: 'Best Value',
        },
      ];
    } else {
      // Roasted Namkeen
      return [
        {
          id: 'v1',
          name: '120g Pouch',
          price: Math.round(basePrice * 0.7),
          originalPrice: Math.round(basePrice * 0.7 * 1.15),
          tag: '',
        },
        {
          id: 'v2',
          name: '250g Box',
          price: basePrice,
          originalPrice: Math.round(basePrice * 1.18),
          tag: 'Most Popular',
        },
        {
          id: 'v3',
          name: '500g Party Tin',
          price: Math.round(basePrice * 1.9),
          originalPrice: Math.round(basePrice * 1.9 * 1.2),
          tag: 'Party Pack',
        },
      ];
    }
  }, [currentProduct]);

  const [selectedVariantId, setSelectedVariantId] = useState(variants[1]?.id || variants[0]?.id);
  const [quantity, setQuantity] = useState(1);

  // Reset variant, image index, and quantity whenever product changes
  useEffect(() => {
    setActiveImgIndex(0);
    setQuantity(1);
    setSelectedVariantId(variants[1]?.id || variants[0]?.id);
  }, [currentProduct.id, variants]);

  const selectedVariant = variants.find((v) => v.id === selectedVariantId) || variants[0];
  const unitPrice = selectedVariant.price;
  const originalPrice = selectedVariant.originalPrice;
  const discountPercent = Math.round(((originalPrice - unitPrice) / originalPrice) * 100);
  const totalPrice = unitPrice * quantity;

  // Provenance metadata based on category
  const provenance = useMemo(() => {
    switch (currentProduct.category) {
      case 'Millets':
        return {
          origin: 'Uttarakhand Terraces',
          purity: '100% Unpolished Grain',
          heirloom: 'Indigenous Desi Seed',
        };
      case 'Flours':
        return {
          origin: 'Deccan Plateau Harvest',
          purity: 'Zero Bleach, Zero Maida',
          heirloom: 'Stone Chakki Pounded',
        };
      case 'Roasted Namkeen':
        return {
          origin: 'Traditional Braj Kitchens',
          purity: 'Zero Palm Oil & 0% Frying',
          heirloom: 'Hot Sand Baked Recipe',
        };
      default: // Spices
        return {
          origin: 'Jaintia Hills, Meghalaya',
          purity: 'Zero Lead Chromate',
          heirloom: 'Non-Irradiated Rhizome',
        };
    }
  }, [currentProduct]);

  // Similar items from the same category
  const similarProducts = useMemo(() => {
    return ALL_PRODUCTS.filter(
      (p) => p.category === currentProduct.category && p.id !== currentProduct.id
    ).slice(0, 4);
  }, [currentProduct]);

  const handleAddToCart = () => {
    addToCart({
      id: `${currentProduct.id}-${selectedVariant.id}`,
      name: `${currentProduct.name} (${selectedVariant.name})`,
      price: unitPrice,
      qty: quantity,
      image: currentProduct.image,
    });
  };

  return (
    <div className="bg-[#FFF9F0] text-[#5D4336] font-body-md antialiased min-h-screen">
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
                alt={currentProduct.name}
                className="w-full h-full object-cover transition-all duration-500 group-hover:scale-105"
              />
            </div>

            {/* Thumbnails Row (4 cards) */}
            <div className="grid grid-cols-4 gap-3">
              {galleryImages.map((img, idx) => {
                const isActive = activeImgIndex === idx;
                return (
                  <button
                    key={img.id}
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
                {currentProduct.badge1 ? `(${currentProduct.badge1})` : `(Artisanal Small-Batch Harvest)`}
              </div>

              {/* Star rating row */}
              <div className="flex items-center gap-2 mt-2 text-[13px]">
                <div className="flex text-[#D99178]">
                  {'★★★★★'.split('').map((s, i) => (
                    <span key={i}>{s}</span>
                  ))}
                </div>
                <span className="font-semibold text-[#3D2C24]">5.0</span>
                <span className="text-[#8C7A70]">· 100% Authentic Pantry Batch</span>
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
                      onClick={() => setSelectedVariantId(v.id)}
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
                  onClick={() => setQuantity((q) => q + 1)}
                  className="w-6 h-6 flex items-center justify-center text-[#7A6A60] hover:text-[#3D2C24] transition-colors cursor-pointer text-lg font-bold"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>

              {/* Add to Cart button */}
              <button
                onClick={handleAddToCart}
                className="bg-[#D38B74] hover:bg-[#C07860] active:scale-[0.98] text-white h-12 px-6 rounded-lg font-medium text-[14px] flex-1 flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">shopping_bag</span>
                <span>Add to Cart — ₹{totalPrice}</span>
              </button>

              {/* Wishlist Button */}
              <button
                onClick={onToggleWishlist}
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

            {/* 4-Item Trust Grid (2x2) */}
            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-[#EADBCC] text-[12px] text-[#6E5A4E]">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px] text-[#2C5B3E]">check_circle</span>
                <span>100% Unadulterated</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px] text-terracotta-accent">block</span>
                <span>Zero Artificial Dyes & Fillers</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px] text-terracotta-accent">ac_unit</span>
                <span>Ground at Ambient Room Temp</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px] text-[#2C5B3E]">eco</span>
                <span>Compostable Inner Sealed Liner</span>
              </div>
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
                isWishlisted={false}
                onToggleWishlist={onToggleWishlist}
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
