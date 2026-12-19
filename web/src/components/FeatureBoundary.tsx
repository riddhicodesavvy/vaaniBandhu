import {Component,type ReactNode} from 'react';
import type {Copy} from '../i18n-v2.ts';
import type {Locale} from '../types/index.ts';
type Props={children:ReactNode;c:Copy;locale:Locale;resetKey:string};
type State={failed:boolean;resetKey:string};
export class FeatureBoundary extends Component<Props,State>{
 state:State={failed:false,resetKey:this.props.resetKey};
 static getDerivedStateFromError(){return {failed:true};}
 static getDerivedStateFromProps(props:Props,state:State){return props.resetKey===state.resetKey?null:{failed:false,resetKey:props.resetKey};}
 render(){return this.state.failed?<section className="boot" role="alert"><p>{{en:'This screen could not load. Try again.',hi:'यह पृष्ठ नहीं खुल सका। फिर कोशिश करें।',bn:'এই পাতা খোলা যায়নি। আবার চেষ্টা করুন।',ta:'இந்தப் பக்கத்தைத் திறக்க முடியவில்லை. மீண்டும் முயலுங்கள்.'}[this.props.locale]}</p><button className="primary" onClick={()=>location.reload()}>{this.props.c.retry}</button></section>:this.props.children;}
}
