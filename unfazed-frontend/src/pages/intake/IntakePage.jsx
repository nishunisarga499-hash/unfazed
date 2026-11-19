import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { getIntakeByTokenAPI, submitIntakeAndConsentAPI } from '../../api/client';
import Spinner from '../../components/ui/Spinner';
import Alert from '../../components/ui/Alert';
import Navbar from '../../components/layout/Navbar';

const CONCERN_OPTIONS = [
  'Anxiety & Worry',
  'Depression & Low Mood',
  'Workplace Stress & Burnout',
  'Relationship & Family Difficulties',
  'Grief & Bereavement',
  'Trauma & PTSD',
  'Sleep Disruptions / Insomnia',
  'Self-Esteem & Confidence',
  'Life Transitions & Identity',
  'Anger & Emotional Regulation',
];

const IntakePage = () => {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [intakeData, setIntakeData] = useState(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      personal: {
        dob: '',
        gender: '',
        pronouns: '',
        occupation: '',
        city: '',
        state: '',
        relationshipStatus: '',
      },
      emergencyContact: {
        name: '',
        relation: '',
        phone: '',
      },
      presentingConcerns: {
        primaryReasons: [],
        description: '',
        goals: '',
        severity: 'moderate',
      },
      medicalHistory: {
        currentMedications: '',
        medicalConditions: '',
        psychiatricHistory: '',
        previousTherapy: false,
        previousTherapyDetails: '',
      },
      preferences: {
        preferredFormat: 'video',
        preferredLanguage: 'English',
        additionalNotes: '',
      },
      consentAccepted: false,
    },
  });

  const selectedReasons = watch('presentingConcerns.primaryReasons') || [];
  const hadPreviousTherapy = watch('medicalHistory.previousTherapy');

  useEffect(() => {
    const fetchIntakeDetails = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await getIntakeByTokenAPI(token);
        const data = res.data.data;
        setIntakeData(data);

        // Pre-fill existing data if available
        if (data.client?.city) setValue('personal.city', data.client.city);
        if (data.client?.intakeStatus === 'completed') {
          setIsSubmitted(true);
        }
      } catch (err) {
        setError(
          err.response?.data?.message ||
            'This intake link is invalid, has expired, or has already been used.'
        );
      } finally {
        setLoading(false);
      }
    };

    if (token) {
      fetchIntakeDetails();
    }
  }, [token, setValue]);

  const handleReasonToggle = (reason) => {
    const current = [...selectedReasons];
    const index = current.indexOf(reason);
    if (index > -1) {
      current.splice(index, 1);
    } else {
      current.push(reason);
    }
    setValue('presentingConcerns.primaryReasons', current);
  };

  const onSubmit = async (formData) => {
    setSubmitError('');
    try {
      await submitIntakeAndConsentAPI(token, {
        intakeForm: {
          personal: formData.personal,
          emergencyContact: formData.emergencyContact,
          presentingConcerns: formData.presentingConcerns,
          medicalHistory: formData.medicalHistory,
          preferences: formData.preferences,
        },
        consentAccepted: formData.consentAccepted,
      });

      setIsSubmitted(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitError(
        err.response?.data?.message || 'Failed to submit intake. Please review the form and try again.'
      );
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <Spinner size="lg" className="mx-auto mb-3" />
            <p className="text-sm text-gray-500 font-medium">Loading clinical intake form…</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Navbar />
        <div className="flex-1 max-w-xl mx-auto px-4 py-20 text-center">
          <div className="text-4xl mb-4">📋</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Intake Link Unavailable</h2>
          <Alert type="error" message={error} className="mb-6 text-left" />
          <p className="text-sm text-gray-600 mb-6">
            If you recently booked a session, your intake link may have expired or was already completed. Please check with your therapist.
          </p>
          <Link to="/" className="btn-primary">
            Return to Homepage
          </Link>
        </div>
      </div>
    );
  }

  // Celebratory Success Confirmation Screen
  if (isSubmitted) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Navbar />
        <main className="flex-1 max-w-xl mx-auto w-full px-4 py-16">
          <div className="card text-center p-8 border border-emerald-200 bg-white shadow-lg">
            <div className="h-16 w-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center text-3xl mx-auto mb-4">
              ✓
            </div>
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              Intake & Consent Completed
            </span>
            <h1 className="text-2xl font-extrabold text-gray-900 mt-3 mb-2">
              You&apos;re All Set, {intakeData?.client?.name}!
            </h1>
            <p className="text-sm text-gray-600 leading-relaxed mb-6">
              Thank you for completing your clinical intake and accepting the informed consent agreement.
              Your therapist, <strong>{intakeData?.therapist?.name}</strong>, has received your confidential background file and your appointment is now fully cleared and confirmed.
            </p>

            <div className="bg-gray-50 rounded-xl p-4 text-left border border-gray-100 text-xs text-gray-700 space-y-2 mb-6">
              <p className="flex justify-between">
                <span className="text-gray-400">Client:</span>
                <span className="font-semibold">{intakeData?.client?.name}</span>
              </p>
              <p className="flex justify-between">
                <span className="text-gray-400">Therapist:</span>
                <span className="font-semibold">{intakeData?.therapist?.name}</span>
              </p>
              <p className="flex justify-between">
                <span className="text-gray-400">Digital Consent:</span>
                <span className="text-emerald-700 font-semibold">Electronically Signed (v1.0)</span>
              </p>
            </div>

            <p className="text-xs text-gray-400 mb-6">
              🔒 Your information is confidential under the Indian Mental Healthcare Act, 2017.
            </p>

            <Link to="/" className="btn-primary w-full justify-center">
              Done
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const { client, therapist, consentText } = intakeData || {};

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 py-8 sm:py-12">
        {/* Header Reassurance Banner */}
        <div className="card mb-8 border border-primary-200 bg-gradient-to-r from-primary-50 to-indigo-50/50">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
            {therapist?.profilePhoto ? (
              <img
                src={therapist.profilePhoto}
                alt={therapist.name}
                className="h-16 w-16 rounded-full object-cover border-2 border-white shadow-sm flex-shrink-0"
              />
            ) : (
              <div className="h-16 w-16 rounded-full bg-primary-600 text-white flex items-center justify-center text-2xl font-bold flex-shrink-0">
                {therapist?.name?.[0] || 'T'}
              </div>
            )}
            <div className="flex-1">
              <span className="text-[11px] font-bold text-primary-700 uppercase tracking-wider bg-white px-2.5 py-0.5 rounded-full border border-primary-200 inline-block mb-1">
                Confidential Clinical Intake
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900">
                Welcome, {client?.name}
              </h1>
              <p className="text-xs text-gray-600 mt-1">
                Please complete this brief intake form and informed consent agreement prior to your session with{' '}
                <strong>{therapist?.name}</strong>. Your answers help tailor your care in a safe, supportive environment.
              </p>
            </div>
          </div>
        </div>

        {submitError && <Alert type="error" message={submitError} className="mb-6" />}

        {/* Intake & Consent Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
          {/* SECTION 1: Personal Background */}
          <div className="card">
            <h2 className="text-base font-bold text-gray-900 mb-1 flex items-center gap-2">
              <span>👤</span> 1. Personal Background
            </h2>
            <p className="text-xs text-gray-500 mb-4">
              Basic demographic and contact details for your clinical record.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Date of Birth <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  max={new Date().toISOString().split('T')[0]}
                  {...register('personal.dob', { required: 'Date of birth is required' })}
                  className="input-field text-sm"
                />
                {errors.personal?.dob && (
                  <p className="text-xs text-red-500 mt-1">{errors.personal.dob.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Gender Identity
                </label>
                <select {...register('personal.gender')} className="input-field text-sm">
                  <option value="">Select gender...</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="non-binary">Non-Binary</option>
                  <option value="prefer-not-to-say">Prefer not to say</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Pronouns (e.g. she/her, they/them, he/him)
                </label>
                <input
                  type="text"
                  placeholder="she/her"
                  {...register('personal.pronouns')}
                  className="input-field text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Occupation / Work
                </label>
                <input
                  type="text"
                  placeholder="e.g. Software Engineer, Student"
                  {...register('personal.occupation')}
                  className="input-field text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  City & State <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Mumbai, Maharashtra"
                  {...register('personal.city', { required: 'City is required' })}
                  className="input-field text-sm"
                />
                {errors.personal?.city && (
                  <p className="text-xs text-red-500 mt-1">{errors.personal.city.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Relationship Status
                </label>
                <select {...register('personal.relationshipStatus')} className="input-field text-sm">
                  <option value="">Select status...</option>
                  <option value="single">Single</option>
                  <option value="in-relationship">In a Relationship</option>
                  <option value="married">Married</option>
                  <option value="divorced">Divorced / Separated</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
          </div>

          {/* SECTION 2: Emergency Contact (Clinical Safety) */}
          <div className="card border-amber-200 bg-amber-50/20">
            <h2 className="text-base font-bold text-gray-900 mb-1 flex items-center gap-2">
              <span className="text-amber-600">🚨</span> 2. Emergency Contact
            </h2>
            <p className="text-xs text-gray-500 mb-4">
              Required for all telehealth sessions. Only contacted in extreme, life-threatening crisis situations.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Contact Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sunita Sen"
                  {...register('emergencyContact.name', { required: 'Emergency contact name is required' })}
                  className="input-field text-sm bg-white"
                />
                {errors.emergencyContact?.name && (
                  <p className="text-xs text-red-500 mt-1">{errors.emergencyContact.name.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Relationship <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Mother, Partner, Friend"
                  {...register('emergencyContact.relation', { required: 'Relationship is required' })}
                  className="input-field text-sm bg-white"
                />
                {errors.emergencyContact?.relation && (
                  <p className="text-xs text-red-500 mt-1">{errors.emergencyContact.relation.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Phone Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  placeholder="9876543210"
                  {...register('emergencyContact.phone', { required: 'Emergency contact phone is required' })}
                  className="input-field text-sm bg-white"
                />
                {errors.emergencyContact?.phone && (
                  <p className="text-xs text-red-500 mt-1">{errors.emergencyContact.phone.message}</p>
                )}
              </div>
            </div>
          </div>

          {/* SECTION 3: Presenting Concerns & Therapy Goals */}
          <div className="card">
            <h2 className="text-base font-bold text-gray-900 mb-1 flex items-center gap-2">
              <span>🧠</span> 3. Presenting Concerns & Goals
            </h2>
            <p className="text-xs text-gray-500 mb-4">
              What brings you to therapy? Select all that apply:
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">
              {CONCERN_OPTIONS.map((concern) => {
                const isChecked = selectedReasons.includes(concern);
                return (
                  <button
                    type="button"
                    key={concern}
                    onClick={() => handleReasonToggle(concern)}
                    className={`p-2.5 rounded-xl border text-xs text-left font-medium transition-all ${
                      isChecked
                        ? 'border-primary-600 bg-primary-50 text-primary-900 font-semibold'
                        : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    <span className="mr-1.5">{isChecked ? '✓' : '+'}</span> {concern}
                  </button>
                );
              })}
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Briefly describe what you are experiencing right now <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  placeholder="Tell your therapist what has been going on recently, how long it has been happening, and how it impacts your day..."
                  {...register('presentingConcerns.description', {
                    required: 'Please share a brief summary of your concerns',
                  })}
                  className="input-field text-sm"
                />
                {errors.presentingConcerns?.description && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.presentingConcerns.description.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    What are your main goals for therapy?
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Build coping tools for anxiety, improve communication"
                    {...register('presentingConcerns.goals')}
                    className="input-field text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Current Distress / Severity Level
                  </label>
                  <select {...register('presentingConcerns.severity')} className="input-field text-sm">
                    <option value="mild">Mild (Manageable discomfort)</option>
                    <option value="moderate">Moderate (Interferes with some daily activities)</option>
                    <option value="severe">Severe (Significantly impacting life)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 4: Medical & Psychiatric History */}
          <div className="card">
            <h2 className="text-base font-bold text-gray-900 mb-1 flex items-center gap-2">
              <span>💊</span> 4. Medical & Psychiatric History
            </h2>
            <p className="text-xs text-gray-500 mb-4">
              Helps your therapist ensure holistic clinical care.
            </p>

            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Current Medications (Psychiatric or Physical)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Escitalopram 10mg, or 'None'"
                    {...register('medicalHistory.currentMedications')}
                    className="input-field text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Chronic Medical Conditions
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Asthma, Thyroid, or 'None'"
                    {...register('medicalHistory.medicalConditions')}
                    className="input-field text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    {...register('medicalHistory.previousTherapy')}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500 h-4 w-4"
                  />
                  <span className="text-xs font-semibold text-gray-700">
                    Have you attended therapy or counselling before?
                  </span>
                </label>

                {hadPreviousTherapy && (
                  <div className="mt-2 pl-6">
                    <input
                      type="text"
                      placeholder="Briefly describe what worked or didn't work in past therapy..."
                      {...register('medicalHistory.previousTherapyDetails')}
                      className="input-field text-sm"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* SECTION 5: Preferences */}
          <div className="card">
            <h2 className="text-base font-bold text-gray-900 mb-1 flex items-center gap-2">
              <span>🎯</span> 5. Consultation Preferences
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Preferred Format
                </label>
                <select {...register('preferences.preferredFormat')} className="input-field text-sm">
                  <option value="video">Encrypted Video Call</option>
                  <option value="audio">Audio / Phone Call</option>
                  <option value="in-person">In-Person (if clinic available)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Preferred Language of Communication
                </label>
                <input
                  type="text"
                  placeholder="e.g. English, Hindi"
                  {...register('preferences.preferredLanguage')}
                  className="input-field text-sm"
                />
              </div>
            </div>
          </div>

          {/* SECTION 6: Digital Informed Consent Agreement */}
          <div className="card border-2 border-primary-300 bg-white">
            <h2 className="text-base font-bold text-gray-900 mb-1 flex items-center gap-2">
              <span>📜</span> 6. Informed Consent & Practice Agreement
            </h2>
            <p className="text-xs text-gray-500 mb-3">
              Please review the telehealth, confidentiality, and emergency policies:
            </p>

            <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 text-xs text-gray-700 leading-relaxed max-h-56 overflow-y-auto whitespace-pre-line font-mono mb-4">
              {consentText}
            </div>

            <div className="p-4 bg-primary-50/60 rounded-xl border border-primary-200">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  {...register('consentAccepted', {
                    required: 'You must accept the informed consent agreement to proceed',
                  })}
                  className="rounded border-gray-300 text-primary-600 focus:ring-primary-500 h-5 w-5 mt-0.5 flex-shrink-0"
                />
                <div className="text-xs text-gray-800">
                  <span className="font-bold">
                    I have read, understood, and accept the Informed Consent Agreement & Practice Policies.
                  </span>
                  <p className="text-[11px] text-gray-500 mt-1">
                    By checking this box, you confirm that your responses are accurate and you electronically sign this agreement. Your digital signature, timestamp, and IP address will be recorded in compliance with telehealth guidelines.
                  </p>
                </div>
              </label>
              {errors.consentAccepted && (
                <p className="text-xs text-red-600 font-semibold mt-2 pl-8">
                  {errors.consentAccepted.message}
                </p>
              )}
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-between pt-2">
            <Link to="/" className="text-xs text-gray-500 hover:text-gray-700">
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary flex items-center gap-2 px-8 py-3 text-sm shadow-md"
            >
              {isSubmitting && <Spinner size="sm" />}
              <span>Submit Intake & Confirm Session</span>
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};

export default IntakePage;
