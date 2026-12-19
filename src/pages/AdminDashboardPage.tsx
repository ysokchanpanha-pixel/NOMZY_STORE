import {
  BarChart3,
  ExternalLink,
  FolderOpen,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminCategoriesTab } from '../components/admin/AdminCategoriesTab';
import { AdminCustomersTab } from '../components/admin/AdminCustomersTab';
import { AdminOrdersTab } from '../components/admin/AdminOrdersTab';
import { AdminOverviewTab } from '../components/admin/AdminOverviewTab';
import { AdminProductsTab } from '../components/admin/AdminProductsTab';
import { AdminSettingsTab } from '../components/admin/AdminSettingsTab';
import {
  AdminCustomerRow,
  AdminTab,
  OverviewData,
} from '../components/admin/adminTypes';
import { useStore } from '../context/StoreContext';
import { OrderRecord, OrderStatus } from '../types/nomzy';
import { computePhnomPenhStoreStatus } from '../utils/storeHours';

const TAB_TITLES: Record<AdminTab, string> = {
  overview: 'Overview',
  orders: 'Orders',
  products: 'Products',
  categories: 'Categories',
  customers: 'Customers',
  settings: 'Settings',
};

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
    logout,
    showToast,
  } = useStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Admin auth / passcode claim
  const [passcode, setPasscode] = useState('');
  const [claimingAdmin, setClaimingAdmin] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  // Data state
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customers, setCustomers] = useState<AdminCustomerRow[]>([]);
  const [loadingAdminData, setLoadingAdminData] = useState(false);
  const [autoRefreshOrders, setAutoRefreshOrders] = useState(true);

  // Cross-tab triggers
  const [productCatPreset, setProductCatPreset] = useState('All');
  const [createProductTrigger, setCreateProductTrigger] = useState(0);

  const loadAdminBundle = useCallback(async () => {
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
  }, [user?.role, apiFetch]);

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshCatalog(), loadAdminBundle()]);
  }, [refreshCatalog, loadAdminBundle]);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAdminBundle();
    }
  }, [user?.role, loadAdminBundle]);

  // Live auto-refresh every 15 seconds while in admin workspace
  useEffect(() => {
    if (user?.role !== 'admin' || !autoRefreshOrders) return;
    const timer = setInterval(() => {
      loadAdminBundle();
    }, 15000);
    return () => clearInterval(timer);
  }, [user?.role, autoRefreshOrders, loadAdminBundle]);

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

  const handleDeleteOrder = async (orderId: number) => {
    try {
      const res = await apiFetch(`/api/admin/orders/${orderId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Could not delete order.');
      await loadAdminBundle();
      showToast('Order deleted');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const navigateTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setMobileSidebarOpen(false);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8F5EF] flex items-center justify-center p-6">
        <div className="w-full max-w-md h-56 bg-white border border-[#EAE4DA] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F8F5EF] flex items-center justify-center p-5">
        <div className="max-w-md w-full text-center bg-white border border-[#EAE4DA] rounded-xl p-8 sm:p-10 space-y-5">
          <div className="w-12 h-12 mx-auto rounded-lg bg-[#F8F5EF] border border-[#EAE4DA] flex items-center justify-center text-[#B8945B]">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#B8945B]">NOMZY Admin</p>
            <h1 className="font-display text-3xl font-bold text-[#252525] mt-1">
              Admin Sign-In
            </h1>
            <p className="text-sm text-[#77716A] mt-2 leading-relaxed">
              Sign in with your administrator account to manage menu items, live orders, customers,
              and store settings.
            </p>
          </div>
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="w-full py-3 rounded-lg bg-[#252525] hover:bg-[#B8945B] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Sign In to Admin Portal
            </button>
            <Link
              to="/"
              className="inline-block text-xs font-medium text-[#77716A] hover:text-[#252525] pt-2"
            >
              Return to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#F8F5EF] flex items-center justify-center p-5">
        <div className="max-w-md w-full bg-white border border-[#EAE4DA] rounded-xl p-8 sm:p-10 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#F8F5EF] border border-[#EAE4DA] flex items-center justify-center text-[#B8945B] shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#B8945B]">Restricted Area</p>
              <h1 className="font-display text-2xl font-bold text-[#252525]">
                {providers.adminSetupRequired ? 'Set Admin Passcode' : 'Verify Admin Access'}
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#77716A] leading-relaxed">
            {providers.adminSetupRequired
              ? 'No admin passcode is configured yet. Create a 6+ character passcode to claim store ownership.'
              : `Signed in as ${user.email}. Enter the store admin passcode to unlock the dashboard.`}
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
                  ? 'Create passcode (min. 6 characters)'
                  : 'Enter admin passcode'
              }
              className="w-full h-11 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
            />
            {claimError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
                {claimError}
              </p>
            )}
            <button
              type="submit"
              disabled={claimingAdmin}
              className="w-full py-3 rounded-lg bg-[#252525] hover:bg-[#B8945B] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {claimingAdmin
                ? 'Verifying...'
                : providers.adminSetupRequired
                  ? 'Set Passcode & Open Dashboard'
                  : 'Unlock Admin Dashboard'}
            </button>
          </form>

          <div className="text-center pt-1">
            <Link to="/" className="text-xs font-medium text-[#77716A] hover:text-[#252525]">
              Return to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeOrderCount = orders.filter(
    (o) => o.status !== 'Completed' && o.status !== 'Cancelled'
  ).length;
  const storeStatus = computePhnomPenhStoreStatus(storeSettings?.openingHoursJson);

  const navItems: {
    id: AdminTab;
    label: string;
    icon: typeof BarChart3;
    meta?: string;
  }[] = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    {
      id: 'orders',
      label: 'Orders',
      icon: ShoppingBag,
      meta: activeOrderCount > 0 ? String(activeOrderCount) : undefined,
    },
    { id: 'products', label: 'Products', icon: Package, meta: String(products.length) },
    { id: 'categories', label: 'Categories', icon: FolderOpen, meta: String(categories.length) },
    { id: 'customers', label: 'Customers', icon: Users, meta: String(customers.length) },
    { id: 'settings', label: 'Store Settings', icon: Settings },
  ];

  const renderSidebarContent = () => (
    <div className="h-full flex flex-col bg-[#252525] text-[#EAE4DA]">
      {/* Brand Lockup */}
      <div className="h-16 px-5 border-b border-[#36332F] flex items-center justify-between shrink-0">
        <Link to="/" className="font-display text-xl font-bold tracking-[0.06em] text-white">
          {storeSettings?.storeName || 'NOMZY'}
        </Link>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 text-[#A9A29A] hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1" aria-label="Admin navigation">
        <p className="px-3 pb-2 text-[11px] font-medium text-[#A9A29A]">Management</p>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTab(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#B8945B] text-white'
                  : 'text-[#D6CFC6] hover:bg-white/8 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.meta && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    active ? 'text-white/90' : 'text-[#A9A29A]'
                  }`}
                >
                  {item.meta}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Storefront & Session Zone */}
      <div className="p-3 border-t border-[#36332F] space-y-1 shrink-0">
        <Link
          to="/"
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#D6CFC6] hover:bg-white/8 hover:text-white transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>View Live Storefront</span>
        </Link>
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#A9A29A] hover:bg-red-950/50 hover:text-red-200 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
        <div className="px-3 pt-2.5 mt-1 border-t border-[#36332F]">
          <p className="text-xs font-medium text-white truncate">{user.fullName}</p>
          <p className="text-[11px] text-[#A9A29A] truncate">{user.email}</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F5EF] text-[#252525] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileSidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-[#252525]/55 backdrop-blur-xs flex"
          onClick={() => setMobileSidebarOpen(false)}
        >
          <aside
            className="w-64 max-w-[82vw] h-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Contextual Header */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#EAE4DA] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden w-9 h-9 rounded-lg border border-[#EAE4DA] flex items-center justify-center text-[#252525] cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0 whitespace-nowrap">
              <span className="text-[#77716A] hidden sm:inline">Admin</span>
              <span className="text-[#EAE4DA] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-[#252525] truncate">
                {TAB_TITLES[activeTab]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-xs text-[#77716A] whitespace-nowrap tabular-nums">
              {storeStatus.isOpenNow ? 'Store Open' : 'Store Closed'} ·{' '}
              {storeStatus.currentTimeFormatted}
            </span>
            <button
              type="button"
              onClick={refreshAll}
              disabled={loadingAdminData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8F5EF] border border-[#EAE4DA] hover:border-[#B8945B] text-xs font-semibold text-[#252525] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingAdminData ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </header>

        {/* Active Tab Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {activeTab === 'overview' && (
            <AdminOverviewTab
              overview={overview}
              orders={orders}
              categories={categories}
              products={products}
              loading={loadingAdminData}
              onNavigateTab={navigateTab}
              onOpenNewProduct={() => {
                setActiveTab('products');
                setCreateProductTrigger((n) => n + 1);
              }}
              onAdvanceOrderStatus={handleUpdateOrderStatus}
            />
          )}

          {activeTab === 'orders' && (
            <AdminOrdersTab
              orders={orders}
              loading={loadingAdminData}
              autoRefresh={autoRefreshOrders}
              onToggleAutoRefresh={() => setAutoRefreshOrders((prev) => !prev)}
              onUpdateStatus={handleUpdateOrderStatus}
              onDeleteOrder={handleDeleteOrder}
              onManualRefresh={loadAdminBundle}
            />
          )}

          {activeTab === 'products' && (
            <AdminProductsTab
              products={products}
              categories={categories}
              initialCategoryFilter={productCatPreset}
              createTrigger={createProductTrigger}
              apiFetch={apiFetch}
              onRefresh={refreshAll}
              showToast={showToast}
            />
          )}

          {activeTab === 'categories' && (
            <AdminCategoriesTab
              categories={categories}
              products={products}
              apiFetch={apiFetch}
              onRefresh={refreshAll}
              onViewCategoryProducts={(catName) => {
                setProductCatPreset(catName);
                setActiveTab('products');
              }}
              showToast={showToast}
            />
          )}

          {activeTab === 'customers' && (
            <AdminCustomersTab
              customers={customers}
              currentUserId={user.id}
              apiFetch={apiFetch}
              onRefresh={loadAdminBundle}
              showToast={showToast}
            />
          )}

          {activeTab === 'settings' && (
            <AdminSettingsTab
              storeSettings={storeSettings}
              envPasscodeActive={providers.envPasscodeActive}
              apiFetch={apiFetch}
              onRefreshCatalog={refreshCatalog}
              showToast={showToast}
            />
          )}
        </main>
      </div>
    </div>
  );
}
