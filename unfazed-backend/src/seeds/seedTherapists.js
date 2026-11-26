const dotenv = require('dotenv');
dotenv.config();

const mongoose = require('mongoose');
const Therapist = require('../models/Therapist');
const Availability = require('../models/Availability');
const { seedAnalyticsDemoData } = require('./seedAnalyticsDemo');

const therapistsData = [
  {
    name: 'Dr. Vasundhara Sen',
    email: 'dr.vasu@unfazed.in',
    password: 'Password123!',
    role: 'therapist',
    slug: 'dr-vasundhara-sen',
    bio: 'Licensed Clinical Psychologist with 8+ years experience specializing in CBT, anxiety management, and relationship therapy.',
    specialization: ['Anxiety & Depression', 'Cognitive Behavioral Therapy (CBT)', 'Mindfulness'],
    languages: ['English', 'Hindi'],
    phone: '9876543210',
    city: 'Bengaluru, Karnataka',
    consultationFee: 1500,
    currency: 'INR',
    subscriptionTier: 'pro',
    subscriptionStatus: 'active',
    isActive: true,
    services: [
      { name: 'Individual Therapy Consultation', description: 'One-on-one session', duration: 50, price: 1500 },
      { name: 'Initial Clinical Intake Assessment', description: 'Comprehensive diagnostic evaluation', duration: 60, price: 2000 },
    ],
  },
  {
    name: 'Dr. Aarav Deshmukh',
    email: 'dr.aarav@unfazed.in',
    password: 'Password123!',
    role: 'therapist',
    slug: 'dr-aarav-deshmukh',
    bio: 'Senior Neuropsychologist & Psychotherapist with 12+ years expertise in ADHD, adult neurodivergent affirming care, and executive functioning coaching.',
    specialization: ['ADHD & Neurodivergence', 'Cognitive Assessment', 'Executive Functioning Coaching'],
    languages: ['English', 'Marathi', 'Hindi'],
    phone: '9820011223',
    city: 'Mumbai, Maharashtra',
    consultationFee: 2200,
    currency: 'INR',
    subscriptionTier: 'premium',
    subscriptionStatus: 'active',
    isActive: true,
    services: [
      { name: 'Individual Adult Consultation', description: 'Comprehensive ADHD and neurodivergent guidance', duration: 50, price: 2200 },
      { name: 'Executive Functioning Coaching', description: 'Actionable productivity & focus strategies', duration: 60, price: 2600 },
    ],
  },
  {
    name: 'Dr. Meera Nambiar',
    email: 'dr.meera@unfazed.in',
    password: 'Password123!',
    role: 'therapist',
    slug: 'dr-meera-nambiar',
    bio: 'Trauma-informed psychotherapist specializing in EMDR, somatic experiencing, and complex PTSD recovery.',
    specialization: ['Trauma & PTSD', 'EMDR Therapy', 'Somatic Healing'],
    languages: ['English', 'Malayalam', 'Tamil'],
    phone: '9847012345',
    city: 'Kochi, Kerala',
    consultationFee: 1800,
    currency: 'INR',
    subscriptionTier: 'pro',
    subscriptionStatus: 'active',
    isActive: true,
    services: [
      { name: 'Trauma Processing Session', description: 'EMDR and somatic grounding protocol', duration: 60, price: 1800 },
      { name: 'Mindfulness & Regulation Check-in', description: 'Short-format nervous system calming', duration: 45, price: 1400 },
    ],
  },
  {
    name: 'Dr. Kabir Joshi',
    email: 'dr.kabir@unfazed.in',
    password: 'Password123!',
    role: 'therapist',
    slug: 'dr-kabir-joshi',
    bio: 'Clinical Psychologist and Marriage & Family Counselor working with couples, communication breakdowns, and adolescent identity.',
    specialization: ['Couples & Marriage Therapy', 'Adolescent Counseling', 'Family Systems'],
    languages: ['English', 'Hindi', 'Punjabi'],
    phone: '9810055443',
    city: 'New Delhi, Delhi',
    consultationFee: 2500,
    currency: 'INR',
    subscriptionTier: 'premium',
    subscriptionStatus: 'active',
    isActive: true,
    services: [
      { name: 'Couples Counseling Session', description: 'Joint relational and conflict resolution therapy', duration: 60, price: 2500 },
      { name: 'Individual Relationship Coaching', description: 'Attachment style and boundary building', duration: 50, price: 1800 },
    ],
  },
  {
    name: 'Dr. Priya Ramanathan',
    email: 'dr.priya@unfazed.in',
    password: 'Password123!',
    role: 'therapist',
    slug: 'dr-priya-ramanathan',
    bio: 'Counseling Psychologist specializing in workplace burnout, corporate stress management, and perfectionism in high-performing professionals.',
    specialization: ['Workplace Burnout & Stress', 'Perfectionism & Anxiety', 'Career Transitions'],
    languages: ['English', 'Tamil'],
    phone: '9840033221',
    city: 'Chennai, Tamil Nadu',
    consultationFee: 1600,
    currency: 'INR',
    subscriptionTier: 'pro',
    subscriptionStatus: 'active',
    isActive: true,
    services: [
      { name: 'Stress Management Consultation', description: 'Evidence-based tools for anxiety and burnout', duration: 50, price: 1600 },
      { name: 'Career Resilience Strategy', description: 'Deep-dive session for professional crossroads', duration: 60, price: 2000 },
    ],
  },
  {
    name: 'Dr. Siddharth Mukherjee',
    email: 'dr.siddharth@unfazed.in',
    password: 'Password123!',
    role: 'therapist',
    slug: 'dr-siddharth-mukherjee',
    bio: 'Psychodynamic psychotherapist and researcher exploring chronic depression, grief and bereavement, and existential distress.',
    specialization: ['Grief & Bereavement', 'Depression & Mood Disorders', 'Existential Psychotherapy'],
    languages: ['English', 'Bengali', 'Hindi'],
    phone: '9830077889',
    city: 'Kolkata, West Bengal',
    consultationFee: 1400,
    currency: 'INR',
    subscriptionTier: 'free',
    subscriptionStatus: 'active',
    isActive: true,
    services: [
      { name: 'Psychodynamic Consultation', description: 'In-depth exploration of recurring life patterns', duration: 50, price: 1400 },
      { name: 'Grief & Loss Support Session', description: 'Safe, compassionate space for bereavement', duration: 60, price: 1600 },
    ],
  },
  {
    name: 'Dr. Tanvi Parekh',
    email: 'dr.tanvi@unfazed.in',
    password: 'Password123!',
    role: 'therapist',
    slug: 'dr-tanvi-parekh',
    bio: "Licensed psychotherapist focusing on perinatal mental health, post-partum adjustment, women's wellness, and body image healing.",
    specialization: ["Perinatal & Maternal Health", "Women's Wellness", "Self-Worth & Body Image"],
    languages: ['English', 'Gujarati', 'Hindi'],
    phone: '9825044332',
    city: 'Ahmedabad, Gujarat',
    consultationFee: 1700,
    currency: 'INR',
    subscriptionTier: 'pro',
    subscriptionStatus: 'active',
    isActive: true,
    services: [
      { name: 'Maternal Mental Health Session', description: 'Pre/post-natal anxiety and mood support', duration: 50, price: 1700 },
      { name: 'Self-Worth & Wellness Therapy', description: 'Empowerment and boundary navigation', duration: 50, price: 1700 },
    ],
  },
  {
    name: 'Dr. Rohan Kulkarni',
    email: 'dr.rohan@unfazed.in',
    password: 'Password123!',
    role: 'therapist',
    slug: 'dr-rohan-kulkarni',
    bio: 'Dialectical Behavior Therapy (DBT) practitioner & behavioral coach specializing in emotional dysregulation, BPD, and distress tolerance.',
    specialization: ['Dialectical Behavior Therapy (DBT)', 'Emotional Dysregulation', 'Habit & Addiction Recovery'],
    languages: ['English', 'Marathi', 'Hindi'],
    phone: '9822099887',
    city: 'Pune, Maharashtra',
    consultationFee: 2000,
    currency: 'INR',
    subscriptionTier: 'pro',
    subscriptionStatus: 'active',
    isActive: true,
    services: [
      { name: 'DBT Skills Coaching', description: 'Emotion regulation, distress tolerance, and interpersonal effectiveness', duration: 50, price: 2000 },
      { name: 'Behavioral Assessment & Plan', description: 'Structured diagnostic and goal setting review', duration: 60, price: 2400 },
    ],
  },
];

const seedTherapists = async (withAnalytics = false) => {
  console.log(`👨‍⚕️ Seeding ${therapistsData.length} diverse therapist profiles...`);
  const seeded = [];

  for (const data of therapistsData) {
    let therapist = await Therapist.findOne({ email: data.email });
    if (!therapist) {
      therapist = await Therapist.create(data);
      console.log(`   ✓ Created therapist: ${therapist.name} (${therapist.email}) - Link: unfazed.in/${therapist.slug}`);
    } else {
      // Ensure fields and services are fresh
      therapist.name = data.name;
      therapist.bio = data.bio;
      therapist.specialization = data.specialization;
      therapist.languages = data.languages;
      therapist.city = data.city;
      therapist.services = data.services;
      therapist.consultationFee = data.consultationFee;
      therapist.subscriptionTier = data.subscriptionTier;
      therapist.isActive = true;
      await therapist.save();
      console.log(`   ✓ Updated therapist: ${therapist.name} (${therapist.email})`);
    }

    // Ensure Availability schedule exists
    let availability = await Availability.findOne({ therapist: therapist._id });
    if (!availability) {
      await Availability.create({
        therapist: therapist._id,
        timezone: 'Asia/Kolkata',
        bufferTimeMinutes: 10,
        cancellationWindowHours: 24,
      });
      console.log(`     ↳ Created default weekly availability for ${therapist.name}`);
    }

    if (withAnalytics) {
      await seedAnalyticsDemoData(therapist);
    }

    seeded.push(therapist);
  }

  console.log(`✅ All ${seeded.length} therapists verified & ready.`);
  return seeded;
};

if (require.main === module) {
  const connectDB = require('../config/db');
  connectDB()
    .then(async () => {
      await seedTherapists(true);
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { seedTherapists, therapistsData };
