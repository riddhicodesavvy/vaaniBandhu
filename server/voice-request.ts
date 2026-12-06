import {AppError} from './errors.ts';

// Count UTF-8 bytes as well as characters: Indic scripts do not have the same
// character/token ratio as English. This is an estimate, never a tokenizer claim.
export function voiceRequest(model:string,messages:unknown[],tools?:unknown[]){
 const payload={model,temperature:0,max_completion_tokens:1200,...(model.startsWith('openai/gpt-oss')?{reasoning_effort:'low'}:{}),messages,...(tools?{tools,tool_choice:'required',parallel_tool_calls:false}:{})};
 const body=JSON.stringify(payload),bytes=Buffer.byteLength(body),estimatedInputTokens=Math.ceil(bytes/3);
 if(estimatedInputTokens>6500)throw new AppError(422,'ASSISTANT_CONTEXT_LIMIT','This request needs a narrower task reference. Your complete instruction and draft are preserved. Choose the task and retry; nothing has changed.');
 return {body,diagnostics:{model,bytes,estimatedInputTokens,messageCount:messages.length,toolCount:tools?.length||0}};
}

export function providerFailureSummary(failure:any){
 const code=/^[a-z_0-9-]{1,60}$/i.test(failure?.error?.code||'')?failure.error.code:'provider_error';
 // Never log provider echoes of prompts, names, credentials or tool arguments.
 const message=String(failure?.error?.message||'');
 return {code,limitKind:/tokens per minute|tokens_per_minute|\bTPM\b/i.test(message)?'tokens_per_minute':/context length|context_length|maximum context/i.test(message)?'context_window':/request.*large|too large/i.test(message)?'request_size':'unspecified',...(/limit[\s:=]+(\d+)/i.test(message)?{reportedLimit:Number(/limit[\s:=]+(\d+)/i.exec(message)![1])}:{}),...(/requested[\s:=]+(\d+)/i.test(message)?{reportedRequested:Number(/requested[\s:=]+(\d+)/i.exec(message)![1])}:{})};
}
