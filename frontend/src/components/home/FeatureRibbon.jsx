import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Sparkles,
  PackageCheck,
  Truck,
  ShieldCheck,
  Scale,
} from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

export const FeatureRibbon = () => {
  const sectionRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.feature-header-reveal', {
          y: 14,
          opacity: 0,
          duration: 0.5,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '.feature-header-reveal',
            start: 'top 88%',
            once: true,
          },
        });

        gsap.from('.feature-card-reveal', {
          y: 14,
          opacity: 0,
          duration: 0.45,
          stagger: 0.06,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '.feature-grid-reveal',
            start: 'top 88%',
            once: true,
          },
        });
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const features = [
    {
      icon: Sparkles,
      title: 'Quality Products',
      desc: 'Pure spices stone-ground with preserved natural essential oils.',
    },
    {
      icon: PackageCheck,
      title: 'Freshly Packed',
      desc: 'Packed in small batches right before local delivery.',
    },
    {
      icon: Scale,
      title: 'Carefully Selected',
      desc: 'Stemless chillies, Salem turmeric & bold almonds only.',
    },
    {
      icon: Truck,
      title: 'Reliable Local Delivery',
      desc: 'Direct supply by business owner to your store shelf.',
    },
    {
      icon: ShieldCheck,
      title: 'Consistent Packaging',
      desc: 'High barrier food-grade packets from 100g to 1kg.',
    },
  ];

  return (
    <section ref={sectionRef} className="py-14 bg-brand-surface border-y border-brand-border/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="feature-header-reveal text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-gold-dark mb-1">
            The Wholesale Advantage
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-brand-secondary">
            Why Retailers Choose Super Mashala?
          </h2>
          <div className="w-12 h-0.5 bg-brand-gold mx-auto mt-2" />
        </div>

        <div className="feature-grid-reveal grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
          {features.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="feature-card-reveal bg-brand-card p-5 rounded-2xl border border-brand-border/80 shadow-card hover:-translate-y-0.5 hover:shadow-card-hover hover:border-brand-gold/70 transition-all duration-300 flex flex-col items-center text-center group"
              >
                <div className="w-12 h-12 rounded-xl bg-brand-cream border border-brand-gold/40 flex items-center justify-center text-brand-primary group-hover:bg-brand-primary group-hover:text-brand-cream transition-colors duration-300 mb-3.5">
                  <Icon className="w-6 h-6 stroke-[1.8]" />
                </div>
                <h3 className="font-serif text-sm font-bold text-brand-secondary group-hover:text-brand-primary transition-colors duration-200 mb-1">
                  {item.title}
                </h3>
                <p className="text-xs text-brand-muted leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
