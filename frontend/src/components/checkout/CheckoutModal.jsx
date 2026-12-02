import React, { useState } from 'react';
import {
  X,
  Store,
  Banknote,
  CheckCircle2,
  ShieldAlert,
  ArrowRight,
  Package,
  FileText,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useOrders } from '../../context/OrderContext';
import { OrderInvoiceModal } from '../orders/OrderInvoiceModal';
import { UserAvatar } from '../common/UserAvatar';
import confetti from 'canvas-confetti';

const formatPaymentLabel = (method) => {
  const clean = (method || '').trim().toUpperCase();
  if (!clean || clean === 'COD' || clean === 'CASH ON DELIVERY' || clean === 'CASH') {
    return 'Cash on Delivery (COD)';
  }
  return method;
};

const formatPaymentStatusBadge = (status) => {
  const clean = (status || '').trim().toUpperCase();
  if (clean === 'PAID' || clean === 'COMPLETED') {
    return { label: 'Paid', isPaid: true };
  }
  return { label: 'Pay on Delivery (Pending)', isPaid: false };
};

export const CheckoutModal = ({ isOpen, onClose, onOrderPlacedSuccess, onOpenAuth }) => {
  const { cart, subtotal, deliveryFee, grandTotal, clearCart } = useCart();
  const { user, updateProfile } = useAuth();
  const { placeOrder } = useOrders();

  const [checkoutStep, setCheckoutStep] = useState('form'); // 'form' | 'success'
  const [notes, setNotes] = useState('');
  const [isPlacing, setIsPlacing] = useState(false);
  const [completedOrder, setCompletedOrder] = useState(null);
  const [showInvoice, setShowInvoice] = useState(false);
  const [verifyError, setVerifyError] = useState('');

  const [deliveryDetails, setDeliveryDetails] = useState(() => ({
    shopName: user?.shopName || '',
    fullName: user?.fullName || '',
    mobileNumber: user?.mobileNumber || '',
    deliveryAddress: user?.deliveryAddress || '',
  }));

  if (!isOpen) return null;

  const triggerConfetti = () => {
    try {
      confetti({
        particleCount: 90,
        spread: 70,
        origin: { y: 0.6 },
      });
    } catch {
      // ignore
    }
  };

  const handleProceed = async () => {
    setVerifyError('');

    if (!user) {
      setVerifyError('Authentication required. Please log in before placing an order.');
      sessionStorage.setItem('pending_checkout', 'true');
      if (onOpenAuth) {
        onClose();
        onOpenAuth();
      }
      return;
    }

    const cleanShop = (deliveryDetails.shopName || user.shopName || '').trim() || 'Retail Kirana Store';
    const cleanName = (deliveryDetails.fullName || user.fullName || '').trim() || 'Store Proprietor';
    const cleanPhone = (deliveryDetails.mobileNumber || user.mobileNumber || '').replace(/\D/g, '');
    const cleanAddr = (deliveryDetails.deliveryAddress || user.deliveryAddress || '').trim();

    if (!cleanPhone || cleanPhone.length < 10) {
      setVerifyError('Please enter a valid 10-digit mobile / WhatsApp number for delivery coordination.');
      return;
    }
    if (!cleanAddr) {
      setVerifyError('Please provide your delivery address.');
      return;
    }

    setIsPlacing(true);

    const customerData = {
      id: user.id,
      shopName: cleanShop,
      fullName: cleanName,
      mobileNumber: cleanPhone,
      deliveryAddress: cleanAddr,
      areaLocality: user.areaLocality || 'Ulhasnagar-05',
      city: user.city || 'Thane, Mumbai',
      role: 'customer',
    };

    if (
      updateProfile &&
      (cleanShop !== user.shopName ||
        cleanName !== user.fullName ||
        cleanPhone !== user.mobileNumber ||
        cleanAddr !== user.deliveryAddress)
    ) {
      updateProfile({
        shopName: cleanShop,
        fullName: cleanName,
        mobileNumber: cleanPhone,
        deliveryAddress: cleanAddr,
      });
    }

    try {
      const order = await placeOrder({
        customer: customerData,
        cartItems: cart,
        subtotal,
        deliveryFee,
        totalAmount: grandTotal,
        paymentMethod: 'COD',
        notes,
      });

      setIsPlacing(false);
      clearCart();
      setCompletedOrder(order);
      setCheckoutStep('success');
      triggerConfetti();
    } catch (err) {
      console.error('Order placement error:', err);
      setIsPlacing(false);
      setVerifyError(err.message || 'Failed to place order. Please verify cart items and retry.');
    }
  };

  const payBadge = formatPaymentStatusBadge(completedOrder?.paymentStatus);

  return (
    <>
      {!showInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          {/* Backdrop */}
          <div
            onClick={() => !isPlacing && onClose()}
            className="fixed inset-0 bg-gray-900/45 backdrop-blur-xs transition-opacity"
          />

          <div className="relative bg-white w-full max-w-2xl rounded-2xl shadow-modal border border-gray-200 overflow-hidden z-10 my-4 sm:my-8 animate-fadeIn">
            {/* Minimal White Control Bar */}
            <div className="bg-white px-4 sm:px-6 py-3.5 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-sans text-base sm:text-lg font-semibold text-gray-900">
                {checkoutStep === 'success' ? 'Order Confirmed' : 'Checkout'}
              </h3>

              {checkoutStep === 'form' && (
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                  title="Close"
                  aria-label="Close checkout"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* ORDER CONFIRMATION SCREEN */}
            {checkoutStep === 'success' && completedOrder && (
              <div className="p-6 sm:p-8 text-center space-y-6">
                <div className="w-16 h-16 rounded-full bg-brand-success/15 text-brand-success flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
                </div>

                <div className="space-y-1">
                  <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
                    Order Placed • Cash on Delivery
                  </span>
                  <h4 className="font-sans text-2xl font-bold text-gray-900">
                    Thank You, {completedOrder.shopName}!
                  </h4>
                  <p className="text-xs text-gray-600 max-w-md mx-auto">
                    Order <strong className="text-gray-900">{completedOrder.id}</strong> has been placed cleanly. Pay cash when your spice packets arrive at your counter.
                  </p>
                </div>

                {/* Order summary box */}
                <div className="bg-brand-surface p-4 rounded-xl border border-brand-border text-left space-y-2 text-xs">
                  <div className="flex justify-between border-b border-brand-border/60 pb-2">
                    <span className="text-brand-muted">Store:</span>
                    <span className="font-bold text-brand-secondary">{completedOrder.shopName}</span>
                  </div>
                  <div className="flex justify-between border-b border-brand-border/60 pb-2">
                    <span className="text-brand-muted">Delivery Address:</span>
                    <span className="font-medium text-brand-secondary max-w-xs text-right">
                      {completedOrder.deliveryAddress}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-brand-border/60 pb-2">
                    <span className="text-brand-muted">Payment Method:</span>
                    <span className="font-bold text-brand-secondary">
                      {formatPaymentLabel(completedOrder.paymentMethod)}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-brand-border/60 pb-2">
                    <span className="text-brand-muted">Payment Status:</span>
                    <span
                      className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                        payBadge.isPaid
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {payBadge.label}
                    </span>
                  </div>

                  <div className="flex justify-between pt-1 text-sm font-bold text-brand-primary">
                    <span>Amount Payable on Delivery:</span>
                    <span className="price-tag font-sans font-bold text-base tabular-nums">
                      ₹{Number(completedOrder?.totalAmount ?? grandTotal ?? 0).toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Helpline contact */}
                <div className="text-xs text-brand-muted">
                  Direct dispatch assistance? Call or WhatsApp owner: <strong className="text-brand-secondary">+91 95278 98176</strong>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
                  <button
                    type="button"
                    onClick={() => setShowInvoice(true)}
                    className="px-6 py-3 bg-brand-gold hover:bg-brand-gold-dark text-brand-secondary text-xs font-bold uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <FileText className="w-4 h-4" />
                    View &amp; Download Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      if (onOrderPlacedSuccess) onOrderPlacedSuccess();
                    }}
                    className="px-6 py-3 bg-brand-primary hover:bg-brand-primary-light text-brand-cream text-xs font-bold uppercase tracking-wider rounded-xl transition-all shadow-md cursor-pointer"
                  >
                    View in Order History
                  </button>
                </div>
              </div>
            )}

            {/* CHECKOUT DETAILS FORM */}
            {checkoutStep === 'form' && (
              <div className="p-4 sm:p-6 max-h-[75vh] overflow-y-auto space-y-6">
                {/* Step 1: Customer & Delivery Details */}
                <div className="bg-brand-surface p-4 rounded-xl border border-brand-border space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-brand-border/70 gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {user ? (
                        <UserAvatar user={user} size="xs" preferShopInitial />
                      ) : (
                        <Store className="w-4 h-4 text-brand-primary flex-shrink-0" />
                      )}
                      <span className="text-xs font-bold text-brand-secondary uppercase tracking-wide truncate">
                        Retailer Delivery Destination
                      </span>
                    </div>
                    <span className="text-[10px] bg-brand-primary/10 text-brand-primary font-bold px-2 py-0.5 rounded-full flex-shrink-0">
                      {user ? 'Verified Shop' : 'Quick Retailer Order'}
                    </span>
                  </div>

                  {user ? (
                    <div className="space-y-3 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-brand-text mb-1">
                            Retail Shop / Business Name *
                          </label>
                          <input
                            type="text"
                            value={deliveryDetails.shopName}
                            onChange={(e) => {
                              setDeliveryDetails((prev) => ({ ...prev, shopName: e.target.value }));
                              if (verifyError) setVerifyError('');
                            }}
                            placeholder="e.g. Ganesh Kirana Store"
                            className="w-full px-3 py-2 bg-white border border-brand-border rounded-lg text-xs font-semibold text-brand-secondary focus:outline-none focus:border-brand-primary"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-brand-text mb-1">
                            Proprietor / Contact Name *
                          </label>
                          <input
                            type="text"
                            value={deliveryDetails.fullName}
                            onChange={(e) => {
                              setDeliveryDetails((prev) => ({ ...prev, fullName: e.target.value }));
                              if (verifyError) setVerifyError('');
                            }}
                            placeholder="Your Full Name"
                            className="w-full px-3 py-2 bg-white border border-brand-border rounded-lg text-xs font-semibold text-brand-secondary focus:outline-none focus:border-brand-primary"
                            required
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-brand-text mb-1">
                            10-Digit Mobile / WhatsApp Number *
                          </label>
                          <input
                            type="tel"
                            maxLength={10}
                            value={deliveryDetails.mobileNumber}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                              setDeliveryDetails((prev) => ({ ...prev, mobileNumber: digits }));
                              if (verifyError) setVerifyError('');
                            }}
                            placeholder="Enter 10-digit mobile number"
                            className="w-full px-3 py-2 bg-white border border-brand-border rounded-lg text-xs font-semibold font-mono text-brand-secondary focus:outline-none focus:border-brand-primary"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-brand-text mb-1">
                            Delivery Address &amp; Pincode *
                          </label>
                          <input
                            type="text"
                            value={deliveryDetails.deliveryAddress}
                            onChange={(e) => {
                              setDeliveryDetails((prev) => ({ ...prev, deliveryAddress: e.target.value }));
                              if (verifyError) setVerifyError('');
                            }}
                            placeholder="Shop No, Road, Locality, Pincode"
                            className="w-full px-3 py-2 bg-white border border-brand-border rounded-lg text-xs font-semibold text-brand-secondary focus:outline-none focus:border-brand-primary"
                            required
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 bg-amber-50/90 border border-amber-300 rounded-xl space-y-3">
                      <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
                        <ShieldAlert className="w-4 h-4 text-amber-700" />
                        <span>Customer Account Required to Complete Order</span>
                      </div>
                      <p className="text-xs text-amber-800 leading-relaxed">
                        Please log in or create an account to verify your delivery address, track orders, and complete your wholesale spice purchase.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          sessionStorage.setItem('pending_checkout', 'true');
                          onClose();
                          if (onOpenAuth) onOpenAuth();
                        }}
                        className="w-full py-2.5 bg-brand-primary hover:bg-brand-primary-light text-brand-cream font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-sm cursor-pointer"
                      >
                        Log In / Create Account
                      </button>
                    </div>
                  )}
                </div>

                {/* Step 2: Ordered Items Summary */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-brand-secondary uppercase tracking-wide flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-brand-gold-dark" />
                    Ordered Packets ({cart.length})
                  </h4>

                  <div className="bg-brand-card border border-brand-border rounded-xl divide-y divide-brand-border/60 max-h-48 overflow-y-auto">
                    {cart.map((item) => (
                      <div key={item.variantId} className="p-2.5 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-8 h-8 rounded object-cover flex-shrink-0 bg-brand-cream"
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.src = '/assets/icons/spice-icon.svg';
                            }}
                          />
                          <div className="truncate">
                            <p className="font-semibold text-brand-text truncate">{item.name}</p>
                            <p className="text-[10px] text-brand-muted">
                              {item.quantity} {item.quantity === 1 ? 'Packet' : 'Packets'} {item.piecesPerPacket ? `(${item.piecesPerPacket} Pcs/Pkt)` : ''} (@ ₹{item.price}/pkt)
                            </p>
                          </div>
                        </div>
                        <span className="font-mono font-bold text-brand-secondary ml-3 flex-shrink-0">
                          ₹{item.itemTotal.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Step 3: Payment Method (Cash on Delivery Only) */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-brand-secondary uppercase tracking-wide flex items-center gap-1.5">
                      <Banknote className="w-4 h-4 text-brand-primary" />
                      Payment Method
                    </h4>
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <ShieldAlert className="w-3 h-3 text-amber-700" />
                      Strictly No Udhaar / Credit
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl border border-brand-primary bg-brand-primary/5 flex items-start gap-3">
                    <input
                      type="radio"
                      name="payment_choice"
                      checked
                      readOnly
                      className="mt-1 accent-brand-primary"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-bold text-xs text-brand-secondary">
                          <Banknote className="w-4 h-4 text-brand-gold-dark" />
                          <span>Cash on Delivery</span>
                        </div>
                        <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold px-2 py-0.5 rounded-full">
                          Pay on Delivery
                        </span>
                      </div>
                      <p className="text-[11px] text-brand-muted mt-0.5">
                        Pay exact cash when your sealed wholesale spice packets are delivered to your shop counter.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Special Instructions / Notes */}
                <div>
                  <label className="block text-[11px] font-semibold text-brand-text mb-1">
                    Order Delivery Instructions (Optional):
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Please deliver between 10 AM and 2 PM, or call before arrival."
                    rows={2}
                    className="w-full px-3 py-2 bg-brand-surface/70 border border-brand-border rounded-xl text-xs text-brand-text focus:outline-none focus:border-brand-primary focus:bg-white resize-none"
                  />
                </div>

                {/* Price Breakdown & Confirmation */}
                <div className="border-t border-brand-border/80 pt-4 space-y-2 text-xs">
                  <div className="flex justify-between text-brand-muted">
                    <span>Items Subtotal:</span>
                    <span className="font-mono font-semibold text-brand-text">₹{subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-brand-muted">
                    <span>Store Delivery:</span>
                    <span className="font-mono font-semibold text-brand-text">
                      {deliveryFee === 0 ? <span className="text-brand-success font-bold">FREE</span> : `₹${deliveryFee.toFixed(2)}`}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-bold text-brand-primary border-t border-brand-border/60 pt-2">
                    <span>Grand Wholesale Total:</span>
                    <span className="price-tag font-sans text-xl font-bold tabular-nums text-brand-primary">
                      ₹{grandTotal.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Checkout Form Error Notification */}
                {verifyError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                    <span>{verifyError}</span>
                  </div>
                )}

                {/* Submit Button */}
                <button
                  type="button"
                  onClick={
                    user
                      ? handleProceed
                      : () => {
                          sessionStorage.setItem('pending_checkout', 'true');
                          onClose();
                          if (onOpenAuth) onOpenAuth();
                        }
                  }
                  disabled={isPlacing || cart.length === 0}
                  className="w-full py-4 bg-brand-primary hover:bg-brand-primary-light text-brand-cream text-xs font-bold uppercase tracking-wider rounded-xl shadow-premium border border-brand-gold/40 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {!user ? (
                    <>
                      <span>Log In to Place Order (₹{grandTotal.toFixed(2)})</span>
                      <ArrowRight className="w-4 h-4 text-brand-gold" />
                    </>
                  ) : isPlacing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-brand-gold" />
                      <span>Placing Order...</span>
                    </>
                  ) : (
                    <>
                      <span>Place Cash on Delivery Order (₹{grandTotal.toFixed(2)})</span>
                      <ArrowRight className="w-4 h-4 text-brand-gold" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Embedded Invoice Modal for Immediate Viewing & Printing */}
      {showInvoice && completedOrder && (
        <OrderInvoiceModal
          order={completedOrder}
          onClose={() => setShowInvoice(false)}
        />
      )}
    </>
  );
};
