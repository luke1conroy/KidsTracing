import {useEffect,useState} from 'react'
import {Capacitor,registerPlugin} from '@capacitor/core'
import {InstantChat} from './mandarin-instant-chat'
type State={status:'disconnected'|'pending'|'verified'|'failed'}
const auth=registerPlugin<{status():Promise<State>;begin(options:{consent:boolean}):Promise<State>;cancel():Promise<State>;discoverModels(options:{consent:boolean}):Promise<{models:string[]}>;respond(options:{consent:boolean;creditsProtected:boolean;request:string}):Promise<{text:string}>}>('MandarinPlanAuth')
export function PlanSignIn({lesson}:{lesson:string}){
 const [status,setStatus]=useState<State['status']>('disconnected')
 const [available,setAvailable]=useState(false)
 const [consent,setConsent]=useState(false)
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 const [models,setModels]=useState<string[]|null>(null)
 useEffect(()=>{
  if(Capacitor.getPlatform()!=='android'||!Capacitor.isPluginAvailable('MandarinPlanAuth'))return
  let active=true
  const refresh=()=>{void auth.status().then(s=>{if(active){setStatus(s.status);setAvailable(true)}}).catch(()=>{})}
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
  try{setStatus((await auth.begin({consent})).status)}
  catch{setMessage('Could not start browser sign-in.')}
  finally{setBusy(false)}
 }
 async function cancel(){
  setBusy(true)
  try{setStatus((await auth.cancel()).status);setConsent(false);setMessage('Local session cleared.')}
  catch{setMessage('Could not clear local session.')}
  finally{setBusy(false)}
 }
 return <div className="lab-skill">
  <h3>ChatGPT connection · experimental</h3>
  <p>Sign in and discover Instant before starting an explicitly authorized text conversation. Your session is held in memory and lost when the app closes.</p>
  <p role="status">{status==='verified'?'Account verified. Check Instant models and credit settings first.':status==='pending'?'Complete the sign-in in your browser and return here.':status==='failed'?'Sign-in failed or expired. Please try again.':'Not connected.'}</p>
  {status==='disconnected'||status==='failed'?<><label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I want to test official ChatGPT account authorisation.</label><button disabled={!consent||busy} onClick={()=>void begin()}>{status==='failed'?'Retry ChatGPT sign-in':'Continue with ChatGPT'}</button></>:<button disabled={busy} onClick={()=>void cancel()}>{status==='pending'?'Cancel sign-in':'Clear local session'}</button>}
  {status==='verified'&&<><p>Check which Instant models your account offers. This checks model availability only, not usage limits or paid-credit settings.</p><button disabled={busy} onClick={()=>void discover()}>Check Instant models</button>{models!==null&&<p role="status">{models.length?'Eligible Instant models: '+models.join(', '):'No explicitly labelled Instant model found. No alternative model will be selected.'}</p>}</>}
  {message&&<p role="status">{message}</p>}
  <InstantChat verified={status==='verified'} models={models??[]} lesson={lesson} send={async request=>(await auth.respond({consent:true,creditsProtected:true,request})).text}/>
 </div>
}
