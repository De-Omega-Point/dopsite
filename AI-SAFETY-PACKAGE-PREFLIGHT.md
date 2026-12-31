# AI Safety Engine handoff

Use the checker from the production branch. Keep editorial material outside public build directories.

1. Reopen the private editorial packet. Verify the real editorial and visual reviews before recording either as passed. Its release-manifest.json must specify numeric edition, a relative feed filename, review.editorial and review.visualBrand equal to passed, and an artifacts array. Each entry has a role, relative file and lowercase sha256. Provide distinct report, linkedinArticle, banner and infographic files, exactly one of whitePaper or researchContinuity, and podcastSynthesis on Adelaide Thursdays. Both images must be PNGs. The header check does not establish correct branding.
2. Run npm run test:ai-safety-package and node scripts/check-ai-safety-package.mjs /path/to/editorial/release-manifest.json. Report missing deliverables rather than inventing attestations.
3. Follow ai-safety/PUBLISHING.md to synchronise, validate and prepare the public payload. Compare the editorial website.html and canonical feed with the prepared site using node scripts/check-ai-safety-handoff.mjs /path/to/editorial /path/to/prepared EDITION SCHEDULED_FOR. Use the original scheduled occurrence with its zone offset. A handoff pass does not publish anything.
4. Publish through the two authorised destinations. Run scripts/verify-ai-safety-destinations.mjs with the mirror URL as documented. Save both receipts and deployment IDs. Keep a website-only recovery separate from completion of the full editorial packet.
