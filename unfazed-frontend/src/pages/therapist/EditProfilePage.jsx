import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import InputField from '../../components/ui/InputField';
import Alert from '../../components/ui/Alert';
import Spinner from '../../components/ui/Spinner';
import {
  getMyProfileAPI,
  updateMyProfileAPI,
  checkSlugAvailabilityAPI,
} from '../../api/therapist';

const EditProfilePage = () => {
  const [form, setForm] = useState({
    name: '',
    phone: '',
    city: '',
    slug: '',
    bio: '',
    specialization: '',
    languages: '',
    profilePhoto: '',
    services: [],
  });

  const [initialSlug, setInitialSlug] = useState('');
  const [slugChecking, setSlugChecking] = useState(false);
  const [slugStatus, setSlugStatus] = useState(null); // { available: bool, message: string }
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  // Fetch initial profile
  useEffect(() => {
    getMyProfileAPI()
      .then((res) => {
        const t = res.data.data.therapist;
        setInitialSlug(t.slug || '');
        setForm({
          name: t.name || '',
          phone: t.phone || '',
          city: t.city || '',
          slug: t.slug || '',
          bio: t.bio || '',
          specialization: Array.isArray(t.specialization) ? t.specialization.join(', ') : '',
          languages: Array.isArray(t.languages) ? t.languages.join(', ') : '',
          profilePhoto: t.profilePhoto || '',
          services: Array.isArray(t.services) && t.services.length > 0
            ? t.services
            : [
                {
                  name: 'Individual Therapy Consultation',
                  description: 'One-on-one virtual or in-person consultation session.',
                  duration: 50,
                  price: 1500,
                },
              ],
        });
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Failed to load profile');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));

    // Reset slug status when typing
    if (name === 'slug') {
      setSlugStatus(null);
    }
  };

  // Check slug availability on blur or click
  const handleCheckSlug = async () => {
    const cleanSlug = form.slug.trim().toLowerCase();
    if (!cleanSlug) return;
    if (cleanSlug === initialSlug) {
      setSlugStatus({ available: true, message: 'This is your current active slug.' });
      return;
    }

    setSlugChecking(true);
    try {
      const res = await checkSlugAvailabilityAPI(cleanSlug);
      const data = res.data.data;
      if (data.available) {
        setSlugStatus({ available: true, message: 'Available! Clients can access your link.' });
      } else {
        setSlugStatus({
          available: false,
          message: data.reason || 'This slug is already taken. Try another variant.',
        });
      }
    } catch {
      setSlugStatus({ available: false, message: 'Could not check slug. Try again.' });
    } finally {
      setSlugChecking(false);
    }
  };

  // Service helpers
  const handleServiceChange = (index, field, value) => {
    setForm((prev) => {
      const updatedServices = [...prev.services];
      updatedServices[index] = { ...updatedServices[index], [field]: value };
      return { ...prev, services: updatedServices };
    });
  };

  const addService = () => {
    setForm((prev) => ({
      ...prev,
      services: [
        ...prev.services,
        {
          name: '',
          description: '',
          duration: 50,
          price: 1500,
        },
      ],
    }));
  };

  const removeService = (index) => {
    setForm((prev) => ({
      ...prev,
      services: prev.services.filter((_, i) => i !== index),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const payload = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        city: form.city.trim(),
        slug: form.slug.trim().toLowerCase(),
        bio: form.bio.trim(),
        specialization: form.specialization
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        languages: form.languages
          .split(',')
          .map((l) => l.trim())
          .filter(Boolean),
        profilePhoto: form.profilePhoto.trim(),
        services: form.services.map((s) => ({
          name: s.name.trim(),
          description: s.description ? s.description.trim() : '',
          duration: Number(s.duration) || 50,
          price: Number(s.price) || 0,
        })),
      };

      const res = await updateMyProfileAPI(payload);
      const updated = res.data.data.therapist;
      setInitialSlug(updated.slug);
      setSuccess('Profile updated successfully! Your public link is live.');
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      if (Array.isArray(apiErrors) && apiErrors.length > 0) {
        setError(apiErrors.map((e) => e.message || e).join(', '));
      } else {
        setError(err.response?.data?.message || 'Failed to update profile. Please try again.');
      }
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

  const publicLink = `${window.location.origin}/${form.slug || initialSlug}`;

  return (
    <DashboardLayout>
      <div className="max-w-3xl pb-16">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Therapist Profile</h1>
          <p className="mt-1 text-sm text-gray-500">
            Personalize your professional details and branded booking link.
          </p>
        </div>

        {/* Live Public Link Card */}
        <div className="card mb-6 bg-gradient-to-r from-primary-50 to-calm-50 border-primary-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-primary-700 uppercase tracking-wider">
                Your Unique Branded Link
              </p>
              <a
                href={publicLink}
                target="_blank"
                rel="noreferrer"
                className="text-base font-bold text-primary-900 hover:underline break-all"
              >
                {publicLink}
              </a>
            </div>
            <a
              href={publicLink}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary self-start sm:self-auto text-xs font-semibold"
            >
              View Live Profile ↗
            </a>
          </div>
        </div>

        <Alert type="success" message={success} className="mb-4" />
        <Alert type="error" message={error} className="mb-4" />

        <form onSubmit={handleSave} className="space-y-6">
          {/* Identity & Slug */}
          <div className="card space-y-4">
            <h2 className="text-lg font-semibold text-gray-800">Identity & Personalized URL</h2>

            <InputField
              label="Full Name *"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Dr. Priya Sharma"
              required
            />

            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">
                Personalized URL Slug *
              </label>
              <div className="flex gap-2 items-center">
                <span className="text-sm font-mono text-gray-400 bg-gray-50 border border-gray-200 px-3 py-2 rounded-xl">
                  unfazed.in/
                </span>
                <input
                  type="text"
                  name="slug"
                  value={form.slug}
                  onChange={handleChange}
                  onBlur={handleCheckSlug}
                  placeholder="dr-priya-sharma"
                  className="input-field flex-1 font-mono text-sm"
                  required
                />
                <button
                  type="button"
                  onClick={handleCheckSlug}
                  disabled={slugChecking}
                  className="btn-secondary text-xs"
                >
                  {slugChecking ? <Spinner size="sm" /> : 'Check'}
                </button>
              </div>
              {slugStatus && (
                <p
                  className={`mt-1 text-xs font-medium ${
                    slugStatus.available ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {slugStatus.available ? '✓ ' : '✕ '}
                  {slugStatus.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputField
                label="Phone Number"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                placeholder="9876543210"
              />
              <InputField
                label="City / Location"
                name="city"
                value={form.city}
                onChange={handleChange}
                placeholder="Mumbai, Maharashtra"
              />
            </div>

            <InputField
              label="Profile Photo URL (optional)"
              name="profilePhoto"
              value={form.profilePhoto}
              onChange={handleChange}
              placeholder="https://images.unsplash.com/photo-..."
            />
          </div>

          {/* Professional Credentials */}
          <div className="card space-y-4">
            <h2 className="text-lg font-semibold text-gray-800">Professional Background</h2>

            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium text-gray-700">Bio & Therapeutic Approach</label>
              <textarea
                name="bio"
                value={form.bio}
                onChange={handleChange}
                rows={4}
                className="input-field resize-none text-sm"
                placeholder="Share your experience, therapy philosophy (e.g. CBT, ACT), and what clients can expect..."
              />
            </div>

            <InputField
              label="Specializations (comma-separated)"
              name="specialization"
              value={form.specialization}
              onChange={handleChange}
              placeholder="Anxiety, Depression, Trauma, Relationship Counseling"
            />

            <InputField
              label="Languages Spoken (comma-separated)"
              name="languages"
              value={form.languages}
              onChange={handleChange}
              placeholder="English, Hindi, Marathi"
            />
          </div>

          {/* Services & Fees */}
          <div className="card space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-gray-800">Services & Pricing</h2>
                <p className="text-xs text-gray-500">
                  Define the consultation formats and rates clients can book.
                </p>
              </div>
              <button
                type="button"
                onClick={addService}
                className="btn-secondary text-xs font-semibold"
              >
                + Add Service
              </button>
            </div>

            <div className="space-y-4">
              {form.services.map((service, index) => (
                <div
                  key={index}
                  className="rounded-xl border border-gray-200 bg-gray-50/50 p-4 space-y-3 relative"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Service #{index + 1}
                    </span>
                    {form.services.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeService(index)}
                        className="text-xs text-red-500 hover:text-red-700 font-medium"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <InputField
                        label="Service Title *"
                        value={service.name}
                        onChange={(e) => handleServiceChange(index, 'name', e.target.value)}
                        placeholder="e.g. Individual Therapy"
                        required
                      />
                    </div>
                    <div>
                      <InputField
                        label="Duration (minutes) *"
                        type="number"
                        min="15"
                        max="180"
                        value={service.duration}
                        onChange={(e) => handleServiceChange(index, 'duration', e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <InputField
                        label="Short Description"
                        value={service.description}
                        onChange={(e) => handleServiceChange(index, 'description', e.target.value)}
                        placeholder="e.g. 50-minute clinical session for individuals"
                      />
                    </div>
                    <div>
                      <InputField
                        label="Fee (₹ INR) *"
                        type="number"
                        min="0"
                        value={service.price}
                        onChange={(e) => handleServiceChange(index, 'price', e.target.value)}
                        required
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="btn-primary px-8 py-2.5 font-medium shadow-md"
            >
              {saving ? (
                <>
                  <Spinner size="sm" className="border-white border-t-transparent mr-2" />
                  Saving Profile…
                </>
              ) : (
                'Save Profile'
              )}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
};

export default EditProfilePage;
