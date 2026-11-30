import {
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Coffee,
  FileText,
  HelpCircle,
  History,
  Home,
  Info,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

export function Navbar() {
  const { user, cartCount, setIsCartOpen, openAuthModal, logout } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    setAccountMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (mobileOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [mobileOpen]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountMenuOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const initials = user?.fullName
    ? user.fullName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'N';

  const isMenuActive = (path: string) => location.pathname === path;

  return (
    <>
      {/* Liquid Glass Top Header */}
      <header className="sticky top-0 z-40 bg-[#F8F5EF]/70 backdrop-blur-2xl backdrop-saturate-150 border-b border-white/60 shadow-[0_4px_24px_rgba(37,37,37,0.05),inset_0_-1px_0_rgba(234,228,218,0.65)]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 md:h-20 flex items-center justify-between gap-3 sm:gap-6">
          {/* Brand Wordmark */}
          <Link
            to="/"
            className="font-display text-xl sm:text-2xl font-bold tracking-[0.06em] text-[#252525] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8945B] rounded"
          >
            NOMZY
          </Link>

          {/* Desktop Navigation Links */}
          <nav
            className="hidden lg:flex items-center gap-8 text-sm font-medium text-[#77716A]"
            aria-label="Main navigation"
          >
            <Link
              to="/"
              className={`hover:text-[#252525] transition-colors whitespace-nowrap shrink-0 py-1 ${
                isMenuActive('/') ? 'text-[#252525] font-semibold' : ''
              }`}
            >
              Home
            </Link>
            <Link
              to="/menu"
              className={`hover:text-[#252525] transition-colors whitespace-nowrap shrink-0 py-1 ${
                isMenuActive('/menu') ? 'text-[#252525] font-semibold' : ''
              }`}
            >
              Menu
            </Link>
            <Link
              to="/history"
              className={`hover:text-[#252525] transition-colors whitespace-nowrap shrink-0 py-1 ${
                isMenuActive('/history') ||
                isMenuActive('/track-order') ||
                location.pathname.startsWith('/order-confirmation')
                  ? 'text-[#252525] font-semibold'
                  : ''
              }`}
            >
              History
            </Link>
            <Link
              to="/about"
              className={`hover:text-[#252525] transition-colors whitespace-nowrap shrink-0 py-1 ${
                isMenuActive('/about') ? 'text-[#252525] font-semibold' : ''
              }`}
            >
              About Us
            </Link>
            <Link
              to="/contact"
              className={`hover:text-[#252525] transition-colors whitespace-nowrap shrink-0 py-1 ${
                isMenuActive('/contact') ? 'text-[#252525] font-semibold' : ''
              }`}
            >
              Contact
            </Link>
          </nav>

          {/* Actions Zone (No Search, Icon-Only Login) */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Shopping Cart Button */}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                setIsCartOpen(true);
              }}
              aria-label="Open shopping cart"
              className="relative inline-flex items-center justify-center gap-2 h-10 w-10 sm:w-auto sm:px-3.5 rounded-full bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_2px_10px_rgba(37,37,37,0.06),inset_0_1px_0_rgba(255,255,255,0.9)] hover:border-[#B8945B] text-[#252525] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 text-[#B8945B]" />
              <span className="hidden sm:inline">Cart</span>
              <span className="sm:static absolute -top-1 -right-1 font-mono text-[10px] sm:text-xs font-semibold tabular-nums bg-[#252525] text-white px-1.5 py-0.5 rounded-full min-w-[18px] sm:min-w-[20px] text-center leading-tight">
                {cartCount}
              </span>
            </button>

            {/* Auth / Account Icon Button (All Screen Sizes) */}
            {!user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  openAuthModal('login');
                }}
                aria-label="Login or register"
                title="Login / Register"
                className="w-10 h-10 rounded-full bg-[#252525]/90 backdrop-blur-md hover:bg-[#B8945B] border border-white/40 shadow-[0_2px_10px_rgba(37,37,37,0.12)] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <User className="w-4 h-4" />
              </button>
            ) : (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  aria-label="Account menu"
                  title={user.fullName}
                  className="inline-flex items-center justify-center gap-1.5 h-10 w-10 sm:w-auto sm:pl-1.5 sm:pr-2.5 rounded-full bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_2px_10px_rgba(37,37,37,0.06),inset_0_1px_0_rgba(255,255,255,0.9)] hover:border-[#B8945B] text-sm font-medium text-[#252525] transition-colors shrink-0 cursor-pointer"
                >
                  <span className="w-7 h-7 rounded-full bg-[#B8945B] text-white text-xs font-semibold flex items-center justify-center">
                    {initials}
                  </span>
                  <ChevronDown className="hidden sm:block w-3.5 h-3.5 text-[#77716A]" />
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white/90 backdrop-blur-2xl border border-white/80 rounded-2xl shadow-xl py-2 z-50">
                    <div className="px-4 py-2 border-b border-[#EAE4DA]">
                      <p className="text-xs font-semibold text-[#252525] truncate">
                        {user.fullName}
                      </p>
                      <p className="text-[11px] text-[#77716A] truncate">{user.email}</p>
                    </div>
                    <Link
                      to="/account"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[#252525] hover:bg-white/80"
                    >
                      <User className="w-4 h-4 text-[#B8945B]" />
                      <span>My Account</span>
                    </Link>
                    <Link
                      to="/account?tab=orders"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[#252525] hover:bg-white/80"
                    >
                      <ClipboardList className="w-4 h-4 text-[#B8945B]" />
                      <span>My Orders</span>
                    </Link>
                    {user.role === 'admin' && (
                      <Link
                        to="/admin"
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[#252525] hover:bg-white/80"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#B8945B]" />
                        <span>Admin Dashboard</span>
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={logout}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-700 hover:bg-red-50 border-t border-[#EAE4DA] mt-1 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Logout</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Mobile Menu Bar Trigger */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className={`lg:hidden w-10 h-10 rounded-full border backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer ${
                mobileOpen
                  ? 'bg-[#252525] border-[#252525] text-white'
                  : 'bg-white/65 border-white/80 shadow-[0_2px_10px_rgba(37,37,37,0.06),inset_0_1px_0_rgba(255,255,255,0.9)] text-[#252525] hover:border-[#B8945B]'
              }`}
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Facebook-Style Liquid Glass Full Screen Menu Below Header */}
        {mobileOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile menu"
            className="lg:hidden absolute top-full inset-x-0 h-[calc(100dvh-100%)] z-40 bg-[#F8F5EF]/80 backdrop-blur-2xl backdrop-saturate-150 overflow-y-auto border-t border-white/60"
          >
            <div className="max-w-lg mx-auto px-4 py-5 space-y-5 pb-28">
              {/* Profile / Sign-In Card */}
              {user ? (
                <Link
                  to="/account"
                  className="flex items-center justify-between gap-3 bg-white/75 backdrop-blur-xl border border-white/85 rounded-2xl p-4 shadow-[0_6px_24px_rgba(37,37,37,0.06),inset_0_1px_0_rgba(255,255,255,0.9)]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-[#B8945B] text-white font-semibold text-sm flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-base font-bold text-[#252525] truncate">
                        {user.fullName}
                      </p>
                      <p className="text-xs text-[#77716A] truncate">
                        View profile, addresses &amp; orders
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#77716A] shrink-0" />
                </Link>
              ) : (
                <div className="bg-white/75 backdrop-blur-xl border border-white/85 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-[0_6px_24px_rgba(37,37,37,0.06),inset_0_1px_0_rgba(255,255,255,0.9)]">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-white/80 border border-[#EAE4DA] text-[#B8945B] flex items-center justify-center shrink-0">
                      <User className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-display text-base font-bold text-[#252525]">
                        Welcome to NOMZY
                      </p>
                      <p className="text-xs text-[#77716A]">
                        Sign in for faster checkout &amp; history
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      openAuthModal('login');
                    }}
                    aria-label="Sign in"
                    className="w-10 h-10 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Facebook-Style 2-Column Liquid Glass Icon Shortcut Grid */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#77716A] px-1 mb-2.5">
                  Shortcuts
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    to="/"
                    className="bg-white/70 backdrop-blur-xl border border-white/85 hover:border-[#B8945B] rounded-2xl p-4 flex flex-col gap-2.5 shadow-[0_4px_16px_rgba(37,37,37,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] transition-colors"
                  >
                    <Home className="w-5 h-5 text-[#B8945B]" />
                    <div>
                      <p className="text-sm font-semibold text-[#252525]">Home</p>
                      <p className="text-[11px] text-[#77716A]">Featured &amp; hours</p>
                    </div>
                  </Link>

                  <Link
                    to="/menu"
                    className="bg-white/70 backdrop-blur-xl border border-white/85 hover:border-[#B8945B] rounded-2xl p-4 flex flex-col gap-2.5 shadow-[0_4px_16px_rgba(37,37,37,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] transition-colors"
                  >
                    <UtensilsCrossed className="w-5 h-5 text-[#B8945B]" />
                    <div>
                      <p className="text-sm font-semibold text-[#252525]">Full Menu</p>
                      <p className="text-[11px] text-[#77716A]">Burgers, pizza &amp; bakery</p>
                    </div>
                  </Link>

                  <Link
                    to="/menu?popular=1"
                    className="bg-white/70 backdrop-blur-xl border border-white/85 hover:border-[#B8945B] rounded-2xl p-4 flex flex-col gap-2.5 shadow-[0_4px_16px_rgba(37,37,37,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] transition-colors"
                  >
                    <Sparkles className="w-5 h-5 text-[#B8945B]" />
                    <div>
                      <p className="text-sm font-semibold text-[#252525]">Best Sellers</p>
                      <p className="text-[11px] text-[#77716A]">Customer favorites</p>
                    </div>
                  </Link>

                  <Link
                    to="/menu?category=Drinks"
                    className="bg-white/70 backdrop-blur-xl border border-white/85 hover:border-[#B8945B] rounded-2xl p-4 flex flex-col gap-2.5 shadow-[0_4px_16px_rgba(37,37,37,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] transition-colors"
                  >
                    <Coffee className="w-5 h-5 text-[#B8945B]" />
                    <div>
                      <p className="text-sm font-semibold text-[#252525]">Signature Drinks</p>
                      <p className="text-[11px] text-[#77716A]">9 specialty iced coffees</p>
                    </div>
                  </Link>

                  <Link
                    to="/history"
                    className="bg-white/70 backdrop-blur-xl border border-white/85 hover:border-[#B8945B] rounded-2xl p-4 flex flex-col gap-2.5 shadow-[0_4px_16px_rgba(37,37,37,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] transition-colors"
                  >
                    <History className="w-5 h-5 text-[#B8945B]" />
                    <div>
                      <p className="text-sm font-semibold text-[#252525]">Buy History</p>
                      <p className="text-[11px] text-[#77716A]">Past orders &amp; receipts</p>
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      setIsCartOpen(true);
                    }}
                    className="bg-white/70 backdrop-blur-xl border border-white/85 hover:border-[#B8945B] rounded-2xl p-4 flex flex-col gap-2.5 text-left shadow-[0_4px_16px_rgba(37,37,37,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] transition-colors cursor-pointer"
                  >
                    <ShoppingBag className="w-5 h-5 text-[#B8945B]" />
                    <div>
                      <p className="text-sm font-semibold text-[#252525]">
                        Cart ({cartCount})
                      </p>
                      <p className="text-[11px] text-[#77716A]">Review &amp; checkout</p>
                    </div>
                  </button>

                  <Link
                    to="/about"
                    className="bg-white/70 backdrop-blur-xl border border-white/85 hover:border-[#B8945B] rounded-2xl p-4 flex flex-col gap-2.5 shadow-[0_4px_16px_rgba(37,37,37,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] transition-colors"
                  >
                    <Info className="w-5 h-5 text-[#B8945B]" />
                    <div>
                      <p className="text-sm font-semibold text-[#252525]">About NOMZY</p>
                      <p className="text-[11px] text-[#77716A]">Our craft &amp; story</p>
                    </div>
                  </Link>

                  <Link
                    to="/contact"
                    className="bg-white/70 backdrop-blur-xl border border-white/85 hover:border-[#B8945B] rounded-2xl p-4 flex flex-col gap-2.5 shadow-[0_4px_16px_rgba(37,37,37,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] transition-colors"
                  >
                    <MapPin className="w-5 h-5 text-[#B8945B]" />
                    <div>
                      <p className="text-sm font-semibold text-[#252525]">Location &amp; Contact</p>
                      <p className="text-[11px] text-[#77716A]">Map &amp; opening hours</p>
                    </div>
                  </Link>
                </div>
              </div>

              {/* Secondary Account / Support Rows */}
              <div className="bg-white/75 backdrop-blur-xl border border-white/85 rounded-2xl divide-y divide-[#EAE4DA]/80 overflow-hidden shadow-[0_4px_16px_rgba(37,37,37,0.05)]">
                {user && (
                  <Link
                    to="/account?tab=orders"
                    className="flex items-center justify-between px-4 py-3.5 text-sm font-medium text-[#252525] hover:bg-white/80"
                  >
                    <span className="flex items-center gap-3">
                      <ClipboardList className="w-4 h-4 text-[#B8945B]" />
                      <span>My Order History</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#77716A]" />
                  </Link>
                )}

                {user?.role === 'admin' && (
                  <Link
                    to="/admin"
                    className="flex items-center justify-between px-4 py-3.5 text-sm font-semibold text-[#B8945B] hover:bg-white/80"
                  >
                    <span className="flex items-center gap-3">
                      <ShieldCheck className="w-4 h-4" />
                      <span>Admin Dashboard</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#77716A]" />
                  </Link>
                )}

                <Link
                  to="/faq"
                  className="flex items-center justify-between px-4 py-3.5 text-sm font-medium text-[#252525] hover:bg-white/80"
                >
                  <span className="flex items-center gap-3">
                    <HelpCircle className="w-4 h-4 text-[#77716A]" />
                    <span>Help &amp; FAQ</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#77716A]" />
                </Link>

                <Link
                  to="/terms"
                  className="flex items-center justify-between px-4 py-3.5 text-sm font-medium text-[#252525] hover:bg-white/80"
                >
                  <span className="flex items-center gap-3">
                    <FileText className="w-4 h-4 text-[#77716A]" />
                    <span>Privacy &amp; Terms</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#77716A]" />
                </Link>
              </div>

              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    logout();
                  }}
                  className="w-full py-3 rounded-2xl bg-white/80 backdrop-blur-xl border border-white/85 hover:border-red-300 text-red-700 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Log Out</span>
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobile Floating Liquid Glass Bottom Taskbar */}
      <nav
        aria-label="Mobile taskbar"
        className="lg:hidden fixed bottom-3 inset-x-3 z-40 rounded-[28px] bg-white/55 backdrop-blur-2xl backdrop-saturate-180 border border-white/80 shadow-[0_12px_36px_rgba(37,37,37,0.14),inset_0_1px_1px_rgba(255,255,255,0.95)] p-1.5 grid grid-cols-5 items-center"
      >
        <Link
          to="/"
          aria-label="Home"
          className={`flex flex-col items-center justify-center py-2 rounded-[22px] transition-all ${
            isMenuActive('/')
              ? 'bg-white/85 text-[#B8945B] shadow-[0_2px_10px_rgba(37,37,37,0.08),inset_0_1px_0_rgba(255,255,255,1)]'
              : 'text-[#5C5751] hover:text-[#252525]'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5 leading-none">Home</span>
        </Link>

        <Link
          to="/menu"
          aria-label="Menu"
          className={`flex flex-col items-center justify-center py-2 rounded-[22px] transition-all ${
            isMenuActive('/menu')
              ? 'bg-white/85 text-[#B8945B] shadow-[0_2px_10px_rgba(37,37,37,0.08),inset_0_1px_0_rgba(255,255,255,1)]'
              : 'text-[#5C5751] hover:text-[#252525]'
          }`}
        >
          <UtensilsCrossed className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5 leading-none">Menu</span>
        </Link>

        <Link
          to="/history"
          aria-label="Buy History"
          className={`flex flex-col items-center justify-center py-2 rounded-[22px] transition-all ${
            isMenuActive('/history') ||
            isMenuActive('/track-order') ||
            location.pathname.startsWith('/order-confirmation')
              ? 'bg-white/85 text-[#B8945B] shadow-[0_2px_10px_rgba(37,37,37,0.08),inset_0_1px_0_rgba(255,255,255,1)]'
              : 'text-[#5C5751] hover:text-[#252525]'
          }`}
        >
          <History className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5 leading-none">History</span>
        </Link>

        <Link
          to="/about"
          aria-label="About Us"
          className={`flex flex-col items-center justify-center py-2 rounded-[22px] transition-all ${
            isMenuActive('/about')
              ? 'bg-white/85 text-[#B8945B] shadow-[0_2px_10px_rgba(37,37,37,0.08),inset_0_1px_0_rgba(255,255,255,1)]'
              : 'text-[#5C5751] hover:text-[#252525]'
          }`}
        >
          <Info className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5 leading-none">About</span>
        </Link>

        <Link
          to="/contact"
          aria-label="Contact & Location"
          className={`flex flex-col items-center justify-center py-2 rounded-[22px] transition-all ${
            isMenuActive('/contact')
              ? 'bg-white/85 text-[#B8945B] shadow-[0_2px_10px_rgba(37,37,37,0.08),inset_0_1px_0_rgba(255,255,255,1)]'
              : 'text-[#5C5751] hover:text-[#252525]'
          }`}
        >
          <MapPin className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5 leading-none">Store</span>
        </Link>
      </nav>
    </>
  );
}
