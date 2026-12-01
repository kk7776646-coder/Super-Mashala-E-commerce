import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CATEGORIES } from '../../data/categoriesData';

gsap.registerPlugin(ScrollTrigger);

export const CategorySection = ({ onSelectCategory, selectedCategory }) => {
  const sectionRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.cat-header-reveal', {
          y: 14,
          opacity: 0,
          duration: 0.55,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '.cat-header-reveal',
            start: 'top 88%',
            once: true,
          },
        });

        gsap.from('.cat-card-reveal', {
          y: 16,
          opacity: 0,
          duration: 0.5,
          stagger: 0.06,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '.cat-grid-reveal',
            start: 'top 86%',
            once: true,
          },
        });
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="py-14 bg-brand-cream border-b border-brand-border/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="cat-header-reveal text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-gold-dark mb-1.5">
            Carefully Curated Wholesale Range
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-brand-primary">
            Shop by Category
          </h2>
          <div className="w-16 h-0.5 bg-brand-gold mx-auto mt-3" />
        </div>

        {/* Category Circular Cards */}
        <div className="cat-grid-reveal grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8 justify-items-center max-w-4xl mx-auto">
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;

            return (
              <button
                type="button"
                key={cat.id}
                onClick={() => onSelectCategory(cat.id)}
                className="cat-card-reveal group flex flex-col items-center text-center focus-visible:outline-none w-full max-w-[180px] p-3 rounded-2xl transition-all duration-300 ease-out hover:-translate-y-1 hover:bg-brand-card hover:shadow-card-hover active:scale-[0.98] cursor-pointer"
              >
                {/* Circular image with gold frame */}
                <div
                  className={`relative w-28 h-28 sm:w-32 sm:h-32 rounded-full p-1.5 transition-all duration-300 ${
                    isSelected
                      ? 'ring-2 ring-brand-primary shadow-card-hover bg-brand-card'
                      : 'ring-1 ring-brand-gold/60 group-hover:ring-brand-primary group-hover:shadow-card'
                  }`}
                >
                  <div className="w-full h-full rounded-full overflow-hidden bg-brand-surface relative">
                    <img
                      src={cat.image}
                      alt={cat.name}
                      className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-brand-secondary/5 group-hover:bg-transparent transition-colors duration-300" />
                  </div>

                  {/* Active selection dot */}
                  {isSelected && (
                    <span className="absolute bottom-1 right-2 w-3.5 h-3.5 rounded-full bg-brand-primary border-2 border-brand-cream" />
                  )}
                </div>

                {/* Category Name & Count */}
                <div className="mt-3.5 space-y-0.5">
                  <h3
                    className={`text-sm sm:text-base font-serif font-bold transition-colors duration-200 ${
                      isSelected
                        ? 'text-brand-primary underline decoration-brand-gold decoration-2 underline-offset-4'
                        : 'text-brand-text group-hover:text-brand-primary'
                    }`}
                  >
                    {cat.name}
                  </h3>
                  <p className="text-[11px] text-brand-muted font-medium">
                    {cat.itemCount}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Quick Clear Filter if selected */}
        {selectedCategory && (
          <div className="mt-8 text-center">
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              className="text-xs font-semibold text-brand-primary hover:text-brand-primary-dark hover:bg-brand-surface transition-all duration-200 inline-flex items-center gap-1 bg-brand-card px-4 py-1.5 rounded-full border border-brand-border shadow-card active:scale-[0.98] cursor-pointer"
            >
              Showing filtered category. <u>Show All Categories</u>
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
