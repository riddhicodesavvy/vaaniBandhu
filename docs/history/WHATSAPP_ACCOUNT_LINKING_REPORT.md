# WhatsApp account-link maintenance

## Final verification — 4 December 2026, 06:11 IST

Both real phone ownership messages have been processed and **both permanent mappings are verified** in the stored active link records:

| Participant | Phone ending | Permanent account | Language | Correct Sunrise organization/site |
| --- | --- | --- | --- | --- |
| Ananya | 8621 | ananya@demo.com | English (`en`) | PASS |
| Kavya | 5758 | kavya@demo.com | Tamil (`ta`) | PASS |

Ananya's active link is `4bf52d3f-ea5c-4493-b00c-a4bc2c347606`; Kavya's is `6f2b57d5-d584-481c-9bfd-3c3cb099fffb`. Both point to the exact permanent user IDs and Sunrise organization/site documented below. The obsolete link remains revoked and no obsolete active binding remains for either phone. Meera/user/membership/profile/message hashes, prior audit records and configuration-preservation checks still pass. Evidence: ignored `.secrets/whatsapp-link-maintenance/verify-result.json`.

No more LINK commands are needed; the earlier commands below were preparation only and must not be reused. Account linking is complete. Outbound and AI remain disabled, the exact-job list remains empty, and no live voice test or paid API call has been performed. This confirms real incoming ownership-event processing; it does not establish outbound sending eligibility or multilingual delivery.

4 December 2026, Asia/Kolkata. Scoped maintenance only; no outbound messages or paid AI calls.

## Actual cause of the Meera login

The stored old contractor credentials are valid and authenticate Firebase UID `vb-demo-contractor` (`contractor@demo.vaanibandhu.invalid`). This same identity deliberately has two memberships in `scripts/seed-demo.ts`:

- Contractor **Meera Sen**, VaaniBandhu Fictional Construction → Riverbend Construction Site.
- Worker **Meera — other tenant worker**, Separate Tenant — Isolation Test → Isolated Demonstration Site.

The unscoped authenticated `/api/me` reproducibly selected the isolation worker membership first. Its WhatsApp status was correctly unlinked in that tenant. An explicitly scoped `/api/me` with the binding's Riverbend organization/site returned the real contractor and showed the active link. The cause is the selected/default workspace of a deliberately shared legacy identity, not bad credentials. Stale browser authentication is not needed to explain the behavior; the same result was reproduced with a fresh real sign-in. Browser inspection was stopped because the computer-use tool could not confidently identify Brave's current URL; the finding comes from authenticated API responses, database records and the seed implementation.

No default-workspace rule, identity mapping, password or Meera/isolation record was changed. Earlier instructions that assumed the old email always opened its contractor workspace were incomplete.

## Obsolete binding revoked

| Item | Verified value |
| --- | --- |
| Phone | Supplied contractor phone ending 8621 |
| Legacy Firebase identity | `vb-demo-contractor` |
| Legacy DB user | `a885121f-4693-4099-a534-76ae3d9edb94` |
| Owning organization | `2c5a8574-5224-4f88-a642-907e05ac5789` — VaaniBandhu Fictional Construction |
| Owning site | `d8670ce5-d245-4303-a76b-6e68e76fb364` — Riverbend Construction Site |
| Revoked link | `7552cb20-1a0a-4c91-bf43-2a0a69e51459` |
| Method | Normal stored email/password authentication; explicitly scoped `DELETE /api/whatsapp/link` |
| Revocation time | 4 December 2026, **06:06:57 IST** |
| Audit event | `whatsapp.unlinked`, ID `f155ae46-32cb-45ac-8806-e265c6470965` |
| Verification | Scoped API returned `linked:false`; stored link has `revoked_at`; no active obsolete binding remains for either supplied phone |

The initial safety check stopped on a display-name assumption; diagnosis established that the contractor is itself named Meera Sen. The final operation required the exact stored user, Firebase UID, contractor role, organization and site. No direct database identity reassignment was used.

## Permanent identities verified

Both accounts were authenticated through the supported Firebase email/password flow and resolved by the local authenticated API. The passwords supplied by the user match the private stored credentials; none were changed.

| Participant | Account | Firebase UID | Role / preferred language |
| --- | --- | --- | --- |
| Ananya | ananya@demo.com | `vb-manual-sunrise-contractor` | Contractor / English (`en`) |
| Kavya | kavya@demo.com | `vb-manual-sunrise-kavya` | Worker / Tamil (`ta`) |

Both resolve to **Sunrise Constructions · Fictional demonstration → Sunrise Courtyard Residential Project**, organization `e9f0bfe2-e905-4019-a0e0-07d6fd435b78`, site `eb54a087-045a-4f3b-af9c-a6204a1d167e`. Both supplied numbers remain locally allowlisted.

## Ownership-command preparation history

Fresh, separate commands were generated with each permanent identity's actual recently authenticated session and the exact permanent organization/site. They are stored only in ignored private files:

- `.secrets/whatsapp-link-maintenance/LINK_COMMANDS.md`
- `.secrets/whatsapp-link-maintenance/commands.json`

Send only the matching command from the designated phone, as an ordinary WhatsApp text message to **+1 555-173-7439**:

| Participant | Send from | Fresh command expiry |
| --- | --- | --- |
| Ananya | Phone ending 8621 | 4 December 2026, **06:17:44 IST** |
| Kavya | Phone ending 5758 | 4 December 2026, **06:17:48 IST** |

The commands were provided privately in the manual-action request. Their values are omitted from this tracked report. No message was sent and no inbound webhook was fabricated by the agent. If expired, request replacements; do not use earlier commands. A bot reply is not expected while outbound is disabled.

**Final linking has now passed the verification above.** `node scripts/maintain-whatsapp-links.mjs verify` checked exact phone/account mappings, permanent organization/site, expected languages, absence of obsolete active bindings and preservation checks after the user's real ownership messages. Challenge generation alone was not treated as successful linking.

## Preservation evidence

Before/after hashes matched for Meera's profiles, users, memberships, contractor profiles and historical task messages. Every prior audit record in the scoped snapshot remains byte-for-byte present; the unlink added its own audit event. The old account and revoked link history were retained. Private before/after evidence is under `.secrets/whatsapp-link-maintenance/`.

The entire `.env` and owned webhook runtime metadata matched their pre-operation fingerprints. The existing public callback returned health HTTP 200. No tunnel recreation or Meta configuration write occurred. Current gates remain:

```text
WHATSAPP_OUTBOUND_ENABLED=false
WHATSAPP_AI_ENABLED=false
WHATSAPP_APPROVED_OUTBOX_IDS=
```

Groq/Sarvam/Crustdata/Olostep calls: **0**. Outbound WhatsApp messages: **0**. No password reset, payment setup, app deployment, unrelated account changes or live voice-message testing occurred.

The only new maintenance implementation is `scripts/maintain-whatsapp-links.mjs`; it uses read-only inspection queries and existing authenticated application endpoints for the authorized unlink/challenge creation. It refuses incorrect owners, permanent-identity unlink attempts or changed safety gates. No application source, schema, RLS or identity-mapping correction was needed.
