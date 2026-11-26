/**
 * noteTemplates.js – Clinical Documentation Templates (SOAP & DAP)
 * 
 * Pre-configured rich-text schemas and initial structures for clinical workflows.
 * Structured so Module 7 (Subscriptions & Analytics) can restrict access
 * by therapist subscription tier (e.g., standard vs pro/enterprise).
 */

const TEMPLATES = {
  blank: {
    id: 'blank',
    name: 'General Note',
    description: 'Free-form clinical documentation for unstructured session notes.',
    minTier: 'free',
    initialHtml: '<p>Start typing clinical observations, insights, or progress notes...</p>',
    initialDoc: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Start typing clinical observations, insights, or progress notes...',
            },
          ],
        },
      ],
    },
  },
  soap: {
    id: 'soap',
    name: 'SOAP Note',
    description:
      'Subjective, Objective, Assessment, Plan – Gold standard format for clinical therapy documentation.',
    minTier: 'free', // Available to all therapists in Module 5; extensible for Module 7
    sections: [
      {
        key: 'S',
        title: 'Subjective (S)',
        prompt:
          "Client's stated experiences, chief complaints, symptoms reported, emotional status, and events since last session.",
      },
      {
        key: 'O',
        title: 'Objective (O)',
        prompt:
          'Therapist direct observations: affect, physical presentation, speech, mood congruence, orientation, and behavioral markers.',
      },
      {
        key: 'A',
        title: 'Assessment (A)',
        prompt:
          'Clinical formulation, diagnostic impressions, evaluation of therapeutic progress, safety/risk assessment, and coping efficacy.',
      },
      {
        key: 'P',
        title: 'Plan (P)',
        prompt:
          'Therapeutic interventions delivered, homework/action items assigned, risk management protocol, and focus for next session.',
      },
    ],
    initialHtml: `
      <h2>Subjective (S)</h2>
      <p><em>Client's reported mood, chief complaints, and life events since last session:</em></p>
      <p></p>
      <h2>Objective (O)</h2>
      <p><em>Therapist observations (appearance, affect, speech, engagement):</em></p>
      <p></p>
      <h2>Assessment (A)</h2>
      <p><em>Clinical formulation, response to interventions, and progress toward treatment goals:</em></p>
      <p></p>
      <h2>Plan (P)</h2>
      <p><em>Homework assigned, safety plan updates, and upcoming session schedule:</em></p>
      <p></p>
    `,
    initialDoc: {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Subjective (S)' }],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              marks: [{ type: 'italic' }],
              text: "Client's reported mood, chief complaints, and life events since last session:",
            },
          ],
        },
        { type: 'paragraph' },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Objective (O)' }],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              marks: [{ type: 'italic' }],
              text: 'Therapist observations (appearance, affect, speech, engagement):',
            },
          ],
        },
        { type: 'paragraph' },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Assessment (A)' }],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              marks: [{ type: 'italic' }],
              text: 'Clinical formulation, response to interventions, and progress toward treatment goals:',
            },
          ],
        },
        { type: 'paragraph' },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Plan (P)' }],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              marks: [{ type: 'italic' }],
              text: 'Homework assigned, safety plan updates, and upcoming session schedule:',
            },
          ],
        },
        { type: 'paragraph' },
      ],
    },
  },
  dap: {
    id: 'dap',
    name: 'DAP Note',
    description:
      'Data, Assessment, Plan – Streamlined clinical framework synthesizing session data and therapist evaluation.',
    minTier: 'free', // Available to all therapists in Module 5; extensible for Module 7
    sections: [
      {
        key: 'D',
        title: 'Data (D)',
        prompt:
          'Synthesis of subjective report and objective observations: themes discussed, client affect, and specific therapeutic interventions used.',
      },
      {
        key: 'A',
        title: 'Assessment (A)',
        prompt:
          'Therapist analysis of client insight, resistance, symptom shifts, emotional regulation, and working alliance.',
      },
      {
        key: 'P',
        title: 'Plan (P)',
        prompt:
          'Collaborative action steps, interventions for next appointment, care coordination, and follow-up timeline.',
      },
    ],
    initialHtml: `
      <h2>Data (D)</h2>
      <p><em>Session discussion, client affect, themes explored, and interventions applied:</em></p>
      <p></p>
      <h2>Assessment (A)</h2>
      <p><em>Clinical assessment of progress, insight, and emotional regulation:</em></p>
      <p></p>
      <h2>Plan (P)</h2>
      <p><em>Action items, homework, referral notes, and scheduled next session:</em></p>
      <p></p>
    `,
    initialDoc: {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Data (D)' }],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              marks: [{ type: 'italic' }],
              text: 'Session discussion, client affect, themes explored, and interventions applied:',
            },
          ],
        },
        { type: 'paragraph' },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Assessment (A)' }],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              marks: [{ type: 'italic' }],
              text: 'Clinical assessment of progress, insight, and emotional regulation:',
            },
          ],
        },
        { type: 'paragraph' },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Plan (P)' }],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              marks: [{ type: 'italic' }],
              text: 'Action items, homework, referral notes, and scheduled next session:',
            },
          ],
        },
        { type: 'paragraph' },
      ],
    },
  },
};

/**
 * Check if a subscription tier has access to a given template.
 * In Module 5, all active therapists have access. Module 7 can pass custom subscriptionTier.
 */
const TIER_LEVELS = {
  free: 1,
  starter: 2,
  standard: 2,
  pro: 3,
  clinic: 4,
};

const canAccessTemplate = (tier = 'free', templateType = 'blank') => {
  const template = TEMPLATES[templateType];
  if (!template) return false;
  // In Module 5, all active therapists have full access to SOAP, DAP, and general templates.
  // Module 7 can set ENFORCE_TIER_RESTRICTIONS=true to activate subscription plan gating.
  if (process.env.ENFORCE_TIER_RESTRICTIONS === 'true') {
    const userLevel = TIER_LEVELS[tier?.toLowerCase()] || TIER_LEVELS.free;
    const requiredLevel = TIER_LEVELS[template.minTier] || TIER_LEVELS.free;
    return userLevel >= requiredLevel;
  }
  return true;
};

module.exports = {
  TEMPLATES,
  canAccessTemplate,
};
