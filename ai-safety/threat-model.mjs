/**
 * De-Omega-Point's transparent, qualitative incident assessment rules.
 *
 * This is a response-priority model for a declared monitoring scope, not a
 * probability of harm or an official warning system. No network, DOM, storage,
 * edition date, article count or language-model output is consulted here.
 * Text remains untrusted data: callers must escape it when rendering HTML.
 */
export const RULE_VERSION = 'dop-threat-v1';

export const LEVELS = Object.freeze([
  { tier: 1, label: 'Minimal', description: 'No immediate risk identified in monitored scope', action: 'Continue routine monitoring.' },
  { tier: 2, label: 'Low', description: 'Limited verified risk', action: 'Track exposure and apply routine controls.' },
  { tier: 3, label: 'Moderate', description: 'Emerging, verified pressure', action: 'Check exposure and assign preventive actions.' },
  { tier: 4, label: 'High', description: 'Significant operational risk', action: 'Prioritise the affected systems and verify mitigation.' },
  { tier: 5, label: 'Critical', description: 'Widespread, severe risk', action: 'Activate the relevant incident and continuity procedures.' },
].map((level) => Object.freeze({ ...level, level: level.tier })));

const CONFIDENCE = ['low', 'moderate', 'high'];
const STATUSES = ['active', 'monitoring', 'resolved', 'retracted'];
const SEVERITIES = ['limited', 'material', 'severe', 'critical'];
const BREADTHS = ['isolated', 'multiple-organisations', 'cross-sector', 'widespread'];
const COVERAGE_LABELS = {
  healthy: 'Monitored sources checked',
  partial: 'Limited coverage',
  unavailable: 'Coverage unavailable',
};
const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isTier = (value) => Number.isInteger(value) && value >= 1 && value <= 5;
const strings = (value) => Array.isArray(value) && value.every(isText);
const clone = (value) => value === undefined ? undefined : JSON.parse(JSON.stringify(value));

function timestamp(value, allowDateOnly = false) {
  if (typeof value !== 'string') return false;
  if (allowDateOnly && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
  }
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return false;
  if (!Number.isFinite(Date.parse(value))) return false;
  // Date.parse normalises impossible dates such as 30 February.
  return timestamp(value.slice(0, 10), true);
}

function secureUrl(value) {
  if (!isText(value) || /[\u0000-\u0020]/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function reviewValid(review) {
  return isObject(review) && timestamp(review.reviewedAt) && isText(review.reviewedBy) && isText(review.rationale);
}

function resolutionSupported(incident) {
  const resolution = incident.resolution;
  const sourceIds = new Set(incident.sources.map((source) => source.id));
  return !incident.mergeConflict && reviewValid(resolution)
    && strings(resolution.sourceIds)
    && resolution.sourceIds.length > 0
    && resolution.sourceIds.every((id) => sourceIds.has(id))
    && Date.parse(resolution.reviewedAt) >= Date.parse(incident.lastVerifiedAt);
}

/** Validate structure and evidence links without silently repairing records. */
export function validateRegister(register) {
  const errors = [];
  const requireText = (value, path) => { if (!isText(value)) errors.push(`${path} must be non-empty text.`); };
  const requireTime = (value, path, dateOnly = false) => { if (!timestamp(value, dateOnly)) errors.push(`${path} must be an ISO ${dateOnly ? 'date or timestamp' : 'timestamp with timezone'}.`); };
  const requireEnum = (value, values, path) => { if (!values.includes(value)) errors.push(`${path} must be one of: ${values.join(', ')}.`); };
  const checkReview = (review, path) => {
    if (!isObject(review)) { errors.push(`${path} must be an object.`); return; }
    requireTime(review.reviewedAt, `${path}.reviewedAt`);
    requireText(review.reviewedBy, `${path}.reviewedBy`);
    requireText(review.rationale, `${path}.rationale`);
  };
  if (!isObject(register)) return ['Register must be an object.'];
  if (register.schemaVersion !== 1) errors.push('schemaVersion must be 1.');
  if (register.ruleVersion !== RULE_VERSION) errors.push(`ruleVersion must be ${RULE_VERSION}.`);
  if (!isObject(register.scope)) errors.push('scope must be an object with id and label.');
  else {
    requireText(register.scope.id, 'scope.id');
    requireText(register.scope.label, 'scope.label');
  }
  requireTime(register.assessedAt, 'assessedAt');
  requireTime(register.reviewDue, 'reviewDue');
  if (timestamp(register.assessedAt) && timestamp(register.reviewDue) && Date.parse(register.reviewDue) <= Date.parse(register.assessedAt)) {
    errors.push('reviewDue must be later than assessedAt.');
  }
  if (!isObject(register.coverage)) errors.push('coverage must be an object.');
  else {
    const coverage = register.coverage;
    requireEnum(coverage.status, Object.keys(COVERAGE_LABELS), 'coverage.status');
    requireTime(coverage.lastCheckedAt, 'coverage.lastCheckedAt');
    for (const field of ['expectedSources', 'checkedSources']) {
      if (!Number.isInteger(coverage[field]) || coverage[field] < 0) errors.push(`coverage.${field} must be a non-negative integer.`);
    }
    if (coverage.checkedSources > coverage.expectedSources) errors.push('coverage.checkedSources cannot exceed expectedSources.');
    if (coverage.status === 'healthy' && (coverage.expectedSources < 1 || coverage.checkedSources !== coverage.expectedSources)) {
      errors.push('Healthy coverage requires at least one expected source and all expected sources checked.');
    }
  }
  if (!Array.isArray(register.incidents)) errors.push('incidents must be an array.');
  const incidentIds = new Set();
  const allSourceIds = new Set();
  const sourceDefinitions = new Map();
  for (const [index, incident] of (Array.isArray(register.incidents) ? register.incidents : []).entries()) {
    const path = `incidents[${index}]`;
    if (!isObject(incident)) { errors.push(`${path} must be an object.`); continue; }
    for (const field of ['id', 'title', 'summary', 'domain', 'action']) requireText(incident[field], `${path}.${field}`);
    if (incidentIds.has(incident.id)) errors.push(`${path}.id duplicates ${incident.id}; merge reports before assessing.`);
    incidentIds.add(incident.id);
    requireTime(incident.firstSeenAt, `${path}.firstSeenAt`);
    requireTime(incident.lastVerifiedAt, `${path}.lastVerifiedAt`);
    if (incident.occurredAt !== undefined) requireTime(incident.occurredAt, `${path}.occurredAt`, true);
    if (timestamp(incident.firstSeenAt) && timestamp(incident.lastVerifiedAt) && Date.parse(incident.lastVerifiedAt) < Date.parse(incident.firstSeenAt)) {
      errors.push(`${path}.lastVerifiedAt cannot precede firstSeenAt.`);
    }
    requireEnum(incident.status, STATUSES, `${path}.status`);
    requireEnum(incident.evidenceStatus, ['verified', 'uncertain'], `${path}.evidenceStatus`);
    requireEnum(incident.confidence, CONFIDENCE, `${path}.confidence`);
    requireEnum(incident.severity, SEVERITIES, `${path}.severity`);
    requireEnum(incident.breadth, BREADTHS, `${path}.breadth`);
    requireEnum(incident.operationalRelevance, ['confirmed', 'potential', 'unknown'], `${path}.operationalRelevance`);
    if (incident.recordType !== undefined) requireEnum(incident.recordType, ['incident', 'advisory', 'hazard'], `${path}.recordType`);
    if (!strings(incident.tags)) errors.push(`${path}.tags must be an array of non-empty strings.`);
    for (const field of ['tools', 'useCaseTags', 'known', 'unknown']) {
      if (incident[field] !== undefined && !strings(incident[field])) errors.push(`${path}.${field} must be an array of non-empty strings.`);
    }
    if (incident.urgent !== undefined && typeof incident.urgent !== 'boolean') errors.push(`${path}.urgent must be boolean.`);
    if (!Array.isArray(incident.sources) || incident.sources.length === 0) errors.push(`${path}.sources must contain at least one source.`);
    const localIds = new Set();
    for (const [sourceIndex, source] of (Array.isArray(incident.sources) ? incident.sources : []).entries()) {
      const sourcePath = `${path}.sources[${sourceIndex}]`;
      if (!isObject(source)) { errors.push(`${sourcePath} must be an object.`); continue; }
      for (const field of ['id', 'title', 'publisher', 'lineageId']) requireText(source[field], `${sourcePath}.${field}`);
      requireTime(source.publishedAt, `${sourcePath}.publishedAt`, true);
      if (!secureUrl(source.url)) errors.push(`${sourcePath}.url must be an HTTPS URL without embedded credentials.`);
      if (localIds.has(source.id)) errors.push(`${sourcePath}.id duplicates another source in this incident.`);
      localIds.add(source.id);
      allSourceIds.add(source.id);
      const definition = `${source.url}\n${source.lineageId}`;
      if (sourceDefinitions.has(source.id) && sourceDefinitions.get(source.id) !== definition) errors.push(`${sourcePath}.id has conflicting URL or lineage definitions.`);
      sourceDefinitions.set(source.id, definition);
    }
    if (incident.review !== undefined) {
      checkReview(incident.review, `${path}.review`);
      if (isObject(incident.review) && incident.review.approvedTier !== undefined && ![4, 5].includes(incident.review.approvedTier)) {
        errors.push(`${path}.review.approvedTier must be 4 or 5 when provided.`);
      }
    }
    if (incident.resolution !== undefined) {
      checkReview(incident.resolution, `${path}.resolution`);
      if (!strings(incident.resolution?.sourceIds) || incident.resolution.sourceIds.length === 0) errors.push(`${path}.resolution.sourceIds must link supporting sources.`);
      else if (!incident.resolution.sourceIds.every((id) => localIds.has(id))) errors.push(`${path}.resolution.sourceIds must refer to this incident's sources.`);
    }
    if (incident.actions !== undefined) {
      if (!Array.isArray(incident.actions)) errors.push(`${path}.actions must be an array.`);
      else for (const [actionIndex, action] of incident.actions.entries()) {
        if (!isObject(action)) { errors.push(`${path}.actions[${actionIndex}] must be an object.`); continue; }
        for (const field of ['id', 'title', 'ownerRole', 'verification']) requireText(action[field], `${path}.actions[${actionIndex}].${field}`);
      }
    }
  }
  if (register.previousAssessment !== undefined) {
    if (!isObject(register.previousAssessment)) errors.push('previousAssessment must be an object.');
    else {
      if (!isTier(register.previousAssessment.tier)) errors.push('previousAssessment.tier must be an integer from 1 to 5.');
      requireTime(register.previousAssessment.assessedAt, 'previousAssessment.assessedAt');
      if (!strings(register.previousAssessment.driverIds)) errors.push('previousAssessment.driverIds must be an array of incident IDs.');
      else if (!register.previousAssessment.driverIds.every((id) => incidentIds.has(id))) errors.push('Previous driving incidents must remain in the persistent register, including resolved records.');
      else if (register.previousAssessment.tier > 1 && register.previousAssessment.driverIds.length === 0) errors.push('A previous Level 2–5 assessment must name its driving incidents.');
      if (timestamp(register.previousAssessment.assessedAt) && timestamp(register.assessedAt) && Date.parse(register.previousAssessment.assessedAt) > Date.parse(register.assessedAt)) errors.push('previousAssessment cannot be newer than assessedAt.');
    }
  }
  if (register.downgradeReview !== undefined) {
    checkReview(register.downgradeReview, 'downgradeReview');
    if (isObject(register.downgradeReview)) {
      const review = register.downgradeReview;
      if (!isTier(review.fromTier) || !isTier(review.toTier) || review.fromTier <= review.toTier) errors.push('downgradeReview must specify decreasing fromTier and toTier values.');
      if (!strings(review.sourceIds) || review.sourceIds.length === 0 || !review.sourceIds.every((id) => allSourceIds.has(id))) errors.push('downgradeReview.sourceIds must link supporting sources in the register.');
    }
  }
  return errors;
}

function classifyIncident(incident) {
  const record = clone(incident);
  record.sources.sort((a, b) => a.id.localeCompare(b.id));
  record.sourceCount = record.sources.length;
  record.independentSourceCount = new Set(record.sources.map((source) => source.lineageId)).size;
  const closed = ['resolved', 'retracted'].includes(incident.status);
  const supportedClosure = closed && resolutionSupported(incident);
  const urgent = Boolean(incident.urgent || ['severe', 'critical'].includes(incident.severity));
  if (supportedClosure) return { ...record, tier: null, eligible: false, needsReview: false, reason: 'Closure is supported by linked evidence and recorded review.' };
  if (incident.evidenceStatus !== 'verified' || incident.mergeConflict) return {
    ...record, tier: null, eligible: false, needsReview: urgent || Boolean(incident.mergeConflict),
    reason: 'Reported concern requires verification; it does not set the verified headline level.',
  };
  let tier = incident.severity === 'limited' ? 2 : 3;
  let reason = tier === 2 ? 'Verified limited harm or exposure.' : 'Verified material pressure within the monitored scope.';
  const broad = incident.breadth !== 'isolated';
  const serious = ['severe', 'critical'].includes(incident.severity);
  const highCandidate = serious && broad && incident.operationalRelevance === 'confirmed';
  const criticalCandidate = highCandidate && incident.severity === 'critical' && incident.breadth === 'widespread';
  const reviewedTier = reviewValid(incident.review) && Date.parse(incident.review.reviewedAt) >= Date.parse(incident.lastVerifiedAt)
    ? incident.review.approvedTier : null;
  if (highCandidate && reviewedTier >= 4) {
    tier = 4;
    reason = 'Verified serious impact, confirmed relevance, multi-organisation breadth and explicit Level 4+ review.';
  }
  if (criticalCandidate && reviewedTier === 5) {
    tier = 5;
    reason = 'Verified critical impact, widespread breadth, confirmed relevance and explicit Level 5 review.';
  }
  const needsReview = (highCandidate && tier < (criticalCandidate ? 5 : 4)) || (closed && !supportedClosure);
  if (needsReview && !closed) reason += ' A higher level awaits explicit review.';
  if (closed) reason += ' Closure lacks evidence or review, so the incident remains active in the assessment.';
  return { ...record, tier, eligible: true, needsReview, reason };
}

function coveredDowngrade(register, candidate, incidents) {
  const previous = register.previousAssessment;
  const review = register.downgradeReview;
  if (!previous || candidate === null || !reviewValid(review)) return false;
  if (review.fromTier !== previous.tier || review.toTier !== candidate || Date.parse(review.reviewedAt) < Date.parse(previous.assessedAt)) return false;
  // A narrative review alone cannot erase unresolved drivers. Each driver that
  // could keep the previous tier needs a supported closure or an updated,
  // explicitly reviewed assessment carrying new evidence.
  return previous.driverIds.every((id) => {
    const incident = incidents.find((record) => record.id === id);
    if (!incident) return false;
    if (['resolved', 'retracted'].includes(incident.status) && resolutionSupported(incident)) return true;
    const reassessed = reviewValid(incident.review)
      && Date.parse(incident.review.reviewedAt) > Date.parse(previous.assessedAt)
      && Date.parse(incident.lastVerifiedAt) > Date.parse(previous.assessedAt)
      && incident.sources.some((source) => review.sourceIds.includes(source.id));
    return reassessed && incident.tier !== null && incident.tier <= candidate;
  });
}

/**
 * Assess the register reproducibly. `now` only affects freshness, never the
 * evidence-derived tier. Passing an ISO timestamp makes replay deterministic.
 */
export function assessRegister(register, { now = new Date() } = {}) {
  const errors = validateRegister(register);
  const nowValue = now instanceof Date ? now.valueOf() : typeof now === 'number' ? now : Date.parse(now);
  if (!Number.isFinite(nowValue)) errors.push('now must identify a valid time.');
  const coverageInput = isObject(register?.coverage) ? clone(register.coverage) : {};
  const coverage = { ...coverageInput, status: coverageInput.status || 'unavailable', statusLabel: COVERAGE_LABELS[coverageInput.status] || COVERAGE_LABELS.unavailable };
  const common = {
    assessmentId: register?.assessmentId || `${register?.assessedAt || 'pending'}/${register?.ruleVersion || RULE_VERSION}`,
    ruleVersion: RULE_VERSION,
    scope: clone(register?.scope) || { id: 'unknown', label: 'Scope not supplied' },
    assessedAt: register?.assessedAt || null,
    reviewDue: register?.reviewDue || null,
    coverage,
  };
  if (errors.length) return {
    ...common, tier: null, currentTier: null, level: null, label: 'Assessment unavailable', currentLabel: 'Assessment unavailable',
    confidence: 'unassessed', state: 'invalid', freshness: { status: 'invalid', label: 'Register requires review', overdue: false },
    drivers: [], driverIds: [], incidents: [], urgentReview: [], nextAction: 'Review the incident register and restore valid assessment evidence.',
    rationale: 'The register did not pass validation; no reassuring level is inferred.', errors, warnings: [], pendingDowngrade: false,
  };

  const incidents = register.incidents.map(classifyIncident).sort((a, b) => a.id.localeCompare(b.id));
  const eligible = incidents.filter((incident) => incident.eligible);
  const concerns = incidents.filter((incident) => !['resolved', 'retracted'].includes(incident.status) || !resolutionSupported(incident));
  let tier = eligible.length ? Math.max(...eligible.map((incident) => incident.tier)) : null;
  if (tier === null && register.coverage.status === 'healthy' && concerns.length === 0) tier = 1;
  const recommendedTier = tier;
  const warnings = incidents.filter((incident) => incident.needsReview).map((incident) => `${incident.id}: ${incident.reason}`);
  let pendingDowngrade = false;
  const previous = register.previousAssessment;
  if (previous && previous.tier > 1 && (tier === null || tier < previous.tier)) {
    if (tier === null || !coveredDowngrade(register, tier, incidents)) {
      tier = previous.tier;
      pendingDowngrade = true;
      warnings.push('The last recorded level is retained pending supported downgrade evidence and review.');
    }
  }
  const drivingIds = pendingDowngrade ? previous.driverIds : eligible.filter((incident) => incident.tier === tier).map((incident) => incident.id);
  const drivers = incidents.filter((incident) => drivingIds.includes(incident.id));
  const confidenceRecords = drivers.filter((incident) => incident.evidenceStatus === 'verified');
  const confidence = tier === null ? 'unassessed'
    : confidenceRecords.length ? CONFIDENCE[Math.min(...confidenceRecords.map((incident) => CONFIDENCE.indexOf(incident.confidence)))]
      : tier === 1 ? 'moderate' : 'low';
  const overdue = nowValue > Date.parse(register.reviewDue);
  const unassessed = tier === null;
  const state = unassessed || pendingDowngrade ? 'pending' : overdue ? 'stale' : 'current';
  const label = LEVELS.find((level) => level.tier === tier)?.label || 'Assessment pending';
  const urgentReview = incidents.filter((incident) => incident.needsReview).map((incident) => incident.id);
  let rationale = tier === 1
    ? 'No qualifying immediate concern was identified in the declared scope; monitored-source coverage is healthy.'
    : tier === null ? 'Coverage or unresolved uncertainty is insufficient to establish a defensible level.'
      : `Level ${tier} is supported by the highest qualifying response priority in the declared scope; article volume is not a scoring input.`;
  if (pendingDowngrade) rationale = 'The last recorded level is retained. A lower assessment needs linked resolution or reassessment evidence and a documented downgrade review.';
  let nextAction = drivers.find((incident) => incident.tier === tier)?.action || LEVELS.find((level) => level.tier === tier)?.action || 'Complete the pending evidence and coverage review.';
  if (pendingDowngrade) nextAction = 'Review the previous driving incidents and record evidence before lowering the assessment.';
  else if (urgentReview.length && tier === null) nextAction = 'Verify the urgent reported concerns and check exposure before assigning a headline level.';
  return {
    ...common, tier, currentTier: tier, level: tier, label, currentLabel: label, confidence, state,
    freshness: {
      status: unassessed ? 'assessment-pending' : pendingDowngrade ? 'review-required' : overdue ? 'review-overdue' : 'current',
      label: unassessed ? 'Assessment pending' : pendingDowngrade ? 'Last recorded level — downgrade review required' : overdue ? 'Review overdue — last assessed level' : 'Within review window', overdue,
    },
    drivers, driverIds: drivingIds, incidents, urgentReview, nextAction, rationale, recommendedTier, pendingDowngrade,
    lastKnownTier: previous?.tier ?? tier, errors: [], warnings,
  };
}

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (isObject(value)) return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

function canonicalUrl(value) {
  try {
    const url = new URL(value);
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
    url.searchParams.sort();
    return url.href;
  } catch { return value; }
}

function mergeSources(left = [], right = []) {
  const sources = new Map();
  for (const source of [...left, ...right].map(clone).sort((a, b) => stableStringify(a).localeCompare(stableStringify(b)))) {
    const key = source.id || canonicalUrl(source.url);
    if (!sources.has(key)) sources.set(key, source);
    else if (sources.get(key).url !== source.url || sources.get(key).lineageId !== source.lineageId) {
      // Keep contradictory source definitions visible to validation rather than
      // picking a favourable source or silently changing its evidence lineage.
      sources.set(`${key}:conflict:${sources.size}`, source);
    }
  }
  return [...sources.values()].sort((a, b) => String(a.id).localeCompare(String(b.id)) || String(a.url).localeCompare(String(b.url)));
}

/**
 * Merge updates by explicit incident ID only. The same CVE, organisation, domain
 * or article headline can describe different real incidents and is not an ID.
 * Sources retain lineage IDs so repetitions never become independent evidence.
 */
export function mergeIncidents(existing = [], incoming = []) {
  if (!Array.isArray(existing) || !Array.isArray(incoming)) throw new TypeError('Incident collections must be arrays.');
  const merged = new Map();
  for (const item of [...existing, ...incoming]) {
    if (!isObject(item) || !isText(item.id)) throw new TypeError('Every incident update requires an explicit id.');
    const incident = clone(item);
    const prior = merged.get(incident.id);
    if (!prior) {
      incident.sources = mergeSources([], incident.sources || []);
      merged.set(incident.id, incident);
      continue;
    }
    const priorTime = Date.parse(prior.lastVerifiedAt) || 0;
    const incomingTime = Date.parse(incident.lastVerifiedAt) || 0;
    const newer = incomingTime > priorTime ? incident : incomingTime < priorTime ? prior
      : stableStringify(incident) > stableStringify(prior) ? incident : prior;
    const older = newer === incident ? prior : incident;
    const combined = { ...older, ...newer, sources: mergeSources(prior.sources, incident.sources) };
    const firstSeen = [prior.firstSeenAt, incident.firstSeenAt].filter((value) => timestamp(value)).sort((a, b) => Date.parse(a) - Date.parse(b));
    if (firstSeen.length) combined.firstSeenAt = firstSeen[0];
    if (priorTime === incomingTime) {
      const decisionFields = ['status', 'evidenceStatus', 'severity', 'breadth', 'operationalRelevance'];
      if (decisionFields.some((field) => prior[field] !== undefined && incident[field] !== undefined && prior[field] !== incident[field])) {
        combined.mergeConflict = true;
        combined.evidenceStatus = 'uncertain';
        combined.confidence = 'low';
        combined.urgent = true;
        delete combined.review;
      }
    }
    merged.set(incident.id, combined);
  }
  return [...merged.values()].sort((a, b) => a.id.localeCompare(b.id));
}

/** Explicit selected tags/tools only: a missing profile can never mean no risk. */
export function matchExposure(incident, profile) {
  const normalise = (values) => Array.isArray(values) ? [...new Set(values.filter(isText).map((value) => value.trim().toLowerCase()))].sort() : [];
  const profileTags = normalise(profile?.tags);
  const profileTools = normalise(profile?.tools);
  if (!profileTags.length && !profileTools.length) return {
    status: 'insufficient-info', matches: [], reason: 'Select relevant use cases or tools to check possible exposure.',
  };
  const incidentTags = normalise([
    ...(Array.isArray(incident?.tags) ? incident.tags : []),
    ...(Array.isArray(incident?.useCaseTags) ? incident.useCaseTags : []),
  ]);
  const incidentTools = normalise(incident?.tools);
  if (!incidentTags.length && !incidentTools.length) return {
    status: 'insufficient-info', matches: [], reason: 'This record does not specify enough use-case or tool information to match exposure.',
  };
  const matches = [...profileTags.filter((tag) => incidentTags.includes(tag)), ...profileTools.filter((tool) => incidentTools.includes(tool))];
  if (matches.length) return {
    status: 'matched', matches: [...new Set(matches)].sort(), reason: 'Selected use cases or tools match this record. Check actual use, versions and controls before confirming exposure.',
  };
  return {
    status: 'no-match', matches: [], reason: 'No explicit match was found in the selected tags and tools. This does not establish absence of exposure or risk.',
  };
}
