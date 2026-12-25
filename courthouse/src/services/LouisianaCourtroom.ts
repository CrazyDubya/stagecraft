import { ProceedingsBase } from './proceedings/ProceedingsBase';
import type { TrialExecutor } from './proceedings/TrialExecutor';
import { LOUISIANA_JURY_SIZE } from './factories/LouisianaScenarioFactory';

const REQUIRED_VOTES = 5;
const JUROR_THRESHOLDS = [0.50, 0.51, 0.53, 0.55, 0.57, 0.60];

type JuryResult = 'plaintiff' | 'defendant' | 'no-verdict';

/** Phase rules for the fictional Orleans Parish case with a stipulated six-person jury. */
export class LouisianaCourtroom extends ProceedingsBase {
  private result: JuryResult = 'no-verdict';
  private voteSummary = 'No jury verdict was returned.';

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
      'The plaintiff must prove liability by a preponderance of the evidence. Under Louisiana Revised Statutes 9:2800.6, the plaintiff must show an unreasonable and foreseeable risk, that the market created the hazard or had actual or constructive notice before the fall, and that the market failed to use reasonable care.');
    await this.generateAndRecordStatement(this.findParticipantByRole('plaintiff-attorney'),
      'The maintenance report will show the market knew about the leak before the fall. We will connect the fall to the injuries shown in the treatment record.');
    await this.generateAndRecordStatement(this.findParticipantByRole('defense-attorney'),
      'The evidence will leave doubt about when the sign was placed and which symptoms were caused by this incident.');
    this.transitionToPhase('plaintiff-case');
  }

  async handlePlaintiffCase(): Promise<void> {
    await this.presentPartyEvidence('Plaintiff Case-in-Chief', 'plaintiff-attorney');
    await this.generateAndRecordStatement(this.findParticipantByRole('witness'),
      'I reported water near the cooler before the fall. I cannot say exactly when the sign was brought out.');
    this.transitionToPhase('defense-case');
  }

  async handleDefenseCase(): Promise<void> {
    await this.presentPartyEvidence('Defense Case', 'defense-attorney');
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
    await this.generateAndRecordStatement(this.findParticipantByRole('plaintiff-attorney'),
      'The market had notice of the leak, and the treatment record supports the claim for compensatory damages under Article 2315.');
    await this.generateAndRecordStatement(this.findParticipantByRole('defense-attorney'),
      'The plaintiff still has the burden to prove causation and injury. Do not award damages for symptoms the evidence does not connect to the fall.');
    this.transitionToPhase('jury-deliberation');
  }

  async handleJuryDeliberation(): Promise<void> {
    await this.announcePhase('Jury Deliberation');
    const judge = this.findParticipantByRole('judge');
    await this.generateAndRecordStatement(judge,
      'In this stipulated six-juror trial, five jurors must agree to return a verdict under Louisiana Code of Civil Procedure Article 1797.');

    const jurors = this.currentCase.participants.filter(p => p.role === 'jury-member').slice(0, LOUISIANA_JURY_SIZE);
    if (jurors.length !== LOUISIANA_JURY_SIZE) {
      this.voteSummary = 'The stipulated panel could not be seated. No verdict was returned.';
      this.transitionToPhase('verdict');
      return;
    }

    // Fictional vote model only. This is not a legal rule or a prediction of real juries.
    const plaintiff = this.findParticipantByRole('plaintiff-attorney');
    const defense = this.findParticipantByRole('defense-attorney');
    const admissible = this.currentCase.evidence.filter(e => e.admissible);
    const support = admissible.filter(e => e.submittedBy === plaintiff?.id).length;
    const opposition = admissible.filter(e => e.submittedBy === defense?.id).length;
    const score = support / Math.max(1, support + opposition);
    const plaintiffVotes = JUROR_THRESHOLDS.filter(threshold => score > threshold).length;
    const defenseVotes = LOUISIANA_JURY_SIZE - plaintiffVotes;
    this.result = plaintiffVotes >= REQUIRED_VOTES ? 'plaintiff' : defenseVotes >= REQUIRED_VOTES ? 'defendant' : 'no-verdict';
    this.voteSummary = `Louisiana jury: ${plaintiffVotes} for plaintiff, ${defenseVotes} for defendant. Five votes are required.`;
    await this.generateAndRecordStatement(jurors[0], this.voteSummary);
    this.transitionToPhase('verdict');
  }

  async handleVerdict(): Promise<void> {
    await this.announcePhase('Louisiana Judgment');
    const judge = this.findParticipantByRole('judge');
    if (this.result === 'no-verdict') {
      await this.generateAndRecordStatement(judge,
        'The required concurrence was not reached. No verdict or judgment on the merits is entered in this simulation.');
      return;
    }

    const plaintiffWins = this.result === 'plaintiff';
    this.currentCase.rulings.push({
      id: `louisiana-verdict-${this.transcriptCounter.value++}`,
      timestamp: new Date(), judge: judge?.name ?? 'Jury', type: 'verdict', subject: 'verdict',
      decision: plaintiffWins ? 'granted' : 'denied', reasoning: this.voteSummary,
    });
    await this.generateAndRecordStatement(judge, plaintiffWins
      ? 'The court enters judgment for the plaintiff on the jury finding of liability under Louisiana Revised Statutes 9:2800.6 and Civil Code Article 2315. The amount of damages is outside this simulation.'
      : 'The court enters judgment for the defendant. The plaintiff did not meet the burden of proof.');
  }
}
