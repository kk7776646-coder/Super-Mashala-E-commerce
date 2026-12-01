import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Store, 
  CreditCard, 
  QrCode, 
  Banknote, 
  CheckCircle2, 
  ShieldAlert, 
  ArrowRight,
  Package,
  FileText,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  Clock,
  ArrowLeft
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useOrders } from '../../context/OrderContext';
import { OrderInvoiceModal } from '../orders/OrderInvoiceModal';
import { UserAvatar } from '../common/UserAvatar';
import confetti from 'canvas-confetti';

export const CheckoutModal = ({ isOpen, onClose, onOrderPlacedSuccess, onOpenAuth }) => {
  const { cart, subtotal, deliveryFee, grandTotal, clearCart } = useCart();
  const { user, updateProfile } = useAuth();
  const { placeOrder, checkPaymentStatus } = useOrders();

  const [checkoutStep, setCheckoutStep] = useState('form'); // 'form' | 'upi_payment' | 'success'
  const [paymentMethod, setPaymentMethod] = useState('UPI'); // 'Cash on Delivery' or 'UPI'
  const [notes, setNotes] = useState('');
  const [isPlacing, setIsPlacing] = useState(false);
  const [activeOrder, setActiveOrder] = useState(null);
  const [completedOrder, setCompletedOrder] = useState(null);
  const [showInvoice, setShowInvoice] = useState(false);

  // UPI automatic polling states
  const [paymentStatus, setPaymentStatus] = useState('PENDING'); // PENDING, PAID, FAILED
  const [verifyError, setVerifyError] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);

  const [deliveryDetails, setDeliveryDetails] = useState(() => ({
    shopName: user?.shopName || '',
    fullName: user?.fullName || '',
    mobileNumber: user?.mobileNumber || '',
    deliveryAddress: user?.deliveryAddress || ''
  }));

  const pollingRef = useRef(null);

  const triggerConfetti = () => {
    try {
      confetti({
        particleCount: 90,
        spread: 70,
        origin: { y: 0.6 }
      });
    } catch {
      // ignore
    }
  };

  // Real-time automatic status polling when on UPI screen
  useEffect(() => {
    if (checkoutStep === 'upi_payment' && activeOrder && paymentStatus !== 'PAID') {
      pollingRef.current = setInterval(async () => {
        if (checkPaymentStatus) {
          const res = await checkPaymentStatus(activeOrder.id);
          if (res && res.paymentStatus === 'PAID') {
            clearInterval(pollingRef.current);
            setPaymentStatus('PAID');
            clearCart();
            const verifiedOrder = {
              ...activeOrder,
              paymentStatus: 'PAID',
              status: 'Confirmed',
              transactionId: res.transactionId || activeOrder.transactionId
            };
            setCompletedOrder(verifiedOrder);
            triggerConfetti();
            setTimeout(() => {
              setCheckoutStep('success');
            }, 900);
          }
        }
      }, 2000);

      return () => {
        if (pollingRef.current) clearInterval(pollingRef.current);
      };
    }
  }, [checkoutStep, activeOrder, paymentStatus, checkPaymentStatus, clearCart]);

  if (!isOpen) return null;

  const handleCopyUpi = () => {
    navigator.clipboard.writeText('9527898176@okbizaxis');
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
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
      role: 'customer'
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
        paymentMethod,
        notes,
      });

      setIsPlacing(false);

      if (paymentMethod === 'UPI') {
        setActiveOrder(order);
        setPaymentStatus('PENDING');
        setCheckoutStep('upi_payment');
      } else {
        // Cash on delivery — order is completed now
        clearCart();
        setCompletedOrder(order);
        setCheckoutStep('success');
        triggerConfetti();
      }
    } catch (err) {
      console.error('Order placement error:', err);
      setIsPlacing(false);
      setVerifyError(err.message || 'Failed to initiate order. Please verify cart items and retry.');
    }
  };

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
            <div className="flex items-center gap-2">
              {checkoutStep === 'upi_payment' && (
                <button
                  type="button"
                  onClick={() => setCheckoutStep('form')}
                  className="p-1.5 rounded-full text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors flex items-center gap-1 text-xs font-semibold cursor-pointer"
                  title="Back"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
              )}
              <h3 className="font-sans text-base sm:text-lg font-semibold text-gray-900">
                {checkoutStep === 'success' && (completedOrder?.paymentStatus === 'PAID' ? 'Payment Done Successfully' : 'Order Confirmed')}
                {checkoutStep === 'upi_payment' && 'Scan & Pay — Anwar Store'}
                {checkoutStep === 'form' && 'Checkout'}
              </h3>
            </div>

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

          {/* ========================================================= */}
          {/* 1. UPI PAYMENT SCREEN (AUTOMATIC LIVE STATUS POLLING) */}
          {/* ========================================================= */}
          {checkoutStep === 'upi_payment' && activeOrder && (
            <div className="p-4 sm:p-6 space-y-5 max-h-[80vh] overflow-y-auto bg-white">
              
              {/* Payment Status Indicator Banner */}
              <div className={`p-3.5 rounded-xl border flex items-center gap-3 transition-all ${
                paymentStatus === 'PAID'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : paymentStatus === 'FAILED'
                  ? 'bg-rose-50 border-rose-300 text-rose-900'
                  : 'bg-amber-50/90 border-amber-300 text-amber-900'
              }`}>
                {paymentStatus === 'PAID' && (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 flex-shrink-0" />
                )}
                {paymentStatus === 'FAILED' && (
                  <AlertCircle className="w-6 h-6 text-rose-600 flex-shrink-0" />
                )}
                {paymentStatus === 'PENDING' && (
                  <div className="relative flex-shrink-0">
                    <Clock className="w-6 h-6 text-amber-600" />
                    <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-amber-500 rounded-full animate-ping" />
                  </div>
                )}

                <div className="flex-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold uppercase tracking-wider text-[11px]">
                      {paymentStatus === 'PAID' ? 'Payment Done Successfully' : `Payment Status: ${paymentStatus}`}
                    </span>
                    <span className="text-[10px] bg-white/80 px-2 py-0.5 rounded-full font-mono font-semibold flex items-center gap-1 border border-gray-200 text-gray-700">
                      <Loader2 className={`w-3 h-3 ${paymentStatus === 'PAID' ? 'hidden' : 'animate-spin'}`} />
                      {paymentStatus === 'PAID' ? 'Confirmed' : 'Checking Automatically'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] opacity-90">
                    {paymentStatus === 'PAID' && 'Payment done successfully! Opening your order receipt...'}
                    {paymentStatus === 'FAILED' && (verifyError || 'Payment was declined or expired. Please retry.')}
                    {paymentStatus === 'PENDING' && 'Scan the QR code or pay via any UPI app. Confirmation updates automatically once payment is received.'}
                  </p>
                </div>
              </div>

              {/* QR Standee & UPI Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                
                {/* Left Column: QR Standee Image */}
                <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 flex flex-col items-center justify-center text-center">
                  <div className="relative bg-white p-2 rounded-xl border border-gray-200 shadow-sm max-w-[260px] w-full">
                    <img 
                      src="/assets/payment/anawar-store-gpay-qr.jpg" 
                      alt="Anwar Store Google Pay QR"
                      className="w-full h-auto object-contain rounded-lg"
                      loading="eager"
                    />
                  </div>

                  <div className="mt-3 text-center space-y-0.5">
                    <span className="font-sans text-sm font-semibold text-gray-900 block">
                      Anwar Store
                    </span>
                    <span className="font-sans text-xs text-gray-600 block">
                      Google Pay / BHIM / PhonePe / Paytm
                    </span>
                  </div>
                </div>

                {/* Right Column: Amount, UPI ID, & Direct UPI Link */}
                <div className="space-y-3.5 flex flex-col justify-between">
                  
                  {/* Amount Payable Card */}
                  <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 space-y-1">
                    <span className="text-[11px] uppercase font-semibold text-gray-500 block">
                      Total Payable Amount
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-sans font-bold text-gray-900 tabular-nums">
                        ₹{Number(activeOrder.totalAmount).toFixed(2)}
                      </span>
                      <span className="text-xs text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        Zero Surcharge
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 pt-0.5">
                      Order ID: <strong className="font-mono text-gray-900">{activeOrder.id}</strong>
                    </p>
                  </div>

                  {/* VPA / UPI ID Box with 1-Click Copy */}
                  <div className="bg-white p-3.5 rounded-xl border border-gray-200 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-600 font-medium">Merchant UPI ID:</span>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="text-[11px] font-semibold text-gray-900 hover:bg-gray-100 flex items-center gap-1 transition-colors cursor-pointer bg-gray-50 border border-gray-200 px-2 py-0.5 rounded-md"
                      >
                        {copiedUpi ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-emerald-700">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy UPI ID</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="bg-gray-50 border border-gray-200 px-3 py-2 rounded-lg font-mono font-bold text-sm text-gray-900 flex items-center justify-between select-all">
                      <span>9527898176@okbizaxis</span>
                    </div>

                    <div className="font-sans text-xs text-gray-700 space-y-0.5 pt-0.5">
                      <div>Payee Name: <span className="font-semibold text-gray-900">Anwar Store</span></div>
                      <div>Phone: <span className="font-semibold text-gray-900">+91 95278 98176</span></div>
                    </div>
                  </div>

                  {/* Mobile Direct UPI App Button + Auto Instructions */}
                  <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200 text-xs text-gray-700 space-y-2.5">
                    <a
                      href={`upi://pay?pa=9527898176@okbizaxis&pn=Anwar%20Store&am=${Number(activeOrder.totalAmount).toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Order ${activeOrder.id}`)}`}
                      className="w-full py-2.5 px-4 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-all shadow-xs"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>Open UPI App to Pay ₹{Number(activeOrder.totalAmount).toFixed(2)}</span>
                    </a>
                    <ol className="list-decimal pl-4 space-y-1 text-[11px] text-gray-600">
                      <li>Scan the QR code or tap <strong>Open UPI App</strong> above.</li>
                      <li>Complete payment of <strong>₹{Number(activeOrder.totalAmount).toFixed(2)}</strong> to <strong>Anwar Store</strong>.</li>
                      <li>Do not close this screen — payment confirmation updates automatically.</li>
                    </ol>
                  </div>

                </div>

              </div>

            </div>
          )}

          {/* ========================================================= */}
          {/* 2. ORDER CONFIRMATION / SUCCESS SCREEN */}
          {/* ========================================================= */}
          {checkoutStep === 'success' && completedOrder && (
            <div className="p-6 sm:p-8 text-center space-y-6">
              <div className="w-16 h-16 rounded-full bg-brand-success/15 text-brand-success flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
              </div>

              <div className="space-y-1">
                <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
                  {completedOrder.paymentStatus === 'PAID' ? 'Payment Done Successfully' : 'Order Confirmed'}
                </span>
                <h4 className="font-sans text-2xl font-bold text-gray-900">
                  Thank You, {completedOrder.shopName}!
                </h4>
                <p className="text-xs text-gray-600 max-w-md mx-auto">
                  Order <strong className="text-gray-900">{completedOrder.id}</strong> has been confirmed.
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
                  <span className="text-brand-muted">Payment Mode:</span>
                  <div className="flex items-center gap-1.5 font-bold text-brand-secondary">
                    <span>{completedOrder.paymentMethod}</span>
                    {completedOrder.paymentStatus === 'PAID' && (
                      <span className="bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase px-2 py-0.5 rounded-full flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        PAID
                      </span>
                    )}
                  </div>
                </div>

                {completedOrder.transactionId && (
                  <div className="flex justify-between border-b border-brand-border/60 pb-2 bg-emerald-50/60 p-2 rounded-lg">
                    <span className="text-emerald-900 font-semibold">Verified Bank UTR:</span>
                    <span className="font-mono font-bold text-emerald-800 select-all">
                      {completedOrder.transactionId}
                    </span>
                  </div>
                )}

                <div className="flex justify-between pt-1 text-sm font-bold text-brand-primary">
                  <span>Final Order Amount:</span>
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

          {/* ========================================================= */}
          {/* 3. CHECKOUT DETAILS FORM */}
          {/* ========================================================= */}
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
                            setDeliveryDetails(prev => ({ ...prev, shopName: e.target.value }));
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
                            setDeliveryDetails(prev => ({ ...prev, fullName: e.target.value }));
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
                            setDeliveryDetails(prev => ({ ...prev, mobileNumber: digits }));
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
                            setDeliveryDetails(prev => ({ ...prev, deliveryAddress: e.target.value }));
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
                            e.target.src = "/assets/icons/spice-icon.svg";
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

              {/* Step 3: Payment Method (Cash & UPI Only - No Udhaar Rule) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-brand-secondary uppercase tracking-wide flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-brand-primary" />
                    Select Payment Method
                  </h4>
                  <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3 text-amber-700" />
                    Strictly No Udhaar / Credit
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  
                  {/* UPI option (Primary Recommended) */}
                  <label 
                    onClick={() => setPaymentMethod('UPI')}
                    className={`p-3.5 rounded-xl border cursor-pointer flex items-start gap-3 transition-colors ${
                      paymentMethod === 'UPI'
                        ? 'border-brand-primary bg-brand-primary/5'
                        : 'border-brand-border bg-brand-cream/40 hover:bg-brand-surface'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_choice"
                      checked={paymentMethod === 'UPI'}
                      onChange={() => setPaymentMethod('UPI')}
                      className="mt-1 accent-brand-primary"
                    />
                    <div>
                      <div className="flex items-center gap-1.5 font-bold text-xs text-brand-secondary">
                        <QrCode className="w-4 h-4 text-brand-primary" />
                        <span>UPI Payment / Standee QR</span>
                        <span className="text-[9px] bg-brand-gold/20 text-brand-gold-dark font-extrabold px-1.5 py-0.2 rounded">Fast</span>
                      </div>
                      <p className="text-[11px] text-brand-muted mt-0.5">
                        Scan Anwar Store Google Pay QR standee with any UPI app.
                      </p>
                    </div>
                  </label>

                  {/* Cash on Delivery option */}
                  <label 
                    onClick={() => setPaymentMethod('Cash on Delivery')}
                    className={`p-3.5 rounded-xl border cursor-pointer flex items-start gap-3 transition-colors ${
                      paymentMethod === 'Cash on Delivery'
                        ? 'border-brand-primary bg-brand-primary/5'
                        : 'border-brand-border bg-brand-cream/40 hover:bg-brand-surface'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_choice"
                      checked={paymentMethod === 'Cash on Delivery'}
                      onChange={() => setPaymentMethod('Cash on Delivery')}
                      className="mt-1 accent-brand-primary"
                    />
                    <div>
                      <div className="flex items-center gap-1.5 font-bold text-xs text-brand-secondary">
                        <Banknote className="w-4 h-4 text-brand-gold-dark" />
                        <span>Cash on Delivery</span>
                      </div>
                      <p className="text-[11px] text-brand-muted mt-0.5">
                        Pay exact cash to Md Anwar upon delivery of sealed packets at your counter.
                      </p>
                    </div>
                  </label>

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
                onClick={user ? handleProceed : () => {
                  sessionStorage.setItem('pending_checkout', 'true');
                  onClose();
                  if (onOpenAuth) onOpenAuth();
                }}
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
                    <span>Processing Order...</span>
                  </>
                ) : paymentMethod === 'UPI' ? (
                  <>
                    <span>Proceed to UPI Payment (₹{grandTotal.toFixed(2)})</span>
                    <ArrowRight className="w-4 h-4 text-brand-gold" />
                  </>
                ) : (
                  <>
                    <span>Place Wholesale Order (₹{grandTotal.toFixed(2)})</span>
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
