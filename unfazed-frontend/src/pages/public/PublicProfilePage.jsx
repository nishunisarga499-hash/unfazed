import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getPublicProfileAPI } from '../../api/therapist';
import Spinner from '../../components/ui/Spinner';
import Alert from '../../components/ui/Alert';
import Navbar from '../../components/layout/Navbar';

const PublicProfilePage = () => {
  const { slug } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getPublicProfileAPI(slug)
      .then((res) => setProfile(res.data.data.profile))
      .catch((err) => setError(err.response?.data?.message || 'Profile not found'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="flex h-96 items-center justify-center">
          <Spinner size="lg" />
        </div>
      </>
    );
  }

  if (error) {
    return (
      <>
        <Navbar />
        <div className="mx-auto max-w-xl px-4 py-20">
          <Alert type="error" message={error} />
          <div className="mt-4 text-center">
            <Link to="/" className="text-primary-600 hover:underline">
              Go back home
            </Link>
          </div>
        </div>
      </>
    );
  }

  const p = profile;
  const user = p?.user;

  return (
    <>
      <Navbar />
      <div className="mx-auto max-w-4xl px-4 py-10">
        <div className="card mb-6 flex flex-col items-start gap-6 sm:flex-row sm:items-center">
          <div className="flex h-20 w-20 flex-shrink-0 items-center justify-center rounded-full bg-primary-100 text-3xl font-bold text-primary-600">
            {user?.name?.[0] || 'T'}
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-gray-900">{user?.name}</h1>
            {p.specialisations?.length > 0 && (
              <p className="mt-1 text-sm text-gray-500">
                {p.specialisations.join(' · ')}
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              {p.city && (
                <span className="text-xs bg-gray-100 rounded-full px-3 py-1 text-gray-600">
                  📍 {p.city}{p.state ? `, ${p.state}` : ''}
                </span>
              )}
              {p.yearsOfExperience > 0 && (
                <span className="text-xs bg-gray-100 rounded-full px-3 py-1 text-gray-600">
                  🎓 {p.yearsOfExperience} yrs exp
                </span>
              )}
              {p.sessionFee > 0 && (
                <span className="text-xs bg-primary-50 rounded-full px-3 py-1 text-primary-700 font-medium">
                  ₹{p.sessionFee} / session
                </span>
              )}
            </div>
          </div>
          <div className="sm:text-right">
            <Link to={`/book/${slug}`} className="btn-primary">
              Book a Session
            </Link>
            <p className="mt-1 text-xs text-gray-400">
              {p.sessionDurationMins || 50} min session
            </p>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {p.bio && (
            <div className="card">
              <h2 className="mb-3 font-semibold text-gray-900">About</h2>
              <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                {p.bio}
              </p>
            </div>
          )}

          <div className="card space-y-4">
            <h2 className="font-semibold text-gray-900">Details</h2>
            {p.languages?.length > 0 && (
              <div>
                <p className="text-xs text-gray-400">Languages</p>
                <p className="text-sm text-gray-700">{p.languages.join(', ')}</p>
              </div>
            )}
            {p.qualifications?.length > 0 && (
              <div>
                <p className="text-xs text-gray-400">Qualifications</p>
                <p className="text-sm text-gray-700">{p.qualifications.join(', ')}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-gray-400">Session format</p>
              <p className="text-sm text-gray-700">
                {[
                  p.offersOnlineSession && 'Online (Video/Audio)',
                  p.offersInPersonSession && 'In-person clinic',
                ]
                  .filter(Boolean)
                  .join(' & ') || 'Online'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default PublicProfilePage;
