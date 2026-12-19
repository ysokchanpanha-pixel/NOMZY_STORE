import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onIdTokenChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import {
  CartItem,
  Category,
  OrderRecord,
  Product,
  StoreSettings,
  UserProfile,
} from '../types/nomzy';

const CART_STORAGE_KEY = 'nomzy_cart_items_v1';
const ORDER_HISTORY_STORAGE_KEY = 'nomzy_order_history_v1';

interface AuthProvidersInfo {
  google: boolean;
  facebook: boolean;
  stripeConfigured: boolean;
  adminSetupRequired: boolean;
  envPasscodeActive?: boolean;
}

interface StoreContextValue {
  categories: Category[];
  products: Product[];
  storeSettings: StoreSettings | null;
  providers: AuthProvidersInfo;
  loadingCatalog: boolean;
  catalogError: string | null;
  refreshCatalog: () => Promise<void>;

  user: UserProfile | null;
  authLoading: boolean;
  setSessionUser: (user: UserProfile | null, token?: string | null) => void;
  loginWithGoogle: () => Promise<UserProfile>;
  logout: () => Promise<void>;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;

  cart: CartItem[];
  cartCount: number;
  cartSubtotalCents: number;
  addToCart: (item: CartItem) => void;
  updateCartQuantity: (cartItemId: string, delta: number) => void;
  removeFromCart: (cartItemId: string) => void;
  clearCart: () => void;

  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isAuthOpen: boolean;
  authMode: 'login' | 'register';
  openAuthModal: (mode?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  selectedProduct: Product | null;
  setSelectedProduct: (product: Product | null) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;

  recentOrder: OrderRecord | null;
  setRecentOrder: (order: OrderRecord | null) => void;
  orderHistory: OrderRecord[];
  recordOrderInHistory: (order: OrderRecord) => void;
  reorderOrder: (order: OrderRecord) => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

function mergeOrdersByNumber(existing: OrderRecord[], incoming: OrderRecord[]): OrderRecord[] {
  const byNumber = new Map<string, OrderRecord>();
  for (const ord of existing) {
    if (ord?.orderNumber) byNumber.set(ord.orderNumber, ord);
  }
  for (const ord of incoming) {
    if (ord?.orderNumber) byNumber.set(ord.orderNumber, ord);
  }
  return Array.from(byNumber.values())
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 30);
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null);
  const [providers, setProviders] = useState<AuthProvidersInfo>({
    google: true,
    facebook: false,
    stripeConfigured: false,
    adminSetupRequired: false,
  });
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [orderHistory, setOrderHistory] = useState<OrderRecord[]>(() => {
    try {
      const raw = localStorage.getItem(ORDER_HISTORY_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as OrderRecord[]) : [];
    } catch {
      return [];
    }
  });

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [recentOrder, setRecentOrderState] = useState<OrderRecord | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDER_HISTORY_STORAGE_KEY, JSON.stringify(orderHistory));
    } catch {
      // Ignore storage quota errors
    }
  }, [orderHistory]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 2800);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const recordOrderInHistory = useCallback((order: OrderRecord) => {
    if (!order?.orderNumber) return;
    setOrderHistory((prev) => mergeOrdersByNumber(prev, [order]));
  }, []);

  const setRecentOrder = useCallback(
    (order: OrderRecord | null) => {
      setRecentOrderState(order);
      if (order) {
        recordOrderInHistory(order);
      }
    },
    [recordOrderInHistory]
  );

  const apiFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers || {});
      headers.set('X-Requested-With', 'XMLHttpRequest');
      if (!headers.has('Content-Type') && init.body && !(init.body instanceof FormData)) {
        headers.set('Content-Type', 'application/json');
      }
      if (authToken) {
        headers.set('Authorization', `Bearer ${authToken}`);
      } else if (auth.currentUser) {
        try {
          const idToken = await auth.currentUser.getIdToken();
          headers.set('Authorization', `Bearer ${idToken}`);
        } catch {
          // Ignore token refresh errors
        }
      }
      return fetch(url, { ...init, headers, credentials: 'include' });
    },
    [authToken]
  );

  const refreshCatalog = useCallback(async () => {
    try {
      setCatalogError(null);
      const [menuRes, provRes] = await Promise.all([
        fetch('/api/menu'),
        fetch('/api/auth/providers'),
      ]);
      if (!menuRes.ok) {
        throw new Error('Could not load NOMZY menu.');
      }
      const menuData = await menuRes.json();
      setCategories(menuData.categories || []);
      setProducts(menuData.products || []);
      setStoreSettings(menuData.storeSettings || null);

      if (provRes.ok) {
        const provData = await provRes.json();
        setProviders(provData);
      }
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to load store catalog.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  // Restore session from cookie or Firebase Auth
  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        const res = await fetch('/api/auth/me', { credentials: 'include' });
        if (res.ok && active) {
          const data = await res.json();
          setUser(data.user);
        }
      } catch {
        // Not signed in
      } finally {
        if (active) setAuthLoading(false);
      }
    };

    restoreSession();

    const unsub = onIdTokenChanged(auth, async (fbUser) => {
      if (fbUser && active) {
        try {
          const idToken = await fbUser.getIdToken();
          setAuthToken(idToken);
          const res = await fetch('/api/auth/google', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${idToken}`,
              'X-Requested-With': 'XMLHttpRequest',
            },
          });
          if (res.ok && active) {
            const data = await res.json();
            setUser(data.user);
          }
        } catch {
          // Ignore sync failure
        } finally {
          if (active) setAuthLoading(false);
        }
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Merge server orders into buy history whenever signed in
  useEffect(() => {
    if (!user) return;
    let active = true;
    apiFetch('/api/orders/my')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.orders)) {
          setOrderHistory((prev) => mergeOrdersByNumber(prev, data.orders));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id, apiFetch]);

  const setSessionUser = useCallback((nextUser: UserProfile | null, token?: string | null) => {
    setUser(nextUser);
    if (token !== undefined) {
      setAuthToken(token);
    }
  }, []);

  const loginWithGoogle = useCallback(async (): Promise<UserProfile> => {
    const cred = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await cred.user.getIdToken();
    setAuthToken(idToken);
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'X-Requested-With': 'XMLHttpRequest',
      },
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Google sign-in failed.');
    }
    const data = await res.json();
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
        credentials: 'include',
      });
      await signOut(auth).catch(() => {});
    } finally {
      setUser(null);
      setAuthToken(null);
      showToast('Signed out of NOMZY');
    }
  }, [showToast]);

  const addToCart = useCallback(
    (incoming: CartItem) => {
      setCart((prev) => {
        const existing = prev.find((c) => c.cartItemId === incoming.cartItemId);
        if (existing) {
          return prev.map((c) =>
            c.cartItemId === incoming.cartItemId
              ? { ...c, quantity: Math.min(50, c.quantity + incoming.quantity) }
              : c
          );
        }
        return [...prev, incoming];
      });
      showToast(`Added ${incoming.quantity}x ${incoming.name} to cart`);
    },
    [showToast]
  );

  const reorderOrder = useCallback(
    (order: OrderRecord) => {
      const newItems: CartItem[] = [];
      for (const ordItem of order.items) {
        const matchedProduct =
          products.find((p) => p.id === ordItem.productId) ||
          products.find((p) => p.name.toLowerCase() === ordItem.productName.toLowerCase());

        if (matchedProduct && !matchedProduct.available) continue;

        const productId = matchedProduct?.id ?? ordItem.productId;
        if (!productId) continue;

        const selectedOptionIds: string[] = [];
        if (matchedProduct && ordItem.optionsText) {
          const labels = ordItem.optionsText
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);
          for (const group of matchedProduct.customizationsJson || []) {
            for (const opt of group.options) {
              if (labels.includes(opt.label.toLowerCase())) {
                selectedOptionIds.push(opt.id);
              }
            }
          }
        }

        const key = `${productId}::${[...selectedOptionIds].sort().join('|')}`;
        newItems.push({
          cartItemId: key,
          productId,
          name: matchedProduct?.name ?? ordItem.productName,
          categoryName: matchedProduct?.categoryName ?? 'Menu',
          imageUrl: matchedProduct?.imageUrl ?? ordItem.productImage,
          basePriceCents: matchedProduct?.priceCents ?? ordItem.unitPriceCents,
          unitPriceCents: ordItem.unitPriceCents,
          quantity: ordItem.quantity,
          selectedOptionIds,
          optionsLabel: ordItem.optionsText || '',
        });
      }

      if (newItems.length === 0) {
        showToast('Items from this order are currently unavailable');
        return;
      }

      setCart((prev) => {
        const updated = [...prev];
        for (const incoming of newItems) {
          const idx = updated.findIndex((c) => c.cartItemId === incoming.cartItemId);
          if (idx >= 0) {
            updated[idx] = {
              ...updated[idx],
              quantity: Math.min(50, updated[idx].quantity + incoming.quantity),
            };
          } else {
            updated.push(incoming);
          }
        }
        return updated;
      });

      setIsCartOpen(true);
      showToast(`Added ${order.orderNumber} items to cart`);
    },
    [products, showToast]
  );

  const updateCartQuantity = useCallback((cartItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.cartItemId === cartItemId ? { ...c, quantity: c.quantity + delta } : c
        )
        .filter((c) => c.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback((cartItemId: string) => {
    setCart((prev) => prev.filter((c) => c.cartItemId !== cartItemId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const openAuthModal = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthMode(mode);
    setIsAuthOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthOpen(false);
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotalCents = cart.reduce(
    (sum, item) => sum + item.unitPriceCents * item.quantity,
    0
  );

  return (
    <StoreContext.Provider
      value={{
        categories,
        products,
        storeSettings,
        providers,
        loadingCatalog,
        catalogError,
        refreshCatalog,
        user,
        authLoading,
        setSessionUser,
        loginWithGoogle,
        logout,
        apiFetch,
        cart,
        cartCount,
        cartSubtotalCents,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        isCartOpen,
        setIsCartOpen,
        isAuthOpen,
        authMode,
        openAuthModal,
        closeAuthModal,
        selectedProduct,
        setSelectedProduct,
        toastMessage,
        showToast,
        recentOrder,
        setRecentOrder,
        orderHistory,
        recordOrderInHistory,
        reorderOrder,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
