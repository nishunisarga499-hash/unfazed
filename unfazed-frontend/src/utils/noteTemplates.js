/**
 * noteTemplates.js – Frontend Clinical Templates Definition
 */

export const NOTE_TEMPLATES = {
  blank: {
    id: 'blank',
    name: 'General / Free-Form Note',
    icon: '📝',
    badge: 'Standard',
    badgeColor: 'bg-gray-100 text-gray-700',
    description: 'Blank clinical documentation for general notes, phone check-ins, or unstructured observations.',
    initialHtml: '<p>Start typing clinical observations, insights, or progress notes...</p>',
  },
  soap: {
    id: 'soap',
    name: 'SOAP Note',
    icon: '🩺',
    badge: 'Clinical Gold Standard',
    badgeColor: 'bg-blue-100 text-blue-800',
    description: 'Subjective, Objective, Assessment, Plan – structured clinical framework standard across mental health practices.',
    sections: [
      { key: 'S', title: 'Subjective (S)', desc: "Client's stated experiences, chief complaints, symptoms reported, emotional status, and events since last session." },
      { key: 'O', title: 'Objective (O)', desc: "Therapist direct observations: affect, physical presentation, speech, mood congruence, orientation, and behavioral markers." },
      { key: 'A', title: 'Assessment (A)', desc: "Clinical formulation, diagnostic impressions, evaluation of therapeutic progress, safety/risk assessment, and coping efficacy." },
      { key: 'P', title: 'Plan (P)', desc: "Therapeutic interventions delivered, homework/action items assigned, risk management protocol, and focus for next session." },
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
  },
  dap: {
    id: 'dap',
    name: 'DAP Note',
    icon: '📋',
    badge: 'Streamlined',
    badgeColor: 'bg-emerald-100 text-emerald-800',
    description: 'Data, Assessment, Plan – streamlined framework synthesizing session data, clinical assessment, and ongoing goals.',
    sections: [
      { key: 'D', title: 'Data (D)', desc: "Synthesis of subjective report and objective observations: themes discussed, client affect, and specific therapeutic interventions used." },
      { key: 'A', title: 'Assessment (A)', desc: "Therapist analysis of client insight, resistance, symptom shifts, emotional regulation, and working alliance." },
      { key: 'P', title: 'Plan (P)', desc: "Collaborative action steps, interventions for next appointment, care coordination, and follow-up timeline." },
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
  },
};
