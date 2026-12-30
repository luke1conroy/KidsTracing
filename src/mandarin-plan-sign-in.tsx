import {useEffect,useState,useCallback} from 'react'
import {Capacitor,registerPlugin} from '@capacitor/core'
import {type TokenUsage} from './mandarin-lesson-checkpoint'
import {MandarinRadio} from './mandarin-radio-ui'
import {type RadioWord,type RadioCitation,type RadioJobStatus} from './mandarin-radio'
import {InstantChat} from './mandarin-instant-chat'
import {kokoroAvailable} from './mandarin-kokoro'
type ModelLabel={slug:string;name:string}
type State={status:'disconnected'|'pending'|'verified'|'failed';detail?:string;hasRegistration?:boolean;hasSavedSession?:boolean}
const auth=registerPlugin<{status():Promise<State>;retrySession():Promise<State>;begin(options:{consent:boolean}):Promise<State>;finishSignIn(options:{consent:boolean}):Promise<State>;probeNetwork():Promise<{code:string}>;cancel():Promise<State>;clearRegistration():Promise<State>;discoverModels(options:{consent:boolean}):Promise<{models:string[];catalogue:ModelLabel[];solAvailable:boolean}>;selectSol(options:{consent:boolean}):Promise<{models:string[]}>;respond(options:{consent:boolean;creditsProtected:boolean;request:string}):Promise<{text:string;usage?:TokenUsage}>;searchRadio(options:{consent:boolean;creditsProtected:boolean;request:string}):Promise<{text:string;usage?:TokenUsage;citations?:RadioCitation[]}>;startRadioJob(options:{profile:string;consent:boolean;creditsProtected:boolean;request:string}):Promise<{id:string}>;radioJob(options:{profile:string}):Promise<RadioJobStatus>;ackRadioJob(options:{profile:string;id:string}):Promise<void>;cancelRadioJob(options:{profile:string;id:string}):Promise<void>}>('MandarinPlanAuth')
export function PlanSignIn({lesson,profile='default',onOffline,onLessonActive,onLessonComplete,radio=false,revision=[]}:{lesson:string;profile?:string;onOffline:()=>void;onLessonActive?:(active:boolean)=>void;onLessonComplete?:(result:{replies:number;corrections:string[]})=>void;radio?:boolean;revision?:RadioWord[]}){
 const [status,setStatus]=useState<State['status']>('disconnected')
 const [detail,setDetail]=useState('')
 const [hasRegistration,setHasRegistration]=useState(false)
 const [hasSavedSession,setHasSavedSession]=useState(false)
 function apply(s:State){setStatus(s.status);setDetail(s.detail??'');setHasRegistration(s.hasRegistration===true);setHasSavedSession(s.hasSavedSession===true)}
 const [available,setAvailable]=useState(false)
 const [lessonActive,setLessonActive]=useState(false)
 const [consent,setConsent]=useState(false)
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 const [models,setModels]=useState<string[]|null>(null)
 const [solAvailable,setSolAvailable]=useState(false)
 const [radioSolOptIn,setRadioSolOptIn]=useState(false)
 const [radioOnlineRequested,setRadioOnlineRequested]=useState(false)
 const [catalogue,setCatalogue]=useState<ModelLabel[]>([])
 useEffect(()=>{
  if(Capacitor.getPlatform()!=='android'||!Capacitor.isPluginAvailable('MandarinPlanAuth'))return
  let active=true
  const refresh=()=>{void auth.status().then(s=>{if(active){apply(s);setAvailable(true)}}).catch(()=>{})}
  refresh()
  const timer=window.setInterval(refresh,1000)
  return()=>{active=false;window.clearInterval(timer)}
 },[])
 useEffect(()=>{if(status!=='verified'){setModels(null);setCatalogue([]);setSolAvailable(false);setRadioSolOptIn(false)}},[status])
 const setActive=useCallback((active:boolean)=>{setLessonActive(active);onLessonActive?.(active)},[onLessonActive])
 // Model catalogue discovery sends no lesson or inference request. Only after verified sign-in.
 useEffect(()=>{
  if(status!=='verified'||(radio&&!radioOnlineRequested))return
  let active=true;setBusy(true)
  void auth.discoverModels({consent:true}).then(result=>{if(active){setModels(result.models);setCatalogue(result.catalogue??[]);setSolAvailable(result.solAvailable===true)}}).catch(()=>{if(active)setMessage('Could not check tutor availability. Use connection settings to retry.')}).finally(()=>{if(active)setBusy(false)})
  return()=>{active=false;setBusy(false)}
 },[status,radio,radioOnlineRequested])
 if(!available&&!radio)return <div className="lab-skill"><p>In-app AI tutor requires the Android app. Offline speaking is available now.</p><button onClick={onOffline}>Start offline practice</button></div>
 async function discover(){
  setBusy(true);setMessage('');setModels(null);setCatalogue([]);setSolAvailable(false);setRadioSolOptIn(false)
  try{const result=await auth.discoverModels({consent:true});setModels(result.models);setCatalogue(result.catalogue??[]);setSolAvailable(result.solAvailable===true)}
  catch{setMessage('Could not discover eligible tutor models. Sign in again or continue offline.')}
  finally{setBusy(false)}
 }
 async function selectSol(){
  setBusy(true);setMessage('')
  try{const result=await auth.selectSol({consent:true});setModels(result.models);if(radio)setRadioSolOptIn(result.models.length===1&&result.models[0]==='gpt-6.2-sol')}
  catch{setMessage('Could not select Sol. Refresh the model list or practise offline.')}
  finally{setBusy(false)}
 }
 async function begin(){
  setBusy(true);setMessage('')
  try{apply(await auth.begin({consent}))}
  catch{setMessage('Could not start browser sign-in.')}
  finally{setBusy(false)}
 }
 async function finish(){
  setBusy(true);setMessage('')
  try{apply(await auth.finishSignIn({consent:true}))}
  catch{setMessage('The pending sign-in expired or could not start. Retry sign-in.')}
  finally{setBusy(false)}
 }
 async function probe(){
  setBusy(true);setMessage('Checking the OpenAI authentication host…')
  try{const r=await auth.probeNetwork();setMessage(r.code==='NETWORK_OK'?'Network check passed: OpenAI identity keys are reachable.':('Network check failed: '+r.code))}
  catch{setMessage('Network check could not start.')}
  finally{setBusy(false)}
 }
 async function retrySession(){
  setBusy(true);setMessage('')
  try{apply(await auth.retrySession())}
  catch{setMessage('Saved session renewal could not start yet. Try again shortly or sign out.')}
  finally{setBusy(false)}
 }
 function signOutMessage(s:State){
  if(s.detail==='SIGNOUT_STORAGE_FAILED')return 'Could not confirm local credential removal. Disconnect this app in ChatGPT Settings and clear its app data before reconnecting.'
  if(s.detail==='SIGNOUT_REMOTE_UNCONFIRMED')return 'Signed out locally. Remote revocation was not confirmed; you can disconnect this app in ChatGPT Settings.'
  return 'Signed out.'
 }
 async function cancel(){
  setBusy(true)
  try{const s=await auth.cancel();apply(s);setConsent(false);setMessage(signOutMessage(s))}
  catch{setMessage('Could not clear local session.')}
  finally{setBusy(false)}
 }
 async function newRegistration(){
  setBusy(true);setMessage('')
  try{const s=await auth.clearRegistration();apply(s);setConsent(false);setMessage(signOutMessage(s)+' You may sign in with a new account.')}
  catch{setMessage('Could not clear the local registration.')}
  finally{setBusy(false)}
 }
 const failureMessage=detail==='SESSION_REFRESH_UNCONFIRMED'?'Could not renew your saved connection. Try again when online.':detail==='SESSION_REAUTH_REQUIRED'?'Your renewable session ended. Reconnect using your saved registration.':detail==='SESSION_STORAGE_FAILED'||detail==='SESSION_STORAGE_INVALID'?'Protected session storage is unavailable. Reconnect to restore it.':detail==='SIGNOUT_STORAGE_FAILED'?'Local sign-out could not be confirmed. Disconnect in ChatGPT Settings and clear this app’s data before reconnecting.':detail==='TOKEN_CODE_EXPIRED'?'The sign-in code expired. Retry and return promptly.':detail==='TOKEN_DNS'?'The app could not resolve the OpenAI authentication host.':detail==='TOKEN_TLS'?'The secure connection failed. Check your device date/time and network.':detail.startsWith('TOKEN_')&&(/_TIMEOUT|_SOCKET|_UNREACHABLE|_IO|_EOF|_PROTOCOL/.test(detail))?'The app could not complete its secure network request. Try Wi-Fi or mobile data.':detail==='TOKEN_SCOPE'?'Your ChatGPT plan permission was not granted.':detail.startsWith('TOKEN_HTTP_')?'ChatGPT rejected the token exchange.':detail.startsWith('KEYS_')?'Could not retrieve OpenAI identity verification keys.':detail.startsWith('IDENTITY_')?'ChatGPT identity verification failed.':detail==='SESSION_EXPIRED'?'Your session expired.':detail==='CALLBACK_FAILED_OR_EXPIRED'?'Browser sign-in was not completed in time.':'Sign-in could not finish.'
 const connection=available?<>
  {!lessonActive&&!models?.length&&<><h3>{status==='verified'?'ChatGPT connected':'Connect your ChatGPT account'}</h3>
  <p role="status">{status==='verified'?(models?.length?'Ready to set up your lesson.':'Account verified. Check available tutor models.'):status==='pending'?(detail==='REFRESHING_SESSION'?'Renewing your saved connection…':detail==='SIGNING_OUT'?'Signing out…':detail==='EXCHANGING_TOKEN'?'Verifying your ChatGPT session…':detail==='CALLBACK_RECEIVED'?'Browser sign-in received. Tap Finish sign-in now.':'Complete the sign-in in your browser and return here.'):status==='failed'?failureMessage:'Not connected.'}</p></>}
  {status==='pending'&&detail==='CALLBACK_RECEIVED'&&<button disabled={busy} onClick={()=>void finish()}>Finish sign-in</button>}
  {status==='failed'&&hasSavedSession&&<><button className="lab-primary" disabled={busy} onClick={()=>void retrySession()}>Retry saved connection</button><button disabled={busy} onClick={()=>void cancel()}>Sign out</button></>}
  {(status==='failed'||status==='disconnected')&&<button disabled={busy} onClick={()=>void probe()}>Test connection</button>}
  {status==='failed'&&detail&&<p role="status">Diagnostic: <code>{detail}</code>. No credentials are shown.</p>}
  {(status==='failed'||status==='disconnected')&&!hasSavedSession&&hasRegistration&&<><p>Retry will use the previously issued registration.</p><button disabled={busy} onClick={()=>void newRegistration()}>Use a new registration</button></>}
  {(status==='disconnected'||status==='failed')&&!hasSavedSession&&detail!=='SIGNOUT_STORAGE_FAILED'?<><label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I want to test official ChatGPT account authorisation.</label><button disabled={!consent||busy} onClick={()=>void begin()}>{status==='failed'?'Retry ChatGPT sign-in':'Continue with ChatGPT'}</button></>:status==='pending'&&detail!=='SIGNING_OUT'?<button disabled={busy} onClick={()=>void cancel()}>Cancel sign-in</button>:null}
  {status==='verified'&&!lessonActive&&<>
   {(!models||!models.length)&&<button className="lab-primary" disabled={busy} onClick={()=>void discover()}>{busy?'Checking…':'Check tutor availability'}</button>}
   {models!==null&&!models.length&&<div className="lab-bubble"><strong>{radio?'Select your preferred Sol Low model':'Instant is not available for this connection.'}</strong>{solAvailable?<><p>GPT-6.2 Sol Low is available and uses your shared plan allowance. Set this app's limit below 100% in ChatGPT Usage and keep purchased credits off before generating. No other model is chosen automatically.</p><button className="lab-primary" disabled={busy} onClick={()=>void selectSol()}>Use GPT-6.2 Sol · Low</button></>:<p>No eligible Instant or GPT-6.2 Sol Low model was found.</p>}{radio?<p>Saved sourced Radio stories can be replayed offline. Connect and choose Sol Low to add real stories.</p>:<button onClick={onOffline}>Start offline speaking</button>}</div>}
   <details><summary>Connection and model details</summary><p>Your connection is saved in Android’s protected credential storage. Reconnect only when renewal is no longer available. Credentials are excluded from learner backups.</p>
    <button disabled={busy} onClick={()=>void discover()}>Refresh model list</button>
    {catalogue.length>0&&<ul>{catalogue.map(m=><li key={m.slug}>{m.name} ({m.slug}){models?.includes(m.slug)?' · Selected':solAvailable&&m.slug==='gpt-6.2-sol'?' · Low reasoning option':' · Not selected'}</li>)}</ul>}
    <button disabled={busy} onClick={()=>void cancel()}>Sign out</button><small>Signs out locally and attempts to revoke the renewable session. The registration is retained for reconnecting.</small>
   </details>
  </>}
 {radio&&message&&<p role="status">{message}</p>}
 </>:null
 return <div className="lab-skill">
  {radio&&<MandarinRadio profile={profile} revision={revision} verified={status==='verified'} models={status==='verified'?models??[]:[]} connectionSetup={connection} onOnlineOpen={()=>setRadioOnlineRequested(true)} manualSol={radioSolOptIn} assess={available?async request=>{if(status!=='verified'||!models?.length||(models[0]==='gpt-6.2-sol'&&!radioSolOptIn))throw Error('Connect and choose an eligible model first.');return auth.respond({consent:true,creditsProtected:true,request})}:undefined} jobs={available?{start:async request=>{if(status!=='verified'||!models?.length||(models[0]==='gpt-6.2-sol'&&!radioSolOptIn))throw Error('Connect Instant or explicitly select eligible Sol Low first.');return auth.startRadioJob({profile,consent:true,creditsProtected:true,request})},status:()=>auth.radioJob({profile}),ack:id=>auth.ackRadioJob({profile,id}),cancel:id=>auth.cancelRadioJob({profile,id})}:undefined}/>}
  {available&&!radio&&<>{connection}
  {!radio&&(kokoroAvailable()||(status==='verified'&&!!models?.length))&&<InstantChat profile={profile} verified={status==='verified'} models={status==='verified'?models??[]:[]} lesson={lesson} onLessonActive={setActive} onLessonComplete={onLessonComplete} send={async request=>{if(status!=='verified'||!models?.length)throw Error('Connect and choose an eligible tutor model first.');return auth.respond({consent:true,creditsProtected:true,request})}}/>}
  {status!=='verified'&&!radio&&<button onClick={onOffline}>Practise offline instead</button>}
  {message&&<p role="status">{message}</p>}
  </>}
 </div>
}
