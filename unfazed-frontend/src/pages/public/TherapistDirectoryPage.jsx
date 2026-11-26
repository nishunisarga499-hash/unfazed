import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { listTherapistsAPI } from '../../api/therapist';
import Navbar from '../../components/layout/Navbar';
import Spinner from '../../components/ui/Spinner';
import Alert from '../../components/ui/Alert';

const TherapistCard = ({ profile }) => {
  const p = profile;
  const name = p.name || p.user?.name || 'Therapist';
  const specializations = Array.isArray(p.specialization)
    ? p.specialization
    : typeof p.specialization === 'string' && p.specialization
    ? p.specialization.split(',').map((s) => s.trim())
    : p.specialisations || [];

  const startingPrice =
    p.services && p.services.length > 0
      ? Math.min(...p.services.map((s) => s.price || 0))
      : p.sessionFee || 0;

  const profileSlug = p.slug?.replace(/^dr-/, '') || p.slug;

  return (
    <div className="card hover:shadow-md transition-shadow flex flex-col justify-between">
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-primary-100 text-xl font-bold text-primary-600">
          {name[0] || 'T'}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900 truncate">{name}</h3>
          {specializations.length > 0 && (
            <p className="text-xs text-gray-500 mt-0.5 truncate">
              {specializations.slice(0, 3).join(' · ')}
            </p>
          )}
          {p.city && <p className="text-xs text-gray-400 mt-1">📍 {p.city}</p>}
          {startingPrice > 0 && (
            <p className="text-xs font-medium text-primary-600 mt-1">
              ₹{startingPrice} / session
            </p>
          )}
        </div>
      </div>
      <Link to={`/${profileSlug}`} className="btn-secondary mt-4 w-full justify-center text-xs">
        View Profile & Book
      </Link>
    </div>
  );
};

const TherapistDirectoryPage = () => {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ city: '', specialisation: '' });

  const fetchTherapists = async (q = {}) => {
    setLoading(true);
    setError('');
    try {
      const res = await listTherapistsAPI(q);
      const list = res.data.data?.therapists || res.data.data?.profiles || [];
      setProfiles(list);
    } catch {
      setError('Failed to load therapists');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTherapists();
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchTherapists(filters);
  };

  return (
    <>
      <Navbar />
      <div className="mx-auto max-w-6xl px-4 py-10">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Find a Therapist</h1>
        <p className="text-gray-500 mb-8">
          Connect with qualified mental health professionals across India.
        </p>

        <form onSubmit={handleSearch} className="mb-8 flex flex-col gap-3 sm:flex-row">
          <input
            className="input-field flex-1"
            placeholder="City (e.g. Mumbai, Bengaluru)"
            value={filters.city}
            onChange={(e) => setFilters((f) => ({ ...f, city: e.target.value }))}
          />
          <input
            className="input-field flex-1"
            placeholder="Specialisation (e.g. Anxiety, Trauma)"
            value={filters.specialisation}
            onChange={(e) => setFilters((f) => ({ ...f, specialisation: e.target.value }))}
          />
          <button type="submit" className="btn-primary">
            Search
          </button>
        </form>

        <Alert type="error" message={error} className="mb-4" />

        {loading ? (
          <div className="flex justify-center py-20">
            <Spinner size="lg" />
          </div>
        ) : profiles.length === 0 ? (
          <p className="text-center text-gray-400 py-20">
            No therapists found. Try adjusting your search filters.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {profiles.map((p) => (
              <TherapistCard key={p._id} profile={p} />
            ))}
          </div>
        )}
      </div>
    </>
  );
};

export default TherapistDirectoryPage;
