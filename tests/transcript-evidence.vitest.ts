import {expect,it} from 'vitest';
import {validateRecognizedSpeech} from '../server/speech-language.ts';

it.each(['tamil','arabic'])('unsupported dominant script cannot enter business tools despite %s metadata',language=>{
 expect(()=>validateRecognizedSpeech({text:'مرحبا بكم في موقع العمل اليوم',language})).toThrow(expect.objectContaining({code:'TRANSCRIPT_LANGUAGE_MISMATCH'}));
});
it('contradictory strong supported-native-script evidence is not accepted as detected Hindi',()=>{
 expect(()=>validateRecognizedSpeech({text:'আজ আমাকে কোন কাজ করতে হবে বলুন',language:'hindi'})).toThrow(expect.objectContaining({code:'TRANSCRIPT_LANGUAGE_MISMATCH'}));
});
it('Latin and mixed proper names do not force the incoming language to an account preference',()=>{
 expect(validateRecognizedSpeech({text:'Rahul ko kal railing check karna hai',language:'hindi'}).detectedLanguage).toBe('hi');
 expect(validateRecognizedSpeech({text:'Please ask রবি to review the railing',language:'english'}).detectedLanguage).toBe('en');
 expect(()=>validateRecognizedSpeech({text:'Recognized speech',language:'malayalam'})).toThrow(expect.objectContaining({code:'UNSUPPORTED_SPOKEN_LANGUAGE'}));
});
