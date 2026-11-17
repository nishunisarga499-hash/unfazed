import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import InputField from '../../components/ui/InputField';
import Alert from '../../components/ui/Alert';
import Spinner from '../../components/ui/Spinner';
import { getMyProfileAPI, updateMyProfileAPI, updateUserInfoAPI } from '../../api/therapist';

const EditProfilePage = () => {
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    bio: '',
    specialisations: '',
    qualifications: '',
    yearsOfExperience: '',
    languages: '',
    sessionFee: '',
    sessionDurationMins: 50,
    city: '',
    state: '',
    slug: '',
    isAcceptingClients: true,
    offersOnlineSession: true,
    offersInPersonSession: false,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    getMyProfileAPI()
      .then((res) => {
        const p = res.data.data.profile;
        setProfile(p);
        setForm({
          name: p.user?.name || '',
          phone: p.user?.phone || '',
          bio: p.bio || '',
          specialisations: (p.specialisations || []).join(', '),
          qualifications: (p.qualifications || []).join(', '),
          yearsOfExperience: p.yearsOfExperience || '',
          languages: (p.languages || []).join(', '),
          sessionFee: p.sessionFee || '',
          sessionDurationMins: p.sessionDurationMins || 50,
          city: p.city || '',
          state: p.state || '',
          slug: p.slug || '',
          isAcceptingClients: p.isAcceptingClients ?? true,
          offersOnlineSession: p.offersOnlineSession ?? true,
          offersInPersonSession: p.offersInPersonSession ?? false,
        });
      })
      .catch(() => setError('Failed to load profile'))
      .finally(() => setLoading(false));
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await updateUserInfoAPI({ name: form.name, phone: form.phone });
      await updateMyProfileAPI({
        bio: form.bio,
        slug: form.slug,
        specialisations: form.specialisations.split(',').map((s) => s.trim()).filter(Boolean),
        qualifications: form.qualifications.split(',').map((s) => s.trim()).filter(Boolean),
        languages: form.languages.split(',').map((s) => s.trim()).filter(Boolean),
        yearsOfExperience: Number(form.yearsOfExperience) || 0,
        sessionFee: Number(form.sessionFee) || 0,
        sessionDurationMins: Number(form.sessionDurationMins) || 50,
        city: form.city,
        state: form.state,
        isAcceptingClients: form.isAcceptingClients,
        offersOnlineSession: form.offersOnlineSession,
        offersInPersonSession: form.offersInPersonSession,
      });
      setSuccess('Profile saved successfully!');
    } catch (err) {
      setError(err.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex h-64 items-center justify-center">
          <Spinner size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-2xl">
        <h1 className="mb-1 text-2xl font-bold text-gray-900">Edit Profile</h1>
        <p className="mb-6 text-sm text-gray-500">
          Your public link:{' '}
          <span className="font-medium text-primary-600">
            {window.location.origin}/dr-{form.slug}
          </span>
        </p>

        <Alert type="success" message={success} className="mb-4" />
        <Alert type="error" message={error} className="mb-4" />

        <form onSubmit={handleSave} className="space-y-6">
          <div className="card space-y-4">
            <h2 className="font-semibold text-gray-800">Basic Information</h2>
            <InputField label="Full Name" name="name" value={form.name} onChange={handleChange} required />
            <InputField label="Phone" name="phone" value={form.phone} onChange={handleChange} placeholder="9876543210" />
            <InputField label="Profile URL slug" name="slug" value={form.slug} onChange={handleChange} placeholder="dr-priya-sharma" />
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium text-gray-700">Bio</label>
              <textarea
                name="bio"
                value={form.bio}
                onChange={handleChange}
                rows={4}
                className="input-field resize-none"
                placeholder="Tell clients about your therapeutic background..."
              />
            </div>
          </div>

          <div className="card space-y-4">
            <h2 className="font-semibold text-gray-800">Professional Details</h2>
            <InputField
              label="Specialisations (comma-separated)"
              name="specialisations"
              value={form.specialisations}
              onChange={handleChange}
              placeholder="Anxiety, Depression, Trauma, Relationship"
            />
            <InputField
              label="Qualifications (comma-separated)"
              name="qualifications"
              value={form.qualifications}
              onChange={handleChange}
              placeholder="M.Phil Clinical Psychology, RCI Licensed"
            />
            <InputField
              label="Languages spoken (comma-separated)"
              name="languages"
              value={form.languages}
              onChange={handleChange}
              placeholder="English, Hindi, Marathi"
            />
            <InputField
              label="Years of Experience"
              type="number"
              name="yearsOfExperience"
              value={form.yearsOfExperience}
              onChange={handleChange}
              min="0"
              max="60"
            />
          </div>

          <div className="card space-y-4">
            <h2 className="font-semibold text-gray-800">Session Settings</h2>
            <InputField
              label="Session Fee (₹)"
              type="number"
              name="sessionFee"
              value={form.sessionFee}
              onChange={handleChange}
              min="0"
            />
            <InputField
              label="Session Duration (mins)"
              type="number"
              name="sessionDurationMins"
              value={form.sessionDurationMins}
              onChange={handleChange}
              min="15"
              max="180"
            />
            <InputField label="City" name="city" value={form.city} onChange={handleChange} />
            <InputField label="State" name="state" value={form.state} onChange={handleChange} />

            <div className="space-y-2 pt-2">
              {[
                { name: 'isAcceptingClients', label: 'Accepting new clients' },
                { name: 'offersOnlineSession', label: 'Offers online sessions' },
                { name: 'offersInPersonSession', label: 'Offers in-person sessions' },
              ].map((item) => (
                <label key={item.name} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    name={item.name}
                    checked={!!form[item.name]}
                    onChange={handleChange}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  {item.label}
                </label>
              ))}
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? (
              <>
                <Spinner size="sm" className="border-white border-t-transparent mr-2" />
                Saving…
              </>
            ) : (
              'Save Profile'
            )}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
};

export default EditProfilePage;
