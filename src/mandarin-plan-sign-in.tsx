import {useEffect,useState} from 'react'
import {Capacitor,registerPlugin} from '@capacitor/core'
import {InstantChat} from './mandarin-instant-chat'
type State={status:'disconnected'|'pending'|'verified'|'failed';detail?:string;hasRegistration?:boolean}
const auth=registerPlugin<{status():Promise<State>;begin(options:{consent:boolean}):Promise<State>;finishSignIn(options:{consent:boolean}):Promise<State>;probeNetwork():Promise<{code:string}>;cancel():Promise<State>;clearRegistration():Promise<State>;discoverModels(options:{consent:boolean}):Promise<{models:string[]}>;respond(options:{consent:boolean;creditsProtected:boolean;request:string}):Promise<{text:string}>}>('MandarinPlanAuth')
export function PlanSignIn({lesson}:{lesson:string}){
 const [status,setStatus]=useState<State['status']>('disconnected')
 const [detail,setDetail]=useState('')
 const [hasRegistration,setHasRegistration]=useState(false)
 function apply(s:State){setStatus(s.status);setDetail(s.detail??'');setHasRegistration(s.hasRegistration===true)}
 const [available,setAvailable]=useState(false)
 const [consent,setConsent]=useState(false)
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 const [models,setModels]=useState<string[]|null>(null)
 useEffect(()=>{
  if(Capacitor.getPlatform()!=='android'||!Capacitor.isPluginAvailable('MandarinPlanAuth'))return
  let active=true
  const refresh=()=>{void auth.status().then(s=>{if(active){apply(s);setAvailable(true)}}).catch(()=>{})}
  refresh()
  const timer=window.setInterval(refresh,1000)
  return()=>{active=false;window.clearInterval(timer)}
 },[])
 useEffect(()=>{if(status!=='verified')setModels(null)},[status])
 if(!available)return null
 async function discover(){
  setBusy(true);setMessage('');setModels(null)
  try{const result=await auth.discoverModels({consent:true});setModels(result.models)}
  catch{setMessage('Could not discover eligible Instant models. Sign in again or continue offline.')}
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
 async function cancel(){
  setBusy(true)
  try{apply(await auth.cancel());setConsent(false);setMessage('Local session cleared.')}
  catch{setMessage('Could not clear local session.')}
  finally{setBusy(false)}
 }
 async function newRegistration(){
  setBusy(true);setMessage('')
  try{apply(await auth.clearRegistration());setConsent(false);setMessage('Local registration cleared. You may sign in with a new account. Existing browser authorisation was not revoked.')}
  catch{setMessage('Could not clear the local registration.')}
  finally{setBusy(false)}
 }
 const failureMessage=detail==='TOKEN_CODE_EXPIRED'?'The sign-in code expired. Retry and return promptly.':detail==='TOKEN_DNS'?'The app could not resolve the OpenAI authentication host.':detail==='TOKEN_TLS'?'The secure connection failed. Check your device date/time and network.':detail.startsWith('TOKEN_')&&(/_TIMEOUT|_SOCKET|_UNREACHABLE|_IO|_EOF|_PROTOCOL/.test(detail))?'The app could not complete its secure network request. Try Wi-Fi or mobile data.':detail==='TOKEN_SCOPE'?'Your ChatGPT plan permission was not granted.':detail.startsWith('TOKEN_HTTP_')?'ChatGPT rejected the token exchange.':detail.startsWith('KEYS_')?'Could not retrieve OpenAI identity verification keys.':detail.startsWith('IDENTITY_')?'ChatGPT identity verification failed.':detail==='SESSION_EXPIRED'?'Your session expired.':detail==='CALLBACK_FAILED_OR_EXPIRED'?'Browser sign-in was not completed in time.':'Sign-in could not finish.'
 return <div className="lab-skill">
  <h3>ChatGPT connection · experimental</h3>
  <p>Sign in and discover Instant before starting an explicitly authorized text conversation. Your session is held in memory and lost when the app closes.</p>
  <p role="status">{status==='verified'?'Account verified. Check Instant models and credit settings first.':status==='pending'?(detail==='EXCHANGING_TOKEN'?'Verifying your ChatGPT session…':detail==='CALLBACK_RECEIVED'?'Browser sign-in received. Tap Finish sign-in now.':'Complete the sign-in in your browser and return here.'):status==='failed'?failureMessage:'Not connected.'}</p>
  {status==='pending'&&detail==='CALLBACK_RECEIVED'&&<button disabled={busy} onClick={()=>void finish()}>Finish sign-in</button>}
  {(status==='failed'||status==='disconnected')&&<button disabled={busy} onClick={()=>void probe()}>Test connection</button>}
  {status==='failed'&&detail&&<p role="status">Diagnostic: <code>{detail}</code>. No credentials are shown.</p>}
  {(status==='failed'||status==='disconnected')&&hasRegistration&&<><p>Retry will use the previously issued registration.</p><button disabled={busy} onClick={()=>void newRegistration()}>Use a new registration</button></>}
  {status==='disconnected'||status==='failed'?<><label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I want to test official ChatGPT account authorisation.</label><button disabled={!consent||busy} onClick={()=>void begin()}>{status==='failed'?'Retry ChatGPT sign-in':'Continue with ChatGPT'}</button></>:<button disabled={busy} onClick={()=>void cancel()}>{status==='pending'?'Cancel sign-in':'Clear local session'}</button>}
  {status==='verified'&&<><p>Check which Instant models your account offers. This checks model availability only, not usage limits or paid-credit settings.</p><button disabled={busy} onClick={()=>void discover()}>Check Instant models</button>{models!==null&&<p role="status">{models.length?'Eligible Instant models: '+models.join(', '):'No explicitly labelled Instant model found. No alternative model will be selected.'}</p>}</>}
  {message&&<p role="status">{message}</p>}
  <InstantChat verified={status==='verified'} models={models??[]} lesson={lesson} send={async request=>(await auth.respond({consent:true,creditsProtected:true,request})).text}/>
 </div>
}
