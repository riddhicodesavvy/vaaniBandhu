// Disabled provider fixtures must never poison the real persisted TTS circuit.
process.env.SARVAM_SYNTHESIS_ENABLED='false';
process.env.TTS_LIVE_CALLS_ENABLED='false';
process.env.VB_PROVIDER_BUDGET_ID='';
process.env.VB_SEMANTIC_BUDGET_ID='';
process.env.VB_SUPPLIER_BUDGET_ID='';
// Preserve real Firebase and database access while failing closed on live paid
// providers. Tests may install their own deterministic fetch mocks afterward.
const originalFetch=globalThis.fetch;
globalThis.fetch=((input:Parameters<typeof fetch>[0],init?:Parameters<typeof fetch>[1])=>{
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
 if(/(^|\.)(groq\.com|sarvam\.ai|sarvamai\.com|crustdata\.com|olostep\.com|bazaarlink\.ai|telegram\.org)$/.test(url.hostname))throw new Error('Live provider calls are disabled for the data audit');
 return originalFetch(input,init);
}) as typeof fetch;
