import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  History,
  QrCode,
  RotateCcw,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { NomzyVisual } from '../components/NomzyVisual';
import { useStore } from '../context/StoreContext';
import { OrderRecord } from '../types/nomzy';
import { formatUsd } from '../utils/storeHours';

const DELIVERY_STEPS = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Out for Delivery',
  'Completed',
];
const PICKUP_STEPS = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Completed',
];

type HistoryFilter = 'all' | 'active' | 'completed';

export function OrderConfirmationPage() {
  const { orderNumber } = useParams();
  const {
    recentOrder,
    orderHistory,
    recordOrderInHistory,
    reorderOrder,
    products,
    apiFetch,
  } = useStore();
  const navigate = useNavigate();

  const [order, setOrder] = useState<OrderRecord | null>(() => {
    if (!orderNumber) return null;
    if (recentOrder && recentOrder.orderNumber === orderNumber) return recentOrder;
    return orderHistory.find((o) => o.orderNumber === orderNumber) || null;
  });
  const [phoneInput, setPhoneInput] = useState('');
  const [lookupNumber, setLookupNumber] = useState(orderNumber || '');
  const [requiresPhone, setRequiresPhone] = useState(false);
  const [loading, setLoading] = useState(!order && Boolean(orderNumber));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  const [showLookup, setShowLookup] = useState(false);

  const fetchOrder = async (num: string, phone?: string) => {
    if (!num) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = phone ? `?phone=${encodeURIComponent(phone)}` : '';
      const res = await apiFetch(`/api/orders/track/${encodeURIComponent(num)}${qs}`);
      const data = await res.json();
      if (res.status === 403 && data.requiresPhoneVerification) {
        setRequiresPhone(true);
        setOrder(null);
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Order not found.');
      }
      setRequiresPhone(false);
      setOrder(data.order);
      recordOrderInHistory(data.order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to locate order.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!orderNumber) {
      setOrder(null);
      setRequiresPhone(false);
      setErrorMsg(null);
      return;
    }
    const cached =
      (recentOrder && recentOrder.orderNumber === orderNumber ? recentOrder : null) ||
      orderHistory.find((o) => o.orderNumber === orderNumber) ||
      null;
    if (cached) {
      setOrder(cached);
    }
    fetchOrder(orderNumber, cached?.customerPhone);
  }, [orderNumber]);

  // Poll order status every 12 seconds when viewing an active order
  useEffect(() => {
    if (!order || order.status === 'Completed' || order.status === 'Cancelled') return;
    const timer = setInterval(() => {
      fetchOrder(order.orderNumber, phoneInput || order.customerPhone);
    }, 12000);
    return () => clearInterval(timer);
  }, [order?.orderNumber, order?.status]);

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookupNumber.trim().toUpperCase();
    if (!cleaned) return;
    if (cleaned !== orderNumber) {
      navigate(`/order-confirmation/${cleaned}`);
    }
    fetchOrder(cleaned, phoneInput);
  };

  const filteredHistory = useMemo(() => {
    return orderHistory.filter((ord) => {
      if (historyFilter === 'active') {
        return ord.status !== 'Completed' && ord.status !== 'Cancelled';
      }
      if (historyFilter === 'completed') {
        return ord.status === 'Completed';
      }
      return true;
    });
  }, [orderHistory, historyFilter]);

  const totalSpentCents = useMemo(
    () =>
      orderHistory
        .filter((o) => o.status !== 'Cancelled')
        .reduce((sum, o) => sum + o.totalCents, 0),
    [orderHistory]
  );

  const resolveItemImage = (productId: number | null, fallback: string) => {
    const prod = products.find((p) => p.id === productId);
    return prod?.imageUrl || fallback;
  };

  const steps = order?.fulfillmentType === 'pickup' ? PICKUP_STEPS : DELIVERY_STEPS;
  const currentIdx = order ? steps.indexOf(order.status) : -1;

  const isHistoryMode = !orderNumber;

  return (
    <div className="py-10 md:py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#EAE4DA]">
          <div>
            {orderNumber && (
              <Link
                to="/history"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#77716A] hover:text-[#252525] mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Buy History</span>
              </Link>
            )}
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B8945B]">
              {isHistoryMode ? 'NOMZY Buy History' : 'NOMZY Order Status'}
            </p>
            <h1 className="font-display text-3xl md:text-4xl font-bold text-[#252525] mt-1">
              {order
                ? `Order ${order.orderNumber}`
                : isHistoryMode
                  ? 'Your Purchase History'
                  : 'Track Your Order'}
            </h1>
          </div>

          {isHistoryMode && orderHistory.length > 0 && (
            <div className="flex items-center gap-3">
              <div className="bg-white border border-[#EAE4DA] rounded-2xl px-4 py-2.5 text-right">
                <p className="text-[11px] text-[#77716A]">Orders</p>
                <p className="font-mono text-sm font-bold text-[#252525] tabular-nums">
                  {orderHistory.length}
                </p>
              </div>
              <div className="bg-white border border-[#EAE4DA] rounded-2xl px-4 py-2.5 text-right">
                <p className="text-[11px] text-[#77716A]">Total Spent</p>
                <p className="font-mono text-sm font-bold text-[#B8945B] tabular-nums">
                  {formatUsd(totalSpentCents)}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Buy History List Mode (/history or /track-order without param) */}
        {isHistoryMode && (
          <div className="space-y-5">
            {orderHistory.length > 0 ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {(
                      [
                        { id: 'all', label: 'All Orders' },
                        { id: 'active', label: 'In Progress' },
                        { id: 'completed', label: 'Completed' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setHistoryFilter(tab.id)}
                        className={`px-4 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          historyFilter === tab.id
                            ? 'bg-[#252525] text-white border-[#252525]'
                            : 'bg-white text-[#77716A] border-[#EAE4DA] hover:border-[#B8945B] hover:text-[#252525]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowLookup((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#EAE4DA] hover:border-[#B8945B] text-xs font-semibold text-[#252525] transition-colors cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5 text-[#B8945B]" />
                    <span>{showLookup ? 'Hide Lookup' : 'Find by Order ID'}</span>
                  </button>
                </div>

                {showLookup && (
                  <form
                    onSubmit={handleLookupSubmit}
                    className="bg-white border border-[#EAE4DA] rounded-2xl p-5 space-y-3"
                  >
                    <p className="text-xs text-[#77716A]">
                      Look up an order placed from another device using its order number and phone.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={lookupNumber}
                        onChange={(e) => setLookupNumber(e.target.value)}
                        placeholder="Order Number (e.g. NMZ-10425)"
                        className="h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:border-[#B8945B]"
                      />
                      <input
                        type="tel"
                        required
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="Phone Number (or last 4 digits)"
                        className="h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:border-[#B8945B]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>{loading ? 'Checking...' : 'Track Order'}</span>
                    </button>
                    {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}
                  </form>
                )}

                {filteredHistory.length === 0 ? (
                  <div className="bg-white border border-[#EAE4DA] rounded-2xl p-10 text-center text-sm text-[#77716A]">
                    No orders match this filter.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredHistory.map((ord) => (
                      <div
                        key={ord.orderNumber}
                        className="bg-white border border-[#EAE4DA] rounded-2xl p-5 sm:p-6 space-y-4 shadow-[0_2px_12px_rgba(37,37,37,0.03)]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#EAE4DA]">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-bold text-[#252525]">
                                {ord.orderNumber}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-[#F8F5EF] border border-[#EAE4DA] text-[10px] font-semibold text-[#77716A]">
                                {ord.paymentMethod}
                              </span>
                            </div>
                            <p className="text-xs text-[#77716A] mt-1">
                              {new Date(ord.createdAt).toLocaleString()} ·{' '}
                              <span className="capitalize">{ord.fulfillmentType}</span>
                            </p>
                          </div>

                          <div className="flex items-center gap-2.5">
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

                        {/* Purchased Items with Thumbnails */}
                        <div className="space-y-2.5">
                          {ord.items.map((item) => (
                            <div
                              key={`${ord.orderNumber}-${item.id}-${item.productName}`}
                              className="flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-11 h-11 rounded-xl overflow-hidden bg-[#EFEAE1] shrink-0">
                                  <NomzyVisual
                                    src={resolveItemImage(item.productId, item.productImage)}
                                    alt={item.productName}
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-[#252525] truncate">
                                    <span className="font-mono text-xs text-[#B8945B] mr-1.5">
                                      {item.quantity}x
                                    </span>
                                    {item.productName}
                                  </p>
                                  {item.optionsText && (
                                    <p className="text-[11px] text-[#77716A] truncate">
                                      {item.optionsText}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <span className="font-mono text-xs font-semibold text-[#252525] tabular-nums shrink-0">
                                {formatUsd(item.lineTotalCents)}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="pt-3 border-t border-[#EAE4DA] flex flex-wrap items-center justify-between gap-3">
                          <Link
                            to={`/order-confirmation/${ord.orderNumber}`}
                            className="text-xs font-semibold text-[#77716A] hover:text-[#252525] underline-offset-4 hover:underline"
                          >
                            View Receipt &amp; Live Status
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
              </>
            ) : (
              <div className="space-y-6">
                <div className="bg-white border border-[#EAE4DA] rounded-2xl p-8 sm:p-10 text-center space-y-4">
                  <div className="w-14 h-14 mx-auto rounded-full bg-[#F8F5EF] border border-[#EAE4DA] flex items-center justify-center text-[#B8945B]">
                    <History className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#252525]">
                      No purchase history yet
                    </h2>
                    <p className="text-sm text-[#77716A] mt-1.5 max-w-md mx-auto">
                      Once you place an order, your receipts, live status, and one-tap Buy Again
                      items will appear right here.
                    </p>
                  </div>
                  <Link
                    to="/menu"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Explore Menu</span>
                  </Link>
                </div>

                {/* Lookup Form for tracking orders from another device */}
                <form
                  onSubmit={handleLookupSubmit}
                  className="bg-white border border-[#EAE4DA] rounded-2xl p-6 space-y-4"
                >
                  <p className="text-sm font-semibold text-[#252525]">
                    Already placed an order on another device?
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={lookupNumber}
                      onChange={(e) => setLookupNumber(e.target.value)}
                      placeholder="Order Number (e.g. NMZ-10425)"
                      className="h-11 px-4 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:border-[#B8945B]"
                    />
                    <input
                      type="tel"
                      required
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="Phone Number (or last 4 digits)"
                      className="h-11 px-4 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:border-[#B8945B]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>{loading ? 'Checking...' : 'Track Order'}</span>
                  </button>
                  {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}
                </form>
              </div>
            )}
          </div>
        )}

        {/* Verification Form (when opening /order-confirmation/:id without phone match) */}
        {!isHistoryMode && (!order || requiresPhone) && (
          <form
            onSubmit={handleLookupSubmit}
            className="bg-white border border-[#EAE4DA] rounded-2xl p-6 space-y-4"
          >
            <p className="text-sm text-[#77716A]">
              {requiresPhone
                ? 'Please verify the last 4 digits or full phone number used when placing this order.'
                : 'Enter your NOMZY order number and phone number to check live kitchen status.'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={lookupNumber}
                onChange={(e) => setLookupNumber(e.target.value)}
                placeholder="Order Number (e.g. NMZ-10425)"
                className="h-11 px-4 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:border-[#B8945B]"
              />
              <input
                type="tel"
                required
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Phone Number (or last 4 digits)"
                className="h-11 px-4 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:border-[#B8945B]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{loading ? 'Checking...' : 'Track Order'}</span>
            </button>
            {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}
          </form>
        )}

        {/* Detailed Order Receipt & Live Tracker */}
        {!isHistoryMode && order && (
          <div className="space-y-6">
            {/* Confirmation Banner */}
            <div className="bg-white border border-[#EAE4DA] rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-7 h-7 text-[#B8945B] shrink-0" />
                  <div>
                    <p className="text-xs text-[#77716A]">Current Status</p>
                    <h2 className="font-display text-2xl font-bold text-[#252525]">
                      {order.status}
                    </h2>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-[#77716A] bg-[#F8F5EF] px-4 py-2 rounded-full border border-[#EAE4DA]">
                  <Clock className="w-3.5 h-3.5 text-[#B8945B]" />
                  <span>
                    Estimated {order.fulfillmentType === 'pickup' ? 'prep' : 'delivery'}:{' '}
                    <strong className="text-[#252525]">{order.estimatedMinutes} mins</strong>
                  </span>
                </div>
              </div>

              {order.status === 'Cancelled' ? (
                <div className="mt-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  This order was cancelled. Contact our store for assistance.
                </div>
              ) : (
                <div className="mt-6 grid grid-cols-5 gap-2">
                  {steps.map((stepName, idx) => {
                    const active = idx <= (currentIdx === -1 ? 0 : currentIdx);
                    return (
                      <div key={stepName} className="space-y-1.5">
                        <div
                          className={`h-1.5 rounded-full ${
                            active ? 'bg-[#B8945B]' : 'bg-[#EAE4DA]'
                          }`}
                        />
                        <p
                          className={`text-[11px] leading-tight ${
                            active ? 'font-semibold text-[#252525]' : 'text-[#77716A]'
                          }`}
                        >
                          {stepName}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-6 pt-5 border-t border-[#EAE4DA] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-[#77716A]">
                <div>
                  <span className="block text-[#77716A]">Customer &amp; Fulfillment</span>
                  <span className="font-semibold text-[#252525] block mt-0.5">
                    {order.customerName} ({order.customerPhone})
                  </span>
                  <span className="block mt-0.5">
                    {order.fulfillmentType === 'delivery'
                      ? `Delivery to: ${order.deliveryAddress}`
                      : `Store Pickup (${order.pickupTime})`}
                  </span>
                </div>
                <div>
                  <span className="block text-[#77716A]">Payment Method</span>
                  <span className="font-semibold text-[#252525] block mt-0.5">
                    {order.paymentMethod}
                  </span>
                  {order.deliveryInstructions && (
                    <span className="block mt-0.5 italic">
                      Note: {order.deliveryInstructions}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* KHQR Payment Card if order uses KHQR */}
            {order.paymentMethod === 'KHQR' && (
              <div className="bg-white border border-[#EAE4DA] rounded-2xl p-6 flex flex-col sm:flex-row items-center gap-6">
                <div className="w-36 p-2 rounded-xl overflow-hidden border border-[#EAE4DA] bg-white shrink-0">
                  <img
                    src="/assets/aistudio/photo_2026-11-30_17-47-33_146708d3.jpg"
                    alt="NOMZY KHQR Payment Code"
                    className="w-full h-auto block rounded-md"
                  />
                </div>
                <div className="flex-1 space-y-2 text-center sm:text-left">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#B8945B]">
                    <QrCode className="w-3.5 h-3.5" />
                    <span>KHQR Transfer Details</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#252525]">
                    {formatUsd(order.totalCents)} ·{' '}
                    <span className="font-mono text-sm text-[#77716A]">
                      ≈ {Math.round((order.totalCents / 100) * 4100).toLocaleString()} KHR
                    </span>
                  </h3>
                  <p className="text-xs text-[#77716A]">
                    Account: <strong className="text-[#252525]">YOEM SOKCHANPANHA</strong> ·{' '}
                    <span className="font-mono text-[#252525]">088 313 4292</span> (USD / KHR)
                  </p>
                  <div className="pt-1">
                    <a
                      href="/assets/aistudio/photo_2026-11-30_17-47-33_146708d3.jpg"
                      download="NOMZY-KHQR.jpg"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F8F5EF] border border-[#EAE4DA] hover:border-[#B8945B] text-xs font-semibold text-[#252525] transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-[#B8945B]" />
                      <span>Save KHQR</span>
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* Receipt */}
            <div className="bg-white border border-[#EAE4DA] rounded-2xl p-6">
              <h3 className="font-display text-lg font-semibold text-[#252525] mb-4">
                Order Receipt
              </h3>
              <div className="divide-y divide-[#EAE4DA]">
                {order.items.map((item) => (
                  <div key={item.id} className="py-3 flex justify-between gap-4 text-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#EFEAE1] shrink-0">
                        <NomzyVisual
                          src={resolveItemImage(item.productId, item.productImage)}
                          alt={item.productName}
                        />
                      </div>
                      <div className="min-w-0">
                        <span className="font-medium text-[#252525]">
                          <span className="font-mono tabular-nums mr-2">{item.quantity}x</span>
                          {item.productName}
                        </span>
                        {item.optionsText && (
                          <p className="text-xs text-[#77716A] mt-0.5">{item.optionsText}</p>
                        )}
                      </div>
                    </div>
                    <span className="font-mono tabular-nums font-medium text-[#252525] shrink-0">
                      {formatUsd(item.lineTotalCents)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 pt-4 border-t border-[#EAE4DA] space-y-1.5 text-sm text-[#77716A]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums text-[#252525]">
                    {formatUsd(order.subtotalCents)}
                  </span>
                </div>
                {order.discountCents > 0 && (
                  <div className="flex justify-between text-[#9E7B42]">
                    <span>Discount ({order.promoCode})</span>
                    <span className="font-mono tabular-nums">
                      -{formatUsd(order.discountCents)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Delivery Fee</span>
                  <span className="font-mono tabular-nums text-[#252525]">
                    {order.deliveryFeeCents === 0 ? 'Free' : formatUsd(order.deliveryFeeCents)}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#EAE4DA] flex justify-between font-bold text-base text-[#252525]">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">{formatUsd(order.totalCents)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => reorderOrder(order)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Buy Again</span>
              </button>
              <Link
                to="/history"
                className="px-6 py-3 rounded-full bg-white border border-[#EAE4DA] hover:border-[#B8945B] text-[#252525] text-sm font-semibold transition-colors"
              >
                All Buy History
              </Link>
              <Link
                to="/menu"
                className="px-6 py-3 rounded-full bg-white border border-[#EAE4DA] hover:border-[#B8945B] text-[#252525] text-sm font-semibold transition-colors"
              >
                Explore Menu
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
