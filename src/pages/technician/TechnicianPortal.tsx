import React, { useEffect, useState } from 'react';
import { Link, Route, Routes, useParams } from 'react-router-dom';
import { Bell, Briefcase, CheckCircle2, ClipboardList, LifeBuoy, MapPin, Phone, Plus, Trash2 } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { PortalLayout, type PortalNavItem } from '../../components/PortalLayout';
import { StatusText } from '../../components/StatusText';
import { formatDateIST, formatDateTimeIST, safeUrl } from '../../lib/formatters';
import { addTicketMessage, updateTechnicianJobWork } from '../../services/firestoreService';
import type {
  AppNotification,
  MaterialUsedItem,
  TechnicianJob,
  TechnicianJobStatus,
  Ticket,
  TicketMessage,
} from '../../types/models';

const TECH_NAV: PortalNavItem[] = [
  { to: '/technician', label: 'Dashboard', icon: ClipboardList, end: true },
  { to: '/technician/jobs', label: 'Assigned Jobs', icon: Briefcase },
  { to: '/technician/tickets', label: 'Assigned Tickets', icon: LifeBuoy },
  { to: '/technician/notifications', label: 'Alerts', icon: Bell },
];

const JOB_STATUSES: TechnicianJobStatus[] = [
  'Assigned',
  'Accepted',
  'On the Way',
  'Work Started',
  'Waiting for Material',
  'Completed',
  'Cancelled',
];

export const TechnicianPortal: React.FC = () => {
  const { authReady, firebaseUser, userAccount } = useAuth();
  const uid = firebaseUser?.uid;

  const [jobs, setJobs] = useState<TechnicianJob[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubJobs = onSnapshot(
      query(
        collection(db, 'technicianJobs'),
        where('technicianId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(50)
      ),
      (snap) => {
        setJobs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as TechnicianJob) })));
        setLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'technicianJobs')
    );

    const unsubTickets = onSnapshot(
      query(
        collection(db, 'tickets'),
        where('assignedTechnicianId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(50)
      ),
      (snap) => {
        setTickets(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Ticket) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'tickets')
    );

    const unsubNotifs = onSnapshot(
      query(
        collection(db, 'notifications'),
        where('userId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(30)
      ),
      (snap) => {
        setNotifications(snap.docs.map((d) => ({ id: d.id, ...(d.data() as AppNotification) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    return () => {
      unsubJobs();
      unsubTickets();
      unsubNotifs();
    };
  }, [authReady, uid]);

  return (
    <PortalLayout portalTitle="Field Technician Portal" navItems={TECH_NAV}>
      <Routes>
        <Route
          index
          element={<TechnicianDashboard loading={loading} jobs={jobs} tickets={tickets} />}
        />
        <Route path="jobs" element={<TechnicianJobsList jobs={jobs} />} />
        <Route
          path="jobs/:jobId"
          element={<TechnicianJobDetail uid={uid!} />}
        />
        <Route path="tickets" element={<TechnicianTicketsList tickets={tickets} />} />
        <Route
          path="tickets/:ticketId"
          element={
            <TechnicianTicketThread
              uid={uid!}
              techName={userAccount?.displayName || 'Field Engineer'}
            />
          }
        />
        <Route
          path="notifications"
          element={<TechnicianNotificationsView notifications={notifications} />}
        />
      </Routes>
    </PortalLayout>
  );
};

const TechnicianDashboard: React.FC<{
  loading: boolean;
  jobs: TechnicianJob[];
  tickets: Ticket[];
}> = ({ loading, jobs, tickets }) => {
  const activeJobs = jobs.filter((j) => j.status !== 'Completed' && j.status !== 'Cancelled');
  const completedJobs = jobs.filter((j) => j.status === 'Completed');
  const openTickets = tickets.filter((t) => t.status !== 'closed' && t.status !== 'resolved');

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">Technician Dispatch Board</h1>
        <p className="text-sm text-slate-600">
          View only jobs and support visits explicitly assigned to you.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Active Assigned Jobs</p>
          <p className="mt-2 text-2xl font-bold text-[#0B1B3A] tabular-nums">
            {loading ? '—' : activeJobs.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Completed Jobs</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">
            {loading ? '—' : completedJobs.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Assigned Support Tickets</p>
          <p className="mt-2 text-2xl font-bold text-[#0891B2] tabular-nums">
            {loading ? '—' : openTickets.length}
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-[#0B1B3A]">Current Field Queue</h2>
          <Link to="/technician/jobs" className="text-xs font-semibold text-[#0891B2] hover:underline">
            View all jobs →
          </Link>
        </div>
        {activeJobs.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">No active field jobs in your queue.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {activeJobs.map((job) => (
              <Link
                key={job.id}
                to={`/technician/jobs/${job.id}`}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-[#0B1B3A]">{job.jobNumber}</span>
                    <span>·</span>
                    <span>{job.jobType.replace(/_/g, ' ').toUpperCase()}</span>
                    {job.scheduledDate && (
                      <>
                        <span>·</span>
                        <span className="tabular-nums">{formatDateIST(job.scheduledDate)}</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-900 mt-1">{job.customerName}</p>
                  <p className="text-xs text-slate-600">{job.serviceAddress}</p>
                </div>
                <StatusText status={job.status} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const TechnicianJobsList: React.FC<{ jobs: TechnicianJob[] }> = ({ jobs }) => {
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');
  const filtered = jobs.filter((j) => {
    if (filter === 'active') return j.status !== 'Completed' && j.status !== 'Cancelled';
    if (filter === 'completed') return j.status === 'Completed';
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">Assigned Field Jobs</h1>
        <div className="inline-flex p-1 bg-slate-200/70 rounded-lg self-start">
          {(['all', 'active', 'completed'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                filter === tab ? 'bg-white text-[#0B1B3A] shadow-sm' : 'text-slate-600'
              }`}
            >
              {tab.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          No jobs match this filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((job) => (
            <Link
              key={job.id}
              to={`/technician/jobs/${job.id}`}
              className="bg-white border border-slate-200 rounded-xl p-5 hover:border-[#0891B2] transition-colors block"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[#0B1B3A]">{job.jobNumber}</span>
                <StatusText status={job.status} />
              </div>
              <p className="text-base font-semibold text-slate-900 mt-2">{job.customerName}</p>
              <p className="text-xs text-slate-600 mt-1">{job.serviceAddress}</p>
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>{job.jobType.replace(/_/g, ' ')}</span>
                <span>{job.customerConfirmed ? 'Customer Confirmed' : 'Open'}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

const TechnicianJobDetail: React.FC<{ uid: string }> = ({ uid }) => {
  const { jobId } = useParams<{ jobId: string }>();
  const [job, setJob] = useState<TechnicianJob | null>(null);
  const [status, setStatus] = useState<TechnicianJobStatus>('Assigned');
  const [workNotes, setWorkNotes] = useState('');
  const [installationDetails, setInstallationDetails] = useState('');
  const [materialsUsed, setMaterialsUsed] = useState<MaterialUsedItem[]>([]);
  const [serialsText, setSerialsText] = useState('');
  const [beforeFiles, setBeforeFiles] = useState<File[]>([]);
  const [afterFiles, setAfterFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!jobId) return;
    const unsub = onSnapshot(doc(db, 'technicianJobs', jobId), (snap) => {
      if (snap.exists()) {
        const data = { id: snap.id, ...(snap.data() as TechnicianJob) };
        setJob(data);
        setStatus(data.status);
        setWorkNotes(data.workNotes || '');
        setInstallationDetails(data.installationDetails || '');
        setMaterialsUsed(data.materialsUsed || []);
        setSerialsText((data.deviceSerialNumbers || []).join(', '));
      }
    });
    return () => unsub();
  }, [jobId]);

  if (!job) {
    return <div className="text-sm text-slate-600">Loading job record...</div>;
  }

  const isLockedTerminal = job.status === 'Completed' || job.status === 'Cancelled';

  const handleAddMaterialRow = () => {
    setMaterialsUsed((prev) => [...prev, { name: '', quantity: 1, unit: 'pcs' }]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    setErrorMsg('');
    try {
      const serials = serialsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const cleanedMaterials = materialsUsed.filter((m) => m.name.trim().length > 0);
      await updateTechnicianJobWork({
        job,
        technicianUid: uid,
        status,
        workNotes,
        installationDetails,
        materialsUsed: cleanedMaterials,
        deviceSerialNumbers: serials,
        beforeFiles,
        afterFiles,
      });
      setBeforeFiles([]);
      setAfterFiles([]);
      setSavedMsg('Job progress, materials, and photos saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update job.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/technician/jobs" className="text-xs text-[#0891B2] hover:underline">
            ← Back to Assigned Jobs
          </Link>
          <h1 className="font-display text-2xl font-bold text-[#0B1B3A] mt-1">
            {job.jobNumber} · {job.jobType.replace(/_/g, ' ').toUpperCase()}
          </h1>
        </div>
        <StatusText status={job.status} />
      </div>

      {/* Customer Contact Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-xs text-slate-500">Customer Contact</p>
          <p className="font-semibold text-slate-900 mt-1">{job.customerName}</p>
          <a
            href={`tel:${job.customerPhone}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0891B2] hover:underline mt-1"
          >
            <Phone className="w-3.5 h-3.5" />
            {job.customerPhone}
          </a>
        </div>
        <div>
          <p className="text-xs text-slate-500">Service Address</p>
          <p className="flex items-start gap-1.5 text-slate-800 mt-1">
            <MapPin className="w-4 h-4 text-[#0891B2] shrink-0 mt-0.5" />
            <span>{job.serviceAddress}</span>
          </p>
        </div>
      </div>

      {job.customerConfirmed && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3 text-sm text-emerald-900">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Customer Confirmed Job Completion</p>
            <p className="text-xs mt-0.5">{job.customerConfirmationNote}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        {savedMsg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            {savedMsg}
          </div>
        )}
        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Job Status</label>
            <select
              disabled={isLockedTerminal}
              value={status}
              onChange={(e) => setStatus(e.target.value as TechnicianJobStatus)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
            >
              {JOB_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Device Serial Numbers (comma-separated)
            </label>
            <input
              type="text"
              disabled={isLockedTerminal}
              value={serialsText}
              onChange={(e) => setSerialsText(e.target.value)}
              placeholder="ONT-99881, CAM-44210, NVR-1102"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono disabled:bg-slate-100"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Installation / Configuration Details
          </label>
          <textarea
            rows={2}
            disabled={isLockedTerminal}
            value={installationDetails}
            onChange={(e) => setInstallationDetails(e.target.value)}
            placeholder="Optical power -18 dBm, NVR mobile P2P verified, Cat6 run 45m..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Field Work Notes</label>
          <textarea
            rows={3}
            disabled={isLockedTerminal}
            value={workNotes}
            onChange={(e) => setWorkNotes(e.target.value)}
            placeholder="Observations, client handover notes, pending material details..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          />
        </div>

        {/* Materials Used */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-medium text-slate-700">Materials Used</label>
            {!isLockedTerminal && (
              <button
                type="button"
                onClick={handleAddMaterialRow}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0891B2] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Material
              </button>
            )}
          </div>
          {materialsUsed.length === 0 ? (
            <p className="text-xs text-slate-500">No materials recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {materialsUsed.map((mat, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    disabled={isLockedTerminal}
                    value={mat.name}
                    onChange={(e) =>
                      setMaterialsUsed((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, name: e.target.value } : m))
                      )
                    }
                    placeholder="Material name (e.g. Cat6 Cable)"
                    className="col-span-6 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    disabled={isLockedTerminal}
                    value={mat.quantity}
                    onChange={(e) =>
                      setMaterialsUsed((prev) =>
                        prev.map((m, i) =>
                          i === idx ? { ...m, quantity: Number(e.target.value) } : m
                        )
                      )
                    }
                    className="col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums"
                  />
                  <input
                    type="text"
                    disabled={isLockedTerminal}
                    value={mat.unit}
                    onChange={(e) =>
                      setMaterialsUsed((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, unit: e.target.value } : m))
                      )
                    }
                    placeholder="meters/pcs"
                    className="col-span-3 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  {!isLockedTerminal && (
                    <button
                      type="button"
                      onClick={() =>
                        setMaterialsUsed((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove material"
                      className="col-span-1 p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Before / After Photos */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Upload Before Photos
            </label>
            {!isLockedTerminal && (
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={(e) => setBeforeFiles(Array.from(e.target.files || []))}
                className="w-full text-xs text-slate-600 mb-2"
              />
            )}
            <div className="flex flex-wrap gap-2">
              {(job.beforePhotoUrls || []).map((url, idx) => {
                const safe = safeUrl(url);
                return safe ? (
                  <a key={idx} href={safe} target="_blank" rel="noreferrer" className="w-16 h-16 rounded border border-slate-200 overflow-hidden block">
                    <img src={safe} alt={`Before ${idx + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </a>
                ) : null;
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Upload After Photos
            </label>
            {!isLockedTerminal && (
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={(e) => setAfterFiles(Array.from(e.target.files || []))}
                className="w-full text-xs text-slate-600 mb-2"
              />
            )}
            <div className="flex flex-wrap gap-2">
              {(job.afterPhotoUrls || []).map((url, idx) => {
                const safe = safeUrl(url);
                return safe ? (
                  <a key={idx} href={safe} target="_blank" rel="noreferrer" className="w-16 h-16 rounded border border-slate-200 overflow-hidden block">
                    <img src={safe} alt={`After ${idx + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </a>
                ) : null;
              })}
            </div>
          </div>
        </div>

        {!isLockedTerminal ? (
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#0B1B3A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#132954] cursor-pointer"
          >
            {saving ? 'Saving Updates...' : 'Save Job Update'}
          </button>
        ) : (
          <p className="text-xs text-slate-500">
            This job is in terminal status ({job.status}). Contact Admin to reopen if needed.
          </p>
        )}
      </form>
    </div>
  );
};

const TechnicianTicketsList: React.FC<{ tickets: Ticket[] }> = ({ tickets }) => (
  <div className="space-y-6">
    <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">Assigned Support Tickets</h1>
    {tickets.length === 0 ? (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
        No support tickets assigned to you.
      </div>
    ) : (
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {tickets.map((t) => (
          <Link
            key={t.id}
            to={`/technician/tickets/${t.id}`}
            className="p-5 flex items-center justify-between gap-4 hover:bg-slate-50"
          >
            <div>
              <p className="font-mono text-xs font-semibold text-[#0B1B3A]">{t.ticketNumber}</p>
              <p className="font-semibold text-slate-900 mt-0.5">{t.subject}</p>
              <p className="text-xs text-slate-600">
                {t.customerName} · {t.serviceAddress}
              </p>
            </div>
            <StatusText status={t.status} />
          </Link>
        ))}
      </div>
    )}
  </div>
);

const TechnicianTicketThread: React.FC<{ uid: string; techName: string }> = ({ uid, techName }) => {
  const { ticketId } = useParams<{ ticketId: string }>();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [reply, setReply] = useState('');
  const [status, setStatus] = useState<Ticket['status']>('in_progress');

  useEffect(() => {
    if (!ticketId) return;
    getDoc(doc(db, 'tickets', ticketId)).then((snap) => {
      if (snap.exists()) {
        const t = { id: snap.id, ...(snap.data() as Ticket) };
        setTicket(t);
        setStatus(t.status);
      }
    });
    const unsub = onSnapshot(
      query(
        collection(db, 'ticketMessages'),
        where('ticketId', '==', ticketId),
        where('assignedTechnicianId', '==', uid),
        orderBy('createdAt', 'asc'),
        limit(100)
      ),
      (snap) => {
        setMessages(snap.docs.map((d) => ({ id: d.id, ...(d.data() as TicketMessage) })));
      }
    );
    return () => unsub();
  }, [ticketId, uid]);

  const handleStatusChange = async (next: Ticket['status']) => {
    if (!ticket) return;
    setStatus(next);
    await updateDoc(doc(db, 'tickets', ticket.id!), {
      status: next,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
    await addTicketMessage({
      ticket,
      senderId: uid,
      senderName: techName,
      senderRole: 'technician',
      message: `Ticket status updated to ${next.replace('_', ' ')}`,
      isStatusEvent: true,
    });
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket || !reply.trim()) return;
    await addTicketMessage({
      ticket,
      senderId: uid,
      senderName: techName,
      senderRole: 'technician',
      message: reply.trim(),
    });
    setReply('');
  };

  if (!ticket) return <div className="text-sm text-slate-600">Loading assigned ticket...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/technician/tickets" className="text-xs text-[#0891B2] hover:underline">
            ← Back to Tickets
          </Link>
          <h1 className="font-display text-2xl font-bold text-[#0B1B3A] mt-1">{ticket.subject}</h1>
          <p className="text-xs text-slate-600 mt-1">
            {ticket.customerName} ({ticket.customerPhone}) · {ticket.serviceAddress}
          </p>
        </div>
        <select
          value={status}
          onChange={(e) => handleStatusChange(e.target.value as Ticket['status'])}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="assigned">Assigned</option>
          <option value="in_progress">In Progress</option>
          <option value="waiting_customer">Waiting Customer</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {messages.map((m) => (
            <div key={m.id} className="rounded-lg border border-slate-200 p-3 text-sm">
              <div className="flex justify-between text-xs text-slate-500 mb-1">
                <span className="font-semibold text-slate-800">{m.senderName}</span>
                <span className="tabular-nums">{formatDateTimeIST(m.createdAt)}</span>
              </div>
              <p>{m.message}</p>
            </div>
          ))}
        </div>
        <form onSubmit={handleReply} className="flex gap-2 pt-3 border-t border-slate-100">
          <input
            type="text"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Add field diagnostic note or reply..."
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#0B1B3A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
};

const TechnicianNotificationsView: React.FC<{ notifications: AppNotification[] }> = ({
  notifications,
}) => (
  <div className="space-y-6">
    <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">Dispatch Alerts</h1>
    <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
      {notifications.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500">No dispatch alerts.</div>
      ) : (
        notifications.map((n) => (
          <div key={n.id} className="p-5">
            <p className="text-sm font-semibold text-slate-900">{n.title}</p>
            <p className="text-xs text-slate-600 mt-1">{n.body}</p>
            <p className="text-xs text-slate-400 mt-1 tabular-nums">{formatDateTimeIST(n.createdAt)}</p>
          </div>
        ))
      )}
    </div>
  </div>
);
