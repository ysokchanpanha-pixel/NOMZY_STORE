import { Plus, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Product } from '../types/nomzy';
import { formatRating, formatUsd } from '../utils/storeHours';
import { NomzyVisual } from './NomzyVisual';

interface ProductCardProps {
  product: Product;
  highlightSignature?: boolean;
}

export function ProductCard({ product, highlightSignature = false }: ProductCardProps) {
  const { addToCart, setSelectedProduct } = useStore();

  const handleQuickAdd = () => {
    if (!product.available) return;

    // Select defaults for single-select customization groups
    const defaultOptionIds: string[] = [];
    const defaultLabels: string[] = [];
    let deltaCents = 0;

    (product.customizationsJson || []).forEach((group) => {
      if (group.type === 'single' && group.options.length > 0) {
        const first = group.options[0];
        defaultOptionIds.push(`${group.id}:${first.id}`);
        defaultLabels.push(first.label);
        deltaCents += first.priceDeltaCents;
      }
    });

    const unitPriceCents = Math.max(50, product.priceCents + deltaCents);
    const cartItemId = `${product.id}__${defaultOptionIds.sort().join('|')}`;

    addToCart({
      cartItemId,
      productId: product.id,
      name: product.name,
      categoryName: product.categoryName,
      imageUrl: product.imageUrl,
      basePriceCents: product.priceCents,
      unitPriceCents,
      quantity: 1,
      selectedOptionIds: defaultOptionIds,
      optionsLabel: defaultLabels.join(' · '),
    });
  };

  return (
    <article
      className={`group bg-white rounded-2xl overflow-hidden border transition-all duration-200 flex flex-col hover:-translate-y-0.5 hover:shadow-md ${
        highlightSignature || product.isSignatureDrink
          ? 'border-[#D9C7A8]'
          : 'border-[#EAE4DA]'
      }`}
    >
      <button
        type="button"
        onClick={() => setSelectedProduct(product)}
        className="relative aspect-[4/3] w-full bg-[#EFEAE1] overflow-hidden text-left cursor-pointer"
        aria-label={`View ${product.name} details`}
      >
        <NomzyVisual
          src={product.imageUrl}
          alt={product.name}
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {!product.available && (
          <div className="absolute inset-0 bg-[#252525]/55 flex items-center justify-center">
            <span className="px-3.5 py-1.5 bg-white text-[#252525] text-xs font-semibold rounded-full">
              Currently Sold Out
            </span>
          </div>
        )}
      </button>

      <div className="p-3.5 sm:p-5 flex-1 flex flex-col justify-between gap-3 sm:gap-4">
        <div>
          {/* Unboxed Metadata */}
          <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-[#77716A]">
            <div className="flex items-center gap-1 min-w-0 truncate">
              <span className="uppercase tracking-wider font-medium truncate">
                {product.categoryName}
              </span>
              {product.badge && (
                <>
                  <span className="hidden sm:inline" aria-hidden="true">
                    ·
                  </span>
                  <span className="hidden sm:inline text-[#9E7B42] font-semibold truncate">
                    {product.badge}
                  </span>
                </>
              )}
            </div>
            <div className="inline-flex items-center gap-0.5 sm:gap-1 font-mono tabular-nums text-[#252525] shrink-0">
              <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-[#B8945B] text-[#B8945B]" />
              <span>{formatRating(product.ratingTenths)}</span>
            </div>
          </div>

          {/* Product Name & Price */}
          <div className="mt-1.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setSelectedProduct(product)}
              className="text-left font-display text-sm sm:text-lg font-semibold text-[#252525] group-hover:text-[#B8945B] transition-colors leading-snug line-clamp-2 cursor-pointer"
            >
              {product.name}
            </button>
            <span className="font-mono text-xs sm:text-[15px] font-semibold text-[#252525] tabular-nums shrink-0">
              {formatUsd(product.priceCents)}
            </span>
          </div>

          <p className="mt-1 sm:mt-1.5 text-xs sm:text-sm text-[#77716A] leading-relaxed line-clamp-2">
            {product.description}
          </p>
        </div>

        <div className="pt-2.5 sm:pt-3 border-t border-[#EAE4DA]/80 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedProduct(product)}
            className="text-[11px] sm:text-xs font-medium text-[#77716A] hover:text-[#252525] py-1.5 sm:py-2 truncate cursor-pointer"
          >
            {product.customizationsJson?.length > 0 ? 'Customize' : 'Details'}
          </button>

          <button
            type="button"
            disabled={!product.available}
            onClick={handleQuickAdd}
            className={`inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-4 sm:py-2 min-h-[34px] sm:min-h-[40px] rounded-full text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              product.available
                ? 'bg-[#252525] hover:bg-[#B8945B] text-white cursor-pointer'
                : 'bg-[#EAE4DA] text-[#77716A] cursor-not-allowed'
            }`}
          >
            <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            <span className="sm:hidden">Add</span>
            <span className="hidden sm:inline">Add to Cart</span>
          </button>
        </div>
      </div>
    </article>
  );
}
