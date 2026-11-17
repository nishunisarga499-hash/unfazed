import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { loginAPI } from '../../api/auth';
import InputField from '../../components/ui/InputField';
import Alert from '../../components/ui/Alert';
import Spinner from '../../components/ui/Spinner';

const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm]       = useState({ email: '', password: '' });
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await loginAPI(form);
      const { user, token } = res.data.data;
      login(user, token);
      navigate(user.role === 'therapist' ? '/dashboard' : '/dashboard');
    } catch (err) {
      if (!err.response) {
        setError(
          'Network Error: Unable to reach the backend server at http://localhost:5000. Please ensure the backend is running (cd unfazed-backend && npm run dev).'
        );
      } else {
        setError(err.response?.data?.message || 'Login failed. Please check your credentials and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary-50 to-calm-50 px-4">
      <div className="card w-full max-w-md">
        <div className="mb-8 text-center">
          <span className="text-4xl">🧠</span>
          <h1 className="mt-2 text-2xl font-bold text-gray-900">Welcome back</h1>
          <p className="mt-1 text-sm text-gray-500">Sign in to your Unfazed account</p>
        </div>

        <Alert type="error" message={error} className="mb-4" />

        <form onSubmit={handleSubmit} className="space-y-4">
          <InputField
            label="Email"
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder="you@example.com"
            required
            autoComplete="email"
          />
          <InputField
            label="Password"
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            placeholder="••••••••"
            required
            autoComplete="current-password"
          />
          <button type="submit" disabled={loading} className="btn-primary w-full justify-center">
            {loading ? <Spinner size="sm" className="border-white border-t-transparent" /> : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500">
          Don't have an account?{' '}
          <Link to="/register" className="font-medium text-primary-600 hover:underline">Register</Link>
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
