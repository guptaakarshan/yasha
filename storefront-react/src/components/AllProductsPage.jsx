export function ProductCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onAddToCart,
  onSelectProduct,
}) {
  // Theme badge styling
  const getBadgeThemeClass = (theme) => {
    switch (theme) {
      case 'yellow':
        return 'bg-[#FAF2DC] text-[#78622A]';
      case 'green':
        return 'bg-[#E1EDE1] text-[#2C5B3E]';
      case 'peach':
        return 'bg-[#F9ECE5] text-[#844A3A]';
      case 'cream':
      default:
        return 'bg-[#F4ECE2] text-[#4A3B32]';
    }
  };

  return (
    <article
      onClick={() => onSelectProduct && onSelectProduct(product)}
      className="group bg-white border border-[#EADBCC] rounded-[10px] overflow-hidden flex flex-col hover:shadow-lg transition-all duration-300 cursor-pointer"
    >
      {/* Image container */}
      <div className="relative aspect-square overflow-hidden bg-[#F4ECE2]">
        {/* Badges top-left */}
        <div className="absolute top-2.5 left-2.5 z-10 flex flex-col gap-1 items-start">
          {product.badge1 && (
            <span
              className={`${getBadgeThemeClass(
                product.badge1Theme
              )} text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-[3px] shadow-xs`}
            >
              {product.badge1}
            </span>
          )}
          {product.badge2 && (
            <span className="bg-white/90 text-[#4A3B32] text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-[3px] shadow-xs">
              {product.badge2}
            </span>
          )}
        </div>

        {/* Wishlist button top-right */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist?.();
          }}
          className={`absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-white/95 shadow-xs flex items-center justify-center transition-colors cursor-pointer ${
            isWishlisted
              ? 'text-[#D99178]'
              : 'text-[#5D4336]/60 hover:text-[#D99178]'
          }`}
          aria-label="Toggle wishlist"
        >
          <span
            className="material-symbols-outlined text-[18px]"
            style={{ fontVariationSettings: isWishlisted ? "'FILL' 1" : "'FILL' 0" }}
          >
            favorite
          </span>
        </button>

        {product.image ? (
          <img
            src={product.image}
            alt={product.galleryImages?.[0]?.alt || product.name}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <span className="grid h-full place-items-center px-3 text-center text-sm text-[#715849]">Product photo unavailable</span>
        )}
      </div>

      {/* Card body */}
      <div className="p-4 flex flex-col flex-1 gap-2 bg-[#FAF6F0]">
        {/* Category + Size */}
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold tracking-wider text-[#B45D40] uppercase">
            {product.displayCategory || product.category}
          </span>
          <span className="text-[#7A6A60] text-[11px]">
            {product.size}
          </span>
        </div>

        {/* Product Name */}
        <h3 className="font-serif text-[17px] font-medium text-[#3D2C24] leading-snug line-clamp-1 group-hover:text-[#B45D40] transition-colors">
          {product.name}
        </h3>

        {/* Short description */}
        <p className="text-[12px] text-[#6E5A4E] leading-relaxed line-clamp-2 min-h-[34px]">
          {product.desc}
        </p>

        {/* Price (Rating removed as requested) */}
        <div className="flex items-center justify-between pt-1 mt-auto">
          <span className="font-serif text-[19px] font-semibold text-[#3D2C24]">
            ₹{product.price}
          </span>
        </div>

        {/* Add to Cart full-width coral button */}
        <button
          disabled={!product.variants?.some(v => v.inStock)}
          onClick={(e) => {
            e.stopPropagation();
            onAddToCart?.();
          }}
          className="w-full mt-2 flex items-center justify-center gap-2 bg-[#D38B74] hover:bg-[#C07860] active:scale-[0.98] text-white font-medium text-[13px] py-2.5 rounded-[6px] transition-all cursor-pointer shadow-xs"
        >
          <span className="material-symbols-outlined text-[16px]">shopping_bag</span>
          <span>{product.variants?.some(v => v.inStock) ? 'Add to Cart' : 'Out of stock'}</span>
        </button>
      </div>
    </article>
  );
}
