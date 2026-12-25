import type { Case, Participant, ParticipantRole } from '../../types';

export const LOUISIANA_CASE_ID = 'louisiana-civil-negligence';
export const LOUISIANA_JURY_SIZE = 6;

function participant(id: string, name: string, role: ParticipantRole): Participant {
  return {
    id, name, role, aiControlled: false,
    personality: {
      assertiveness: 5, empathy: 5, analyticalThinking: 5, emotionalStability: 5,
      openness: 5, conscientiousness: 5, persuasiveness: 5,
    },
    background: {
      age: 40, education: '', experience: '', personalHistory: '', motivations: [],
    },
    currentMood: 0, knowledge: [], objectives: [], currentLocation: 'courtroom', isPresent: true,
  };
}

export function createLouisianaScenario(): Case {
  return {
    id: `${LOUISIANA_CASE_ID}-${Date.now()}`,
    title: 'Boudreaux v. Cypress Market',
    type: 'civil',
    legalSystem: 'civil-law',
    jurisdiction: 'louisiana',
    summary: 'Fictional Orleans Parish civil trial. A customer seeks $40,000 for injuries from a fall at a market. The defense demanded a jury trial and made the required deposit. The parties stipulated to a six-person jury.',
    facts: [
      'The customer is Mr. Remy Boudreaux, the clerk is Mr. Jordan Guidry, and the store manager is Ms. Dana Fontenot.',
      'A customer fell beside a market display after a leaking cooler left water on the floor.',
      'An employee reported the leak before the fall. The parties dispute when a warning sign was placed.',
      'The parties dispute whether the fall caused all of the injuries in the treatment records.',
    ],
    claims: ['Negligence and compensatory damages'],
    participants: [
      participant('judge-1', 'Judge Camille LeBlanc', 'judge'),
      participant('plaintiff-attorney-1', 'Alex Landry', 'plaintiff-attorney'),
      participant('defense-attorney-1', 'Morgan Broussard', 'defense-attorney'),
      participant('plaintiff-1', 'Remy Boudreaux', 'plaintiff'),
      participant('defendant-1', 'Dana Fontenot', 'defendant'),
      participant('witness-1', 'Jordan Guidry', 'witness'),
      ...['Avery', 'Blair', 'Devon', 'Emery', 'Jules', 'Taylor'].map((name, index) =>
        participant(`juror-${index + 1}`, name, 'jury-member')),
    ],
    evidence: [
      {
        id: 'cooler-report', type: 'document', title: 'Cooler maintenance report',
        description: 'A store maintenance log entry at 2:05 PM records water from a leaking cooler. The customer fell at about 2:35 PM.',
        submittedBy: 'plaintiff-attorney-1', admissible: true, chainOfCustody: [], exhibit: 'P-1',
      },
      {
        id: 'treatment-record', type: 'document', title: 'Treatment record',
        description: 'Same-day emergency visit and eight physical therapy visits for knee and lower back, billed at $9,800; an employer letter shows $1,600 in lost wages. The chart also notes a 2024 visit for back soreness.',
        submittedBy: 'plaintiff-attorney-1', admissible: true, chainOfCustody: [], exhibit: 'P-2',
      },
      {
        id: 'warning-photo', type: 'photograph', title: 'Warning sign photograph',
        description: 'A photo shows a warning sign near the cooler. Its timing relative to the fall is disputed.',
        submittedBy: 'defense-attorney-1', admissible: true, chainOfCustody: [], exhibit: 'D-1',
      },
    ],
    currentPhase: 'case-preparation', transcript: [], rulings: [],
  };
}

/** What each speaker personally knows. A witness is given only their own entry. All fictional. */
export const LOUISIANA_KNOWLEDGE: Record<string, string> = {
  'plaintiff-1': 'You are Mr. Remy Boudreaux. You fell near the cooler at about 2:35 PM. You were holding your phone and looking for an item on the shelves. You did not see the water or a warning sign before you fell; afterwards your trouser leg was wet. You hurt your knee and lower back, went to an emergency room that day, then had eight physical therapy visits. Medical bills total $9,800 and you lost $1,600 in wages. You saw a doctor once for back soreness in 2024.',
  'witness-1': 'You are Mr. Jordan Guidry, a stock clerk at the market. You saw water by the cooler and wrote it in the maintenance log at 2:05 PM, then told the shift lead. You were called to a register and did not mop it. You saw a yellow sign at some point that afternoon but cannot say whether it was out before the fall.',
  'defendant-1': 'You are Ms. Dana Fontenot, the store manager, and speak for Cypress Market. The shift lead told you a sign was put out before the fall, but you did not see it placed and nobody recorded the time. The cooler had leaked once the week before. The store has no written cleanup timetable. You saw the customer holding a phone right after the fall.',
};
