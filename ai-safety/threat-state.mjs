// Shared projection: edition cards and the interactive panel use one assessment.
// No network, storage, probabilistic scoring or editorial authorship occurs here.
import { assessRegister, validateRegister } from './threat-model.mjs';

// A CDN or partial rollout must not replace a newer cached assessment with an
// older one. A changed snapshot must preserve the visitor's published baseline.
export function selectRegisterUpdate(current, incoming) {
  const reject = error => ({ register: current, accepted: false, error });
  if (validateRegister(incoming).length) return reject('The published update did not pass evidence validation.');
  if (!Array.isArray(incoming.history) || incoming.history.some(entry => !entry || typeof entry !== 'object' || Array.isArray(entry) || typeof entry.id !== 'string' || !entry.id.trim())) {
    return reject('The published update has invalid assessment history; retaining the last verified assessment.');
  }
  if (!incoming.assessmentId || incoming.history?.at(-1)?.id !== incoming.assessmentId) return reject('The published update has no matching assessment history.');
  const nextAssessment = assessRegister(incoming, { now: incoming.assessedAt });
  if (incoming.history.at(-1).tier !== nextAssessment.currentTier) return reject('The published update and assessment history disagree.');
  if (!current) return { register: incoming, accepted: true, error: null };
  if (Date.parse(incoming.assessedAt) < Date.parse(current.assessedAt)) return reject('An older published copy was received; retaining the newer assessment.');
  if (incoming.assessmentId === current.assessmentId) {
    const basis = ({ history, assessmentId, ...value }) => JSON.stringify(value);
    if (basis(incoming) !== basis(current)) return reject('Assessment evidence changed without a new assessment identifier.');
  } else if (!incoming.history.some(entry => entry.id === current.assessmentId)) {
    return reject('The update does not preserve the previous assessment history.');
  }
  const priorAssessment = assessRegister(current, { now: current.assessedAt });
  if (priorAssessment.currentTier > 1 && (nextAssessment.currentTier === null || nextAssessment.currentTier < priorAssessment.currentTier)) {
    const guarded = assessRegister({ ...incoming, previousAssessment: {
      tier: priorAssessment.currentTier, assessedAt: current.assessedAt, driverIds: priorAssessment.driverIds,
    } }, { now: incoming.assessedAt });
    if (guarded.errors.length || guarded.pendingDowngrade || guarded.currentTier !== nextAssessment.currentTier) return reject('A lower published level lacks the required evidence and downgrade review.');
  }
  return { register: incoming, accepted: true, error: null };
}

export function threatPresentation(register, options = {}) {
  const assessment = assessRegister(register, options);
  const tier = assessment.currentTier ?? assessment.tier ?? null;
  const label = assessment.currentLabel ?? assessment.label ?? 'Assessment pending';
  const coverage = typeof assessment.coverage === 'string' ? assessment.coverage : assessment.coverage?.status ?? register.coverage?.status;
  const due = register.reviewDue && Date.parse(register.reviewDue);
  const now = options.now === undefined ? Date.now() : new Date(options.now).getTime();
  const overdue = Number.isFinite(due) && now > due;
  const unavailable = options.feedError || coverage === 'unavailable';
  const scope = typeof register.scope === 'string' ? register.scope : register.scope?.label ?? 'Monitored AI incidents';
  const reviewRequired = Boolean(assessment.pendingDowngrade);
  const state = unavailable ? 'Last verified assessment · update unavailable' : reviewRequired ? 'Last verified assessment · downgrade review required' : overdue ? 'Last verified assessment · review overdue' : tier === null ? 'Assessment pending' : coverage === 'partial' ? 'Limited coverage' : 'Current assessment';
  const confidence = assessment.confidence ?? 'not assessed';
  const note = `${scope}. ${state}. Response priority for reviewed evidence; not a probability of worldwide harm.`;
  return {
    assessment,
    threat: {
      currentTier: tier,
      currentLabel: tier === null ? 'Assessment pending' : label,
      score: tier === null ? 'Pending' : `${tier} / 5`,
      status: unavailable ? 'update-unavailable' : reviewRequired ? 'review-required' : overdue ? 'review-overdue' : tier === null ? 'assessment-pending' : 'reviewed-pilot',
      disclaimer: note,
      assessmentId: register.assessmentId ?? `${register.ruleVersion}:${register.assessedAt}`,
      assessedAt: register.assessedAt,
      reviewDue: register.reviewDue,
      ruleVersion: register.ruleVersion,
      scope,
      confidence,
      coverage,
    },
    metric: {
      label: 'Threat Index',
      value: tier === null ? 'Pending' : `${tier} / 5 · ${label}`,
      trend: unavailable ? 'UPDATE UNAVAILABLE' : reviewRequired ? 'REVIEW REQUIRED' : overdue ? 'REVIEW OVERDUE' : 'SCOPED RESPONSE PRIORITY',
      note,
    },
    confidenceMetric: {
      label: 'Assessment confidence',
      value: String(confidence).replace(/^./, c => c.toUpperCase()),
      trend: 'EVIDENCE QUALITY',
      note: 'Confidence describes the supporting evidence. Coverage and response priority are shown separately.',
    },
  };
}

export function applyThreatAssessment(edition, register, options = {}) {
  const result = threatPresentation(register, options);
  const metrics = [...edition.metrics];
  metrics[0] = result.metric;
  metrics[4] = result.confidenceMetric;
  return { ...edition, threat: result.threat, metrics };
}
