#!/usr/bin/env node
/**
 * De-Omega-Point AI Safety edition gate.
 * Read-only: it never fabricates an edition, alters scores or republishes old news.
 * Usage: node scripts/verify-ai-safety.mjs [local|public]
 */
import { createHash } from "node:crypto";
import { verifyPerspectives, verifyReview } from "./threat-coverage.mjs";
import { readFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { auditBindings } from "./ai-safety-html.mjs";
import { renderPerspectives, renderBrief, renderPanels, renderEditorial, renderReportSources } from "../ai-safety/panels.mjs";
import { validateRegister } from "../ai-safety/threat-model.mjs";
import { renderThreatPanel } from "../ai-safety/threat-panel.mjs";
import { threatPresentation } from "../ai-safety/threat-state.mjs";
import { assessmentIdentity, createAssessmentSnapshot } from './threat-history.mjs';

const mode = process.argv[2] || "local";
const publicUrl = process.env.AI_SAFETY_PUBLIC_URL || "https://de-omega-point.com/ai-safety/";
const jsonPath = new URL("../ai-safety/data/latest.json", import.meta.url);
const htmlPath = new URL("../ai-safety/index.html", import.meta.url);
const local = JSON.parse(await readFile(jsonPath, "utf8"));
const html = await readFile(htmlPath, "utf8");
const register = JSON.parse(await readFile(new URL('../ai-safety/data/incident-register.json', import.meta.url), 'utf8'));

function assert(ok, message) {
  if (!ok) throw new Error("AI Safety publication gate: " + message);
}
function localDate(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Australia/Adelaide",
    year: "numeric", month: "2-digit", day: "2-digit",
    weekday: "short", hour: "2-digit", hourCycle: "h23"
  }).formatToParts(date).filter(part => part.type !== "literal").map(part => [part.type, part.value]));
  return { date: parts.year + "-" + parts.month + "-" + parts.day,
    day: parts.weekday, hour: Number(parts.hour) };
}
function latestDueDate(now = new Date()) {
  for (let daysAgo = 0; daysAgo < 8; daysAgo++) {
    const d = localDate(new Date(now.getTime() - daysAgo * 86400000));
    if ((d.day === "Mon" || d.day === "Thu") && (daysAgo > 0 || d.hour >= 6)) return d.date;
  }
  throw new Error("Cannot resolve Monday/Thursday schedule for Adelaide.");
}
function checkEdition(data, where, html) {
  assert(data && typeof data === "object", where + " feed is missing.");
  assert(Number.isInteger(data.edition?.number) && data.edition.number > 0, where + " edition number is invalid.");
  assert(typeof data.edition?.publishedAt === "string" && !Number.isNaN(Date.parse(data.edition.publishedAt)), where + " publishedAt is invalid.");
  assert(typeof data.edition?.lastUpdatedAt === "string" && !Number.isNaN(Date.parse(data.edition.lastUpdatedAt)), where + " lastUpdatedAt is invalid.");
  assert(Date.parse(data.edition.lastUpdatedAt) >= Date.parse(data.edition.publishedAt), where + " modification date predates publication.");
  assert(/^Published \d{1,2} [A-Za-z]+ \d{4}$/.test(data.edition.displayDate), where + " display date is invalid.");
  assert(Array.isArray(data.metrics) && data.metrics.length === 5, where + " must contain five indicators.");
  assert(Array.isArray(data.stories) && data.stories.length === 5, where + " must contain five key stories.");
  assert(Array.isArray(data.sources) && data.sources.length >= 5, where + " needs a source ledger.");
  assert(data.metrics.every(m => m.label && m.value && m.note), where + " indicator fields missing.");
  assert(data.stories.every(s => s.title && s.summary), where + " story fields missing.");
  assert(data.sources.every(s => {
    try { const u = new URL(s.url); return u.protocol === "https:" && Boolean(s.title && s.publisher); }
    catch { return false; }
  }), where + " source URLs or attribution missing.");
  assert(data.lead?.headline && data.lead?.summary && data.report?.title && data.report?.intro, where + " main reporting is incomplete.");
  assert(Array.isArray(data.report?.sections) && data.report.sections.length >= 5, where + " investigative sections missing.");
  const published = data.edition.publishedAt.slice(0, 10);
  const updated = data.edition.lastUpdatedAt.slice(0, 10);
  assert(html.includes('"datePublished": "' + published + '"'), "static NewsArticle datePublished differs from feed.");
  assert(html.includes('"dateModified": "' + updated + '"'), "static NewsArticle dateModified differs from feed.");
  assert(html.includes('datetime="' + published + '"'), "static date fallback differs from feed.");
  assert(html.includes(data.edition.displayDate), "static visible publication date differs from feed.");
  for (const m of [...html.matchAll(/<(?:a)\b[^>]*href="#([^"]+)"[^>]*data-(?:metric|story)-index=/g),
    ...html.matchAll(/<(?:a)\b[^>]*data-(?:metric|story)-index="[^"]+"[^>]*href="#([^"]+)"/g)]) {
    assert(html.includes('id="' + m[1] + '"'), "dashboard/story anchor #" + m[1] + " is broken.");
  }
  verifyPerspectives(data,new Date(data.edition.lastUpdatedAt));
  assert(html.includes('href="#perspectives"') && html.includes('<!-- PERSPECTIVES:START -->'+renderPerspectives(data)+'<!-- PERSPECTIVES:END -->'),where+' perspectives or report link out of sync');
  const bindingErrors = auditBindings(html, data);
  assert(bindingErrors.length === 0, where + ": " + bindingErrors.join("; "));
  if (data.roboticsAssessment || data.humanAgencyTracker) {
    const panel = html.match(/<!-- ASSESSMENTS:START -->([\s\S]*?)<!-- ASSESSMENTS:END -->/);
    assert(panel && panel[1] === renderPanels(data), where + " qualitative assessment fallback differs from canonical feed.");
  }
  if (data.methodology) {
    const editorial = html.match(/<!-- EDITORIAL:START -->([\s\S]*?)<!-- EDITORIAL:END -->/);
    assert(editorial && editorial[1] === renderEditorial(data), where + " source perspectives/incidents/brief differ from feed.");
    assert(data.methodology.status && data.methodology.version, where + " methodology disclosure missing.");
    if (data.threat?.status === "methodology-unverified") {
      assert(data.threat.currentTier === null, "Unverified methodology cannot assign a current tier.");
      assert(!/data-tier="[^"]+"[^>]*class="[^"]*current/.test(html), "Unscored edition has an active threat tier.");
    }
    for (let i = 0; i < data.report.sections.length; i++) {
      assert(data.report.sections[i].sourceIds?.every(id => data.sources.some(s => s.id === id)), "Report source mapping incomplete.");
      const block = html.match(new RegExp("<!-- REPORT-SOURCES:" + i + ":START -->([\\s\\S]*?)<!-- REPORT-SOURCES:" + i + ":END -->"));
      assert(block && block[1] === renderReportSources(data, i), "Report source links differ: " + i);
    }
    for (const key of ["roboticsAssessment", "humanAgencyTracker"]) {
      const panel = data[key];
      assert(panel?.scope && panel.assessedAt && panel.status && Array.isArray(panel.entries), key + " metadata incomplete.");
      assert(panel.entries.every(entry => entry.id && entry.title && entry.finding && entry.evidenceStatus && entry.sources?.length && entry.sources.every(s => data.sources.some(source => source.url === s.url))), key + " source mapping incomplete.");
    }
  }
  return { published, updated, edition: data.edition.number };
}

function checkThreatState(data, evidence, page, where) {
  const errors = validateRegister(evidence);
  assert(errors.length === 0, where + ' incident register: ' + errors.join('; '));
  const expected = threatPresentation(evidence, { now: evidence.assessedAt });
  assert(isDeepStrictEqual(data.threat, expected.threat), where + ' threat projection differs from the persistent register.');
  assert(isDeepStrictEqual(data.metrics[0], expected.metric), where + ' Threat Index differs from the persistent assessment.');
  assert(isDeepStrictEqual(data.metrics[4], expected.confidenceMetric), where + ' confidence differs from the persistent assessment.');
  const panel = page.match(/<!-- THREAT:START -->([\s\S]*?)<!-- THREAT:END -->/);
  assert(panel && panel[1] === renderThreatPanel(evidence, { now: evidence.assessedAt }), where + ' static threat panel differs from evidence.');
  const embedded = page.match(/<script type="application\/json" id="threat-register">([\s\S]*?)<\/script>/);
  assert(embedded && isDeepStrictEqual(JSON.parse(embedded[1]), evidence), where + ' cached assessment differs from the register.');
  assert(page.includes('<!-- BRIEF:START -->'+renderBrief(evidence,data.threat,'Last verified')+'<!-- BRIEF:END -->'),where+' assessment summary out of sync');
  const snapshot = evidence.history?.at(-1);
  assert(assessmentIdentity(evidence) === evidence.assessmentId, where + ' assessment identifier does not match the evidence.');
  assert(isDeepStrictEqual(snapshot, createAssessmentSnapshot(evidence, evidence.history?.at(-2)?.tier ?? null)), where + ' assessment history differs from the current evidence and decision.');
  assert(new Set(evidence.history.map(entry => entry.id)).size === evidence.history.length, where + ' duplicate assessment history identifiers.');
}

const approved = await readFile(new URL('../ai-safety/outlook-2027/index.html',import.meta.url),'utf8');
const digest = createHash('sha256').update(approved).digest('hex');
assert(digest==='b7b44e869769d1d17f8593de2d58be58e0364c692b23cc06281b4b1557b2a9fa','Approved Outlook changed');
const returnLink = approved.match(/<a href="([^"]+)" aria-label="Back to the AI Safety Observatory"[^>]*><img [^>]*><\/a>/)?.[1];
assert(returnLink==='../','Missing Observatory return link on the logo');
const baseline = checkEdition(local, "Repository", html);
checkThreatState(local, register, html, 'Repository');
console.log("Local AI Safety edition valid:", JSON.stringify(baseline));
if (mode === "local") process.exit(0);
assert(mode === "public", "Use local or public.");
const due = latestDueDate();
if (baseline.published < due) {
  console.error("Repository edition " + baseline.published + " is stale; expected " + due + " (Mon/Thu 06:00 Australia/Adelaide).");
  process.exit(3); // Stale before any HTTP request.
}
async function get(url) {
  const response = await fetch(url, { headers: { "cache-control": "no-cache" }, signal: AbortSignal.timeout(15000) });
  assert(response.ok, "Public URL failed (" + response.status + "): " + url);
  return response;
}
const url = new URL(publicUrl);
assert(url.protocol === "https:", "Public URL must use HTTPS.");
const remoteFeed = new URL("data/latest.json?gate=" + Date.now(), url);
const remoteHtml = new URL("?gate=" + Date.now(), url);
const remoteRegister = new URL('data/incident-register.json?gate=' + Date.now(), url);
const reportURL = new URL('outlook-2027/',url);
const [feedResponse, pageResponse, registerResponse, reportResponse] = await Promise.all([get(remoteFeed), get(remoteHtml), get(remoteRegister), get(reportURL)]);
// Compare the article bytes, excluding only the mirror's injected CDN challenge.
let report = await reportResponse.text();
if(url.hostname.endsWith('.chatgpt.site') && report!==approved) {
  report=report.replace(/<script>\(function\(\)(?=[^]*?\/cdn-cgi\/challenge-platform\/)(?:(?!<\/script>)[\s\S])*<\/script>\s*/,'');
}
assert(new URL(returnLink,reportResponse.url).href===new URL('./',url).href,'Outlook logo would return to the wrong Observatory');
assert(report===approved,'Public 2027 Outlook differs from approved report');
const remote = await feedResponse.json();
const page = await pageResponse.text();
const remoteEvidence = await registerResponse.json();
checkEdition(remote, "Public", page);
checkThreatState(remote, remoteEvidence, page, 'Public');
assert(isDeepStrictEqual(remoteEvidence, register), 'Public incident register differs from the reviewed repository register.');
assert(isDeepStrictEqual(remote, local), "Public JSON differs from the complete approved repository feed.");
assert(remote.edition.publishedAt === local.edition.publishedAt, "Public JSON date differs from approved repository feed.");
assert(remote.edition.number === local.edition.number, "Public JSON edition number differs from approved repository feed.");
assert(remote.lead.headline === local.lead.headline, "Public lead headline differs from approved repository feed.");
assert(page.includes('"datePublished": "' + baseline.published + '"'), "Public HTML metadata is out of sync.");
assert(page.includes(local.edition.displayDate), "Public HTML date fallback is out of sync.");
console.log('Verified DΩP Perspectives & Forecasts',verifyPerspectives(remote),reportURL.href,digest);
console.log("Adelaide incident review:", verifyReview(remoteEvidence));
console.log("PASS: public AI Safety edition " + baseline.edition + " (" + baseline.published + ") matches verified repository content.");
console.log("Note: this tests publication and internal anchor references, NOT external source uptime or a separate Sites mirror.");

