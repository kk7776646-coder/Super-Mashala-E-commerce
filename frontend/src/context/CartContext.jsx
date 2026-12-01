import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export const CartProvider = ({ children }) => {
  const { user, authLoading } = useAuth();
  const userId = user?.id || null;

  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const toastTimerRef = useRef(null);

  // Sync cart strictly to authenticated user; clear immediately when logged out
  useEffect(() => {
    if (authLoading && !userId) return;

    if (!userId) {
      setCart([]);
      setIsCartOpen(false);
      try {
        localStorage.removeItem('sm_cart');
      } catch {
        // ignore
      }
      return;
    }

    try {
      const saved = localStorage.getItem(`sm_cart_${userId}`);
      setCart(saved ? JSON.parse(saved) : []);
    } catch {
      setCart([]);
    }
  }, [userId, authLoading]);

  // Persist cart strictly per authenticated customer
  useEffect(() => {
    if (!userId) return;
    try {
      localStorage.setItem(`sm_cart_${userId}`, JSON.stringify(cart));
    } catch (err) {
      console.error('Cart save error:', err);
    }
  }, [cart, userId]);

  const showToast = (msg) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  /**
   * Packet-based Add to Cart (strictly requires authenticated customer)
   * Returns true if added, false if blocked.
   */
  const addToCart = (product, quantityOrVariant = 1, maybeQty = 1) => {
    if (!userId) {
      showToast('Please log in first to add products to your cart.');
      return false;
    }

    let qty = 1;
    let packetPrice = Number(product.packetPrice ?? product.price ?? 0);
    const pieces = product.piecesPerPacket ?? null;
    let weight = product.packetWeight ?? null;
    let variantId = product.id;

    if (typeof quantityOrVariant === 'object' && quantityOrVariant !== null) {
      variantId = quantityOrVariant.id || product.id;
      packetPrice = Number(quantityOrVariant.price || packetPrice);
      weight = quantityOrVariant.packetWeight || weight;
      qty = maybeQty;
    } else if (typeof quantityOrVariant === 'number') {
      qty = quantityOrVariant;
    }

    const availableStock = Number(product.stock ?? product.stock_quantity ?? 100);
    if (qty <= 0 || availableStock <= 0) return false;

    setCart((prev) => {
      const existingIndex = prev.findIndex((item) => item.productId === product.id);
      if (existingIndex > -1) {
        const updated = [...prev];
        const newQty = Math.min(availableStock, updated[existingIndex].quantity + qty);
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: newQty,
          itemTotal: newQty * packetPrice,
        };
        return updated;
      }
      const finalQty = Math.min(availableStock, qty);
      return [
        ...prev,
        {
          productId: product.id,
          variantId: variantId,
          name: product.name,
          image: product.image,
          categoryName: product.categoryName || 'Spices',
          packetPrice: packetPrice,
          price: packetPrice,
          piecesPerPacket: pieces,
          packetWeight: weight,
          packagingDisplay: pieces ? `${pieces} Pieces / Packet` : weight || 'Standard Packet',
          stock: availableStock,
          quantity: finalQty,
          itemTotal: finalQty * packetPrice,
        },
      ];
    });

    showToast(`Added ${qty} × ${product.name} (₹${packetPrice}/packet) to cart`);
    return true;
  };

  const updateQuantity = (identifier, delta) => {
    if (!userId) return;
    setCart((prev) => {
      return prev
        .map((item) => {
          if (item.productId === identifier || item.variantId === identifier) {
            const maxStock = item.stock || 999;
            const newQty = Math.min(maxStock, item.quantity + delta);
            if (newQty <= 0) return null;
            return {
              ...item,
              quantity: newQty,
              itemTotal: newQty * item.price,
            };
          }
          return item;
        })
        .filter(Boolean);
    });
  };

  const removeFromCart = (identifier) => {
    if (!userId) return;
    setCart((prev) => prev.filter((item) => item.productId !== identifier && item.variantId !== identifier));
    showToast('Item removed from cart');
  };

  const clearCart = () => {
    setCart([]);
    if (userId) {
      try {
        localStorage.removeItem(`sm_cart_${userId}`);
      } catch {
        // ignore
      }
    }
  };

  const totalItems = userId ? cart.reduce((sum, item) => sum + item.quantity, 0) : 0;
  const subtotal = userId ? cart.reduce((sum, item) => sum + item.itemTotal, 0) : 0;
  const deliveryFee = subtotal >= 1000 || subtotal === 0 ? 0 : 50;
  const grandTotal = subtotal + deliveryFee;

  return (
    <CartContext.Provider
      value={{
        cart: userId ? cart : [],
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        isCartOpen,
        setIsCartOpen,
        toastMessage,
        showToast,
        totalItems,
        subtotal,
        deliveryFee,
        grandTotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
};
