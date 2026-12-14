import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Search, ShieldCheck, Wifi, Wrench } from 'lucide-react';
import { PublicLayout } from '../../components/PublicLayout';
import { ProductVisual } from '../../components/ProductVisual';
import { GENERATED_ASSETS } from '../../data/seedData';
import {
  fetchInternetPlans,
  fetchProducts,
  fetchServiceAreas,
} from '../../services/firestoreService';
import { formatINR } from '../../lib/formatters';
import { useCart } from '../../context/CartContext';
import type { InternetPlan, Product, ServiceArea } from '../../types/models';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { addItem } = useCart();

  const [plans, setPlans] = useState<InternetPlan[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [areas, setAreas] = useState<ServiceArea[]>([]);
  const [pincodeInput, setPincodeInput] = useState('');
  const [areaResult, setAreaResult] = useState<{
    checked: boolean;
    area?: ServiceArea;
    pincode: string;
  } | null>(null);

  useEffect(() => {
    fetchInternetPlans().then((res) => setPlans(res.items.filter((p) => p.isAvailable).slice(0, 3)));
    fetchProducts().then((res) =>
      setProducts(res.items.filter((p) => p.status === 'active' && p.isFeatured).slice(0, 3))
    );
    fetchServiceAreas().then((res) => setAreas(res.items));
  }, []);

  const handleCheckPincode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pincodeInput.trim();
    if (!/^[0-9]{6}$/.test(cleaned)) {
      setAreaResult({ checked: true, pincode: cleaned });
      return;
    }
    const found = areas.find((a) => a.pincode === cleaned && a.isActive);
    setAreaResult({ checked: true, area: found, pincode: cleaned });
  };

  return (
    <PublicLayout>
      {/* Hero Split */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-semibold text-[#0891B2] tracking-wide mb-3">
              Anam Networks · Fiber Broadband &amp; CCTV Engineering
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#0B1B3A] leading-[1.12] [text-wrap:balance]">
              Reliable fiber internet and commercial CCTV systems built for uptime.
            </h1>
            <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-xl">
              High-speed symmetrical FTTH broadband, end-to-end IP surveillance installation, and GST-billed networking hardware backed by local field technicians.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/customer/connections"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0B1B3A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#132954] transition-colors whitespace-nowrap shrink-0"
              >
                Request Internet Connection
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/customer/cctv-requests"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:border-[#0891B2] hover:text-[#0891B2] transition-colors whitespace-nowrap shrink-0"
              >
                Request CCTV Survey
              </Link>
              <Link
                to="/customer/tickets"
                className="inline-flex items-center gap-2 rounded-lg px-3 py-3 text-sm font-medium text-slate-600 hover:text-[#0891B2] transition-colors whitespace-nowrap shrink-0"
              >
                Report a Problem
              </Link>
            </div>

            {/* Quick PIN Code Check */}
            <form onSubmit={handleCheckPincode} className="mt-8 pt-6 border-t border-slate-100 max-w-md">
              <label htmlFor="home-pincode" className="block text-xs font-medium text-slate-600 mb-2">
                Check fiber &amp; CCTV service availability by 6-digit PIN code
              </label>
              <div className="flex gap-2">
                <input
                  id="home-pincode"
                  type="text"
                  maxLength={6}
                  inputMode="numeric"
                  value={pincodeInput}
                  onChange={(e) => setPincodeInput(e.target.value)}
                  placeholder="Enter PIN code (e.g. 560038)"
                  className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0891B2]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0891B2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0E7490] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  Check
                </button>
              </div>
              {areaResult && (
                <div className="mt-3 text-xs leading-relaxed">
                  {!/^[0-9]{6}$/.test(areaResult.pincode) ? (
                    <p className="text-red-700">Please enter a valid 6-digit Indian PIN code.</p>
                  ) : areaResult.area ? (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
                      <p className="font-semibold">
                        {areaResult.area.areaName}, {areaResult.area.city} ({areaResult.area.pincode})
                      </p>
                      <p className="mt-0.5">
                        Fiber Broadband: {areaResult.area.fiberAvailable ? 'Available' : 'Expanding Soon'} · CCTV Services:{' '}
                        {areaResult.area.cctvAvailable ? 'Available' : 'Unavailable'} · Est. Install:{' '}
                        {areaResult.area.estimatedInstallDays} day(s)
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                      PIN {areaResult.pincode} is not in our instant-activation zones yet.{' '}
                      <Link to="/contact" className="underline font-semibold">
                        Submit a service-area enquiry
                      </Link>{' '}
                      for feasibility review.
                    </div>
                  )}
                </div>
              )}
            </form>
          </div>

          <div className="lg:col-span-6">
            <div className="relative w-full h-72 sm:h-96 lg:h-full min-h-[380px] rounded-xl overflow-hidden border border-slate-200 bg-[#0B1B3A]">
              <img
                src={GENERATED_ASSETS.heroNetwork}
                alt="Anam Networks fiber-optic distribution rack and network operations studio"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Proof Strip */}
      <section className="bg-[#0B1B3A] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-cyan-400">99.5%</p>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">Target Fiber Backbone Uptime</p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-cyan-400">4 hrs</p>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">Priority Field Dispatch Window</p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-cyan-400">1 Gbps</p>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">Symmetrical Leased Line Capacity</p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-cyan-400">100%</p>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">GST Tax-Compliant INR Invoicing</p>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1B3A]">
            Integrated connectivity, surveillance, and hardware supply
          </h2>
          <p className="mt-2 text-slate-600">
            Manage your broadband connection, CCTV maintenance, support tickets, and equipment orders from one unified portal.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <Wifi className="w-6 h-6 text-[#0891B2] mb-4" />
              <h3 className="text-lg font-semibold text-slate-900">01. FTTH Fiber Broadband</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Low-latency residential and commercial fiber connections from 50 Mbps to 1 Gbps with transparent FUP limits and online billing.
              </p>
            </div>
            <Link
              to="/internet"
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0891B2] hover:text-[#0E7490]"
            >
              Explore Internet Plans <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <ShieldCheck className="w-6 h-6 text-[#0891B2] mb-4" />
              <h3 className="text-lg font-semibold text-slate-900">02. CCTV Survey &amp; AMC</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                On-site blind-spot audits, PoE IP camera cabling, NVR/DVR commissioning, mobile remote-view setup, and annual maintenance contracts.
              </p>
            </div>
            <Link
              to="/cctv"
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0891B2] hover:text-[#0E7490]"
            >
              View CCTV Services <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <Wrench className="w-6 h-6 text-[#0891B2] mb-4" />
              <h3 className="text-lg font-semibold text-slate-900">03. Retail Hardware Supply</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Genuine IP/HD cameras, surveillance HDDs, Wi-Fi 6 routers, PoE+ switches, Cat6 cables, SMPS power boxes, and 4U racks with store pickup or delivery.
              </p>
            </div>
            <Link
              to="/shop"
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0891B2] hover:text-[#0E7490]"
            >
              Browse Hardware Store <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Featured Internet Plans */}
      <section className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1B3A]">
                Popular Fiber Broadband Plans
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Symmetrical speeds · Monthly billing in INR (₹)
              </p>
            </div>
            <Link
              to="/internet"
              className="text-sm font-semibold text-[#0891B2] hover:text-[#0E7490] whitespace-nowrap shrink-0"
            >
              Compare all plans →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="border border-slate-200 rounded-xl p-6 bg-slate-50/50 flex flex-col justify-between"
              >
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {plan.category.toUpperCase()} · {plan.code}
                  </p>
                  <h3 className="text-xl font-bold text-[#0B1B3A] mt-1">{plan.name}</h3>
                  <p className="mt-4 text-3xl font-bold text-[#0B1B3A] tabular-nums">
                    {formatINR(plan.monthlyPriceInr)}
                    <span className="text-sm font-normal text-slate-500"> / month</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-600 tabular-nums">
                    Speed: {plan.speedMbps} Mbps · Install Fee: {formatINR(plan.installationFeeInr)}
                  </p>
                  <p className="mt-3 text-sm text-slate-700">{plan.fupSummary}</p>
                  <ul className="mt-4 space-y-2 text-xs text-slate-600">
                    {(plan.highlights || []).slice(0, 3).map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#0891B2] shrink-0 mt-0.5" />
                        <span>{item}</span>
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
        </div>
      </section>

      {/* Featured Hardware Catalog */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1B3A]">
              Featured Networking &amp; CCTV Hardware
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Direct retail supply with installation support &amp; GST invoices
            </p>
          </div>
          <Link
            to="/shop"
            className="text-sm font-semibold text-[#0891B2] hover:text-[#0E7490] whitespace-nowrap shrink-0"
          >
            View full catalog →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {products.map((product) => (
            <div
              key={product.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <Link to={`/shop/${product.id}`} className="block aspect-[4/3] bg-slate-100 overflow-hidden">
                <ProductVisual
                  imageUrl={product.imageUrl}
                  visualType={product.visualType}
                  name={product.name}
                  className="w-full h-full hover:scale-[1.02] transition-transform duration-200"
                />
              </Link>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs text-slate-500">
                    {product.brand} · {product.categoryName}
                  </p>
                  <Link
                    to={`/shop/${product.id}`}
                    className="mt-1 block text-base font-semibold text-slate-900 hover:text-[#0891B2]"
                  >
                    {product.name}
                  </Link>
                </div>
                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-base font-bold text-[#0B1B3A] tabular-nums">
                      {formatINR(product.priceInr)}
                    </p>
                    <p className="text-xs text-slate-500">+{product.gstPercent}% GST</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => addItem(product, 1)}
                    className="rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E7490] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Add to Cart
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
};
