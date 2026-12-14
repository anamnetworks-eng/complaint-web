import React, { useEffect, useState } from 'react';
import { Link, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Bell,
  Calendar,
  Camera,
  CreditCard,
  FileText,
  Home,
  LifeBuoy,
  MapPin,
  Package,
  Plus,
  ShoppingBag,
  User,
  Wifi,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { getToken } from 'firebase/messaging';
import { db, getMessagingIfSupported, handleFirestoreError, OperationType } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { PortalLayout, type PortalNavItem } from '../../components/PortalLayout';
import { StatusText } from '../../components/StatusText';
import { InvoiceModal } from '../../components/InvoiceModal';
import { formatDateIST, formatDateTimeIST, formatINR, safeUrl } from '../../lib/formatters';
import {
  addTicketMessage,
  confirmJobByCustomer,
  createCctvRequest,
  createConnectionRequest,
  createSupportTicket,
  fetchBillingSettings,
  fetchInternetPlans,
  listCustomerAddresses,
  placeCustomerOrder,
  removeAddress,
  saveAddress,
  submitManualPayment,
  updateCustomerProfile,
} from '../../services/firestoreService';
import type {
  Address,
  AppNotification,
  Appointment,
  CctvRequest,
  CompanySettings,
  ConnectionRequest,
  InternetPlan,
  Invoice,
  Order,
  Payment,
  Subscription,
  TechnicianJob,
  Ticket,
  TicketMessage,
} from '../../types/models';

const CUSTOMER_NAV: PortalNavItem[] = [
  { to: '/customer', label: 'Dashboard', icon: Home, end: true },
  { to: '/customer/connections', label: 'Internet & Plans', icon: Wifi },
  { to: '/customer/cctv-requests', label: 'CCTV Requests', icon: Camera },
  { to: '/customer/tickets', label: 'Support Tickets', icon: LifeBuoy },
  { to: '/customer/appointments', label: 'Appointments & Jobs', icon: Calendar },
  { to: '/customer/orders', label: 'Orders', icon: Package },
  { to: '/customer/invoices', label: 'Invoices & Payments', icon: FileText },
  { to: '/customer/checkout', label: 'Cart Checkout', icon: ShoppingBag },
  { to: '/customer/profile', label: 'Profile & Addresses', icon: User },
  { to: '/customer/notifications', label: 'Notifications', icon: Bell },
];

export const CustomerPortal: React.FC = () => {
  const { authReady, firebaseUser, customerProfile, userAccount } = useAuth();
  const uid = firebaseUser?.uid;

  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [connectionRequests, setConnectionRequests] = useState<ConnectionRequest[]>([]);
  const [cctvRequests, setCctvRequests] = useState<CctvRequest[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [jobs, setJobs] = useState<TechnicianJob[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [plans, setPlans] = useState<InternetPlan[]>([]);
  const [billingSettings, setBillingSettings] = useState<CompanySettings | null>(null);
  const [loading, setLoading] = useState(true);

  const reloadStaticLists = async () => {
    if (!uid) return;
    const [addrList, planRes, billRes] = await Promise.all([
      listCustomerAddresses(uid),
      fetchInternetPlans(),
      fetchBillingSettings(),
    ]);
    setAddresses(addrList);
    setPlans(planRes.items);
    setBillingSettings(billRes);
  };

  useEffect(() => {
    if (!authReady || !uid) return;
    reloadStaticLists();

    const unsubs: Array<() => void> = [];

    const subscribeCustomerCol = <T,>(
      colName: string,
      field: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>
    ) => {
      const q = query(
        collection(db, colName),
        where(field, '==', uid),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      return onSnapshot(
        q,
        (snap) => {
          setter(snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) })));
          setLoading(false);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, colName);
        }
      );
    };

    unsubs.push(subscribeCustomerCol<Subscription>('subscriptions', 'customerId', setSubscriptions));
    unsubs.push(subscribeCustomerCol<ConnectionRequest>('connectionRequests', 'customerId', setConnectionRequests));
    unsubs.push(subscribeCustomerCol<CctvRequest>('cctvRequests', 'customerId', setCctvRequests));
    unsubs.push(subscribeCustomerCol<Ticket>('tickets', 'customerId', setTickets));
    unsubs.push(subscribeCustomerCol<Order>('orders', 'customerId', setOrders));
    unsubs.push(subscribeCustomerCol<Invoice>('invoices', 'customerId', setInvoices));
    unsubs.push(subscribeCustomerCol<Payment>('payments', 'customerId', setPayments));
    unsubs.push(subscribeCustomerCol<Appointment>('appointments', 'customerId', setAppointments));
    unsubs.push(subscribeCustomerCol<TechnicianJob>('technicianJobs', 'customerId', setJobs));
    unsubs.push(subscribeCustomerCol<AppNotification>('notifications', 'userId', setNotifications));

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, uid]);

  return (
    <PortalLayout portalTitle="Customer Service Portal" navItems={CUSTOMER_NAV}>
      <Routes>
        <Route
          index
          element={
            <CustomerDashboard
              loading={loading}
              subscriptions={subscriptions}
              invoices={invoices}
              tickets={tickets}
              orders={orders}
              notifications={notifications}
            />
          }
        />
        <Route
          path="profile"
          element={
            <CustomerProfileView
              uid={uid!}
              profile={customerProfile}
              userAccount={userAccount}
              addresses={addresses}
              onAddressesChanged={reloadStaticLists}
            />
          }
        />
        <Route
          path="connections"
          element={
            <CustomerConnectionsView
              uid={uid!}
              profile={customerProfile}
              userEmail={firebaseUser?.email || ''}
              plans={plans}
              subscriptions={subscriptions}
              requests={connectionRequests}
              addresses={addresses}
            />
          }
        />
        <Route
          path="cctv-requests"
          element={
            <CustomerCctvView
              uid={uid!}
              profile={customerProfile}
              userEmail={firebaseUser?.email || ''}
              requests={cctvRequests}
              addresses={addresses}
            />
          }
        />
        <Route
          path="tickets"
          element={
            <CustomerTicketsView
              uid={uid!}
              profile={customerProfile}
              tickets={tickets}
              addresses={addresses}
            />
          }
        />
        <Route
          path="tickets/:ticketId"
          element={
            <CustomerTicketThreadView
              uid={uid!}
              senderName={customerProfile?.fullName || userAccount?.displayName || 'Customer'}
            />
          }
        />
        <Route
          path="appointments"
          element={
            <CustomerAppointmentsView
              uid={uid!}
              appointments={appointments}
              jobs={jobs}
            />
          }
        />
        <Route
          path="checkout"
          element={
            <CustomerCheckoutView
              uid={uid!}
              profile={customerProfile}
              userEmail={firebaseUser?.email || ''}
              addresses={addresses}
              billingSettings={billingSettings}
            />
          }
        />
        <Route path="orders" element={<CustomerOrdersView orders={orders} />} />
        <Route
          path="invoices"
          element={
            <CustomerInvoicesView
              uid={uid!}
              customerName={customerProfile?.fullName || userAccount?.displayName || 'Customer'}
              invoices={invoices}
              payments={payments}
              billingSettings={billingSettings}
            />
          }
        />
        <Route
          path="notifications"
          element={<CustomerNotificationsView notifications={notifications} />}
        />
      </Routes>
    </PortalLayout>
  );
};

// 1. Customer Dashboard
const CustomerDashboard: React.FC<{
  loading: boolean;
  subscriptions: Subscription[];
  invoices: Invoice[];
  tickets: Ticket[];
  orders: Order[];
  notifications: AppNotification[];
}> = ({ loading, subscriptions, invoices, tickets, orders, notifications }) => {
  const activeSub = subscriptions.find((s) => s.status === 'active') || subscriptions[0];
  const totalDue = invoices
    .filter((i) => i.status !== 'paid' && i.status !== 'void')
    .reduce((acc, i) => acc + (i.balanceDueInr || 0), 0);
  const openTickets = tickets.filter((t) => t.status !== 'closed' && t.status !== 'resolved');
  const unreadNotifs = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">Account Overview</h1>
          <p className="text-sm text-slate-600">
            Manage your broadband connection, CCTV surveys, support tickets, and orders.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/customer/connections"
            className="rounded-lg bg-[#0B1B3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132954]"
          >
            Request Connection
          </Link>
          <Link
            to="/customer/cctv-requests"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:border-[#0891B2]"
          >
            Request CCTV Survey
          </Link>
          <Link
            to="/customer/tickets"
            className="rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E7490]"
          >
            Report a Problem
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Connection Status</p>
          <div className="mt-2">
            {loading ? (
              <div className="h-6 w-24 bg-slate-100 rounded animate-pulse" />
            ) : activeSub ? (
              <>
                <StatusText status={activeSub.status} />
                <p className="text-sm font-semibold text-slate-900 mt-2">{activeSub.planName}</p>
              </>
            ) : (
              <p className="text-sm font-medium text-slate-700">No active fiber link</p>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Total Amount Due</p>
          <p className="mt-2 text-2xl font-bold text-[#0B1B3A] tabular-nums">
            {formatINR(totalDue)}
          </p>
          <Link to="/customer/invoices" className="text-xs text-[#0891B2] hover:underline mt-1 inline-block">
            View invoices &amp; pay →
          </Link>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Open Support Tickets</p>
          <p className="mt-2 text-2xl font-bold text-[#0B1B3A] tabular-nums">
            {openTickets.length}
          </p>
          <Link to="/customer/tickets" className="text-xs text-[#0891B2] hover:underline mt-1 inline-block">
            Manage tickets →
          </Link>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Recent Orders &amp; Alerts</p>
          <p className="mt-2 text-2xl font-bold text-[#0B1B3A] tabular-nums">
            {orders.length} <span className="text-xs font-normal text-slate-500">orders · {unreadNotifs} unread</span>
          </p>
          <Link to="/customer/orders" className="text-xs text-[#0891B2] hover:underline mt-1 inline-block">
            Track orders →
          </Link>
        </div>
      </div>

      {/* Recent Orders & Open Tickets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0B1B3A]">Recent Hardware Orders</h2>
            <Link to="/customer/orders" className="text-xs font-medium text-[#0891B2]">
              View all
            </Link>
          </div>
          {orders.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              No hardware orders yet.{' '}
              <Link to="/shop" className="text-[#0891B2] underline">
                Browse Hardware Store
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {orders.slice(0, 4).map((o) => (
                <div key={o.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <p className="font-mono font-semibold text-slate-900">{o.orderNumber}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {formatDateIST(o.createdAt)} · {o.items.length} item(s)
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums">{formatINR(o.totalInr)}</p>
                    <StatusText status={o.fulfilmentStatus} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0B1B3A]">Support Tickets</h2>
            <Link to="/customer/tickets" className="text-xs font-medium text-[#0891B2]">
              Open new ticket
            </Link>
          </div>
          {tickets.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              No support tickets logged. Everything running smoothly.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {tickets.slice(0, 4).map((t) => (
                <Link
                  key={t.id}
                  to={`/customer/tickets/${t.id}`}
                  className="py-3 flex items-center justify-between gap-4 text-sm hover:bg-slate-50 -mx-2 px-2 rounded-lg"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{t.subject}</p>
                    <p className="text-xs text-slate-500 font-mono">{t.ticketNumber}</p>
                  </div>
                  <StatusText status={t.status} />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// 2. Customer Profile & Addresses
const CustomerProfileView: React.FC<{
  uid: string;
  profile: ReturnType<typeof useAuth>['customerProfile'];
  userAccount: ReturnType<typeof useAuth>['userAccount'];
  addresses: Address[];
  onAddressesChanged: () => Promise<void>;
}> = ({ uid, profile, userAccount, addresses, onAddressesChanged }) => {
  const [fullName, setFullName] = useState(profile?.fullName || userAccount?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || userAccount?.phone || '');
  const [alternatePhone, setAlternatePhone] = useState(profile?.alternatePhone || '');
  const [companyName, setCompanyName] = useState(profile?.companyName || '');
  const [gstin, setGstin] = useState(profile?.gstin || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  const [label, setLabel] = useState('Home');
  const [recipientName, setRecipientName] = useState(profile?.fullName || '');
  const [addrPhone, setAddrPhone] = useState(profile?.phone || '');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [stateName, setStateName] = useState('Karnataka');
  const [pincode, setPincode] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);
  const [addrError, setAddrError] = useState('');

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setPhone(profile.phone || '');
      setAlternatePhone(profile.alternatePhone || '');
      setCompanyName(profile.companyName || '');
      setGstin(profile.gstin || '');
    }
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg('');
    try {
      await updateCustomerProfile(uid, {
        fullName: fullName.trim(),
        phone: phone.trim(),
        alternatePhone: alternatePhone.trim(),
        companyName: companyName.trim(),
        gstin: gstin.trim().toUpperCase(),
      });
      setProfileMsg('Profile saved.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddrError('');
    if (!/^[0-9]{6}$/.test(pincode.trim())) {
      setAddrError('Enter a valid 6-digit PIN code.');
      return;
    }
    setSavingAddr(true);
    try {
      await saveAddress(uid, {
        label: label.trim() || 'Home',
        recipientName: recipientName.trim() || fullName,
        phone: addrPhone.trim() || phone || '9999999999',
        line1: line1.trim(),
        line2: line2.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pincode: pincode.trim(),
        isDefault: addresses.length === 0,
      });
      setLine1('');
      setLine2('');
      setPincode('');
      await onAddressesChanged();
    } catch (err) {
      setAddrError(err instanceof Error ? err.message : 'Failed to save address.');
    } finally {
      setSavingAddr(false);
    }
  };

  return (
    <div className="space-y-8">
      <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">Profile &amp; Saved Addresses</h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-[#0B1B3A]">Customer Details</h2>
          {profileMsg && <p className="text-xs text-emerald-700 font-medium">{profileMsg}</p>}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Primary Mobile</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Alternate Phone</label>
            <input
              type="tel"
              value={alternatePhone}
              onChange={(e) => setAlternatePhone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Company / Firm (Optional)</label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">GSTIN (for B2B Tax Credit)</label>
            <input
              type="text"
              maxLength={15}
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
              placeholder="29ABCDE1234F1Z5"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="rounded-lg bg-[#0B1B3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#132954] cursor-pointer"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#0B1B3A] mb-4">Saved Addresses</h2>
            {addresses.length === 0 ? (
              <p className="text-sm text-slate-500">No saved addresses yet. Add your installation or delivery address below.</p>
            ) : (
              <div className="space-y-3">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="border border-slate-200 rounded-lg p-4 flex items-start justify-between gap-4"
                  >
                    <div className="text-sm">
                      <p className="font-semibold text-slate-900">
                        {addr.label} · {addr.recipientName}
                      </p>
                      <p className="text-xs text-slate-600 mt-1">
                        {addr.line1}
                        {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} -{' '}
                        <span className="font-mono">{addr.pincode}</span>
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{addr.phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await removeAddress(addr.id!);
                        await onAddressesChanged();
                      }}
                      className="text-xs text-red-700 hover:underline cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleAddAddress}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h3 className="text-sm font-semibold text-[#0B1B3A] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#0891B2]" />
              Add New Address
            </h3>
            {addrError && <p className="text-xs text-red-700">{addrError}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Label (Home / Office)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Contact Name"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="tel"
                required
                value={addrPhone}
                onChange={(e) => setAddrPhone(e.target.value)}
                placeholder="Contact Phone"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <input
              type="text"
              required
              value={line1}
              onChange={(e) => setLine1(e.target.value)}
              placeholder="House / Flat / Street Address"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="State"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="6-digit PIN"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={savingAddr}
              className="rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E7490] cursor-pointer"
            >
              {savingAddr ? 'Saving...' : 'Save Address'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

// 3. Customer Internet Connections & Plans
const CustomerConnectionsView: React.FC<{
  uid: string;
  profile: ReturnType<typeof useAuth>['customerProfile'];
  userEmail: string;
  plans: InternetPlan[];
  subscriptions: Subscription[];
  requests: ConnectionRequest[];
  addresses: Address[];
}> = ({ uid, profile, userEmail, plans, subscriptions, requests, addresses }) => {
  const [searchParams] = useSearchParams();
  const initialPlanId = searchParams.get('planId') || plans[0]?.id || '';

  const [applicantName, setApplicantName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [selectedPlanId, setSelectedPlanId] = useState(initialPlanId);
  const [addressText, setAddressText] = useState(
    addresses[0] ? `${addresses[0].line1}, ${addresses[0].city}` : ''
  );
  const [pincode, setPincode] = useState(addresses[0]?.pincode || '');
  const [premisesType, setPremisesType] = useState<'home' | 'apartment' | 'office' | 'commercial'>('home');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (profile?.fullName && !applicantName) setApplicantName(profile.fullName);
    if (profile?.phone && !phone) setPhone(profile.phone);
    if (!selectedPlanId && plans[0]?.id) setSelectedPlanId(plans[0].id);
  }, [profile, plans]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!/^[0-9]{6}$/.test(pincode.trim())) {
      setErr('Please enter a valid 6-digit PIN code.');
      return;
    }
    const chosenPlan = plans.find((p) => p.id === selectedPlanId);
    setBusy(true);
    try {
      await createConnectionRequest(uid, {
        applicantName: applicantName.trim(),
        phone: phone.trim(),
        email: userEmail,
        planId: chosenPlan?.id,
        planName: chosenPlan?.name,
        addressText: addressText.trim(),
        pincode: pincode.trim(),
        premisesType,
        notes: notes.trim(),
      });
      setMsg('New internet connection request submitted. Track feasibility status below.');
      setNotes('');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Request failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">Internet Subscriptions &amp; New Connection</h1>

      {/* Active Subscriptions */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-[#0B1B3A] mb-4">Your Fiber Connections</h2>
        {subscriptions.length === 0 ? (
          <p className="text-sm text-slate-600">
            You do not have an activated internet subscription yet. Submit a connection request below.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {subscriptions.map((sub) => (
              <div key={sub.id} className="border border-slate-200 rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">{sub.planName}</span>
                  <StatusText status={sub.status} />
                </div>
                <p className="text-sm text-slate-700 tabular-nums">
                  {formatINR(sub.monthlyPriceInr)}/mo · {sub.speedMbps || 100} Mbps
                </p>
                {sub.pppoeUsername && (
                  <p className="text-xs font-mono text-slate-600">PPPoE ID: {sub.pppoeUsername}</p>
                )}
                <p className="text-xs text-slate-500 tabular-nums">
                  Activated: {formatDateIST(sub.activationDate)} · Renewal: {formatDateIST(sub.renewalDate)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Request Form + History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-[#0B1B3A]">Request New Internet Connection</h2>
          {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">{msg}</div>}
          {err && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{err}</div>}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Select Broadband Plan</label>
            <select
              value={selectedPlanId}
              onChange={(e) => setSelectedPlanId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.speedMbps} Mbps ({formatINR(p.monthlyPriceInr)}/mo)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Applicant Name</label>
              <input
                type="text"
                required
                value={applicantName}
                onChange={(e) => setApplicantName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Premises Type</label>
              <select
                value={premisesType}
                onChange={(e) => setPremisesType(e.target.value as ConnectionRequest['premisesType'])}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="home">Independent Home</option>
                <option value="apartment">Apartment / Flat</option>
                <option value="office">Office</option>
                <option value="commercial">Commercial / Shop</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">PIN Code</label>
              <input
                type="text"
                required
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="560038"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Installation Address</label>
            <textarea
              rows={3}
              required
              value={addressText}
              onChange={(e) => setAddressText(e.target.value)}
              placeholder="Building name, flat/floor number, landmark"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes (Optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Preferred call time or dual-band router requirement"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-[#0B1B3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#132954] cursor-pointer"
          >
            {busy ? 'Submitting...' : 'Submit Connection Request'}
          </button>
        </form>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#0B1B3A] mb-4">Connection Requests</h2>
          {requests.length === 0 ? (
            <p className="text-sm text-slate-500">No connection requests submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {requests.map((r) => (
                <div key={r.id} className="border border-slate-200 rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#0B1B3A]">
                      {r.requestNumber || r.id}
                    </span>
                    <StatusText status={r.status} />
                  </div>
                  <p className="text-sm font-medium text-slate-900 mt-1">{r.planName || 'Broadband Plan'}</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {r.addressText} · PIN {r.pincode}
                  </p>
                  <p className="text-xs text-slate-400 mt-1 tabular-nums">
                    Requested {formatDateIST(r.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// 4. Customer CCTV Requests
const CustomerCctvView: React.FC<{
  uid: string;
  profile: ReturnType<typeof useAuth>['customerProfile'];
  userEmail: string;
  requests: CctvRequest[];
  addresses: Address[];
}> = ({ uid, profile, userEmail, requests, addresses }) => {
  const [searchParams] = useSearchParams();
  const initialType = (searchParams.get('type') as CctvRequest['serviceType']) || 'site_survey';

  const [applicantName, setApplicantName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [serviceType, setServiceType] = useState<CctvRequest['serviceType']>(initialType);
  const [cameraCount, setCameraCount] = useState(4);
  const [propertyType, setPropertyType] = useState<CctvRequest['propertyType']>('home');
  const [addressText, setAddressText] = useState(
    addresses[0] ? `${addresses[0].line1}, ${addresses[0].city}` : ''
  );
  const [pincode, setPincode] = useState(addresses[0]?.pincode || '');
  const [preferredDate, setPreferredDate] = useState('');
  const [requirements, setRequirements] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!/^[0-9]{6}$/.test(pincode.trim())) {
      setErr('Enter a valid 6-digit PIN code.');
      return;
    }
    setBusy(true);
    try {
      await createCctvRequest(uid, {
        applicantName: applicantName.trim(),
        phone: phone.trim(),
        email: userEmail,
        serviceType,
        cameraCount: Number(cameraCount),
        propertyType,
        addressText: addressText.trim(),
        pincode: pincode.trim(),
        preferredDate,
        requirements: requirements.trim(),
      });
      setMsg('CCTV service request submitted. Our engineer will confirm your survey/visit slot.');
      setRequirements('');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Failed to submit CCTV request.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">
        CCTV Survey, Installation, Repair &amp; AMC
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-[#0B1B3A]">Request CCTV Service</h2>
          {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">{msg}</div>}
          {err && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{err}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Service Type</label>
              <select
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value as CctvRequest['serviceType'])}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="site_survey">On-Site CCTV Survey</option>
                <option value="new_installation">New CCTV Installation</option>
                <option value="repair">Camera / NVR Repair</option>
                <option value="amc">Annual Maintenance (AMC)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Estimated Cameras</label>
              <input
                type="number"
                min={1}
                max={200}
                value={cameraCount}
                onChange={(e) => setCameraCount(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Contact Name</label>
              <input
                type="text"
                required
                value={applicantName}
                onChange={(e) => setApplicantName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Property Type</label>
              <select
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value as CctvRequest['propertyType'])}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="home">Home</option>
                <option value="shop">Retail Shop</option>
                <option value="office">Office</option>
                <option value="warehouse">Warehouse</option>
                <option value="apartment">Apartment</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">PIN Code</label>
              <input
                type="text"
                required
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Visit Date</label>
              <input
                type="date"
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Site Address</label>
            <textarea
              rows={2}
              required
              value={addressText}
              onChange={(e) => setAddressText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Coverage &amp; Retention Notes</label>
            <textarea
              rows={3}
              value={requirements}
              onChange={(e) => setRequirements(e.target.value)}
              placeholder="Indoor/outdoor split, 30-day recording, night color, or existing DVR issues..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-[#0B1B3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#132954] cursor-pointer"
          >
            {busy ? 'Submitting...' : 'Submit CCTV Request'}
          </button>
        </form>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#0B1B3A] mb-4">Your CCTV Requests</h2>
          {requests.length === 0 ? (
            <p className="text-sm text-slate-500">No CCTV requests submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {requests.map((r) => (
                <div key={r.id} className="border border-slate-200 rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#0B1B3A]">
                      {r.requestNumber || r.id}
                    </span>
                    <StatusText status={r.status} />
                  </div>
                  <p className="text-sm font-medium text-slate-900 mt-1">
                    {r.serviceType.replace(/_/g, ' ').toUpperCase()} · {r.cameraCount} cameras ({r.propertyType})
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">{r.addressText}</p>
                  {typeof r.estimatedQuoteInr === 'number' && r.estimatedQuoteInr > 0 && (
                    <p className="text-xs font-semibold text-[#0891B2] mt-1 tabular-nums">
                      Estimated Quote: {formatINR(r.estimatedQuoteInr)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// 5. Customer Support Tickets & Thread
const CustomerTicketsView: React.FC<{
  uid: string;
  profile: ReturnType<typeof useAuth>['customerProfile'];
  tickets: Ticket[];
  addresses: Address[];
}> = ({ uid, profile, tickets, addresses }) => {
  const [category, setCategory] = useState<Ticket['category']>('internet_down');
  const [priority, setPriority] = useState<Ticket['priority']>('medium');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [serviceAddress, setServiceAddress] = useState(
    addresses[0] ? `${addresses[0].line1}, ${addresses[0].city} - ${addresses[0].pincode}` : ''
  );
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await createSupportTicket(uid, {
        customerName: profile?.fullName || 'Customer',
        customerPhone: profile?.phone || '',
        category,
        priority,
        subject: subject.trim(),
        description: description.trim(),
        serviceAddress: serviceAddress.trim(),
        files,
      });
      setSubject('');
      setDescription('');
      setFiles([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create ticket.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">Support Tickets</h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-[#0B1B3A]">Report a Problem</h2>
          {error && <p className="text-xs text-red-700">{error}</p>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Ticket['category'])}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="internet_down">Internet Down / LOS Red</option>
                <option value="slow_speed">Slow Speed / Packet Loss</option>
                <option value="cctv_no_signal">CCTV Camera No Signal</option>
                <option value="dvr_nvr_issue">DVR / NVR Recording Issue</option>
                <option value="billing">Billing / Invoice Query</option>
                <option value="shifting">Connection Shifting</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Ticket['priority'])}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
            <input
              type="text"
              required
              minLength={3}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. ONT router blinking red LOS light"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Service Address</label>
            <input
              type="text"
              required
              minLength={5}
              value={serviceAddress}
              onChange={(e) => setServiceAddress(e.target.value)}
              placeholder="Flat, building, street, PIN code"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Problem Description</label>
            <textarea
              rows={4}
              required
              minLength={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the issue and when it started..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Attach Photos (Optional, max 5MB each)
            </label>
            <input
              type="file"
              multiple
              accept="image/*"
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
              className="w-full text-xs text-slate-600"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-[#0891B2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E7490] cursor-pointer"
          >
            {busy ? 'Creating Ticket...' : 'Create Support Ticket'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#0B1B3A] mb-4">Your Tickets</h2>
          {tickets.length === 0 ? (
            <p className="text-sm text-slate-500">No support tickets found.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {tickets.map((t) => (
                <Link
                  key={t.id}
                  to={`/customer/tickets/${t.id}`}
                  className="py-4 flex items-center justify-between gap-4 hover:bg-slate-50 -mx-2 px-2 rounded-lg"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#0B1B3A]">{t.ticketNumber}</span>
                      <span>·</span>
                      <span>{t.category.replace(/_/g, ' ')}</span>
                      <span>·</span>
                      <span>{t.priority.toUpperCase()}</span>
                    </div>
                    <p className="font-semibold text-slate-900 mt-0.5 truncate">{t.subject}</p>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      Updated {formatDateTimeIST(t.updatedAt)}
                    </p>
                  </div>
                  <StatusText status={t.status} />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const CustomerTicketThreadView: React.FC<{ uid: string; senderName: string }> = ({
  uid,
  senderName,
}) => {
  const { ticketId } = useParams<{ ticketId: string }>();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!ticketId) return;
    getDoc(doc(db, 'tickets', ticketId)).then((snap) => {
      if (snap.exists()) setTicket({ id: snap.id, ...(snap.data() as Ticket) });
    });

    const q = query(
      collection(db, 'ticketMessages'),
      where('ticketId', '==', ticketId),
      where('customerId', '==', uid),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const unsub = onSnapshot(q, (snap) => {
      setMessages(snap.docs.map((d) => ({ id: d.id, ...(d.data() as TicketMessage) })));
    });
    return () => unsub();
  }, [ticketId, uid]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket || !reply.trim()) return;
    setSending(true);
    try {
      await addTicketMessage({
        ticket,
        senderId: uid,
        senderName,
        senderRole: 'customer',
        message: reply.trim(),
      });
      setReply('');
    } finally {
      setSending(false);
    }
  };

  if (!ticket) return <div className="text-sm text-slate-600">Loading ticket thread...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link to="/customer/tickets" className="text-xs text-[#0891B2] hover:underline">
            ← Back to Tickets
          </Link>
          <h1 className="font-display text-2xl font-bold text-[#0B1B3A] mt-1">{ticket.subject}</h1>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            {ticket.ticketNumber} · {ticket.serviceAddress}
          </p>
        </div>
        <StatusText status={ticket.status} />
      </div>

      {ticket.attachmentUrls && ticket.attachmentUrls.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-700 mb-2">Attached Photos</p>
          <div className="flex flex-wrap gap-3">
            {ticket.attachmentUrls.map((url, idx) => {
              const safe = safeUrl(url);
              return safe ? (
                <a key={idx} href={safe} target="_blank" rel="noreferrer" className="block w-24 h-24 rounded-lg overflow-hidden border border-slate-200">
                  <img src={safe} alt={`Attachment ${idx + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                </a>
              ) : null;
            })}
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-sm font-semibold text-[#0B1B3A]">Conversation &amp; Status Timeline</h2>
        <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-lg p-3.5 text-sm border ${
                m.isStatusEvent
                  ? 'bg-slate-50 border-slate-200 text-slate-700'
                  : m.senderRole === 'customer'
                  ? 'bg-cyan-50/60 border-cyan-200 text-slate-900'
                  : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                <span className="font-semibold text-slate-800">
                  {m.senderName} ({m.senderRole})
                </span>
                <span className="tabular-nums">{formatDateTimeIST(m.createdAt)}</span>
              </div>
              <p className="whitespace-pre-line">{m.message}</p>
            </div>
          ))}
        </div>

        {ticket.status !== 'closed' && (
          <form onSubmit={handleSend} className="pt-4 border-t border-slate-100 flex gap-3">
            <input
              type="text"
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="Write a reply to the support desk..."
              className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={sending}
              className="rounded-lg bg-[#0B1B3A] px-5 py-2 text-sm font-semibold text-white hover:bg-[#132954] cursor-pointer"
            >
              {sending ? 'Sending...' : 'Send'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

// 6. Customer Appointments & Field Job Completion Confirmation
const CustomerAppointmentsView: React.FC<{
  uid: string;
  appointments: Appointment[];
  jobs: TechnicianJob[];
}> = ({ uid, appointments, jobs }) => {
  const [confirmNotes, setConfirmNotes] = useState<Record<string, string>>({});

  return (
    <div className="space-y-8">
      <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">
        Service Appointments &amp; Field Jobs
      </h1>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-[#0B1B3A] mb-4">Scheduled Appointments</h2>
        {appointments.length === 0 ? (
          <p className="text-sm text-slate-500">No upcoming technician appointments scheduled.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {appointments.map((a) => (
              <div key={a.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">
                    {a.purpose.replace(/_/g, ' ').toUpperCase()} · {a.scheduledDate} ({a.timeSlot})
                  </p>
                  <p className="text-xs text-slate-600">
                    Technician: {a.technicianName || 'Assigning'} · {a.serviceAddress}
                  </p>
                </div>
                <StatusText status={a.status} />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-[#0B1B3A] mb-4">
          Technician Field Visits &amp; Completion Confirmation
        </h2>
        {jobs.length === 0 ? (
          <p className="text-sm text-slate-500">No field jobs assigned to your account yet.</p>
        ) : (
          <div className="space-y-4">
            {jobs.map((job) => (
              <div key={job.id} className="border border-slate-200 rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="font-mono text-xs font-semibold text-[#0B1B3A]">{job.jobNumber}</span>
                    <span className="text-xs text-slate-500 ml-2">Engineer: {job.technicianName}</span>
                  </div>
                  <StatusText status={job.status} />
                </div>
                {job.installationDetails && (
                  <p className="text-xs text-slate-700">Details: {job.installationDetails}</p>
                )}
                {job.deviceSerialNumbers && job.deviceSerialNumbers.length > 0 && (
                  <p className="text-xs font-mono text-slate-600">
                    Device Serials: {job.deviceSerialNumbers.join(', ')}
                  </p>
                )}

                {job.status === 'Completed' && !job.customerConfirmed && (
                  <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={confirmNotes[job.id!] || ''}
                      onChange={(e) =>
                        setConfirmNotes((prev) => ({ ...prev, [job.id!]: e.target.value }))
                      }
                      placeholder="Optional feedback note..."
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => confirmJobByCustomer(job.id!, uid, confirmNotes[job.id!] || '')}
                      className="rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                    >
                      Confirm Work Completed
                    </button>
                  </div>
                )}

                {job.customerConfirmed && (
                  <p className="text-xs font-medium text-emerald-700">
                    Confirmed by you · {job.customerConfirmationNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// 7. Customer Checkout
const CustomerCheckoutView: React.FC<{
  uid: string;
  profile: ReturnType<typeof useAuth>['customerProfile'];
  userEmail: string;
  addresses: Address[];
  billingSettings: CompanySettings | null;
}> = ({ uid, profile, userEmail, addresses, billingSettings }) => {
  const { items, subtotalInr, gstTotalInr, clearCart } = useCart();
  const navigate = useNavigate();

  const [fulfilmentType, setFulfilmentType] = useState<'delivery' | 'store_pickup'>('delivery');
  const [customerName, setCustomerName] = useState(profile?.fullName || '');
  const [customerPhone, setCustomerPhone] = useState(profile?.phone || '');
  const [shippingAddress, setShippingAddress] = useState(
    addresses[0]
      ? `${addresses[0].line1}, ${addresses[0].city}, ${addresses[0].state} - ${addresses[0].pincode}`
      : ''
  );
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const deliveryFee =
    fulfilmentType === 'store_pickup'
      ? 0
      : subtotalInr >= (billingSettings?.freeDeliveryAboveInr ?? 5000)
      ? 0
      : billingSettings?.deliveryFeeInr ?? 150;

  const grandTotal = subtotalInr + gstTotalInr + deliveryFee;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    setError('');
    if (fulfilmentType === 'delivery' && shippingAddress.trim().length < 5) {
      setError('Please enter a complete delivery address.');
      return;
    }
    setBusy(true);
    try {
      await placeCustomerOrder({
        customerId: uid,
        customerName: customerName.trim() || 'Customer',
        customerPhone: customerPhone.trim() || '9999999999',
        customerEmail: userEmail,
        fulfilmentType,
        shippingAddress: shippingAddress.trim(),
        cartItems: items,
        deliveryFeeInr: deliveryFee,
        notes: notes.trim(),
      });
      await clearCart();
      navigate('/customer/invoices');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setBusy(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
        <h1 className="font-display text-xl font-bold text-[#0B1B3A]">Your cart is empty</h1>
        <p className="text-sm text-slate-600 mt-1 mb-5">
          Add CCTV cameras, NVRs, cables, or networking gear to place an order.
        </p>
        <Link
          to="/shop"
          className="inline-flex rounded-lg bg-[#0B1B3A] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Browse Hardware Store
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">Checkout &amp; Order Confirmation</h1>

      <form onSubmit={handleCheckout} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

          <div>
            <p className="text-xs font-medium text-slate-700 mb-2">Fulfilment Option</p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFulfilmentType('delivery')}
                className={`p-3 rounded-lg border text-left text-sm cursor-pointer ${
                  fulfilmentType === 'delivery'
                    ? 'border-[#0891B2] bg-cyan-50/50 text-[#0B1B3A] font-semibold'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                Doorstep Delivery
                <span className="block text-xs font-normal text-slate-500 mt-0.5">
                  Free above {formatINR(billingSettings?.freeDeliveryAboveInr ?? 5000)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setFulfilmentType('store_pickup')}
                className={`p-3 rounded-lg border text-left text-sm cursor-pointer ${
                  fulfilmentType === 'store_pickup'
                    ? 'border-[#0891B2] bg-cyan-50/50 text-[#0B1B3A] font-semibold'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                Store Pickup (Free)
                <span className="block text-xs font-normal text-slate-500 mt-0.5">
                  Indiranagar Counter, Bengaluru
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Recipient Name</label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {fulfilmentType === 'delivery' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Delivery Address</label>
              {addresses.length > 0 && (
                <select
                  onChange={(e) => {
                    if (e.target.value) setShippingAddress(e.target.value);
                  }}
                  className="w-full mb-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700"
                >
                  <option value="">Choose from saved addresses...</option>
                  {addresses.map((a) => {
                    const text = `${a.line1}, ${a.city}, ${a.state} - ${a.pincode}`;
                    return (
                      <option key={a.id} value={text}>
                        {a.label}: {text}
                      </option>
                    );
                  })}
                </select>
              )}
              <textarea
                rows={3}
                required
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Complete delivery address with PIN code"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Order Notes (Optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Need installation technician along with delivery"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4 h-fit">
          <h2 className="text-base font-semibold text-[#0B1B3A]">Order Summary</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {items.map((item) => (
              <div key={item.productId} className="py-2.5 flex justify-between gap-3">
                <span className="text-slate-700">
                  {item.name} × {item.quantity}
                </span>
                <span className="font-medium tabular-nums">
                  {formatINR(item.priceInr * item.quantity)}
                </span>
              </div>
            ))}
          </div>
          <div className="pt-3 border-t border-slate-200 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Taxable Subtotal</span>
              <span className="tabular-nums">{formatINR(subtotalInr)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>GST</span>
              <span className="tabular-nums">{formatINR(gstTotalInr)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Delivery Charges</span>
              <span className="tabular-nums">{deliveryFee === 0 ? 'Free' : formatINR(deliveryFee)}</span>
            </div>
            <div className="flex justify-between font-bold text-base text-[#0B1B3A] pt-2 border-t border-slate-200">
              <span>Total Payable</span>
              <span className="tabular-nums">{formatINR(grandTotal)}</span>
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#0891B2] py-3 text-sm font-semibold text-white hover:bg-[#0E7490] cursor-pointer"
          >
            {busy ? 'Placing Order...' : 'Place Order & Generate Invoice'}
          </button>
          <p className="text-xs text-slate-500 leading-relaxed">
            After placing the order, you can submit your UPI / Bank Transfer UTR reference on the Invoices page.
          </p>
        </div>
      </form>
    </div>
  );
};

// 8. Customer Orders History
const CustomerOrdersView: React.FC<{ orders: Order[] }> = ({ orders }) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">Order History &amp; Tracking</h1>
        <Link to="/shop" className="rounded-lg bg-[#0B1B3A] px-4 py-2 text-xs font-semibold text-white">
          Shop Hardware
        </Link>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
          No hardware orders placed yet.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => (
            <div key={o.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono font-bold text-[#0B1B3A]">{o.orderNumber}</p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Placed {formatDateTimeIST(o.createdAt)} ·{' '}
                    {o.fulfilmentType === 'store_pickup' ? 'Store Pickup' : 'Delivery'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusText status={o.paymentStatus} />
                  <StatusText status={o.fulfilmentStatus} />
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3 divide-y divide-slate-100 text-xs">
                {o.items.map((item, idx) => (
                  <div key={idx} className="py-2 flex justify-between">
                    <span>
                      {item.name} × {item.quantity}
                    </span>
                    <span className="tabular-nums font-medium">{formatINR(item.lineTotalInr)}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-sm">
                <span className="text-xs text-slate-600">{o.shippingAddress}</span>
                <div className="flex items-center gap-4">
                  <span className="font-bold text-[#0B1B3A] tabular-nums">
                    Total: {formatINR(o.totalInr)}
                  </span>
                  <Link
                    to="/customer/invoices"
                    className="text-xs font-semibold text-[#0891B2] hover:underline"
                  >
                    Pay / View Invoice →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// 9. Customer Invoices & Modular Manual/Gateway Payments
const CustomerInvoicesView: React.FC<{
  uid: string;
  customerName: string;
  invoices: Invoice[];
  payments: Payment[];
  billingSettings: CompanySettings | null;
}> = ({ uid, customerName, invoices, payments, billingSettings }) => {
  const [selectedInvoiceForModal, setSelectedInvoiceForModal] = useState<Invoice | null>(null);
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [amountInr, setAmountInr] = useState('');
  const [method, setMethod] = useState<'manual_upi' | 'bank_transfer' | 'cash'>('manual_upi');
  const [upiReference, setUpiReference] = useState('');
  const [payerNotes, setPayerNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [payMsg, setPayMsg] = useState('');
  const [payErr, setPayErr] = useState('');
  const [gatewayNotice, setGatewayNotice] = useState('');

  const openPayForm = (inv: Invoice) => {
    setPayingInvoice(inv);
    setAmountInr(String(inv.balanceDueInr));
    setUpiReference('');
    setPayerNotes('');
    setReceiptFile(null);
    setPayErr('');
    setPayMsg('');
    setGatewayNotice('');
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice) return;
    setPayErr('');
    setPayMsg('');
    const amt = Number(amountInr);
    if (!amt || amt <= 0 || amt > payingInvoice.balanceDueInr) {
      setPayErr(`Enter a valid amount up to ${formatINR(payingInvoice.balanceDueInr)}.`);
      return;
    }
    setBusy(true);
    try {
      await submitManualPayment({
        customerId: uid,
        customerName,
        invoice: payingInvoice,
        amountInr: amt,
        method,
        upiReference,
        payerNotes,
        receiptFile,
      });
      setPayMsg('Payment reference submitted for Admin verification.');
      setPayingInvoice(null);
    } catch (err) {
      setPayErr(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckGateway = async (inv: Invoice) => {
    setGatewayNotice('');
    try {
      const resp = await fetch('/api/payments/gateway/create-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceId: inv.id, amountInr: inv.balanceDueInr }),
      });
      const data = (await resp.json()) as { message?: string; error?: string };
      setGatewayNotice(
        data.message ||
          data.error ||
          'Online gateway: Configuration required. Use Manual UPI or Bank Transfer below.'
      );
    } catch {
      setGatewayNotice('Online gateway requires server configuration. Use Manual UPI below.');
    }
  };

  return (
    <div className="space-y-8">
      <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">Invoices &amp; Payments</h1>

      {payMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          {payMsg}
        </div>
      )}

      {payingInvoice && (
        <form
          onSubmit={handleManualSubmit}
          className="bg-white border border-cyan-300 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0B1B3A]">
              Submit Payment for {payingInvoice.invoiceNumber}
            </h2>
            <button
              type="button"
              onClick={() => setPayingInvoice(null)}
              className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 space-y-1">
            <p className="font-semibold text-[#0B1B3A]">Anam Networks Payment Instructions</p>
            <p>
              <strong>UPI ID:</strong> <span className="font-mono">{billingSettings?.upiId || 'anamnetworks@icici'}</span> (
              {billingSettings?.upiPayeeName || 'Anam Networks Services'})
            </p>
            {billingSettings?.bankName && (
              <p>
                <strong>Bank:</strong> {billingSettings.bankName} · A/C: {billingSettings.bankAccountNumber} · IFSC:{' '}
                {billingSettings.bankIfsc}
              </p>
            )}
          </div>

          {payErr && <p className="text-xs text-red-700">{payErr}</p>}
          {gatewayNotice && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              {gatewayNotice}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Method</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as 'manual_upi' | 'bank_transfer' | 'cash')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="manual_upi">Manual UPI (GPay / PhonePe / Paytm)</option>
                <option value="bank_transfer">Bank NEFT / IMPS</option>
                <option value="cash">Cash at Counter</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Amount Paid (INR)</label>
              <input
                type="number"
                required
                min={1}
                max={payingInvoice.balanceDueInr}
                value={amountInr}
                onChange={(e) => setAmountInr(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                UPI / UTR Reference Number
              </label>
              <input
                type="text"
                required
                value={upiReference}
                onChange={(e) => setUpiReference(e.target.value)}
                placeholder="e.g. 634892104412"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Upload Receipt Screenshot / PDF (Optional)
              </label>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
              <input
                type="text"
                value={payerNotes}
                onChange={(e) => setPayerNotes(e.target.value)}
                placeholder="Paid from HDFC UPI"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#0B1B3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#132954] cursor-pointer"
            >
              {busy ? 'Submitting...' : 'Submit Payment Verification'}
            </button>
            <button
              type="button"
              onClick={() => handleCheckGateway(payingInvoice)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-medium text-slate-700 hover:border-[#0891B2] cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              Pay via Online Gateway
            </button>
          </div>
        </form>
      )}

      {/* Invoices List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-[#0B1B3A]">GST Invoices</h2>
        </div>
        {invoices.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No invoices generated yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">Invoice #</th>
                  <th className="py-3 px-4 font-semibold">Issue Date</th>
                  <th className="py-3 px-4 font-semibold text-right">Total (₹)</th>
                  <th className="py-3 px-4 font-semibold text-right">Balance Due (₹)</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4 font-mono font-semibold text-[#0B1B3A]">{inv.invoiceNumber}</td>
                    <td className="py-3 px-4 tabular-nums text-slate-600">{formatDateIST(inv.issueDate)}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-medium">{formatINR(inv.totalInr)}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold">{formatINR(inv.balanceDueInr)}</td>
                    <td className="py-3 px-4"><StatusText status={inv.status} /></td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedInvoiceForModal(inv)}
                        className="text-xs font-semibold text-[#0B1B3A] hover:underline cursor-pointer"
                      >
                        View / PDF
                      </button>
                      {inv.balanceDueInr > 0 && inv.status !== 'void' && (
                        <button
                          type="button"
                          onClick={() => openPayForm(inv)}
                          className="rounded-lg bg-[#0891B2] px-3 py-1 text-xs font-semibold text-white hover:bg-[#0E7490] cursor-pointer"
                        >
                          Record Payment
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment History */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-[#0B1B3A]">Payment Verification History</h2>
        </div>
        {payments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No payments submitted yet.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {payments.map((p) => (
              <div key={p.id} className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm">
                <div>
                  <p className="font-mono font-semibold text-slate-900">
                    {p.paymentNumber} · {p.invoiceNumber}
                  </p>
                  <p className="text-xs text-slate-600">
                    Ref: {p.upiReference || 'N/A'} · {p.method.replace('_', ' ')} · {formatDateTimeIST(p.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold tabular-nums">{formatINR(p.amountInr)}</span>
                  <StatusText status={p.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <InvoiceModal
        invoice={selectedInvoiceForModal}
        company={billingSettings}
        onClose={() => setSelectedInvoiceForModal(null)}
      />
    </div>
  );
};

// 10. Customer Notifications & FCM Push Opt-In
const CustomerNotificationsView: React.FC<{ notifications: AppNotification[] }> = ({
  notifications,
}) => {
  const [pushStatus, setPushStatus] = useState<string>('');
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;

  const handleEnablePush = async () => {
    if (!vapidKey) {
      setPushStatus('Firebase Cloud Messaging Web Push: Configuration required (VITE_FIREBASE_VAPID_KEY not set).');
      return;
    }
    const messaging = await getMessagingIfSupported();
    if (!messaging) {
      setPushStatus('Push notifications are not supported in this browser.');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setPushStatus('Notification permission denied by browser.');
        return;
      }
      const token = await getToken(messaging, { vapidKey });
      setPushStatus(token ? 'Browser push notifications enabled.' : 'Could not retrieve FCM token.');
    } catch (err) {
      setPushStatus(err instanceof Error ? err.message : 'Push setup failed.');
    }
  };

  const markRead = async (id: string) => {
    await updateDoc(doc(db, 'notifications', id), {
      isRead: true,
      updatedAt: serverTimestamp(),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">Notifications</h1>
        <button
          type="button"
          onClick={handleEnablePush}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:border-[#0891B2] cursor-pointer self-start"
        >
          {vapidKey ? 'Enable Push Notifications' : 'Push Alerts (Configuration required)'}
        </button>
      </div>

      {pushStatus && (
        <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-xs text-cyan-900">
          {pushStatus}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {notifications.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No notifications yet.</div>
        ) : (
          notifications.map((n) => (
            <div key={n.id} className="p-5 flex items-start justify-between gap-4">
              <div>
                <p className={`text-sm ${n.isRead ? 'font-medium text-slate-700' : 'font-bold text-[#0B1B3A]'}`}>
                  {n.title}
                </p>
                <p className="text-xs text-slate-600 mt-1">{n.body}</p>
                <p className="text-xs text-slate-400 mt-1 tabular-nums">{formatDateTimeIST(n.createdAt)}</p>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => markRead(n.id!)}
                  className="text-xs font-semibold text-[#0891B2] hover:underline shrink-0 cursor-pointer"
                >
                  Mark read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
