import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getPublicProfileAPI } from '../../api/therapist';
import Spinner from '../../components/ui/Spinner';
import Alert from '../../components/ui/Alert';
import Navbar from '../../components/layout/Navbar';

const PublicProfilePage = () => {
  const { slug } = useParams();
  const [therapist, setTherapist] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    // Strip optional "dr-" prefix if user typed it or if route param includes it
    const cleanSlug = slug.replace(/^dr-/, '');

    const fetchProfile = async () => {
      setLoading(true);
      setError('');
      try {
        // First try the exact slug, fallback to cleanSlug
        let res;
        try {
          res = await getPublicProfileAPI(slug);
        } catch {
          res = await getPublicProfileAPI(cleanSlug);
        }
        setTherapist(res.data.data.therapist);
      } catch (err) {
        setError(
          err.response?.data?.message ||
            `We couldn't find a public profile for '${slug}'. Please check the link.`
        );
      } finally {
        setLoading(false);
      }
    };

    if (slug) {
      fetchProfile();
    }
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <Spinner size="lg" className="mx-auto mb-3" />
            <p className="text-sm text-gray-500 font-medium">Loading therapist profile…</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !therapist) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Navbar />
        <div className="flex-1 mx-auto max-w-xl px-4 py-20 text-center">
          <div className="text-4xl mb-4">🔍</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Profile Not Found</h2>
          <Alert type="error" message={error} className="mb-6 text-left" />
          <Link to="/therapists" className="btn-primary">
            Explore All Therapists
          </Link>
        </div>
      </div>
    );
  }

  const specializations = Array.isArray(therapist.specialization)
    ? therapist.specialization
    : [];
  const languages = Array.isArray(therapist.languages) ? therapist.languages : [];
  const services = Array.isArray(therapist.services) ? therapist.services : [];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />

      <main className="flex-1 mx-auto max-w-4xl w-full px-4 py-8 sm:py-12">
        {/* Header Hero Card */}
        <div className="card mb-8 overflow-hidden relative">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
            {/* Avatar or Profile Photo */}
            {therapist.profilePhoto ? (
              <img
                src={therapist.profilePhoto}
                alt={therapist.name}
                className="h-28 w-28 rounded-full object-cover border-4 border-white shadow-md flex-shrink-0"
              />
            ) : (
              <div className="h-28 w-28 rounded-full bg-gradient-to-br from-primary-400 to-calm-500 text-white flex items-center justify-center text-4xl font-bold shadow-md flex-shrink-0">
                {therapist.name?.[0] || 'T'}
              </div>
            )}

            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
                  {therapist.name}
                </h1>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-50 text-primary-700 border border-primary-200">
                  Verified Practice
                </span>
              </div>

              {therapist.city && (
                <p className="text-sm text-gray-500 mb-3 flex items-center justify-center sm:justify-start gap-1">
                  <span>📍</span> {therapist.city}
                </p>
              )}

              {/* Specialization pills */}
              {specializations.length > 0 && (
                <div className="flex flex-wrap justify-center sm:justify-start gap-1.5 mb-4">
                  {specializations.map((spec, i) => (
                    <span
                      key={i}
                      className="text-xs bg-gray-100 text-gray-700 px-3 py-1 rounded-full font-medium"
                    >
                      {spec}
                    </span>
                  ))}
                </div>
              )}

              {/* Languages */}
              {languages.length > 0 && (
                <p className="text-xs text-gray-500">
                  <span className="font-semibold text-gray-600">Languages:</span>{' '}
                  {languages.join(', ')}
                </p>
              )}
            </div>

            {/* Quick Share / Book Button */}
            <div className="sm:self-center">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  alert('Link copied to clipboard!');
                }}
                className="btn-secondary text-xs flex items-center gap-1.5 w-full justify-center"
              >
                <span>🔗</span> Share Link
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Bio & Philosophy (Left 2 cols) */}
          <div className="md:col-span-2 space-y-6">
            <div className="card">
              <h2 className="text-lg font-bold text-gray-900 mb-3 flex items-center gap-2">
                <span>🧠</span> About & Approach
              </h2>
              {therapist.bio ? (
                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                  {therapist.bio}
                </p>
              ) : (
                <p className="text-sm text-gray-400 italic">
                  Therapist has not added a detailed bio yet.
                </p>
              )}
            </div>

            {/* Services Offered */}
            <div className="card">
              <h2 className="text-lg font-bold text-gray-900 mb-1 flex items-center gap-2">
                <span>📅</span> Services Offered
              </h2>
              <p className="text-xs text-gray-500 mb-4">
                Choose a consultation format to book your appointment.
              </p>

              {services.length === 0 ? (
                <p className="text-sm text-gray-400 italic">No services listed currently.</p>
              ) : (
                <div className="space-y-3">
                  {services.map((service, index) => (
                    <div
                      key={service._id || index}
                      className="border border-gray-200 rounded-xl p-4 hover:border-primary-300 transition-colors flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white"
                    >
                      <div>
                        <h3 className="font-semibold text-gray-900 text-base">
                          {service.name}
                        </h3>
                        {service.description && (
                          <p className="text-xs text-gray-500 mt-0.5">
                            {service.description}
                          </p>
                        )}
                        <div className="flex items-center gap-3 mt-2 text-xs text-gray-600 font-medium">
                          <span>⏱ {service.duration} mins</span>
                          <span>•</span>
                          <span className="text-primary-600 font-bold text-sm">
                            ₹{service.price}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          alert(
                            `Booking for "${service.name}" will be active in Module 2 (Scheduling)!`
                          );
                        }}
                        className="btn-primary text-xs whitespace-nowrap self-stretch sm:self-auto"
                      >
                        Book Session
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Practice Sidebar (Right 1 col) */}
          <div className="space-y-6">
            <div className="card space-y-4">
              <h2 className="text-base font-bold text-gray-900">Practice Information</h2>

              <div>
                <p className="text-xs text-gray-400">Personalized Practice URL</p>
                <p className="text-xs font-mono text-primary-700 font-semibold break-all mt-0.5">
                  unfazed.in/{therapist.slug}
                </p>
              </div>

              {therapist.phone && (
                <div>
                  <p className="text-xs text-gray-400">Clinic / Contact</p>
                  <p className="text-sm text-gray-800 font-medium mt-0.5">{therapist.phone}</p>
                </div>
              )}

              {therapist.city && (
                <div>
                  <p className="text-xs text-gray-400">Location</p>
                  <p className="text-sm text-gray-800 font-medium mt-0.5">{therapist.city}</p>
                </div>
              )}

              <div className="pt-2 border-t border-gray-100">
                <span className="inline-flex items-center gap-1.5 text-xs text-green-700 bg-green-50 px-2.5 py-1 rounded-lg font-medium">
                  <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse"></span>
                  Accepting New Clients
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-gray-200 py-6 text-center text-xs text-gray-400 bg-white">
        Powered by{' '}
        <Link to="/" className="font-semibold text-primary-600 hover:underline">
          Unfazed
        </Link>{' '}
        – Therapist Practice Management SaaS
      </footer>
    </div>
  );
};

export default PublicProfilePage;
