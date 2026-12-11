import type {Supplier,Requirements} from './providers.ts';
export function classifySupplier(s:Supplier,r:Requirements):Supplier{
 const material=new RegExp('\\b'+r.material+'\\b','i');
 const website=s.evidence.filter(e=>e.kind==='website_claim');
 // An index classification and a city name are discovery hints, not evidence of supply.
 const evidence=website.map(e=>e.excerpt).join('\n');
 const product=!!s.productInformation&&material.test(s.productInformation)&&material.test(evidence);
 const supply=/\b(?:suppl(?:y|ier|iers|ies)|sell|sales|dealer|distributor|stockist|manufacturer|wholesale|retail|products?)\b/i.test(evidence);
 const geographic=website.some(e=>e.excerpt.toLowerCase().includes(r.location.toLowerCase()));
 const inappropriateProduct=r.material==='cement'&&/cement (?:tiles?|flooring|adhesive)/i.test(evidence)&&!/portland cement|cement bags|(?:supply|sell|stock|dealer of)\s+(?:\w+\s+){0,2}cement\b/i.test(evidence);
 const negated=new RegExp('(?:do not|does not|not a|no longer|never)\\s+(?:sell|supply|stock|manufacture)?[^.\\n]{0,30}\\b'+r.material+'\\b','i').test(evidence);
 const unrelated=website.length>0&&!product&&/\b(?:tiles?|construction services|contracting services)\b/i.test(evidence);
 const aggregate=!!s.website&&(/(?:justdial|indiamart|tradeindia|sulekha|seemore|goodreturn)\.(?:com|in)$/i.test(new URL(s.website).hostname.replace(/^www\./,''))||/(?:linkedin|facebook|instagram|youtube)\.com$/i.test(new URL(s.website).hostname.replace(/^www\./,'')))&&(/\/nct-|\/city\/|\/company\/|building-material-suppliers/i.test(new URL(s.website).pathname)||/^(?:top|best)\s+\d*/i.test(s.name)||/(?:linkedin|facebook|seemore)\./i.test(new URL(s.website).hostname));
 const relevance=aggregate?'insufficient':negated||unrelated||inappropriateProduct?'irrelevant':product&&supply&&s.locationMatch&&geographic?'confirmed':product?'potential':'insufficient';
 return {...s,relevance,contactSource:s.contact&&website.length?{url:website[website.length-1].sourceUrl,retrievedAt:website[website.length-1].retrievedAt}:undefined};
}
