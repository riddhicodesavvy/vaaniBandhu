# P0 UI/UX acceptance

29 November 2026. Isolated fictional audit accounts and records; real Telegram outbound disabled. No P1, paid service, production number registration, deployment or real emergency dispatch. Local evidence under `artifacts/p0-audit/` is intentionally not a public credential bundle.

Browser automation used local Chromium. Roles: worker, contractor, hospital. Locales: English, Hindi, Bengali, Tamil. Home widths: 320, 360, 375, 390, 430, tablet and desktop.

Home measurements: 84. Recorded axe violation entries: 0. Incomplete/manual-review entries: 24. ui-measurements.json retains measurement and scan data; axe-browser-results.json retains runner outcome. Zero recorded violations is not WCAG certification; incomplete rules need review. Maximum-length 120-character name was exercised at five phone widths and restored afterward.

| Run | Expected passes | Unexpected | Skipped | Flaky |
| --- | --- | --- | --- | --- |
| baseline-contractor-browser.json | 1 | 0 | 0 | 0 |
| baseline-browser-faults.json | 3 | 1 | 0 | 0 |
| final-browser.json | 16 | 3 | 0 | 0 |
| remediation-browser-faults.json | 4 | 0 | 0 | 0 |
| axe-browser-results.json | 1 | 0 | 0 | 0 |
| long-name-browser-results.json | 1 | 0 | 0 | 0 |
| final-recording-playback-faults.json | 2 | 0 | 0 | 0 |
| final-voice-browser.json | 1 | 2 | 0 | 0 |
| final-shared-journey.json | 2 | 1 | 0 | 0 |
| final-recovery-browser.json | 1 | 0 | 0 | 0 |
| final-continuity-browser.json | 1 | 1 | 0 | 0 |
| final-hindi-browser.json | 0 | 1 | 0 | 0 |

Earlier failed aggregates remain failures; subsequent focused runs show only the scenarios actually rerun. Screenshots are actual renders in screenshots/ and browser/screenshots/. screenshot-manifest.json lists 210 PNGs, including preserved baseline/prior-V2 images; this is not 210 newly unique acceptance views. Evidence includes three role homes/Accounts, duplicate-worker clarification, exact preview, completion, worker task detail, safety explanation and simulated handover at phone/desktop sizes. Native-language screens were rendered, but no native-speaker usability validation was performed.

## Fault and interaction coverage

Controlled tests cover provider errors/manual text fallback, network deadline, unavailable bootstrap configuration, microphone denial, bounded 30-second capture, cancelled recording track cleanup, blocked autoplay and explicit replay. Sequential mode records after actual playback completion, with a quiet interval. It is turn-taking, not full duplex. Real-provider synthetic microphone journeys additionally assert stopped tracks and actual audio playback.

Known navigation/semantic limit: worker contractor-profile request cannot expose a profile not allowed by current RLS; response says unavailable and directs to a linked question. This is truthful but not full natural-language contractor-directory acceptance.

Physical Android/iOS, mobile browser suspension/backgrounding, actual headphones/echo, assistive technology user testing and construction-site audio remain NOT RUN. All page/record/confirmation combinations at every viewport were not re-exercised in this audit; prior contextual measurements are separate earlier evidence. Web Interface Guidelines were consulted for accessibility review, not used as a substitute for observed results.

