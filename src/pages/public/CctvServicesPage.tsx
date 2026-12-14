import React from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, ClipboardCheck, Shield, Wrench } from 'lucide-react';
import { PublicLayout } from '../../components/PublicLayout';
import { GENERATED_ASSETS } from '../../data/seedData';

export const CctvServicesPage: React.FC = () => {
  const packages = [
    {
      title: '01. Free On-Site CCTV Survey',
      desc: 'A certified technician inspects entry gates, perimeter blind spots, lighting conditions, cable conduit routes, and rack placement before recommending camera count and lens angles.',
      action: 'Book Site Survey',
      to: '/customer/cctv-requests?type=site_survey',
      icon: ClipboardCheck,
    },
    {
      title: '02. New IP & HD CCTV Installation',
      desc: 'Clean PVC/GI conduit cabling, PoE switch or SMPS power provisioning, NVR/DVR configuration, HDD formatting, and mobile remote-view pairing for homes, shops, and warehouses.',
      action: 'Request Installation',
      to: '/customer/cctv-requests?type=new_installation',
      icon: Camera,
    },
    {
      title: '03. Camera Repair & Fault Diagnostics',
      desc: 'Rapid troubleshooting for no-video channels, BNC/RJ45 connector corrosion, SMPS power drops, NVR hard disk failures, and mobile app offline errors.',
      action: 'Book Repair Visit',
      to: '/customer/cctv-requests?type=repair',
      icon: Wrench,
    },
    {
      title: '04. Annual Maintenance Contract (AMC)',
      desc: 'Scheduled quarterly preventive cleaning, firmware updates, storage health verification, and priority field replacement for apartments, clinics, and commercial facilities.',
      action: 'Enquire for AMC',
      to: '/customer/cctv-requests?type=amc',
      icon: Shield,
    },
  ];

  return (
    <PublicLayout>
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-semibold text-[#0891B2] tracking-wide mb-2">
              Anam Networks · Surveillance Engineering
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1B3A] [text-wrap:balance]">
              End-to-end CCTV installation, repair, and annual maintenance
            </h1>
            <p className="mt-4 text-base text-slate-600 leading-relaxed">
              From single-shop 4-camera HD kits to multi-floor PoE IP deployments with 60-day NVR retention, our technicians handle design, structured cabling, and post-install support.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#0891B2] shrink-0" />
                <span>Pure copper Cat6 &amp; 3+1 coaxial cabling with weatherproof junction boxes</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#0891B2] shrink-0" />
                <span>Device serial number logging and before/after photo documentation</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#0891B2] shrink-0" />
                <span>24×7 surveillance-rated HDD sizing for 15, 30, or 60 days retention</span>
              </li>
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/customer/cctv-requests"
                className="rounded-lg bg-[#0B1B3A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#132954] transition-colors whitespace-nowrap"
              >
                Request CCTV Survey
              </Link>
              <Link
                to="/shop"
                className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-800 hover:border-[#0891B2] hover:text-[#0891B2] transition-colors whitespace-nowrap"
              >
                Browse CCTV Hardware
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="w-full h-72 sm:h-96 lg:h-full min-h-[340px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
              <img
                src={GENERATED_ASSETS.serviceCctv}
                alt="Commercial IP bullet and dome CCTV installation on concrete building facade"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {packages.map((pkg) => {
            const Icon = pkg.icon;
            return (
              <div
                key={pkg.title}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <Icon className="w-6 h-6 text-[#0891B2] mb-4" />
                  <h2 className="text-lg font-bold text-[#0B1B3A]">{pkg.title}</h2>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{pkg.desc}</p>
                </div>
                <Link
                  to={pkg.to}
                  className="mt-6 inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0891B2] transition-colors self-start"
                >
                  {pkg.action}
                </Link>
              </div>
            );
          })}
        </div>
      </section>
    </PublicLayout>
  );
};
