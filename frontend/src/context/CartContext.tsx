import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';

export interface CartItem {
  id: number;
  name: string;
  price: number;
  image_url: string;
  category_name?: string;
  quantity: number;
  color?: string;
  variant_id?: number;
  stock_quantity?: number;
}

interface CartContextType {
  cartItems: CartItem[];
  addToCart: (item: CartItem) => boolean;
  removeFromCart: (id: number, variantId?: number) => void;
  updateQuantity: (id: number, quantity: number, variantId?: number) => boolean;
  clearCart: () => void;
  subtotal: number;
  shipping: number;
  total: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

function normalizeCartItems(items: CartItem[]) {
  return items.reduce<CartItem[]>((result, item) => {
    const existing = result.find(current => current.id === item.id && current.variant_id === item.variant_id);
    if (!existing) {
      result.push(item);
      return result;
    }
    const stock = item.stock_quantity ?? existing.stock_quantity;
    const quantity = existing.quantity + item.quantity;
    existing.quantity = stock === undefined ? quantity : Math.min(quantity, stock);
    existing.stock_quantity = stock;
    return result;
  }, []);
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [cartState, setCartState] = useState<{ userId: number | null; items: CartItem[] }>({
    userId: null,
    items: []
  });
  const cartItems = user && cartState.userId === user.id ? cartState.items : [];
  const cartItemsRef = useRef(cartItems);

  useEffect(() => {
    if (loading) return;

    if (!user) {
      cartItemsRef.current = [];
      setCartState({ userId: null, items: [] });
      return;
    }

    const storageKey = `cartItems:${user.id}`;
    const saved = localStorage.getItem(storageKey);
    const legacyCart = saved === null ? localStorage.getItem('cartItems') : null;
    let items: CartItem[] = [];

    try {
      items = normalizeCartItems(JSON.parse(saved ?? legacyCart ?? '[]'));
    } catch {
      items = [];
    }

    if (legacyCart !== null) {
      localStorage.setItem(storageKey, JSON.stringify(items));
      localStorage.removeItem('cartItems');
    }

    cartItemsRef.current = items;
    setCartState({ userId: user.id, items });
  }, [loading, user?.id]);

  useEffect(() => {
    cartItemsRef.current = cartItems;
    if (cartState.userId !== null) {
      localStorage.setItem(`cartItems:${cartState.userId}`, JSON.stringify(cartState.items));
    }
  }, [cartItems, cartState]);

  const addToCart = (item: CartItem): boolean => {
    if (!user) {
      return false;
    }
    if (user.role === 'admin' || user.role === 'manager') return false;
    const currentItems = cartItemsRef.current;
    const reservedQuantity = currentItems.filter(i => i.id === item.id && i.variant_id === item.variant_id).reduce((sum, i) => sum + i.quantity, 0);
    if (item.stock_quantity !== undefined && reservedQuantity + item.quantity > item.stock_quantity) {
      return false;
    }

    const existing = currentItems.find(i => i.id === item.id && i.variant_id === item.variant_id);
    const nextItems = existing
      ? currentItems.map(i => i.id === item.id && i.variant_id === item.variant_id ? { ...i, quantity: i.quantity + item.quantity, stock_quantity: item.stock_quantity } : i)
      : [...currentItems, item];
    cartItemsRef.current = nextItems;
    setCartState({ userId: user!.id, items: nextItems });
    return true;
  };

  const removeFromCart = (id: number, variantId?: number) => {
    const nextItems = cartItemsRef.current.filter(i => i.id !== id || i.variant_id !== variantId);
    cartItemsRef.current = nextItems;
    if (user) setCartState({ userId: user.id, items: nextItems });
  };

  const updateQuantity = (id: number, quantity: number, variantId?: number): boolean => {
    const target = cartItemsRef.current.find(i => i.id === id && i.variant_id === variantId);
    if (!target) return false;
    if (target.stock_quantity !== undefined && quantity > target.stock_quantity) return false;
    const nextItems = cartItemsRef.current.map(i => i.id === id && i.variant_id === variantId ? { ...i, quantity: Math.max(1, quantity) } : i);
    cartItemsRef.current = nextItems;
    if (user) setCartState({ userId: user.id, items: nextItems });
    return true;
  };

  const clearCart = () => {
    cartItemsRef.current = [];
    if (user) setCartState({ userId: user.id, items: [] });
  };

  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shipping = subtotal > 10 || subtotal === 0 ? 0 : 0.95;
  const total = subtotal + shipping;

  return (
    <CartContext.Provider value={{
      cartItems,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      subtotal,
      shipping,
      total
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
