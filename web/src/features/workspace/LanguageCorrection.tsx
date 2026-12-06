import type {Worker} from '../../types/index.ts';
import type {Workspace} from '../../hooks/useWorkspace.ts';
import {copy} from '../../i18n-v2.ts';
const labels={en:'Correct profile language',hi:'प्रोफ़ाइल की भाषा सुधारें',bn:'প্রোফাইলের ভাষা সংশোধন',ta:'சுயவிவர மொழியைத் திருத்து'};
export function LanguageCorrection({worker,w}:{worker:Worker;w:Workspace}){
 const c=copy(w.locale),sites=worker.memberships||[worker];
 return <details><summary>{labels[w.locale]}</summary><p>{c.preferredLanguage}: {worker.locale}</p><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void w.stage('correct_worker_language',{workerUserId:worker.user_id,expectedLocale:worker.locale,locale:f.get('locale'),reason:f.get('reason')},String(f.get('site')));}}><label>{c.site}<select name="site" required defaultValue={w.scope?.siteId||''}><option value="">—</option>{sites.filter(s=>s.membership_active).map(s=><option key={s.site_id} value={s.site_id}>{s.site_name}</option>)}</select></label><label>{c.language}<select name="locale" required defaultValue={worker.locale}><option value="en">English</option><option value="hi">हिन्दी</option><option value="bn">বাংলা</option><option value="ta">தமிழ்</option></select></label><label>{c.reason}<textarea name="reason" required minLength={10} maxLength={1000}/></label><button className="secondary" disabled={w.busy}>{c.review}</button></form></details>;
}
