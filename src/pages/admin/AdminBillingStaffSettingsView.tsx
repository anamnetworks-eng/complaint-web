import React, { useEffect, useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { StatusText } from '../../components/StatusText';
import { InvoiceModal } from '../../components/InvoiceModal';
import { formatDateIST, formatDateTimeIST, formatINR, safeUrl } from '../../lib/formatters';
import {
  adminCreateInvoice,
  adminCreateTechnicianAccount,
  adminVerifyPayment,
  createAuditLog,
} from '../../services/firestoreService';
import type {
  AuditLog,
  CompanySettings,
  InternetPlan,
  Invoice,
  Payment,
  ServiceArea,
  UserAccount,
} from '../../types/models';

export const AdminBillingView: React.FC<{
  adminUid: string;
  adminEmail: string;
  invoices: Invoice[];
  payments: Payment[];
  customers: UserAccount[];
  billingSettings: CompanySettings | null;
}> = ({ adminUid, adminEmail, invoices, payments, customers, billingSettings }) => {
  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);
  const [rejectReasonById, setRejectReasonById] = useState<Record<string, string>>({});
  const [custId, setCustId] = useState(customers[0]?.uid || '');
  const [lineDesc, setLineDesc] = useState('Monthly Fiber Broadband / CCTV Service');
  const [lineAmount, setLineAmount] = useState('999');
  const [lineGst, setLineGst] = useState('18');
  const [msg, setMsg] = useState('');

  const handleGenerateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const cust = customers.find((c) => c.uid === custId) || customers[0];
    if (!cust) {
      setMsg('Select a customer account first.');
      return;
    }
    const base = Number(lineAmount);
    const gstPct = Number(lineGst);
    const gstAmt = Math.round((base * gstPct) / 100);
    await adminCreateInvoice({
      adminUid,
      adminEmail,
      customerId: cust.uid,
      customerName: cust.displayName,
      customerPhone: cust.phone,
      sourceType: 'manual',
      lineItems: [
        {
          description: lineDesc.trim(),
          quantity: 1,
          unitPriceInr: base,
          gstPercent: gstPct,
          gstAmountInr: gstAmt,
          totalInr: base + gstAmt,
        },
      ],
    });
    setMsg(`Invoice created for ${cust.displayName}.`);
  };

  return (
    <div className="space-y-8">
      <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">
        Invoices &amp; Payment Verification
      </h1>

      {msg && (
        <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-xs text-cyan-950">
          {msg}
        </div>
      )}

      {/* Pending Payment Verifications */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 font-semibold text-sm text-[#0B1B3A]">
          Customer Payment Submissions ({payments.length})
        </div>
        <div className="divide-y divide-slate-100">
          {payments.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">No payments submitted yet.</p>
          ) : (
            payments.map((p) => {
              const receiptHref = safeUrl(p.receiptUrl);
              return (
                <div key={p.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-[#0B1B3A]">{p.paymentNumber}</span>
                      <StatusText status={p.status} />
                    </div>
                    <p className="text-sm font-semibold text-slate-900 mt-1">
                      {p.customerName} · {formatINR(p.amountInr)} · Invoice {p.invoiceNumber}
                    </p>
                    <p className="text-xs text-slate-600">
                      Method: {p.method.replace('_', ' ')} · UTR/Ref: <span className="font-mono">{p.upiReference || 'N/A'}</span>
                      {receiptHref && (
                        <>
                          {' · '}
                          <a href={receiptHref} target="_blank" rel="noreferrer" className="text-[#0891B2] underline">
                            View Receipt
                          </a>
                        </>
                      )}
                    </p>
                  </div>

                  {p.status === 'pending_verification' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Rejection reason (if rejecting)"
                        value={rejectReasonById[p.id!] || ''}
                        onChange={(e) =>
                          setRejectReasonById((prev) => ({ ...prev, [p.id!]: e.target.value }))
                        }
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          adminVerifyPayment({
                            adminUid,
                            adminEmail,
                            payment: p,
                            decision: 'verified',
                          })
                        }
                        className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        Verify &amp; Apply
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          adminVerifyPayment({
                            adminUid,
                            adminEmail,
                            payment: p,
                            decision: 'rejected',
                            rejectionReason: rejectReasonById[p.id!],
                          })
                        }
                        className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Create Manual Invoice */}
      <form onSubmit={handleGenerateInvoice} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#0B1B3A]">Generate Custom GST Invoice</h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            value={custId}
            onChange={(e) => setCustId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {customers.map((c) => (
              <option key={c.uid} value={c.uid}>
                {c.displayName} ({c.email})
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={lineDesc}
            onChange={(e) => setLineDesc(e.target.value)}
            placeholder="Service / Item Description"
            className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <input
              type="number"
              required
              min={1}
              value={lineAmount}
              onChange={(e) => setLineAmount(e.target.value)}
              placeholder="Base ₹"
              className="w-24 rounded-lg border border-slate-300 px-2.5 py-2 text-sm tabular-nums"
            />
            <input
              type="number"
              required
              min={0}
              max={28}
              value={lineGst}
              onChange={(e) => setLineGst(e.target.value)}
              placeholder="GST%"
              className="w-20 rounded-lg border border-slate-300 px-2.5 py-2 text-sm tabular-nums"
            />
          </div>
        </div>
        <button
          type="submit"
          className="rounded-lg bg-[#0B1B3A] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          Issue GST Invoice
        </button>
      </form>

      {/* Invoices Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
            <tr>
              <th className="py-3 px-4 font-semibold">Invoice #</th>
              <th className="py-3 px-4 font-semibold">Customer</th>
              <th className="py-3 px-4 font-semibold">Date</th>
              <th className="py-3 px-4 font-semibold text-right">Total</th>
              <th className="py-3 px-4 font-semibold text-right">Balance</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">View</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <td className="py-3 px-4 font-mono font-semibold text-[#0B1B3A]">{inv.invoiceNumber}</td>
                <td className="py-3 px-4">{inv.customerName}</td>
                <td className="py-3 px-4 tabular-nums text-slate-600">{formatDateIST(inv.issueDate)}</td>
                <td className="py-3 px-4 text-right tabular-nums">{formatINR(inv.totalInr)}</td>
                <td className="py-3 px-4 text-right tabular-nums font-semibold">{formatINR(inv.balanceDueInr)}</td>
                <td className="py-3 px-4"><StatusText status={inv.status} /></td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => setViewInvoice(inv)}
                    className="text-xs font-semibold text-[#0891B2] hover:underline cursor-pointer"
                  >
                    View / Print
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <InvoiceModal
        invoice={viewInvoice}
        company={billingSettings}
        onClose={() => setViewInvoice(null)}
      />
    </div>
  );
};

export const AdminStaffAndAreasView: React.FC<{
  adminUid: string;
  adminEmail: string;
  users: UserAccount[];
  plans: InternetPlan[];
  serviceAreas: ServiceArea[];
}> = ({ adminUid, adminEmail, users, plans, serviceAreas }) => {
  const [techName, setTechName] = useState('');
  const [techEmail, setTechEmail] = useState('');
  const [techPhone, setTechPhone] = useState('');
  const [techSpec, setTechSpec] = useState('Fiber Splicing & CCTV IP');
  const [techZone, setTechZone] = useState('Bengaluru East');
  const [tempPass, setTempPass] = useState('');
  const [staffNotice, setStaffNotice] = useState('');

  const [pin, setPin] = useState('');
  const [areaName, setAreaName] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [stateName, setStateName] = useState('Karnataka');
  const [planName, setPlanName] = useState('');
  const [planSpeed, setPlanSpeed] = useState('150');
  const [planPrice, setPlanPrice] = useState('849');

  const handleCreateTech = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminCreateTechnicianAccount({
      adminUid,
      adminEmail,
      email: techEmail,
      displayName: techName,
      phone: techPhone,
      specialization: techSpec,
      assignedZone: techZone,
      temporaryPassword: tempPass,
    });
    setStaffNotice(res.note);
    setTechName('');
    setTechEmail('');
    setTechPhone('');
    setTempPass('');
  };

  const handleAddArea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[0-9]{6}$/.test(pin.trim())) return;
    await setDoc(doc(db, 'serviceAreas', `area-${pin.trim()}`), {
      pincode: pin.trim(),
      areaName: areaName.trim(),
      city: city.trim(),
      state: stateName.trim(),
      fiberAvailable: true,
      cctvAvailable: true,
      estimatedInstallDays: 2,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: adminUid,
      updatedBy: adminUid,
    });
    setPin('');
    setAreaName('');
  };

  const handleAddPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    await addDoc(collection(db, 'internetPlans'), {
      name: planName.trim(),
      code: `ANM-${planSpeed}`,
      speedMbps: Number(planSpeed),
      uploadSpeedMbps: Number(planSpeed),
      monthlyPriceInr: Number(planPrice),
      installationFeeInr: 0,
      fupLimitGb: 3500,
      postFupSpeedMbps: 10,
      fupSummary: '3,500 GB/month high-speed FUP',
      billingCycleDays: 30,
      category: 'home',
      isAvailable: true,
      isFeatured: false,
      highlights: [`${planSpeed} Mbps symmetrical fiber`],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: adminUid,
      updatedBy: adminUid,
    });
    setPlanName('');
  };

  return (
    <div className="space-y-8">
      <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">
        Customers, Staff, Plans &amp; Service Areas
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreateTech} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#0B1B3A]">Create Technician Account</h2>
          {staffNotice && (
            <div className="p-3 rounded-lg bg-cyan-50 border border-cyan-200 text-xs text-cyan-950">
              {staffNotice}
            </div>
          )}
          <input
            type="text"
            required
            value={techName}
            onChange={(e) => setTechName(e.target.value)}
            placeholder="Technician Full Name"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="email"
            required
            value={techEmail}
            onChange={(e) => setTechEmail(e.target.value)}
            placeholder="Technician Email (Google or Email Login)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="tel"
            required
            value={techPhone}
            onChange={(e) => setTechPhone(e.target.value)}
            placeholder="Phone Number"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={techSpec}
              onChange={(e) => setTechSpec(e.target.value)}
              placeholder="Specialization"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={techZone}
              onChange={(e) => setTechZone(e.target.value)}
              placeholder="Assigned Zone"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <input
            type="password"
            value={tempPass}
            onChange={(e) => setTempPass(e.target.value)}
            placeholder="Optional Temp Password (min 6 chars)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#0B1B3A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Provision Technician
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm text-[#0B1B3A]">
            Registered Users ({users.length})
          </div>
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {users.map((u) => (
              <div key={u.uid} className="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">
                    {u.displayName} <span className="text-xs font-mono text-slate-500">({u.role})</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {u.email} {u.phone ? `· ${u.phone}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateDoc(doc(db, 'users', u.uid), {
                      isActive: !u.isActive,
                      updatedAt: serverTimestamp(),
                      updatedBy: adminUid,
                    })
                  }
                  className={`rounded px-2.5 py-1 text-xs font-medium border cursor-pointer ${
                    u.isActive
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-red-200 bg-red-50 text-red-700'
                  }`}
                >
                  {u.isActive ? 'Active' : 'Suspended'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Service Areas & Plans Quick Add */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#0B1B3A]">Service Areas ({serviceAreas.length})</h2>
          <form onSubmit={handleAddArea} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <input
              type="text"
              required
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="PIN"
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
            />
            <input
              type="text"
              required
              value={areaName}
              onChange={(e) => setAreaName(e.target.value)}
              placeholder="Locality"
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City"
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <button type="submit" className="rounded-lg bg-[#0891B2] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">
              Add PIN
            </button>
          </form>
          <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 text-xs">
            {serviceAreas.map((a) => (
              <div key={a.id || a.pincode} className="py-2 flex justify-between">
                <span>
                  <strong className="font-mono">{a.pincode}</strong> · {a.areaName}, {a.city}
                </span>
                <span className="text-emerald-700">Active</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#0B1B3A]">Internet Plans ({plans.length})</h2>
          <form onSubmit={handleAddPlan} className="grid grid-cols-4 gap-2">
            <input
              type="text"
              required
              value={planName}
              onChange={(e) => setPlanName(e.target.value)}
              placeholder="Plan Name"
              className="col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <input
              type="number"
              required
              value={planSpeed}
              onChange={(e) => setPlanSpeed(e.target.value)}
              placeholder="Mbps"
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums"
            />
            <div className="flex gap-1">
              <input
                type="number"
                required
                value={planPrice}
                onChange={(e) => setPlanPrice(e.target.value)}
                placeholder="₹/mo"
                className="w-16 rounded-lg border border-slate-300 px-2 py-1.5 text-xs tabular-nums"
              />
              <button type="submit" className="rounded-lg bg-[#0891B2] px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer">
                Add
              </button>
            </div>
          </form>
          <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 text-xs">
            {plans.map((p) => (
              <div key={p.id} className="py-2 flex justify-between">
                <span>
                  <strong>{p.name}</strong> ({p.speedMbps} Mbps)
                </span>
                <span className="tabular-nums font-semibold">{formatINR(p.monthlyPriceInr)}/mo</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const AdminSettingsAndAuditView: React.FC<{
  adminUid: string;
  adminEmail: string;
  publicSettings: CompanySettings | null;
  billingSettings: CompanySettings | null;
  auditLogs: AuditLog[];
}> = ({ adminUid, adminEmail, publicSettings, billingSettings, auditLogs }) => {
  const [companyName, setCompanyName] = useState(publicSettings?.companyName || 'Anam Networks');
  const [gstNumber, setGstNumber] = useState(billingSettings?.gstNumber || '');
  const [address, setAddress] = useState(publicSettings?.address || '');
  const [supportPhone, setSupportPhone] = useState(publicSettings?.supportPhone || '');
  const [salesPhone, setSalesPhone] = useState(publicSettings?.salesPhone || '');
  const [supportEmail, setSupportEmail] = useState(publicSettings?.supportEmail || '');
  const [upiId, setUpiId] = useState(billingSettings?.upiId || '');
  const [upiPayeeName, setUpiPayeeName] = useState(billingSettings?.upiPayeeName || '');
  const [bankName, setBankName] = useState(billingSettings?.bankName || '');
  const [bankAccountNumber, setBankAccountNumber] = useState(billingSettings?.bankAccountNumber || '');
  const [bankIfsc, setBankIfsc] = useState(billingSettings?.bankIfsc || '');
  const [invoiceTerms, setInvoiceTerms] = useState(billingSettings?.invoiceTerms || '');
  const [savedMsg, setSavedMsg] = useState('');
  const [integrationStatus, setIntegrationStatus] = useState<Record<string, string> | null>(null);

  useEffect(() => {
    fetch('/api/integrations/status')
      .then((r) => r.json())
      .then((d) => setIntegrationStatus(d.integrations || null))
      .catch(() => {});
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await setDoc(doc(db, 'settings', 'company_public'), {
      companyName,
      domain: 'https://www.anamnetworks.com',
      gstNumber,
      address,
      supportPhone,
      salesPhone,
      supportEmail,
      invoiceTerms,
      createdAt: publicSettings?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    });
    await setDoc(doc(db, 'settings', 'company_billing'), {
      companyName,
      domain: 'https://www.anamnetworks.com',
      gstNumber,
      address,
      supportPhone,
      salesPhone,
      supportEmail,
      upiId,
      upiPayeeName,
      bankName,
      bankAccountNumber,
      bankIfsc,
      invoiceTerms,
      deliveryFeeInr: 150,
      freeDeliveryAboveInr: 5000,
      paymentGatewayMode: 'manual_upi_bank',
      createdAt: billingSettings?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    });
    await createAuditLog({
      actorId: adminUid,
      actorEmail: adminEmail,
      actorRole: 'admin',
      action: 'UPDATE_COMPANY_SETTINGS',
      entityType: 'settings',
      summary: 'Updated company GST, UPI ID, bank details, and invoice terms.',
    });
    setSavedMsg('Company profile & billing configuration saved.');
  };

  return (
    <div className="space-y-8">
      <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">
        Company Settings, Integrations &amp; Audit Log
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSaveSettings} className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#0B1B3A]">Company, GST, UPI &amp; Bank Profile</h2>
          {savedMsg && <p className="text-xs text-emerald-700 font-medium">{savedMsg}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Company Name</label>
              <input type="text" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">GSTIN</label>
              <input type="text" value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Registered Address</label>
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="text" value={supportPhone} onChange={(e) => setSupportPhone(e.target.value)} placeholder="Support Phone" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="text" value={salesPhone} onChange={(e) => setSalesPhone(e.target.value)} placeholder="Sales Phone" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="email" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} placeholder="Support Email" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <input type="text" value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="UPI ID (e.g. anam@icici)" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
            <input type="text" value={upiPayeeName} onChange={(e) => setUpiPayeeName(e.target.value)} placeholder="UPI Payee Name" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="text" value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="Bank Name" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="text" value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} placeholder="Account No." className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
            <input type="text" value={bankIfsc} onChange={(e) => setBankIfsc(e.target.value)} placeholder="IFSC Code" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Invoice Terms</label>
            <textarea rows={3} value={invoiceTerms} onChange={(e) => setInvoiceTerms(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <button type="submit" className="rounded-lg bg-[#0B1B3A] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer">
            Save Company Settings
          </button>
        </form>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="text-base font-semibold text-[#0B1B3A]">External Service Integrations</h2>
            <p className="text-xs text-slate-600">
              Services requiring external credentials are marked Configuration required until environment secrets are added on the server.
            </p>
            <div className="divide-y divide-slate-100 text-xs">
              {integrationStatus ? (
                Object.entries(integrationStatus).map(([k, v]) => (
                  <div key={k} className="py-2.5 flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-700">{k}</span>
                    <span className={v === 'configured' || v.startsWith('configured') ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                      {v}
                    </span>
                  </div>
                ))
              ) : (
                <p className="py-3 text-slate-500">Checking server integration flags...</p>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#0B1B3A] mb-3">Recent Audit Trail</h2>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5">
                  <p className="font-semibold text-slate-800">{log.action}</p>
                  <p className="text-slate-600">{log.summary}</p>
                  <p className="text-slate-400 tabular-nums mt-0.5">
                    {log.actorEmail || log.actorId} · {formatDateTimeIST(log.createdAt)}
                  </p>
                </div>
              ))}
              {auditLogs.length === 0 && <p className="text-slate-500">No audit entries yet.</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
