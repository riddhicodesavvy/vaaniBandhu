# Permanent demonstration accounts

The same eight existing Firebase identities now belong to the permanent fictional Sunrise Constructions environment. IDs, credentials and approved memberships were preserved. Passwords appear only in ignored `.secrets/PERMANENT_DEMO_ACCOUNTS.md`, `.secrets/manual-demo-accounts.json` and the private login handover. Do not ship these files.

| Name | Email | Role/detail | Preferred language |
| --- | --- | --- | --- |
| Ananya | ananya@demo.com | Contractor | English |
| Rahul Sharma | rahul1@demo.com | Worker / Painter | English |
| Rahul Kumar | rahul2@demo.com | Worker / Electrician | Hindi |
| Bijoy | bijoy@demo.com | Worker / Mason | Bengali |
| Kavya | kavya@demo.com | Worker / Carpenter | Tamil |
| Lotus Care Hospital | lotus@demo.com | Simulated facility | English |
| Riverside Medical Centre | riverside@demo.com | Simulated facility | English |
| Eastgate Clinic | eastgate@demo.com | Simulated facility | English |

Use `npm.cmd run demo:copy-password -- contractor` to copy a password privately; replace the key with rahul-painter, rahul-electrician, bijoy, kavya, lotus, riverside or eastgate. Sign in at http://127.0.0.1:5173/. Presets fill email/language only, with no impersonation or authentication bypass. Both Rahul surnames/trades are shown; ambiguous Rahul commands must clarify.

Predictable credentials work only in explicitly opted-in direct local development. Production/hosted environments, public hosts/origins, forwarded requests and non-loopback peers are denied. Older demo/audit cohorts remain outside this environment as historical engineering fixtures.

See MANUAL_DEMO_TESTING_GUIDE.md for the role-by-role route and PERMANENT_DEMO_ENVIRONMENT.md for seed/reset behavior. Repeated seed preserves manual changes; confirmed reset prepares a fresh scenario. No live password check was performed in this preparation.
