import {requireCondition} from './errors.ts';
export function applyInstructionEdits(source:string,edits:{oldText:string;newText:string}[]){
 let result=source;
 for(const edit of edits){requireCondition(edit.oldText.length>0&&result.split(edit.oldText).length===2,422,'INSTRUCTION_PATCH_AMBIGUOUS','The correction must identify one exact passage. Nothing was changed.');result=result.replace(edit.oldText,()=>edit.newText);}
 requireCondition(result.trim().length>0&&result.length<=2000,422,'INVALID_INSTRUCTIONS','Review the complete corrected instructions.');return result;
}
