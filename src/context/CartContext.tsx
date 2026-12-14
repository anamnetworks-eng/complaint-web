import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from './AuthContext';
import type { CartItem, Product } from '../types/models';

const LOCAL_CART_KEY = 'anam_networks_cart_v1';

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotalInr: number;
  gstTotalInr: number;
  isDrawerOpen: boolean;
  setIsDrawerOpen: (open: boolean) => void;
  addItem: (product: Product, quantity?: number) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { authReady, firebaseUser, isEmailVerified } = useAuth();
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_CART_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const uid = firebaseUser?.uid;

  useEffect(() => {
    if (!authReady || !uid || !isEmailVerified) return;
    let active = true;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'carts', uid));
        if (!active) return;
        if (snap.exists()) {
          const remoteItems = (snap.data().items || []) as CartItem[];
          if (remoteItems.length > 0) {
            setItems(remoteItems);
            localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(remoteItems));
          } else if (items.length > 0) {
            await setDoc(doc(db, 'carts', uid), {
              customerId: uid,
              items,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch {
        // Ignore initial cart sync error if offline
      }
    })();
    return () => {
      active = false;
    };
  }, [authReady, uid, isEmailVerified]);

  const persistCart = useCallback(
    async (nextItems: CartItem[]) => {
      setItems(nextItems);
      try {
        localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(nextItems));
      } catch {
        // ignore storage quota errors
      }
      if (uid && isEmailVerified) {
        const cartRef = doc(db, 'carts', uid);
        try {
          const existing = await getDoc(cartRef);
          if (existing.exists()) {
            await setDoc(
              cartRef,
              {
                customerId: uid,
                items: nextItems,
                createdAt: existing.data().createdAt || serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
              { merge: false }
            );
          } else {
            await setDoc(cartRef, {
              customerId: uid,
              items: nextItems,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `carts/${uid}`);
        }
      }
    },
    [uid, isEmailVerified]
  );

  const addItem = (product: Product, quantity = 1) => {
    if (!product.id) return;
    const existing = items.find((i) => i.productId === product.id);
    const nextQty = Math.min(product.stockQty || 99, (existing?.quantity || 0) + quantity);
    let nextItems: CartItem[];
    if (existing) {
      nextItems = items.map((i) =>
        i.productId === product.id ? { ...i, quantity: Math.max(1, nextQty) } : i
      );
    } else {
      nextItems = [
        ...items,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          brand: product.brand,
          priceInr: product.priceInr,
          gstPercent: product.gstPercent,
          quantity: Math.max(1, quantity),
          imageUrl: product.imageUrl,
          visualType: product.visualType,
        },
      ];
    }
    void persistCart(nextItems);
    setIsDrawerOpen(true);
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(productId);
      return;
    }
    const nextItems = items.map((i) =>
      i.productId === productId ? { ...i, quantity } : i
    );
    void persistCart(nextItems);
  };

  const removeItem = (productId: string) => {
    const nextItems = items.filter((i) => i.productId !== productId);
    void persistCart(nextItems);
  };

  const clearCart = async () => {
    await persistCart([]);
  };

  const itemCount = items.reduce((acc, item) => acc + item.quantity, 0);
  const subtotalInr = items.reduce((acc, item) => acc + item.priceInr * item.quantity, 0);
  const gstTotalInr = items.reduce(
    (acc, item) => acc + Math.round((item.priceInr * item.quantity * item.gstPercent) / 100),
    0
  );

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount,
        subtotalInr,
        gstTotalInr,
        isDrawerOpen,
        setIsDrawerOpen,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
