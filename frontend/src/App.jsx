import React, { useState, useEffect, useRef, useCallback } from 'react';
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

/**
 * Isolated Back-to-Top button so scroll threshold updates do not re-render the main page tree.
 */
function BackToTopButton({ hidden, onClick }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let rafId = null;
    const check = () => {
      rafId = null;
      const shouldShow = window.scrollY > 400;
      setVisible((prev) => (prev === shouldShow ? prev : shouldShow));
    };
    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(check);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    check();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  if (hidden || !visible) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      className="fixed bottom-6 right-6 z-30 p-3 rounded-full bg-brand-primary text-brand-cream border border-brand-gold/70 shadow-dropdown hover:bg-brand-primary-light transition-colors duration-200 active:scale-95 cursor-pointer"
      aria-label="Back to top"
    >
      <ChevronUp className="w-5 h-5" />
    </button>
  );
}

function SuperMashalaApp() {
  const {
    user,
    adminUser,
    authError,
    isPasswordRecovery,
    isInvalidResetLink,
  } = useAuth();
  const { isCartOpen, cart } = useCart();
  const [activeSection, setActiveSection] = useState('home');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedProductId, setHighlightedProductId] = useState(null);

  // Modals state
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [isAdminDashboardOpen, setIsAdminDashboardOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState(null);

  const selectedCategoryRef = useRef(selectedCategory);
  useEffect(() => {
    selectedCategoryRef.current = selectedCategory;
  }, [selectedCategory]);

  // Open auth modal automatically for customer OAuth errors, recovery, or invalid/expired reset links
  useEffect(() => {
    if (isPasswordRecovery || isInvalidResetLink || (authError && !user)) {
      setIsAuthOpen(true);
    }
  }, [isPasswordRecovery, isInvalidResetLink, authError, user]);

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

  // Prevent background scrolling cleanly when a modal or drawer is open
  useEffect(() => {
    if (!isAnyOverlayOpen) return undefined;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [isAnyOverlayOpen]);

  // Zero-reflow scroll-spy via IntersectionObserver
  useEffect(() => {
    const sections = [
      { id: 'home-section', key: 'home' },
      { id: 'products-section', key: 'products' },
      { id: 'story-section', key: 'story' },
      { id: 'contact-section', key: 'contact' },
    ];

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const match = sections.find((s) => s.id === entry.target.id);
          if (!match) continue;

          if (match.key === 'products') {
            const cat = selectedCategoryRef.current;
            if (cat === 'cat_masala_powder') {
              setActiveSection('masala');
            } else if (cat === 'cat_dry_fruits') {
              setActiveSection('dry-fruits');
            } else {
              setActiveSection('products');
            }
          } else {
            setActiveSection(match.key);
          }
        }
      },
      {
        rootMargin: '-110px 0px -65% 0px',
        threshold: 0,
      }
    );

    sections.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const scrollToTarget = useCallback((target) => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior = reducedMotion ? 'auto' : 'smooth';

    if (target === 0) {
      window.scrollTo({ top: 0, behavior });
      return;
    }

    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (el) {
      const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 76);
      window.scrollTo({ top, behavior });
    }
  }, []);

  const scrollToTop = useCallback(() => {
    scrollToTarget(0);
  }, [scrollToTarget]);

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

  const jumpToProductCard = (productId) => {
    setHighlightedProductId(productId);
    requestAnimationFrame(() => {
      const cardEl = document.getElementById(`product-card-${productId}`);
      if (cardEl) {
        const top = Math.max(0, cardEl.getBoundingClientRect().top + window.scrollY - 104);
        const reducedMotion =
          typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top, behavior: reducedMotion ? 'auto' : 'smooth' });
      } else {
        scrollToTarget('#products-section');
      }
    });
    setTimeout(() => {
      setHighlightedProductId((prev) => (prev === productId ? null : prev));
    }, 2400);
  };

  const handleSelectSearchProduct = (product) => {
    setSelectedCategory(null);
    setActiveSection('products');
    setSearchQuery(product?.name || '');
    if (product?.id) {
      jumpToProductCard(product.id);
    } else {
      scrollToTarget('#products-section');
    }
  };

  const handleSubmitSearch = (query, matches = []) => {
    setSelectedCategory(null);
    setActiveSection('products');
    setSearchQuery(query || '');
    if (matches.length === 1 && matches[0]?.id) {
      jumpToProductCard(matches[0].id);
    } else {
      requestAnimationFrame(() => scrollToTarget('#products-section'));
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-brand-cream text-brand-text font-sans antialiased selection:bg-brand-gold/30">
      <Navbar
        onNavigate={handleNavigate}
        activeSection={activeSection}
        onOpenAuth={() => setIsAuthOpen(true)}
        onOpenOrders={() => setIsOrdersOpen(true)}
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          if (val.trim()) setSelectedCategory(null);
        }}
        onSubmitSearch={handleSubmitSearch}
        onSelectSearchProduct={handleSelectSearchProduct}
      />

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
          onClearSearch={() => setSearchQuery('')}
          highlightedProductId={highlightedProductId}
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

      <BackToTopButton hidden={isAnyOverlayOpen} onClick={scrollToTop} />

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
