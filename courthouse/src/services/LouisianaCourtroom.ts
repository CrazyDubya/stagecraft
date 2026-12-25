import { ProceedingsBase } from './proceedings/ProceedingsBase';
import type { TrialExecutor } from './proceedings/TrialExecutor';
import { LOUISIANA_JURY_SIZE, LOUISIANA_KNOWLEDGE } from './factories/LouisianaScenarioFactory';
import { askModel } from './louisianaModel';
import { decideVerdict, parseBallot, type JurorBallot, type LouisianaVerdict } from './louisianaVerdict';
import type { Participant } from '../types';

const ATTEMPTS = 3;
const SPEAK = 'Speak in plain courtroom language, first person, at most 60 words. No stage directions, lists or markdown. Use only the facts you are given; never invent documents, times, people, numbers or sensations.';

const LAW = [
  'Louisiana Revised Statutes 9:2800.6(B): in a fall on a merchant\'s premises the plaintiff must prove, besides the other elements of the claim, that (1) the condition presented an unreasonable risk of harm that was reasonably foreseeable, (2) the merchant created it or had actual or constructive notice of it before the fall, and (3) the merchant failed to exercise reasonable care. Lack of a written cleanup procedure is not enough by itself to prove (3).',
  'Constructive notice means the condition existed long enough that reasonable care would have discovered it.',
  'Civil Code Article 2315: a person whose fault causes damage must repair it.',
  'Civil Code Article 2323: a plaintiff found 51 percent or more at fault recovers nothing. Below 51 percent, damages are reduced by the plaintiff\'s percentage of fault.',
];

const WITNESS_TITLES = {
  plaintiff: 'the customer who fell',
  witness: 'a stock clerk at the market',
  defendant: 'the store manager',
} as const;

const JUROR_PROFILES = [
  'a retired schoolteacher who reads documents closely',
  'a nurse who is practical about injuries and prior symptoms',
  'a restaurant shift manager who knows how busy floors get',
  'an accountant who wants proof of timing',
  'a carpenter who believes people should watch where they walk',
  'a bus driver who expects businesses to keep customers safe',
];

/** Fictional Orleans Parish trial: a model argues, testifies and finds facts; code applies the law. */
export class LouisianaCourtroom extends ProceedingsBase {
  private verdict: LouisianaVerdict | null = null;

  constructor(
    private readonly trial: TrialExecutor,
    ...args: ConstructorParameters<typeof ProceedingsBase>
  ) {
    super(...args);
  }

  async handleCasePreparation(): Promise<void> {
    await this.announcePhase('Louisiana Case Preparation');
    await this.generateAndRecordStatement(this.findParticipantByRole('judge'),
      'This fictional Orleans Parish case is an ordinary civil proceeding. The parties have filed a petition and answer. The defense timely demanded a jury trial and posted the required cash deposit. The parties stipulated under Code of Civil Procedure Article 1761 to a six-person jury.');
    this.transitionToPhase('pre-trial');
  }

  async handlePreTrial(): Promise<void> {
    await this.announcePhase('Pre-Trial Conference');
    const judge = this.findParticipantByRole('judge');
    await this.generateAndRecordStatement(this.findParticipantByRole('defense-attorney'),
      'The defendant raises an exception of no cause of action under Louisiana Code of Civil Procedure Article 927.');
    await this.generateAndRecordStatement(this.findParticipantByRole('plaintiff-attorney'),
      'The petition alleges a foreseeable slipping hazard, prior notice, and failure to take reasonable care under Louisiana Revised Statutes 9:2800.6. It alleges the fall caused injuries for which damages are sought under Civil Code Article 2315.');
    await this.generateAndRecordStatement(judge,
      'The exception is overruled. Discovery includes the maintenance records and proposed exhibits from both sides.');
    this.currentCase.rulings.push({
      id: `louisiana-exception-${this.transcriptCounter.value++}`,
      timestamp: new Date(), judge: judge?.name ?? 'Court', type: 'procedural',
      subject: 'exception of no cause of action', decision: 'overruled',
    });
    await this.generateAndRecordStatement(this.findParticipantByRole('defense-attorney'),
      'After discovery, the defendant moves for summary judgment under Code of Civil Procedure Article 966.');
    await this.generateAndRecordStatement(judge,
      'The motion is denied. When the warning sign was placed is material to liability, and the parties dispute that fact.');
    this.currentCase.rulings.push({
      id: `louisiana-motion-${this.transcriptCounter.value++}`,
      timestamp: new Date(), judge: judge?.name ?? 'Court', type: 'motion',
      subject: 'summary judgment', decision: 'denied',
    });
    this.transitionToPhase('jury-selection');
  }

  async handleJurySelection(): Promise<void> {
    await this.announcePhase('Louisiana Jury Selection');
    await this.generateAndRecordStatement(this.findParticipantByRole('judge'),
      'By stipulation of the parties, six jurors have been seated for this simulation.');
    this.transitionToPhase('opening-statements');
  }

  async handleOpeningStatements(): Promise<void> {
    await this.announcePhase('Opening Statements');
    await this.generateAndRecordStatement(this.findParticipantByRole('judge'),
      `The plaintiff must prove the claim by a preponderance of the evidence. ${LAW[0]}`);
    await this.argue('plaintiff-attorney', 'Give your opening statement for the customer, addressed to the jury.');
    await this.argue('defense-attorney', 'Give your opening statement for the market, addressed to the jury.');
    this.transitionToPhase('plaintiff-case');
  }

  async handlePlaintiffCase(): Promise<void> {
    await this.presentPartyEvidence('Plaintiff Case-in-Chief', 'plaintiff-attorney');
    await this.examine('plaintiff', 'plaintiff-attorney', 'defense-attorney');
    await this.examine('witness', 'plaintiff-attorney', 'defense-attorney');
    this.transitionToPhase('defense-case');
  }

  async handleDefenseCase(): Promise<void> {
    await this.presentPartyEvidence('Defense Case', 'defense-attorney');
    await this.examine('defendant', 'defense-attorney', 'plaintiff-attorney');
    this.transitionToPhase('closing-arguments');
  }

  private async presentPartyEvidence(name: string, role: 'plaintiff-attorney' | 'defense-attorney'): Promise<void> {
    await this.announcePhase(name);
    const counsel = this.findParticipantByRole(role);
    if (!counsel) return;
    for (const evidence of this.currentCase.evidence.filter(item => item.submittedBy === counsel.id)) {
      await this.trial.presentEvidence(evidence, counsel);
    }
  }

  async handleClosingArguments(): Promise<void> {
    await this.announcePhase('Closing Arguments');
    await this.argue('plaintiff-attorney', 'Give your closing argument to the jury, tied to the testimony and exhibits. Refer to the parties in the third person.');
    await this.argue('defense-attorney', 'Give your closing argument to the jury, answering the plaintiff and addressing comparative fault. Refer to the parties in the third person.');
    this.transitionToPhase('jury-deliberation');
  }

  async handleJuryDeliberation(): Promise<void> {
    await this.announcePhase('Jury Deliberation');
    const judge = this.findParticipantByRole('judge');
    for (const rule of LAW) await this.generateAndRecordStatement(judge, rule);
    await this.generateAndRecordStatement(judge,
      'In this stipulated six-juror trial, five jurors must agree to return a verdict under Louisiana Code of Civil Procedure Article 1797. Answer the special verdict questions under Article 1812.');

    const jurors = this.currentCase.participants.filter(p => p.role === 'jury-member').slice(0, LOUISIANA_JURY_SIZE);
    if (jurors.length !== LOUISIANA_JURY_SIZE) {
      this.transitionToPhase('verdict');
      return;
    }

    // Every juror decides independently from the same record.
    const record = this.record();
    const vote = (notes: string): Promise<JurorBallot[]> => this.guard(Promise.all(jurors.map((juror, index) => this.retry(async () => parseBallot(await askModel(
      `You are ${juror.name}, juror in a Louisiana civil trial, ${JUROR_PROFILES[index]}. Decide from the record. Weigh credibility yourself. The burden is a preponderance of the evidence.`,
      `LAW\n${LAW.join('\n')}\n\nRECORD\n${record}${notes}\n\nReturn only a JSON object: {"unreasonable_risk":boolean,"notice":boolean,"no_reasonable_care":boolean,"caused_injury":boolean,"plaintiff_negligent":boolean,"plaintiff_fault_percent":number,"special_damages":number,"general_damages":number,"reason":"one or two sentences in your own voice"}. Damages are whole dollars for the harm caused by this fall, before any reduction for fault. special_damages is proven medical bills and lost wages only; general_damages is pain, suffering and loss of enjoyment. The petition asks for $40,000.`,
      { temperature: 0.9, maxTokens: 500 },
    ))))));
    const speakReasons = async (ballots: JurorBallot[]) => {
      for (let i = 0; i < jurors.length; i++) {
        await this.sayFromModel(jurors[i], ballots[i].reason || 'I have marked my verdict form.');
      }
    };

    let ballots = await vote('');
    await speakReasons(ballots);
    this.verdict = decideVerdict(ballots);
    if (this.verdict.outcome === 'no-verdict') {
      // One round of deliberation: each juror hears the others, then votes again.
      await this.generateAndRecordStatement(judge,
        `The jury has not reached the required concurrence. ${this.verdict.form.join('. ')}. Please continue deliberating.`);
      const room = ballots.map((ballot, i) => `${jurors[i].name}: negligent plaintiff ${ballot.plaintiff_negligent ? `yes, ${ballot.plaintiff_fault_percent} percent` : 'no'}. ${ballot.reason}`).join('\n');
      ballots = await vote(`\n\nJURY ROOM\n${this.verdict.form.join('\n')}\n${room}\nListen to the others and reconsider. Change a vote only if you are actually persuaded.`);
      await speakReasons(ballots);
      this.verdict = decideVerdict(ballots);
    }
    await this.generateAndRecordStatement(judge, `Special verdict. ${this.verdict.form.join('. ')}.`);
    this.transitionToPhase('verdict');
  }

  async handleVerdict(): Promise<void> {
    await this.announcePhase('Louisiana Judgment');
    const judge = this.findParticipantByRole('judge');
    const verdict = this.verdict;
    if (!verdict || verdict.outcome === 'no-verdict') {
      await this.generateAndRecordStatement(judge,
        'The required concurrence was not reached. No verdict or judgment on the merits is entered in this simulation.');
      return;
    }

    const dollars = (value: number) => `$${value.toLocaleString('en-US')}`;
    const judgment = verdict.outcome === 'plaintiff'
      ? `The court enters judgment for the plaintiff under Louisiana Revised Statutes 9:2800.6 and Civil Code Article 2315. Special damages ${dollars(verdict.specialDamages)} and general damages ${dollars(verdict.generalDamages)}, reduced by ${verdict.faultPercent} percent plaintiff fault under Article 2323, for an award of ${dollars(verdict.award)}.`
      : verdict.barredByComparativeFault
        ? 'The court enters judgment for the defendant. The jury found the plaintiff 51 percent or more at fault, so Civil Code Article 2323 bars recovery.'
        : 'The court enters judgment for the defendant. The plaintiff did not meet the burden of proof.';
    this.currentCase.rulings.push({
      id: `louisiana-verdict-${this.transcriptCounter.value++}`,
      timestamp: new Date(), judge: judge?.name ?? 'Jury', type: 'verdict', subject: 'verdict',
      decision: verdict.outcome === 'plaintiff' ? 'granted' : 'denied', reasoning: judgment,
    });
    await this.generateAndRecordStatement(judge, judgment);
  }

  /** Exhibits, testimony and argument so far. */
  private record(): string {
    const exhibits = this.currentCase.evidence.filter(e => e.admissible)
      .map(e => `Exhibit ${e.exhibit}: ${e.description}`);
    const spoken = this.currentCase.transcript.filter(entry => entry.metadata?.source === 'model')
      .map(entry => `${entry.speaker} (${entry.role}): ${entry.content}`);
    return [this.currentCase.summary, ...this.currentCase.facts, ...exhibits, ...spoken].join('\n');
  }

  private async argue(role: 'plaintiff-attorney' | 'defense-attorney', task: string): Promise<void> {
    const counsel = this.findParticipantByRole(role);
    if (!counsel) return;
    await this.sayFromModel(counsel, await this.speak(counsel, task, this.record()));
  }

  private speak(speaker: Participant, task: string, context: string): Promise<string> {
    return this.guard(this.retry(() => askModel(
      `You are ${speaker.name}, ${speaker.role} in a fictional Louisiana civil trial. ${SPEAK}`,
      `${context}\n\n${task}`,
      { temperature: 0.8, maxTokens: 260 },
    )));
  }

  private async examine(
    witnessRole: 'plaintiff' | 'witness' | 'defendant',
    directRole: 'plaintiff-attorney' | 'defense-attorney',
    crossRole: 'plaintiff-attorney' | 'defense-attorney',
  ): Promise<void> {
    const witness = this.findParticipantByRole(witnessRole);
    if (!witness) return;
    for (const [role, kind] of [[directRole, 'direct'], [crossRole, 'cross']] as const) {
      const counsel = this.findParticipantByRole(role);
      if (!counsel) continue;
      const question = await this.speak(counsel, `The witness now on the stand is ${witness.name}, ${WITNESS_TITLES[witnessRole]}. Ask this witness, and nobody else, one ${kind}-examination question. Output only the question.`, this.record());
      await this.sayFromModel(counsel, question);
      const answer = await this.speak(witness,
        `Question from ${counsel.name}: ${question}\nAnswer truthfully from your own knowledge only. If you do not know, say so.`,
        `YOUR KNOWLEDGE\n${LOUISIANA_KNOWLEDGE[witness.id]}`);
      await this.sayFromModel(witness, answer);
    }
  }

  private async sayFromModel(speaker: Participant, content: string): Promise<void> {
    const recorded = this.generateAndRecordStatement(speaker, content);
    const entry = this.currentCase.transcript[this.currentCase.transcript.length - 1];
    entry.metadata = { ...entry.metadata, source: 'model' };
    await recorded;
  }

  private async retry<T>(call: () => Promise<T>): Promise<T> {
    let failure: unknown;
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      try {
        return await call();
      } catch (error) {
        failure = error;
      }
    }
    throw failure;
  }

  /** A trial with no model stops visibly. It never substitutes canned lines or a random vote. */
  private async guard<T>(work: Promise<T>): Promise<T> {
    try {
      return await work;
    } catch (error) {
      await this.generateAndRecordStatement(this.findParticipantByRole('judge'),
        'The language model is unavailable, so this trial is paused. No verdict is entered.');
      throw error;
    }
  }
}
