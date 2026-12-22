import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Case, Evidence, SimulationSettings } from '../../types';
import { ProceedingsEngine } from '../ProceedingsEngine';
import { CivilCaseFactory } from '../factories/CivilCaseFactory';
import { createLouisianaScenario } from '../factories/LouisianaScenarioFactory';

const settings: SimulationSettings = {
  realtimeSpeed: 1000, autoProgress: true, detailLevel: 'standard', enableObjections: false,
  enableSidebar: false, jurySize: 12, allowUserIntervention: false, recordTranscript: true,
};

const makeEvidence = (count: number, submitter: string): Evidence[] => Array.from({ length: count }, (_, index) => ({
  id: `${submitter}-${index}`, title: 'Trial exhibit', description: 'Fictional exhibit', type: 'document',
  admissible: true, submittedBy: submitter, chainOfCustody: [],
}));

afterEach(() => vi.useRealTimers());

describe('Louisiana civil-law launch', () => {
  it('runs the complete distinct case and stops after recording judgment once', async () => {
    vi.useFakeTimers();
    const data = createLouisianaScenario();
    const engine = new ProceedingsEngine(data, settings);
    const running = engine.start();
    await vi.runAllTimersAsync();
    await running;

    expect(data.jurisdiction).toBe('louisiana');
    expect(data.participants.filter(person => person.role === 'jury-member')).toHaveLength(6);
    expect(engine.getCurrentPhase()).toBe('verdict');
    expect(engine.isActive()).toBe(false);
    expect(engine.getEventQueue().filter(event => event.type === 'phase-change').map(event => event.content)).toEqual([
      'Louisiana Case Preparation', 'Pre-Trial Conference', 'Louisiana Jury Selection', 'Opening Statements',
      'Plaintiff Case-in-Chief', 'Defense Case', 'Closing Arguments', 'Jury Deliberation', 'Louisiana Judgment',
    ]);
    const transcript = engine.getTranscript().map(entry => entry.content).join('\n');
    expect(transcript).toContain('Article 1761');
    expect(transcript).toContain('Article 927');
    expect(transcript).toContain('Article 966');
    expect(transcript).toContain('Article 1797');
    expect(transcript).toContain('Louisiana Revised Statutes 9:2800.6');
    expect(transcript).toContain('enters judgment for the plaintiff');
    expect(transcript).not.toContain('New York');
    expect(data.rulings.filter(ruling => ruling.type === 'verdict')).toEqual([
      expect.objectContaining({ decision: 'granted', reasoning: expect.stringContaining('6 for plaintiff') }),
    ]);
    await engine.processPhase();
    await engine.start();
    expect(data.rulings.filter(ruling => ruling.type === 'verdict')).toHaveLength(1);
  });

  it.each([
    [3, 2, '5 for plaintiff, 1 for defendant', 'granted'],
    [5, 4, '4 for plaintiff, 2 for defendant', undefined],
    [1, 3, '0 for plaintiff, 6 for defendant', 'denied'],
  ] as const)('converts only a five-vote concurrence into a merits judgment, evidence %i:%i', async (support, oppose, votes, decision) => {
    vi.useFakeTimers();
    const data = createLouisianaScenario();
    data.currentPhase = 'jury-deliberation';
    data.evidence = [...makeEvidence(support, 'plaintiff-attorney-1'), ...makeEvidence(oppose, 'defense-attorney-1')];
    const engine = new ProceedingsEngine(data, settings);
    const running = engine.start();
    await vi.runAllTimersAsync();
    await running;
    const transcript = engine.getTranscript().map(entry => entry.content).join('\n');
    expect(transcript).toContain(votes);
    if (decision) {
      expect(data.rulings).toEqual([expect.objectContaining({ type: 'verdict', decision })]);
    } else {
      expect(data.rulings).toEqual([]);
      expect(transcript).toContain('No verdict or judgment on the merits');
    }
  });

  it('keeps the NYC civil case on the existing New York instructions', async () => {
    vi.useFakeTimers();
    const data: Case = CivilCaseFactory.generateNYSCivilCase();
    data.currentPhase = 'jury-deliberation';
    const engine = new ProceedingsEngine(data, settings);
    const phase = engine.processPhase();
    await vi.runAllTimersAsync();
    await phase;
    const transcript = engine.getTranscript().map(entry => entry.content).join('\n');
    expect(transcript).toContain('New York law');
    expect(transcript).not.toContain('Article 1797');
    expect(engine.getCurrentPhase()).toBe('verdict');
  });
});
