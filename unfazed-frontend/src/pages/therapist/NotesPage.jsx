import React, { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import NoteModal from '../../components/notes/NoteModal';
import { listNotesAPI, deleteNoteAPI, toggleLockNoteAPI } from '../../api/note';
import { listClientsAPI } from '../../api/client';
import Spinner from '../../components/ui/Spinner';
import clsx from 'clsx';

const StatCard = ({ label, value, icon, badgeColor = 'bg-primary-50 text-primary-700' }) => (
  <div className="card flex items-center gap-4">
    <div className={clsx('flex h-12 w-12 items-center justify-center rounded-xl text-2xl flex-shrink-0', badgeColor)}>
      {icon}
    </div>
    <div>
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{label}</p>
      <p className="text-2xl font-bold text-gray-900 mt-0.5">{value}</p>
    </div>
  </div>
);

const NotesPage = () => {
  const [notes, setNotes] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedClient, setSelectedClient] = useState('');
  const [selectedVisibility, setSelectedVisibility] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeNoteForEdit, setActiveNoteForEdit] = useState(null);

  // Load clients for filter & creation
  useEffect(() => {
    listClientsAPI({ limit: 100 })
      .then((res) => {
        setClients(res.data.data.clients || []);
      })
      .catch(() => {});
  }, []);

  const fetchNotes = useCallback(() => {
    setLoading(true);
    setError(null);

    const params = {};
    if (selectedClient) params.clientId = selectedClient;
    if (selectedVisibility) params.visibility = selectedVisibility;
    if (selectedTemplate) params.templateType = selectedTemplate;
    if (search.trim()) params.search = search.trim();

    listNotesAPI(params)
      .then((res) => {
        setNotes(res.data.data.notes || []);
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Failed to load clinical notes');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [selectedClient, selectedVisibility, selectedTemplate, search]);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const handleDelete = async (noteId, e) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this clinical note? This action cannot be undone.')) {
      return;
    }
    try {
      await deleteNoteAPI(noteId);
      fetchNotes();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete note');
    }
  };

  const handleToggleLock = async (note, e) => {
    e.stopPropagation();
    try {
      await toggleLockNoteAPI(note._id, !note.isLocked);
      fetchNotes();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update lock status');
    }
  };

  // Stats
  const totalNotes = notes.length;
  const privateCount = notes.filter((n) => n.visibility === 'private').length;
  const sharedCount = notes.filter((n) => n.visibility === 'shared').length;
  const lockedCount = notes.filter((n) => n.isLocked).length;

  return (
    <DashboardLayout>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Clinical Documentation</h1>
          <p className="text-sm text-gray-500 mt-1">
            HIPAA-grade clinical session documentation with SOAP, DAP, and zero-leakage visibility controls.
          </p>
        </div>
        <button
          onClick={() => {
            setActiveNoteForEdit(null);
            setIsModalOpen(true);
          }}
          className="btn-primary flex items-center gap-2 self-start sm:self-auto px-4 py-2.5 shadow-sm"
        >
          <span>➕</span>
          <span>New Clinical Note</span>
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Notes" value={totalNotes} icon="📝" />
        <StatCard
          label="Private Notes"
          value={privateCount}
          icon="🔒"
          badgeColor="bg-amber-50 text-amber-700"
        />
        <StatCard
          label="Shared with Clients"
          value={sharedCount}
          icon="🌐"
          badgeColor="bg-indigo-50 text-indigo-700"
        />
        <StatCard
          label="Finalized & Locked"
          value={lockedCount}
          icon="🛡️"
          badgeColor="bg-emerald-50 text-emerald-700"
        />
      </div>

      {/* Filters Toolbar */}
      <div className="card mb-6 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search */}
          <div>
            <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
              Search Content
            </label>
            <input
              type="text"
              placeholder="Search title, summary..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field text-sm w-full py-1.5"
            />
          </div>

          {/* Client Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
              Filter by Client
            </label>
            <select
              value={selectedClient}
              onChange={(e) => setSelectedClient(e.target.value)}
              className="input-field text-sm w-full py-1.5"
            >
              <option value="">All Clients</option>
              {clients.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Visibility Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
              Visibility
            </label>
            <select
              value={selectedVisibility}
              onChange={(e) => setSelectedVisibility(e.target.value)}
              className="input-field text-sm w-full py-1.5"
            >
              <option value="">All Visibilities</option>
              <option value="private">🔒 Private (Therapist Only)</option>
              <option value="shared">🌐 Shared (Client Visible)</option>
            </select>
          </div>

          {/* Template Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
              Template Type
            </label>
            <select
              value={selectedTemplate}
              onChange={(e) => setSelectedTemplate(e.target.value)}
              className="input-field text-sm w-full py-1.5"
            >
              <option value="">All Templates</option>
              <option value="soap">SOAP Note</option>
              <option value="dap">DAP Note</option>
              <option value="blank">General Note</option>
            </select>
          </div>
        </div>
      </div>

      {/* Notes List */}
      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Spinner size="lg" />
        </div>
      ) : error ? (
        <div className="card text-center py-12 text-red-600 bg-red-50 border-red-200">
          <p className="font-semibold text-sm">{error}</p>
          <button onClick={fetchNotes} className="btn-secondary mt-3 text-xs">
            Retry
          </button>
        </div>
      ) : notes.length === 0 ? (
        <div className="card text-center py-16">
          <span className="text-4xl">📝</span>
          <h3 className="text-base font-bold text-gray-900 mt-3">No Clinical Notes Found</h3>
          <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
            {selectedClient || selectedVisibility || selectedTemplate || search
              ? 'No notes match your current filters. Try resetting the filters above.'
              : 'Begin clinical documentation by creating your first session note.'}
          </p>
          <button
            onClick={() => {
              setActiveNoteForEdit(null);
              setIsModalOpen(true);
            }}
            className="btn-primary mt-4 text-xs px-4 py-2"
          >
            Create First Clinical Note
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {notes.map((note) => (
            <div
              key={note._id}
              onClick={() => {
                setActiveNoteForEdit(note);
                setIsModalOpen(true);
              }}
              className="card hover:shadow-md transition-all cursor-pointer border border-gray-200 hover:border-primary-300 p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">
                    {note.templateType === 'soap' ? '🩺' : note.templateType === 'dap' ? '📋' : '📝'}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                      {note.title}
                      {note.isLocked && (
                        <span className="text-xs text-emerald-600 font-normal flex items-center gap-0.5" title="Locked & Finalized">
                          🛡️ Locked
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-gray-500">
                      Client:{' '}
                      <span className="font-semibold text-gray-800">
                        {note.client?.name || 'Client Record'}
                      </span>
                      {note.client?.email && ` (${note.client.email})`}
                    </p>
                  </div>
                </div>

                {/* Badges */}
                <div className="flex flex-wrap items-center gap-2">
                  {/* Template Badge */}
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                    {note.templateType.toUpperCase()}
                  </span>

                  {/* Visibility Badge */}
                  {note.visibility === 'private' ? (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 flex items-center gap-1">
                      🔒 Private
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 flex items-center gap-1">
                      🌐 Shared
                    </span>
                  )}

                  {/* Version Badge */}
                  {note.version > 1 && (
                    <span className="text-[10px] text-gray-400 font-medium">
                      v{note.version}
                    </span>
                  )}
                </div>
              </div>

              {/* Linked Session Info */}
              {note.session && (
                <div className="text-xs text-primary-700 bg-primary-50 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5">
                  <span>🗓️</span>
                  <span>
                    Linked Session:{' '}
                    {new Date(note.session.slotStart).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    ({note.session.service?.name || 'Session'})
                  </span>
                </div>
              )}

              {/* Summary / Excerpt */}
              {note.summary ? (
                <p className="text-xs text-gray-600 line-clamp-2 italic bg-gray-50 p-2.5 rounded-lg border border-gray-100">
                  “{note.summary}”
                </p>
              ) : (
                <div
                  className="text-xs text-gray-500 line-clamp-2 max-h-12 overflow-hidden"
                  dangerouslySetInnerHTML={{ __html: note.htmlContent || '<p>No content preview</p>' }}
                />
              )}

              {/* Footer Meta & Actions */}
              <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-[11px] text-gray-400">
                <span>
                  Recorded on{' '}
                  {new Date(note.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    onClick={(e) => handleToggleLock(note, e)}
                    className="hover:text-gray-700 px-2 py-1 rounded hover:bg-gray-100 transition-colors"
                  >
                    {note.isLocked ? '🔓 Unlock' : '🔒 Lock'}
                  </button>
                  <button
                    onClick={(e) => handleDelete(note._id, e)}
                    disabled={note.isLocked}
                    className={clsx(
                      'px-2 py-1 rounded transition-colors',
                      note.isLocked
                        ? 'opacity-40 cursor-not-allowed'
                        : 'text-red-500 hover:text-red-700 hover:bg-red-50'
                    )}
                  >
                    🗑️ Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Note Creation / Edit Modal */}
      <NoteModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={fetchNotes}
        clients={clients}
        initialNote={activeNoteForEdit}
      />
    </DashboardLayout>
  );
};

export default NotesPage;
