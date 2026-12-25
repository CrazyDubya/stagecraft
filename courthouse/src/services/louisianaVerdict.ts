// Applies the law to the jurors' special-verdict answers. The model finds facts; this code decides
// what they mean under La. R.S. 9:2800.6(B), C.C. arts. 2315 and 2323, and C.C.P. arts. 1797 and 1812.
export const REQUIRED_VOTES = 5;
// Medical bills and lost wages shown in exhibit P-2; special damages cannot exceed what was proven.
export const PROVEN_SPECIAL_DAMAGES = 11400;

export interface JurorBallot {
  unreasonable_risk: boolean;
  notice: boolean;
  no_reasonable_care: boolean;
  caused_injury: boolean;
  plaintiff_negligent: boolean;
  plaintiff_fault_percent: number;
  special_damages: number;
  general_damages: number;
  reason: string;
}

export const ELEMENTS = [
  ['unreasonable_risk', 'Unreasonable and reasonably foreseeable risk of harm'],
  ['notice', 'Merchant created the condition or had actual or constructive notice'],
  ['no_reasonable_care', 'Merchant failed to exercise reasonable care'],
  ['caused_injury', 'That fault was a legal cause of the injury'],
] as const;

export interface LouisianaVerdict {
  outcome: 'plaintiff' | 'defendant' | 'no-verdict';
  barredByComparativeFault: boolean;
  faultPercent: number;
  specialDamages: number;
  generalDamages: number;
  award: number;
  form: string[];
}

/** True or false only when five of six concur; otherwise null. */
function concurrence(votes: boolean[]): boolean | null {
  const yes = votes.filter(Boolean).length;
  if (yes >= REQUIRED_VOTES) return true;
  if (votes.length - yes >= REQUIRED_VOTES) return false;
  return null;
}

// Simulation simplification: a real jury agrees on a figure; this takes the median juror figure.
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export function parseBallot(text: string): JurorBallot {
  const json = text.match(/\{[\s\S]*\}/);
  if (!json) throw new Error('Juror answer was not a verdict form');
  const raw = JSON.parse(json[0]);
  for (const key of ['unreasonable_risk', 'notice', 'no_reasonable_care', 'caused_injury', 'plaintiff_negligent']) {
    if (typeof raw[key] !== 'boolean') throw new Error(`Juror answer is missing ${key}`);
  }
  for (const key of ['plaintiff_fault_percent', 'special_damages', 'general_damages']) {
    if (typeof raw[key] !== 'number' || !Number.isFinite(raw[key]) || raw[key] < 0) {
      throw new Error(`Juror answer has a bad ${key}`);
    }
  }
  if (raw.plaintiff_fault_percent > 100) throw new Error('Juror fault percentage is over 100');
  return {
    ...raw,
    plaintiff_fault_percent: raw.plaintiff_negligent ? Math.round(raw.plaintiff_fault_percent) : 0,
    special_damages: Math.min(PROVEN_SPECIAL_DAMAGES, Math.round(raw.special_damages)),
    reason: String(raw.reason ?? '').slice(0, 400),
  };
}

export function decideVerdict(ballots: JurorBallot[]): LouisianaVerdict {
  const result: LouisianaVerdict = {
    outcome: 'no-verdict', barredByComparativeFault: false, faultPercent: 0,
    specialDamages: 0, generalDamages: 0, award: 0, form: [],
  };
  const findings = ELEMENTS.map(([key, label]) => {
    const votes = ballots.map(ballot => ballot[key]);
    const finding = concurrence(votes);
    const yes = votes.filter(Boolean).length;
    result.form.push(`${label}: ${yes} yes, ${votes.length - yes} no${finding === null ? ' (no concurrence)' : ''}`);
    return finding;
  });
  // Any element rejected by five jurors defeats the claim.
  if (findings.includes(false)) return { ...result, outcome: 'defendant' };
  if (findings.includes(null)) return result;

  const negligent = concurrence(ballots.map(ballot => ballot.plaintiff_negligent));
  const negligentVotes = ballots.filter(ballot => ballot.plaintiff_negligent).length;
  result.form.push(`Plaintiff was also negligent: ${negligentVotes} yes, ${ballots.length - negligentVotes} no${negligent === null ? ' (no concurrence)' : ''}`);
  if (negligent === null) return result;

  if (negligent) {
    const atOrOver = ballots.filter(ballot => ballot.plaintiff_fault_percent >= 51).length;
    result.form.push(`Plaintiff 51 percent or more at fault: ${atOrOver} yes, ${ballots.length - atOrOver} no`);
    if (atOrOver >= REQUIRED_VOTES) return { ...result, outcome: 'defendant', barredByComparativeFault: true };
    if (ballots.length - atOrOver < REQUIRED_VOTES) return result;
    result.faultPercent = median(ballots.filter(b => b.plaintiff_fault_percent < 51).map(b => b.plaintiff_fault_percent));
  }

  result.specialDamages = median(ballots.map(ballot => ballot.special_damages));
  result.generalDamages = median(ballots.map(ballot => ballot.general_damages));
  result.award = Math.round((result.specialDamages + result.generalDamages) * (1 - result.faultPercent / 100));
  return { ...result, outcome: 'plaintiff' };
}
