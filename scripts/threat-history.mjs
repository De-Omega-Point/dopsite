import { createHash } from 'node:crypto';
import { threatPresentation } from '../ai-safety/threat-state.mjs';

export function assessmentIdentity({ history, assessmentId, ...basis }) {
  return createHash('sha256').update(JSON.stringify(basis)).digest('hex').slice(0, 16);
}

export function createAssessmentSnapshot(register, previousTier = null) {
  const { assessment, threat } = threatPresentation(register, { now: register.assessedAt });
  return {
    id: assessmentIdentity(register),
    assessedAt: register.assessedAt,
    previousTier,
    tier: threat.currentTier,
    label: threat.currentLabel,
    confidence: threat.confidence,
    coverage: register.coverage.status,
    ruleVersion: register.ruleVersion,
    reason: [...new Set(assessment.drivers?.map(driver => driver.reason ?? driver.rationale ?? driver.title ?? driver.id).filter(Boolean))].join(' ') || 'Reviewed register assessment; see the evidence and published rules.',
    driverIds: assessment.driverIds ?? [],
  };
}
