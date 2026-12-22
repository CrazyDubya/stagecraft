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
      participant('defendant-1', 'Cypress Market representative', 'defendant'),
      participant('witness-1', 'Jordan Guidry', 'witness'),
      ...['Avery', 'Blair', 'Devon', 'Emery', 'Jules', 'Taylor'].map((name, index) =>
        participant(`juror-${index + 1}`, name, 'jury-member')),
    ],
    evidence: [
      {
        id: 'cooler-report', type: 'document', title: 'Cooler maintenance report',
        description: 'An employee logged the leaking cooler before the reported fall.',
        submittedBy: 'plaintiff-attorney-1', admissible: true, chainOfCustody: [], exhibit: 'P-1',
      },
      {
        id: 'treatment-record', type: 'document', title: 'Treatment record',
        description: 'The record documents treatment after the fall and lists disputed prior symptoms.',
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
