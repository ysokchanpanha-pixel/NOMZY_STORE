import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Download,
  MapPin,
  Minus,
  Phone,
  Plus,
  QrCode,
  ShoppingBag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { CustomerAddress, OrderRecord } from '../types/nomzy';
import { formatUsd } from '../utils/storeHours';
import { NomzyVisual } from './NomzyVisual';

const KHQR_IMAGE_SRC = '/assets/aistudio/photo_2026-11-30_17-47-33_146708d3.jpg';

export function CartDrawer() {
  const {
    isCartOpen,
    setIsCartOpen,
    cart,
    cartSubtotalCents,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    storeSettings,
    user,
    apiFetch,
    setRecentOrder,
    showToast,
  } = useStore();

  const navigate = useNavigate();
  const [step, setStep] = useState<'cart' | 'checkout' | 'payment' | 'success'>('cart');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [promoNote, setPromoNote] = useState<string | null>(null);

  const [fulfillmentType, setFulfillmentType] = useState<'delivery' | 'pickup'>('delivery');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [copiedKhqr, setCopiedKhqr] = useState(false);

  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.fullName || '');
      setCustomerPhone((prev) => prev || user.phone || '');
      apiFetch('/api/addresses')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.addresses) {
            setSavedAddresses(data.addresses);
            const def =
              data.addresses.find((a: CustomerAddress) => a.isDefault) || data.addresses[0];
            if (def && !deliveryAddress) {
              setDeliveryAddress(def.streetAddress);
            }
          }
        })
        .catch(() => {});
    }
  }, [user, apiFetch]);

  const handleCloseDrawer = () => {
    setIsCartOpen(false);
    if (step === 'success') {
      setStep('cart');
      setCompletedOrder(null);
    }
  };

  useEffect(() => {
    if (!isCartOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCloseDrawer();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isCartOpen, step]);

  useEffect(() => {
    if (cart.length === 0 && (step === 'checkout' || step === 'payment')) {
      setStep('cart');
    }
  }, [cart.length, step]);

  if (!isCartOpen) return null;

  const baseDeliveryFeeCents = storeSettings?.deliveryFeeCents ?? 200;
  const minOrderCents = storeSettings?.minOrderCents ?? 800;
  const deliveryFeeCents =
    fulfillmentType === 'delivery' && cart.length > 0 ? baseDeliveryFeeCents : 0;
  const discountCents = appliedPromo === 'NOMZY10' ? Math.round(cartSubtotalCents * 0.1) : 0;
  const totalCents = Math.max(0, cartSubtotalCents - discountCents + deliveryFeeCents);

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    if (code === 'NOMZY10') {
      setAppliedPromo('NOMZY10');
      setPromoNote('NOMZY10 applied — 10% off your order.');
    } else {
      setPromoNote('Code not recognized. Use NOMZY10 for 10% off.');
    }
  };

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (customerName.trim().length < 2) {
      setErrorMsg('Please enter your name.');
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 6) {
      setErrorMsg('Please enter a valid phone number.');
      return;
    }
    if (fulfillmentType === 'delivery' && deliveryAddress.trim().length < 5) {
      setErrorMsg('Please enter your delivery location.');
      return;
    }
    if (fulfillmentType === 'delivery' && cartSubtotalCents < minOrderCents) {
      setErrorMsg(`Minimum delivery order is ${formatUsd(minOrderCents)}.`);
      return;
    }

    setStep('payment');
  };

  const submitOrder = async (method: 'KHQR' | 'Cash on Delivery' | 'Pay at Store') => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            selectedOptionIds: item.selectedOptionIds,
          })),
          fulfillmentType,
          customerName: customerName.trim(),
          customerEmail: user?.email || '',
          customerPhone: customerPhone.trim(),
          deliveryAddress: fulfillmentType === 'delivery' ? deliveryAddress.trim() : '',
          deliveryInstructions: '',
          pickupTime: 'ASAP (20–30 mins)',
          paymentMethod: method,
          promoCode: appliedPromo ?? '',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit order.');
      }

      setRecentOrder(data.order);
      setCompletedOrder(data.order);
      clearCart();
      setAppliedPromo(null);
      setPromoInput('');
      setPromoNote(null);
      setStep('success');
      showToast(`Order ${data.order.orderNumber} confirmed`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Order submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const headerTitle =
    step === 'cart'
      ? 'Your Cart'
      : step === 'checkout'
        ? 'Delivery Info'
        : step === 'payment'
          ? 'KHQR Payment'
          : 'Order Confirmed';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#252525]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart and checkout"
      onClick={handleCloseDrawer}
    >
      <div
        className="w-full max-w-lg h-full bg-[#F8F5EF] border-l border-[#EAE4DA] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-[#EAE4DA] flex items-center justify-between">
          <div className="flex items-center gap-3">
            {(step === 'checkout' || step === 'payment') && (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setStep(step === 'payment' ? 'checkout' : 'cart');
                }}
                aria-label={step === 'payment' ? 'Back to delivery info' : 'Back to cart'}
                className="w-9 h-9 rounded-full border border-[#EAE4DA] flex items-center justify-center text-[#252525] hover:bg-[#F8F5EF] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-display text-xl font-bold text-[#252525]">{headerTitle}</h2>
          </div>

          <button
            type="button"
            onClick={handleCloseDrawer}
            aria-label="Close cart"
            className="w-9 h-9 rounded-full text-[#77716A] hover:text-[#252525] hover:bg-[#F8F5EF] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success Step */}
        {step === 'success' && completedOrder ? (
          <div className="flex-1 overflow-y-auto px-6 py-10 flex flex-col items-center justify-center text-center">
            <div className="relative flex items-center justify-center mb-6">
              {/* Outer pulse rings */}
              <motion.div
                initial={{ scale: 0.7, opacity: 0.7 }}
                animate={{ scale: 1.65, opacity: 0 }}
                transition={{ duration: 1.3, repeat: Infinity, ease: 'easeOut' }}
                className="absolute w-24 h-24 rounded-full bg-emerald-400/25"
              />
              <motion.div
                initial={{ scale: 0.85, opacity: 0.6 }}
                animate={{ scale: 1.35, opacity: 0 }}
                transition={{ duration: 1.3, delay: 0.25, repeat: Infinity, ease: 'easeOut' }}
                className="absolute w-24 h-24 rounded-full bg-[#B8945B]/25"
              />

              {/* Celebratory badge */}
              <motion.div
                initial={{ scale: 0, rotate: -15 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                className="relative w-24 h-24 rounded-full bg-emerald-600 shadow-xl shadow-emerald-600/25 flex items-center justify-center"
              >
                <svg
                  viewBox="0 0 36 36"
                  className="w-12 h-12 text-white"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <motion.path
                    d="M8 18.5L15 25.5L28 11.5"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.5, delay: 0.2, ease: 'easeOut' }}
                  />
                </svg>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.25 }}
              className="space-y-2 max-w-sm"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B8945B]">
                Successfully Ordered
              </p>
              <h3 className="font-display text-3xl font-bold text-[#252525]">
                Thank you, {completedOrder.customerName}!
              </h3>
              <p className="text-sm text-[#77716A] leading-relaxed">
                Your order{' '}
                <span className="font-mono font-semibold text-[#252525]">
                  {completedOrder.orderNumber}
                </span>{' '}
                has been received and is now being prepared with care.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.4 }}
              className="w-full mt-7 bg-white border border-[#EAE4DA] rounded-2xl p-4 text-left space-y-2.5 text-xs"
            >
              <div className="flex items-center justify-between pb-2 border-b border-[#EAE4DA]">
                <span className="text-[#77716A]">Order Number</span>
                <span className="font-mono font-bold text-[#252525]">
                  {completedOrder.orderNumber}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#77716A]">Total Paid ({completedOrder.paymentMethod})</span>
                <span className="font-mono font-bold text-[#252525]">
                  {formatUsd(completedOrder.totalCents)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#77716A]">Phone</span>
                <span className="font-mono text-[#252525]">{completedOrder.customerPhone}</span>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span className="text-[#77716A] shrink-0">
                  {completedOrder.fulfillmentType === 'delivery' ? 'Location' : 'Pickup'}
                </span>
                <span className="text-[#252525] text-right">
                  {completedOrder.fulfillmentType === 'delivery'
                    ? completedOrder.deliveryAddress
                    : storeSettings?.address || 'NOMZY Store'}
                </span>
              </div>
              <div className="pt-2 border-t border-[#EAE4DA] flex items-center justify-center gap-1.5 text-[#9E7B42] font-medium">
                <Clock className="w-3.5 h-3.5" />
                <span>Estimated time: {completedOrder.estimatedMinutes} mins</span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.5 }}
              className="w-full mt-6 space-y-2.5"
            >
              <button
                type="button"
                onClick={() => {
                  const num = completedOrder.orderNumber;
                  handleCloseDrawer();
                  navigate(`/order-confirmation/${num}`);
                }}
                className="w-full py-3.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Track Order &amp; View Receipt
              </button>
              <button
                type="button"
                onClick={handleCloseDrawer}
                className="w-full py-3 rounded-full bg-white border border-[#EAE4DA] hover:border-[#B8945B] text-[#252525] text-sm font-medium transition-colors cursor-pointer"
              >
                Back to Menu
              </button>
            </motion.div>
          </div>
        ) : cart.length === 0 ? (
          /* Empty State */
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-16 h-16 rounded-full bg-white border border-[#EAE4DA] flex items-center justify-center text-[#B8945B] mb-4">
              <ShoppingBag className="w-7 h-7" />
            </div>
            <h3 className="font-display text-xl font-semibold text-[#252525]">
              Your cart is empty
            </h3>
            <p className="text-sm text-[#77716A] mt-1.5 max-w-xs">
              Explore our gourmet burgers, sourdough pizzas, pastries, and signature iced coffees.
            </p>
            <button
              type="button"
              onClick={() => {
                setIsCartOpen(false);
                navigate('/menu');
              }}
              className="mt-6 px-6 py-2.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Explore Menu
            </button>
          </div>
        ) : step === 'cart' ? (
          /* Step 1: Cart Items */
          <>
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {cart.map((item) => (
                <div
                  key={item.cartItemId}
                  className="bg-white border border-[#EAE4DA] rounded-2xl p-4 flex gap-4"
                >
                  <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#EFEAE1] shrink-0">
                    <NomzyVisual src={item.imageUrl} alt={item.name} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-semibold text-[#252525]">
                          {item.name}
                        </h3>
                        <p className="text-xs text-[#77716A] font-mono tabular-nums mt-0.5">
                          {formatUsd(item.unitPriceCents)} each
                        </p>
                      </div>
                      <span className="font-mono text-sm font-semibold text-[#252525] tabular-nums shrink-0">
                        {formatUsd(item.unitPriceCents * item.quantity)}
                      </span>
                    </div>

                    {item.optionsLabel && (
                      <p className="text-xs text-[#77716A] mt-1">{item.optionsLabel}</p>
                    )}

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center bg-[#F8F5EF] border border-[#EAE4DA] rounded-full">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.cartItemId, -1)}
                          aria-label={`Decrease ${item.name} quantity`}
                          className="w-8 h-8 flex items-center justify-center text-[#252525] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.cartItemId, 1)}
                          aria-label={`Increase ${item.name} quantity`}
                          className="w-8 h-8 flex items-center justify-center text-[#252525] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.cartItemId)}
                        aria-label={`Remove ${item.name}`}
                        className="p-2 text-[#77716A] hover:text-red-700 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {/* Promo Code */}
              <div className="pt-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Promo code (try NOMZY10)"
                    className="flex-1 h-10 px-4 text-sm bg-white border border-[#EAE4DA] rounded-full text-[#252525] placeholder:text-[#77716A] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="px-5 h-10 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {promoNote && <p className="text-xs text-[#77716A] mt-1.5 px-2">{promoNote}</p>}
              </div>
            </div>

            <div className="p-6 bg-white border-t border-[#EAE4DA] space-y-4">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-[#77716A]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums text-[#252525]">
                    {formatUsd(cartSubtotalCents)}
                  </span>
                </div>
                {discountCents > 0 && (
                  <div className="flex justify-between text-[#9E7B42]">
                    <span>Discount ({appliedPromo})</span>
                    <span className="font-mono tabular-nums">-{formatUsd(discountCents)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#77716A]">
                  <span>Delivery Fee (when delivered)</span>
                  <span className="font-mono tabular-nums text-[#252525]">
                    {formatUsd(baseDeliveryFeeCents)}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#EAE4DA] flex justify-between font-semibold text-base text-[#252525]">
                  <span>Estimated Total</span>
                  <span className="font-mono tabular-nums">
                    {formatUsd(cartSubtotalCents - discountCents + baseDeliveryFeeCents)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setStep('checkout');
                }}
                className="w-full py-3.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Proceed to Checkout
              </button>
            </div>
          </>
        ) : step === 'checkout' ? (
          /* Step 2: Simple Name, Phone & Location Form -> Payment Button */
          <form onSubmit={handleProceedToPayment} className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* Fulfillment Switch */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-white border border-[#EAE4DA] rounded-full">
                <button
                  type="button"
                  onClick={() => setFulfillmentType('delivery')}
                  className={`py-2 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                    fulfillmentType === 'delivery'
                      ? 'bg-[#252525] text-white'
                      : 'text-[#77716A] hover:text-[#252525]'
                  }`}
                >
                  Delivery
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillmentType('pickup')}
                  className={`py-2 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                    fulfillmentType === 'pickup'
                      ? 'bg-[#252525] text-white'
                      : 'text-[#77716A] hover:text-[#252525]'
                  }`}
                >
                  Store Pickup
                </button>
              </div>

              {/* Essential 3 Fields: Name, Phone Number, Location */}
              <div className="bg-white border border-[#EAE4DA] rounded-2xl p-5 space-y-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#252525] mb-1.5">
                    <User className="w-3.5 h-3.5 text-[#B8945B]" />
                    <span>Name</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full h-11 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#252525] mb-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#B8945B]" />
                    <span>Phone Number</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="088 313 4292"
                    className="w-full h-11 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
                  />
                </div>

                {fulfillmentType === 'delivery' ? (
                  <div className="space-y-2.5">
                    {savedAddresses.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {savedAddresses.map((addr) => (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => setDeliveryAddress(addr.streetAddress)}
                            className="px-3 py-1 text-[11px] bg-[#F8F5EF] border border-[#EAE4DA] hover:border-[#B8945B] rounded-full text-[#252525] cursor-pointer"
                          >
                            {addr.label}: {addr.streetAddress.slice(0, 20)}...
                          </button>
                        ))}
                      </div>
                    )}
                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-[#252525] mb-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#B8945B]" />
                        <span>Location</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="Street, House No., District (e.g. BKK1, Phnom Penh)"
                        className="w-full h-11 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-[#F8F5EF] border border-[#EAE4DA]">
                    <p className="text-xs font-semibold text-[#252525]">Pickup Location</p>
                    <p className="text-xs text-[#77716A] mt-0.5">
                      {storeSettings?.address || 'BKK1 Flagship, Phnom Penh'}
                    </p>
                  </div>
                )}
              </div>

              {fulfillmentType === 'delivery' && cartSubtotalCents < minOrderCents && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                  Minimum delivery order is {formatUsd(minOrderCents)}. Add{' '}
                  {formatUsd(minOrderCents - cartSubtotalCents)} more or switch to Store Pickup.
                </p>
              )}

              {/* Compact Order Summary */}
              <div className="bg-white border border-[#EAE4DA] rounded-2xl p-4 space-y-2 text-xs">
                <p className="font-semibold text-[#252525] text-sm">Order Summary</p>
                {cart.map((c) => (
                  <div key={c.cartItemId} className="flex justify-between text-[#77716A]">
                    <span>
                      {c.quantity}x {c.name}
                    </span>
                    <span className="font-mono tabular-nums text-[#252525]">
                      {formatUsd(c.unitPriceCents * c.quantity)}
                    </span>
                  </div>
                ))}
                <div className="pt-2 border-t border-[#EAE4DA] space-y-1">
                  <div className="flex justify-between text-[#77716A]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">{formatUsd(cartSubtotalCents)}</span>
                  </div>
                  {discountCents > 0 && (
                    <div className="flex justify-between text-[#9E7B42]">
                      <span>Discount</span>
                      <span className="font-mono tabular-nums">-{formatUsd(discountCents)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#77716A]">
                    <span>Delivery Fee</span>
                    <span className="font-mono tabular-nums">
                      {deliveryFeeCents === 0 ? 'Free' : formatUsd(deliveryFeeCents)}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-sm text-[#252525] pt-1">
                    <span>Total</span>
                    <span className="font-mono tabular-nums">{formatUsd(totalCents)}</span>
                  </div>
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}
            </div>

            <div className="p-6 bg-white border-t border-[#EAE4DA]">
              <button
                type="submit"
                className="w-full py-3.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                <span>Payment · {formatUsd(totalCents)}</span>
              </button>
            </div>
          </form>
        ) : (
          /* Step 3: Clean KHQR Screen -> Finish Button */
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              <div className="bg-white border border-[#EAE4DA] rounded-3xl overflow-hidden shadow-sm">
                {/* KHQR Top Strip */}
                <div className="bg-[#E1232E] px-5 py-3 flex items-center justify-between text-white">
                  <span className="font-bold tracking-wider text-sm">KHQR</span>
                  <span className="text-[11px] font-medium opacity-95">Bakong / Any Bank App</span>
                </div>

                <div className="p-5 flex flex-col items-center text-center space-y-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#77716A]">
                      YOEM SOKCHANPANHA
                    </p>
                    <p className="font-mono text-3xl font-bold text-[#252525] tabular-nums mt-1">
                      {formatUsd(totalCents)}
                    </p>
                    <p className="font-mono text-xs text-[#77716A] tabular-nums">
                      ≈ {Math.round((totalCents / 100) * 4100).toLocaleString()} KHR
                    </p>
                  </div>

                  {/* Clean Uploaded QR Image */}
                  <div className="w-60 sm:w-64 p-3 rounded-2xl bg-white border border-[#EAE4DA] shadow-xs">
                    <img
                      src={KHQR_IMAGE_SRC}
                      alt="NOMZY KHQR Payment Code"
                      className="w-full h-auto block rounded-lg"
                    />
                  </div>

                  <div className="w-full bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl px-4 py-2.5 flex items-center justify-between text-xs">
                    <span className="text-[#77716A]">Account No.</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText('0883134292').catch(() => {});
                        setCopiedKhqr(true);
                        setTimeout(() => setCopiedKhqr(false), 2000);
                      }}
                      className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#252525] hover:text-[#B8945B] cursor-pointer"
                    >
                      <span>088 313 4292</span>
                      {copiedKhqr ? (
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#77716A]" />
                      )}
                    </button>
                  </div>

                  <a
                    href={KHQR_IMAGE_SRC}
                    download="NOMZY-KHQR.jpg"
                    className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-full bg-[#F8F5EF] border border-[#EAE4DA] hover:border-[#B8945B] text-xs font-semibold text-[#252525] transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-[#B8945B]" />
                    <span>Save QR to Phone</span>
                  </a>
                </div>
              </div>

              {/* Customer Summary Chip */}
              <div className="bg-white border border-[#EAE4DA] rounded-2xl p-4 text-xs space-y-1 text-[#77716A]">
                <p className="font-semibold text-[#252525]">
                  {customerName} · <span className="font-mono">{customerPhone}</span>
                </p>
                <p>
                  {fulfillmentType === 'delivery'
                    ? `Deliver to: ${deliveryAddress}`
                    : `Store Pickup: ${storeSettings?.address || 'BKK1 Flagship, Phnom Penh'}`}
                </p>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}
            </div>

            <div className="p-6 bg-white border-t border-[#EAE4DA] space-y-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitOrder('KHQR')}
                className="w-full py-3.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Completing Order...' : 'Finish'}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  submitOrder(fulfillmentType === 'pickup' ? 'Pay at Store' : 'Cash on Delivery')
                }
                className="w-full py-2 text-xs font-medium text-[#77716A] hover:text-[#252525] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {fulfillmentType === 'pickup'
                  ? 'Or pay at store counter'
                  : 'Or pay with Cash on Delivery'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
