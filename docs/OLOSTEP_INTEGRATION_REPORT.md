# Olostep integration and live resolution

30 November 2026: **the live scrape blocker is resolved**. One newly authorized diagnostic scrape returned HTTP 200, accepted authentication, usable markdown, and `credits_consumed: 1` in 2681 ms.

## Diagnosis

The original probe ended at its 30-second client deadline with `TimeoutError` and no HTTP status. It established neither an authentication failure nor quota exhaustion. Its historical upstream/network cause cannot be recovered from that evidence alone.

The new investigation checked the official authentication and scrape contracts, the server-only `.env` entry (present, trimmed, defined once), DNS and a verified TLS connection. No credential change was necessary. Exactly one POST to `https://api.olostep.com/v1/scrapes` used the existing server-side Bearer key, JSON content type, and this body:

```json
{"url_to_scrape":"https://example.com","formats":["markdown"]}
```

Sanitized result:

```json
{
  "httpStatus": 200,
  "authentication": "accepted",
  "creditsUsed": 1,
  "latencyMs": 2681,
  "response": {
    "object": "scrape",
    "url": "https://example.com",
    "result": {
      "markdown_content": "This domain is for use in documentation examples without needing permission. ...",
# Retired transport reference; see docs/TELEGRAM_DEMO_GUIDE.md.
      "size_exceeded": false
    },
    "credits_consumed": 1
  }
}
```

This rules out a persistent invalid key, invalid schema/endpoint, exhausted quota or unreachable provider at probe time. It does not establish why the earlier request timed out. No retry loop, billing change, key exposure or second diagnostic scrape was used. `scripts/p1/diagnose-olostep.mjs` refuses to repeat a recorded attempt. Complete sanitized evidence: `artifacts/p1/olostep-resolution-live.json`; the original uncertain result remains intact.

## Implementation and verification boundaries

`server/sponsors/providers.ts` supports scrape, search, answer, resource lookup and retrieve-id content through a bounded server HTTP transport. The wrapper centralizes budgets, cache, timeouts and safe errors rather than adding a sponsor SDK. Batch is omitted for a two-website research bound. Resource lookup supports caller-bounded polling, not an unbounded background loop.

Stringified JSON, top-level NOT_FOUND, missing fields, hosted content, retrieve IDs, size-exceeded responses, malformed bodies, authentication/quota/rate errors and timeouts are fixture-tested. Nested NOT_FOUND strings remain source data; unavailable extracted facts remain null. Safe errors now distinguish connectivity/TLS failures from timeouts. Both remain uncertain for charging purposes and are not automatically retried.

The actual sanitized HTTP 200 body is replayed through the adapter in an offline contract test. Inline markdown avoids another hosted download. Provider-returned target URLs, including the observed top-level `url`, are validated. Public HTTPS/DNS checks, exact hosted-response host, pinned download DNS, no redirects/credential forwarding, and response caps protect evidence retrieval. Website instructions remain inert data.

**Live verified:** one example.com scrape and authentication. **Fixture tested:** search/answers/retrieve, error branches and supplier research. **Not live verified:** Olostep discovery coverage or an entire real supplier comparison. No prices, delivery, stock, certifications or supplier verification are inferred from example.com.

References: [authentication](https://docs.olostep.com/get-started/authentication), [scrape contract](https://docs.olostep.com/api-reference/scrapes/create.md), [documentation index](https://docs.olostep.com/llms.txt).
