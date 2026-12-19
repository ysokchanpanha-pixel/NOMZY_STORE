import { ArrowRight, Plus, Trash2, Upload, X } from 'lucide-react';
import { useState } from 'react';
import { Category, Product } from '../../types/nomzy';
import { NomzyVisual } from '../NomzyVisual';
import { compressImageToDataUrl } from './adminTypes';

interface AdminCategoriesTabProps {
  categories: Category[];
  products: Product[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onRefresh: () => Promise<void>;
  onViewCategoryProducts: (categoryName: string) => void;
  showToast: (msg: string) => void;
}

export function AdminCategoriesTab({
  categories,
  products,
  apiFetch,
  onRefresh,
  onViewCategoryProducts,
  showToast,
}: AdminCategoriesTabProps) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Category | null>(null);
  const [saving, setSaving] = useState(false);

  const [cName, setCName] = useState('');
  const [cDescription, setCDescription] = useState('');
  const [cImageUrl, setCImageUrl] = useState('/src/assets/images/nomzy_hero_feast_1796033406337.jpg');
  const [cSortOrder, setCSortOrder] = useState('1');

  const openNew = () => {
    setEditing(null);
    setCName('');
    setCDescription('');
    setCImageUrl('/src/assets/images/nomzy_hero_feast_1796033406337.jpg');
    setCSortOrder(String(categories.length + 1));
    setIsFormOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setCName(cat.name);
    setCDescription(cat.description);
    setCImageUrl(cat.imageUrl);
    setCSortOrder(String(cat.sortOrder));
    setIsFormOpen(true);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setCImageUrl(dataUrl);
      showToast('Category image ready');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Image upload failed');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/admin/categories/${editing.id}` : '/api/admin/categories';
      const method = editing ? 'PATCH' : 'POST';
      const res = await apiFetch(url, {
        method,
        body: JSON.stringify({
          name: cName,
          description: cDescription,
          imageUrl: cImageUrl,
          sortOrder: Number(cSortOrder) || 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save category.');

      setIsFormOpen(false);
      await onRefresh();
      showToast(editing ? 'Category updated' : 'Category created');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!confirmDelete) return;
    try {
      const res = await apiFetch(`/api/admin/categories/${confirmDelete.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Could not delete category.');
      const name = confirmDelete.name;
      setConfirmDelete(null);
      await onRefresh();
      showToast(`Deleted ${name}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#252525]">Menu Categories</h2>
          <p className="text-xs text-[#77716A] mt-0.5">
            Organize storefront collections and display order on the homepage and menu.
          </p>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Category</span>
        </button>
      </div>

      {/* Category Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {categories.map((cat) => {
          const itemCount = products.filter((p) => p.categoryId === cat.id).length;
          return (
            <div
              key={cat.id}
              className="bg-white border border-[#EAE4DA] rounded-xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[16/9] bg-[#EFEAE1]">
                <NomzyVisual src={cat.imageUrl} alt={cat.name} />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-[#252525]">{cat.name}</h3>
                    <span className="font-mono text-xs text-[#77716A] tabular-nums">
                      Order {cat.sortOrder}
                    </span>
                  </div>
                  <p className="text-xs text-[#77716A] mt-1 line-clamp-2">{cat.description}</p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#EAE4DA]">
                  <button
                    type="button"
                    onClick={() => onViewCategoryProducts(cat.name)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#77716A] hover:text-[#252525] cursor-pointer"
                  >
                    <span className="tabular-nums">{itemCount} items</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>

                  <div className="flex items-center gap-3 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => openEdit(cat)}
                      className="text-[#252525] hover:text-[#B8945B] cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(cat)}
                      className="text-red-700 hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Category Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#252525]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsFormOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#EAE4DA] rounded-xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#EAE4DA]">
              <h3 className="font-display text-xl font-bold text-[#252525]">
                {editing ? `Edit Category` : 'New Category'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-lg hover:bg-[#F8F5EF] flex items-center justify-center text-[#77716A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Sort Order
                </label>
                <input
                  type="number"
                  value={cSortOrder}
                  onChange={(e) => setCSortOrder(e.target.value)}
                  className="w-full h-10 px-3 text-sm font-mono bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#252525] mb-1">
                Description
              </label>
              <input
                type="text"
                value={cDescription}
                onChange={(e) => setCDescription(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#252525]">
                Cover Image (URL or Upload)
              </label>
              <div className="flex items-center gap-3">
                <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#EFEAE1] border border-[#EAE4DA] shrink-0">
                  <NomzyVisual src={cImageUrl} alt={cName || 'Preview'} />
                </div>
                <input
                  type="text"
                  required
                  value={cImageUrl}
                  onChange={(e) => setCImageUrl(e.target.value)}
                  className="flex-1 h-10 px-3 text-xs bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525]"
                />
                <label className="inline-flex items-center gap-1.5 px-3 h-10 rounded-lg bg-[#F8F5EF] border border-[#EAE4DA] hover:border-[#B8945B] text-xs font-semibold text-[#252525] cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5 text-[#B8945B]" />
                  <span>Upload</span>
                  <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EAE4DA]">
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
                className="px-5 py-2 rounded-lg bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Category'}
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
            <h3 className="font-display text-xl font-bold text-[#252525]">Delete Category?</h3>
            <p className="text-sm text-[#77716A]">
              Remove <strong className="text-[#252525]">{confirmDelete.name}</strong>? Existing
              products in this category will remain in the catalog with no category link.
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
                Delete Category
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
