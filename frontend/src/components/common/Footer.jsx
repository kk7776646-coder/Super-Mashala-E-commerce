import React from 'react';
import { Phone, Mail, MapPin, Sparkles, Heart, Lock } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export const Footer = ({ onNavigate, onOpenAdminLogin }) => {
  return (
    <footer id="contact-section" className="bg-brand-secondary text-brand-cream border-t border-brand-gold/30 pt-16 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Main Footer Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-10">
          {/* Col 1 & 2: Brand Identity */}
          <div className="lg:col-span-2 space-y-4">
            <BrandLogo variant="footer" size="lg" />

            <p className="text-xs sm:text-sm text-brand-cream/80 leading-relaxed max-w-sm font-normal">
              Direct B2B wholesale ordering platform for retail grocery shopkeepers. Hand-prepared, freshly stone-milled spices and premium dry fruits supplied personally to your shop counter.
            </p>

            <div className="flex items-center gap-2 pt-1 text-xs text-brand-gold font-medium">
              <Sparkles className="w-4 h-4 text-brand-gold" />
              <span>Strictly Cash on Delivery • Transparent Fixed Rates</span>
            </div>
          </div>

          {/* Col 3: Product Categories */}
          <div className="space-y-3">
            <h4 className="font-sans text-sm font-bold text-brand-gold uppercase tracking-wider">
              Product Categories
            </h4>
            <ul className="space-y-2 text-xs text-brand-cream/80">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('masala')}
                  className="hover:text-brand-gold transition-colors duration-200 cursor-pointer"
                >
                  Pure Masala Powder
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="hover:text-brand-gold transition-colors duration-200 cursor-pointer"
                >
                  Whole Spices (Khada Masala)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('masala')}
                  className="hover:text-brand-gold transition-colors duration-200 cursor-pointer"
                >
                  Royal Blended Masala
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('dry-fruits')}
                  className="hover:text-brand-gold transition-colors duration-200 cursor-pointer"
                >
                  Dry Fruits (Badam, Kaju, Pista)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="hover:text-brand-gold transition-colors duration-200 cursor-pointer"
                >
                  Specialty Pantry Selections
                </button>
              </li>
            </ul>
          </div>

          {/* Col 4: Quick Navigation & Discreet Admin Access */}
          <div className="space-y-3">
            <h4 className="font-sans text-sm font-bold text-brand-gold uppercase tracking-wider">
              Quick Links
            </h4>
            <ul className="space-y-2 text-xs text-brand-cream/80">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-brand-gold transition-colors duration-200 cursor-pointer"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="hover:text-brand-gold transition-colors duration-200 cursor-pointer"
                >
                  All Wholesale Products
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('story')}
                  className="hover:text-brand-gold transition-colors duration-200 cursor-pointer"
                >
                  About Our Brand
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="hover:text-brand-gold transition-colors duration-200 cursor-pointer"
                >
                  Customer Support
                </button>
              </li>
              <li className="pt-3">
                <div className="relative inline-flex group rounded-xl p-[1.5px] rgb-glow-gradient shadow-sm transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98]">
                  {/* Soft ambient RGB backlight glow */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-1 rounded-2xl rgb-glow-gradient opacity-55 blur-md group-hover:opacity-90 transition-opacity duration-300"
                  />
                  <button
                    type="button"
                    onClick={onOpenAdminLogin}
                    className="relative z-10 inline-flex items-center gap-2 px-4 py-2 rounded-[10.5px] bg-brand-secondary hover:bg-[#412219] text-brand-cream text-xs font-semibold tracking-wide transition-colors duration-200 cursor-pointer"
                    title="Owner & Admin Portal Login"
                  >
                    <Lock className="w-3.5 h-3.5 text-brand-gold" />
                    <span>Owner Login</span>
                  </button>
                </div>
              </li>
            </ul>
          </div>

          {/* Col 5: Wholesale Contact */}
          <div className="space-y-3">
            <h4 className="font-sans text-sm font-bold text-brand-gold uppercase tracking-wider">
              Shopkeeper Helpdesk
            </h4>
            <ul className="space-y-2.5 text-xs text-brand-cream/80">
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-brand-gold flex-shrink-0" />
                <a href="tel:9527898176" className="hover:text-brand-gold transition-colors duration-200 font-bold text-brand-cream">
                  +91 9527898176
                </a>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-brand-gold flex-shrink-0 mt-0.5" />
                <span>
                  Wholesale Packaging Center,<br />
                  Ulhasnagar-05, Thane, Mumbai, Maharashtra, Pin Code 421005
                </span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-brand-gold flex-shrink-0" />
                <span>orders@supermashala.com</span>
              </li>
              <li className="pt-2 text-[11px] text-brand-cream/85">
                Operating Hours: 8:00 AM – 8:00 PM (Mon - Sat)
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-brand-border/20 flex flex-col sm:flex-row items-center justify-between text-xs text-brand-cream/85 gap-4">
          <p>© {new Date().getFullYear()} SUPER MASHALA &amp; DRY FRUITS. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <p className="flex items-center gap-1">
              <span>Packed fresh with</span>
              <Heart className="w-3.5 h-3.5 text-brand-gold fill-brand-gold" />
              <span>in India</span>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};
