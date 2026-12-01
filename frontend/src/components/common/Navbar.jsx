import React, { useState, useEffect } from 'react';
import {
  ShoppingBag,
  Search,
  User,
  Menu,
  X,
  Clock,
  Store,
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useOrders } from '../../context/OrderContext';
import { BrandLogo } from './BrandLogo';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', mobileLabel: 'Home' },
  { id: 'products', label: 'All Products', mobileLabel: 'All Products' },
  { id: 'masala', label: 'Masala', mobileLabel: 'Masala Spices' },
  { id: 'dry-fruits', label: 'Dry Fruits', mobileLabel: 'Dry Fruits' },
  { id: 'story', label: 'About Us', mobileLabel: 'About Us' },
  { id: 'contact', label: 'Contact', mobileLabel: 'Contact & Delivery' },
];

export const Navbar = ({
  onNavigate,
  activeSection,
  onOpenAuth,
  onOpenOrders,
  onSearchChange,
  searchQuery,
}) => {
  const { totalItems, setIsCartOpen } = useCart();
  const { user } = useAuth();
  const { orders } = useOrders();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showSearchInput, setShowSearchInput] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  // Lightweight sticky header threshold check without re-rendering page root
  useEffect(() => {
    let rafId = null;
    const check = () => {
      rafId = null;
      const scrolled = window.scrollY > 12;
      setIsScrolled((prev) => (prev === scrolled ? prev : scrolled));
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

  const customerOrdersCount = user
    ? orders.filter(
        (o) =>
          (o.customerId && o.customerId === user.id) ||
          (o.customer_id && o.customer_id === user.id)
      ).length
    : 0;

  const handleNavClick = (sectionId) => {
    setMobileMenuOpen(false);
    onNavigate(sectionId);
  };

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow] duration-200 ${
        isScrolled
          ? 'bg-brand-cream/[0.98] border-brand-border shadow-header'
          : 'bg-brand-cream border-brand-border/60 shadow-none'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-2 sm:gap-4 py-1.5">
          {/* Left: Brand Logo */}
          <BrandLogo variant="header" onClick={() => handleNavClick('home')} />

          {/* Center: Desktop Navigation Links (Single horizontal line with smooth underline reveal) */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center space-x-6 xl:space-x-8 whitespace-nowrap flex-shrink-0"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`relative py-1.5 text-sm tracking-wide whitespace-nowrap transition-colors duration-200 cursor-pointer after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[2px] after:w-full after:bg-brand-gold after:origin-center after:transition-transform after:duration-200 ${
                    isActive
                      ? 'text-brand-primary font-bold after:scale-x-100'
                      : 'text-brand-text font-semibold hover:text-brand-primary after:scale-x-0 hover:after:scale-x-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right: Customer Actions */}
          <div className="flex items-center space-x-1.5 sm:space-x-3 flex-shrink-0">
            {/* Search Input / Icon */}
            <div className="relative">
              {showSearchInput ? (
                <div className="flex items-center bg-brand-card border border-brand-border focus-within:border-brand-primary/60 focus-within:ring-2 focus-within:ring-brand-gold/30 rounded-full px-3 py-1.5 shadow-card transition-all duration-200">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search turmeric, almonds..."
                    className="w-32 sm:w-44 bg-transparent text-xs text-brand-text placeholder:text-brand-muted/70 outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setShowSearchInput(false);
                      onSearchChange('');
                    }}
                    className="text-brand-muted hover:text-brand-text ml-1 cursor-pointer transition-colors"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSearchInput(true)}
                  aria-label="Search spices"
                  className="p-2 text-brand-text hover:text-brand-primary hover:bg-brand-surface rounded-full transition-colors duration-200 cursor-pointer active:scale-95"
                >
                  <Search className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Customer Orders History Button */}
            {user && (
              <button
                type="button"
                onClick={onOpenOrders}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-brand-surface hover:bg-brand-border/70 text-brand-secondary transition-colors duration-200 cursor-pointer active:scale-[0.98]"
                title="View previous orders and reorder"
              >
                <Clock className="w-4 h-4 text-brand-gold-dark" />
                <span>My Orders</span>
                {customerOrdersCount > 0 && (
                  <span className="bg-brand-primary text-white text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                    {customerOrdersCount}
                  </span>
                )}
              </button>
            )}

            {/* Shopkeeper Account Button */}
            <div className="relative">
              {user ? (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="flex items-center gap-2 p-1.5 sm:px-3 sm:py-1.5 rounded-full bg-brand-card border border-brand-border hover:border-brand-primary/50 hover:shadow-card transition-all duration-200 text-left cursor-pointer active:scale-[0.98]"
                >
                  <div className="w-7 h-7 rounded-full bg-brand-primary text-brand-cream flex items-center justify-center font-bold text-xs">
                    {user.shopName
                      ? user.shopName.charAt(0)
                      : user.fullName
                      ? user.fullName.charAt(0)
                      : 'S'}
                  </div>
                  <div className="hidden md:block text-left">
                    <p className="text-xs font-bold text-brand-text leading-tight truncate max-w-[120px]">
                      {user.shopName || user.fullName}
                    </p>
                    <p className="text-[10px] text-brand-muted font-medium">
                      Retail Account
                    </p>
                  </div>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="flex items-center gap-1.5 p-2 sm:px-3.5 sm:py-2 text-xs font-bold rounded-full border border-brand-primary text-brand-primary hover:bg-brand-primary hover:text-white transition-all duration-200 cursor-pointer active:scale-[0.98]"
                  title="Shopkeeper Login"
                  aria-label="Shopkeeper Login"
                >
                  <User className="w-4 h-4" />
                  <span className="hidden sm:inline">Shop Login</span>
                </button>
              )}
            </div>

            {/* Shopping Cart Button */}
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative flex items-center justify-center p-2.5 bg-brand-primary text-brand-cream rounded-full hover:bg-brand-primary-light shadow-button hover:-translate-y-0.5 active:translate-y-0 active:scale-95 transition-all duration-200 group cursor-pointer"
              aria-label="Open Cart"
            >
              <ShoppingBag className="w-5 h-5 group-hover:scale-105 transition-transform duration-200" />
              {totalItems > 0 && (
                <span className="absolute -top-1 -right-1 bg-brand-gold text-brand-secondary font-black text-xs w-5 h-5 rounded-full flex items-center justify-center shadow-card tabular-nums">
                  {totalItems}
                </span>
              )}
            </button>

            {/* Mobile Hamburger Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden p-2 text-brand-text hover:text-brand-primary hover:bg-brand-surface rounded-lg transition-colors cursor-pointer active:scale-95"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Smooth Mobile Dropdown Drawer */}
      <div
        className={`lg:hidden grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
          mobileMenuOpen
            ? 'grid-rows-[1fr] opacity-100 border-t border-brand-border shadow-dropdown'
            : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        }`}
      >
        <div className="overflow-hidden bg-brand-card">
          <div className="px-4 pt-3 pb-6 space-y-3">
            <div className="pb-2 border-b border-brand-border/50 flex items-center justify-between">
              <BrandLogo variant="header" size="sm" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-brand-gold-dark bg-brand-surface px-2 py-0.5 rounded">
                Wholesale Store
              </span>
            </div>

            <div className="flex flex-col space-y-1">
              {NAV_ITEMS.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`text-left py-2.5 px-3 rounded-lg text-sm transition-colors duration-150 cursor-pointer ${
                    activeSection === item.id
                      ? 'bg-brand-surface text-brand-primary font-bold'
                      : 'text-brand-text font-semibold hover:bg-brand-surface'
                  }`}
                >
                  {item.mobileLabel}
                </button>
              ))}
            </div>

            <div className="pt-3 border-t border-brand-border/60 flex flex-col gap-2">
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenOrders();
                  }}
                  className="flex items-center justify-between py-2.5 px-3 bg-brand-surface rounded-lg text-xs font-semibold text-brand-secondary cursor-pointer hover:bg-brand-border/60 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-brand-gold-dark" />
                    <span>My Previous Orders</span>
                  </span>
                  <span className="bg-brand-primary text-white text-[10px] px-2 py-0.5 rounded-full font-bold">
                    {customerOrdersCount}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth();
                }}
                className="flex items-center gap-2 py-2.5 px-3 bg-brand-cream rounded-lg text-xs font-bold text-brand-text border border-brand-border hover:border-brand-primary/40 transition-colors cursor-pointer"
              >
                <Store className="w-4 h-4 text-brand-gold-dark" />
                <span>
                  {user
                    ? `Shop: ${user.shopName || user.fullName}`
                    : 'Shopkeeper Login / Register'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
