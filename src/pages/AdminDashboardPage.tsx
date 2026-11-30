import {
  BarChart3,
  Check,
  Edit3,
  FolderOpen,
  LayoutGrid,
  Package,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../context/StoreContext';
import {
  Category,
  OpeningHourDay,
  OrderRecord,
  OrderStatus,
  Product,
} from '../types/nomzy';
import { formatUsd } from '../utils/storeHours';
import { NomzyVisual } from '../components/NomzyVisual';

type AdminTab = 'overview' | 'products' | 'categories' | 'orders' | 'customers' | 'settings';

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Completed',
  'Cancelled',
];

const BADGE_OPTIONS = ['', 'Best Seller', 'Popular', 'Signature', 'New'];

interface OverviewData {
  stats: {
    totalOrders: number;
    totalRevenueCents: number;
    totalCustomers: number;
    totalUsers: number;
    totalProducts: number;
    pendingOrders: number;
    completedOrders: number;
  };
  statusCounts: Record<string, number>;
  categoryCounts: Record<string, number>;
}

interface AdminCustomerRow {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  role: string;
  authProvider: string;
  createdAt: string;
  orderCount: number;
  totalSpentCents: number;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function AdminDashboardPage() {
  const {
    user,
    authLoading,
    providers,
    categories,
    products,
    storeSettings,
    apiFetch,
    refreshCatalog,
    setSessionUser,
    openAuthModal,
    showToast,
  } = useStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [passcode, setPasscode] = useState('');
  const [claimingAdmin, setClaimingAdmin] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customers, setCustomers] = useState<AdminCustomerRow[]>([]);
  const [loadingAdminData, setLoadingAdminData] = useState(false);

  // Product editor state
  const [productQuery, setProductQuery] = useState('');
  const [productCatFilter, setProductCatFilter] = useState('All');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isProductFormOpen, setIsProductFormOpen] = useState(false);
  const [pName, setPName] = useState('');
  const [pCategoryId, setPCategoryId] = useState<number>(0);
  const [pSubCategory, setPSubCategory] = useState('');
  const [pDescription, setPDescription] = useState('');
  const [pPriceUsd, setPPriceUsd] = useState('5.50');
  const [pImageUrl, setPImageUrl] = useState('/src/assets/images/nomzy_hero_feast_1796033406337.jpg');
  const [pAvailable, setPAvailable] = useState(true);
  const [pFeatured, setPFeatured] = useState(false);
  const [pSignatureDrink, setPSignatureDrink] = useState(false);
  const [pBadge, setPBadge] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  // Category editor state
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [isCategoryFormOpen, setIsCategoryFormOpen] = useState(false);
  const [cName, setCName] = useState('');
  const [cDescription, setCDescription] = useState('');
  const [cImageUrl, setCImageUrl] = useState('/src/assets/images/nomzy_hero_feast_1796033406337.jpg');
  const [cSortOrder, setCSortOrder] = useState('1');
  const [savingCategory, setSavingCategory] = useState(false);

  // Orders filter
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('All');
  const [orderSearch, setOrderSearch] = useState('');

  // Store settings form
  const [sName, setSName] = useState('');
  const [sTagline, setSTagline] = useState('');
  const [sPhone, setSPhone] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sAddress, setSAddress] = useState('');
  const [sLat, setSLat] = useState('');
  const [sLng, setSLng] = useState('');
  const [sAreas, setSAreas] = useState('');
  const [sFeeUsd, setSFeeUsd] = useState('2.00');
  const [sMinOrderUsd, setSMinOrderUsd] = useState('8.00');
  const [sEtaText, setSEtaText] = useState('25–35 mins');
  const [sHours, setSHours] = useState<OpeningHourDay[]>([]);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadAdminBundle = async () => {
    if (user?.role !== 'admin') return;
    setLoadingAdminData(true);
    try {
      const [ovRes, ordRes, custRes] = await Promise.all([
        apiFetch('/api/admin/overview'),
        apiFetch('/api/admin/orders'),
        apiFetch('/api/admin/customers'),
      ]);
      if (ovRes.ok) setOverview(await ovRes.json());
      if (ordRes.ok) {
        const d = await ordRes.json();
        setOrders(d.orders || []);
      }
      if (custRes.ok) {
        const d = await custRes.json();
        setCustomers(d.customers || []);
      }
    } finally {
      setLoadingAdminData(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAdminBundle();
    }
  }, [user?.role]);

  useEffect(() => {
    if (storeSettings) {
      setSName(storeSettings.storeName);
      setSTagline(storeSettings.tagline);
      setSPhone(storeSettings.phone);
      setSEmail(storeSettings.email);
      setSAddress(storeSettings.address);
      setSLat(storeSettings.latitude);
      setSLng(storeSettings.longitude);
      setSAreas(storeSettings.deliveryAreas);
      setSFeeUsd((storeSettings.deliveryFeeCents / 100).toFixed(2));
      setSMinOrderUsd((storeSettings.minOrderCents / 100).toFixed(2));
      setSEtaText(storeSettings.estimatedDeliveryText);
      setSHours(storeSettings.openingHoursJson || []);
    }
  }, [storeSettings]);

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimError(null);
    setClaimingAdmin(true);
    try {
      const res = await apiFetch('/api/auth/claim-admin', {
        method: 'POST',
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Admin verification failed.');
      setSessionUser(data.user, data.token);
      await refreshCatalog();
      showToast('Admin access granted');
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setClaimingAdmin(false);
    }
  };

  const openNewProductForm = () => {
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
    setIsProductFormOpen(true);
  };

  const openEditProductForm = (prod: Product) => {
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
    setIsProductFormOpen(true);
  };

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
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

      const res = await apiFetch(url, {
        method,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save product.');

      setIsProductFormOpen(false);
      await Promise.all([refreshCatalog(), loadAdminBundle()]);
      showToast(editingProduct ? 'Product updated' : 'Product created');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleProductAvailability = async (prod: Product) => {
    try {
      const res = await apiFetch(`/api/admin/products/${prod.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ available: !prod.available }),
      });
      if (res.ok) {
        await refreshCatalog();
        showToast(`${prod.name} marked ${!prod.available ? 'Available' : 'Sold Out'}`);
      }
    } catch {
      showToast('Could not update availability');
    }
  };

  const handleDeleteProduct = async (prod: Product) => {
    try {
      const res = await apiFetch(`/api/admin/products/${prod.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        await Promise.all([refreshCatalog(), loadAdminBundle()]);
        showToast(`Deleted ${prod.name}`);
      }
    } catch {
      showToast('Could not delete product');
    }
  };

  const openNewCategoryForm = () => {
    setEditingCategory(null);
    setCName('');
    setCDescription('');
    setCImageUrl('/src/assets/images/nomzy_hero_feast_1796033406337.jpg');
    setCSortOrder(String(categories.length + 1));
    setIsCategoryFormOpen(true);
  };

  const openEditCategoryForm = (cat: Category) => {
    setEditingCategory(cat);
    setCName(cat.name);
    setCDescription(cat.description);
    setCImageUrl(cat.imageUrl);
    setCSortOrder(String(cat.sortOrder));
    setIsCategoryFormOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCategory(true);
    try {
      const url = editingCategory
        ? `/api/admin/categories/${editingCategory.id}`
        : '/api/admin/categories';
      const method = editingCategory ? 'PATCH' : 'POST';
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

      setIsCategoryFormOpen(false);
      await Promise.all([refreshCatalog(), loadAdminBundle()]);
      showToast(editingCategory ? 'Category updated' : 'Category created');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save category');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    try {
      const res = await apiFetch(`/api/admin/categories/${cat.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        await Promise.all([refreshCatalog(), loadAdminBundle()]);
        showToast(`Deleted ${cat.name}`);
      }
    } catch {
      showToast('Could not delete category');
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, status: OrderStatus) => {
    try {
      const res = await apiFetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Failed to update status.');
      }
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
      const ovRes = await apiFetch('/api/admin/overview');
      if (ovRes.ok) setOverview(await ovRes.json());
      showToast(`Order marked ${status}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          storeName: sName,
          tagline: sTagline,
          phone: sPhone,
          email: sEmail,
          address: sAddress,
          latitude: sLat,
          longitude: sLng,
          deliveryAreas: sAreas,
          deliveryFeeUsd: Number(sFeeUsd),
          minOrderUsd: Number(sMinOrderUsd),
          estimatedDeliveryText: sEtaText,
          openingHoursJson: sHours,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save settings.');
      await refreshCatalog();
      showToast('Store settings saved');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update settings');
    } finally {
      setSavingSettings(false);
    }
  };

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (productCatFilter !== 'All' && p.categoryName !== productCatFilter) return false;
      if (productQuery.trim()) {
        const q = productQuery.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          (p.subCategory || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, productCatFilter, productQuery]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderStatusFilter !== 'All' && o.status !== orderStatusFilter) return false;
      if (orderSearch.trim()) {
        const q = orderSearch.toLowerCase();
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, orderStatusFilter, orderSearch]);

  if (authLoading) {
    return (
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6 py-16">
        <div className="h-72 bg-white border border-[#EAE4DA] rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="py-16 md:py-24">
        <div className="max-w-lg mx-auto px-5 text-center bg-white border border-[#EAE4DA] rounded-2xl p-8 sm:p-10">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#F8F5EF] border border-[#EAE4DA] flex items-center justify-center text-[#B8945B] mb-4">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B8945B]">
            NOMZY Operations
          </p>
          <h1 className="font-display text-3xl font-bold text-[#252525] mt-1">
            Admin Portal Sign-In
          </h1>
          <p className="text-sm text-[#77716A] mt-3 leading-relaxed">
            Sign in with your administrator email or Google account to manage NOMZY products,
            orders, categories, and store hours.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="mt-7 px-8 py-3 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Sign In to Admin Portal
          </button>
        </div>
      </div>
    );
  }

  if (user.role !== 'admin') {
    return (
      <div className="py-16 md:py-24">
        <div className="max-w-lg mx-auto px-5 bg-white border border-[#EAE4DA] rounded-2xl p-8 sm:p-10 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-[#F8F5EF] border border-[#EAE4DA] flex items-center justify-center text-[#B8945B]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#B8945B]">
                Restricted Area
              </p>
              <h1 className="font-display text-2xl font-bold text-[#252525]">
                {providers.adminSetupRequired ? 'Set Initial Admin Passcode' : 'Verify Admin Access'}
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#77716A] leading-relaxed">
            {providers.adminSetupRequired
              ? 'No admin passcode is set yet. Choose a 6+ character passcode to claim owner admin access for this store.'
              : `Signed in as ${user.email} (Customer). Enter the NOMZY admin passcode to elevate this session.`}
          </p>

          <form onSubmit={handleClaimAdmin} className="space-y-4">
            <input
              type="password"
              required
              minLength={6}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={
                providers.adminSetupRequired
                  ? 'Create admin passcode (min. 6 characters)'
                  : 'Enter admin passcode'
              }
              className="w-full h-11 px-4 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
            />
            {claimError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5">
                {claimError}
              </p>
            )}
            <button
              type="submit"
              disabled={claimingAdmin}
              className="w-full py-3 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {claimingAdmin
                ? 'Verifying...'
                : providers.adminSetupRequired
                  ? 'Set Passcode & Open Dashboard'
                  : 'Unlock Admin Dashboard'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="py-10 md:py-14">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#EAE4DA]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B8945B]">
              NOMZY Store Management
            </p>
            <h1 className="font-display text-3xl md:text-4xl font-bold text-[#252525] mt-1">
              Admin Dashboard
            </h1>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#77716A]">
            <span>Signed in as {user.email}</span>
            <button
              type="button"
              onClick={loadAdminBundle}
              className="px-4 py-2 rounded-full bg-white border border-[#EAE4DA] hover:border-[#B8945B] text-[#252525] font-semibold cursor-pointer"
            >
              Refresh Data
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'overview', label: 'Overview', icon: BarChart3 },
              { id: 'products', label: `Products (${products.length})`, icon: Package },
              { id: 'categories', label: `Categories (${categories.length})`, icon: FolderOpen },
              { id: 'orders', label: `Orders (${orders.length})`, icon: ShoppingBag },
              { id: 'customers', label: `Customers (${customers.length})`, icon: Users },
              { id: 'settings', label: 'Store Settings', icon: Settings },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#252525] text-white'
                    : 'bg-white border border-[#EAE4DA] text-[#77716A] hover:text-[#252525]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 1. OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              <div className="bg-white border border-[#EAE4DA] rounded-2xl p-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#77716A]">
                  Total Revenue
                </p>
                <p className="font-mono text-3xl font-bold text-[#252525] mt-2 tabular-nums">
                  {formatUsd(overview?.stats.totalRevenueCents ?? 0)}
                </p>
                <p className="text-xs text-[#77716A] mt-1">Excludes cancelled orders</p>
              </div>
              <div className="bg-white border border-[#EAE4DA] rounded-2xl p-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#77716A]">
                  Total Orders
                </p>
                <p className="font-mono text-3xl font-bold text-[#252525] mt-2 tabular-nums">
                  {overview?.stats.totalOrders ?? 0}
                </p>
                <p className="text-xs text-[#77716A] mt-1">
                  {overview?.stats.pendingOrders ?? 0} active ·{' '}
                  {overview?.stats.completedOrders ?? 0} completed
                </p>
              </div>
              <div className="bg-white border border-[#EAE4DA] rounded-2xl p-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#77716A]">
                  Catalog &amp; Customers
                </p>
                <p className="font-mono text-3xl font-bold text-[#252525] mt-2 tabular-nums">
                  {overview?.stats.totalProducts ?? products.length} Items
                </p>
                <p className="text-xs text-[#77716A] mt-1">
                  {overview?.stats.totalCustomers ?? 0} registered customers
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Orders by Status */}
              <div className="bg-white border border-[#EAE4DA] rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <LayoutGrid className="w-4 h-4 text-[#B8945B]" />
                  <h2 className="font-display text-lg font-bold text-[#252525]">
                    Orders by Status
                  </h2>
                </div>
                <div className="space-y-3">
                  {ORDER_STATUSES.map((st) => {
                    const count = overview?.statusCounts?.[st] ?? 0;
                    const max = Math.max(1, overview?.stats.totalOrders ?? 1);
                    const pct = Math.round((count / max) * 100);
                    return (
                      <div key={st} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-[#252525] font-medium">{st}</span>
                          <span className="font-mono text-[#77716A] tabular-nums">{count}</span>
                        </div>
                        <div className="h-2 rounded-full bg-[#F8F5EF] overflow-hidden">
                          <div
                            className="h-full bg-[#B8945B] rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Menu Items by Category */}
              <div className="bg-white border border-[#EAE4DA] rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-[#B8945B]" />
                  <h2 className="font-display text-lg font-bold text-[#252525]">
                    Menu Mix by Category
                  </h2>
                </div>
                <div className="space-y-3">
                  {categories.map((cat) => {
                    const count = overview?.categoryCounts?.[cat.name] ?? 0;
                    const max = Math.max(1, products.length);
                    const pct = Math.round((count / max) * 100);
                    return (
                      <div key={cat.id} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-[#252525] font-medium">{cat.name}</span>
                          <span className="font-mono text-[#77716A] tabular-nums">
                            {count} items
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#F8F5EF] overflow-hidden">
                          <div
                            className="h-full bg-[#252525] rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. PRODUCTS TAB */}
        {activeTab === 'products' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3 flex-1">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="w-4 h-4 text-[#77716A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={productQuery}
                    onChange={(e) => setProductQuery(e.target.value)}
                    placeholder="Filter products..."
                    className="w-full h-10 pl-10 pr-4 text-sm bg-white border border-[#EAE4DA] rounded-full text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
                  />
                </div>
                <select
                  value={productCatFilter}
                  onChange={(e) => setProductCatFilter(e.target.value)}
                  className="h-10 px-4 text-sm bg-white border border-[#EAE4DA] rounded-full text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
                >
                  <option value="All">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={openNewProductForm}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add New Product</span>
              </button>
            </div>

            {/* Product Editor Modal */}
            {isProductFormOpen && (
              <div className="fixed inset-0 z-50 bg-[#252525]/55 backdrop-blur-xs flex items-center justify-center p-4">
                <form
                  onSubmit={handleSaveProduct}
                  className="bg-white border border-[#EAE4DA] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5 shadow-2xl"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-[#EAE4DA]">
                    <h2 className="font-display text-2xl font-bold text-[#252525]">
                      {editingProduct ? `Edit: ${editingProduct.name}` : 'Create Product'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setIsProductFormOpen(false)}
                      className="w-9 h-9 rounded-full hover:bg-[#F8F5EF] flex items-center justify-center text-[#77716A] cursor-pointer"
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
                        className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#252525] mb-1">
                        Price (USD)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.50"
                        required
                        value={pPriceUsd}
                        onChange={(e) => setPPriceUsd(e.target.value)}
                        className="w-full h-10 px-3.5 text-sm font-mono bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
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
                        className="w-full h-10 px-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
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
                        className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#252525] mb-1">
                        Badge
                      </label>
                      <select
                        value={pBadge}
                        onChange={(e) => setPBadge(e.target.value)}
                        className="w-full h-10 px-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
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
                      className="w-full p-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                    />
                  </div>

                  {/* Image URL or File Upload */}
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-[#252525]">
                      Product Image (URL or Upload File)
                    </label>
                    <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                      <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#EFEAE1] border border-[#EAE4DA] shrink-0">
                        <NomzyVisual src={pImageUrl} alt={pName || 'Preview'} />
                      </div>
                      <input
                        type="text"
                        required
                        value={pImageUrl}
                        onChange={(e) => setPImageUrl(e.target.value)}
                        placeholder="/src/assets/images/... or https://..."
                        className="flex-1 w-full h-10 px-3.5 text-xs bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                      />
                      <label className="inline-flex items-center gap-1.5 px-4 h-10 rounded-full bg-[#F8F5EF] border border-[#EAE4DA] hover:border-[#B8945B] text-xs font-semibold text-[#252525] cursor-pointer shrink-0">
                        <Upload className="w-3.5 h-3.5 text-[#B8945B]" />
                        <span>Upload</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleProductImageUpload}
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

                  <div className="flex justify-end gap-3 pt-4 border-t border-[#EAE4DA]">
                    <button
                      type="button"
                      onClick={() => setIsProductFormOpen(false)}
                      className="px-5 py-2.5 rounded-full bg-[#F8F5EF] border border-[#EAE4DA] text-xs font-semibold text-[#252525] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingProduct}
                      className="px-6 py-2.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {savingProduct ? 'Saving...' : 'Save Product'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Product List */}
            <div className="bg-white border border-[#EAE4DA] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F8F5EF] border-b border-[#EAE4DA] text-xs uppercase tracking-wider text-[#77716A]">
                    <tr>
                      <th className="py-3.5 px-5">Product</th>
                      <th className="py-3.5 px-4">Category</th>
                      <th className="py-3.5 px-4">Price</th>
                      <th className="py-3.5 px-4">Availability</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE4DA]">
                    {filteredProducts.map((prod) => (
                      <tr key={prod.id} className="hover:bg-[#F8F5EF]/50">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#EFEAE1] shrink-0">
                              <NomzyVisual src={prod.imageUrl} alt={prod.name} />
                            </div>
                            <div>
                              <p className="font-semibold text-[#252525]">{prod.name}</p>
                              <p className="text-xs text-[#77716A]">
                                {prod.badge || prod.subCategory || `ID #${prod.id}`}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#77716A]">
                          {prod.categoryName}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-semibold text-[#252525] tabular-nums">
                          {formatUsd(prod.priceCents)}
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => handleToggleProductAvailability(prod)}
                            className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                              prod.available
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-red-50 text-red-700 border-red-200'
                            }`}
                          >
                            {prod.available ? 'Available' : 'Sold Out'}
                          </button>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditProductForm(prod)}
                              aria-label={`Edit ${prod.name}`}
                              className="p-2 text-[#77716A] hover:text-[#252525] cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(prod)}
                              aria-label={`Delete ${prod.name}`}
                              className="p-2 text-[#77716A] hover:text-red-700 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 3. CATEGORIES TAB */}
        {activeTab === 'categories' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#252525]">Menu Categories</h2>
              <button
                type="button"
                onClick={openNewCategoryForm}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Category</span>
              </button>
            </div>

            {isCategoryFormOpen && (
              <form
                onSubmit={handleSaveCategory}
                className="bg-white border border-[#EAE4DA] rounded-2xl p-6 space-y-4"
              >
                <h3 className="font-display text-lg font-bold text-[#252525]">
                  {editingCategory ? `Edit: ${editingCategory.name}` : 'New Category'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#252525] mb-1">
                      Category Name
                    </label>
                    <input
                      type="text"
                      required
                      value={cName}
                      onChange={(e) => setCName(e.target.value)}
                      className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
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
                      className="w-full h-10 px-3.5 text-sm font-mono bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#252525] mb-1">
                      Image URL
                    </label>
                    <input
                      type="text"
                      value={cImageUrl}
                      onChange={(e) => setCImageUrl(e.target.value)}
                      className="w-full h-10 px-3.5 text-xs bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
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
                    className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    type="submit"
                    disabled={savingCategory}
                    className="px-5 py-2.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold cursor-pointer"
                  >
                    {savingCategory ? 'Saving...' : 'Save Category'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCategoryFormOpen(false)}
                    className="px-5 py-2.5 rounded-full bg-[#F8F5EF] border border-[#EAE4DA] text-xs font-semibold text-[#252525] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="bg-white border border-[#EAE4DA] rounded-2xl overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/9] bg-[#EFEAE1]">
                    <NomzyVisual src={cat.imageUrl} alt={cat.name} />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-lg font-bold text-[#252525]">
                          {cat.name}
                        </h3>
                        <span className="font-mono text-xs text-[#77716A]">
                          #{cat.sortOrder}
                        </span>
                      </div>
                      <p className="text-xs text-[#77716A] mt-1">{cat.description}</p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-[#EAE4DA]">
                      <span className="text-xs text-[#77716A]">
                        {products.filter((p) => p.categoryId === cat.id).length} items
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditCategoryForm(cat)}
                          className="text-xs font-semibold text-[#252525] hover:text-[#B8945B] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat)}
                          className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. ORDERS TAB */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-[#77716A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search order # or customer..."
                  className="w-full h-10 pl-10 pr-4 text-sm bg-white border border-[#EAE4DA] rounded-full text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
                />
              </div>

              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="h-10 px-4 text-sm bg-white border border-[#EAE4DA] rounded-full text-[#252525]"
              >
                <option value="All">All Order Statuses</option>
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {loadingAdminData ? (
              <div className="h-48 bg-white border border-[#EAE4DA] rounded-2xl animate-pulse" />
            ) : filteredOrders.length === 0 ? (
              <div className="bg-white border border-[#EAE4DA] rounded-2xl p-10 text-center text-sm text-[#77716A]">
                No orders match the current filter.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white border border-[#EAE4DA] rounded-2xl p-6 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EAE4DA]">
                      <div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-base font-bold text-[#252525]">
                            {ord.orderNumber}
                          </span>
                          <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#F8F5EF] border border-[#EAE4DA] text-[#77716A] capitalize">
                            {ord.fulfillmentType}
                          </span>
                          <span className="text-xs text-[#77716A]">{ord.paymentMethod}</span>
                        </div>
                        <p className="text-xs text-[#77716A] mt-1">
                          {ord.customerName} · <span className="font-mono">{ord.customerPhone}</span>{' '}
                          · {new Date(ord.createdAt).toLocaleString()}
                        </p>
                        <p className="text-xs text-[#77716A] mt-0.5">{ord.deliveryAddress}</p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono text-lg font-bold text-[#252525] tabular-nums">
                          {formatUsd(ord.totalCents)}
                        </span>
                        <select
                          value={ord.status}
                          onChange={(e) =>
                            handleUpdateOrderStatus(ord.id, e.target.value as OrderStatus)
                          }
                          aria-label={`Status for order ${ord.orderNumber}`}
                          className="h-9 px-3 text-xs font-semibold bg-[#F8F5EF] border border-[#EAE4DA] rounded-full text-[#252525] cursor-pointer"
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#77716A]">
                      {ord.items.map((it) => (
                        <div key={it.id} className="flex justify-between bg-[#F8F5EF] px-3 py-2 rounded-lg">
                          <span>
                            <strong className="font-mono text-[#252525]">{it.quantity}x</strong>{' '}
                            {it.productName}
                            {it.optionsText ? ` (${it.optionsText})` : ''}
                          </span>
                          <span className="font-mono text-[#252525] tabular-nums">
                            {formatUsd(it.lineTotalCents)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 5. CUSTOMERS TAB */}
        {activeTab === 'customers' && (
          <div className="bg-white border border-[#EAE4DA] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8F5EF] border-b border-[#EAE4DA] text-xs uppercase tracking-wider text-[#77716A]">
                  <tr>
                    <th className="py-3.5 px-5">Customer</th>
                    <th className="py-3.5 px-4">Phone</th>
                    <th className="py-3.5 px-4">Role / Auth</th>
                    <th className="py-3.5 px-4">Orders</th>
                    <th className="py-3.5 px-4">Total Spent</th>
                    <th className="py-3.5 px-5">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE4DA]">
                  {customers.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F8F5EF]/50">
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-[#252525]">{c.fullName}</p>
                        <p className="text-xs text-[#77716A]">{c.email}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#77716A]">
                        {c.phone || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs capitalize text-[#77716A]">
                        {c.role} · {c.authProvider}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#252525] tabular-nums">
                        {c.orderCount}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#252525] tabular-nums">
                        {formatUsd(c.totalSpentCents)}
                      </td>
                      <td className="py-3.5 px-5 text-xs text-[#77716A]">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 6. SETTINGS TAB */}
        {activeTab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-[#EAE4DA] rounded-2xl p-6 sm:p-8 space-y-6"
          >
            <h2 className="font-display text-2xl font-bold text-[#252525]">
              Store Configuration &amp; Hours
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Store Name
                </label>
                <input
                  type="text"
                  required
                  value={sName}
                  onChange={(e) => setSName(e.target.value)}
                  className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Tagline
                </label>
                <input
                  type="text"
                  required
                  value={sTagline}
                  onChange={(e) => setSTagline(e.target.value)}
                  className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  required
                  value={sPhone}
                  onChange={(e) => setSPhone(e.target.value)}
                  className="w-full h-10 px-3.5 text-sm font-mono bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Contact Email
                </label>
                <input
                  type="email"
                  required
                  value={sEmail}
                  onChange={(e) => setSEmail(e.target.value)}
                  className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#252525] mb-1">
                Flagship Street Address
              </label>
              <input
                type="text"
                required
                value={sAddress}
                onChange={(e) => setSAddress(e.target.value)}
                className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Latitude
                </label>
                <input
                  type="text"
                  value={sLat}
                  onChange={(e) => setSLat(e.target.value)}
                  className="w-full h-10 px-3.5 text-sm font-mono bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Longitude
                </label>
                <input
                  type="text"
                  value={sLng}
                  onChange={(e) => setSLng(e.target.value)}
                  className="w-full h-10 px-3.5 text-sm font-mono bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Delivery Fee (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={sFeeUsd}
                  onChange={(e) => setSFeeUsd(e.target.value)}
                  className="w-full h-10 px-3.5 text-sm font-mono bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Min Order (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={sMinOrderUsd}
                  onChange={(e) => setSMinOrderUsd(e.target.value)}
                  className="w-full h-10 px-3.5 text-sm font-mono bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Delivery Areas
                </label>
                <input
                  type="text"
                  value={sAreas}
                  onChange={(e) => setSAreas(e.target.value)}
                  className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Estimated Delivery Time Text
                </label>
                <input
                  type="text"
                  value={sEtaText}
                  onChange={(e) => setSEtaText(e.target.value)}
                  className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                />
              </div>
            </div>

            {/* Monday - Sunday Opening Hours */}
            <div className="pt-2 space-y-3">
              <h3 className="font-display text-lg font-bold text-[#252525]">
                Weekly Opening Hours (Phnom Penh Time)
              </h3>
              <div className="space-y-2">
                {sHours.map((row, idx) => (
                  <div
                    key={row.day}
                    className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-center bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl px-4 py-2.5 text-xs"
                  >
                    <span className="font-semibold text-[#252525]">{row.day}</span>
                    <input
                      type="time"
                      disabled={row.closed}
                      value={row.open}
                      onChange={(e) =>
                        setSHours((prev) =>
                          prev.map((d, i) => (i === idx ? { ...d, open: e.target.value } : d))
                        )
                      }
                      className="h-9 px-2 bg-white border border-[#EAE4DA] rounded-lg font-mono disabled:opacity-50"
                    />
                    <input
                      type="time"
                      disabled={row.closed}
                      value={row.close}
                      onChange={(e) =>
                        setSHours((prev) =>
                          prev.map((d, i) => (i === idx ? { ...d, close: e.target.value } : d))
                        )
                      }
                      className="h-9 px-2 bg-white border border-[#EAE4DA] rounded-lg font-mono disabled:opacity-50"
                    />
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={row.closed}
                        onChange={(e) =>
                          setSHours((prev) =>
                            prev.map((d, i) =>
                              i === idx ? { ...d, closed: e.target.checked } : d
                            )
                          )
                        }
                      />
                      <span>Closed</span>
                    </label>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{savingSettings ? 'Saving Settings...' : 'Save Store Settings'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
