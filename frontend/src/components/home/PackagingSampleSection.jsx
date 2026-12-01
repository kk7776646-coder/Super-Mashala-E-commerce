import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Package, CheckCircle2, Phone } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

/**
 * Super Mashala & Dry Fruits — "How Your Order Is Packed" Section
 */
export const PackagingSampleSection = ({ onShopNow }) => {
  const sectionRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.pack-header-reveal', {
          y: 14,
          opacity: 0,
          duration: 0.5,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '.pack-header-reveal',
            start: 'top 88%',
            once: true,
          },
        });

        gsap.from('.pack-media-reveal', {
          y: 18,
          opacity: 0,
          duration: 0.6,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '.pack-media-reveal',
            start: 'top 85%',
            once: true,
          },
        });

        gsap.from('.pack-detail-reveal', {
          y: 14,
          opacity: 0,
          duration: 0.5,
          stagger: 0.08,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '.pack-detail-grid',
            start: 'top 86%',
            once: true,
          },
        });
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="py-16 sm:py-20 bg-brand-surface/65 border-b border-brand-border/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="pack-header-reveal text-center max-w-2xl mx-auto mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-brand-gold/15 text-brand-secondary text-xs font-bold uppercase tracking-wider mb-3">
            <Package className="w-3.5 h-3.5 text-brand-gold-dark" />
            <span>Real Wholesale Packaging</span>
          </div>

          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-brand-secondary mb-3">
            How Your Order Is Packed
          </h2>

          <p className="text-sm sm:text-base text-brand-muted leading-relaxed font-normal">
            Your selected spices are carefully packed in individual packets before delivery.
          </p>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center max-w-6xl mx-auto">
          {/* Left Column: Sample Packaging Photograph */}
          <div className="pack-media-reveal lg:col-span-6 flex justify-center">
            <div className="relative group bg-brand-card p-4 sm:p-5 rounded-3xl border border-brand-border shadow-card hover:shadow-card-hover transition-shadow duration-300 w-full max-w-xl">
              <div className="absolute top-7 left-7 z-10 bg-brand-primary text-brand-cream text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md shadow-button">
                Authentic Sample
              </div>

              <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-brand-cream flex items-center justify-center p-2 border border-brand-border/50">
                <img
                  src="/assets/products/packaging/sample.png"
                  alt="Super Mashala Actual Product Packaging Sample"
                  className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </div>

              <div className="pt-4 text-center">
                <span className="text-xs font-bold text-brand-secondary block">
                  Wholesale Retail Hanging Card &amp; Packet Range
                </span>
                <span className="text-[11px] text-brand-muted">
                  Authentic sealed pouches mounted on display cards for retail counters
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Packaging Details & Verification */}
          <div className="pack-detail-grid lg:col-span-6 space-y-6">
            <div className="pack-detail-reveal space-y-2">
              <span className="text-xs font-bold text-brand-gold-dark uppercase tracking-wider">
                Direct Packager Standard
              </span>
              <h3 className="font-serif text-2xl font-bold text-brand-secondary leading-snug">
                Clean, Counter-Ready Packaging for Retail Grocery Stores
              </h3>
              <p className="text-xs sm:text-sm text-brand-text/85 leading-relaxed">
                We personally prepare, weigh, and seal our products in transparent, food-grade pouches mounted on convenient hanging cards. Retail shopkeepers can hang them directly at counter displays for fast retail customer sales.
              </p>
            </div>

            <div className="pack-detail-reveal grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
              <div className="bg-brand-card p-4 rounded-xl border border-brand-border/80 shadow-card space-y-1.5">
                <div className="flex items-center gap-2 text-brand-primary font-bold text-xs">
                  <CheckCircle2 className="w-4 h-4 text-brand-gold-dark flex-shrink-0" />
                  <span>Transparent Visibility</span>
                </div>
                <p className="text-[11px] text-brand-muted leading-relaxed">
                  Clear pouches let you and your store customers inspect the natural texture, color, and aroma before purchase.
                </p>
              </div>

              <div className="bg-brand-card p-4 rounded-xl border border-brand-border/80 shadow-card space-y-1.5">
                <div className="flex items-center gap-2 text-brand-primary font-bold text-xs">
                  <CheckCircle2 className="w-4 h-4 text-brand-gold-dark flex-shrink-0" />
                  <span>Hanging Card Header</span>
                </div>
                <p className="text-[11px] text-brand-muted leading-relaxed">
                  White cardboard top with punch slot designed to hang on standard retail store clips and wire racks.
                </p>
              </div>

              <div className="bg-brand-card p-4 rounded-xl border border-brand-border/80 shadow-card space-y-1.5">
                <div className="flex items-center gap-2 text-brand-primary font-bold text-xs">
                  <CheckCircle2 className="w-4 h-4 text-brand-gold-dark flex-shrink-0" />
                  <span>Heat-Sealed Freshness</span>
                </div>
                <p className="text-[11px] text-brand-muted leading-relaxed">
                  Individually sealed portions protect against moisture, dust, and handling damage during market delivery.
                </p>
              </div>

              <div className="bg-brand-card p-4 rounded-xl border border-brand-border/80 shadow-card space-y-1.5">
                <div className="flex items-center gap-2 text-brand-primary font-bold text-xs">
                  <CheckCircle2 className="w-4 h-4 text-brand-gold-dark flex-shrink-0" />
                  <span>Fixed Packet Rates</span>
                </div>
                <p className="text-[11px] text-brand-muted leading-relaxed">
                  Standard 10 or 12 pieces per wholesale packet sold at fixed wholesale rates with no hidden fees.
                </p>
              </div>
            </div>

            <div className="pack-detail-reveal bg-brand-primary/5 border border-brand-gold/40 p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-brand-primary text-brand-cream flex items-center justify-center flex-shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-brand-secondary">
                    Wholesale Packaging Helpline
                  </p>
                  <p className="text-[11px] text-brand-muted">
                    Call or WhatsApp for custom wholesale requirements: <strong>+91 9527898176</strong>
                  </p>
                </div>
              </div>

              {onShopNow && (
                <button
                  type="button"
                  onClick={onShopNow}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-brand-primary text-brand-cream text-xs font-bold hover:bg-brand-primary-light hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all duration-200 shadow-button flex-shrink-0 cursor-pointer"
                >
                  Browse Catalogue
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default PackagingSampleSection;
