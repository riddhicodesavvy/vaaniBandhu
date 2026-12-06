# Problem statement
## Human explanation
Construction workers often speak a different language from their contractor. A spoken assignment can be misunderstood, a worker may not know where to obtain materials, overtime can be disputed and emergency information can be lost. Conventional forms and English-first software introduce friction. Telegram is familiar to many intended users, although actual adoption must be validated.

VaaniBandhu lets users speak in Hindi, Bengali, Tamil or English through Telegram voice notes or an installable web app. It identifies what the person wants, checks actual records, clarifies ambiguity, requests confirmation where appropriate, performs an authorized action and responds in their language. The same task appears on the worker's PWA even if it originated in Telegram. The contractor can supervise the site, the worker can understand and manage assigned work, and a simulated hospital can receive structured emergency handovers.

## Example
Two workers are named Rahul. A contractor asks to assign Rahul painting work. The assistant searches the real directory, asks which Rahul, confirms site and schedule, then assigns it to the chosen worker ID. The worker listens in their language, asks about missing materials, demonstrates understanding of approved safety instructions and submits completion. The contractor verifies it. A separate simulated incident is communicated across all three roles without inventing clinical facts.

## Objectives
- Remove mandatory typing from core workflows, while keeping accessible visual records.
- Preserve names, numbers, dates and locations across languages.
- Prevent wrong-person actions and unauthorized access.
- Demonstrate measurable task completion, ambiguity handling and reliability.
- Support wage transparency and safe reporting without making legal or medical claims.

## Hackathon fit
C2: voice is the interface. The LLM is essential to understanding natural conversation, context, multilingual clarification and structured action requests. Deterministic services enforce rules and calculate amounts. SDG 8 (decent work) is a relevant design motivation, not a certified impact claim.

## Non-goals
No real medical diagnosis, dispatch, ambulance booking, payroll payment, purchase execution, public launch without approval, or autonomous real robot control. No reuse of pre-hackathon application code unless organizers explicitly authorize it. Use synthetic worker and hospital records.
