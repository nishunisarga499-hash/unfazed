import { useState, useEffect, useCallback } from 'react';
import { getMyProfileAPI } from '../api/therapist';

const useTherapistProfile = () => {
  const [therapist, setTherapist] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getMyProfileAPI();
      setTherapist(res.data.data.therapist);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load therapist profile');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  return {
    therapist,
    setTherapist,
    loading,
    error,
    refetch: fetchProfile,
  };
};

export default useTherapistProfile;
