import {
  Check,
  ClipboardList,
  ExternalLink,
  MapPin,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { NomzyVisual } from '../components/NomzyVisual';
import { useStore } from '../context/StoreContext';
import { CustomerAddress, OrderRecord } from '../types/nomzy';
import { formatUsd } from '../utils/storeHours';

type AccountTab = 'profile' | 'addresses' | 'orders';

export function AccountPage() {
  const {
    user,
    authLoading,
    openAuthModal,
    apiFetch,
    setSessionUser,
    showToast,
    logout,
    reorderOrder,
    products,
  } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = (searchParams.get('tab') as AccountTab) || 'profile';
  const [activeTab, setActiveTab] = useState<AccountTab>(
    ['profile', 'addresses', 'orders'].includes(initialTab) ? initialTab : 'profile'
  );

  // Profile state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Addresses state
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrRecipient, setAddrRecipient] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrInstructions, setAddrInstructions] = useState('');
  const [addrDefault, setAddrDefault] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);

  // Orders state
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    const tabParam = searchParams.get('tab') as AccountTab | null;
    if (tabParam && ['profile', 'addresses', 'orders'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setPhone(user.phone || '');
      setAddrRecipient((prev) => prev || user.fullName || '');
      setAddrPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  const loadAddresses = async () => {
    if (!user) return;
    setLoadingAddresses(true);
    try {
      const res = await apiFetch('/api/addresses');
      if (res.ok) {
        const data = await res.json();
        setAddresses(data.addresses || []);
      }
    } finally {
      setLoadingAddresses(false);
    }
  };

  const loadOrders = async () => {
    if (!user) return;
    setLoadingOrders(true);
    try {
      const res = await apiFetch('/api/orders/my');
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
      }
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    loadAddresses();
    loadOrders();
  }, [user?.id]);

  const switchTab = (tab: AccountTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'profile' ? {} : { tab });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update profile.');
      setSessionUser(data.user);
      showToast('Profile updated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAddress(true);
    try {
      const res = await apiFetch('/api/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: addrLabel,
          recipientName: addrRecipient,
          phone: addrPhone,
          streetAddress: addrStreet,
          instructions: addrInstructions,
          isDefault: addrDefault,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save address.');
      setShowAddAddress(false);
      setAddrStreet('');
      setAddrInstructions('');
      setAddrDefault(false);
      showToast('Address saved');
      await loadAddresses();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save address');
    } finally {
      setSavingAddress(false);
    }
  };

  const handleDeleteAddress = async (id: number) => {
    try {
      const res = await apiFetch(`/api/addresses/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setAddresses((prev) => prev.filter((a) => a.id !== id));
        showToast('Address removed');
      }
    } catch {
      showToast('Unable to remove address');
    }
  };

  if (authLoading) {
    return (
      <div className="max-w-4xl mx-auto px-5 sm:px-6 py-16">
        <div className="h-64 bg-white border border-[#EAE4DA] rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="py-16 md:py-24">
        <div className="max-w-lg mx-auto px-5 text-center bg-white border border-[#EAE4DA] rounded-2xl p-8 sm:p-10">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#F8F5EF] border border-[#EAE4DA] flex items-center justify-center text-[#B8945B] mb-4">
            <User className="w-6 h-6" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B8945B]">
            NOMZY Member Account
          </p>
          <h1 className="font-display text-3xl font-bold text-[#252525] mt-1">
            Sign in to Your Account
          </h1>
          <p className="text-sm text-[#77716A] mt-3 leading-relaxed">
            Manage your saved delivery addresses, track recent orders, and check out faster with
            your NOMZY customer profile.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="px-7 py-3 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('register')}
              className="px-7 py-3 rounded-full bg-[#F8F5EF] border border-[#EAE4DA] hover:border-[#B8945B] text-[#252525] text-sm font-semibold transition-colors cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="py-12 md:py-16">
      <div className="max-w-[1000px] mx-auto px-5 sm:px-6 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#EAE4DA]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B8945B]">
              Customer Portal
            </p>
            <h1 className="font-display text-3xl md:text-4xl font-bold text-[#252525] mt-1">
              Welcome, {user.fullName}
            </h1>
            <p className="text-sm text-[#77716A] mt-1">{user.email}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {user.role === 'admin' && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin Dashboard</span>
              </Link>
            )}
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 rounded-full bg-white border border-[#EAE4DA] hover:border-red-300 text-xs font-semibold text-red-700 transition-colors cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => switchTab('profile')}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-[#252525] text-white'
                : 'bg-white border border-[#EAE4DA] text-[#77716A] hover:text-[#252525]'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Profile</span>
          </button>
          <button
            type="button"
            onClick={() => switchTab('addresses')}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'addresses'
                ? 'bg-[#252525] text-white'
                : 'bg-white border border-[#EAE4DA] text-[#77716A] hover:text-[#252525]'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Saved Addresses ({addresses.length})</span>
          </button>
          <button
            type="button"
            onClick={() => switchTab('orders')}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-[#252525] text-white'
                : 'bg-white border border-[#EAE4DA] text-[#77716A] hover:text-[#252525]'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Order History ({orders.length})</span>
          </button>
        </div>

        {/* Tab 1: Profile */}
        {activeTab === 'profile' && (
          <form
            onSubmit={handleSaveProfile}
            className="bg-white border border-[#EAE4DA] rounded-2xl p-6 sm:p-8 max-w-2xl space-y-5"
          >
            <h2 className="font-display text-2xl font-bold text-[#252525]">Personal Details</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-11 px-4 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="w-full h-11 px-4 text-sm bg-[#EFEAE1]/60 border border-[#EAE4DA] rounded-xl text-[#77716A] cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+855 12 345 678"
                  className="w-full h-11 px-4 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
                />
              </div>

              <div className="text-xs text-[#77716A] pt-1">
                Sign-in method:{' '}
                <span className="font-semibold text-[#252525] capitalize">
                  {user.authProvider}
                </span>{' '}
                · Account Role:{' '}
                <span className="font-semibold text-[#252525] capitalize">{user.role}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{savingProfile ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </form>
        )}

        {/* Tab 2: Saved Addresses */}
        {activeTab === 'addresses' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#252525]">
                Delivery Addresses
              </h2>
              <button
                type="button"
                onClick={() => setShowAddAddress((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddAddress ? 'Cancel' : 'Add Address'}</span>
              </button>
            </div>

            {showAddAddress && (
              <form
                onSubmit={handleCreateAddress}
                className="bg-white border border-[#EAE4DA] rounded-2xl p-6 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#252525] mb-1">
                      Label
                    </label>
                    <input
                      type="text"
                      required
                      value={addrLabel}
                      onChange={(e) => setAddrLabel(e.target.value)}
                      placeholder="Home / Office"
                      className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#252525] mb-1">
                      Recipient Name
                    </label>
                    <input
                      type="text"
                      required
                      value={addrRecipient}
                      onChange={(e) => setAddrRecipient(e.target.value)}
                      className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#252525] mb-1">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      required
                      value={addrPhone}
                      onChange={(e) => setAddrPhone(e.target.value)}
                      placeholder="+855 12 345 678"
                      className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#252525] mb-1">
                    Full Street Address
                  </label>
                  <input
                    type="text"
                    required
                    value={addrStreet}
                    onChange={(e) => setAddrStreet(e.target.value)}
                    placeholder="House 14, Street 310, BKK1, Phnom Penh"
                    className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#252525] mb-1">
                    Delivery Instructions (Optional)
                  </label>
                  <input
                    type="text"
                    value={addrInstructions}
                    onChange={(e) => setAddrInstructions(e.target.value)}
                    placeholder="Leave with reception, call upon arrival..."
                    className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[#252525] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addrDefault}
                    onChange={(e) => setAddrDefault(e.target.checked)}
                    className="rounded border-[#EAE4DA] text-[#B8945B] focus:ring-[#B8945B]"
                  />
                  <span>Set as default checkout address</span>
                </label>

                <div>
                  <button
                    type="submit"
                    disabled={savingAddress}
                    className="px-6 py-2.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {savingAddress ? 'Saving...' : 'Save Address'}
                  </button>
                </div>
              </form>
            )}

            {loadingAddresses ? (
              <div className="h-32 bg-white border border-[#EAE4DA] rounded-2xl animate-pulse" />
            ) : addresses.length === 0 ? (
              <div className="bg-white border border-[#EAE4DA] rounded-2xl p-8 text-center text-sm text-[#77716A]">
                No saved addresses yet. Add one for faster checkout.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="bg-white border border-[#EAE4DA] rounded-2xl p-5 flex justify-between gap-4"
                  >
                    <div className="space-y-1 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-display font-bold text-[#252525]">{addr.label}</span>
                        {addr.isDefault && (
                          <span className="px-2 py-0.5 rounded-full bg-[#F8F5EF] border border-[#EAE4DA] text-[11px] font-semibold text-[#B8945B]">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-[#252525]">
                        {addr.recipientName} · <span className="font-mono">{addr.phone}</span>
                      </p>
                      <p className="text-xs text-[#77716A]">{addr.streetAddress}</p>
                      {addr.instructions && (
                        <p className="text-xs text-[#77716A] italic">{addr.instructions}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(addr.id)}
                      aria-label={`Remove ${addr.label} address`}
                      className="self-start p-2 text-[#77716A] hover:text-red-700 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Order History */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#252525]">Your Orders</h2>
            {loadingOrders ? (
              <div className="h-40 bg-white border border-[#EAE4DA] rounded-2xl animate-pulse" />
            ) : orders.length === 0 ? (
              <div className="bg-white border border-[#EAE4DA] rounded-2xl p-10 text-center space-y-4">
                <p className="text-sm text-[#77716A]">You have not placed any NOMZY orders yet.</p>
                <Link
                  to="/menu"
                  className="inline-block px-6 py-2.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors"
                >
                  Explore Menu
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white border border-[#EAE4DA] rounded-2xl p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EAE4DA]">
                      <div>
                        <span className="font-mono text-sm font-bold text-[#252525]">
                          {ord.orderNumber}
                        </span>
                        <p className="text-xs text-[#77716A] mt-0.5">
                          {new Date(ord.createdAt).toLocaleString()} ·{' '}
                          <span className="capitalize">{ord.fulfillmentType}</span> ·{' '}
                          {ord.paymentMethod}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                            ord.status === 'Completed'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : ord.status === 'Cancelled'
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-[#F8F5EF] text-[#9E7B42] border-[#EAE4DA]'
                          }`}
                        >
                          {ord.status}
                        </span>
                        <span className="font-mono text-base font-bold text-[#252525] tabular-nums">
                          {formatUsd(ord.totalCents)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      {ord.items.map((item) => {
                        const prod = products.find((p) => p.id === item.productId);
                        return (
                          <div key={item.id} className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#EFEAE1] shrink-0">
                                <NomzyVisual
                                  src={prod?.imageUrl || item.productImage}
                                  alt={item.productName}
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-[#252525] truncate">
                                  <strong className="font-mono text-[#B8945B] mr-1">
                                    {item.quantity}x
                                  </strong>
                                  {item.productName}
                                </p>
                                {item.optionsText && (
                                  <p className="text-[11px] text-[#77716A] truncate">
                                    {item.optionsText}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span className="font-mono text-xs font-semibold tabular-nums text-[#252525] shrink-0">
                              {formatUsd(item.lineTotalCents)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EAE4DA]">
                      <Link
                        to={`/order-confirmation/${ord.orderNumber}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B8945B] hover:underline"
                      >
                        <span>Track Order &amp; Receipt</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => reorderOrder(ord)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Buy Again</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
