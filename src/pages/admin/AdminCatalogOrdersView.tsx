import React, { useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { StatusText } from '../../components/StatusText';
import { formatDateTimeIST, formatINR } from '../../lib/formatters';
import {
  adminAdjustProductStock,
  adminFulfilOrderWithStockDeduction,
  uploadPortalFile,
} from '../../services/firestoreService';
import type {
  InventoryTransaction,
  Order,
  Product,
  ProductCategory,
} from '../../types/models';

export const AdminCatalogOrdersView: React.FC<{
  adminUid: string;
  adminEmail: string;
  products: Product[];
  categories: ProductCategory[];
  orders: Order[];
  inventoryTxs: InventoryTransaction[];
}> = ({ adminUid, adminEmail, products, categories, orders, inventoryTxs }) => {
  const [tab, setTab] = useState<'products' | 'orders' | 'stock'>('products');
  const [showProductForm, setShowProductForm] = useState(false);

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat-cctv-cameras');
  const [priceInr, setPriceInr] = useState('');
  const [mrpInr, setMrpInr] = useState('');
  const [gstPercent, setGstPercent] = useState('18');
  const [stockQty, setStockQty] = useState('10');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [shortDescription, setShortDescription] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const [stockDeltaByProduct, setStockDeltaByProduct] = useState<Record<string, string>>({});

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      const cat = categories.find((c) => c.id === categoryId);
      const docRef = await addDoc(collection(db, 'products'), {
        sku: sku.trim().toUpperCase(),
        name: name.trim(),
        categoryId,
        categoryName: cat?.name || 'Hardware',
        brand: brand.trim(),
        shortDescription: shortDescription.trim(),
        description: shortDescription.trim(),
        priceInr: Number(priceInr),
        mrpInr: mrpInr ? Number(mrpInr) : Number(priceInr),
        gstPercent: Number(gstPercent),
        stockQty: Number(stockQty),
        lowStockThreshold: Number(lowStockThreshold),
        unit: 'Unit',
        status: Number(stockQty) > 0 ? 'active' : 'out_of_stock',
        isFeatured: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: adminUid,
        updatedBy: adminUid,
      });

      if (imageFile) {
        const url = await uploadPortalFile(`products/${docRef.id}/${Date.now()}_${imageFile.name}`, imageFile);
        await updateDoc(doc(db, 'products', docRef.id), {
          imageUrl: url,
          updatedAt: serverTimestamp(),
          updatedBy: adminUid,
        });
      }

      setNotice(`Product ${sku.toUpperCase()} added to catalog.`);
      setShowProductForm(false);
      setSku('');
      setName('');
      setBrand('');
      setPriceInr('');
      setShortDescription('');
      setImageFile(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">
          Catalog, Inventory &amp; Order Fulfilment
        </h1>
        <div className="inline-flex p-1 bg-slate-200/70 rounded-lg gap-1">
          {[
            { id: 'products', label: `Products (${products.length})` },
            { id: 'orders', label: `Orders (${orders.length})` },
            { id: 'stock', label: `Stock Ledger (${inventoryTxs.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                tab === t.id ? 'bg-white text-[#0B1B3A] shadow-sm' : 'text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-xs text-cyan-950">
          {notice}
        </div>
      )}

      {tab === 'products' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowProductForm(!showProductForm)}
              className="rounded-lg bg-[#0B1B3A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {showProductForm ? 'Close Form' : 'Add New Product'}
            </button>
          </div>

          {showProductForm && (
            <form
              onSubmit={handleCreateProduct}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <h2 className="text-base font-semibold text-[#0B1B3A]">New Hardware SKU</h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="SKU (e.g. ANM-CAM-8MP)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Product Name"
                  className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Brand (Hikvision, TP-Link)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  required
                  min={0}
                  value={priceInr}
                  onChange={(e) => setPriceInr(e.target.value)}
                  placeholder="Price ₹"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  value={gstPercent}
                  onChange={(e) => setGstPercent(e.target.value)}
                  placeholder="GST %"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
                <input
                  type="number"
                  required
                  min={0}
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  placeholder="Opening Stock"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  placeholder="Short product summary"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  className="text-xs text-slate-600 self-center"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#0891B2] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Product'}
              </button>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">SKU &amp; Product</th>
                  <th className="py-3 px-4 font-semibold">Category</th>
                  <th className="py-3 px-4 font-semibold text-right">Price (₹)</th>
                  <th className="py-3 px-4 font-semibold text-right">Stock</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Quick Stock Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => {
                  const isLow = p.stockQty <= p.lowStockThreshold;
                  return (
                    <tr key={p.id}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{p.name}</p>
                        <p className="text-xs font-mono text-slate-500">
                          {p.sku} · {p.brand}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{p.categoryName}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium">
                        {formatINR(p.priceInr)} <span className="text-xs text-slate-400">+{p.gstPercent}%</span>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold">
                        <span className={isLow ? 'text-red-700' : 'text-slate-900'}>
                          {p.stockQty}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <StatusText status={p.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        <input
                          type="number"
                          placeholder="+/- qty"
                          value={stockDeltaByProduct[p.id!] || ''}
                          onChange={(e) =>
                            setStockDeltaByProduct((prev) => ({
                              ...prev,
                              [p.id!]: e.target.value,
                            }))
                          }
                          className="w-20 rounded border border-slate-300 px-2 py-1 text-xs tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const delta = Number(stockDeltaByProduct[p.id!] || 0);
                            if (!delta) return;
                            await adminAdjustProductStock({
                              adminUid,
                              adminEmail,
                              product: p,
                              changeQty: delta,
                              reason: delta > 0 ? 'purchase_restock' : 'adjustment',
                              notes: 'Admin quick stock adjustment',
                            });
                            setStockDeltaByProduct((prev) => ({ ...prev, [p.id!]: '' }));
                            setNotice(`Adjusted stock for ${p.sku}.`);
                          }}
                          className="rounded bg-[#0B1B3A] px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                        >
                          Apply
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {orders.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">No customer orders yet.</p>
          ) : (
            orders.map((o) => (
              <div key={o.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#0B1B3A]">{o.orderNumber}</span>
                    <StatusText status={o.paymentStatus} />
                    <StatusText status={o.fulfilmentStatus} />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 mt-1">
                    {o.customerName} ({o.customerPhone}) · {formatINR(o.totalInr)}
                  </p>
                  <p className="text-xs text-slate-600">
                    {o.fulfilmentType === 'store_pickup' ? 'Store Pickup' : 'Delivery'}: {o.shippingAddress}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={o.fulfilmentStatus}
                    onChange={(e) =>
                      adminFulfilOrderWithStockDeduction({
                        adminUid,
                        adminEmail,
                        order: o,
                        nextStatus: e.target.value as Order['fulfilmentStatus'],
                      })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                  >
                    <option value="placed">Placed</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="packed">Packed (Deducts Stock)</option>
                    <option value="dispatched">Dispatched</option>
                    <option value="ready_for_pickup">Ready for Pickup</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'stock' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">Time</th>
                <th className="py-3 px-4 font-semibold">Product</th>
                <th className="py-3 px-4 font-semibold text-right">Change</th>
                <th className="py-3 px-4 font-semibold text-right">New Stock</th>
                <th className="py-3 px-4 font-semibold">Reason &amp; Ref</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inventoryTxs.map((tx) => (
                <tr key={tx.id}>
                  <td className="py-2.5 px-4 tabular-nums text-slate-500">
                    {formatDateTimeIST(tx.createdAt)}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">
                    {tx.productName} ({tx.sku})
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono font-semibold ${
                      tx.changeQty >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {tx.changeQty >= 0 ? `+${tx.changeQty}` : tx.changeQty}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums">{tx.newQty}</td>
                  <td className="py-2.5 px-4 text-slate-600">
                    {tx.reason.replace(/_/g, ' ')} {tx.referenceId ? `· ${tx.referenceId}` : ''}
                  </td>
                </tr>
              ))}
              {inventoryTxs.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500">
                    No inventory transactions recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
