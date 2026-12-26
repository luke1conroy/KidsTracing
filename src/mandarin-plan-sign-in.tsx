import {useEffect,useState} from 'react'
import {Capacitor,registerPlugin} from '@capacitor/core'
type State={status:'disconnected'|'pending'|'verified'|'failed'}
const auth=registerPlugin<{status():Promise<State>;begin(options:{consent:boolean}):Promise<State>;cancel():Promise<State>}>('MandarinPlanAuth')
export function PlanSignIn(){
 const [status,setStatus]=useState<State['status']>('disconnected')
 const [available,setAvailable]=useState(false)
 const [consent,setConsent]=useState(false)
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 useEffect(()=>{
  if(Capacitor.getPlatform()!=='android'||!Capacitor.isPluginAvailable('MandarinPlanAuth'))return
  let active=true
  const refresh=()=>{void auth.status().then(s=>{if(active){setStatus(s.status);setAvailable(true)}}).catch(()=>{})}
  refresh()
  const timer=window.setInterval(refresh,1000)
  return()=>{active=false;window.clearInterval(timer)}
 },[])
 if(!available)return null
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
  <p>Sign-in test only. No AI requests are enabled. Your session is held in memory and lost when the app closes.</p>
  <p role="status">{status==='verified'?'Account verified. Direct tutor is not enabled.':status==='pending'?'Complete the sign-in in your browser and return here.':status==='failed'?'Sign-in failed or expired. Please try again. No AI requests were made.':'Not connected.'}</p>
  {status==='disconnected'||status==='failed'?<><label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I want to test official ChatGPT account authorisation.</label><button disabled={!consent||busy} onClick={()=>void begin()}>{status==='failed'?'Retry ChatGPT sign-in':'Continue with ChatGPT'}</button></>:<button disabled={busy} onClick={()=>void cancel()}>{status==='pending'?'Cancel sign-in':'Clear local session'}</button>}
  {message&&<p role="status">{message}</p>}
 </div>
}
