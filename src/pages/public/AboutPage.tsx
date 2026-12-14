import React from 'react';
import { Link } from 'react-router-dom';
import { PublicLayout } from '../../components/PublicLayout';

export const AboutPage: React.FC = () => {
  return (
    <PublicLayout>
      <section className="bg-[#0B1B3A] text-white py-16 border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <p className="text-xs font-semibold text-cyan-400 tracking-wide mb-2">About Anam Networks</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold [text-wrap:balance]">
            Engineering dependable internet and surveillance infrastructure
          </h1>
          <p className="mt-4 text-base text-slate-300 leading-relaxed max-w-3xl">
            Anam Networks operates as a regional internet service provider, commercial CCTV integration partner, and structured networking hardware retailer headquartered in Bengaluru.
          </p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-14 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-lg font-bold text-[#0B1B3A]">Local NOC &amp; Field Engineers</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Unlike call-center ISPs, our support tickets escalate directly to assigned field technicians who carry optical power meters, fusion splicers, and spare ONT units.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-lg font-bold text-[#0B1B3A]">Verified CCTV Deployments</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Every camera installation records device serial numbers, cabling layout, before/after photos, and customer sign-off inside your service portal for effortless warranty claims.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-lg font-bold text-[#0B1B3A]">Transparent GST Retail</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Order authentic cameras, surveillance HDDs, PoE switches, and Cat6 cabling online with itemized GST invoices and store pickup or doorstep dispatch.
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h2 className="text-xl font-bold text-[#0B1B3A]">Ready to connect your home or business?</h2>
            <p className="mt-1 text-sm text-slate-600">
              Check fiber availability, request a CCTV site survey, or talk to our engineering desk.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/customer/connections"
              className="rounded-lg bg-[#0B1B3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#132954]"
            >
              Request Internet
            </Link>
            <Link
              to="/contact"
              className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-800 hover:border-[#0891B2]"
            >
              Contact Desk
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};
