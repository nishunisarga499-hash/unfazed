import React from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';

const HomePage = () => (
  <>
    <Navbar />
    <main>
      <section className="bg-gradient-to-br from-primary-50 via-white to-calm-50 px-4 py-24 text-center">
        <div className="mx-auto max-w-3xl">
          <span className="inline-block rounded-full bg-primary-100 px-4 py-1.5 text-sm font-medium text-primary-700 mb-6">
            🇮🇳 Built for therapists in India
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl lg:text-6xl">
            Your entire practice.<br />
            <span className="text-primary-600">One personalised link.</span>
          </h1>
          <p className="mt-6 text-lg text-gray-600 max-w-xl mx-auto">
            Unfazed gives every therapist a branded URL — like{' '}
            <code className="bg-primary-50 text-primary-700 px-2 py-0.5 rounded font-mono text-sm">
              unfazed.in/dr-sharma
            </code>{' '}
            — with scheduling, payments, notes, and client communication built in.
          </p>
          <div className="mt-10 flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/register" className="btn-primary text-base px-8 py-3">
              Get Started Free
            </Link>
            <Link to="/therapists" className="btn-secondary text-base px-8 py-3">
              Find a Therapist
            </Link>
          </div>
        </div>
      </section>

      <section className="px-4 py-20 bg-white">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-bold text-gray-900 mb-12">
            Everything you need to run your private practice
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: '📅',
                title: 'Smart Scheduling',
                desc: 'Set your availability, let clients book 24/7. Auto-reminders included.',
              },
              {
                icon: '💳',
                title: 'Integrated Payments',
                desc: 'Accept fees via Razorpay. Auto-generate invoices. Track revenue.',
              },
              {
                icon: '📝',
                title: 'Clinical Notes',
                desc: 'Write structured SOAP/DAP notes with our rich text editor. Secure & private.',
              },
              {
                icon: '💬',
                title: 'Secure Messaging',
                desc: 'Chat with clients in a dedicated space. No personal WhatsApp required.',
              },
              {
                icon: '📊',
                title: 'Analytics',
                desc: 'Track session volume, revenue trends, and client retention at a glance.',
              },
              {
                icon: '🔗',
                title: 'Personalised Link',
                desc: 'Share one URL. Clients book, pay, and message — all in one place.',
              },
            ].map((f) => (
              <div key={f.title} className="card">
                <div className="text-3xl mb-3">{f.icon}</div>
                <h3 className="font-semibold text-gray-900 mb-1">{f.title}</h3>
                <p className="text-sm text-gray-500">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  </>
);

export default HomePage;
