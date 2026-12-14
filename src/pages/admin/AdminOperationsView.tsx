import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { StatusText } from '../../components/StatusText';
import { formatDateIST, formatDateTimeIST, formatINR, todayInputDateIST } from '../../lib/formatters';
import {
  addTicketMessage,
  adminAssignJob,
  createAuditLog,
  createNotification,
} from '../../services/firestoreService';
import type {
  Appointment,
  CctvRequest,
  ConnectionRequest,
  InternetPlan,
  TechnicianJob,
  Ticket,
  UserAccount,
} from '../../types/models';

export const AdminOperationsView: React.FC<{
  adminUid: string;
  adminEmail: string;
  connectionRequests: ConnectionRequest[];
  cctvRequests: CctvRequest[];
  tickets: Ticket[];
  appointments: Appointment[];
  jobs: TechnicianJob[];
  technicians: UserAccount[];
  plans: InternetPlan[];
}> = ({
  adminUid,
  adminEmail,
  connectionRequests,
  cctvRequests,
  tickets,
  appointments,
  jobs,
  technicians,
  plans,
}) => {
  const [tab, setTab] = useState<'connections' | 'cctv' | 'tickets' | 'jobs'>('connections');
  const [selectedTechByRow, setSelectedTechByRow] = useState<Record<string, string>>({});
  const [quoteInputByRow, setQuoteInputByRow] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  const handleActivateConnection = async (req: ConnectionRequest) => {
    setBusyId(req.id!);
    setFeedback('');
    try {
      const matchedPlan = plans.find((p) => p.id === req.planId) || plans[0];
      await updateDoc(doc(db, 'connectionRequests', req.id!), {
        status: 'activated',
        updatedAt: serverTimestamp(),
        updatedBy: adminUid,
      });

      if (req.customerId && matchedPlan) {
        const today = todayInputDateIST();
        const nextMonth = new Date();
        nextMonth.setDate(nextMonth.getDate() + (matchedPlan.billingCycleDays || 30));
        await addDoc(collection(db, 'subscriptions'), {
          customerId: req.customerId,
          customerName: req.applicantName,
          planId: matchedPlan.id!,
          planName: req.planName || matchedPlan.name,
          speedMbps: matchedPlan.speedMbps,
          monthlyPriceInr: matchedPlan.monthlyPriceInr,
          installationAddress: `${req.addressText} - ${req.pincode}`,
          pppoeUsername: `anm_${req.applicantName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}_${req.pincode.slice(-3)}`,
          status: 'active',
          activationDate: today,
          renewalDate: nextMonth.toISOString().slice(0, 10),
          amountDueInr: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: adminUid,
          updatedBy: adminUid,
        });

        await createNotification({
          userId: req.customerId,
          title: 'Fiber Connection Activated',
          body: `Your ${req.planName || matchedPlan.name} connection is now active.`,
          category: 'service',
          linkPath: '/customer/connections',
          isRead: false,
          createdBy: adminUid,
        });
      }

      await createAuditLog({
        actorId: adminUid,
        actorEmail: adminEmail,
        actorRole: 'admin',
        action: 'ACTIVATE_CONNECTION',
        entityType: 'connectionRequests',
        entityId: req.id!,
        summary: `Activated fiber connection for ${req.applicantName}`,
      });
      setFeedback(`Connection activated for ${req.applicantName}.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleAssignConnectionJob = async (req: ConnectionRequest) => {
    const techId = selectedTechByRow[req.id!] || technicians[0]?.uid;
    const tech = technicians.find((t) => t.uid === techId);
    if (!tech) {
      setFeedback('Create at least one Technician account under Staff first.');
      return;
    }
    setBusyId(req.id!);
    try {
      await updateDoc(doc(db, 'connectionRequests', req.id!), {
        status: 'scheduled',
        assignedTechnicianId: tech.uid,
        updatedAt: serverTimestamp(),
        updatedBy: adminUid,
      });
      await adminAssignJob({
        adminUid,
        adminEmail,
        jobType: 'internet_install',
        sourceRefId: req.id!,
        customerId: req.customerId || adminUid,
        customerName: req.applicantName,
        customerPhone: req.phone,
        serviceAddress: `${req.addressText} - ${req.pincode}`,
        technician: tech,
        createAppointment: true,
      });
      setFeedback(`Assigned fiber installation job to ${tech.displayName}.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleCctvAssignAndQuote = async (req: CctvRequest, nextStatus: CctvRequest['status']) => {
    const techId = selectedTechByRow[req.id!] || technicians[0]?.uid;
    const tech = technicians.find((t) => t.uid === techId);
    const quoteVal = Number(quoteInputByRow[req.id!] || req.estimatedQuoteInr || 0);

    setBusyId(req.id!);
    try {
      await updateDoc(doc(db, 'cctvRequests', req.id!), {
        status: nextStatus,
        ...(quoteVal > 0 ? { estimatedQuoteInr: quoteVal } : {}),
        ...(tech ? { assignedTechnicianId: tech.uid } : {}),
        updatedAt: serverTimestamp(),
        updatedBy: adminUid,
      });

      if (tech && (nextStatus === 'survey_scheduled' || nextStatus === 'in_progress')) {
        await adminAssignJob({
          adminUid,
          adminEmail,
          jobType: req.serviceType === 'repair' ? 'cctv_repair' : req.serviceType === 'site_survey' ? 'cctv_survey' : 'cctv_install',
          sourceRefId: req.id!,
          customerId: req.customerId || adminUid,
          customerName: req.applicantName,
          customerPhone: req.phone,
          serviceAddress: `${req.addressText} - ${req.pincode}`,
          technician: tech,
          scheduledDate: req.preferredDate || todayInputDateIST(),
          createAppointment: true,
        });
      }
      setFeedback(`CCTV request updated to ${nextStatus.replace('_', ' ')}.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleAssignTicket = async (ticket: Ticket) => {
    const techId = selectedTechByRow[ticket.id!] || technicians[0]?.uid;
    const tech = technicians.find((t) => t.uid === techId);
    if (!tech) {
      setFeedback('No technician account found. Create a technician first.');
      return;
    }
    setBusyId(ticket.id!);
    try {
      await updateDoc(doc(db, 'tickets', ticket.id!), {
        status: 'assigned',
        assignedTechnicianId: tech.uid,
        assignedTechnicianName: tech.displayName,
        updatedAt: serverTimestamp(),
        updatedBy: adminUid,
      });
      await addTicketMessage({
        ticket: { ...ticket, assignedTechnicianId: tech.uid },
        senderId: adminUid,
        senderName: 'Anam Support Desk',
        senderRole: 'admin',
        message: `Assigned to technician ${tech.displayName}.`,
        isStatusEvent: true,
      });
      await adminAssignJob({
        adminUid,
        adminEmail,
        jobType: 'ticket_visit',
        sourceRefId: ticket.id!,
        customerId: ticket.customerId,
        customerName: ticket.customerName,
        customerPhone: ticket.customerPhone || '9999999999',
        serviceAddress: ticket.serviceAddress,
        technician: tech,
        createAppointment: true,
      });
      setFeedback(`Ticket ${ticket.ticketNumber} assigned to ${tech.displayName}.`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">
          Service Operations &amp; Field Dispatch
        </h1>
        <div className="inline-flex flex-wrap p-1 bg-slate-200/70 rounded-lg gap-1">
          {[
            { id: 'connections', label: `Connections (${connectionRequests.length})` },
            { id: 'cctv', label: `CCTV (${cctvRequests.length})` },
            { id: 'tickets', label: `Tickets (${tickets.length})` },
            { id: 'jobs', label: `Jobs & Visits (${jobs.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                tab === item.id ? 'bg-white text-[#0B1B3A] shadow-sm' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-xs text-cyan-950">
          {feedback}
        </div>
      )}

      {tab === 'connections' && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {connectionRequests.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">No internet connection requests.</p>
          ) : (
            connectionRequests.map((req) => (
              <div key={req.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-[#0B1B3A]">{req.requestNumber}</span>
                    <StatusText status={req.status} />
                  </div>
                  <p className="font-semibold text-slate-900 mt-1">
                    {req.applicantName} · {req.phone} · {req.planName || 'Broadband'}
                  </p>
                  <p className="text-xs text-slate-600">
                    {req.addressText} · PIN {req.pincode} ({req.premisesType})
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {technicians.length > 0 && req.status !== 'activated' && (
                    <select
                      value={selectedTechByRow[req.id!] || technicians[0].uid}
                      onChange={(e) =>
                        setSelectedTechByRow((p) => ({ ...p, [req.id!]: e.target.value }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      {technicians.map((t) => (
                        <option key={t.uid} value={t.uid}>
                          {t.displayName}
                        </option>
                      ))}
                    </select>
                  )}
                  {req.status !== 'activated' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleAssignConnectionJob(req)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-[#0891B2] cursor-pointer"
                      >
                        Schedule Install
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleActivateConnection(req)}
                        className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                      >
                        Approve &amp; Activate
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'cctv' && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {cctvRequests.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">No CCTV survey/installation requests.</p>
          ) : (
            cctvRequests.map((req) => (
              <div key={req.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-[#0B1B3A]">{req.requestNumber}</span>
                    <StatusText status={req.status} />
                  </div>
                  <p className="font-semibold text-slate-900 mt-1">
                    {req.applicantName} ({req.phone}) · {req.serviceType.replace(/_/g, ' ')} · {req.cameraCount} cams
                  </p>
                  <p className="text-xs text-slate-600">{req.addressText} · PIN {req.pincode}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    placeholder="Quote ₹"
                    value={quoteInputByRow[req.id!] ?? (req.estimatedQuoteInr || '')}
                    onChange={(e) =>
                      setQuoteInputByRow((p) => ({ ...p, [req.id!]: e.target.value }))
                    }
                    className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums"
                  />
                  {technicians.length > 0 && (
                    <select
                      value={selectedTechByRow[req.id!] || technicians[0].uid}
                      onChange={(e) =>
                        setSelectedTechByRow((p) => ({ ...p, [req.id!]: e.target.value }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      {technicians.map((t) => (
                        <option key={t.uid} value={t.uid}>
                          {t.displayName}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => handleCctvAssignAndQuote(req, 'survey_scheduled')}
                    className="rounded-lg bg-[#0891B2] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    Assign Survey
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCctvAssignAndQuote(req, 'quoted')}
                    className="rounded-lg bg-[#0B1B3A] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    Save Quote
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'tickets' && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {tickets.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">No support tickets.</p>
          ) : (
            tickets.map((t) => (
              <div key={t.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-[#0B1B3A]">{t.ticketNumber}</span>
                    <span>· {t.priority.toUpperCase()}</span>
                    <StatusText status={t.status} />
                  </div>
                  <p className="font-semibold text-slate-900 mt-1">{t.subject}</p>
                  <p className="text-xs text-slate-600">
                    {t.customerName} ({t.customerPhone}) · {t.serviceAddress}
                  </p>
                  {t.assignedTechnicianName && (
                    <p className="text-xs text-[#0891B2] mt-0.5">
                      Assigned Engineer: {t.assignedTechnicianName}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {technicians.length > 0 && t.status !== 'closed' && (
                    <>
                      <select
                        value={selectedTechByRow[t.id!] || technicians[0].uid}
                        onChange={(e) =>
                          setSelectedTechByRow((p) => ({ ...p, [t.id!]: e.target.value }))
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        {technicians.map((tech) => (
                          <option key={tech.uid} value={tech.uid}>
                            {tech.displayName}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => handleAssignTicket(t)}
                        className="rounded-lg bg-[#0B1B3A] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        Assign Tech
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      updateDoc(doc(db, 'tickets', t.id!), {
                        status: t.status === 'resolved' ? 'closed' : 'resolved',
                        updatedAt: serverTimestamp(),
                        updatedBy: adminUid,
                      })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    {t.status === 'resolved' ? 'Close' : 'Mark Resolved'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'jobs' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm text-[#0B1B3A]">
              Field Technician Jobs
            </div>
            <div className="divide-y divide-slate-100">
              {jobs.map((j) => (
                <div key={j.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-mono font-semibold text-[#0B1B3A]">
                      {j.jobNumber} · {j.technicianName}
                    </p>
                    <p className="text-xs text-slate-600">
                      {j.customerName} ({j.customerPhone}) · {j.serviceAddress}
                    </p>
                    {j.deviceSerialNumbers && j.deviceSerialNumbers.length > 0 && (
                      <p className="text-xs font-mono text-slate-500 mt-0.5">
                        Serials: {j.deviceSerialNumbers.join(', ')}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusText status={j.status} />
                    {j.customerConfirmed && (
                      <span className="text-xs font-medium text-emerald-700">Customer Confirmed</span>
                    )}
                  </div>
                </div>
              ))}
              {jobs.length === 0 && (
                <p className="p-8 text-center text-sm text-slate-500">No field jobs created yet.</p>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm text-[#0B1B3A]">
              Appointments Calendar ({appointments.length})
            </div>
            <div className="divide-y divide-slate-100">
              {appointments.map((a) => (
                <div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {a.customerName} · {a.purpose.replace(/_/g, ' ')}
                    </p>
                    <p className="text-slate-600">
                      {formatDateIST(a.scheduledDate)} ({a.timeSlot}) · Tech: {a.technicianName || 'Unassigned'}
                    </p>
                  </div>
                  <StatusText status={a.status} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
