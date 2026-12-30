import {createPlanRequest,parseTutorTurn,type Message,type TutorTurn,type PlanRequest} from './mandarin-plan-conversation.ts'

export type InstantGate={verified:boolean;models:readonly string[];creditsProtected:boolean;consent:boolean}
export function prepareInstant(gate:InstantGate,lesson:string,history:readonly Message[],answer:string):PlanRequest{
 if(!gate.verified||!gate.creditsProtected||!gate.consent||!gate.models.length)throw Error('Connect ChatGPT, select an eligible model and confirm credit protection first.')
 // The native bridge independently restricts requests to the verified account's explicitly eligible model selection.
 return createPlanRequest({sharing:true,models:gate.models},gate.models[0],lesson,history.slice(-12),answer)
}
export async function instantTurn(gate:InstantGate,lesson:string,history:readonly Message[],answer:string,send:(request:string)=>Promise<string>):Promise<TutorTurn>{
 const request=prepareInstant(gate,lesson,history,answer)
 const raw=await send(JSON.stringify(request))
 try{return parseTutorTurn(raw)}catch{throw Object.assign(new Error("Invalid tutor reply"),{code:"TUTOR_INVALID_REPLY"})}
}

export function tutorFailure(error:unknown):{message:string;blocked:boolean}{
 const raw=typeof error==='object'&&error!==null&&'code' in error?error.code:''
 const code=typeof raw==='string'&&/^TUTOR_[A-Za-z0-9_]{1,220}$/.test(raw)?raw:'TUTOR_UNKNOWN'
 const blocked=/usage_limit_exceeded|user_not_eligible|unsupported_capability|unsupported_parameter|invalid_value|route_not_supported|scope_not_authorized|invalid_authorization_context|invalid_user|TUTOR_HTTP_40[013]|TUTOR_HTTP_429|TUTOR_CONSENT_OR_SESSION|TUTOR_INVALID_REQUEST|TUTOR_CONTENT_HTML|TUTOR_CONTENT_JSON|TUTOR_CONTENT_TYPE_/.test(code)
 const hint=code.startsWith('TUTOR_SEARCH_NOT_COMPLETED')?'The provider did not report a completed web search.':code.startsWith('TUTOR_SEARCH_NO_EVIDENCE')?'The provider completed the request without usable source evidence.':code.startsWith('TUTOR_SEARCH_FAILED')?'The provider reported an incomplete or failed web search.':code.includes('usage_limit_exceeded')||code.startsWith('TUTOR_HTTP_429')?'Check the app allowance in ChatGPT Usage settings.':code.includes('unsupported')||code.startsWith('TUTOR_HTTP_400')?'The connection rejected the request format. Please share the diagnostic below.':code.startsWith('TUTOR_CONTENT_')?'The server returned a different response format than the tutor expects. Please share this diagnostic.':blocked?'Check the account and app permission before reconnecting.':code==='TUTOR_INVALID_REPLY'?'The tutor returned text in an unexpected format.':code==='TUTOR_TIMEOUT'?'The tutor took too long to reply.':'The tutor could not complete its reply.'
 return {message:hint+' Diagnostic: '+code+'. No automatic retry or paid fallback.',blocked}
}
