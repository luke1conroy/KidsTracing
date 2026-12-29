import {createPlanRequest,parseTutorTurn,type Message,type TutorTurn,type PlanRequest} from './mandarin-plan-conversation.ts'

export type InstantGate={verified:boolean;models:readonly string[];creditsProtected:boolean;consent:boolean}
export function prepareInstant(gate:InstantGate,lesson:string,history:readonly Message[],answer:string):PlanRequest{
 if(!gate.verified||!gate.creditsProtected||!gate.consent||!gate.models.length)throw Error('Connect ChatGPT, select an eligible model and confirm credit protection first.')
 // The native bridge independently restricts requests to the verified account's explicitly eligible model selection.
 return createPlanRequest({sharing:true,models:gate.models},gate.models[0],lesson,history.slice(-12),answer)
}
export async function instantTurn(gate:InstantGate,lesson:string,history:readonly Message[],answer:string,send:(request:string)=>Promise<string>):Promise<TutorTurn>{
 const request=prepareInstant(gate,lesson,history,answer)
 return parseTutorTurn(await send(JSON.stringify(request)))
}
