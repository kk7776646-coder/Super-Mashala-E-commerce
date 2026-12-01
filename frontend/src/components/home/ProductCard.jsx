import React, { useState } from 'react';
import { ShoppingBag, Plus, Minus, Check, Info, PackageCheck } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';

export const ProductCard = ({ product, onQuickView, onBuyNow, onRequireAuth }) => {
  const { addToCart, showToast } = useCart();
  const { user } = useAuth();

  const [quantity, setQuantity] = useState(1);
  const [isAdding, setIsAdding] = useState(false);

  const price = Number(product.packetPrice ?? product.price ?? 0);
  const stock = Number(product.stock ?? product.stock_quantity ?? 100);
  const pieces = product.piecesPerPacket;
  const isOutOfStock = stock <= 0;

  const handleIncrement = () => {
    if (quantity < stock) {
      setQuantity((prev) => prev + 1);
    }
  };

  const handleDecrement = () => {
    if (quantity > 1) {
      setQuantity((prev) => prev - 1);
    }
  };

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    if (!user) {
      showToast('Please log in first to add products to your cart.');
      if (onRequireAuth) onRequireAuth();
      return;
    }
    const added = addToCart(product, quantity);
    if (!added) return;
    setIsAdding(true);
    setTimeout(() => {
      setIsAdding(false);
    }, 700);
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;
    if (!user) {
      showToast('Please log in first to buy products.');
      if (onRequireAuth) onRequireAuth();
      return;
    }
    const added = addToCart(product, quantity);
    if (!added) return;
    if (onBuyNow) {
      onBuyNow(product, quantity);
    }
  };

  const lineTotal = quantity * price;

  return (
    <article className="group h-full bg-brand-card rounded-2xl border border-brand-border/80 shadow-card p-4 sm:p-5 flex flex-col justify-between hover:-translate-y-1 hover:shadow-card-hover hover:border-brand-gold/70 transition-all duration-300 ease-out relative">
      {/* Top Category / Info Line */}
      <div className="flex items-center justify-between w-full mb-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-brand-gold-dark bg-brand-gold/12 px-2.5 py-0.5 rounded-md">
          {product.categoryName || 'Spices'}
        </span>

        {onQuickView && (
          <button
            type="button"
            onClick={() => onQuickView(product)}
            className="text-brand-muted hover:text-brand-primary p-1.5 rounded-full hover:bg-brand-surface transition-colors duration-200 cursor-pointer active:scale-95"
            title="View Details"
            aria-label={`View details for ${product.name}`}
          >
            <Info className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Product Image */}
      <button
        type="button"
        onClick={() => onQuickView && onQuickView(product)}
        className="relative w-full aspect-square rounded-xl overflow-hidden bg-brand-cream p-2.5 mb-3.5 flex items-center justify-center border border-brand-border/60 cursor-pointer focus-visible:outline-none"
        aria-label={`Quick view ${product.name}`}
      >
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-contain rounded-lg transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          onError={(e) => {
            e.target.onerror = null;
            e.target.src = '/assets/icons/spice-icon.svg';
          }}
        />

        {isOutOfStock && (
          <div className="absolute inset-0 bg-brand-secondary/75 backdrop-blur-xs flex items-center justify-center p-2 rounded-lg">
            <span className="bg-red-600 text-white font-bold text-xs px-3 py-1 rounded-full uppercase tracking-wider">
              Out of Stock
            </span>
          </div>
        )}
      </button>

      {/* Product Information */}
      <div className="space-y-3 flex-1 flex flex-col justify-between">
        <div>
          <h3 className="font-sans text-base sm:text-lg font-bold text-brand-text leading-snug">
            <button
              type="button"
              onClick={() => onQuickView && onQuickView(product)}
              className="text-left hover:text-brand-primary transition-colors duration-200 cursor-pointer"
            >
              {product.name}
            </button>
          </h3>

          <p className="text-xs text-brand-muted line-clamp-1 mt-0.5">
            {product.shortDescription || 'Wholesale packet for retail store distribution.'}
          </p>
        </div>

        {/* Packet Configuration & Stock */}
        <div className="flex items-center justify-between text-xs min-h-[26px]">
          {pieces ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 text-amber-900 font-bold text-[11px] border border-amber-200">
              <PackageCheck className="w-3.5 h-3.5 text-amber-700" />
              <span>{pieces} Pieces / Packet</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-brand-surface text-brand-text font-medium text-[11px] border border-brand-border">
              <span>Standard Packet</span>
            </span>
          )}

          <div className="text-right">
            {isOutOfStock ? (
              <span className="text-[11px] font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded">
                Out of Stock
              </span>
            ) : stock <= 15 ? (
              <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                Only {stock} pkts left
              </span>
            ) : (
              <span className="text-[11px] font-semibold text-brand-success bg-emerald-50 px-2 py-0.5 rounded">
                Stock: {stock} pkts
              </span>
            )}
          </div>
        </div>

        {/* Fixed Wholesale Packet Price */}
        <div className="pt-2 border-t border-brand-border/70 flex items-baseline justify-between">
          <div>
            <span className="text-[11px] font-semibold text-brand-muted block">
              Wholesale Rate
            </span>
            <div className="flex items-baseline gap-1">
              <span className="price-tag font-sans font-bold text-2xl text-brand-primary tracking-normal tabular-nums">
                ₹{price.toFixed(2)}
              </span>
              <span className="text-xs font-semibold text-brand-muted">
                / Packet
              </span>
            </div>
          </div>

          {quantity > 1 && (
            <div className="text-right">
              <span className="text-[10px] text-brand-muted block">Order Subtotal</span>
              <span className="price-tag font-sans font-semibold text-xs text-brand-secondary tabular-nums">
                {quantity} × ₹{price} = ₹{lineTotal.toFixed(2)}
              </span>
            </div>
          )}
        </div>

        {/* Quantity Controls & Add to Cart / Buy Now */}
        <div className="pt-1 space-y-2">
          <div className="flex items-center gap-1.5">
            <div className="flex items-center border border-brand-border rounded-xl bg-white overflow-hidden">
              <button
                type="button"
                onClick={handleDecrement}
                disabled={quantity <= 1 || isOutOfStock}
                className="px-2 py-2 hover:bg-brand-surface text-brand-text disabled:opacity-40 transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed active:bg-brand-border/40"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-6 text-center text-xs font-bold font-mono text-brand-text tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={handleIncrement}
                disabled={isOutOfStock || quantity >= stock}
                className="px-2 py-2 hover:bg-brand-surface text-brand-text disabled:opacity-40 transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed active:bg-brand-border/40"
                aria-label="Increase quantity"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={isOutOfStock}
              className={`py-2 px-2.5 rounded-xl text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 transition-all duration-200 ${
                isOutOfStock
                  ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  : isAdding
                  ? 'bg-brand-success text-white shadow-button cursor-pointer'
                  : 'bg-white hover:bg-brand-surface text-brand-text border border-brand-border hover:border-brand-primary/40 active:scale-[0.97] cursor-pointer'
              }`}
              title="Add to wholesale cart"
            >
              {isAdding ? (
                <>
                  <Check className="w-3.5 h-3.5 text-white" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-3.5 h-3.5 text-brand-gold-dark" />
                  <span>Cart</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleBuyNow}
              disabled={isOutOfStock}
              className={`flex-1 py-2 px-2.5 rounded-xl text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 transition-all duration-200 ${
                isOutOfStock
                  ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  : 'bg-brand-primary text-white hover:bg-brand-primary-light shadow-button hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] cursor-pointer'
              }`}
            >
              <span>Buy Now</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
