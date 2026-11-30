import { ArrowUpDown, Check, ChevronDown, Search, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';

type PriceSort = 'default' | 'price_asc' | 'price_desc';
type DrinksSubFilter = 'all' | 'Signature Iced Drinks' | 'Soft Drinks';

const SORT_OPTIONS: { value: PriceSort; label: string; shortLabel: string }[] = [
  { value: 'default', label: 'Featured', shortLabel: 'Featured' },
  { value: 'price_asc', label: 'Price: Low to High', shortLabel: 'Low to High' },
  { value: 'price_desc', label: 'Price: High to Low', shortLabel: 'High to Low' },
];

export function MenuPage() {
  const { categories, products, loadingCatalog, catalogError } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCat = searchParams.get('category') || 'All';
  const initialQuery = searchParams.get('q') || '';
  const initialPopular = searchParams.get('popular') === '1';

  const [selectedCategory, setSelectedCategory] = useState(initialCat);
  const [drinksSubFilter, setDrinksSubFilter] = useState<DrinksSubFilter>('all');
  const [searchTerm, setSearchTerm] = useState(initialQuery);
  const [popularOnly, setPopularOnly] = useState(initialPopular);
  const [sortOrder, setSortOrder] = useState<PriceSort>('default');
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const catParam = searchParams.get('category');
    const qParam = searchParams.get('q');
    const popParam = searchParams.get('popular');
    if (catParam) setSelectedCategory(catParam);
    if (qParam !== null) setSearchTerm(qParam);
    if (popParam !== null) setPopularOnly(popParam === '1');
  }, [searchParams]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSortOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, []);

  const selectCategory = (catName: string) => {
    setSelectedCategory(catName);
    setDrinksSubFilter('all');
    const next = new URLSearchParams(searchParams);
    if (catName === 'All') next.delete('category');
    else next.set('category', catName);
    setSearchParams(next, { replace: true });
  };

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    const filtered = products.filter((p) => {
      const matchCategory =
        selectedCategory === 'All' ||
        p.categoryName.toLowerCase() === selectedCategory.toLowerCase();
      const matchSub =
        selectedCategory !== 'Drinks' ||
        drinksSubFilter === 'all' ||
        p.subCategory === drinksSubFilter;
      const matchPopular =
        !popularOnly || p.featured || p.badge === 'Best Seller' || p.badge === 'Popular';
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.subCategory.toLowerCase().includes(q);

      return matchCategory && matchSub && matchPopular && matchSearch;
    });

    return [...filtered].sort((a, b) => {
      if (sortOrder === 'price_asc') return a.priceCents - b.priceCents;
      if (sortOrder === 'price_desc') return b.priceCents - a.priceCents;
      return a.id - b.id;
    });
  }, [products, selectedCategory, drinksSubFilter, popularOnly, searchTerm, sortOrder]);

  const currentSort = SORT_OPTIONS.find((opt) => opt.value === sortOrder) || SORT_OPTIONS[0];

  return (
    <div className="py-12 md:py-16">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
        {/* Header */}
        <div className="pb-8 border-b border-[#EAE4DA] flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B8945B]">
              NOMZY Complete Menu
            </p>
            <h1 className="font-display text-3xl md:text-5xl font-bold text-[#252525] mt-1">
              Crafted to Order
            </h1>
          </div>
          <p className="text-sm text-[#77716A] max-w-md">
            Browse burgers, stone-baked pizza, sourdough sandwiches, crisp fries, warm bakery
            treats, and our signature iced drink bar.
          </p>
        </div>

        {/* Category Navigation Tabs */}
        <div className="py-6 space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => selectCategory('All')}
              className={`px-4 py-2 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === 'All'
                  ? 'bg-[#252525] text-white border-[#252525]'
                  : 'bg-white text-[#77716A] border-[#EAE4DA] hover:border-[#B8945B] hover:text-[#252525]'
              }`}
            >
              All Items
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => selectCategory(cat.name)}
                className={`px-4 py-2 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat.name
                    ? 'bg-[#252525] text-white border-[#252525]'
                    : 'bg-white text-[#77716A] border-[#EAE4DA] hover:border-[#B8945B] hover:text-[#252525]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Sub-filter for Drinks */}
          {selectedCategory === 'Drinks' && (
            <div className="flex items-center gap-2 flex-wrap">
              {(['all', 'Signature Iced Drinks', 'Soft Drinks'] as const).map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setDrinksSubFilter(sub)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    drinksSubFilter === sub
                      ? 'bg-[#B8945B] text-white border-[#B8945B]'
                      : 'bg-[#F8F5EF] text-[#77716A] border-[#EAE4DA] hover:text-[#252525]'
                  }`}
                >
                  {sub === 'all' ? 'All Beverages' : sub}
                </button>
              ))}
            </div>
          )}

          {/* Search, Popular Toggle, and Luxury Sort Dropdown */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#77716A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search dishes or signature drinks..."
                aria-label="Search menu"
                className="w-full h-11 pl-10 pr-9 text-sm bg-white border border-[#EAE4DA] rounded-full text-[#252525] placeholder:text-[#77716A] focus:outline-none focus:border-[#B8945B]"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#77716A] hover:text-[#252525] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setPopularOnly((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 h-10 px-4 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                  popularOnly
                    ? 'bg-[#B8945B] text-white border-[#B8945B] shadow-xs'
                    : 'bg-white text-[#252525] border-[#EAE4DA] hover:border-[#B8945B]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Popular Only</span>
              </button>

              {/* Custom Luxury Sort Dropdown */}
              <div className="relative" ref={sortRef}>
                <button
                  type="button"
                  onClick={() => setSortOpen((prev) => !prev)}
                  aria-haspopup="listbox"
                  aria-expanded={sortOpen}
                  aria-label="Sort menu"
                  className={`inline-flex items-center gap-2 h-10 px-4 rounded-full text-xs font-semibold border transition-all cursor-pointer select-none ${
                    sortOpen
                      ? 'bg-white border-[#B8945B] text-[#252525] shadow-sm'
                      : 'bg-white border-[#EAE4DA] text-[#252525] hover:border-[#B8945B]'
                  }`}
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-[#B8945B] shrink-0" />
                  <span className="text-[#77716A] font-medium">Sort:</span>
                  <span>{currentSort.shortLabel}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#77716A] transition-transform duration-200 ${
                      sortOpen ? 'rotate-180 text-[#B8945B]' : ''
                    }`}
                  />
                </button>

                {sortOpen && (
                  <div
                    role="listbox"
                    aria-label="Sort options"
                    className="absolute right-0 mt-2 w-52 bg-white/95 backdrop-blur-2xl border border-[#EAE4DA] rounded-2xl shadow-xl py-1.5 z-30"
                  >
                    {SORT_OPTIONS.map((opt) => {
                      const active = opt.value === sortOrder;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setSortOrder(opt.value);
                            setSortOpen(false);
                          }}
                          className={`w-full px-4 py-2.5 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#F8F5EF] text-[#252525] font-semibold'
                              : 'text-[#77716A] hover:bg-[#F8F5EF]/60 hover:text-[#252525]'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {active && <Check className="w-3.5 h-3.5 text-[#B8945B]" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Menu Grid */}
        {loadingCatalog ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-7">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-64 sm:h-80 rounded-2xl bg-white border border-[#EAE4DA] animate-pulse"
              />
            ))}
          </div>
        ) : catalogError ? (
          <div className="p-8 rounded-2xl bg-white border border-red-200 text-center text-sm text-red-700">
            {catalogError}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-16 text-center bg-white border border-[#EAE4DA] rounded-2xl">
            <h2 className="font-display text-xl font-semibold text-[#252525]">
              No matching menu items
            </h2>
            <p className="text-sm text-[#77716A] mt-1">
              Try clearing your filters or searching another dish.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setPopularOnly(false);
                selectCategory('All');
              }}
              className="mt-5 px-5 py-2.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-7">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
