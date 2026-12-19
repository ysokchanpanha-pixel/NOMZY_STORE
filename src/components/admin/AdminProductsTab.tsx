import {
  Check,
  Copy,
  Edit3,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Category, Product } from '../../types/nomzy';
import { formatUsd } from '../../utils/storeHours';
import { NomzyVisual } from '../NomzyVisual';
import { BADGE_OPTIONS, compressImageToDataUrl } from './adminTypes';

interface AdminProductsTabProps {
  products: Product[];
  categories: Category[];
  initialCategoryFilter: string;
  createTrigger: number;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}

type AvailabilityFilter = 'all' | 'available' | 'sold_out' | 'featured';

export function AdminProductsTab({
  products,
  categories,
  initialCategoryFilter,
  createTrigger,
  apiFetch,
  onRefresh,
  showToast,
}: AdminProductsTabProps) {
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState(initialCategoryFilter || 'All');
  const [statusFilter, setStatusFilter] = useState<AvailabilityFilter>('all');

  // Inline quick-price editing
  const [editingPriceId, setEditingPriceId] = useState<number | null>(null);
  const [editingPriceValue, setEditingPriceValue] = useState('');

  // Modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [pName, setPName] = useState('');
  const [pCategoryId, setPCategoryId] = useState<number>(categories[0]?.id ?? 0);
  const [pSubCategory, setPSubCategory] = useState('');
  const [pDescription, setPDescription] = useState('');
  const [pPriceUsd, setPPriceUsd] = useState('5.50');
  const [pImageUrl, setPImageUrl] = useState('/src/assets/images/nomzy_hero_feast_1796033406337.jpg');
  const [pAvailable, setPAvailable] = useState(true);
  const [pFeatured, setPFeatured] = useState(false);
  const [pSignatureDrink, setPSignatureDrink] = useState(false);
  const [pBadge, setPBadge] = useState('');

  useEffect(() => {
    setCatFilter(initialCategoryFilter || 'All');
  }, [initialCategoryFilter]);

  useEffect(() => {
    if (createTrigger > 0) {
      openNewProduct();
    }
  }, [createTrigger]);

  const openNewProduct = () => {
    setEditingProduct(null);
    setPName('');
    setPCategoryId(categories[0]?.id ?? 0);
    setPSubCategory('');
    setPDescription('');
    setPPriceUsd('5.50');
    setPImageUrl('/src/assets/images/nomzy_hero_feast_1796033406337.jpg');
    setPAvailable(true);
    setPFeatured(false);
    setPSignatureDrink(false);
    setPBadge('');
    setIsFormOpen(true);
  };

  const openEditProduct = (prod: Product) => {
    setEditingProduct(prod);
    setPName(prod.name);
    setPCategoryId(prod.categoryId ?? categories[0]?.id ?? 0);
    setPSubCategory(prod.subCategory || '');
    setPDescription(prod.description || '');
    setPPriceUsd((prod.priceCents / 100).toFixed(2));
    setPImageUrl(prod.imageUrl);
    setPAvailable(prod.available);
    setPFeatured(prod.featured);
    setPSignatureDrink(prod.isSignatureDrink);
    setPBadge(prod.badge || '');
    setIsFormOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setPImageUrl(dataUrl);
      showToast('Image ready to save');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to process image');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: pName,
        categoryId: pCategoryId,
        subCategory: pSubCategory,
        description: pDescription,
        priceUsd: Number(pPriceUsd),
        imageUrl: pImageUrl,
        available: pAvailable,
        featured: pFeatured,
        isSignatureDrink: pSignatureDrink,
        badge: pBadge || null,
      };
      const url = editingProduct
        ? `/api/admin/products/${editingProduct.id}`
        : '/api/admin/products';
      const method = editingProduct ? 'PATCH' : 'POST';

      const res = await apiFetch(url, { method, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save product.');

      setIsFormOpen(false);
      await onRefresh();
      showToast(editingProduct ? 'Product updated' : 'Product created');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPatch = async (prod: Product, body: Record<string, unknown>, message: string) => {
    try {
      const res = await apiFetch(`/api/admin/products/${prod.id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Update failed.');
      }
      await onRefresh();
      showToast(message);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update product');
    }
  };

  const handleSaveInlinePrice = async (prod: Product) => {
    const num = Number(editingPriceValue);
    if (!Number.isFinite(num) || num <= 0) {
      showToast('Enter a valid positive price');
      return;
    }
    setEditingPriceId(null);
    await handleQuickPatch(prod, { priceUsd: num }, `Updated ${prod.name} price to $${num.toFixed(2)}`);
  };

  const handleDuplicate = async (prod: Product) => {
    try {
      const res = await apiFetch(`/api/admin/products/${prod.id}/duplicate`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Could not duplicate product.');
      await onRefresh();
      showToast(`Duplicated ${prod.name} (marked Sold Out)`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Duplicate failed');
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!confirmDelete) return;
    try {
      const res = await apiFetch(`/api/admin/products/${confirmDelete.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Could not delete product.');
      const name = confirmDelete.name;
      setConfirmDelete(null);
      await onRefresh();
      showToast(`Deleted ${name}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (catFilter !== 'All' && p.categoryName !== catFilter) return false;
      if (statusFilter === 'available' && !p.available) return false;
      if (statusFilter === 'sold_out' && p.available) return false;
      if (statusFilter === 'featured' && !p.featured) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          (p.subCategory || '').toLowerCase().includes(q) ||
          (p.badge || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, catFilter, statusFilter, query]);

  return (
    <div className="space-y-5">
      {/* Header & Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-[#77716A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search menu items..."
              aria-label="Search products"
              className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
            />
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            aria-label="Filter by category"
            className="h-9 px-3 text-xs bg-white border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B] cursor-pointer"
          >
            <option value="All">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center p-1 bg-[#EFEAE1]/70 rounded-lg">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'available', label: 'Available' },
                { id: 'sold_out', label: 'Sold Out' },
                { id: 'featured', label: 'Featured' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === opt.id
                    ? 'bg-white text-[#252525] shadow-xs'
                    : 'text-[#77716A] hover:text-[#252525]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openNewProduct}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Product</span>
        </button>
      </div>

      {/* Product Data Table */}
      <div className="bg-white border border-[#EAE4DA] rounded-xl overflow-hidden">
        <div className="px-5 py-2.5 border-b border-[#EAE4DA] bg-[#F8F5EF]/50 flex items-center justify-between text-[11px] text-[#77716A]">
          <span className="tabular-nums">Showing {filtered.length} of {products.length} items</span>
          <span>Click any price to edit inline</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#EAE4DA] text-[#77716A] bg-[#F8F5EF]/40">
              <tr>
                <th className="py-2.5 px-5 font-medium">Item</th>
                <th className="py-2.5 px-4 font-medium">Category</th>
                <th className="py-2.5 px-4 font-medium text-right">Price</th>
                <th className="py-2.5 px-4 font-medium">Best Seller</th>
                <th className="py-2.5 px-4 font-medium">Availability</th>
                <th className="py-2.5 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE4DA]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#77716A]">
                    No products match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((prod) => (
                  <tr key={prod.id} className="hover:bg-[#F8F5EF]/45 transition-colors">
                    <td className="py-2.5 px-5">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#EFEAE1] shrink-0">
                          <NomzyVisual src={prod.imageUrl} alt={prod.name} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#252525] truncate">{prod.name}</p>
                          <p className="text-[11px] text-[#77716A] truncate">
                            {[prod.subCategory, prod.badge].filter(Boolean).join(' · ') || `ID #${prod.id}`}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-[#77716A] whitespace-nowrap">
                      {prod.categoryName}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      {editingPriceId === prod.id ? (
                        <div className="inline-flex items-center gap-1 justify-end">
                          <input
                            type="number"
                            step="0.01"
                            min="0.10"
                            autoFocus
                            value={editingPriceValue}
                            onChange={(e) => setEditingPriceValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveInlinePrice(prod);
                              if (e.key === 'Escape') setEditingPriceId(null);
                            }}
                            className="w-20 h-7 px-2 font-mono text-xs text-right bg-[#F8F5EF] border border-[#B8945B] rounded"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveInlinePrice(prod)}
                            aria-label="Save price"
                            className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPriceId(null)}
                            aria-label="Cancel price edit"
                            className="p-1 text-[#77716A] hover:bg-[#EFEAE1] rounded cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPriceId(prod.id);
                            setEditingPriceValue((prod.priceCents / 100).toFixed(2));
                          }}
                          className="font-mono font-semibold text-[#252525] hover:text-[#B8945B] tabular-nums cursor-pointer"
                        >
                          {formatUsd(prod.priceCents)}
                        </button>
                      )}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          handleQuickPatch(
                            prod,
                            { featured: !prod.featured },
                            prod.featured
                              ? `Removed ${prod.name} from Best Sellers`
                              : `Featured ${prod.name} in Best Sellers`
                          )
                        }
                        aria-label={`Toggle featured for ${prod.name}`}
                        className={`inline-flex items-center gap-1 text-xs font-medium cursor-pointer transition-colors ${
                          prod.featured ? 'text-[#B8945B]' : 'text-[#A9A29A] hover:text-[#252525]'
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${prod.featured ? 'fill-[#B8945B]' : ''}`} />
                        <span>{prod.featured ? 'Featured' : 'Standard'}</span>
                      </button>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          handleQuickPatch(
                            prod,
                            { available: !prod.available },
                            `${prod.name} marked ${!prod.available ? 'Available' : 'Sold Out'}`
                          )
                        }
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                          prod.available
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                        }`}
                      >
                        {prod.available ? 'Available' : 'Sold Out'}
                      </button>
                    </td>
                    <td className="py-2.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => openEditProduct(prod)}
                          title="Edit product"
                          aria-label={`Edit ${prod.name}`}
                          className="p-1.5 text-[#77716A] hover:text-[#252525] cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(prod)}
                          title="Duplicate product"
                          aria-label={`Duplicate ${prod.name}`}
                          className="p-1.5 text-[#77716A] hover:text-[#B8945B] cursor-pointer"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(prod)}
                          title="Delete product"
                          aria-label={`Delete ${prod.name}`}
                          className="p-1.5 text-[#77716A] hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Editor Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#252525]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsFormOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#EAE4DA] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#EAE4DA]">
              <h2 className="font-display text-2xl font-bold text-[#252525]">
                {editingProduct ? `Edit Product` : 'New Menu Item'}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Close modal"
                className="w-9 h-9 rounded-lg hover:bg-[#F8F5EF] flex items-center justify-center text-[#77716A] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Price (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.10"
                  required
                  value={pPriceUsd}
                  onChange={(e) => setPPriceUsd(e.target.value)}
                  className="w-full h-10 px-3 text-sm font-mono bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Category
                </label>
                <select
                  value={pCategoryId}
                  onChange={(e) => setPCategoryId(Number(e.target.value))}
                  className="w-full h-10 px-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Sub-Category
                </label>
                <input
                  type="text"
                  value={pSubCategory}
                  onChange={(e) => setPSubCategory(e.target.value)}
                  placeholder="e.g. Signature Iced Drinks"
                  className="w-full h-10 px-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Highlight Label
                </label>
                <select
                  value={pBadge}
                  onChange={(e) => setPBadge(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
                >
                  {BADGE_OPTIONS.map((b) => (
                    <option key={b || 'none'} value={b}>
                      {b || 'None'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#252525] mb-1">
                Description
              </label>
              <textarea
                rows={3}
                value={pDescription}
                onChange={(e) => setPDescription(e.target.value)}
                className="w-full p-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#252525]">
                Product Image (URL or Upload)
              </label>
              <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#EFEAE1] border border-[#EAE4DA] shrink-0">
                  <NomzyVisual src={pImageUrl} alt={pName || 'Preview'} />
                </div>
                <input
                  type="text"
                  required
                  value={pImageUrl}
                  onChange={(e) => setPImageUrl(e.target.value)}
                  placeholder="/src/assets/images/... or https://..."
                  className="flex-1 w-full h-10 px-3 text-xs bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
                />
                <label className="inline-flex items-center gap-1.5 px-4 h-10 rounded-lg bg-[#F8F5EF] border border-[#EAE4DA] hover:border-[#B8945B] text-xs font-semibold text-[#252525] cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5 text-[#B8945B]" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#252525] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pAvailable}
                  onChange={(e) => setPAvailable(e.target.checked)}
                />
                <span>Available for Order</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#252525] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pFeatured}
                  onChange={(e) => setPFeatured(e.target.checked)}
                />
                <span>Show in Best Sellers</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#252525] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pSignatureDrink}
                  onChange={(e) => setPSignatureDrink(e.target.checked)}
                />
                <span>Signature Iced Drink</span>
              </label>
            </div>

            <div className="flex justify-end gap-2.5 pt-4 border-t border-[#EAE4DA]">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#F8F5EF] border border-[#EAE4DA] text-xs font-semibold text-[#252525] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-[#252525]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#EAE4DA] rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-display text-xl font-bold text-[#252525]">Delete Product?</h3>
            <p className="text-sm text-[#77716A]">
              Are you sure you want to permanently remove{' '}
              <strong className="text-[#252525]">{confirmDelete.name}</strong> from your menu? Past
              order receipts will keep their recorded item name.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-lg bg-[#F8F5EF] border border-[#EAE4DA] text-xs font-semibold text-[#252525] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirmed}
                className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer"
              >
                Delete Item
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
