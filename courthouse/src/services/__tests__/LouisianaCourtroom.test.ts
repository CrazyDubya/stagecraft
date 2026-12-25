import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Case, SimulationSettings } from '../../types';
import { ProceedingsEngine } from '../ProceedingsEngine';
import { CivilCaseFactory } from '../factories/CivilCaseFactory';
import { createLouisianaScenario } from '../factories/LouisianaScenarioFactory';
import { askModel } from '../louisianaModel';
import { decideVerdict, parseBallot, type JurorBallot } from '../louisianaVerdict';

vi.mock('../louisianaModel', () => ({ askModel: vi.fn() }));

const settings: SimulationSettings = {
  realtimeSpeed: 1000, autoProgress: true, detailLevel: 'standard', enableObjections: false,
  enableSidebar: false, jurySize: 12, allowUserIntervention: false, recordTranscript: true,
};

const ballot = (over: Partial<JurorBallot> = {}): JurorBallot => ({
  // Special damages stay within the proven $11,400.
  unreasonable_risk: true, notice: true, no_reasonable_care: true, caused_injury: true,
  plaintiff_negligent: true, plaintiff_fault_percent: 20, special_damages: 11000, general_damages: 9000,
  reason: 'The log came first.', ...over,
});
const panel = (count: number, over: Partial<JurorBallot>) =>
  Array.from({ length: 6 }, (_, i) => ballot(i < count ? over : {}));

const mockModel = (juror: () => string) => vi.mocked(askModel).mockImplementation(async system =>
  system.includes('juror in a Louisiana') ? juror() : 'Model line.');

async function run(data: Case) {
  vi.useFakeTimers();
  const engine = new ProceedingsEngine(data, settings);
  const running = engine.start();
  await vi.runAllTimersAsync();
  await running;
  return { engine, transcript: engine.getTranscript().map(entry => entry.content).join('\n') };
}

afterEach(() => { vi.useRealTimers(); vi.mocked(askModel).mockReset(); });

describe('Louisiana verdict rules', () => {
  it('reduces the award by the plaintiff share of fault', () => {
    expect(decideVerdict(panel(0, {}))).toMatchObject({ outcome: 'plaintiff', faultPercent: 20, award: 16000 });
  });
  it('bars recovery when five jurors put the plaintiff at 51 percent or more', () => {
    expect(decideVerdict(panel(5, { plaintiff_fault_percent: 51 })))
      .toMatchObject({ outcome: 'defendant', barredByComparativeFault: true, award: 0 });
  });
  it('still allows recovery at 50 percent', () => {
    expect(decideVerdict(panel(6, { plaintiff_fault_percent: 50 }))).toMatchObject({ outcome: 'plaintiff', award: 10000 });
  });
  it('needs five of six on every element', () => {
    expect(decideVerdict(panel(1, { notice: false })).outcome).toBe('plaintiff');
    expect(decideVerdict(panel(2, { notice: false })).outcome).toBe('no-verdict');
    expect(decideVerdict(panel(5, { notice: false })).outcome).toBe('defendant');
    expect(decideVerdict(panel(3, { plaintiff_fault_percent: 80 })).outcome).toBe('no-verdict');
  });
  it('never awards more special damages than the exhibits prove', () => {
    expect(parseBallot(JSON.stringify(ballot({ special_damages: 25000 }))).special_damages).toBe(11400);
  });
  it('rejects an incomplete or impossible juror answer', () => {
    expect(() => parseBallot('I find for the plaintiff.')).toThrow();
    expect(() => parseBallot(JSON.stringify({ ...ballot(), notice: 'yes' }))).toThrow();
    expect(() => parseBallot(JSON.stringify(ballot({ plaintiff_fault_percent: 120 })))).toThrow();
    expect(parseBallot('```json\n' + JSON.stringify(ballot({ plaintiff_negligent: false })) + '\n```').plaintiff_fault_percent).toBe(0);
  });
});

describe('Louisiana civil-law launch', () => {
  it('runs every phase on model output and records one judgment', async () => {
    mockModel(() => JSON.stringify(ballot()));
    const data = createLouisianaScenario();
    const { engine, transcript } = await run(data);

    expect(engine.getCurrentPhase()).toBe('verdict');
    expect(engine.isActive()).toBe(false);
    expect(engine.getEventQueue().filter(event => event.type === 'phase-change').map(event => event.content)).toEqual([
      'Louisiana Case Preparation', 'Pre-Trial Conference', 'Louisiana Jury Selection', 'Opening Statements',
      'Plaintiff Case-in-Chief', 'Defense Case', 'Closing Arguments', 'Jury Deliberation', 'Louisiana Judgment',
    ]);
    for (const text of ['Article 1761', 'Article 927', 'Article 966', 'Article 1797', 'Article 2323', '9:2800.6', 'award of $16,000']) {
      expect(transcript).toContain(text);
    }
    expect(transcript).not.toContain('New York');
    // 2 openings, 3 witnesses x 2 x (question + answer), 2 closings, 6 jurors.
    expect(vi.mocked(askModel)).toHaveBeenCalledTimes(22);
    await engine.processPhase();
    await engine.start();
    expect(data.rulings.filter(ruling => ruling.type === 'verdict')).toHaveLength(1);
  });

  it('deliberates once more when the first vote has no concurrence', async () => {
    let call = 0;
    // First round splits three to three on notice; the second agrees.
    mockModel(() => JSON.stringify(ballot({ notice: call++ >= 6 || call <= 3 })));
    const data = createLouisianaScenario();
    const { transcript } = await run(data);
    expect(transcript).toContain('continue deliberating');
    expect(vi.mocked(askModel)).toHaveBeenCalledTimes(28);
    expect(data.rulings.filter(ruling => ruling.type === 'verdict')).toEqual([expect.objectContaining({ decision: 'granted' })]);
  });

  it('gives each witness only their own knowledge', async () => {
    mockModel(() => JSON.stringify(ballot()));
    await run(createLouisianaScenario());
    const guidry = vi.mocked(askModel).mock.calls.filter(([system]) => system.startsWith('You are Jordan Guidry'));
    expect(guidry).toHaveLength(2);
    for (const [, prompt] of guidry) {
      expect(prompt).toContain('2:05 PM');
      expect(prompt).not.toContain('9,800');
    }
  });

  it('pauses without a verdict or canned lines when the model fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(askModel).mockRejectedValue(new Error('offline'));
    const data = createLouisianaScenario();
    const { engine, transcript } = await run(data);
    expect(transcript).toContain('trial is paused');
    expect(engine.getCurrentPhase()).toBe('opening-statements');
    expect(data.rulings.filter(ruling => ruling.type === 'verdict')).toHaveLength(0);
  });

  it('ends an NYC civil trial after one verdict', async () => {
    const data: Case = CivilCaseFactory.generateNYSCivilCase();
    data.currentPhase = 'verdict';
    data.participants.forEach(person => { person.aiControlled = false; });
    const { engine } = await run(data);
    expect(engine.isActive()).toBe(false);
    expect(data.rulings.filter(ruling => ruling.type === 'verdict')).toHaveLength(1);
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
