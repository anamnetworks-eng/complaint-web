import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { CheckCircle2, Search } from 'lucide-react';
import { PublicLayout } from '../../components/PublicLayout';
import { fetchInternetPlans, fetchServiceAreas } from '../../services/firestoreService';
import { formatINR } from '../../lib/formatters';
import type { InternetPlan, ServiceArea } from '../../types/models';

export const InternetServicesPage: React.FC = () => {
  const navigate = useNavigate();
  const [plans, setPlans] = useState<InternetPlan[]>([]);
  const [areas, setAreas] = useState<ServiceArea[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'home' | 'business' | 'enterprise'>('all');
  const [pincodeQuery, setPincodeQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchInternetPlans(), fetchServiceAreas()]).then(([pRes, aRes]) => {
      setPlans(pRes.items.filter((p) => p.isAvailable));
      setAreas(aRes.items.filter((a) => a.isActive));
      setLoading(false);
    });
  }, []);

  const filteredPlans =
    categoryFilter === 'all' ? plans : plans.filter((p) => p.category === categoryFilter);

  const matchingAreas = pincodeQuery.trim()
    ? areas.filter(
        (a) =>
          a.pincode.includes(pincodeQuery.trim()) ||
          a.areaName.toLowerCase().includes(pincodeQuery.trim().toLowerCase()) ||
          a.city.toLowerCase().includes(pincodeQuery.trim().toLowerCase())
      )
    : areas;

  return (
    <PublicLayout>
      <section className="bg-[#0B1B3A] text-white py-14 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-cyan-400 tracking-wide mb-2">
              Anam Networks · FTTH &amp; Dedicated Fiber
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold [text-wrap:balance]">
              High-speed fiber broadband for homes, offices, and commercial estates
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
              Every plan includes symmetrical upload/download routing, transparent FUP policy, and responsive field restoration.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/customer/connections"
              className="rounded-lg bg-[#0891B2] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0E7490] transition-colors whitespace-nowrap"
            >
              Request Internet Connection
            </Link>
            <Link
              to="/customer/tickets"
              className="rounded-lg border border-white/25 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              Report a Problem
            </Link>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
            {(['all', 'home', 'business', 'enterprise'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-white text-[#0B1B3A] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'all' ? 'All Plans' : cat.charAt(0).toUpperCase() + cat.slice(1)}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500">All monthly tariffs shown exclude 18% GST</p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPlans.map((plan) => (
              <div
                key={plan.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{plan.category.toUpperCase()} · {plan.code}</span>
                    <span className="tabular-nums">{plan.billingCycleDays} Days Cycle</span>
                  </div>
                  <h2 className="mt-2 text-xl font-bold text-[#0B1B3A]">{plan.name}</h2>
                  <p className="mt-4 text-3xl font-bold text-[#0B1B3A] tabular-nums">
                    {formatINR(plan.monthlyPriceInr)}
                    <span className="text-sm font-normal text-slate-500"> / mo</span>
                  </p>
                  <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-slate-500 block">Speed</span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {plan.speedMbps} Mbps
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Installation Fee</span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {plan.installationFeeInr === 0 ? 'Free' : formatINR(plan.installationFeeInr)}
                      </span>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-slate-600">{plan.fupSummary}</p>
                  <ul className="mt-4 space-y-2 text-xs text-slate-700">
                    {(plan.highlights || []).map((h) => (
                      <li key={h} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#0891B2] shrink-0 mt-0.5" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/customer/connections?planId=${plan.id}`)}
                  className="mt-6 w-full rounded-lg bg-[#0B1B3A] py-2.5 text-sm font-semibold text-white hover:bg-[#132954] transition-colors cursor-pointer"
                >
                  Request This Plan
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Serviceable Zones Table */}
      <section className="bg-white border-t border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0B1B3A]">
                Fiber &amp; CCTV Serviceable PIN Codes
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Search your PIN code or locality for estimated installation turnaround.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={pincodeQuery}
                onChange={(e) => setPincodeQuery(e.target.value)}
                placeholder="Filter by PIN or area..."
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-[#0891B2]"
              />
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">PIN Code</th>
                  <th className="py-3 px-4 font-semibold">Locality / Zone</th>
                  <th className="py-3 px-4 font-semibold">City &amp; State</th>
                  <th className="py-3 px-4 font-semibold">Fiber Internet</th>
                  <th className="py-3 px-4 font-semibold">CCTV Service</th>
                  <th className="py-3 px-4 font-semibold text-right">Est. Install</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {matchingAreas.map((area) => (
                  <tr key={area.id || area.pincode} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 font-mono tabular-nums font-medium text-[#0B1B3A]">
                      {area.pincode}
                    </td>
                    <td className="py-3 px-4 text-slate-900">{area.areaName}</td>
                    <td className="py-3 px-4 text-slate-600">{area.city}, {area.state}</td>
                    <td className="py-3 px-4">
                      <span className={area.fiberAvailable ? 'text-emerald-700 font-medium' : 'text-amber-700'}>
                        {area.fiberAvailable ? 'Available' : 'Expanding'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={area.cctvAvailable ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                        {area.cctvAvailable ? 'Available' : 'Unavailable'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                      {area.estimatedInstallDays} day(s)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};
