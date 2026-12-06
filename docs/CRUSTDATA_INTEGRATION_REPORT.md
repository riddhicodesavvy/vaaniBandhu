# Crustdata integration

P1 implements a server-only typed HTTP adapter in `server/sponsors/providers.ts`. It uses the documented company search API with Bearer authentication and API version `2025-11-01`. A bounded hybrid query supplies material/business description; supported filters supply country, city, company name, website and industry. Returned company data is evidence attributed to its source, not independent supplier verification.

One live verification returned HTTP 200 in approximately 2546 ms and reported 0.03 credits. The India/Chennai construction-material query returned Gsc Infra (`https://gscinfra.in/`). Its description claims cement/building-material distribution. This establishes one relevant result; it does not establish adequate coverage of small local suppliers across India. Sanitized evidence: `artifacts/p1/crustdata-initial-live.json`.

Olostep search complements sparse company discovery. Website claims retain URL, retrieval time, provider, excerpt and completeness. Missing price/contact data stays unavailable. Conflicting prices are suppressed with a warning; no ratings, stock, delivery or certifications are invented.

Routine regression uses fixtures. Transport covers authentication failures, quota/rate limits, timeout, malformed data, cache expiry, request deduplication and bounded budgets. No live calls are made by Docker recording/replay.

Reference: [official Crustdata documentation](https://docs.crustdata.com/).
