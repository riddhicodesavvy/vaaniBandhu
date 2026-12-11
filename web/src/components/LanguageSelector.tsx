import {languages} from '../i18n-v2.ts';
import type {Locale} from '../types/index.ts';
export function LanguageSelector({locale,onChange,label}:{locale:Locale;onChange:(value:Locale)=>void;label:string}){return <label className="language-select"><span className="sr-only">{label}</span><select aria-label={label} value={locale} onChange={e=>onChange(e.target.value as Locale)}>{languages.map(([value,name])=><option value={value} key={value}>{name}</option>)}</select></label>;}
