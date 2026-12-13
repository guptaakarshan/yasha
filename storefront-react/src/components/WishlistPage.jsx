import { ProductCard } from './AllProductsPage';

export default function WishlistPage({
  products = [],
  wishlistIds = [],
  onToggleWishlist,
  addToCart,
  onBackToHome,
  onExploreProducts,
  onSelectProduct,
}) {
  const likedProducts = products.filter((product) =>
    wishlistIds.includes(product.id)
  );

  const handleAddAllToCart = () => {
    if (likedProducts.length === 0) return;
    const singleVariants = likedProducts.filter(p=>p.variants?.length===1);
    singleVariants.forEach(p=>addToCart(p));
    const needsSelection=likedProducts.find(p=>p.variants?.length>1); if(needsSelection)onSelectProduct(needsSelection);
  };

  return (
    <div className="bg-[#FFF9F0] text-[#5D4336] font-body-md antialiased min-h-screen">
      {/* ── Subnav / Breadcrumb bar ── */}
      <div className="w-full bg-[#FFF9F0] border-b border-[#EADBCC]">
        <div className="max-w-[1320px] mx-auto px-6 h-12 flex items-center justify-between text-[13px]">
          <div className="flex items-center gap-2 text-[#7A6A60]">
            <button
              onClick={onBackToHome}
              className="hover:text-terracotta-accent transition-colors cursor-pointer"
            >
              Home
            </button>
            <span>/</span>
            <span className="text-[#4A3B32] font-semibold">My Favourites</span>
          </div>
          <button
            onClick={onExploreProducts}
            className="flex items-center gap-1.5 text-terracotta-accent font-semibold hover:text-[#B45D40] transition-colors cursor-pointer"
          >
            <span>Explore All Products</span>
            <span className="material-symbols-outlined text-[16px]">east</span>
          </button>
        </div>
      </div>

      {/* ── Hero / Header ── */}
      <section className="relative w-full bg-gradient-to-b from-[#F7EFE4] to-[#FFF9F0] border-b border-[#EADBCC] py-12 md:py-16 text-center">
        <div className="max-w-[800px] mx-auto px-6 space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#EADBCC] bg-white/90 shadow-xs">
            <span
              className="material-symbols-outlined text-terracotta-accent text-[16px]"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              favorite
            </span>
            <span className="font-body-md text-[#5D4336] uppercase tracking-wider text-[11px] font-semibold">
              Handpicked with Love
            </span>
          </div>

          <h1 className="font-serif text-[38px] md:text-[50px] text-[#4A3B32] leading-tight font-normal">
            Your Kitchen Favourites
          </h1>

          <p className="text-[15px] md:text-[16px] text-[#5D4336]/80 max-w-lg mx-auto leading-relaxed">
            Your saved collection of heirloom spices, wholesome millets, cold-pressed flours, and zero-fry snacks.
          </p>

          {likedProducts.length > 0 && (
            <div className="pt-2 flex items-center justify-center gap-4 flex-wrap">
              <span className="text-[13px] font-semibold text-[#7A6A60] bg-white/80 border border-[#EADBCC] px-4 py-1.5 rounded-full">
                {likedProducts.length} {likedProducts.length === 1 ? 'item' : 'items'} saved
              </span>
              <button
                onClick={handleAddAllToCart}
                className="bg-[#D38B74] hover:bg-[#C07860] active:scale-[0.98] text-white px-5 py-2 rounded-full font-medium text-[13px] flex items-center gap-2 shadow-xs transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">shopping_bag</span>
                <span>Add All to Cart</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ── Content Area ── */}
      <div className="max-w-[1320px] mx-auto px-6 md:px-14 py-12">
        {likedProducts.length === 0 ? (
          /* Empty State */
          <div className="max-w-md mx-auto text-center py-16 px-6 bg-white border border-[#EADBCC] rounded-2xl shadow-xs space-y-5">
            <div className="w-20 h-20 rounded-full bg-[#F9ECE5] text-terracotta-accent flex items-center justify-center mx-auto shadow-xs">
              <span className="material-symbols-outlined text-[42px]">favorite_border</span>
            </div>
            <div className="space-y-2">
              <h2 className="font-serif text-[26px] text-[#4A3B32] font-medium">
                No favourites saved yet
              </h2>
              <p className="text-[14px] text-[#6E5A4E] leading-relaxed">
                Whenever you find a handmade masala, native millet, or roasted snack you love, click the heart icon to save it here for easy reordering.
              </p>
            </div>
            <button
              onClick={onExploreProducts}
              className="inline-flex items-center gap-2 bg-[#4A3B32] hover:bg-[#382C24] text-white px-7 py-3 rounded-full font-medium text-[13px] tracking-wider uppercase transition-colors cursor-pointer"
            >
              <span>Explore All Products</span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </button>
          </div>
        ) : (
          /* Grid of Liked Products */
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {likedProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isWishlisted={true}
                  onToggleWishlist={() => onToggleWishlist(product.id)}
                  onAddToCart={() => addToCart(product)}
                  onSelectProduct={onSelectProduct}
                />
              ))}
            </div>

            {/* Bottom Actions */}
            <div className="pt-8 text-center border-t border-[#EADBCC] flex flex-col sm:flex-row items-center justify-between gap-4">
              <span className="text-[13px] text-[#7A6A60]">
                Saved items are kept in your browser so you won't lose them.
              </span>
              <div className="flex items-center gap-3">
                <button
                  onClick={onExploreProducts}
                  className="border border-[#8B7365] text-[#5D4336] bg-transparent hover:bg-[#F3EBE0] px-6 py-2.5 rounded-lg text-[12px] font-semibold tracking-wider uppercase transition-colors cursor-pointer"
                >
                  Browse More Products
                </button>
                <button
                  onClick={onBackToHome}
                  className="bg-[#4A3B32] hover:bg-[#382C24] text-white px-6 py-2.5 rounded-lg text-[12px] font-semibold tracking-wider uppercase transition-colors cursor-pointer"
                >
                  Back to Home
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
