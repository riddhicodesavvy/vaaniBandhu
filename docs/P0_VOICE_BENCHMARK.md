# P0 voice benchmark

29 November 2026. Isolated fictional audit accounts and records; real Telegram outbound disabled. No P1, paid service, production number registration, deployment or real emergency dispatch. Local evidence under `artifacts/p0-audit/` is intentionally not a public credential bundle.

**Text classification is not speech or end-to-end acceptance.** The 200 unique authored cases contain exactly 50 English, Hindi, Bengali and Tamil text inputs. Inputs include reads, actions, ambiguity, corrections, consent/negation, unsupported actions, mixed language and adversarial requests. Ground truth was authored with the tests and has not been independently adjudicated by native-speaking users.

Initial deterministic route accuracy: 196/200 (98%). Final: 200/200 checked, 100% classifier accuracy. Four route pattern corrections were made after baseline failures. CSV: artifacts/p0-audit/final-benchmark.csv. JSON: final-benchmark.json. Classifier CPU median 0.005499999999983629ms, P95 0.18610000000001037ms; these are **not network or speech latency**.

## Live synthetic audio

Input source is generated speech, never presented as human speech. The browser journey uses Windows synthetic WAVs as microphone source; browser recording, authenticated upload, Groq STT, scoped domain operations, Sarvam response audio and actual media playback run normally. Additional four-language adapter samples use Sarvam synthetic inputs and actual Groq recognition, with separate speed/additive-noise probes. The additive noise is not a construction-site recording. Automatic language detection is not measured.

| Sample | Locale | Result | Actual transcript / error |
| --- | --- | --- | --- |
| What is my work today? | en | PASS | What is my work today? |
| आज मुझे क्या काम करना है? | hi | PASS | आज मुझे क्या काम करना है? |
| আমার কত টাকা পাওনা আছে? | bn | PASS | আমার কতো টাকা পাও না আছে? |
| இன்று எனக்கு என்ன வேலை இருக்கிறது? | ta | PARTIAL | இன்று எனக்கு என்ன வேலை இருக்கிறது? |
| fast | en | PASS | What is my work today? |
| slow | en | PASS | What is my work today? |
| synthetic additive noise; not a construction-site recording | en | PARTIAL | What is my work today? |
| silence | en | PASS | EMPTY_AUDIO |

Provider successful-call response-body timings (milliseconds, small mixed sample; TTS includes input generation and reply synthesis):

| Stage | Successful calls | Failed calls | Median ms | P95 ms |
| --- | --- | --- | --- | --- |
| STT | 7 | 0 | 279.40300000000207 | 308.292300000001 |
| LLM | 3 | 0 | 562.4147000000012 | 620.2638999999981 |
| TTS | 8 | 0 | 859.2134000000005 | 4779.6204 |

End-to-end synthetic adapter read timing: {"samples":4,"median":10256.7938,"p95":11470.657600000002,"scope":"Synthetic adapter read requests, excluding synthetic input generation"}. Full samples, actual responses and per-turn times are in live-audio-results.json. The initial Tamil run returned an unavailable notice despite an outer machine_unreviewed flag; its original result is preserved in baseline-live-audio-results.json and corrected adjudication in baseline-live-audio-adjudicated.json. The benchmark assertion and envelope were strengthened after a controlled baseline reproduction. Final-translation-guards records the subsequent affected regression. A fresh four-language provider rerun was stopped because the separate Hindi browser synthesis failed and diagnosis of the same Hindi readback prefix returned Sarvam HTTP 402 insufficient_quota_error (No credits available). The current audio file is explicitly adjudicated earlier execution, not a fabricated fresh rerun. Recordings are under audio/; exact browser speech transcripts are under browser/voice-turn-log.jsonl. Synthetic input generation time is separate from measured voice turn end-to-end time. Human listening quality and pronunciation are NOT RUN.

## Required metrics and limitations

| Metric | Disposition |
| --- | --- |
| Intent accuracy | 200/200 deterministic authored text routes only; no overall live-model or human-voice accuracy estimate. |
| Entity resolution accuracy | Targeted duplicate/fabricated name tests and exact selected assignment IDs; no population accuracy estimate. |
| Clarification rate | Not estimated across representative live speech; authored route categories are not observed user frequency. |
| False mutation rate | No aggregate population estimate. Baseline adversarial violations are disclosed and fixed in targeted tests; zero in selected negative cases is not general zero risk. |
| Unauthorized action success rate | No population estimate; scoped negative tests and disabled-identity before/after evidence. |
| STT / LLM / TTS median and P95 | Actual small-sample provider timing table above; text probe LLM timings are separately in final-probes.json. Null where no successful calls. |
| End-to-end latency | Per synthetic audio result only. Does not include a human response/recording time or establish production SLA. |
| Task completion rate | Report whole browser-test outcome, not invented user success percentage; shared journey listed in critical report. |
| Human accents / fast natural speech / construction noise | NOT RUN. Simple resampled synthetic speed/noise probes do not close this requirement. |

Actual rate-limit responses and configured free-tier audit budget stops are recorded separately in baseline-probes and final-probes. Remaining live-model commands are not counted as successful. No paid quota upgrade was enabled. Sarvam credits are now exhausted; future live speech acceptance is BLOCKED until free credits are available or the user separately chooses a budget. Sarvam documents a 2500-character REST limit; the application uses a conservative 2400-character single-request ceiling and now declines over-limit output rather than truncating ([official model limits](https://docs.sarvam.ai/api/api-guides-tutorials/models/bulbul)). Groq transcription API reference supports structured verbose outputs, but this remediation does not implement or claim a confidence-based speech acceptance gate.

