import {useRef,useState} from 'react'
import {Capacitor,registerPlugin} from '@capacitor/core'
import {createProgressBackup,parseProgressBackup,previewProgressBackup,restoreProgressBackup,MAX_BACKUP_BYTES} from './mandarin-progress-backup'

interface FilesPlugin {
 save(options:{content:string;name:string}):Promise<{saved?:boolean;cancelled?:boolean}>
 open():Promise<{content?:string;cancelled?:boolean}>
}
const files=registerPlugin<FilesPlugin>('LocalProgressFiles')
const native=()=>Capacitor.getPlatform()==='android'
function androidFiles(){if(!Capacitor.isPluginAvailable('LocalProgressFiles'))throw new Error('This Android build does not support progress files.')}
function message(e:unknown){return e instanceof Error?e.message:'Could not access the progress file.'}
export function ProgressBackup(){
 const [notice,setNotice]=useState('')
 const [busy,setBusy]=useState(false)
 const [pending,setPending]=useState<{raw:string;preview:ReturnType<typeof previewProgressBackup>}|null>(null)
 const file=useRef<HTMLInputElement>(null)
 function preview(raw:string){const data=parseProgressBackup(raw);setPending({raw,preview:previewProgressBackup(data,localStorage)});setNotice('Check the backup details before restoring.')}
 async function save(){
  setPending(null);setBusy(true);setNotice('')
  try{
   const content=createProgressBackup(localStorage)
   const name='Mandarin-Lab-progress-'+new Date().toISOString().slice(0,10)+'.json'
   if(native()){androidFiles();const result=await files.save({content,name});setNotice(result.saved?'Backup saved. Keep the file in Documents or Downloads outside the app.':'Backup save cancelled.')}
   else{const url=URL.createObjectURL(new Blob([content],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);setNotice('Backup download requested. Check that the file is in Downloads before uninstalling.')}
  }catch(e){setNotice(message(e))}finally{setBusy(false)}
 }
 async function open(){
  setPending(null);setNotice('')
  if(!native()){file.current?.click();return}
  setBusy(true)
  try{androidFiles();const result=await files.open();if(result.cancelled)setNotice('Restore cancelled.');else if(typeof result.content==='string')preview(result.content);else throw new Error('No backup file was read.')}
  catch(e){setNotice(message(e))}finally{setBusy(false)}
 }
 async function webFile(selected:File|undefined){
  if(!selected)return
  setBusy(true);setPending(null);setNotice('')
  try{if(selected.size>MAX_BACKUP_BYTES)throw new Error('Backup is larger than 5 MB.');preview(await selected.text())}
  catch(e){setNotice(message(e))}finally{setBusy(false);if(file.current)file.current.value=''}
 }
 function restore(){
  if(!pending)return
  try{
   restoreProgressBackup(pending.raw,localStorage)
   // Refresh the entire WebView, not just this learner: mounted React state
   // must not write its old progress over the imported values.
   setPending(null);setNotice('Progress restored. Reloading…');window.location.reload()
  }catch(e){setNotice(message(e))}
 }
 return <section className="lab-card" aria-label="Progress backup and restore">
  <h2>Keep your progress</h2>
  <p>Save a private backup of all learners, including KidsTracing completions. No sign-in tokens, raw recordings or account keys are included. Keep the file somewhere safe: it is not encrypted.</p>
  <p>Before uninstalling, save to Documents or Downloads and check the file exists. Uninstalling this app deletes its own local data.</p>
  <div className="lab-actions"><button disabled={busy} onClick={()=>void save()}>Export progress</button><button disabled={busy} onClick={()=>void open()}>Import backup</button></div>
  <input ref={file} type="file" accept=".json,application/json" hidden onChange={e=>void webFile(e.target.files?.[0])}/>
  {pending&&<div className="lab-skill"><h3>Confirm restore</h3><p>Saved {new Date(pending.preview.createdAt).toLocaleString()}. {pending.preview.fields} progress records, {pending.preview.additionalLearners+1} learner profiles including the default learner. {pending.preview.includesTracing?'Includes tracing progress.':'No tracing progress in this file.'}</p><p>{pending.preview.replaced} existing records will be replaced. Learners and records absent from this file are kept. Export current progress first if you need both versions.</p><div className="lab-actions"><button onClick={restore}>Restore backup and reload</button><button onClick={()=>{setPending(null);setNotice('Restore cancelled. Nothing changed.')}}>Cancel</button></div></div>}
  {notice&&<p role="status">{notice}</p>}
 </section>
}
