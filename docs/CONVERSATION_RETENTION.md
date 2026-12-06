# Conversation and recording policy

Private assistant turns belong to their authenticated actor and authorized organization/site. They are separate from inference context and remain available after session expiry. A contractor cannot read a worker's private assistant questions. Shared task messages, revisions and events require task/participant authorization.

The application role can append/read private turns, but cannot update/delete them. Corrections are new turns. This is application-level append-only storage, not immutability against a privileged administrator. Legacy import preserves only surviving session context and identifies unknown exact turn times; unavailable history and recordings are never reconstructed.

Text history has no automatic deletion job. An authorized account/retention request requires workspace administrator review, including obligations for shared work records. Revoke authorization when membership is revoked. Session expiry limits inference reuse, not otherwise authorized historical access.

Original recording retention requires an explicit notice and checkbox consent, off by default. There is no ambient recording. Temporary uploads without retention consent are removed after decoding. A retained, unbound private clip is accessible to its owner for 24 hours. Successful task/revision/message binding permits authorized historical playback for 30 days from consent, including earlier instruction revisions. Existing historical tasks without a retained original show original unavailable.

Access expiry and physical deletion are distinct: access is checked on each request; hourly cleanup removes physical source files after the maximum 30-day retention. An unbound clip can therefore remain physically stored after its 24-hour access expires, until maximum-retention cleanup. Withdrawal/deletion requests currently require administrator review; no self-service withdrawal or deletion UI is implemented. Administrators should identify the consent/source record, revoke access and remove the private file under the reviewed retention decision, retaining required audit evidence.

Generated speech is labeled separately from originals. It expires after 24 hours; current-instruction playback is guarded against stale task revisions. Private authenticated endpoints and integrity checks protect audio; there are no public audio URLs.

Provider tests use separately authorized bounded ledgers. Test authorization never grants unrestricted application synthesis, translation, transcription, supplier research or messaging. Original consent does not independently authorize provider spending. See the workflow report for the current runtime gates and human acceptance limitations.
