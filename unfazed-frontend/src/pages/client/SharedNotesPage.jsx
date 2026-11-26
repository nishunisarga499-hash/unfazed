import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { listNotesAPI } from '../../api/note';
import Spinner from '../../components/ui/Spinner';

const SharedNotesPage = () => {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedNote, setSelectedNote] = useState(null);

  useEffect(() => {
    setLoading(true);
    listNotesAPI()
      .then((res) => {
        setNotes(res.data.data.notes || []);
        if (res.data.data.notes?.length > 0) {
          setSelectedNote(res.data.data.notes[0]);
        }
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Failed to load shared notes');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  return (
    <DashboardLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Shared Session Notes & Resources</h1>
        <p className="text-sm text-gray-500 mt-1">
          Review therapy takeaways, homework assignments, psychoeducation, and resources shared by your therapist.
        </p>
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Spinner size="lg" />
        </div>
      ) : error ? (
        <div className="card text-center py-12 text-red-600 bg-red-50 border-red-200">
          <p className="font-semibold text-sm">{error}</p>
        </div>
      ) : notes.length === 0 ? (
        <div className="card text-center py-16">
          <span className="text-4xl">🌐</span>
          <h3 className="text-base font-bold text-gray-900 mt-3">No Shared Notes Yet</h3>
          <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
            When your therapist shares session reflections, action plans, or homework exercises with you, they will appear right here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Notes Sidebar List */}
          <div className="space-y-3">
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Available Notes ({notes.length})
            </h2>
            {notes.map((note) => (
              <div
                key={note._id}
                onClick={() => setSelectedNote(note)}
                className={`card p-4 cursor-pointer transition-all border ${
                  selectedNote?._id === note._id
                    ? 'border-primary-600 bg-primary-50 ring-2 ring-primary-500 ring-offset-1'
                    : 'border-gray-200 bg-white hover:border-gray-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-primary-700">🌐 Shared Note</span>
                  <span className="text-[10px] text-gray-400">
                    {new Date(note.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-gray-900 line-clamp-1">{note.title}</h3>
                <p className="text-xs text-gray-500 mt-1">
                  By {note.therapist?.name || 'Your Therapist'}
                </p>
                {note.summary && (
                  <p className="text-xs text-gray-600 mt-2 line-clamp-2 italic bg-white p-2 rounded border border-gray-100">
                    “{note.summary}”
                  </p>
                )}
              </div>
            ))}
          </div>

          {/* Note Reader Pane */}
          <div className="lg:col-span-2">
            {selectedNote ? (
              <div className="card space-y-4 p-6 bg-white border border-gray-200 shadow-sm">
                <div className="border-b border-gray-100 pb-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                      🌐 Shared by Therapist
                    </span>
                    <span className="text-xs text-gray-400">
                      Shared on{' '}
                      {new Date(selectedNote.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-gray-900">{selectedNote.title}</h2>
                  <p className="text-xs text-gray-500 mt-1">
                    Therapist: <span className="font-semibold">{selectedNote.therapist?.name}</span>
                  </p>
                  {selectedNote.session && (
                    <div className="mt-2 text-xs text-primary-700 bg-primary-50 px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5">
                      <span>🗓️</span>
                      <span>
                        Session Date:{' '}
                        {new Date(selectedNote.session.slotStart).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  )}
                </div>

                {/* Formatted Content */}
                <div
                  className="prose prose-sm max-w-none text-gray-800 leading-relaxed py-2 [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-gray-900 [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:border-b [&_h2]:border-gray-100 [&_h2]:pb-1 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-3 [&_blockquote]:border-l-4 [&_blockquote]:border-primary-400 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-gray-600 [&_blockquote]:my-3"
                  dangerouslySetInnerHTML={{
                    __html: selectedNote.htmlContent || '<p>No content recorded.</p>',
                  }}
                />

                {selectedNote.summary && (
                  <div className="mt-6 p-4 rounded-xl bg-indigo-50 border border-indigo-100">
                    <p className="text-xs font-bold text-indigo-900 uppercase tracking-wider mb-1">
                      Key Takeaway
                    </p>
                    <p className="text-xs text-indigo-800 leading-relaxed">{selectedNote.summary}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="card text-center py-20 text-gray-400">
                Select a note on the left to read details.
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default SharedNotesPage;
