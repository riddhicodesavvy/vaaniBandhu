import {Mic,Square,AudioLines} from 'lucide-react';
import type {VoiceState} from '../types/index.ts';
export function VoiceOrb({state='ready',onClick,label,level=0,small=false}:{state?:VoiceState;onClick:()=>void;label:string;level?:number;small?:boolean}){
 const active=state==='listening';const waiting=['transcribing','understanding','executing'].includes(state);
 return <button type="button" className={'voice-orb '+(small?'small ':'')+(active?'is-listening':'')} onClick={onClick} aria-label={label} aria-pressed={active} disabled={waiting} style={{'--amplitude':Math.min(1,Math.max(0,level))} as React.CSSProperties}>{active?<Square aria-hidden="true" size={small?24:44} fill="currentColor"/>:waiting?<AudioLines aria-hidden="true" size={small?28:54}/>:<Mic aria-hidden="true" size={small?28:54}/>}</button>;
}
