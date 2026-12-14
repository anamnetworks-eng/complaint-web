import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, ShieldCheck, Truck } from 'lucide-react';
import { PublicLayout } from '../../components/PublicLayout';
import { ProductVisual } from '../../components/ProductVisual';
import { fetchProductById } from '../../services/firestoreService';
import { formatINR } from '../../lib/formatters';
import { useCart } from '../../context/CartContext';
import type { Product } from '../../types/models';

export const ProductDetailsPage: React.FC = () => {
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  const { addItem, setIsDrawerOpen } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (!productId) return;
    setLoading(true);
    fetchProductById(productId).then((res) => {
      setProduct(res);
      setLoading(false);
    });
  }, [productId]);

  if (loading) {
    return (
      <PublicLayout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
          <div className="h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </PublicLayout>
    );
  }

  if (!product) {
    return (
      <PublicLayout>
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
          <h1 className="text-2xl font-bold text-[#0B1B3A]">Product not found</h1>
          <p className="mt-2 text-sm text-slate-600">
            This hardware SKU may have been archived or removed from the catalog.
          </p>
          <Link
            to="/shop"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#0B1B3A] px-5 py-2.5 text-sm font-semibold text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Hardware Store
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const outOfStock = product.stockQty <= 0 || product.status === 'out_of_stock';
  const gstAmount = Math.round((product.priceInr * product.gstPercent) / 100);

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <Link
          to="/shop"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0891B2] mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Hardware Store
        </Link>

        {/* Contiguous Purchase Module */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6 lg:sticky lg:top-24">
            <div className="aspect-[4/3] bg-white border border-slate-200 rounded-xl overflow-hidden">
              <ProductVisual
                imageUrl={product.imageUrl}
                visualType={product.visualType}
                name={product.name}
                className="w-full h-full"
              />
            </div>
          </div>

          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div>
              <p className="text-xs text-slate-500">
                {product.brand} · {product.categoryName} · SKU <span className="font-mono">{product.sku}</span>
              </p>
              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#0B1B3A]">
                {product.name}
              </h1>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                {product.description || product.shortDescription}
              </p>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-bold text-[#0B1B3A] tabular-nums">
                  {formatINR(product.priceInr)}
                </span>
                {product.mrpInr && product.mrpInr > product.priceInr && (
                  <span className="text-sm text-slate-400 line-through tabular-nums">
                    MRP {formatINR(product.mrpInr)}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                + {product.gstPercent}% GST ({formatINR(gstAmount)}) ={' '}
                <strong className="text-slate-900">{formatINR(product.priceInr + gstAmount)} incl. tax</strong> per {product.unit || 'unit'}
              </p>
              <p className="mt-2 text-xs font-medium">
                Availability:{' '}
                <span className={outOfStock ? 'text-red-700' : 'text-emerald-700'}>
                  {outOfStock ? 'Out of Stock' : `${product.stockQty} units ready for dispatch / store pickup`}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <div className="inline-flex items-center border border-slate-300 rounded-lg">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-3 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 text-sm font-semibold tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(product.stockQty || 10, q + 1))}
                  aria-label="Increase quantity"
                  className="p-3 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => addItem(product, qty)}
                className="flex-1 rounded-lg bg-[#0891B2] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0E7490] disabled:bg-slate-200 disabled:text-slate-500 transition-colors cursor-pointer"
              >
                {outOfStock ? 'Currently Out of Stock' : 'Add to Cart'}
              </button>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  addItem(product, qty);
                  setIsDrawerOpen(false);
                  navigate('/customer/checkout');
                }}
                className="rounded-lg bg-[#0B1B3A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#132954] disabled:bg-slate-200 disabled:text-slate-500 transition-colors cursor-pointer"
              >
                Buy Now
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-slate-100 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#0891B2] shrink-0" />
                <span>Local courier delivery or Indiranagar store pickup</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0891B2] shrink-0" />
                <span>{product.warrantyMonths || 12}-month manufacturer warranty</span>
              </div>
            </div>

            {product.specs && product.specs.length > 0 && (
              <div className="pt-4 border-t border-slate-100">
                <h2 className="text-sm font-semibold text-slate-900 mb-3">Technical Specifications</h2>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                  {product.specs.map((spec) => (
                    <div key={spec.label} className="flex justify-between gap-4 px-4 py-2.5 text-xs">
                      <span className="text-slate-500">{spec.label}</span>
                      <span className="font-medium text-slate-900 text-right">{spec.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
};
