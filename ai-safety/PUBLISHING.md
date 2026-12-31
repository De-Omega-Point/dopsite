# AI Safety publishing runbook

This is the existing edition workflow, not a new schedule. The GitHub Actions publication gate validates content and observes the public result; it does **not** research, generate or publish an edition. A successful scheduled validator does not prove a future content-publishing run will succeed. Main-branch publication pushes also run the gate, which waits and retries while GitHub Pages updates, then checks the actual public HTML and feed. This does not depend on a separate Pages completion event.

## Prepare one canonical edition

1. Recover the previous verified edition and the approved versioned methodology. Preserve its JSON, static HTML and assets under a dated archive before replacement. Archived HTML must not use a base URL that redirects same-document fragments to the current edition. Use explicit relative asset paths and retain local fragments. Archived HTML must not fetch `data/latest.json` or run the current edition loader. Keep a rollback commit/reference.
2. Review dated evidence, source independence, claim-to-source mapping, quotes, uncertainties and all required outputs. Do not invent missing news, indices, source links or incident ratings. Use the approved five-level response method documented in `THREAT-METHODOLOGY.md`. The separate persistent `data/incident-register.json` determines the response level, confidence and coverage; edition-only evidence cannot reset it. Other indices remain qualitative where no validated numerical method exists.
3. Update `ai-safety/data/latest.json` as the canonical editorial object. Preserve the separately reviewed incident register and its assessment history. Include roboticsAssessment, humanAgencyTracker, source IDs, report sourceIds, voices/incidents, investigativeSummary and methodology disclosure. Record manifest status honestly for each destination. A recovery edition retains `scheduledFor` separately from its **actual** Australia/Adelaide publication date. Never backdate a missed publication. Confirm the final timestamp immediately before release.
4. Update the supported HTML template when new fields/sections are required. Remove obsolete optional bindings rather than silently retaining previous text. Every field used by a binding must exist. Maintain logo, navigation, accessibility and historical assets. Current decorative art must not contain old scores or dates.

## Synchronise and validate

From repository root:

    node scripts/sync-ai-safety.mjs
    node --test tests/ai-safety-publication.test.mjs
    node scripts/verify-ai-safety.mjs local

Equivalent focused check: `npm run test:ai-safety`.

The sync script validates the persistent incident register, preserves its assessment history, projects its derived threat/confidence fields into the editorial feed, and updates the matching static panel and cached register. It also updates bound static text, source row count, structured dates/headline, editorial sections, citations, robotics and agency panels. It does not verify sources, infer content, or fix arbitrary unbound template copy. Review the entire diff and all visible statements. Inspect primary metadata, styles, source imagery and archive links.

Also run the repository's applicable full build/test/lint commands when the complete checkout and dependencies are available. Record separately any checks blocked by environment limitations. Do not relabel a partial focused pass as a full build pass.

Use the supported browser tool to inspect desktop and mobile layouts, keyboard/focus paths, card anchors, source links, panels, matching active tier and explicit CURRENT/LAST VERIFIED state, including unavailable and overdue reviews, image integrity, repeated rendering and the frozen archive. Test no-JavaScript fallback where supported. Do not claim accessibility conformance from unit tests alone.

## Publish only through the existing authorised destinations

Use a staging/development branch and review before the normal authorised GitHub/public-route release and existing Sites mirror. Confirm authorisation for each external write; this runbook itself grants no permission. Do not introduce another publishing schedule or duplicate issue workflow.

Verify the expected remote commit and deployment, then run:

    node scripts/verify-ai-safety.mjs public

The command uses `public`, not `--public`. It checks the expected Monday/Thursday06:00 Adelaide freshness without rolling forward old dates, the **actual remote HTML**, and equality of the **entire remote feed** with the approved local feed. It also checks metadata, bound fields, source rows, report citations and rendered editorial/assessment blocks.

For the verified mirror's actual URL, using the same canonical checkout:

    AI_SAFETY_PUBLIC_URL='https://VERIFIED-MIRROR-URL/' node scripts/verify-ai-safety.mjs public

Replace the example with the confirmed existing mirror URL. Mirror layout must expose `data/latest.json` relative to its root. Do not invent a URL or treat a preview as production. Both HTML and feed must represent the same edition, manifest and methodology status. Check rendered production results and assets on both destinations separately.

## Report, recover and continue

Only report full publication after primary and mirror are independently verified. Distinguish research, visual assets, primary publication, mirror publication and scheduled-workflow verification statuses. A Git push, local test, preview or successful validator alone is not complete publication.

On failure preserve the last verified edition and record the exact action, destination, error, known outcome, completed steps and next required check. Do not blindly retry an uncertain write or bypass a denial. Roll back through the normal authorised path if the new release is broken and restoration is permitted. Reverify after any change. A current missing-edition alert may close after the live page and feed are verified. Do not claim future scheduled content publishing is repaired until the actual subsequent content-publishing run succeeds.

## Durable handoff and independent receipts

Before ending a research run, save a portable release outside the checkout:

    node scripts/prepare-ai-safety-release.mjs /tmp/edition-N-release

The output directory must not already exist. It includes the exact validated `site/`
payload (including frozen archives/assets) and a SHA-256 inventory manifest. Save
this release as a retrievable artifact and record its identity in the run result;
a chat response alone is not a durable publishing handoff. A dirty-source flag
must be reconciled to the final pushed commit before release. This preparation
command does not research, approve, upload, push or deploy anything.

Publish `site/` unchanged to the existing GitHub `/ai-safety/` route and the
existing Sites mirror root. Preserve each platform's own hosting configuration.
On an interrupted run, recover the artifact, compare the inventory and current
remote state, and continue only the missing destination. Never regenerate or
renumber an edition just because one destination failed. Preserve the previous
verified release until the replacement passes local validation.

After deployments, run the independent two-destination check:

    AI_SAFETY_MIRROR_URL='https://dop-ai-safety-observatory.sammielee.chatgpt.site/' \
    AI_SAFETY_RECEIPT_PATH=/tmp/edition-N-receipt.json \
    node scripts/verify-ai-safety-destinations.mjs

This checks each destination even when the other fails. The receipt records
separate results tied to the canonical feed hash. CI retains the receipt and
must not close the missing-edition alert until **both** pass. A 403/timeout means
verification failed, not proof the site is down. Do not add private bypass tokens
to public CI or equate an authenticated read with public visitor acceptance.

### Remaining automation boundary

GitHub's existing workflow is a validator, not a content publisher. Sites mirror
publication currently requires its supported authenticated save/deploy flow;
no unattended CI publisher credential/API has been established here. The scheduled
research executor must possess the publishing tools, persist the handoff artifact,
publish both destinations, retain each deployment result, and deliver any exact
blocker. This bundle and receipt tooling reduce loss and false-success reporting,
but do not prove that the next unattended research-to-publication run will succeed.
Do not call the permanent repair complete until that actual scheduled run succeeds.

## Persistent threat assessment

The agreed public scale remains 1–5. `data/incident-register.json` is the evidence authority; `latest.json` carries derived compatibility fields, not an independent rating. Run `npm run test:threat` and `npm run test:ai-safety` after changes. The synchroniser uses the previous published history entry as the downgrade baseline, so removing a driver cannot silently lower the level. Supply genuine resolution/reassessment evidence and a downgrade review. No new reporting or source fetch automatically renews an assessment.

The browser revalidates the saved assessment and editorial feed once per visit, while rendering cached evidence on failure. Local profiles, notes and action completion stay on the visitor’s device and cannot change the public assessment. Publish the entire `ai-safety/` directory to both existing destinations; the publication gate checks the register as well as the edition and HTML. A successful data download is distinct from evidence review.

### Incident review every Monday and Thursday at 06:00 Australia/Adelaide

Check the assessment independently even when the edition is already published. For each due window search for new evidence and revisit existing records from ACSC, NHTSA, Singapore SPF/CSA and Google/Alphabet. Screen AIID and OECD AIM for new leads and overlap. Run `node scripts/collect-threat-signals.mjs --products 'Gemini,Waymo,Ollama,MLflow,PyTorch,vLLM'` against live KEV. Review source health, catalogue version and digest and inspect candidate relevance. Never treat a product name as proof of exposure. Record actual successful checks, URLs, source IDs, timestamps, findings and uncertainty. Deduplicate by event and lineage. Apply THREAT-METHODOLOGY.md and keep unresolved claims separate.

Update the register and report together, including every incident's review and the next Adelaide checkpoint. Preserve prior history. Run `node scripts/sync-ai-safety.mjs`, `node scripts/threat-coverage.mjs` and local tests before release. An unchanged level still requires fresh evidence. A failed check cannot renew full coverage. Retry or report the gap and preserve the last verified assessment. After both deployments run the two-destination verifier. It checks the full live register and embedded report against the release and rejects missing or out-of-window reviews. Retain the receipt and alert on either failure.

### Compact Observatory layout

Keep the lead and dated summary, disclosure rows, interactive assessment, human agency tools, anchors and sources on both sites. The summary and full panel share one register. Run sync after updating the edition and evidence. Preserve BRIEF, THREAT, ASSESSMENTS, REPORT-SOURCES and EDITORIAL markers when archiving or editing. Update the continuity paragraph and archive links each edition. Confirm the lead opens, each dated robotics entry expands with sources, and the summary matches the full panel including freshness on desktop and mobile. Preserve the absolute company link on the mirror.

### DΩP Perspectives & Forecasts

For each Monday and Thursday slot refresh latest.json perspectives independently of the incident assessment. Set edition to the real edition number and reviewedAt to the actual time after evidence review, no later than edition.lastUpdatedAt. Write an original headline and analysis. Include a nonempty forecasts list. Each item needs title, horizon, confidence, forecast, signal, review and sourceIds mapped to the evidence ledger. Check earlier predictions against new reporting, distinguish fact from judgement and record unchanged, revised or resolved calls with reasons. Do not manufacture changes or redate stale analysis. Preserve previous editions and the approved outlook-2027/index.html snapshot. Keep the #perspectives link and section on both destinations, with the report link relative to each site. Run sync, local verification, tests and independent public verification. The public checks compare the section to the feed and the report to its approved digest.
