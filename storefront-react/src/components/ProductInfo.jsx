export default function ProductInfo({ product }) {
  const description = product.detailedDescription || product.shortDescription || product.desc;
  const nutrition = product.nutrition?.entries;
  const sections = [
    ['Product details', <>
      {description && <p>{description}</p>}
      {product.manufacturer && <p>Manufacturer: {product.manufacturer}</p>}
      {product.verifiedInformation?.map(info => <p key={info}>{info}</p>)}
    </>, description || product.manufacturer || product.verifiedInformation?.length],
    ['Ingredients & nutritional information', <>
      {!!product.ingredients?.length && <p><strong>Ingredients</strong> {product.ingredients.join(', ')}</p>}
      {!!product.allergens?.length && <p><strong>Allergens</strong> {product.allergens.join(', ')}</p>}
      {Array.isArray(nutrition) && nutrition.length > 0 && <>
        {product.nutrition.basis && <p>{product.nutrition.basis}</p>}
        <dl>{nutrition.map(entry => <div key={entry.name} className="flex justify-between gap-2 border-b border-[#EADBCC] py-1">
          <dt>{entry.name}</dt><dd>{entry.amount} {entry.unit}</dd>
        </div>)}</dl>
      </>}
    </>, product.ingredients?.length || product.allergens?.length || nutrition?.length],
    ['Storage & shelf life', <>
      {product.storageInstructions && <p>{product.storageInstructions}</p>}
      {product.shelfLifeDays != null && <p>Shelf life: {product.shelfLifeDays} days</p>}
    </>, product.storageInstructions || product.shelfLifeDays != null],
    ['Shipping information', <p key="delivery">Enter your PIN code at checkout to check delivery availability, charges, and estimated delivery time.</p>, true],
  ];

  return sections.filter(([, , available]) => available).map(([title, content]) => (
    <details key={title} className="group border-b border-[#EADBCC]">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2 text-sm font-semibold text-[#4A3B32] [&::-webkit-details-marker]:hidden">
        {title}
        <span className="material-symbols-outlined transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true">expand_more</span>
      </summary>
      <div className="space-y-2 pb-4 text-sm leading-relaxed text-[#715849]">{content}</div>
    </details>
  ));
}
