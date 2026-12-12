import { LEVELS, assessRegister, matchExposure } from './threat-model.mjs';

const e = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const list = value => Array.isArray(value) ? value : value ? [value] : [];
const humanise = value => String(value ?? '').replace(/[-_]/g, ' ').replace(/^./, character => character.toUpperCase());

function safeURL(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

export function formatThreatTime(value) {
  if (!value || !Number.isFinite(new Date(value).getTime())) return 'Not recorded';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Intl.DateTimeFormat('en-AU', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
  }
  return new Intl.DateTimeFormat('en-AU', {
    timeZone: 'Australia/Adelaide', day: 'numeric', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
  }).format(new Date(value));
}

function hash(value) {
  let result = 2166136261;
  for (const character of String(value)) result = Math.imul(result ^ character.charCodeAt(0), 16777619) >>> 0;
  return result.toString(36);
}

export function incidentElementId(incident) {
  return `tp-incident-${hash(incident.id)}`;
}

/** Action content participates in the key so a changed instruction is never marked complete by an old record. */
export function actionKey(incident, action) {
  return `${incident.id}::${action.id}::${hash(`${action.title}|${action.verification || ''}`)}`;
}

export function incidentActions(incident) {
  const actions = list(incident.actions).filter(action => action && action.id && action.title);
  if (actions.length) return actions;
  return incident.action ? [{ id: 'primary', title: incident.action, ownerRole: 'Person responsible for the affected workflow', verification: '' }] : [];
}

export function getProfileChoices(register) {
  return [...new Set(list(register?.incidents).flatMap(incident => list(incident?.useCaseTags).length ? incident.useCaseTags : list(incident?.tags)).filter(tag => typeof tag === 'string' && tag.trim()))].sort();
}

function sourceHTML(source) {
  const href = safeURL(source?.url);
  if (!href) return '<li class="tp-source-unavailable">Evidence link unavailable — review needed.</li>';
  const publisher = source.publisher ? `<span>${e(source.publisher)}</span>` : '';
  const date = source.publishedAt ? `<time datetime="${e(source.publishedAt)}">${e(formatThreatTime(source.publishedAt))}</time>` : '';
  return `<li><a href="${e(href)}" target="_blank" rel="noopener noreferrer">${e(source.title || source.publisher || 'Original evidence')}<span class="tp-sr-only"> (opens a new tab)</span></a><small>${publisher}${date}</small></li>`;
}

function pointList(points) {
  return `<ul>${list(points).map(point => `<li>${e(point)}</li>`).join('')}</ul>`;
}

function relevance(incident, profile) {
  const result = matchExposure(incident, { tags: list(profile?.tags), tools: list(profile?.tools) });
  const labels = { matched: 'Matches your profile', 'no-match': 'No recorded match', 'insufficient-info': 'Exposure not established' };
  return { ...result, label: labels[result.status] || 'Exposure not established' };
}

function incidentHTML(incident, assessment, profile) {
  const driver = assessment.drivers.find(item => item.id === incident.id);
  const exposure = relevance(incident, profile);
  const uncertain = incident.evidenceStatus !== 'verified';
  const verifiedFacts = list(incident.known).length ? pointList(incident.known) : `<p>${e(incident.summary || 'Review the original evidence to establish the facts.')}</p>`;
  const unknown = list(incident.unknown).length ? `<div class="tp-facts"><h5>Still uncertain</h5>${pointList(incident.unknown)}</div>` : '';
  const matched = driver?.tier ? `<span class="tp-tag">Response level ${e(driver.tier)}</span>` : '';
  const agency = [['intervention', 'Who can intervene?'], ['fallback', 'What is the fallback?'], ['correction', 'How can errors be corrected?']].filter(([key]) => incident[key]);
  return `<article class="tp-incident" id="${incidentElementId(incident)}" data-tp-incident="${e(incident.id)}" data-tp-relevance="${e(exposure.status)}">
    <div class="tp-card-top"><span class="tp-tag">${e(humanise(incident.domain || incident.recordType || 'Incident'))}</span><span class="tp-tag">${e(humanise(incident.status))}</span>${matched}</div>
    <h4>${e(incident.title)}</h4>
    <p class="tp-evidence-status">${uncertain ? 'Evidence incomplete' : 'Stated claim verified'} · ${e(humanise(incident.confidence || 'unassessed'))} confidence</p>
    ${driver?.reason ? `<p class="tp-rule-reason"><strong>Why it matters:</strong> ${e(driver.reason)}</p>` : ''}
    <div class="tp-facts"><h5>What the evidence supports</h5>${verifiedFacts}</div>${unknown}
    <p class="tp-relevance" data-tp-relevance-label="${e(incident.id)}"><strong>${e(exposure.label)}.</strong> ${e(exposure.reason || '')}</p>
    <p class="tp-case-dates">Last verified: ${e(formatThreatTime(incident.lastVerifiedAt))}${incident.occurredAt ? ` · Event date: ${e(incident.occurredAt)}` : ''}</p>
    ${agency.length ? `<details class="tp-agency" id="${incidentElementId(incident)}-agency"><summary>Human control and recovery</summary><dl>${agency.map(([key, label]) => `<div><dt>${label}</dt><dd>${e(incident[key])}</dd></div>`).join('')}</dl></details>` : ''}
    <ul class="tp-sources" aria-label="Evidence for ${e(incident.title)}">${list(incident.sources).map(sourceHTML).join('') || '<li>No source links recorded.</li>'}</ul>
  </article>`;
}

function coverageHTML(register, assessment) {
  const feeds = list(register?.feeds);
  const history = list(register?.history);
  const incidentsById = new Map(list(register?.incidents).filter(Boolean).map(incident => [incident.id, incident.title]));
  const feedRows = feeds.map(feed => {
    const url = safeURL(feed?.url);
    const name = e(feed?.name || feed?.id || 'Source');
    return `<li><div><strong>${url ? `<a href="${e(url)}" target="_blank" rel="noopener noreferrer">${name}</a>` : name}</strong><span>${e(humanise(feed?.status || 'not-connected'))}</span></div><p>Last checked: ${e(formatThreatTime(feed?.lastCheckedAt))}${feed?.mode ? ` · ${e(humanise(feed.mode))}` : ''}</p>${feed?.note ? `<p>${e(feed.note)}</p>` : ''}</li>`;
  }).join('');
  const historyRows = [...history].reverse().map(entry => {
    const level = Number.isInteger(entry?.tier) && entry.tier >= 1 && entry.tier <= 5 ? `Level ${entry.tier} · ${entry.label || ''}` : 'Assessment pending';
    const transition = Number.isInteger(entry?.previousTier) ? `Previous: Level ${entry.previousTier}. ` : 'Initial assessment. ';
    const drivers = list(entry?.driverIds).map(id => incidentsById.get(id) || id);
    return `<li><strong>${e(level)}</strong><time datetime="${e(entry?.assessedAt || '')}">${e(formatThreatTime(entry?.assessedAt))}</time><p>${e(transition)}${e(entry?.reason || 'No change reason recorded.')}</p>${drivers.length ? `<p>Drivers: ${e(drivers.join('; '))}</p>` : ''}${entry?.ruleVersion ? `<small>Method ${e(entry.ruleVersion)} · ${e(humanise(entry.confidence || 'unassessed'))} confidence</small>` : ''}</li>`;
  }).join('');
  return `<details class="tp-audit" id="tp-source-audit"><summary>Source coverage and assessment history</summary><div class="tp-audit-body"><h4>Coverage and source checks</h4><p>${e(assessment.coverage?.note || 'Coverage describes the monitored sources in this register; it is not a measure of all incidents worldwide.')}</p><ul class="tp-feed-list">${feedRows || '<li>No source-check records have been supplied.</li>'}</ul><h4>Assessment history</h4><ol class="tp-history-list">${historyRows || '<li>No earlier assessment changes have been recorded.</li>'}</ol></div></details>`;
}

function actionHTML(incident, action, localActions, disabled) {
  const key = actionKey(incident, action);
  const record = localActions[key] || {};
  const inputId = `tp-action-${hash(key)}`;
  return `<li class="tp-action${record.completed ? ' tp-action-complete' : ''}" data-tp-action-card="${e(key)}">
    <label class="tp-action-check" for="${inputId}"><input type="checkbox" id="${inputId}" data-tp-action="${e(key)}" data-tp-field="completed"${record.completed ? ' checked' : ''}${disabled}><span>${e(action.title)}</span></label>
    ${action.appliesWhen ? `<p class="tp-verification"><strong>Applies when:</strong> ${e(action.appliesWhen)}</p>` : ''}
    ${action.ownerRole ? `<p class="tp-suggested-owner">Suggested owner: ${e(action.ownerRole)}</p>` : ''}
    ${action.verification ? `<p class="tp-verification"><strong>Check the result:</strong> ${e(action.verification)}</p>` : ''}
    <details class="tp-action-notes" id="${inputId}-notes"><summary>Add an owner or completion evidence</summary>
      <label>Assigned to (optional)<input type="text" maxlength="160" autocomplete="off" placeholder="Name or role" value="${e(record.owner || '')}" data-tp-action="${e(key)}" data-tp-field="owner"${disabled}></label>
      <label>Notes or evidence (optional)<textarea rows="3" maxlength="2000" placeholder="What did you check? Add a date, result or evidence reference." data-tp-action="${e(key)}" data-tp-field="notes"${disabled}>${e(record.notes || '')}</textarea></label>
    </details>
    <small class="tp-action-record" data-tp-completed-label="${e(key)}">${record.completed ? `Completion recorded${record.completedAt ? ` · ${e(formatThreatTime(record.completedAt))}` : ''}. Risk reduction has not been independently verified.` : 'Not marked complete.'}</small>
  </li>`;
}

function actionGroupHTML(incident, profile, localActions, disabled) {
  const actions = incidentActions(incident);
  if (!actions.length) return '';
  const exposure = relevance(incident, profile);
  return `<article class="tp-action-group" data-tp-action-group="${e(incident.id)}" data-tp-relevance="${e(exposure.status)}"><h4>${e(incident.title)}</h4><p class="tp-relevance" data-tp-relevance-label="${e(incident.id)}">${e(exposure.label)} · ${e(exposure.reason || '')}</p><ul class="tp-actions">${actions.map(action => actionHTML(incident, action, localActions, disabled)).join('')}</ul></article>`;
}

/** Return inner HTML for the existing #threat-levels panel. Safe in Node and the browser. */
export function renderThreatPanel(register, options = {}) {
  const assessment = assessRegister(register, { now: options.now });
  const profile = options.localState?.profile || { tags: [], tools: [] };
  const localActions = options.localState?.actions || {};
  const disabled = options.interactive ? '' : ' disabled';
  const unavailable = Boolean(options.feedError) || assessment.coverage?.status === 'unavailable';
  const current = Boolean(options.interactive) && assessment.state === 'current' && !unavailable;
  const tier = assessment.currentTier;
  const hasTier = Number.isInteger(tier) && tier >= 1 && tier <= 5;
  const activeLabel = current ? 'CURRENT' : 'LAST VERIFIED';
  const statusLabel = options.feedError ? 'Update unavailable — showing the last verified assessment' : assessment.coverage?.status === 'unavailable' ? 'Source coverage unavailable — showing the last verified assessment' : !options.interactive && hasTier ? 'Published assessment snapshot — check the review date' : assessment.freshness.label;
  const headline = hasTier ? `Level ${tier} · ${assessment.label}` : 'Assessment pending';
  const incidents = list(assessment.incidents);
  const activeIncidents = incidents.filter(incident => !['resolved', 'retracted'].includes(incident.status) || incident.eligible || incident.needsReview);
  const urgent = incidents.filter(incident => list(assessment.urgentReview).includes(incident.id));
  const choices = getProfileChoices(register);
  const drivers = list(assessment.drivers).slice(0, 3);
  const reviewTime = assessment.reviewDue ? formatThreatTime(assessment.reviewDue) : 'Review time not recorded';
  const localStatus = options.storageStatus || 'Enable JavaScript to keep a profile and action checklist on this device.';
  const noTierStatus = unavailable ? 'Coverage unavailable — a current assessment cannot be established.' : statusLabel;
  const coverage = assessment.coverage || {};
  const checked = Number.isInteger(coverage.checkedSources) && Number.isInteger(coverage.expectedSources) ? ` · ${coverage.checkedSources}/${coverage.expectedSources} monitored sources checked` : '';
  const actionCount = activeIncidents.reduce((total, incident) => total + incidentActions(incident).length, 0);

  return `<div class="tp-root" data-tp-state="${e(assessment.state)}" data-tp-feed-error="${unavailable ? 'true' : 'false'}">
    <div class="tp-heading"><div><p class="tp-eyebrow">Evidence · relevance · action</p><h2 id="threat-levels-title">Threat levels</h2></div><a class="tp-method-link" href="#tp-methodology">How this works</a></div>
    <div class="tp-overview">
      <div class="threat-list" aria-label="Five-level response scale">${[...LEVELS].sort((a, b) => b.tier - a.tier).map(level => `<div data-tier="${e(level.tier)}" class="tp-level${hasTier && level.tier === tier ? ' current' : ''}"><b>${e(level.tier)}</b><strong>${e(level.label)}</strong><span>${e(level.description)}${hasTier && level.tier === tier ? `<em class="tp-current-label">${activeLabel}</em>` : ''}</span></div>`).join('')}</div>
      <div class="tp-summary" aria-label="${current ? 'Current assessment' : 'Published assessment'}"><p class="tp-summary-label">${hasTier ? current ? 'Current assessment' : 'Last verified assessment' : 'Assessment status'}</p><h3>${e(headline)}</h3><p class="tp-assessment-state${!options.interactive && hasTier && !unavailable ? ' tp-snapshot' : current ? '' : ' tp-needs-review'}" role="status">${e(hasTier ? statusLabel : noTierStatus)}</p><p class="tp-rationale">${e(assessment.rationale)}</p><p class="tp-next-action"><strong>Next action:</strong> ${e(assessment.nextAction)}</p></div>
    </div>
    <dl class="tp-metadata"><div><dt>Scope</dt><dd>${e(assessment.scope.label)}</dd></div><div><dt>Evidence confidence</dt><dd>${e(humanise(assessment.confidence))}</dd></div><div><dt>Coverage</dt><dd>${e(coverage.statusLabel || humanise(coverage.status || 'unavailable'))}${e(checked)}</dd></div><div><dt>Next review</dt><dd>${e(reviewTime)}</dd></div></dl>
    <p class="tp-assessed">Assessed ${e(formatThreatTime(assessment.assessedAt))}${coverage.note ? ` · ${e(coverage.note)}` : ''}</p>
    ${drivers.length ? `<div class="tp-drivers"><h3>What is driving this level</h3><ul>${drivers.map(driver => `<li><strong>${e(driver.title)}</strong><span>${e(driver.reason || driver.action || '')}</span></li>`).join('')}</ul></div>` : ''}
    ${urgent.length ? `<aside class="tp-urgent" aria-labelledby="tp-urgent-title"><h3 id="tp-urgent-title">Urgent checks · review required</h3><p>These concerns need prompt evidence or assessment review. Check possible exposure while that work is under way.</p>${urgent.map(incident => `<div><strong>${e(incident.title)}</strong><p>${e(incident.action || 'Review the original evidence and check whether your workflow is affected.')}</p></div>`).join('')}</aside>` : ''}
    <details class="tp-detail" id="tp-evidence"><summary><span>1 · Why this level?</span><small>Evidence and assessment reasons</small></summary><div class="tp-detail-body">${incidents.map(incident => incidentHTML(incident, assessment, profile)).join('') || '<p>No assessed incident records are available. An empty register does not establish that risk is minimal.</p>'}${coverageHTML(register, assessment)}<div class="tp-methodology" id="tp-methodology"><h4>How this works</h4><p>${e(assessment.scope.description || 'This level summarises response priority within the stated scope using the reviewed incident register.')}</p><p>Levels describe action priority for observed evidence. They do not estimate the probability of global harm. Your relevance filter and completed actions do not change the published assessment.</p><p>Method: <strong>${e(assessment.ruleVersion)}</strong> · Review due: ${e(reviewTime)}.</p></div></div></details>
    <details class="tp-detail" id="tp-relevance"><summary><span>2 · Does it affect me?</span><small>Choose the way you use AI</small></summary><div class="tp-detail-body"><p>Your selections stay in this browser. They help identify relevant checks; a missing match does not prove you are unaffected.</p><fieldset class="tp-profile"><legend>My use cases</legend>${choices.map(tag => `<label><input type="checkbox" data-tp-profile="${e(tag)}"${list(profile.tags).includes(tag) ? ' checked' : ''}${disabled}><span>${e(humanise(tag))}</span></label>`).join('') || '<p>No use-case tags have been recorded yet.</p>'}</fieldset><label class="tp-tools-label">AI tools or platforms I use (optional)<input type="text" data-tp-tools maxlength="600" autocomplete="off" placeholder="Separate names with commas" value="${e(list(profile.tools).join(', '))}"${disabled}></label><div class="tp-relevance-result" data-tp-profile-result role="status">Select a use case to identify matching records.</div><label class="tp-filter"><input type="checkbox" data-tp-matches-only${disabled}> Show matching and uncertain actions</label><p class="tp-small">This filter changes the action list only. Every incident remains available under “Why this level?”.</p></div></details>
    <details class="tp-detail" id="tp-next-actions"><summary><span>3 · What should I do?</span><small>${actionCount} practical ${actionCount === 1 ? 'action' : 'actions'}</small></summary><div class="tp-detail-body"><p>Record the checks you complete. A tick records your action; it does not lower the published threat level or prove the risk has been reduced.</p><p class="tp-filter-empty" data-tp-filter-empty hidden>No actions match the selected use cases. Review the evidence and confirm your exposure before concluding that no action is needed.</p>${activeIncidents.map(incident => actionGroupHTML(incident, profile, localActions, disabled)).join('') || '<p>No incident-specific actions are currently recorded. Check the scope and coverage status above.</p>'}<div class="tp-local-controls"><button type="button" data-tp-export${disabled}>Export my action record</button><details class="tp-reset" id="tp-reset-record"><summary>Reset this device’s record</summary><p>This clears only the profile, notes and action ticks saved for this panel on this device.</p><button type="button" data-tp-reset${disabled}>Clear my local record</button></details></div><p class="tp-storage-status" data-tp-storage-status role="status">${e(localStatus)}</p><noscript><p class="tp-noscript">The levels, evidence links and suggested actions work without JavaScript. Enable JavaScript to save checklists, filter actions or export your record.</p></noscript></div></details>
  </div>`.replace(/[ \t]+$/gm, '');
}
