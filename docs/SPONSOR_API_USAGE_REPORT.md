# Sponsor API usage

| Provider | Actual initial live result | Reported usage |
| --- | --- | --- |
| Crustdata | HTTP 200, one relevant Chennai company | 0.03 credits |
| Olostep | Initial scrape timed out; one separately authorized diagnostic scrape later returned HTTP 200 in 2681 ms | Diagnostic response reported 1 credit; original timeout consumption remains unknown |
| Groq | Docker tests use fictional provider responses | No live calls from Docker tests |
| Sarvam | Live synthesis deferred and disabled in Docker | No Docker synthesis calls |
| Telegram | Real outbound disabled | No Docker outbound messages |

Default server limits are eight requests per provider/site/day, five combined requests per research operation, three candidate companies and two researched websites. Successful results cache for six hours by default. Concurrent equivalent requests share a lease. No automatic retries consume additional credits. PostgreSQL records request hashes, outcomes, latency and reported credits without credentials. These daily limits are site-scoped through RLS, not an account-wide billing cap.

The isolated Docker fixture overrides limits only for local mock traffic. It does not mount `.env` or use real API keys. Routine regression and Keploy capture/replay must use sanitized provider fixtures. No paid billing was enabled.

The current P1 continuation made no additional Crustdata discovery call because authentication and one relevant India result were already verified. It made exactly one new Olostep scrape. Actual Olostep response data now serves offline contract tests; routine tests do not repeat the request.
