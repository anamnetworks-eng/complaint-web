import React from 'react';
import { Printer, X } from 'lucide-react';
import { formatDateIST, formatINR } from '../lib/formatters';
import type { CompanySettings, Invoice } from '../types/models';

interface InvoiceModalProps {
  invoice: Invoice | null;
  company: CompanySettings | null;
  onClose: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({ invoice, company, onClose }) => {
  if (!invoice) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-3xl rounded-xl border border-slate-200 overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 print:hidden">
          <h2 className="text-base font-semibold text-slate-900">
            Tax Invoice · {invoice.invoiceNumber}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1B3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#132954] cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6 text-sm text-slate-800">
          <div className="flex flex-col sm:flex-row justify-between gap-4 border-b border-slate-200 pb-6">
            <div>
              <p className="font-display text-xl font-bold text-[#0B1B3A]">
                {company?.companyName || 'Anam Networks'}
              </p>
              <p className="text-xs text-slate-600 mt-1 max-w-sm">
                {company?.address || '142, Network Plaza, Indiranagar 100 Feet Road, Bengaluru 560038'}
              </p>
              <p className="text-xs text-slate-600 mt-1 font-mono">
                GSTIN: {company?.gstNumber || '29AABCA1234D1Z5'}
              </p>
              <p className="text-xs text-slate-600">
                {company?.supportPhone || '+91 80 4123 7890'} · {company?.supportEmail || 'billing@anamnetworks.com'}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-semibold text-slate-500 uppercase">Tax Invoice</p>
              <p className="text-lg font-bold font-mono text-[#0B1B3A]">{invoice.invoiceNumber}</p>
              <p className="text-xs text-slate-600 mt-1 tabular-nums">
                Issue Date: {formatDateIST(invoice.issueDate)}
              </p>
              <p className="text-xs text-slate-600 tabular-nums">
                Status: <strong className="uppercase">{invoice.status.replace('_', ' ')}</strong>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Billed To</p>
              <p className="font-semibold text-slate-900">{invoice.customerName}</p>
              {invoice.customerPhone && <p className="text-xs text-slate-600">{invoice.customerPhone}</p>}
              {invoice.customerGstin && (
                <p className="text-xs text-slate-600 font-mono">GSTIN: {invoice.customerGstin}</p>
              )}
              {invoice.billingAddress && (
                <p className="text-xs text-slate-600 mt-1">{invoice.billingAddress}</p>
              )}
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Payment Details</p>
              {company?.upiId && <p className="text-xs text-slate-700">UPI ID: {company.upiId}</p>}
              {company?.bankName && <p className="text-xs text-slate-600">Bank: {company.bankName}</p>}
              {company?.bankIfsc && company.bankIfsc !== 'Configuration required' && (
                <p className="text-xs text-slate-600 font-mono">IFSC: {company.bankIfsc}</p>
              )}
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Item / Service</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Qty</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Rate (₹)</th>
                  <th className="py-2.5 px-3 font-semibold text-right">GST</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Total (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.lineItems.map((line, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 px-3 text-slate-900">{line.description}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{line.quantity}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{formatINR(line.unitPriceInr)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      {line.gstPercent}% ({formatINR(line.gstAmountInr)})
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-medium">{formatINR(line.totalInr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col items-end space-y-1.5 text-sm pt-2">
            <div className="flex justify-between w-64 text-xs text-slate-600">
              <span>Taxable Subtotal</span>
              <span className="tabular-nums">{formatINR(invoice.subtotalInr)}</span>
            </div>
            <div className="flex justify-between w-64 text-xs text-slate-600">
              <span>Total GST</span>
              <span className="tabular-nums">{formatINR(invoice.gstTotalInr)}</span>
            </div>
            <div className="flex justify-between w-64 text-base font-bold text-[#0B1B3A] pt-1.5 border-t border-slate-200">
              <span>Invoice Total</span>
              <span className="tabular-nums">{formatINR(invoice.totalInr)}</span>
            </div>
            <div className="flex justify-between w-64 text-xs text-emerald-700">
              <span>Amount Paid</span>
              <span className="tabular-nums">{formatINR(invoice.amountPaidInr)}</span>
            </div>
            <div className="flex justify-between w-64 text-sm font-semibold text-slate-900">
              <span>Balance Due</span>
              <span className="tabular-nums">{formatINR(invoice.balanceDueInr)}</span>
            </div>
          </div>

          {company?.invoiceTerms && (
            <div className="pt-4 border-t border-slate-200 text-xs text-slate-500 whitespace-pre-line">
              <strong className="text-slate-700 block mb-1">Terms &amp; Conditions</strong>
              {company.invoiceTerms}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
