import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { INITIAL_PRODUCTS } from '../data/productsData';
import { API_BASE } from '../config/api';
import { supabase } from '../config/supabase';
import { useAuth } from './AuthContext';

const OrderContext = createContext(null);

export const OrderProvider = ({ children }) => {
  const { user, accessToken, adminUser, logoutAdmin } = useAuth();

  // Real orders list - STRICTLY NO FAKE SEED ORDERS
  const [orders, setOrders] = useState([]);

  const [products, setProducts] = useState(() => {
    try {
      const saved = localStorage.getItem('sm_products');
      return saved ? JSON.parse(saved) : INITIAL_PRODUCTS;
    } catch {
      return INITIAL_PRODUCTS;
    }
  });

  // Helper: retrieve active Supabase access token
  const getCustomerToken = useCallback(async () => {
    if (accessToken) return accessToken;
    try {
      const sessionRes = await supabase.auth.getSession();
      return sessionRes?.data?.session?.access_token || '';
    } catch {
      return '';
    }
  }, [accessToken]);

  // Fetch real products from backend
  const fetchProductsFromBackend = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/products`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setProducts(data);
          try {
            localStorage.setItem('sm_products', JSON.stringify(data));
          } catch {
            // Skip caching when storage quota is tight
          }
        }
      }
    } catch {
      // Backend offline or local fallback
    }
  }, []);

  const isOrderCompleted = (ord) => {
    const method = (ord?.paymentMethod || '').toLowerCase();
    const payStatus = (ord?.paymentStatus || 'PENDING').toUpperCase();
    if (method === 'upi' && !['PAID', 'COMPLETED'].includes(payStatus)) {
      return false;
    }
    return true;
  };

  // Fetch real orders scoped to authenticated customer or verified admin
  const fetchOrdersFromBackend = useCallback(async () => {
    const token = await getCustomerToken();
    const adminToken = adminUser?.sessionToken || '';

    if (!token && !adminToken) {
      setOrders([]);
      localStorage.removeItem('sm_orders');
      return;
    }

    try {
      const headers = {};
      if (adminToken) headers['X-Admin-Token'] = adminToken;
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${API_BASE}/api/orders`, { headers });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          const completedOnly = data.filter(isOrderCompleted);
          setOrders(completedOnly);
          localStorage.setItem('sm_orders', JSON.stringify(completedOnly));
        }
      } else if (res.status === 401 && adminToken && !token && logoutAdmin) {
        logoutAdmin();
      }
    } catch {
      // Backend offline or local fallback
    }
  }, [getCustomerToken, adminUser?.sessionToken, logoutAdmin]);

  useEffect(() => {
    fetchProductsFromBackend();
  }, [fetchProductsFromBackend]);

  useEffect(() => {
    fetchOrdersFromBackend();
  }, [fetchOrdersFromBackend, user?.id, accessToken, adminUser?.sessionToken]);

  useEffect(() => {
    try {
      localStorage.setItem('sm_products', JSON.stringify(products));
    } catch (e) {
      console.error(e);
    }
  }, [products]);

  // Place a new wholesale order with atomic stock validation & historical snapshot preservation
  const placeOrder = async ({ customer, cartItems, subtotal, deliveryFee, totalAmount, paymentMethod, notes }) => {
    const token = await getCustomerToken();
    if (!token) {
      throw new Error('Authentication required. Please log in before placing your order.');
    }

    const orderNumber = Math.floor(100 + Math.random() * 900);
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '').slice(2, 6);
    const orderId = `SM-${dateStr}-${orderNumber}`;

    const newOrder = {
      id: orderId,
      orderNumber: orderId,
      customerId: customer.id,
      customerName: customer.fullName,
      shopName: customer.shopName,
      contactNumber: customer.mobileNumber,
      deliveryAddress: `${customer.deliveryAddress}, ${customer.areaLocality || ''}, ${customer.city || 'Thane, Mumbai'}`.replace(/,\s*,/g, ','),
      items: cartItems.map(item => ({
        productId: item.productId,
        name: item.name,
        price: Number(item.packetPrice ?? item.price ?? 0),
        quantity: item.quantity,
        piecesPerPacket: item.piecesPerPacket ?? null,
        packetWeight: item.packetWeight ?? null,
        itemTotal: item.itemTotal,
        image: item.image,
      })),
      subtotal,
      deliveryFee,
      totalAmount,
      paymentMethod, // 'Cash on Delivery' or 'UPI'
      paymentStatus: 'PENDING',
      status: 'Order Placed',
      notes: notes || '',
      invoicePrintCount: 1,
      createdAt: new Date().toISOString(),
    };

    const res = await fetch(`${API_BASE}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(newOrder),
    });

    if (!res.ok) {
      let errMsg = 'Failed to place order. Please verify cart items and try again.';
      try {
        const errData = await res.json();
        errMsg = errData.detail || errMsg;
      } catch {
        // fallback message
      }
      if (res.status === 401) {
        errMsg = 'Your session has expired. Please log in again to place your order.';
      }
      throw new Error(errMsg);
    }

    const resData = await res.json();
    const persistedOrder = {
      ...newOrder,
      id: resData.orderId || newOrder.id,
      orderNumber: resData.orderId || newOrder.orderNumber,
      customerId: resData.customerId || newOrder.customerId,
      totalAmount: resData.totalAmount ?? newOrder.totalAmount,
    };

    // Only expose order & deduct local stock immediately for completed non-UPI (COD) orders.
    // UPI orders appear in Order History & Admin Dashboard only once payment is PAID.
    if ((paymentMethod || '').toLowerCase() !== 'upi') {
      fetchProductsFromBackend();

      setProducts(prevProducts => {
        return prevProducts.map(prod => {
          const orderedItem = cartItems.find(ci => ci.productId === prod.id);
          if (orderedItem) {
            const updatedStock = Math.max(0, (prod.stock ?? prod.stock_quantity ?? 100) - orderedItem.quantity);
            return {
              ...prod,
              stock: updatedStock,
              stock_quantity: updatedStock,
            };
          }
          return prod;
        });
      });

      setOrders(prev => [persistedOrder, ...prev]);
    }
    return persistedOrder;
  };

  // Record an invoice print event (supports duplicate copy stamping)
  const recordInvoicePrint = async (orderId) => {
    setOrders(prev => prev.map(ord => {
      if (ord.id === orderId) {
        const nextCount = (ord.invoicePrintCount || 1) + 1;
        return {
          ...ord,
          invoicePrintCount: nextCount,
          lastPrintedAt: new Date().toISOString(),
        };
      }
      return ord;
    }));

    try {
      await fetch(`${API_BASE}/api/invoices/record-print`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId })
      });
    } catch {
      // Local state updated
    }
  };

  // Admin updates order status
  const updateOrderStatus = async (orderId, newStatus) => {
    setOrders(prev => prev.map(ord => {
      if (ord.id === orderId) {
        return {
          ...ord,
          status: newStatus,
          updatedAt: new Date().toISOString(),
        };
      }
      return ord;
    }));

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (adminUser?.sessionToken) headers['X-Admin-Token'] = adminUser.sessionToken;
      await fetch(`${API_BASE}/api/orders/${orderId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: newStatus })
      });
    } catch {
      // Local state updated
    }
  };

  // Admin updates payment status
  const updatePaymentStatus = async (orderId, newPaymentStatus) => {
    setOrders(prev => prev.map(ord => {
      if (ord.id === orderId) {
        return {
          ...ord,
          paymentStatus: newPaymentStatus,
          updatedAt: new Date().toISOString(),
        };
      }
      return ord;
    }));

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (adminUser?.sessionToken) headers['X-Admin-Token'] = adminUser.sessionToken;
      await fetch(`${API_BASE}/api/orders/${orderId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ payment_status: newPaymentStatus })
      });
    } catch {
      // Local state updated
    }
  };

  // Real-time Payment Verification via 12-digit UTR
  const verifyPayment = async (orderId, transactionId) => {
    try {
      const token = await getCustomerToken();
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (adminUser?.sessionToken) headers['X-Admin-Token'] = adminUser.sessionToken;

      const res = await fetch(`${API_BASE}/api/payments/verify`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ orderId, transactionId })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setOrders(prev => prev.map(ord => {
          if (ord.id === orderId) {
            return {
              ...ord,
              paymentStatus: 'PAID',
              status: 'Confirmed',
              transactionId: data.transactionId,
              paymentVerifiedAt: new Date().toISOString()
            };
          }
          return ord;
        }));
        return { success: true, data };
      }
      return { 
        success: false, 
        error: data.detail || data.error || 'Payment verification failed.' 
      };
    } catch (err) {
      return { 
        success: false, 
        error: err.message || 'Network error verifying payment.' 
      };
    }
  };

  // Check real-time payment status
  const checkPaymentStatus = async (orderId) => {
    try {
      const token = await getCustomerToken();
      const headers = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (adminUser?.sessionToken) headers['X-Admin-Token'] = adminUser.sessionToken;

      const res = await fetch(`${API_BASE}/api/payments/status/${orderId}`, { headers });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.paymentStatus === 'PAID') {
          await fetchOrdersFromBackend();
          fetchProductsFromBackend();
        }
        return data;
      }
    } catch {
      // Network silent
    }
    return null;
  };

  // Admin adds a product
  const addProduct = async (newProdData) => {
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (adminUser?.sessionToken) headers['X-Admin-Token'] = adminUser.sessionToken;
      const res = await fetch(`${API_BASE}/api/products`, {
        method: 'POST',
        headers,
        body: JSON.stringify(newProdData)
      });
      if (res.ok) {
        await fetchProductsFromBackend();
        return { success: true };
      }
      let errMsg = 'Failed to create product on server.';
      try {
        const errData = await res.json();
        errMsg = errData.detail || errMsg;
      } catch {
        // fallback message
      }
      if (res.status === 401 && logoutAdmin) {
        logoutAdmin();
        errMsg = 'Admin session expired. Please sign in again.';
      }
      return { success: false, error: errMsg };
    } catch (err) {
      return { success: false, error: err.message || 'Network error while creating product.' };
    }
  };

  // Admin updates product
  const updateProduct = async (updatedData) => {
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (adminUser?.sessionToken) headers['X-Admin-Token'] = adminUser.sessionToken;
      const res = await fetch(`${API_BASE}/api/products`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(updatedData)
      });
      if (res.ok) {
        await fetchProductsFromBackend();
        return { success: true };
      }
      let errMsg = 'Failed to save product updates on server.';
      try {
        const errData = await res.json();
        errMsg = errData.detail || errMsg;
      } catch {
        // fallback message
      }
      if (res.status === 401 && logoutAdmin) {
        logoutAdmin();
        errMsg = 'Admin session expired. Please sign in again.';
      }
      return { success: false, error: errMsg };
    } catch (err) {
      return { success: false, error: err.message || 'Network error while updating product.' };
    }
  };

  // Helper to handle admin API failures consistently
  const handleAdminApiError = async (res, fallbackMsg) => {
    let errMsg = fallbackMsg;
    try {
      const errData = await res.json();
      errMsg = errData.detail || errMsg;
    } catch {
      // ignore non-json
    }
    if (res.status === 401 && logoutAdmin) {
      logoutAdmin();
      errMsg = 'Admin session expired. Please sign in again.';
    }
    return { success: false, error: errMsg };
  };

  // Admin deletes a single order
  const deleteOrder = async (orderId) => {
    try {
      const headers = {};
      if (adminUser?.sessionToken) headers['X-Admin-Token'] = adminUser.sessionToken;
      const res = await fetch(`${API_BASE}/api/orders/${encodeURIComponent(orderId)}`, {
        method: 'DELETE',
        headers,
      });
      if (!res.ok) {
        return handleAdminApiError(res, 'Failed to delete order.');
      }
      setOrders((prev) => {
        const next = prev.filter((ord) => ord.id !== orderId);
        try {
          localStorage.setItem('sm_orders', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message || 'Network error while deleting order.' };
    }
  };

  // Admin clears orders ('all' or 'cancelled')
  const clearAllOrders = async (scope = 'all') => {
    try {
      const headers = {};
      if (adminUser?.sessionToken) headers['X-Admin-Token'] = adminUser.sessionToken;
      const res = await fetch(`${API_BASE}/api/orders?scope=${encodeURIComponent(scope)}`, {
        method: 'DELETE',
        headers,
      });
      if (!res.ok) {
        return handleAdminApiError(res, 'Failed to clear orders.');
      }
      const data = await res.json().catch(() => ({}));
      setOrders((prev) => {
        const next =
          scope === 'cancelled'
            ? prev.filter((ord) => (ord.status || '').toLowerCase() !== 'cancelled')
            : [];
        try {
          if (next.length === 0) {
            localStorage.removeItem('sm_orders');
          } else {
            localStorage.setItem('sm_orders', JSON.stringify(next));
          }
        } catch {
          // ignore
        }
        return next;
      });
      return { success: true, deletedCount: data.deletedCount ?? 0 };
    } catch (err) {
      return { success: false, error: err.message || 'Network error while clearing orders.' };
    }
  };

  return (
    <OrderContext.Provider value={{
      orders,
      products,
      fetchProducts: fetchProductsFromBackend,
      fetchOrders: fetchOrdersFromBackend,
      placeOrder,
      recordInvoicePrint,
      updateOrderStatus,
      updatePaymentStatus,
      deleteOrder,
      clearAllOrders,
      verifyPayment,
      checkPaymentStatus,
      addProduct,
      updateProduct,
    }}>
      {children}
    </OrderContext.Provider>
  );
};

export const useOrders = () => useContext(OrderContext);
