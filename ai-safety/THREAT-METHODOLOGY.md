# Threat levels: evidence and response methodology

**Version:** `dop-threat-v1` · **Status:** pilot · **Scope:** Monitored global AI incidents.

The five levels describe the response warranted by the evidence in this limited register. They are ordinal categories, not probabilities, an official national warning, a global incident-prevalence estimate or a finding that a visitor's systems are compromised. The published level, its drivers, uncertainty, coverage and review deadline must travel together.

The incident register is separate from `latest.json`: the edition remains editorial content and the register preserves evidence, status and actions across editions. The supported model computes the level from register fields; publishing does not authorise an AI system to invent a number.

## Five levels

| Level | Meaning in this pilot | Decision rule |
| --- | --- | --- |
| **1 · Minimal** | No qualifying unresolved concern identified within adequately checked scope | Sufficient healthy coverage, with no qualifying unresolved incident or pending material concern. Missing evidence is never a shortcut to this level. |
| **2 · Low** | Limited verified concern | A qualifying verified record with limited severity. |
| **3 · Moderate** | Material verified pressure requiring checks and preparation | A qualifying verified record with material, severe or critical severity, before any separately approved high-tier escalation. |
| **4 · High** | Significant operational risk in the monitored scope | Severe or critical severity, confirmed scope relevance, and multiple-organisation, cross-sector or widespread breadth, plus a recorded review explicitly approving tier 4 or higher. |
| **5 · Critical** | Widespread severe risk in the monitored scope | Critical severity, widespread breadth and confirmed scope relevance, plus a recorded review explicitly approving tier 5. |

Use the highest qualifying level, not an average of unrelated domains. A potentially severe record with uncertain evidence stays visible in an urgent review queue and does not silently increase the headline. A proposed tier 4/5 lacking the required approval also remains visible for review; its verified material evidence can still support tier 3. Keep confidence separate from severity: uncertainty does not make a possible consequence harmless.

The pilot's seeded tier-3 driver is the cited ACSC advisory, classified as verified, material and relevant to AI misuse. That classification is De-Omega-Point's explicit inference. The Waymo record is an unresolved evidence-review item and does not drive the headline. No named human approval has been recorded for either record.

## What evidence fields mean

- **Verified** means the cited primary evidence supports the bounded claim used in the assessment. It does not promise that every underlying fact has been independently investigated.
- **Confidence** records the limitations of the claim and classification. Source authority, independence and coverage matter; several copied articles do not create several confirmations.
- **Relevance** is relevance to the stated monitoring scope. Relevance to a visitor's own systems requires an asset/use-case match and must not be inferred from the global view.
- **Severity and breadth** are stated classification judgements. A hazard may warrant urgent review because of its possible consequences without proving those consequences occurred.
- **Source publication, occurrence, discovery and review dates** are distinct. Unknown occurrence dates remain unknown. Date-only publication values do not imply an exact publication time.

The initial register contained two records: an agency-reported campaign pattern and a regulator inquiry. It is a small pilot sample, not a census. Robotics and human-agency coverage are incomplete. Laws, policy changes, product announcements and design reviews belong in editorial context unless there is a separately evidenced incident or hazard.

## Source health and freshness

At initial preparation, the ACSC advisory and NHTSA inquiry document were checked in this research session. The AI Incident Database, OECD monitor and CISA KEV are listed as prospective discovery/enrichment sources and are **not connected**. No automated collection or continuous monitoring is claimed.

`coverage.expectedSources` counts the named source families in the register at each review; `checkedSources` counts those actually checked. Their ratio is not a global coverage percentage. Partial coverage can support a qualified level 3 when positive evidence exists; it cannot establish that no threat exists. A failed fetch is an outage of evidence collection, not evidence of safety.

`reviewDue` is the explicit freshness boundary. The initial checkpoint is **Monday 14 December 2026, 06:00 Australia/Adelaide**, aligned to the existing edition cadence. This field creates no job and promises no unattended publication. Once overdue, preserve the last defensible assessment with a prominent stale/review-required state. Do not reset its timestamp merely by rebuilding the page.

An old publication is not automatically resolved. Expiry of a review deadline affects confidence in currency; it does not erase an unresolved record or reduce the level by itself.

## Efficient evidence workflow

1. **Retrieve within supported access terms.** Save source URLs, source-native identifiers, lineage, publication dates and the real retrieval time. Prefer documented exports/APIs where implemented; use an honest manual review state otherwise.
2. **Normalise and deduplicate.** Keep one event or pattern record and attach genuinely distinct evidence. Use incident/recall/CVE identifiers, entities and event dates first. A reprint, an upstream database and a derivative analysis may share one lineage. Do not add their counts.
3. **Classify transparently.** Separate incidents, advisories and hazards. Record knowns, unknowns, use-case tags, scope relevance and reasons. An assistant may propose extraction and classification; required approval cannot be fabricated.
4. **Compute and explain.** Apply the versioned rules. Display the driver records, confidence, scope, source health and next review. Keep high-consequence uncertain items visible.
5. **Give useful actions.** Each suggestion has a stable ID, responsible role and verification requirement. Roles are suggestions, not assigned people or completed work. Match actions to the visitor's actual use case.
6. **Recheck and retain history.** Attach new evidence to the original record, preserve prior assessments and recompute only after material changes or a real evidence review. Reuse the same reviewed data for the dashboard and edition rather than researching independently in each output.

No ingestion loop is implemented by this methodology document. When connectors are added, cache unchanged responses, use incremental updates, bound retries and surface failures. Connectors must prove their last successful retrieval rather than show a decorative “live” indicator.

## Resolution, downgrade and corrections

Resolution or retraction must identify the evidence, review time, reviewer and reason. A lower assessment must survive recomputation against the remaining unresolved records. A lack of new reporting, a source outage, a completed local action or an edition rollover is not proof of resolution.

For tier 4/5, the record must include a real review approving the tier. Preserve that review with its evidence version; changed supporting evidence requires reassessment. Keep pending high-tier concerns visible while approval is missing. Never invent a reviewer name or backdate review activity.

An operator's action checklist records their own response. It cannot change the public evidence state. A correction should identify the disputed claim, replacement evidence and affected record; preserve the earlier revision for audit. Intervention, manual fallback and recovery checks should remain visible alongside the actions.

## Access and reuse

Keep concise original summaries and attribution links, not copies of full articles. The AI Incident Database offers weekly snapshots, while its current read API requires a logged-in account. Its data licence covers specified collections and excludes report text; check the applicable terms before integrating or distributing data. MIT's AI Incident Tracker uses AIID data, so those two services are not independent corroboration. CISA KEV supplies vulnerability evidence and must not be relabelled as a global AI-risk score.

## 31 December 2026 review

The pilot retained Level 3 with moderate confidence. Three records support a material response. The Australian and Singapore advisories document AI-enabled misuse. Google reported code theft in a test environment. Neither the number of records nor the number of news articles establishes severe, widespread consequences. Google and Alphabet count as one source family. No escalation approval was recorded.

The school-bus remedy inquiry RQ26006 stays on the urgent evidence list. The [separate recall 26E087](https://static.nhtsa.gov/odi/rcl/2026/RCAK-26E087-9613.pdf) concerns hand gestures. It does not establish the outcome of RQ26006. The workplace robotics guidance and the service restoration report are context. The desktop privacy report still requires primary evidence for classification.

The initial 31 December review checked four families. The follow-up sampled all seven, including [AIID 1300](https://incidentdatabase.ai/cite/1300/), [OECD coverage](https://oecd.ai/en/incidents/2025-10-21-06e5), [another OECD lead](https://oecd.ai/en/incidents/2026-12-24-933a) and a CISA KEV watchlist check. Coverage counts families checked in the review window. It cannot measure completeness or independent corroboration. These checks run on demand during reviews.

## Primary references

- [Singapore joint advisory](https://www.police.gov.sg/media-hub/news/2026/12/20261227_joint_advisory_by_the_singapore_police_force_spf_and_the_cyber_security_agency_of_singapore_csa_on_investigations_into_the_cyberattacks_in_singapore_including_the_use_of_agentic_offensive_frameworks_such_as_artex)
- [Google disclosure](https://blog.google/innovation-and-ai/technology/safety-security/unauthorized-exfiltration-testing-environment/) and [Alphabet filing](https://www.sec.gov/Archives/edgar/data/1652044/000165204426000091/goog-20261224.htm)

- [ASD's ACSC: AI-enabled offensive security advisory](https://www.cyber.gov.au/advisory/recent-experiences-of-ai-enabled-offensive-security-tools)
- [NHTSA: RQ26006 opening record](https://static.nhtsa.gov/odi/inv/2026/INOA-RQ26006-19477.pdf)
- [AI Incident Database snapshots](https://incidentdatabase.ai/research/snapshots/), [API guidance](https://github.com/responsible-ai-collaborative/aiid), [data licence](https://incidentdatabase.ai/terms-of-use/)
- [OECD incidents and hazards methodology](https://oecd.ai/en/incidents-methodology)
- [MIT AI Incident Tracker: provenance and limitations](https://airisk.mit.edu/ai-incident-tracker)
- [CISA's official KEV data repository](https://github.com/cisagov/kev-data)

These references support the evidence and source handling. The five-level mapping is this project's pilot rule set, not a rating issued or endorsed by any source organisation.

## Implemented collection command

A bounded CISA KEV collector is available through `npm run collect:threat-signals -- --products "Ollama,MLflow,PyTorch,vLLM"`. These names are an example watchlist, not a claim about deployed products. Supply your own explicit product list. The default command uses only tools in reviewed verified records; with no such list it skips retrieval and reports missing exposure information.

The command saves a candidate review queue, conditional-request cache and source-health record under the ignored `work/threat-signals/` directory. It preserves the queue and last success on failure, processes changed records once, and separates offline fixtures from actual network retrieval. A vulnerability match is pending review and never changes the public incident register, level or publication date. This is an implemented collector command, not an activated background schedule or a claim that all proposed sources are connected.
