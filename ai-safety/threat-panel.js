import { assessRegister, matchExposure } from './threat-model.mjs';
import { actionKey, formatThreatTime, incidentActions, renderThreatPanel } from './threat-panel.mjs';

export const THREAT_LOCAL_KEY = 'dop.ai-safety.local-actions.v1';
const emptyState = () => ({ schemaVersion: 1, profile: { tags: [], tools: [] }, actions: Object.create(null) });
const strings = value => Array.isArray(value) ? [...new Set(value.filter(item => typeof item === 'string').map(item => item.trim().slice(0, 120)).filter(Boolean))].slice(0, 40) : [];
const textValue = (value, maximum) => typeof value === 'string' ? value.slice(0, maximum) : '';

export function sanitiseLocalState(value) {
  const state = emptyState();
  if (!value || value.schemaVersion !== 1 || typeof value !== 'object') throw new Error('Unsupported local record');
  state.profile = { tags: strings(value.profile?.tags), tools: strings(value.profile?.tools) };
  for (const [key, action] of Object.entries(value.actions && typeof value.actions === 'object' ? value.actions : {}).slice(0, 256)) {
    if (!action || typeof action !== 'object' || key.length > 300) continue;
    state.actions[key] = {
      completed: action.completed === true,
      completedAt: typeof action.completedAt === 'string' && Number.isFinite(new Date(action.completedAt).getTime()) ? action.completedAt : null,
      owner: textValue(action.owner, 160),
      notes: textValue(action.notes, 2000)
    };
  }
  return state;
}

/** Storage errors retain the in-memory checklist and explicitly report its limited lifetime. */
export function createLocalStore(storage) {
  let state = emptyState();
  let canWrite = Boolean(storage);
  let reason = '';
  try {
    if (!storage) throw new Error('Browser storage is unavailable');
    const raw = storage.getItem(THREAT_LOCAL_KEY);
    if (raw) state = sanitiseLocalState(JSON.parse(raw));
  } catch {
    canWrite = false;
    reason = 'Browser storage is unavailable or the saved record could not be read.';
  }
  return {
    get state() { return state; },
    get status() {
      return canWrite
        ? 'Your profile and checklist stay on this device. Nothing is uploaded.'
        : `${reason} Changes are kept only in this open page. Export your record before leaving.`;
    },
    save() {
      if (canWrite) {
        try { storage.setItem(THREAT_LOCAL_KEY, JSON.stringify(state)); }
        catch { canWrite = false; reason = 'Browser storage could not save your changes.'; }
      }
      return canWrite;
    },
    reset() {
      state = emptyState();
      try {
        if (!storage) throw new Error('Browser storage unavailable');
        storage.removeItem(THREAT_LOCAL_KEY);
        canWrite = true;
        reason = '';
        return true;
      } catch {
        canWrite = false;
        reason = 'The record in this open page was cleared, but this browser could not confirm that saved data was removed.';
        return false;
      }
    }
  };
}

export function buildActionExport(register, state, now = new Date()) {
  const assessment = assessRegister(register, { now });
  return {
    schemaVersion: 1,
    exportedAt: new Date(now).toISOString(),
    assessment: {
      id: register.assessmentId || `${register.assessedAt}/${register.ruleVersion}`,
      ruleVersion: assessment.ruleVersion,
      scope: assessment.scope,
      assessedAt: assessment.assessedAt
    },
    profile: { tags: [...state.profile.tags], tools: [...state.profile.tools] },
    actions: assessment.incidents.flatMap(incident => incidentActions(incident).map(action => {
      const record = state.actions[actionKey(incident, action)] || {};
      return {
        incidentId: incident.id,
        actionId: action.id,
        title: action.title,
        verification: action.verification || '',
        completed: record.completed === true,
        completedAt: record.completedAt || null,
        owner: record.owner || '',
        notes: record.notes || '',
        evidenceStatus: 'User-recorded action; risk reduction not independently verified'
      };
    })),
    note: 'This is a local personal action record. Completion does not change the published threat assessment.'
  };
}

/** Root owns fetching. Reuse update(lastRegister,{feedError:true}) if an update fails. */
export function mountThreatPanel(initialRegister, options = {}) {
  const container = options.container || document.querySelector('#threat-levels');
  if (!container) return { update() {}, destroy() {} };
  let storage;
  try { storage = options.storage === undefined ? globalThis.localStorage : options.storage; }
  catch { storage = null; }
  const local = createLocalStore(storage);
  let register = initialRegister;
  let currentOptions = { now: options.now, feedError: Boolean(options.feedError) };
  let matchesOnly = false;
  let destroyed = false;

  function status(message = local.status) {
    const node = container.querySelector('[data-tp-storage-status]');
    if (node) node.textContent = message;
  }

  function refreshRelevance() {
    const incidents = assessRegister(register, { now: currentOptions.now }).incidents;
    const byId = new Map(incidents.map(incident => [String(incident.id), incident]));
    const results = new Map(incidents.map(incident => [String(incident.id), matchExposure(incident, local.state.profile)]));
    const labels = { matched: 'Matches your profile', 'no-match': 'No recorded match', 'insufficient-info': 'Exposure not established' };
    container.querySelectorAll('[data-tp-relevance-label]').forEach(node => {
      const result = results.get(node.dataset.tpRelevanceLabel);
      if (result) node.textContent = `${labels[result.status] || labels['insufficient-info']}. ${result.reason || ''}`;
    });
    let shown = 0;
    container.querySelectorAll('[data-tp-action-group]').forEach(group => {
      const result = results.get(group.dataset.tpActionGroup);
      const hide = matchesOnly && result?.status === 'no-match';
      group.hidden = hide;
      if (!hide) shown += 1;
    });
    const empty = container.querySelector('[data-tp-filter-empty]');
    if (empty) empty.hidden = !matchesOnly || shown > 0;
    const resultNode = container.querySelector('[data-tp-profile-result]');
    if (resultNode) {
      const active = [...results.entries()].filter(([id]) => {
        const incident = byId.get(id);
        return !['resolved', 'retracted'].includes(incident?.status) || incident?.eligible || incident?.needsReview;
      });
      const matched = active.filter(([, result]) => result.status === 'matched').length;
      const uncertain = active.filter(([, result]) => result.status === 'insufficient-info').length;
      const hasProfile = local.state.profile.tags.length || local.state.profile.tools.length;
      resultNode.textContent = hasProfile
        ? `${matched} active ${matched === 1 ? 'record matches' : 'records match'} your profile; ${uncertain} ${uncertain === 1 ? 'needs' : 'need'} an exposure check. Your selections do not change the headline assessment.`
        : 'No profile selected. Exposure is not established; all actions remain available.';
    }
  }

  function render({ preserveOpen = false } = {}) {
    if (destroyed) return;
    const openIds = preserveOpen ? [...container.querySelectorAll('details[id][open]')].map(node => node.id) : [];
    const active = preserveOpen && container.contains(document.activeElement) ? document.activeElement : null;
    const focus = active ? {
      action: active.dataset.tpAction, field: active.dataset.tpField, profile: active.dataset.tpProfile,
      tools: active.matches('[data-tp-tools]'), filter: active.matches('[data-tp-matches-only]'),
      export: active.matches('[data-tp-export]'), reset: active.matches('[data-tp-reset]'),
      summary: active.matches('summary') ? active.parentElement.id : null,
      start: active.selectionStart, end: active.selectionEnd
    } : null;
    container.innerHTML = renderThreatPanel(register, {
      ...currentOptions, localState: local.state, interactive: true, storageStatus: local.status
    });
    for (const id of openIds) {
      const node = [...container.querySelectorAll('details[id]')].find(detail => detail.id === id);
      if (node) node.open = true;
    }
    const filter = container.querySelector('[data-tp-matches-only]');
    if (filter) filter.checked = matchesOnly;
    refreshRelevance();
    if (focus) {
      const target = [...container.querySelectorAll('input,textarea,button,summary')].find(node =>
        (focus.action && node.dataset.tpAction === focus.action && node.dataset.tpField === focus.field)
        || (focus.profile && node.dataset.tpProfile === focus.profile)
        || (focus.tools && node.matches('[data-tp-tools]'))
        || (focus.filter && node.matches('[data-tp-matches-only]'))
        || (focus.export && node.matches('[data-tp-export]'))
        || (focus.reset && node.matches('[data-tp-reset]'))
        || (focus.summary && node.matches('summary') && node.parentElement.id === focus.summary));
      if (target) {
        target.focus({ preventScroll: true });
        if (Number.isInteger(focus.start) && typeof target.setSelectionRange === 'function') {
          try { target.setSelectionRange(focus.start, focus.end); } catch { /* Checkbox controls have no text selection. */ }
        }
      }
    }
  }

  function saveAction(input) {
    const key = input.dataset.tpAction;
    const field = input.dataset.tpField;
    const allowedKeys = new Set((register?.incidents || []).flatMap(incident => incidentActions(incident).map(action => actionKey(incident, action))));
    if (!allowedKeys.has(key) || !['completed', 'owner', 'notes'].includes(field)) return;
    const record = local.state.actions[key] || { completed: false, completedAt: null, owner: '', notes: '' };
    if (field === 'completed') {
      record.completed = input.checked;
      record.completedAt = input.checked ? new Date().toISOString() : null;
    } else record[field] = textValue(input.value, field === 'owner' ? 160 : 2000);
    local.state.actions[key] = record;
    local.save();
    status();
    if (field === 'completed') {
      const card = input.closest('[data-tp-action-card]');
      card?.classList.toggle('tp-action-complete', record.completed);
      const label = card?.querySelector('[data-tp-completed-label]');
      if (label) label.textContent = record.completed
        ? `Completion recorded · ${formatThreatTime(record.completedAt)}. Risk reduction has not been independently verified.`
        : 'Not marked complete.';
    }
  }

  function onChange(event) {
    const input = event.target;
    if (!(input instanceof Element)) return;
    if (input.matches('[data-tp-profile]')) {
      local.state.profile.tags = [...container.querySelectorAll('[data-tp-profile]:checked')].map(node => node.dataset.tpProfile);
      local.save(); status(); refreshRelevance();
    } else if (input.matches('[data-tp-tools]')) {
      local.state.profile.tools = strings(input.value.split(','));
      local.save(); status(); refreshRelevance();
    } else if (input.matches('[data-tp-matches-only]')) {
      matchesOnly = input.checked;
      refreshRelevance();
    } else if (input.matches('[data-tp-action]')) saveAction(input);
  }

  function onInput(event) {
    const input = event.target;
    if (!(input instanceof Element)) return;
    if (input.matches('[data-tp-action][data-tp-field="owner"], [data-tp-action][data-tp-field="notes"]')) saveAction(input);
    if (input.matches('[data-tp-tools]')) {
      local.state.profile.tools = strings(input.value.split(','));
      local.save(); status(); refreshRelevance();
    }
  }

  function onClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest('[data-tp-export]')) {
      try {
        const data = buildActionExport(register, local.state);
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const href = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = href;
        link.download = `de-omega-point-action-record-${data.exportedAt.slice(0, 10)}.json`;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(href), 1000);
        status(`Action record prepared for download. ${local.status}`);
      } catch { status(`This browser could not export the record. Your entries remain in this open page. ${local.status}`); }
    } else if (target.closest('[data-tp-reset]')) {
      const removed = local.reset();
      matchesOnly = false;
      render({ preserveOpen: true });
      status(removed ? `This device’s profile and checklist have been cleared. ${local.status}` : local.status);
    } else if (target.closest('a[href="#tp-methodology"]')) {
      const details = container.querySelector('#tp-evidence');
      if (details) details.open = true;
    }
  }

  container.addEventListener('change', onChange);
  container.addEventListener('input', onInput);
  container.addEventListener('click', onClick);
  render();
  return {
    update(nextRegister, nextOptions = {}) {
      if (destroyed) return;
      register = nextRegister || register;
      currentOptions = { ...currentOptions, ...nextOptions };
      render({ preserveOpen: true });
    },
    destroy() {
      destroyed = true;
      container.removeEventListener('change', onChange);
      container.removeEventListener('input', onInput);
      container.removeEventListener('click', onClick);
    }
  };
}
