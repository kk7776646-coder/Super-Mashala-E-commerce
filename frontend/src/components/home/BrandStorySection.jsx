import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Store, RefreshCw, IndianRupee, Truck, ShieldCheck, HeartHandshake } from 'lucide-react';
import { BRAND_ASSETS } from '../../constants/productImages';

gsap.registerPlugin(ScrollTrigger);

export const BrandStorySection = ({ onShopNow }) => {
  const sectionRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.story-media-reveal', {
          y: 16,
          opacity: 0,
          duration: 0.6,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '.story-media-reveal',
            start: 'top 85%',
            once: true,
          },
        });

        gsap.from('.story-text-reveal', {
          y: 14,
          opacity: 0,
          duration: 0.55,
          stagger: 0.08,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '.story-text-col',
            start: 'top 85%',
            once: true,
          },
        });

        gsap.from('.benefit-card-reveal', {
          y: 14,
          opacity: 0,
          duration: 0.45,
          stagger: 0.06,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '.benefits-grid-reveal',
            start: 'top 88%',
            once: true,
          },
        });
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} id="story-section" className="py-20 bg-brand-cream overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Story Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left: Authentic Visual */}
          <div className="story-media-reveal lg:col-span-5 relative">
            <div className="relative rounded-3xl overflow-hidden shadow-card-hover border border-brand-gold/40">
              <img
                src={BRAND_ASSETS.aboutStory}
                alt="Super Mashala Packaging and Quality Process"
                className="w-full h-full object-cover aspect-[4/5]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-brand-secondary/85 via-transparent to-transparent" />

              <div className="absolute bottom-6 left-6 right-6 text-brand-cream">
                <span className="text-xs uppercase font-bold tracking-widest text-brand-gold block mb-1">
                  Local Packaging Craft
                </span>
                <p className="font-serif text-lg font-bold">
                  &ldquo;From whole raw harvest to sealed shelf-ready packets.&rdquo;
                </p>
                <p className="text-xs text-brand-cream/75 mt-1">
                  Hand-inspected, cleaned and freshly ground for regional shops.
                </p>
              </div>
            </div>

            <div className="absolute -bottom-6 -right-6 hidden sm:block bg-brand-card p-4 rounded-2xl border border-brand-gold/50 shadow-card max-w-[200px]">
              <p className="font-serif text-2xl font-bold text-brand-primary">100%</p>
              <p className="text-xs font-semibold text-brand-secondary">Authentic Ingredients</p>
              <p className="text-[10px] text-brand-muted">No added starch or synthetic color</p>
            </div>
          </div>

          {/* Right: Authentic Narrative */}
          <div className="story-text-col lg:col-span-7 space-y-6">
            <div className="story-text-reveal space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-brand-gold-dark">
                <HeartHandshake className="w-4 h-4 text-brand-gold" />
                <span>Our Roots &amp; Commitment</span>
              </div>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-brand-primary leading-tight">
                Authentic Spices, Personally Prepared for Local Retailers.
              </h2>
            </div>

            <p className="story-text-reveal text-sm sm:text-base text-brand-text/90 leading-relaxed font-normal">
              <strong>SUPER MASHALA &amp; DRY FRUITS</strong> was born out of a genuine dedication to quality and craftsmanship. Rather than relying on industrial middlemen, I personally select, clean, roast, grind and package spices and dry fruits.
            </p>

            <p className="story-text-reveal text-sm sm:text-base text-brand-text/90 leading-relaxed font-normal">
              For years, local retail shopkeepers have trusted our aroma, vibrant color and consistent freshness. With this digital platform, shopkeepers can easily browse fixed wholesale prices, select custom packet sizes (100g, 250g, 500g, 1kg), and place wholesale restock orders in seconds with direct local supply.
            </p>

            <div className="story-text-reveal grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="bg-brand-card p-3.5 rounded-xl border border-brand-border shadow-card flex items-start gap-3">
                <Store className="w-5 h-5 text-brand-primary flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-brand-secondary">Built for Retail Shops</h4>
                  <p className="text-[11px] text-brand-muted">Standardized packet weights that sell fast on your grocery counter.</p>
                </div>
              </div>

              <div className="bg-brand-card p-3.5 rounded-xl border border-brand-border shadow-card flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-brand-primary flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-brand-secondary">Zero Compromise on Purity</h4>
                  <p className="text-[11px] text-brand-muted">Pure Salem turmeric, authentic Byadgi chillies &amp; clean dry fruits.</p>
                </div>
              </div>
            </div>

            <div className="story-text-reveal pt-2">
              <button
                type="button"
                onClick={onShopNow}
                className="px-6 py-3 bg-brand-primary hover:bg-brand-primary-light hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] text-brand-cream text-xs font-bold uppercase tracking-wider rounded-xl transition-all duration-200 shadow-button cursor-pointer"
              >
                Order For Your Store Today
              </button>
            </div>
          </div>
        </div>

        {/* Customer Benefits Section */}
        <div className="pt-10 border-t border-brand-border/70">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-gold-dark mb-1">
              Shopkeeper Convenience
            </p>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold text-brand-secondary">
              Direct Benefits for Your Retail Business
            </h3>
          </div>

          <div className="benefits-grid-reveal grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="benefit-card-reveal bg-brand-card p-6 rounded-2xl border border-brand-border/80 shadow-card hover:-translate-y-0.5 hover:shadow-card-hover hover:border-brand-gold/70 transition-all duration-300">
              <div className="w-10 h-10 rounded-xl bg-brand-primary/10 text-brand-primary flex items-center justify-center mb-4">
                <Store className="w-5 h-5" />
              </div>
              <h4 className="font-serif text-base font-bold text-brand-secondary mb-1.5">
                Easy Online Ordering
              </h4>
              <p className="text-xs text-brand-muted leading-relaxed">
                Order anytime from your smartphone without waiting for sales agents to physically visit.
              </p>
            </div>

            <div className="benefit-card-reveal bg-brand-card p-6 rounded-2xl border border-brand-border/80 shadow-card hover:-translate-y-0.5 hover:shadow-card-hover hover:border-brand-gold/70 transition-all duration-300">
              <div className="w-10 h-10 rounded-xl bg-brand-primary/10 text-brand-primary flex items-center justify-center mb-4">
                <RefreshCw className="w-5 h-5" />
              </div>
              <h4 className="font-serif text-base font-bold text-brand-secondary mb-1.5">
                1-Click Repeat Orders
              </h4>
              <p className="text-xs text-brand-muted leading-relaxed">
                Reorder your weekly turmeric, chilli and almond supplies with a single click from order history.
              </p>
            </div>

            <div className="benefit-card-reveal bg-brand-card p-6 rounded-2xl border border-brand-border/80 shadow-card hover:-translate-y-0.5 hover:shadow-card-hover hover:border-brand-gold/70 transition-all duration-300">
              <div className="w-10 h-10 rounded-xl bg-brand-primary/10 text-brand-primary flex items-center justify-center mb-4">
                <IndianRupee className="w-5 h-5" />
              </div>
              <h4 className="font-serif text-base font-bold text-brand-secondary mb-1.5">
                Transparent Fixed Pricing
              </h4>
              <p className="text-xs text-brand-muted leading-relaxed">
                No hidden charges or price fluctuations. Clean, fixed wholesale rates with Cash and UPI.
              </p>
            </div>

            <div className="benefit-card-reveal bg-brand-card p-6 rounded-2xl border border-brand-border/80 shadow-card hover:-translate-y-0.5 hover:shadow-card-hover hover:border-brand-gold/70 transition-all duration-300">
              <div className="w-10 h-10 rounded-xl bg-brand-primary/10 text-brand-primary flex items-center justify-center mb-4">
                <Truck className="w-5 h-5" />
              </div>
              <h4 className="font-serif text-base font-bold text-brand-secondary mb-1.5">
                Direct Local Supply
              </h4>
              <p className="text-xs text-brand-muted leading-relaxed">
                Delivered personally by the business owner directly to your retail counter in Ulhasnagar, Thane, Mumbai &amp; surrounding areas.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
