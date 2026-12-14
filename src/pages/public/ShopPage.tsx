import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ShoppingBag } from 'lucide-react';
import { PublicLayout } from '../../components/PublicLayout';
import { ProductVisual } from '../../components/ProductVisual';
import { fetchProductCategories, fetchProducts } from '../../services/firestoreService';
import { formatINR } from '../../lib/formatters';
import { useCart } from '../../context/CartContext';
import type { Product, ProductCategory } from '../../types/models';

export const ShopPage: React.FC = () => {
  const { addItem, itemCount, setIsDrawerOpen } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchProducts(), fetchProductCategories()]).then(([pRes, cRes]) => {
      setProducts(pRes.items.filter((p) => p.status !== 'draft' && p.status !== 'discontinued'));
      setCategories(cRes.items.filter((c) => c.isActive));
      setLoading(false);
    });
  }, []);

  const brands = useMemo(() => {
    return Array.from(new Set(products.map((p) => p.brand))).sort();
  }, [products]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (selectedBrand !== 'all' && p.brand !== selectedBrand) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.brand} ${p.categoryName} ${p.shortDescription || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.priceInr - b.priceInr);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.priceInr - a.priceInr);
    }
    return [...list].sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)));
  }, [products, selectedCategory, selectedBrand, searchQuery, sortBy]);

  return (
    <PublicLayout>
      {/* Shop Toolbar Header */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1B3A]">
                CCTV &amp; Networking Hardware Store
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Cameras, DVRs, NVRs, surveillance drives, Cat6 cables, PoE switches, racks, and accessories · Delivery or Bengaluru store pickup
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1B3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#132954] transition-colors self-start md:self-auto whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 text-cyan-400" />
              <span>View Cart</span>
              <span className="font-mono tabular-nums text-cyan-300">({itemCount})</span>
            </button>
          </div>

          <div className="mt-6 flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search cameras, NVR, Cat6, SKU, or brand..."
                className="w-full rounded-lg border border-slate-300 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#0891B2]"
              />
            </div>
            <select
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              aria-label="Filter by brand"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0891B2]"
            >
              <option value="all">All Brands</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')}
              aria-label="Sort products"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0891B2]"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                selectedCategory === 'all'
                  ? 'bg-[#0B1B3A] text-white border-[#0B1B3A]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id!)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  selectedCategory === cat.id
                    ? 'bg-[#0B1B3A] text-white border-[#0B1B3A]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Catalog Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-80 rounded-xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <p className="text-base font-semibold text-slate-900">No matching products found</p>
            <p className="mt-1 text-sm text-slate-600">Try clearing your search or selecting All Categories.</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSelectedBrand('all');
                setSearchQuery('');
              }}
              className="mt-4 rounded-lg bg-[#0B1B3A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((product) => {
              const outOfStock = product.stockQty <= 0 || product.status === 'out_of_stock';
              return (
                <div
                  key={product.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  <Link
                    to={`/shop/${product.id}`}
                    className="block aspect-[4/3] bg-slate-100 overflow-hidden"
                  >
                    <ProductVisual
                      imageUrl={product.imageUrl}
                      visualType={product.visualType}
                      name={product.name}
                      className="w-full h-full hover:scale-[1.02] transition-transform duration-200"
                    />
                  </Link>
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span>{product.brand} · {product.categoryName}</span>
                        <span className="font-mono">{product.sku}</span>
                      </div>
                      <Link
                        to={`/shop/${product.id}`}
                        className="mt-1.5 block text-base font-semibold text-slate-900 hover:text-[#0891B2]"
                      >
                        {product.name}
                      </Link>
                      {product.shortDescription && (
                        <p className="mt-1.5 text-xs text-slate-600 line-clamp-2">
                          {product.shortDescription}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-lg font-bold text-[#0B1B3A] tabular-nums">
                            {formatINR(product.priceInr)}
                          </span>
                          {product.mrpInr && product.mrpInr > product.priceInr && (
                            <span className="text-xs text-slate-400 line-through tabular-nums">
                              {formatINR(product.mrpInr)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          +{product.gstPercent}% GST ·{' '}
                          <span className={outOfStock ? 'text-red-700 font-medium' : 'text-emerald-700'}>
                            {outOfStock ? 'Out of Stock' : `${product.stockQty} in stock`}
                          </span>
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => addItem(product, 1)}
                        className="rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E7490] disabled:bg-slate-200 disabled:text-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {outOfStock ? 'Unavailable' : 'Add to Cart'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </PublicLayout>
  );
};
