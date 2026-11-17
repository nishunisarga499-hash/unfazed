import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { registerAPI } from '../../api/auth';
import InputField from '../../components/ui/InputField';
import Alert from '../../components/ui/Alert';
import Spinner from '../../components/ui/Spinner';

const RegisterPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'therapist',
    phone: '',
    city: '',
    slug: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
        phone: form.phone.trim(),
        city: form.city.trim(),
      };
      if (form.slug.trim()) {
        payload.slug = form.slug.trim().toLowerCase();
      }

      const res = await registerAPI(payload);
      const { user, token } = res.data.data;
      login(user, token);
      navigate('/dashboard');
    } catch (err) {
      if (!err.response) {
        setError(
          'Network Error: Unable to reach the backend server at http://localhost:5000. Please ensure the backend is running (cd unfazed-backend && npm run dev).'
        );
      } else {
        const apiErrors = err.response?.data?.errors;
        if (Array.isArray(apiErrors) && apiErrors.length > 0) {
          setError(apiErrors.map((e) => e.message || e).join(', '));
        } else {
          setError(
            err.response?.data?.message || 'Registration failed. Please check your details and try again.'
          );
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary-50 to-calm-50 px-4 py-10">
      <div className="card w-full max-w-md">
        <div className="mb-8 text-center">
          <span className="text-4xl">🧠</span>
          <h1 className="mt-2 text-2xl font-bold text-gray-900">Create your account</h1>
          <p className="mt-1 text-sm text-gray-500">Start managing your private practice with Unfazed</p>
        </div>

        <Alert type="error" message={error} className="mb-4" />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-medium text-gray-700">I am a…</p>
            <div className="grid grid-cols-2 gap-3">
              {['therapist', 'client'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, role: r }))}
                  className={`rounded-xl border-2 p-3 text-sm font-medium transition-colors ${
                    form.role === r
                      ? 'border-primary-500 bg-primary-50 text-primary-700'
                      : 'border-gray-200 text-gray-600 hover:border-gray-300'
                  }`}
                >
                  {r === 'therapist' ? '🩺 Therapist' : '👤 Client'}
                </button>
              ))}
            </div>
          </div>

          <InputField
            label="Full Name *"
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="Dr. Priya Sharma"
            required
          />

          <InputField
            label="Email Address *"
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder="priya@example.com"
            required
            autoComplete="email"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              label="Phone (optional)"
              type="tel"
              name="phone"
              value={form.phone}
              onChange={handleChange}
              placeholder="9876543210"
            />
            <InputField
              label="City (optional)"
              name="city"
              value={form.city}
              onChange={handleChange}
              placeholder="Bengaluru"
            />
          </div>

          {form.role === 'therapist' && (
            <div>
              <InputField
                label="Custom Practice Link (optional)"
                name="slug"
                value={form.slug}
                onChange={handleChange}
                placeholder="e.g. dr-priya-sharma (auto-generated if blank)"
              />
              <p className="text-xs text-gray-400 mt-1">
                Your public URL: unfazed.in/{form.slug || 'dr-yourname'}
              </p>
            </div>
          )}

          <InputField
            label="Password *"
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            placeholder="Min 8 chars, 1 uppercase & 1 number"
            required
            autoComplete="new-password"
          />

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full justify-center mt-2 py-2.5 font-medium shadow-md"
          >
            {loading ? (
              <Spinner size="sm" className="border-white border-t-transparent" />
            ) : (
              'Create Account'
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-primary-600 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};

export default RegisterPage;
