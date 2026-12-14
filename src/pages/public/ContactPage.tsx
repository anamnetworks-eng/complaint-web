import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { PublicLayout } from '../../components/PublicLayout';
import { fetchPublicSettings } from '../../services/firestoreService';
import type { CompanySettings } from '../../types/models';

export const ContactPage: React.FC = () => {
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [pincode, setPincode] = useState('');
  const [serviceInterest, setServiceInterest] = useState('New Fiber Connection');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [referenceId, setReferenceId] = useState('');

  useEffect(() => {
    fetchPublicSettings().then(setSettings);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setReferenceId('');
    setSubmitting(true);

    try {
      const resp = await fetch('/api/enquiries/public', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, pincode, serviceInterest, message }),
      });
      const data = (await resp.json()) as { ok?: boolean; referenceId?: string; error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'Could not submit enquiry.');
      }
      setReferenceId(data.referenceId || 'Submitted');
      setName('');
      setPhone('');
      setPincode('');
      setMessage('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <section className="bg-[#0B1B3A] text-white py-14 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <h1 className="font-display text-3xl sm:text-4xl font-bold">Contact &amp; Service-Area Enquiry</h1>
          <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-2xl">
            Reach our Bengaluru NOC, hardware retail counter, or submit a service-area feasibility enquiry below.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="text-lg font-bold text-[#0B1B3A]">Anam Networks Office</h2>
            <div className="flex items-start gap-3 text-sm text-slate-700">
              <MapPin className="w-5 h-5 text-[#0891B2] shrink-0 mt-0.5" />
              <span>
                {settings?.address ||
                  '142, 2nd Floor, Network Plaza, Indiranagar 100 Feet Road, Bengaluru, Karnataka 560038'}
              </span>
            </div>
            <div className="flex items-start gap-3 text-sm text-slate-700">
              <Phone className="w-5 h-5 text-[#0891B2] shrink-0 mt-0.5" />
              <div className="tabular-nums">
                <p>Support NOC: {settings?.supportPhone || '+91 80 4123 7890'}</p>
                <p className="mt-0.5">Sales &amp; Surveys: {settings?.salesPhone || '+91 98450 12345'}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 text-sm text-slate-700">
              <Mail className="w-5 h-5 text-[#0891B2] shrink-0 mt-0.5" />
              <span>{settings?.supportEmail || 'support@anamnetworks.com'}</span>
            </div>
            <div className="pt-4 border-t border-slate-100 text-xs text-slate-500">
              Store Pickup Hours: Monday – Saturday, 09:30 AM – 07:00 PM IST
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
          >
            <h2 className="text-xl font-bold text-[#0B1B3A]">Service-Area &amp; Sales Enquiry</h2>

            {referenceId && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3 text-sm text-emerald-900">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Enquiry received (Ref: {referenceId})</p>
                  <p className="text-xs mt-0.5">
                    Our service desk will verify feasibility for your PIN code and call you back.
                  </p>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Rohan Sharma"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0891B2]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98450 00000"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0891B2]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">6-Digit PIN Code</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  inputMode="numeric"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="560038"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-[#0891B2]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Service Interest</label>
                <select
                  value={serviceInterest}
                  onChange={(e) => setServiceInterest(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0891B2]"
                >
                  <option>New Fiber Connection</option>
                  <option>CCTV Site Survey &amp; Installation</option>
                  <option>CCTV Annual Maintenance (AMC)</option>
                  <option>Bulk Hardware Quote</option>
                  <option>Other Enquiry</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Address / Requirements</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share your street address, building type, or camera/bandwidth requirements..."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0891B2]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#0B1B3A] px-6 py-3 text-sm font-semibold text-white hover:bg-[#132954] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Service Enquiry'}
            </button>
          </form>
        </div>
      </section>
    </PublicLayout>
  );
};
