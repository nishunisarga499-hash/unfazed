import React, { useState, useEffect } from 'react';
import NoteEditor from './NoteEditor';
import { NOTE_TEMPLATES } from '../../utils/noteTemplates';
import { createNoteAPI, updateNoteAPI } from '../../api/note';
import { listSessionsAPI } from '../../api/scheduling';
import Spinner from '../ui/Spinner';
import clsx from 'clsx';

const NoteModal = ({
  isOpen,
  onClose,
  onSuccess,
  clients = [],
  initialNote = null,
  preselectedClientId = null,
  preselectedSessionId = null,
}) => {
  const isEditing = Boolean(initialNote && initialNote._id);

  const [clientId, setClientId] = useState(
    initialNote?.client?._id || initialNote?.client || preselectedClientId || ''
  );
  const [sessionId, setSessionId] = useState(
    initialNote?.session?._id || initialNote?.session || preselectedSessionId || ''
  );
  const [title, setTitle] = useState(initialNote?.title || 'Session Note');
  const [visibility, setVisibility] = useState(initialNote?.visibility || 'private');
  const [templateType, setTemplateType] = useState(initialNote?.templateType || 'blank');
  const [summary, setSummary] = useState(initialNote?.summary || '');
  const [isLocked, setIsLocked] = useState(Boolean(initialNote?.isLocked));

  // Editor content states
  const [editorHtml, setEditorHtml] = useState(
    initialNote?.htmlContent || NOTE_TEMPLATES[templateType]?.initialHtml || ''
  );
  const [editorJson, setEditorJson] = useState(initialNote?.content || null);

  const [clientSessions, setClientSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [upgradeRequired, setUpgradeRequired] = useState(false);

  // Sync state if initialNote or preselected props change
  useEffect(() => {
    if (initialNote) {
      setClientId(initialNote.client?._id || initialNote.client || '');
      setSessionId(initialNote.session?._id || initialNote.session || '');
      setTitle(initialNote.title || 'Session Note');
      setVisibility(initialNote.visibility || 'private');
      setTemplateType(initialNote.templateType || 'blank');
      setSummary(initialNote.summary || '');
      setIsLocked(Boolean(initialNote.isLocked));
      setEditorHtml(initialNote.htmlContent || '');
      setEditorJson(initialNote.content || null);
    } else {
      setClientId(preselectedClientId || (clients[0]?._id ?? ''));
      setSessionId(preselectedSessionId || '');
      setTitle('Session Note');
      setVisibility('private');
      setTemplateType('blank');
      setSummary('');
      setIsLocked(false);
      setEditorHtml(NOTE_TEMPLATES.blank.initialHtml);
      setEditorJson(null);
    }
    setError(null);
    setUpgradeRequired(false);
  }, [initialNote, preselectedClientId, preselectedSessionId, isOpen, clients]);

  // Load client sessions when clientId changes
  useEffect(() => {
    if (!clientId) {
      setClientSessions([]);
      return;
    }
    setLoadingSessions(true);
    listSessionsAPI({ clientId })
      .then((res) => {
        setClientSessions(res.data.data.sessions || []);
      })
      .catch(() => {
        setClientSessions([]);
      })
      .finally(() => {
        setLoadingSessions(false);
      });
  }, [clientId]);

  // Handle template selection change
  const handleTemplateChange = (newTemplateId) => {
    if (newTemplateId === templateType) return;
    setTemplateType(newTemplateId);
    const tmpl = NOTE_TEMPLATES[newTemplateId];
    if (tmpl) {
      setEditorHtml(tmpl.initialHtml);
      // Auto-update title if default
      if (title === 'Session Note' || title.includes('SOAP') || title.includes('DAP')) {
        setTitle(newTemplateId === 'soap' ? 'SOAP Progress Note' : newTemplateId === 'dap' ? 'DAP Clinical Note' : 'Session Note');
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!clientId) {
      setError('Please select a client for this note.');
      return;
    }
    if (!title.trim()) {
      setError('Please provide a title for this note.');
      return;
    }

    setSubmitting(true);
    setError(null);

    const payload = {
      clientId,
      sessionId: sessionId || null,
      title: title.trim(),
      visibility,
      templateType,
      content: editorJson,
      htmlContent: editorHtml,
      summary: summary.trim(),
      isLocked,
    };

    try {
      if (isEditing) {
        await updateNoteAPI(initialNote._id, payload);
      } else {
        await createNoteAPI(payload);
      }
      onSuccess();
      onClose();
    } catch (err) {
      const isUpgrade = Boolean(
        err.response?.data?.upgradeRequired ||
        err.response?.data?.data?.upgradeRequired ||
        err.response?.data?.message?.includes('subscription tier')
      );
      setUpgradeRequired(isUpgrade);
      setError(
        err.response?.data?.message || 'Failed to save clinical note. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black bg-opacity-50 p-4 backdrop-blur-sm">
      <div className="card relative w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden bg-white shadow-2xl p-0 border border-gray-100 rounded-2xl animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center gap-3">
            <span className="text-2xl">📝</span>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {isEditing ? 'Edit Clinical Note' : 'Create Clinical Session Note'}
              </h2>
              <p className="text-xs text-gray-500">
                Document clinical impressions, interventions, and client collaboration.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 rounded-lg p-1 hover:bg-gray-200 transition-colors"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm">
              <div className="flex items-center gap-2">
                <span>⚠️ {error}</span>
              </div>
              {upgradeRequired && (
                <a
                  href="/subscription"
                  className="px-3 py-1.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-lg text-xs font-semibold whitespace-nowrap shadow-sm text-center"
                >
                  Upgrade to Pro →
                </a>
              )}
            </div>
          )}

          {/* Row 1: Client & Session Selection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                Client <span className="text-red-500">*</span>
              </label>
              <select
                value={clientId}
                onChange={(e) => {
                  setClientId(e.target.value);
                  setSessionId('');
                }}
                disabled={Boolean(preselectedClientId) || isEditing}
                className="input-field text-sm w-full"
                required
              >
                <option value="">Select Client...</option>
                {clients.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.email})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                Linked Session (Optional)
              </label>
              <select
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                disabled={!clientId || loadingSessions}
                className="input-field text-sm w-full"
              >
                <option value="">No Session Linked (General Note)</option>
                {clientSessions.map((s) => (
                  <option key={s._id} value={s._id}>
                    {new Date(s.slotStart).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    – {s.service?.name || 'Session'} ({s.status})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Note Title */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Note Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Session 4: Cognitive Restructuring & Panic Management"
              className="input-field text-sm w-full"
              required
            />
          </div>

          {/* Row 3: Template Selector (SOAP, DAP, Blank) */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
              Clinical Template Structure
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {Object.values(NOTE_TEMPLATES).map((tmpl) => (
                <button
                  type="button"
                  key={tmpl.id}
                  onClick={() => handleTemplateChange(tmpl.id)}
                  className={clsx(
                    'p-3 rounded-xl border text-left transition-all flex flex-col justify-between',
                    templateType === tmpl.id
                      ? 'border-primary-600 bg-primary-50 ring-2 ring-primary-500 ring-offset-1'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-lg">{tmpl.icon}</span>
                      <span
                        className={clsx(
                          'text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider',
                          tmpl.badgeColor
                        )}
                      >
                        {tmpl.badge}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-gray-900">{tmpl.name}</p>
                    <p className="text-[11px] text-gray-500 mt-1 line-clamp-2">
                      {tmpl.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Row 4: Visibility & Security Toggle */}
          <div className="rounded-xl border border-gray-200 p-4 bg-gray-50 space-y-3">
            <label className="block text-xs font-semibold text-gray-800 uppercase tracking-wider">
              Note Visibility & Access Control
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className={clsx(
                  'flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all',
                  visibility === 'private'
                    ? 'border-amber-500 bg-amber-50 ring-1 ring-amber-500'
                    : 'border-gray-200 bg-white hover:bg-gray-100'
                )}
              >
                <input
                  type="radio"
                  name="visibility"
                  value="private"
                  checked={visibility === 'private'}
                  onChange={() => setVisibility('private')}
                  className="mt-1 text-primary-600 focus:ring-primary-500"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-xs text-gray-900">🔒 Private Note</span>
                    <span className="text-[10px] font-semibold bg-amber-200 text-amber-900 px-1.5 py-0.2 rounded">
                      Therapist Only
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Visible strictly to you. Never returned by client APIs or accessible in the client portal.
                  </p>
                </div>
              </label>

              <label
                className={clsx(
                  'flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all',
                  visibility === 'shared'
                    ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500'
                    : 'border-gray-200 bg-white hover:bg-gray-100'
                )}
              >
                <input
                  type="radio"
                  name="visibility"
                  value="shared"
                  checked={visibility === 'shared'}
                  onChange={() => setVisibility('shared')}
                  className="mt-1 text-primary-600 focus:ring-primary-500"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-xs text-gray-900">🌐 Shared Note</span>
                    <span className="text-[10px] font-semibold bg-indigo-200 text-indigo-900 px-1.5 py-0.2 rounded">
                      Client Visible
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Visible to the client. Perfect for session takeaways, action items, homework, and resources.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Row 5: TipTap Rich Text Editor */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Clinical Content (Rich Text)
              </label>
              <span className="text-[11px] text-gray-400">
                TipTap Rich Formatting
              </span>
            </div>
            <NoteEditor
              initialContent={editorHtml}
              onChange={({ json, html }) => {
                setEditorJson(json);
                setEditorHtml(html);
              }}
              readOnly={isLocked}
            />
          </div>

          {/* Row 6: Summary / Quick Takeaway */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Brief Summary / Core Takeaway (Optional)
            </label>
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="e.g. Discussed work-life boundaries; agreed to practice daily breathing exercises."
              className="input-field text-sm w-full"
              maxLength={500}
            />
          </div>

          {/* Row 7: Lock & Finalize */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-200">
            <div>
              <p className="text-xs font-bold text-gray-900">Lock & Finalize Note</p>
              <p className="text-[11px] text-gray-500">
                Prevents accidental edits once clinical documentation is completed.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={isLocked}
                onChange={(e) => setIsLocked(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
            </label>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="btn-secondary text-sm px-4 py-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary text-sm px-6 py-2 flex items-center gap-2"
            >
              {submitting && <Spinner size="sm" className="border-white border-t-transparent" />}
              {isEditing ? 'Save Changes' : 'Create Clinical Note'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default NoteModal;
