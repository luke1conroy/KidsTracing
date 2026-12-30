import type {RadioSegment} from './mandarin-radio.ts'
type Engine='device'|'kokoro'
export type RadioVoicePorts={
 android:boolean;hasKokoro:()=>boolean;checkKokoro:()=>Promise<boolean>;checkDeviceChinese:()=>Promise<boolean>;checkEnglish:()=>Promise<Engine|null>;
 kokoro:(text:string,signal:AbortSignal,slow:boolean)=>Promise<unknown>;deviceChinese:(text:string,signal:AbortSignal,slow:boolean)=>Promise<unknown>;
 english:(text:string,signal:AbortSignal,engine:Engine)=>Promise<unknown>;browser:(text:string,language:'zh'|'en',signal:AbortSignal,slow:boolean)=>Promise<boolean>;
 report:(message:string)=>void;englishSkipped:()=>void;segmentDone:()=>void
}
/** Local-only port: never probes English before Mandarin, and never retries ambiguous playback. */
export function createRadioSpeaker(p:RadioVoicePorts){
 let chinese:Engine|null=null,english:Engine|null|undefined=undefined
 return async (s:RadioSegment,signal:AbortSignal)=>{
  if(signal.aborted)return
  const report=(message:string)=>{if(!signal.aborted)p.report(message)}
  const skipped=()=>{if(!signal.aborted){p.englishSkipped();report('English audio unavailable; continuing Mandarin.')}}
  if(!p.android){
   try{report('Speaking '+(s.language==='zh'?'Mandarin':'English')+'…');if(!await p.browser(s.text,s.language,signal,s.slow)&&!signal.aborted)throw Error('Local browser voice unavailable.')}
   catch(e){if(signal.aborted)return;if(s.language==='en'){skipped();return}throw e}
   if(!signal.aborted)p.segmentDone();return
  }
  if(s.language==='zh'){
   if(!chinese){
    report('Loading local Mandarin voice…')
    if(p.hasKokoro())try{if(await p.checkKokoro())chinese='kokoro'}catch{/* Only local installed voice may be tried after a failed preflight. */}
    if(signal.aborted)return
    if(!chinese)try{if(await p.checkDeviceChinese())chinese='device'}catch{}
    if(signal.aborted)return
    if(!chinese)throw Error('No local Mandarin voice is available.')
   }
   report('Speaking Mandarin ('+(chinese==='kokoro'?'Kokoro':'offline Android voice')+')…')
   if(chinese==='kokoro')await p.kokoro(s.text,signal,s.slow)
   else await p.deviceChinese(s.text,signal,s.slow)
  }else{
   if(english===undefined){try{english=await p.checkEnglish()}catch{english=null}}
   if(signal.aborted)return
   if(!english){skipped();return}
   report('Speaking English…')
   try{await p.english(s.text,signal,english)}catch(e){if(signal.aborted)return;english=null;skipped();return}
  }
  if(!signal.aborted)p.segmentDone()
 }
}
