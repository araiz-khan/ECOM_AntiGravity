"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signOut as fbSignOut, type User } from "firebase/auth";
import { getFirebaseAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";
import { trackMetaEvent } from "@/components/meta/MetaPixel";
import { DEFAULT_GENERAL_SETTINGS, DEFAULT_SHIPPING_SETTINGS } from "@/lib/constants";
import type { CartItem, GeneralSettings, ShippingSettings } from "@/types";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  title: string;
}

interface AppliedCoupon {
  code: string;
  type: "percentage" | "fixed";
  value: number;
  discountAmount: number;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  firebaseReady: boolean;
  getIdToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
}

interface CartContextValue {
  items: CartItem[];
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (item: CartItem) => void;
  removeItem: (productId: string, variantId: string) => void;
  updateQuantity: (productId: string, variantId: string, quantity: number) => void;
  clearCart: () => void;
  appliedCoupon: AppliedCoupon | null;
  setAppliedCoupon: (coupon: AppliedCoupon | null) => void;
  subtotal: number;
  itemCount: number;
}

interface ToastContextValue {
  showToast: (title: string, type?: "success" | "error" | "info") => void;
}

interface StoreSettingsContextValue {
  general: GeneralSettings;
  shipping: ShippingSettings;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  firebaseReady: false,
  getIdToken: async () => null,
  signOut: async () => {},
});

const CartContext = createContext<CartContextValue>({
  items: [],
  isDrawerOpen: false,
  openDrawer: () => {},
  closeDrawer: () => {},
  addItem: () => {},
  removeItem: () => {},
  updateQuantity: () => {},
  clearCart: () => {},
  appliedCoupon: null,
  setAppliedCoupon: () => {},
  subtotal: 0,
  itemCount: 0,
});

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
});

const StoreSettingsContext = createContext<StoreSettingsContextValue>({
  general: DEFAULT_GENERAL_SETTINGS,
  shipping: DEFAULT_SHIPPING_SETTINGS,
});

const CART_STORAGE_KEY = "khaas_cart_v1";

export function AppProviders({
  children,
  generalSettings,
  shippingSettings,
}: {
  children: React.ReactNode;
  generalSettings?: GeneralSettings;
  shippingSettings?: ShippingSettings;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const firebaseReady = isFirebaseClientConfigured();

  const [items, setItems] = useState<CartItem[]>([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [consentChoice, setConsentChoice] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed);
      }
      setConsentChoice(localStorage.getItem("khaas_tracking_consent") || "unset");
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  const showToast = useCallback(
    (title: string, type: "success" | "error" | "info" = "success") => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  const getIdToken = useCallback(async () => {
    if (!user) return null;
    return user.getIdToken();
  }, [user]);

  const signOut = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (auth) await fbSignOut(auth);
    showToast("Signed out successfully", "info");
  }, [showToast]);

  const addItem = useCallback(
    (newItem: CartItem) => {
      setItems((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === newItem.productId && i.variantId === newItem.variantId
        );
        if (idx > -1) {
          const updated = [...prev];
          const nextQty = Math.min(
            newItem.maxStock,
            updated[idx].quantity + newItem.quantity
          );
          updated[idx] = { ...updated[idx], quantity: nextQty, maxStock: newItem.maxStock };
          return updated;
        }
        return [...prev, newItem];
      });

      trackMetaEvent("AddToCart", {
        currency: "PKR",
        value: newItem.unitPrice * newItem.quantity,
        content_ids: [newItem.productId],
        content_type: "product",
        contents: [{ id: newItem.productId, quantity: newItem.quantity, item_price: newItem.unitPrice }],
      });

      showToast(`Added ${newItem.title} to bag`);
      setIsDrawerOpen(true);
    },
    [showToast]
  );

  const removeItem = useCallback((productId: string, variantId: string) => {
    setItems((prev) =>
      prev.filter((i) => !(i.productId === productId && i.variantId === variantId))
    );
  }, []);

  const updateQuantity = useCallback((productId: string, variantId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) =>
        prev.filter((i) => !(i.productId === productId && i.variantId === variantId))
      );
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.productId === productId && i.variantId === variantId
          ? { ...i, quantity: Math.min(i.maxStock, quantity) }
          : i
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setAppliedCoupon(null);
  }, []);

  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const itemCount = items.reduce((s, i) => s + i.quantity, 0);

  const handleConsent = (choice: "granted" | "denied") => {
    localStorage.setItem("khaas_tracking_consent", choice);
    setConsentChoice(choice);
  };

  return (
    <StoreSettingsContext.Provider
      value={{
        general: generalSettings || DEFAULT_GENERAL_SETTINGS,
        shipping: shippingSettings || DEFAULT_SHIPPING_SETTINGS,
      }}
    >
      <AuthContext.Provider
        value={{ user, loading: authLoading, firebaseReady, getIdToken, signOut }}
      >
        <ToastContext.Provider value={{ showToast }}>
          <CartContext.Provider
            value={{
              items,
              isDrawerOpen,
              openDrawer: () => setIsDrawerOpen(true),
              closeDrawer: () => setIsDrawerOpen(false),
              addItem,
              removeItem,
              updateQuantity,
              clearCart,
              appliedCoupon,
              setAppliedCoupon,
              subtotal,
              itemCount,
            }}
          >
            {children}

            {/* Toast Stack */}
            <div
              aria-live="polite"
              className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none"
            >
              {toasts.map((t) => (
                <div
                  key={t.id}
                  className="pointer-events-auto flex items-center gap-3 rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm font-medium text-zinc-900 shadow-lg"
                >
                  {t.type === "success" && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  )}
                  {t.type === "error" && (
                    <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                  )}
                  {t.type === "info" && <Info className="h-4 w-4 text-zinc-600 shrink-0" />}
                  <span className="flex-1">{t.title}</span>
                  <button
                    onClick={() => setToasts((p) => p.filter((x) => x.id !== t.id))}
                    className="text-zinc-400 hover:text-zinc-700"
                    aria-label="Close notification"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Privacy / Analytics Consent Banner */}
            {consentChoice === "unset" && (
              <div className="no-print fixed bottom-4 left-4 z-50 max-w-md rounded-xl border border-zinc-200 bg-white p-4 shadow-xl">
                <p className="text-xs leading-relaxed text-zinc-600">
                  We use essential storage for your shopping bag and optional analytics cookies
                  to improve your experience.
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    onClick={() => handleConsent("granted")}
                    className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
                  >
                    Accept All
                  </button>
                  <button
                    onClick={() => handleConsent("denied")}
                    className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                  >
                    Essential Only
                  </button>
                </div>
              </div>
            )}
          </CartContext.Provider>
        </ToastContext.Provider>
      </AuthContext.Provider>
    </StoreSettingsContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
export const useCart = () => useContext(CartContext);
export const useToast = () => useContext(ToastContext);
export const useStoreSettings = () => useContext(StoreSettingsContext);
