import React from 'react';
import { Link } from 'react-router-dom';
import { X, Minus, Plus, Trash2, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatINR } from '../lib/formatters';
import { ProductVisual } from './ProductVisual';

export const CartDrawer: React.FC = () => {
  const { items, subtotalInr, gstTotalInr, isDrawerOpen, setIsDrawerOpen, updateQuantity, removeItem } =
    useCart();

  if (!isDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50">
      <div className="w-full max-w-md bg-white h-full flex flex-col border-l border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#0891B2]" />
            <h2 className="text-lg font-semibold text-slate-900">Hardware Cart</h2>
          </div>
          <button
            type="button"
            onClick={() => setIsDrawerOpen(false)}
            aria-label="Close cart"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm text-slate-600 mb-4">Your hardware cart is currently empty.</p>
              <Link
                to="/shop"
                onClick={() => setIsDrawerOpen(false)}
                className="inline-flex items-center justify-center rounded-lg bg-[#0B1B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#132954]"
              >
                Browse Hardware Catalog
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.productId}
                className="flex gap-4 pb-4 border-b border-slate-100 last:border-b-0"
              >
                <div className="w-20 h-20 rounded-lg border border-slate-200 overflow-hidden shrink-0 bg-slate-50">
                  <ProductVisual
                    imageUrl={item.imageUrl}
                    visualType={item.visualType}
                    name={item.name}
                    className="w-full h-full"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-500">{item.brand} · {item.sku}</p>
                  <p className="text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                  <p className="text-sm font-medium text-[#0B1B3A] tabular-nums mt-0.5">
                    {formatINR(item.priceInr)} <span className="text-xs text-slate-500">+ {item.gstPercent}% GST</span>
                  </p>
                  <div className="mt-2.5 flex items-center justify-between">
                    <div className="inline-flex items-center border border-slate-200 rounded-lg">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-medium tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                        aria-label="Increase quantity"
                        className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.productId)}
                      aria-label="Remove item"
                      className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-slate-200 px-6 py-5 bg-slate-50 space-y-3">
            <div className="flex justify-between text-sm text-slate-600">
              <span>Taxable Subtotal</span>
              <span className="tabular-nums font-medium text-slate-900">{formatINR(subtotalInr)}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-600">
              <span>Estimated GST (18%)</span>
              <span className="tabular-nums font-medium text-slate-900">{formatINR(gstTotalInr)}</span>
            </div>
            <div className="flex justify-between text-base font-semibold text-slate-900 pt-2 border-t border-slate-200">
              <span>Estimated Total</span>
              <span className="tabular-nums">{formatINR(subtotalInr + gstTotalInr)}</span>
            </div>
            <Link
              to="/customer/checkout"
              onClick={() => setIsDrawerOpen(false)}
              className="mt-2 block w-full text-center rounded-lg bg-[#0891B2] py-3 text-sm font-semibold text-white hover:bg-[#0E7490] transition-colors"
            >
              Proceed to Checkout
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
