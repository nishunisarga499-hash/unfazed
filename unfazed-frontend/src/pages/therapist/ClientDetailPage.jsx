import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/layout/DashboardLayout';
import {
  getClientByIdAPI,
  updateClientAPI,
  archiveClientAPI,
  resendIntakeLinkAPI,
} from '../../api/client';
import { paymentAPI } from '../../api';
import { getNotesByClientAPI } from '../../api/note';
import NoteModal from '../../components/notes/NoteModal';
import Spinner from '../../components/ui/Spinner';
import Alert from '../../components/ui/Alert';
import { format } from 'date-fns';
import clsx from 'clsx';

const ClientDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [client, setClient] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Active tab state: 'intake', 'sessions', 'consent', 'notes', 'payments'
  const [activeTab, setActiveTab] = useState('intake');

  // Notes editing state
  const [notes, setNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesFeedback, setNotesFeedback] = useState('');

  // Status updating
  const [statusUpdating, setStatusUpdating] = useState(false);

  // Link copy feedback
  const [copiedLink, setCopiedLink] = useState(false);

  // Billing & Payments (Module 4)
  const [clientPayments, setClientPayments] = useState([]);
  const [clientPackages, setClientPackages] = useState([]);
  const [paymentsLoading, setPaymentsLoading] = useState(false);

  // Clinical Session Notes (Module 5)
  const [clientClinicalNotes, setClientClinicalNotes] = useState([]);
  const [loadingClinicalNotes, setLoadingClinicalNotes] = useState(false);
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [selectedNoteForEdit, setSelectedNoteForEdit] = useState(null);

  const fetchClinicalNotes = useCallback(async () => {
    if (!id) return;
    setLoadingClinicalNotes(true);
    try {
      const res = await getNotesByClientAPI(id);
      setClientClinicalNotes(res.data?.data?.notes || []);
    } catch {
      setClientClinicalNotes([]);
    } finally {
      setLoadingClinicalNotes(false);
    }
  }, [id]);

  const fetchPaymentsData = useCallback(async () => {
    if (!id) return;
    setPaymentsLoading(true);
    try {
      const [payRes, pkgRes] = await Promise.all([
        paymentAPI.paymentAPI.getHistory(id).catch(() => ({ data: { data: { payments: [] } } })),
        paymentAPI.paymentAPI.getClientPackages(id).catch(() => ({ data: { data: { packagePurchases: [] } } })),
      ]);
      setClientPayments(payRes.data?.data?.payments || []);
      setClientPackages(pkgRes.data?.data?.packagePurchases || []);
    } catch {
      // Continue
    } finally {
      setPaymentsLoading(false);
    }
  }, [id]);

  const fetchClientData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getClientByIdAPI(id);
      const data = res.data.data;
      setClient(data.client);
      setSessions(data.sessions || []);
      setNotes(data.client.notes || '');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load client profile.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) {
      fetchClientData();
      fetchPaymentsData();
      fetchClinicalNotes();
    }
  }, [id, fetchClientData, fetchPaymentsData, fetchClinicalNotes]);

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    setNotesFeedback('');
    try {
      await updateClientAPI(id, { notes });
      setNotesFeedback('Notes saved successfully!');
      setTimeout(() => setNotesFeedback(''), 3000);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save notes.');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleArchive = async () => {
    if (!window.confirm('Are you sure you want to archive this client?')) return;
    setStatusUpdating(true);
    try {
      await archiveClientAPI(id);
      fetchClientData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to archive client.');
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleResendIntake = async () => {
    try {
      const res = await resendIntakeLinkAPI(id);
      const intakeUrl = `${window.location.origin}/intake/${res.data.data.intakeToken}`;
      await navigator.clipboard.writeText(intakeUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3500);
    } catch {
      alert('Failed to generate intake link.');
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="py-24 text-center">
          <Spinner size="lg" className="mx-auto mb-3" />
          <p className="text-xs text-gray-500">Loading client clinical profile…</p>
        </div>
      </DashboardLayout>
    );
  }

  if (error || !client) {
    return (
      <DashboardLayout>
        <div className="max-w-md mx-auto py-16 text-center">
          <span className="text-4xl block mb-2">🔍</span>
          <h2 className="text-lg font-bold text-gray-900 mb-2">Client Not Found</h2>
          <Alert type="error" message={error || 'Client record not found'} className="mb-4" />
          <button onClick={() => navigate('/clients')} className="btn-primary text-xs">
            ← Back to Clients List
          </button>
        </div>
      </DashboardLayout>
    );
  }

  const { intakeForm, consent } = client;
  const isIntakeDone = client.intakeStatus === 'completed';

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <Link to="/clients" className="hover:text-primary-600 font-medium">
            ← Clients CRM
          </Link>
          <span>/</span>
          <span className="text-gray-900 font-bold">{client.name}</span>
        </div>

        {/* Client Hero Profile Card */}
        <div className="card border border-gray-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-full bg-gradient-to-br from-primary-500 to-indigo-600 text-white flex items-center justify-center text-xl font-bold flex-shrink-0 shadow-sm">
                {client.name?.[0] || 'C'}
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-xl font-bold text-gray-900">{client.name}</h1>
                  <span
                    className={clsx(
                      'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider',
                      client.status === 'active' && 'bg-emerald-50 text-emerald-700 border border-emerald-200',
                      client.status === 'inactive' && 'bg-gray-100 text-gray-600',
                      client.status === 'archived' && 'bg-rose-50 text-rose-700 border border-rose-200'
                    )}
                  >
                    {client.status}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 mt-1">
                  <span>✉️ {client.email}</span>
                  <span>•</span>
                  <span>📞 {client.phone}</span>
                  {intakeForm?.personal?.city && (
                    <>
                      <span>•</span>
                      <span>📍 {intakeForm.personal.city}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Top Quick Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/chat?clientId=${client._id}`}
                className="btn-secondary text-xs flex items-center gap-1.5 border-primary-200 text-primary-700 hover:bg-primary-50"
              >
                <span>💬</span>
                <span>Message</span>
              </Link>
              {!isIntakeDone && (
                <button
                  onClick={handleResendIntake}
                  className="btn-primary text-xs flex items-center gap-1.5"
                >
                  <span>🔗</span>
                  <span>{copiedLink ? 'Link Copied! ✓' : 'Copy Intake Link'}</span>
                </button>
              )}
              {client.status !== 'archived' && (
                <button
                  disabled={statusUpdating}
                  onClick={handleArchive}
                  className="btn-secondary text-xs text-rose-600 hover:text-rose-700 border-rose-200"
                >
                  Archive
                </button>
              )}
            </div>
          </div>

          {/* Quick Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 mt-4 border-t border-gray-100 text-xs">
            <div>
              <span className="text-gray-400 block text-[10px] uppercase font-bold">
                Intake Status
              </span>
              <span
                className={clsx(
                  'font-bold mt-0.5 inline-block',
                  isIntakeDone ? 'text-emerald-700' : 'text-amber-600'
                )}
              >
                {isIntakeDone ? '✓ Completed' : '⏳ Pending Form'}
              </span>
            </div>
            <div>
              <span className="text-gray-400 block text-[10px] uppercase font-bold">
                Consent Status
              </span>
              <span
                className={clsx(
                  'font-bold mt-0.5 inline-block',
                  consent?.accepted ? 'text-emerald-700' : 'text-amber-600'
                )}
              >
                {consent?.accepted ? '✓ Signed (v1.0)' : 'Pending'}
              </span>
            </div>
            <div>
              <span className="text-gray-400 block text-[10px] uppercase font-bold">
                Total Sessions
              </span>
              <span className="font-bold text-gray-900 mt-0.5 inline-block">
                {sessions.length} booked
              </span>
            </div>
            <div>
              <span className="text-gray-400 block text-[10px] uppercase font-bold">
                Client Since
              </span>
              <span className="font-bold text-gray-900 mt-0.5 inline-block">
                {format(new Date(client.createdAt), 'MMM d, yyyy')}
              </span>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-gray-200 gap-6 text-xs font-semibold text-gray-500 overflow-x-auto">
          {[
            { id: 'intake', label: 'Clinical Intake Data', icon: '📋' },
            { id: 'consent', label: 'Informed Consent Record', icon: '📜' },
            { id: 'sessions', label: `Session History (${sessions.length})`, icon: '🗓️' },
            { id: 'notes', label: 'Therapist Private Notes', icon: '📝' },
            { id: 'payments', label: 'Billing & Invoicing', icon: '₹' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={clsx(
                'py-3 flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap',
                activeTab === tab.id
                  ? 'border-primary-600 text-primary-700 font-bold'
                  : 'border-transparent hover:text-gray-900'
              )}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: CLINICAL INTAKE DATA */}
        {activeTab === 'intake' && (
          <div className="space-y-6">
            {!isIntakeDone ? (
              <div className="card bg-amber-50/70 border border-amber-200 p-6 text-center">
                <span className="text-3xl block mb-2">⏳</span>
                <h3 className="text-sm font-bold text-gray-800">
                  Client Has Not Completed Intake Yet
                </h3>
                <p className="text-xs text-gray-600 max-w-md mx-auto mt-1 mb-4">
                  Share the secure intake link with {client.name} so they can fill in their background,
                  emergency contacts, presenting issues, and accept informed consent.
                </p>
                <button
                  onClick={handleResendIntake}
                  className="btn-primary text-xs mx-auto flex items-center gap-1.5"
                >
                  <span>🔗</span>
                  <span>{copiedLink ? 'Link Copied! ✓' : 'Copy Direct Intake Link'}</span>
                </button>
              </div>
            ) : (
              <>
                {/* Emergency Contact Highlight Card */}
                {intakeForm?.emergencyContact?.name && (
                  <div className="card border-2 border-amber-300 bg-amber-50/30">
                    <h3 className="text-xs font-bold text-amber-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <span>🚨</span> Clinical Emergency Contact
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-gray-800">
                      <div>
                        <span className="text-gray-400 block text-[10px]">Name:</span>
                        <span className="font-bold">{intakeForm.emergencyContact.name}</span>
                      </div>
                      <div>
                        <span className="text-gray-400 block text-[10px]">Relationship:</span>
                        <span className="font-bold">{intakeForm.emergencyContact.relation}</span>
                      </div>
                      <div>
                        <span className="text-gray-400 block text-[10px]">Phone:</span>
                        <span className="font-bold font-mono text-primary-700">
                          {intakeForm.emergencyContact.phone}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Presenting Concerns Card */}
                <div className="card space-y-4">
                  <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    <span>🧠</span> Presenting Concerns & Therapy Goals
                  </h3>

                  {intakeForm?.presentingConcerns?.primaryReasons?.length > 0 && (
                    <div>
                      <span className="text-xs text-gray-400 block mb-1.5">Primary Issues:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {intakeForm.presentingConcerns.primaryReasons.map((issue, idx) => (
                          <span
                            key={idx}
                            className="bg-primary-50 text-primary-700 px-2.5 py-1 rounded-full text-xs font-medium border border-primary-100"
                          >
                            {issue}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {intakeForm?.presentingConcerns?.description && (
                    <div>
                      <span className="text-xs text-gray-400 block mb-1">
                        Client Narrative / Presenting Situation:
                      </span>
                      <p className="text-xs text-gray-700 bg-gray-50 p-3 rounded-xl border border-gray-100 leading-relaxed whitespace-pre-line">
                        {intakeForm.presentingConcerns.description}
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    {intakeForm?.presentingConcerns?.goals && (
                      <div>
                        <span className="text-gray-400 block text-[10px] uppercase font-bold">
                          Therapy Goals
                        </span>
                        <p className="font-medium text-gray-800 mt-0.5">
                          {intakeForm.presentingConcerns.goals}
                        </p>
                      </div>
                    )}
                    {intakeForm?.presentingConcerns?.severity && (
                      <div>
                        <span className="text-gray-400 block text-[10px] uppercase font-bold">
                          Self-Reported Distress Level
                        </span>
                        <span className="font-bold uppercase text-amber-700 mt-0.5 inline-block">
                          {intakeForm.presentingConcerns.severity}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Medical & Psychiatric History */}
                <div className="card space-y-4">
                  <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    <span>💊</span> Medical & Psychiatric History
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="text-gray-400 block text-[10px] uppercase font-bold">
                        Current Medications
                      </span>
                      <p className="font-medium text-gray-800 mt-0.5">
                        {intakeForm?.medicalHistory?.currentMedications || 'None reported'}
                      </p>
                    </div>
                    <div>
                      <span className="text-gray-400 block text-[10px] uppercase font-bold">
                        Chronic Medical Conditions
                      </span>
                      <p className="font-medium text-gray-800 mt-0.5">
                        {intakeForm?.medicalHistory?.medicalConditions || 'None reported'}
                      </p>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-gray-400 block text-[10px] uppercase font-bold">
                        Previous Therapy Experience
                      </span>
                      <p className="font-medium text-gray-800 mt-0.5">
                        {intakeForm?.medicalHistory?.previousTherapy
                          ? `Yes — ${intakeForm?.medicalHistory?.previousTherapyDetails || 'Details not specified'}`
                          : 'First time attending therapy'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Personal & Preferences */}
                <div className="card space-y-3">
                  <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    <span>🎯</span> Personal Background & Format Preferences
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-gray-400 block text-[10px]">DOB:</span>
                      <span className="font-medium">
                        {intakeForm?.personal?.dob
                          ? format(new Date(intakeForm.personal.dob), 'MMM d, yyyy')
                          : 'Not given'}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-400 block text-[10px]">Gender / Pronouns:</span>
                      <span className="font-medium capitalize">
                        {intakeForm?.personal?.gender || 'N/A'}{' '}
                        {intakeForm?.personal?.pronouns && `(${intakeForm.personal.pronouns})`}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-400 block text-[10px]">Preferred Format:</span>
                      <span className="font-medium capitalize">
                        {intakeForm?.preferences?.preferredFormat || 'Video call'}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-400 block text-[10px]">Language:</span>
                      <span className="font-medium">
                        {intakeForm?.preferences?.preferredLanguage || 'English'}
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 2: INFORMED CONSENT RECORD */}
        {activeTab === 'consent' && (
          <div className="card space-y-4">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <span>📜</span> Electronic Informed Consent Audit Record
            </h3>

            {consent?.accepted ? (
              <div className="space-y-4">
                <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-900 space-y-2">
                  <p className="font-bold flex items-center gap-1.5 text-emerald-800">
                    <span>✓</span> Legally Acknowledged & Electronically Signed
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                    <div>
                      <span className="text-emerald-600 block text-[10px]">Signed Date & Time:</span>
                      <span className="font-semibold">
                        {format(new Date(consent.acceptedAt), 'EEEE, MMMM d, yyyy h:mm:ss a')} (IST)
                      </span>
                    </div>
                    <div>
                      <span className="text-emerald-600 block text-[10px]">Agreement Version:</span>
                      <span className="font-semibold">{consent.consentVersion || 'v1.0'}</span>
                    </div>
                  </div>
                </div>

                {/* Audit Trail Details */}
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 text-xs text-gray-600 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
                    Legal Digital Audit Trail
                  </span>
                  <p className="flex justify-between">
                    <span className="text-gray-400">Client IP Address:</span>
                    <span className="font-mono font-semibold text-gray-800">
                      {consent.ipAddress || '127.0.0.1'}
                    </span>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-gray-400">User-Agent / Device:</span>
                    <span className="font-mono text-[11px] text-gray-800 max-w-md truncate">
                      {consent.userAgent || 'Web Browser'}
                    </span>
                  </p>
                </div>

                {/* Agreement Text Accordion */}
                <div className="border border-gray-200 rounded-xl p-4 text-xs text-gray-700 bg-white">
                  <h4 className="font-bold mb-2">Signed Agreement Terms:</h4>
                  <p className="whitespace-pre-line text-xs font-mono text-gray-600 max-h-48 overflow-y-auto bg-gray-50 p-3 rounded-lg">
                    {consent.consentText}
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center bg-gray-50 rounded-xl border border-dashed border-gray-200">
                <span className="text-3xl block mb-2">⏳</span>
                <p className="text-xs font-bold text-gray-700">Consent Signature Pending</p>
                <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1 mb-3">
                  Client has not yet electronically signed the telehealth informed consent agreement.
                </p>
                <button onClick={handleResendIntake} className="btn-secondary text-xs">
                  Copy Intake & Consent Link
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SESSION HISTORY */}
        {activeTab === 'sessions' && (
          <div className="card space-y-4 p-0 overflow-hidden border border-gray-200">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900">
                Session History ({sessions.length})
              </h3>
              <Link to="/calendar" className="text-xs text-primary-600 hover:underline font-semibold">
                View in Calendar →
              </Link>
            </div>

            {sessions.length === 0 ? (
              <div className="py-12 text-center text-xs text-gray-400">
                No sessions booked yet for this client.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-gray-500 uppercase text-[10px] tracking-wider font-semibold">
                    <tr>
                      <th className="py-2.5 px-4">Date & Time</th>
                      <th className="py-2.5 px-4">Service</th>
                      <th className="py-2.5 px-4">Duration</th>
                      <th className="py-2.5 px-4">Fee</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4">Intake Gating</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {sessions.map((sess) => (
                      <tr key={sess._id} className="hover:bg-gray-50/50">
                        <td className="py-3 px-4 font-semibold text-gray-900">
                          {format(new Date(sess.slotStart), 'MMM d, yyyy h:mm a')}
                        </td>
                        <td className="py-3 px-4 text-gray-700">{sess.service?.name}</td>
                        <td className="py-3 px-4 text-gray-500">{sess.service?.duration} mins</td>
                        <td className="py-3 px-4 font-bold text-primary-700">
                          ₹{sess.service?.price}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={clsx(
                              'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase',
                              sess.status === 'confirmed' && 'bg-emerald-50 text-emerald-700',
                              sess.status === 'completed' && 'bg-blue-50 text-blue-700',
                              sess.status === 'cancelled' && 'bg-rose-50 text-rose-700'
                            )}
                          >
                            {sess.status}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {sess.isGated ? (
                            <span className="text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full font-bold border border-amber-200">
                              ⚠️ Gated (Pending Intake)
                            </span>
                          ) : (
                            <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-bold">
                              ✓ Cleared
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: THERAPIST CLINICAL DOCUMENTATION (Module 5) */}
        {activeTab === 'notes' && (
          <div className="space-y-6">
            {/* Header with CTA */}
            <div className="card p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                <div>
                  <h3 className="text-base font-bold text-gray-900">Clinical Session Documentation</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Structured SOAP, DAP, and session progress notes for {client.name}.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setSelectedNoteForEdit(null);
                    setIsNoteModalOpen(true);
                  }}
                  className="btn-primary text-xs flex items-center gap-1.5 self-start sm:self-auto px-3.5 py-2"
                >
                  <span>➕</span>
                  <span>New Clinical Note</span>
                </button>
              </div>

              {/* List of Clinical Notes */}
              {loadingClinicalNotes ? (
                <div className="flex py-10 items-center justify-center">
                  <Spinner size="md" />
                </div>
              ) : clientClinicalNotes.length === 0 ? (
                <div className="text-center py-8 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                  <span className="text-2xl">📝</span>
                  <p className="text-xs font-semibold text-gray-700 mt-1">No Clinical Notes Recorded Yet</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Click "New Clinical Note" above to write a SOAP, DAP, or free-form session note.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {clientClinicalNotes.map((note) => (
                    <div
                      key={note._id}
                      onClick={() => {
                        setSelectedNoteForEdit(note);
                        setIsNoteModalOpen(true);
                      }}
                      className="p-4 rounded-xl border border-gray-200 hover:border-primary-300 hover:shadow-sm bg-white cursor-pointer transition-all space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-base">
                            {note.templateType === 'soap' ? '🩺' : note.templateType === 'dap' ? '📋' : '📝'}
                          </span>
                          <span className="text-sm font-bold text-gray-900">{note.title}</span>
                          {note.isLocked && (
                            <span className="text-[11px] text-emerald-600 font-medium">🛡️ Locked</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                            {note.templateType.toUpperCase()}
                          </span>
                          {note.visibility === 'private' ? (
                            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              🔒 Private
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                              🌐 Shared
                            </span>
                          )}
                        </div>
                      </div>

                      {note.summary && (
                        <p className="text-xs text-gray-600 italic bg-gray-50 p-2 rounded border border-gray-100">
                          “{note.summary}”
                        </p>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-gray-400 pt-1">
                        <span>
                          {new Date(note.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span className="text-primary-600 font-medium hover:underline">
                          Open in Editor →
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Internal Scratchpad */}
            <div className="card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                    Quick CRM Scratchpad
                  </h4>
                  <p className="text-[11px] text-gray-400">
                    Informal therapist notes for this client record (never shared with client).
                  </p>
                </div>
                {notesFeedback && (
                  <span className="text-xs text-emerald-700 font-semibold bg-emerald-50 px-2.5 py-1 rounded-lg">
                    {notesFeedback}
                  </span>
                )}
              </div>

              <textarea
                rows={4}
                placeholder="Internal client CRM scratchpad..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="input-field text-xs font-mono"
              />

              <div className="flex justify-end pt-1">
                <button
                  disabled={savingNotes}
                  onClick={handleSaveNotes}
                  className="btn-secondary text-xs flex items-center gap-1.5"
                >
                  {savingNotes && <Spinner size="sm" />}
                  <span>Save Scratchpad</span>
                </button>
              </div>
            </div>

            {/* Note Editor Modal */}
            <NoteModal
              isOpen={isNoteModalOpen}
              onClose={() => setIsNoteModalOpen(false)}
              onSuccess={fetchClinicalNotes}
              clients={[client]}
              preselectedClientId={client._id}
              initialNote={selectedNoteForEdit}
            />
          </div>
        )}

        {/* TAB 5: BILLING, PACKAGES & INVOICES (Module 4) */}
        {activeTab === 'payments' && (
          <div className="space-y-6">
            {/* Active Packages Summary */}
            <div className="card p-5 space-y-3">
              <h3 className="text-sm font-bold text-gray-900 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span>📦</span> Client Package Credits
                </span>
                <span className="text-xs text-gray-400 font-normal">
                  {clientPackages.length} package(s) on file
                </span>
              </h3>

              {paymentsLoading ? (
                <div className="py-4 text-center">
                  <Spinner size="sm" />
                </div>
              ) : clientPackages.length === 0 ? (
                <div className="bg-gray-50 p-4 rounded-xl text-center text-xs text-gray-500 border border-gray-100">
                  No active session packages purchased for this client yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {clientPackages.map((pkg) => (
                    <div
                      key={pkg._id}
                      className={clsx(
                        'p-4 rounded-xl border text-xs space-y-2',
                        pkg.status === 'active'
                          ? 'bg-indigo-50/50 border-indigo-200'
                          : 'bg-gray-50 border-gray-200 opacity-75'
                      )}
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-gray-900">{pkg.packageName}</span>
                        <span
                          className={clsx(
                            'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase',
                            pkg.status === 'active' && 'bg-emerald-100 text-emerald-800',
                            pkg.status === 'exhausted' && 'bg-gray-200 text-gray-700',
                            pkg.status === 'expired' && 'bg-rose-100 text-rose-700'
                          )}
                        >
                          {pkg.status}
                        </span>
                      </div>

                      <div className="flex justify-between text-gray-600 pt-1">
                        <span>Remaining Sessions:</span>
                        <span className="font-extrabold text-indigo-700">
                          {pkg.remainingSessions} / {pkg.totalSessions} credits
                        </span>
                      </div>

                      <div className="flex justify-between text-[11px] text-gray-500">
                        <span>Expires On:</span>
                        <span>{format(new Date(pkg.expiresAt), 'MMM d, yyyy')}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Payment Transactions & Invoices Table */}
            <div className="card p-0 overflow-hidden shadow-xs border border-gray-200">
              <div className="p-4 border-b border-gray-100 flex justify-between items-center">
                <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <span>💳</span> Payment History & Tax Invoices
                </h3>
                <span className="text-xs text-gray-400">
                  Total Paid: ₹{clientPayments.filter((p) => p.status === 'captured').reduce((s, p) => s + p.amount, 0).toLocaleString('en-IN')}
                </span>
              </div>

              {clientPayments.length === 0 ? (
                <div className="p-8 text-center text-xs text-gray-500">
                  No billing transactions recorded for this client.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Payment Type</th>
                        <th className="py-3 px-4">Amount</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Invoice #</th>
                        <th className="py-3 px-4 text-right">Download</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {clientPayments.map((p) => (
                        <tr key={p._id} className="hover:bg-gray-50/60 transition-colors">
                          <td className="py-3 px-4 font-medium text-gray-600">
                            {format(new Date(p.createdAt), 'MMM d, yyyy h:mm a')}
                          </td>
                          <td className="py-3 px-4 capitalize font-medium text-gray-800">
                            {p.paymentType === 'session_fee' && '🩺 Session Fee'}
                            {p.paymentType === 'package_purchase' && '📦 Package Buy'}
                            {p.paymentType === 'package_redemption' && '🎟️ Package Credit'}
                          </td>
                          <td className="py-3 px-4 font-bold text-gray-900">
                            {p.amount === 0 ? '₹0 (Credit)' : `₹${p.amount.toLocaleString('en-IN')}`}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={clsx(
                                'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase',
                                p.status === 'captured' && 'bg-emerald-50 text-emerald-700',
                                p.status === 'created' && 'bg-amber-50 text-amber-700',
                                p.status === 'failed' && 'bg-rose-50 text-rose-700'
                              )}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-gray-600">
                            {p.invoiceNumber || '—'}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {p.status === 'captured' ? (
                              <a
                                href={paymentAPI.paymentAPI.getInvoiceDownloadUrl(p._id)}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 hover:text-primary-800 bg-primary-50 px-2 py-1 rounded"
                              >
                                <span>📄</span> PDF
                              </a>
                            ) : (
                              <span className="text-gray-300">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default ClientDetailPage;
