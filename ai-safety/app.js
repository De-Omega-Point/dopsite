import { renderPerspectives, renderBrief, renderPanels, renderSources, renderEditorial, renderReportSources } from "./panels.mjs?v=outlook-1";
import { validateRegister } from "./threat-model.mjs";
import { applyThreatAssessment, threatPresentation, selectRegisterUpdate } from "./threat-state.mjs";
import { mountThreatPanel } from "./threat-panel.js";
document.documentElement.classList.add("js");

let threatRegister = null;
let threatController = null;
let threatFeedError = false;
let reviewTimer;
let freshnessKey = '';
try {
  const fallback = JSON.parse(document.querySelector('#threat-register')?.textContent || 'null');
  if (fallback && validateRegister(fallback).length === 0) threatRegister = fallback;
} catch { /* Retain readable static evidence when cached metadata is unavailable. */ }

function updateThreatView() {
  if (!threatRegister) return;
  const options = { feedError: threatFeedError };
  if (threatController) threatController.update(threatRegister, options);
  else threatController = mountThreatPanel(threatRegister, options);
  const { threat, metric, confidenceMetric } = threatPresentation(threatRegister, options);
  const brief = document.querySelector('aside.risk');
  if (brief) brief.innerHTML = renderBrief(threatRegister, threat, metric.trend);
  for (const [prefix, value] of [['threat', threat], ['metrics.0', metric], ['metrics.4', confidenceMetric]]) {
    for (const [key, text] of Object.entries(value)) {
      document.querySelectorAll(`[data-bind="${prefix}.${key}"]`).forEach(node => { node.textContent = String(text ?? ''); });
    }
  }
  freshnessKey = `${threatRegister.assessmentId}|${Date.now() > Date.parse(threatRegister.reviewDue)}|${threatFeedError}`;
  window.clearTimeout(reviewTimer);
  const untilReview = Date.parse(threatRegister.reviewDue) - Date.now();
  if (Number.isFinite(untilReview) && untilReview >= 0) reviewTimer = window.setTimeout(updateThreatView, Math.min(untilReview + 10, 2147483647));
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !threatRegister) return;
  const key = `${threatRegister.assessmentId}|${Date.now() > Date.parse(threatRegister.reviewDue)}|${threatFeedError}`;
  if (key !== freshnessKey) updateThreatView();
});

const progress = document.querySelector("#readingProgress");

function updateProgress() {
  if (!progress) return;
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  const value = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
  progress.style.transform = "scaleX(" + value + ")";
}

function resolvePath(object, path) {
  return path.split(".").reduce(function (value, key) {
    return value == null ? undefined : value[key];
  }, object);
}

function latestScheduledEditionDate() {
  const now = Date.now();
  for (let offset = 0; offset < 8; offset += 1) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
      timeZone: "Australia/Adelaide", year: "numeric", month: "2-digit", day: "2-digit",
      weekday: "short", hour: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date(now - offset * 86400000)).filter(function (part) {
      return part.type !== "literal";
    }).map(function (part) { return [part.type, part.value]; }));
    if ((parts.weekday === "Mon" || parts.weekday === "Thu") && (offset > 0 || Number(parts.hour) >= 6)) {
      return parts.year + "-" + parts.month + "-" + parts.day;
    }
  }
  return "";
}

function renderEdition(data) {
  if (threatRegister) data = applyThreatAssessment(data, threatRegister, { feedError: threatFeedError });
  const perspectives = document.querySelector('#editionPerspectives');
  if (perspectives) perspectives.innerHTML = renderPerspectives(data);
  const editorial = document.querySelector("#editionEditorial");
  if (editorial) editorial.innerHTML = renderEditorial(data);
  document.querySelectorAll("[data-section-sources]").forEach(node => { node.innerHTML = renderReportSources(data, Number(node.dataset.sectionSources)); });
  const sourceList = document.querySelector("#sources ol");
  if (sourceList) sourceList.innerHTML = renderSources(data);
  const panels = document.querySelector("#editionAssessments");
  if (panels) panels.innerHTML = renderPanels(data);
  document.querySelectorAll("[data-bind]").forEach(function (node) {
    const value = resolvePath(data, node.dataset.bind);
    node.textContent = value !== undefined && value !== null ? String(value) : "NOT VERIFIED THIS RUN";
  });

  document.querySelectorAll("[data-bind-href]").forEach(function (node) {
    const value = resolvePath(data, node.dataset.bindHref);
    if (typeof value === "string" && /^https:\/\//.test(value)) node.href = value;
    else node.removeAttribute("href");
  });

  document.documentElement.dataset.edition = String(data.edition && data.edition.number || "current");
  const publishedDate = String(data.edition && data.edition.publishedAt || "").slice(0, 10);
  document.querySelectorAll('time[data-bind="edition.displayDate"]').forEach(function (node) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(publishedDate)) node.setAttribute("datetime", publishedDate);
  });
  const status = document.querySelector("#editionStatus");
  if (status) status.textContent = publishedDate >= latestScheduledEditionDate() ? "Current published edition" : "Previous edition · awaiting update";
}

async function loadEdition() {
  const get = async path => {
    const response = await fetch(path, { cache: 'no-cache', signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('Published data unavailable');
    return response.json();
  };
  const [edition, register] = await Promise.allSettled([get('data/latest.json'), get('data/incident-register.json')]);
  let update = null;
  if (register.status === 'fulfilled') {
    try { update = selectRegisterUpdate(threatRegister, register.value); }
    catch { /* Unexpected publication metadata must retain the snapshot and mark the update unavailable. */ }
  }
  if (update?.accepted) {
    threatRegister = update.register;
    threatFeedError = false;
  } else {
    threatFeedError = true;
  }
  if (edition.status === 'fulfilled') {
    try { renderEdition(edition.value); }
    catch { document.querySelector('#editionStatus')?.replaceChildren('Cached edition'); }
  } else {
    const status = document.querySelector("#editionStatus");
    if (status) status.textContent = "Cached edition";
  }
  updateThreatView();
}

updateThreatView();
loadEdition();
updateProgress();
window.addEventListener("scroll", updateProgress, { passive: true });
window.addEventListener("resize", updateProgress);

const trackedLinks = Array.from(document.querySelectorAll("[data-metric-index], [data-story-index]"));
const sectionIds = ["capability-story", "cyber-story", "control-story", "governance-story", "public-story", "method-story", "human-agency-tracker", "sources"];
const sections = sectionIds.map(function (id) { return document.getElementById(id); }).filter(Boolean);

function markActive(id) {
  const map = {
    "capability-story": 0,
    "cyber-story": 1,
    "control-story": 2,
    "governance-story": 3,
    "public-story": 4
  };

  trackedLinks.forEach(function (link) {
    const activeStory = link.dataset.storyIndex !== undefined && Number(link.dataset.storyIndex) === map[id];
    const activeMetric = link.getAttribute("href") === "#" + id;
    const active = activeStory || activeMetric;
    link.classList.toggle("is-active", active);
    if (active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(function (entries) {
    const visible = entries
      .filter(function (entry) { return entry.isIntersecting; })
      .sort(function (a, b) { return b.intersectionRatio - a.intersectionRatio; })[0];
    if (visible) markActive(visible.target.id);
  }, { rootMargin: "-18% 0px -58% 0px", threshold: [0.08, 0.25, 0.5] });

  sections.forEach(function (section) { observer.observe(section); });
}

const copyButton = document.querySelector("#copyButton");
if (copyButton) {
  copyButton.addEventListener("click", async function () {
    const original = "Copy link";
    try {
      await navigator.clipboard.writeText(window.location.href.split("#")[0]);
      copyButton.textContent = "Link copied";
    } catch (error) {
      copyButton.textContent = "Copy unavailable";
    }
    window.setTimeout(function () { copyButton.textContent = original; }, 1800);
  });
}

document.querySelector("#printButton")?.addEventListener("click", function () { window.print(); });


// Restore deep links to chapters inside the compact reading layout.
function revealChapter(hash) {
  const target=document.getElementById(hash.slice(1));
  if (!target) return;
  let changed=false;
  for(let el=target;el;el=el.parentElement) {
    if(el.tagName==='DETAILS' && !el.open){el.open=true;changed=true;}
  }
  if(changed) target.scrollIntoView({block:'start'});
}
window.addEventListener('hashchange',()=>revealChapter(location.hash));
document.addEventListener('click',event=>{
  const link=event.target.closest('a[href^="#"]');
  if(link) revealChapter(link.hash);
});
revealChapter(location.hash);
let printRows=[];
window.addEventListener('beforeprint',()=>{
  printRows=[...document.querySelectorAll('details.row:not([open])')];
  for(const row of printRows)row.open=true;
});
window.addEventListener('afterprint',()=>{for(const row of printRows)row.open=false;});
