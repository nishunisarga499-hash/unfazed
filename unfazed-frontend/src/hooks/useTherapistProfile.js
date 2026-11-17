/**
 * useTherapistProfile – fetches and caches the logged-in therapist's own profile.
 */
import { useState, useEffect } from 'react';
import { getMyProfileAPI } from '../api/therapist';

const useTherapistProfile = () => {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const res = await getMyProfileAPI();
      setProfile(res.data.data.profile);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProfile(); }, []);

  return { profile, loading, error, refetch: fetchProfile };
};

export default useTherapistProfile;
