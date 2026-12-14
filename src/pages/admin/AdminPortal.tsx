import React, { useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  ClipboardList,
  Download,
  FileText,
  LayoutDashboard,
  Package,
  Settings,
  Users,
  Wrench,
} from 'lucide-react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { PortalLayout, type PortalNavItem } from '../../components/PortalLayout';
import { exportToCsv, formatINR } from '../../lib/formatters';
import {
  fetchBillingSettings,
  fetchInternetPlans,
  fetchProductCategories,
  fetchPublicSettings,
  fetchServiceAreas,
  seedInitialCatalog,
} from '../../services/firestoreService';
import { AdminOperationsView } from './AdminOperationsView';
import { AdminCatalogOrdersView } from './AdminCatalogOrdersView';
import {
  AdminBillingView,
  AdminSettingsAndAuditView,
  AdminStaffAndAreasView,
} from './AdminBillingStaffSettingsView';
import type {
  Appointment,
  AuditLog,
  CctvRequest,
  CompanySettings,
  ConnectionRequest,
  InternetPlan,
  InventoryTransaction,
  Invoice,
  Order,
  Payment,
  Product,
  ProductCategory,
  ServiceArea,
  Subscription,
  TechnicianJob,
  Ticket,
  UserAccount,
} from '../../types/models';

const ADMIN_NAV: PortalNavItem[] = [
  { to: '/admin', label: 'Dashboard & CSV', icon: LayoutDashboard, end: true },
  { to: '/admin/operations', label: 'Operations & Dispatch', icon: Wrench },
  { to: '/admin/catalog', label: 'Products & Orders', icon: Package },
  { to: '/admin/billing', label: 'Invoices & Payments', icon: FileText },
  { to: '/admin/staff', label: 'Customers, Staff & Areas', icon: Users },
  { to: '/admin/settings', label: 'Settings & Audit Log', icon: Settings },
];

export const AdminPortal: React.FC = () => {
  const { authReady, firebaseUser } = useAuth();
  const uid = firebaseUser?.uid || '';
  const email = firebaseUser?.email || '';

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [connectionRequests, setConnectionRequests] = useState<ConnectionRequest[]>([]);
  const [cctvRequests, setCctvRequests] = useState<CctvRequest[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [jobs, setJobs] = useState<TechnicianJob[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [inventoryTxs, setInventoryTxs] = useState<InventoryTransaction[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [plans, setPlans] = useState<InternetPlan[]>([]);
  const [serviceAreas, setServiceAreas] = useState<ServiceArea[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [publicSettings, setPublicSettings] = useState<CompanySettings | null>(null);
  const [billingSettings, setBillingSettings] = useState<CompanySettings | null>(null);
  const [catalogInFirestore, setCatalogInFirestore] = useState(true);

  const loadStatic = async () => {
    const [pRes, cRes, aRes, pubRes, billRes] = await Promise.all([
      fetchInternetPlans(),
      fetchProductCategories(),
      fetchServiceAreas(),
      fetchPublicSettings(),
      fetchBillingSettings(),
    ]);
    setPlans(pRes.items);
    setCategories(cRes.items);
    setServiceAreas(aRes.items);
    setPublicSettings(pubRes);
    setBillingSettings(billRes);
    setCatalogInFirestore(pRes.fromFirestore && cRes.fromFirestore && aRes.fromFirestore);
  };

  useEffect(() => {
    if (!authReady || !uid) return;
    loadStatic();

    const subCol = <T,>(
      name: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      orderField = 'createdAt'
    ) =>
      onSnapshot(
        query(collection(db, name), orderBy(orderField, 'desc'), limit(100)),
        (snap) => {
          setter(snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, name)
      );

    const unsubs = [
      subCol<UserAccount>('users', setUsers),
      subCol<Subscription>('subscriptions', setSubscriptions),
      subCol<ConnectionRequest>('connectionRequests', setConnectionRequests),
      subCol<CctvRequest>('cctvRequests', setCctvRequests),
      subCol<Ticket>('tickets', setTickets),
      subCol<Appointment>('appointments', setAppointments),
      subCol<TechnicianJob>('technicianJobs', setJobs),
      subCol<Product>('products', setProducts),
      subCol<InventoryTransaction>('inventoryTransactions', setInventoryTxs),
      subCol<Order>('orders', setOrders),
      subCol<Invoice>('invoices', setInvoices),
      subCol<Payment>('payments', setPayments),
      subCol<AuditLog>('auditLogs', setAuditLogs),
    ];

    return () => unsubs.forEach((u) => u());
  }, [authReady, uid]);

  const technicians = users.filter((u) => u.role === 'technician');
  const customers = users.filter((u) => u.role === 'customer');

  return (
    <PortalLayout portalTitle="Admin Operations Console" navItems={ADMIN_NAV}>
      <Routes>
        <Route
          index
          element={
            <AdminDashboardOverview
              adminUid={uid}
              adminEmail={email}
              catalogInFirestore={catalogInFirestore}
              onSeedComplete={loadStatic}
              customers={customers}
              subscriptions={subscriptions}
              connectionRequests={connectionRequests}
              cctvRequests={cctvRequests}
              tickets={tickets}
              jobs={jobs}
              products={products}
              orders={orders}
              payments={payments}
            />
          }
        />
        <Route
          path="operations"
          element={
            <AdminOperationsView
              adminUid={uid}
              adminEmail={email}
              connectionRequests={connectionRequests}
              cctvRequests={cctvRequests}
              tickets={tickets}
              appointments={appointments}
              jobs={jobs}
              technicians={technicians}
              plans={plans}
            />
          }
        />
        <Route
          path="catalog"
          element={
            <AdminCatalogOrdersView
              adminUid={uid}
              adminEmail={email}
              products={products}
              categories={categories}
              orders={orders}
              inventoryTxs={inventoryTxs}
            />
          }
        />
        <Route
          path="billing"
          element={
            <AdminBillingView
              adminUid={uid}
              adminEmail={email}
              invoices={invoices}
              payments={payments}
              customers={customers.length ? customers : users}
              billingSettings={billingSettings}
            />
          }
        />
        <Route
          path="staff"
          element={
            <AdminStaffAndAreasView
              adminUid={uid}
              adminEmail={email}
              users={users}
              plans={plans}
              serviceAreas={serviceAreas}
            />
          }
        />
        <Route
          path="settings"
          element={
            <AdminSettingsAndAuditView
              adminUid={uid}
              adminEmail={email}
              publicSettings={publicSettings}
              billingSettings={billingSettings}
              auditLogs={auditLogs}
            />
          }
        />
      </Routes>
    </PortalLayout>
  );
};

const AdminDashboardOverview: React.FC<{
  adminUid: string;
  adminEmail: string;
  catalogInFirestore: boolean;
  onSeedComplete: () => Promise<void>;
  customers: UserAccount[];
  subscriptions: Subscription[];
  connectionRequests: ConnectionRequest[];
  cctvRequests: CctvRequest[];
  tickets: Ticket[];
  jobs: TechnicianJob[];
  products: Product[];
  orders: Order[];
  payments: Payment[];
}> = ({
  adminUid,
  adminEmail,
  catalogInFirestore,
  onSeedComplete,
  customers,
  subscriptions,
  connectionRequests,
  cctvRequests,
  tickets,
  jobs,
  products,
  orders,
  payments,
}) => {
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState('');

  const activeSubs = subscriptions.filter((s) => s.status === 'active').length;
  const pendingReqs =
    connectionRequests.filter((r) => r.status === 'new' || r.status === 'feasibility_check').length +
    cctvRequests.filter((r) => r.status === 'new' || r.status === 'survey_scheduled').length;
  const openTickets = tickets.filter((t) => t.status !== 'closed' && t.status !== 'resolved').length;
  const activeJobs = jobs.filter((j) => j.status !== 'Completed' && j.status !== 'Cancelled').length;
  const lowStockProducts = products.filter((p) => p.stockQty <= p.lowStockThreshold);
  const totalSales = orders
    .filter((o) => o.fulfilmentStatus !== 'cancelled')
    .reduce((acc, o) => acc + o.totalInr, 0);
  const pendingPayments = payments.filter((p) => p.status === 'pending_verification').length;

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedInitialCatalog(adminUid, adminEmail);
      await onSeedComplete();
      setSeedMsg('Starter broadband plans, 12 hardware products, categories, service areas, and company settings saved to Firestore.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">Admin Control Center</h1>
          <p className="text-sm text-slate-600">
            Real-time overview of broadband subscribers, CCTV dispatch, hardware stock, and GST collections.
          </p>
        </div>
        {!catalogInFirestore && (
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="rounded-lg bg-[#0891B2] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0E7490] cursor-pointer"
          >
            {seeding ? 'Seeding Catalog...' : 'Initialize Starter Catalog in Firestore'}
          </button>
        )}
      </div>

      {seedMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
          {seedMsg}
        </div>
      )}

      {/* 8-Metric Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Customers</p>
          <p className="mt-2 text-2xl font-bold text-[#0B1B3A] tabular-nums">{customers.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Active Connections</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">{activeSubs}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Pending Requests</p>
          <p className="mt-2 text-2xl font-bold text-[#0891B2] tabular-nums">{pendingReqs}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Open Tickets</p>
          <p className="mt-2 text-2xl font-bold text-amber-700 tabular-nums">{openTickets}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Active Field Jobs</p>
          <p className="mt-2 text-2xl font-bold text-[#0B1B3A] tabular-nums">{activeJobs}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Low-Stock SKUs</p>
          <p className="mt-2 text-2xl font-bold text-red-700 tabular-nums">{lowStockProducts.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Hardware Sales</p>
          <p className="mt-2 text-2xl font-bold text-[#0B1B3A] tabular-nums">{formatINR(totalSales)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Payments to Verify</p>
          <p className="mt-2 text-2xl font-bold text-amber-700 tabular-nums">{pendingPayments}</p>
        </div>
      </div>

      {/* CSV Exports */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-[#0891B2]" />
          <h2 className="text-base font-semibold text-[#0B1B3A]">CSV Data Exports</h2>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() =>
              exportToCsv(
                'anam-customers.csv',
                customers.map((c) => ({
                  uid: c.uid,
                  name: c.displayName,
                  email: c.email,
                  phone: c.phone || '',
                  status: c.isActive ? 'Active' : 'Suspended',
                })),
                [
                  { key: 'uid', header: 'Customer UID' },
                  { key: 'name', header: 'Full Name' },
                  { key: 'email', header: 'Email' },
                  { key: 'phone', header: 'Phone' },
                  { key: 'status', header: 'Status' },
                ]
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-[#0891B2] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export Customers CSV
          </button>

          <button
            type="button"
            onClick={() =>
              exportToCsv(
                'anam-tickets.csv',
                tickets.map((t) => ({
                  ticketNumber: t.ticketNumber,
                  customerName: t.customerName,
                  category: t.category,
                  priority: t.priority,
                  status: t.status,
                  subject: t.subject,
                })),
                [
                  { key: 'ticketNumber', header: 'Ticket #' },
                  { key: 'customerName', header: 'Customer' },
                  { key: 'category', header: 'Category' },
                  { key: 'priority', header: 'Priority' },
                  { key: 'status', header: 'Status' },
                  { key: 'subject', header: 'Subject' },
                ]
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-[#0891B2] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export Tickets CSV
          </button>

          <button
            type="button"
            onClick={() =>
              exportToCsv(
                'anam-sales-orders.csv',
                orders.map((o) => ({
                  orderNumber: o.orderNumber,
                  customerName: o.customerName,
                  fulfilmentType: o.fulfilmentType,
                  totalInr: o.totalInr,
                  paymentStatus: o.paymentStatus,
                  fulfilmentStatus: o.fulfilmentStatus,
                })),
                [
                  { key: 'orderNumber', header: 'Order #' },
                  { key: 'customerName', header: 'Customer' },
                  { key: 'fulfilmentType', header: 'Fulfilment' },
                  { key: 'totalInr', header: 'Total (INR)' },
                  { key: 'paymentStatus', header: 'Payment Status' },
                  { key: 'fulfilmentStatus', header: 'Fulfilment Status' },
                ]
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-[#0891B2] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export Sales CSV
          </button>

          <button
            type="button"
            onClick={() =>
              exportToCsv(
                'anam-stock.csv',
                products.map((p) => ({
                  sku: p.sku,
                  name: p.name,
                  brand: p.brand,
                  priceInr: p.priceInr,
                  stockQty: p.stockQty,
                  lowStockThreshold: p.lowStockThreshold,
                })),
                [
                  { key: 'sku', header: 'SKU' },
                  { key: 'name', header: 'Product Name' },
                  { key: 'brand', header: 'Brand' },
                  { key: 'priceInr', header: 'Price (INR)' },
                  { key: 'stockQty', header: 'Stock Qty' },
                  { key: 'lowStockThreshold', header: 'Alert Threshold' },
                ]
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-[#0891B2] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export Stock CSV
          </button>

          <button
            type="button"
            onClick={() =>
              exportToCsv(
                'anam-payments.csv',
                payments.map((p) => ({
                  paymentNumber: p.paymentNumber,
                  customerName: p.customerName,
                  invoiceNumber: p.invoiceNumber || '',
                  amountInr: p.amountInr,
                  method: p.method,
                  upiReference: p.upiReference || '',
                  status: p.status,
                })),
                [
                  { key: 'paymentNumber', header: 'Payment #' },
                  { key: 'customerName', header: 'Customer' },
                  { key: 'invoiceNumber', header: 'Invoice #' },
                  { key: 'amountInr', header: 'Amount (INR)' },
                  { key: 'method', header: 'Method' },
                  { key: 'upiReference', header: 'Reference' },
                  { key: 'status', header: 'Verification Status' },
                ]
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-[#0891B2] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export Payments CSV
          </button>
        </div>
      </div>

      {/* Low Stock Watch */}
      {lowStockProducts.length > 0 && (
        <div className="bg-white border border-red-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-red-800 mb-3">
            Low-Stock Inventory Alerts
          </h2>
          <div className="divide-y divide-slate-100 text-sm">
            {lowStockProducts.map((p) => (
              <div key={p.id} className="py-2.5 flex justify-between">
                <span>
                  <strong className="font-mono">{p.sku}</strong> · {p.name}
                </span>
                <span className="font-semibold text-red-700 tabular-nums">
                  {p.stockQty} left (min {p.lowStockThreshold})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
