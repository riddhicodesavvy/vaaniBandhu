import {useCallback,useEffect,useState} from 'react';
const allowed=new Set(['home','voice','history','account','operations','procurement','workforce','tasks','workers','attention','questions','wages','safety','handovers']);
export function useNavigation(){
 const read=()=>{const value=location.hash.slice(1).split('/')[0];return allowed.has(value)?value:'home';};
 const readRecord=()=>{const value=location.hash.slice(1).split('/')[1];return /^[a-f0-9-]{36}$/.test(value||'')?value:null;};
 const [screen,setScreen]=useState(read),[recordId,setRecordId]=useState(readRecord);
 useEffect(()=>{const update=()=>{setScreen(read());setRecordId(readRecord());};window.addEventListener('hashchange',update);window.addEventListener('popstate',update);return()=>{window.removeEventListener('hashchange',update);window.removeEventListener('popstate',update);};},[]);
 const navigate=useCallback((next:string,id?:string)=>{if(allowed.has(next)){location.hash=next+(id?'/'+id:'');setScreen(next);setRecordId(id||null);window.scrollTo({top:0});}},[]);
 return {screen,recordId,navigate};
}
