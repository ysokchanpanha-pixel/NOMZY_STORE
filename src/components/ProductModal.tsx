import { Check, Minus, Plus, Star, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { formatRating, formatUsd } from '../utils/storeHours';
import { NomzyVisual } from './NomzyVisual';

export function ProductModal() {
  const { selectedProduct, setSelectedProduct, addToCart } = useStore();
  const [singleSelections, setSingleSelections] = useState<Record<string, string>>({});
  const [multiSelections, setMultiSelections] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!selectedProduct) return;
    const singles: Record<string, string> = {};
    const multis: Record<string, string[]> = {};
    (selectedProduct.customizationsJson || []).forEach((group) => {
      if (group.type === 'single' && group.options.length > 0) {
        singles[group.id] = group.options[0].id;
      } else {
        multis[group.id] = [];
      }
    });
    setSingleSelections(singles);
    setMultiSelections(multis);
    setQuantity(1);
  }, [selectedProduct]);

  useEffect(() => {
    if (!selectedProduct) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedProduct(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedProduct, setSelectedProduct]);

  const { selectedOptionIds, optionsLabel, unitPriceCents } = useMemo(() => {
    if (!selectedProduct) {
      return { selectedOptionIds: [], optionsLabel: '', unitPriceCents: 0 };
    }
    const ids: string[] = [];
    const labels: string[] = [];
    let deltaCents = 0;

    (selectedProduct.customizationsJson || []).forEach((group) => {
      if (group.type === 'single') {
        const chosenId = singleSelections[group.id];
        const opt = group.options.find((o) => o.id === chosenId) ?? group.options[0];
        if (opt) {
          ids.push(`${group.id}:${opt.id}`);
          labels.push(opt.label);
          deltaCents += opt.priceDeltaCents;
        }
      } else {
        const chosenIds = multiSelections[group.id] ?? [];
        group.options.forEach((opt) => {
          if (chosenIds.includes(opt.id)) {
            ids.push(`${group.id}:${opt.id}`);
            labels.push(opt.label);
            deltaCents += opt.priceDeltaCents;
          }
        });
      }
    });

    return {
      selectedOptionIds: ids,
      optionsLabel: labels.join(' · '),
      unitPriceCents: Math.max(50, selectedProduct.priceCents + deltaCents),
    };
  }, [selectedProduct, singleSelections, multiSelections]);

  if (!selectedProduct) return null;

  const toggleMulti = (groupId: string, optionId: string) => {
    setMultiSelections((prev) => {
      const current = prev[groupId] ?? [];
      return {
        ...prev,
        [groupId]: current.includes(optionId)
          ? current.filter((x) => x !== optionId)
          : [...current, optionId],
      };
    });
  };

  const handleAdd = () => {
    if (!selectedProduct.available) return;
    const cartItemId = `${selectedProduct.id}__${[...selectedOptionIds].sort().join('|')}`;
    addToCart({
      cartItemId,
      productId: selectedProduct.id,
      name: selectedProduct.name,
      categoryName: selectedProduct.categoryName,
      imageUrl: selectedProduct.imageUrl,
      basePriceCents: selectedProduct.priceCents,
      unitPriceCents,
      quantity,
      selectedOptionIds,
      optionsLabel,
    });
    setSelectedProduct(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#252525]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nomzy-product-title"
      onClick={() => setSelectedProduct(null)}
    >
      <div
        className="relative w-full max-w-3xl max-h-[90vh] bg-[#F8F5EF] rounded-2xl border border-[#EAE4DA] shadow-2xl overflow-hidden flex flex-col md:grid md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setSelectedProduct(null)}
          aria-label="Close product modal"
          className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-white/95 border border-[#EAE4DA] text-[#252525] flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left Image */}
        <div className="md:col-span-5 bg-[#EFEAE1] aspect-[4/3] md:aspect-auto">
          <NomzyVisual src={selectedProduct.imageUrl} alt={selectedProduct.name} />
        </div>

        {/* Right Details */}
        <div className="md:col-span-7 flex flex-col max-h-[60vh] md:max-h-[90vh] bg-white">
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#77716A]">
                <span className="uppercase tracking-wider font-medium">
                  {selectedProduct.categoryName}
                </span>
                {selectedProduct.subCategory && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{selectedProduct.subCategory}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono text-[#252525]">
                  <Star className="w-3.5 h-3.5 fill-[#B8945B] text-[#B8945B]" />
                  {formatRating(selectedProduct.ratingTenths)}
                </span>
              </div>

              <div className="mt-2 flex items-baseline justify-between gap-4 pr-8">
                <h2
                  id="nomzy-product-title"
                  className="font-display text-2xl font-bold text-[#252525]"
                >
                  {selectedProduct.name}
                </h2>
                <span className="font-mono text-lg font-semibold text-[#252525] tabular-nums shrink-0">
                  {formatUsd(unitPriceCents)}
                </span>
              </div>

              <p className="mt-2.5 text-sm text-[#77716A] leading-relaxed">
                {selectedProduct.description}
              </p>

              <p className="mt-2 text-xs font-medium">
                Availability:{' '}
                <span className={selectedProduct.available ? 'text-emerald-700' : 'text-red-700'}>
                  {selectedProduct.available ? 'In Stock — Prepared Fresh' : 'Currently Sold Out'}
                </span>
              </p>
            </div>

            {(selectedProduct.customizationsJson || []).map((group) => (
              <div key={group.id} className="pt-4 border-t border-[#EAE4DA]">
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-sm font-semibold text-[#252525]">{group.title}</h3>
                  <span className="text-xs text-[#77716A]">
                    {group.type === 'single' ? 'Choose 1' : 'Optional'}
                  </span>
                </div>
                <div className="space-y-2">
                  {group.options.map((opt) => {
                    const selected =
                      group.type === 'single'
                        ? singleSelections[group.id] === opt.id
                        : (multiSelections[group.id] ?? []).includes(opt.id);

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          if (group.type === 'single') {
                            setSingleSelections((prev) => ({ ...prev, [group.id]: opt.id }));
                          } else {
                            toggleMulti(group.id, opt.id);
                          }
                        }}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left text-sm transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#F8F5EF] border-[#B8945B] text-[#252525] font-medium'
                            : 'bg-white border-[#EAE4DA] text-[#77716A] hover:border-[#B8945B]/60'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className={`w-4 h-4 flex items-center justify-center border ${
                              group.type === 'single' ? 'rounded-full' : 'rounded'
                            } ${
                              selected
                                ? 'bg-[#B8945B] border-[#B8945B] text-white'
                                : 'border-[#EAE4DA] bg-white'
                            }`}
                          >
                            {selected && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                          </span>
                          <span>{opt.label}</span>
                        </span>

                        {opt.priceDeltaCents > 0 && (
                          <span className="font-mono text-xs text-[#252525] tabular-nums">
                            +{formatUsd(opt.priceDeltaCents)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Purchase Footer */}
          <div className="p-5 border-t border-[#EAE4DA] bg-[#F8F5EF] flex items-center justify-between gap-4">
            <div className="inline-flex items-center bg-white border border-[#EAE4DA] rounded-full">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-10 h-10 flex items-center justify-center text-[#252525] cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-8 text-center font-mono text-sm font-semibold tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                aria-label="Increase quantity"
                className="w-10 h-10 flex items-center justify-center text-[#252525] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!selectedProduct.available}
              onClick={handleAdd}
              className={`flex-1 py-3 px-6 min-h-[44px] rounded-full text-sm font-semibold transition-colors flex items-center justify-center gap-2 ${
                selectedProduct.available
                  ? 'bg-[#252525] hover:bg-[#B8945B] text-white cursor-pointer'
                  : 'bg-[#EAE4DA] text-[#77716A] cursor-not-allowed'
              }`}
            >
              <span>{selectedProduct.available ? 'Add to Cart' : 'Sold Out'}</span>
              {selectedProduct.available && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatUsd(unitPriceCents * quantity)}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
