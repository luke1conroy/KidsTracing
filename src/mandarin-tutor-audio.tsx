import {useEffect,useRef,useState} from 'react'
import {Capacitor,registerPlugin} from '@capacitor/core'
import {canPronounce,playLessonClip,stopPronunciation} from './pronunciation'
import {speakKokoro,stopKokoro,kokoroAvailable} from './mandarin-kokoro'
const localVoice=registerPlugin<{speak(options:{text:string;slow:boolean;language?:'zh'|'en'}):Promise<void>;stop():Promise<void>;checkVoice(options?:{language:'zh'|'en'}):Promise<{available:boolean}>;installVoiceData():Promise<{installer:boolean}>}>('LocalMandarinVoice')
const android=Capacitor.getPlatform()==='android'
const cosyVoice=registerPlugin<{check(options:{token:string}):Promise<{available:boolean}>;speak(options:{token:string;text:string;slow:boolean}):Promise<{audio:string}>;stop():Promise<void>}>('LocalCosyVoice')
export async function checkCosyVoice(token:string,signal?:AbortSignal){
 if(!android||!Capacitor.isPluginAvailable('LocalCosyVoice')||!token.trim())return false
 const abort=()=>{void cosyVoice.stop().catch(()=>{})};signal?.addEventListener('abort',abort,{once:true})
 try{return !signal?.aborted&&(await cosyVoice.check({token:token.trim()})).available}
 finally{signal?.removeEventListener('abort',abort)}
}
export async function checkTutorVoice(){
 if(!android||!Capacitor.isPluginAvailable('LocalMandarinVoice'))return false
 return (await localVoice.checkVoice()).available
}
export async function openTutorVoiceInstaller(){
 if(!android)throw Error('Voice setup requires Android.')
 return localVoice.installVoiceData()
}
export async function stopTutorVoice(){
 stopPronunciation()
 if(android)await Promise.all([localVoice.stop().catch(()=>{}),cosyVoice.stop().catch(()=>{}),stopKokoro()])
}
/** Resolves only after audio playback finishes; never opens the microphone over tutor speech. */
export async function speakTutorText(text:string,signal:AbortSignal,slow=false,cosyToken?:string,kokoroSid?:number){
 if(signal.aborted)return
 if(kokoroSid!==undefined){await speakKokoro(text,kokoroSid,signal,slow);return}
 if(cosyToken!==undefined){
  if(!cosyToken.trim())throw Error('Enter the local CosyVoice pairing code.')
  const abort=()=>{void cosyVoice.stop().catch(()=>{})}
  signal.addEventListener('abort',abort,{once:true})
  try{
   const {audio}=await cosyVoice.speak({token:cosyToken.trim(),text,slow})
   if(signal.aborted)return
   if(typeof audio!=='string'||audio.length>4000000)throw Error('Invalid local CosyVoice audio.')
   await playCosyWav(audio,signal)
  }finally{signal.removeEventListener('abort',abort)}
  return
 }
 if(canPronounce(text,'zh')){
  const clip=slow&&canPronounce(text+' [slow]','zh')?text+' [slow]':text
  if(await playLessonClip(clip,'zh',signal)||signal.aborted)return
  // Fall back to the installed offline voice only, not a network voice.
 }
 if(!android)throw Error('No bundled recording for this phrase.')
 const abort=()=>{void stopTutorVoice()}
 signal.addEventListener('abort',abort,{once:true})
 try{
  if(!signal.aborted)await localVoice.speak({text,slow})
 }finally{signal.removeEventListener('abort',abort)}
}
/** English hints use a separate installed offline language voice, or the bundled Kokoro English speaker. */
export async function checkEnglishHelp():Promise<'device'|'kokoro'|null>{
 if(android&&Capacitor.isPluginAvailable('LocalMandarinVoice')){
  try{if((await localVoice.checkVoice({language:'en'})).available)return 'device'}catch{/* fall through to bundled voice */}
 }
 return kokoroAvailable()?'kokoro':null
}
export async function speakEnglishHelp(text:string,signal:AbortSignal,engine:'device'|'kokoro'){
 if(signal.aborted)return
 if(engine==='kokoro'){await speakKokoro(text,2,signal,false,'en');return}
 if(!android)throw Error('Offline English voice unavailable.')
 const abort=()=>{void localVoice.stop().catch(()=>{})}
 signal.addEventListener('abort',abort,{once:true})
 try{if(!signal.aborted)await localVoice.speak({text,slow:false,language:'en'})}
 finally{signal.removeEventListener('abort',abort)}
}
function playCosyWav(base64:string,signal:AbortSignal):Promise<void>{
 return new Promise((resolve,reject)=>{
  if(signal.aborted){resolve();return}
  const audio=new Audio('data:audio/wav;base64,'+base64)
  let done=false
  const settle=(ok:boolean)=>{if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',cancel);audio.onended=null;audio.onerror=null;audio.pause();if(ok)resolve();else reject(Error('Local CosyVoice audio could not play.'))}
  const cancel=()=>settle(true)
  const timer=setTimeout(()=>settle(false),60000)
  signal.addEventListener('abort',cancel,{once:true})
  audio.onended=()=>settle(true);audio.onerror=()=>settle(false)
  void audio.play().catch(()=>settle(false))
 })
}
export function TutorAudio({text,cosyToken,kokoroSid}:{text:string;cosyToken?:string;kokoroSid?:number}){
 const recorded=canPronounce(text,'zh')
 const [status,setStatus]=useState('')
 const owner=useRef<AbortController|null>(null)
 useEffect(()=>()=>{owner.current?.abort();owner.current=null},[text])
 async function play(slow:boolean){
  owner.current?.abort()
  const run=new AbortController();owner.current=run;setStatus('')
  try{await speakTutorText(text,run.signal,slow,cosyToken,kokoroSid)}
  catch(e){if(!run.signal.aborted)setStatus(e instanceof Error?e.message:'Offline device voice unavailable. Check Android text-to-speech settings.')}
  finally{if(owner.current===run)owner.current=null}
 }
 async function install(){
  try{const r=await openTutorVoiceInstaller();setStatus(r.installer?'Install Chinese (China), then return and tap Listen.':'In Settings, find text-to-speech and install Chinese (China).')}
  catch{setStatus('Open Android Settings and search for text-to-speech. Install Chinese (China).')}
 }
 if(!recorded&&!android)return <small>Recording not available for this phrase.</small>
 return <div><button onClick={()=>void play(false)}>{kokoroSid!==undefined?'Listen · local Kokoro':cosyToken!==undefined?'Listen · local CosyVoice':recorded?'Listen to recording':'Listen · offline device voice'}</button>{(kokoroSid!==undefined||cosyToken!==undefined||!recorded||canPronounce(text+' [slow]','zh'))&&<button onClick={()=>void play(true)}>Slow</button>}{status&&<p role="status">{status}</p>}{status&&android&&cosyToken===undefined&&kokoroSid===undefined&&<button onClick={()=>void install()}>Install Mandarin voice</button>}</div>
}
