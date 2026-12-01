import React, { useState, useEffect, useRef, useCallback } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AuthProvider, useAuth } from './context/AuthContext';
import { OrderProvider } from './context/OrderContext';
import { CartProvider, useCart } from './context/CartContext';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { Toast } from './components/common/Toast';
import { WhatsAppButton } from './components/common/WhatsAppButton';
import { HeroSection } from './components/home/HeroSection';
import { CategorySection } from './components/home/CategorySection';
import { BestSellersSection } from './components/home/BestSellersSection';
import { FeatureRibbon } from './components/home/FeatureRibbon';
import { PackagingSampleSection } from './components/home/PackagingSampleSection';
import { BrandStorySection } from './components/home/BrandStorySection';
import { CartDrawer } from './components/cart/CartDrawer';
import { CheckoutModal } from './components/checkout/CheckoutModal';
import { AuthModal } from './components/auth/AuthModal';
import { AdminLoginModal } from './components/auth/AdminLoginModal';
import { OrderHistoryModal } from './components/orders/OrderHistoryModal';
import { QuickViewModal } from './components/home/QuickViewModal';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { ChevronUp } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

function SuperMashalaApp() {
  const { user, adminUser, authError, isPasswordRecovery } = useAuth();
  const { isCartOpen, cart } = useCart();
  const [activeSection, setActiveSection] = useState('home');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isScrolled, setIsScrolled] = useState(false);

  // Modals state
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [isAdminDashboardOpen, setIsAdminDashboardOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const lenisRef = useRef(null);

  // Open auth modal automatically if OAuth returned an error or user clicked password recovery email link
  useEffect(() => {
    if (isPasswordRecovery || (authError && !user)) {
      setIsAuthOpen(true);
    }
  }, [isPasswordRecovery, authError, user]);

  // Resume checkout automatically only when customer authenticates with real cart items
  useEffect(() => {
    if (user && cart.length > 0) {
      const pendingCheckout = sessionStorage.getItem('pending_checkout');
      if (pendingCheckout === 'true') {
        sessionStorage.removeItem('pending_checkout');
        setIsCheckoutOpen(true);
      }
    }
  }, [user, cart.length]);

  const handleBuyNow = () => {
    setQuickViewProduct(null);
    if (!user) {
      setIsAuthOpen(true);
    } else {
      setIsCheckoutOpen(true);
    }
  };

  const isAnyModalOpen =
    isAuthOpen ||
    isAdminLoginOpen ||
    isAdminDashboardOpen ||
    isCheckoutOpen ||
    isOrdersOpen ||
    Boolean(quickViewProduct);
  const isAnyOverlayOpen = isAnyModalOpen || isCartOpen;

  // Initialize Lenis smooth scrolling synchronized with GSAP ScrollTrigger
  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      return undefined;
    }

    const lenis = new Lenis({
      duration: 1.0,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      syncTouch: false,
      wheelMultiplier: 0.95,
    });

    lenisRef.current = lenis;

    const onLenisScroll = () => {
      ScrollTrigger.update();
    };
    lenis.on('scroll', onLenisScroll);

    const onTicker = (time) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(onTicker);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(onTicker);
      lenis.off('scroll', onLenisScroll);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Pause Lenis & background scroll cleanly when any modal, drawer, or dashboard opens
  useEffect(() => {
    const lenis = lenisRef.current;
    if (isAnyOverlayOpen) {
      lenis?.stop();
      const prevHtmlOverflow = document.documentElement.style.overflow;
      const prevBodyOverflow = document.body.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';

      return () => {
        document.documentElement.style.overflow = prevHtmlOverflow;
        document.body.style.overflow = prevBodyOverflow;
        lenisRef.current?.start();
      };
    }
  }, [isAnyOverlayOpen]);

  // Unified scroll-spy & sticky header state (compatible with Lenis and reduced motion)
  useEffect(() => {
    let ticking = false;

    const updateScrollUi = () => {
      if (isAnyOverlayOpen) return;
      const scrollY = window.scrollY;
      setIsScrolled(scrollY > 12);
      setShowBackToTop(scrollY > 400);

      const docHeight = document.documentElement.scrollHeight;
      const windowHeight = window.innerHeight;

      if (windowHeight + scrollY >= docHeight - 120) {
        setActiveSection('contact');
        return;
      }

      if (scrollY < 200) {
        setActiveSection('home');
        return;
      }

      const viewportCheckLine = 150;
      const contactEl = document.getElementById('contact-section');
      const storyEl = document.getElementById('story-section');
      const productsEl = document.getElementById('products-section');

      if (contactEl && contactEl.getBoundingClientRect().top <= viewportCheckLine) {
        setActiveSection('contact');
      } else if (storyEl && storyEl.getBoundingClientRect().top <= viewportCheckLine) {
        setActiveSection('story');
      } else if (productsEl && productsEl.getBoundingClientRect().top <= viewportCheckLine) {
        if (selectedCategory === 'cat_masala_powder') {
          setActiveSection('masala');
        } else if (selectedCategory === 'cat_dry_fruits') {
          setActiveSection('dry-fruits');
        } else {
          setActiveSection('products');
        }
      } else {
        setActiveSection('home');
      }
    };

    const handleScroll = () => {
      if (isAnyOverlayOpen || ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        updateScrollUi();
        ticking = false;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    updateScrollUi();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [selectedCategory, isAnyOverlayOpen]);

  const scrollToTarget = useCallback((target) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, {
        offset: target === 0 ? 0 : -80,
        duration: 0.9,
      });
      return;
    }

    if (target === 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const scrollToTop = () => {
    scrollToTarget(0);
  };

  const handleNavigate = (sectionId) => {
    setActiveSection(sectionId);
    if (sectionId === 'home') {
      scrollToTop();
      setSelectedCategory(null);
    } else if (sectionId === 'products') {
      setSelectedCategory(null);
      scrollToTarget('#products-section');
    } else if (sectionId === 'masala') {
      setSelectedCategory('cat_masala_powder');
      scrollToTarget('#products-section');
    } else if (sectionId === 'dry-fruits') {
      setSelectedCategory('cat_dry_fruits');
      scrollToTarget('#products-section');
    } else if (sectionId === 'story') {
      scrollToTarget('#story-section');
    } else if (sectionId === 'contact') {
      scrollToTarget('#contact-section');
    }
  };

  const handleCategorySelect = (catId) => {
    setSelectedCategory(catId);
    scrollToTarget('#products-section');
  };

  return (
    <div className="min-h-screen flex flex-col bg-brand-cream text-brand-text font-sans antialiased selection:bg-brand-gold/30">
      {/* Sticky Navbar */}
      <Navbar
        onNavigate={handleNavigate}
        activeSection={activeSection}
        isScrolled={isScrolled}
        onOpenAuth={() => setIsAuthOpen(true)}
        onOpenOrders={() => setIsOrdersOpen(true)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {/* Main Content */}
      <main className="flex-1">
        <HeroSection
          onShopNow={() => handleNavigate('products')}
          onExploreProducts={() => handleNavigate('products')}
        />

        <CategorySection
          onSelectCategory={handleCategorySelect}
          selectedCategory={selectedCategory}
        />

        <BestSellersSection
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          searchQuery={searchQuery}
          onQuickView={(p) => setQuickViewProduct(p)}
          onBuyNow={handleBuyNow}
          onRequireAuth={() => setIsAuthOpen(true)}
        />

        <FeatureRibbon />

        <PackagingSampleSection
          onShopNow={() => handleNavigate('products')}
        />

        <BrandStorySection
          onShopNow={() => handleNavigate('products')}
        />
      </main>

      <Footer
        onNavigate={handleNavigate}
        onOpenAdminLogin={() => {
          if (adminUser) {
            setIsAdminDashboardOpen(true);
          } else {
            setIsAdminLoginOpen(true);
          }
        }}
      />

      <CartDrawer
        onOpenAuth={() => setIsAuthOpen(true)}
        onProceedToCheckout={() => {
          if (!user) {
            setIsAuthOpen(true);
          } else {
            setIsCheckoutOpen(true);
          }
        }}
      />

      {isCheckoutOpen && (
        <CheckoutModal
          isOpen={isCheckoutOpen}
          onClose={() => setIsCheckoutOpen(false)}
          onOrderPlacedSuccess={() => setIsOrdersOpen(true)}
          onOpenAuth={() => setIsAuthOpen(true)}
        />
      )}

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onAuthSuccess={() => {
          const pending = sessionStorage.getItem('pending_checkout');
          if (pending === 'true') {
            sessionStorage.removeItem('pending_checkout');
            if (cart.length > 0) {
              setIsCheckoutOpen(true);
            }
          }
        }}
      />

      <AdminLoginModal
        isOpen={isAdminLoginOpen}
        onClose={() => setIsAdminLoginOpen(false)}
        onAdminSuccess={() => {
          setIsAdminLoginOpen(false);
          setIsAdminDashboardOpen(true);
        }}
      />

      <OrderHistoryModal
        isOpen={isOrdersOpen}
        onClose={() => setIsOrdersOpen(false)}
        onBrowseProducts={() => handleNavigate('products')}
      />

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onBuyNow={handleBuyNow}
        onRequireAuth={() => setIsAuthOpen(true)}
      />

      {isAdminDashboardOpen && adminUser && (
        <AdminDashboard
          onClose={() => setIsAdminDashboardOpen(false)}
        />
      )}

      <WhatsAppButton />

      {!isAnyOverlayOpen && showBackToTop && (
        <button
          onClick={scrollToTop}
          className="fixed bottom-6 right-6 z-30 p-3 rounded-full bg-brand-primary text-brand-cream border border-brand-gold/70 shadow-dropdown hover:bg-brand-primary-light hover:-translate-y-0.5 transition-all duration-200 active:scale-95 cursor-pointer"
          aria-label="Back to top"
        >
          <ChevronUp className="w-5 h-5" />
        </button>
      )}

      <Toast />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <OrderProvider>
        <CartProvider>
          <SuperMashalaApp />
        </CartProvider>
      </OrderProvider>
    </AuthProvider>
  );
}
