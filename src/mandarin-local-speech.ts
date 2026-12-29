import {useEffect,useRef,useState} from 'react'
import {Capacitor,registerPlugin} from '@capacitor/core'
import {SpeechSessionGate} from './mandarin-speech-session.ts'

type LocalSpeech={available():Promise<{available:boolean}>;checkPermissions():Promise<{microphone:string}>;requestPermissions():Promise<{microphone:string}>;listen():Promise<{transcript:string}>;stop():Promise<void>;cancel():Promise<void>}
const localSpeech=registerPlugin<LocalSpeech>('LocalMandarinSpeech')
type Phase='idle'|'preparing'|'listening'|'finishing'
/** A single local recognition session. Ignore late results after cancellation or navigation. */
export function useLocalMandarinSpeech(){
 const [available,setAvailable]=useState(false)
 const [phase,setPhase]=useState<Phase>('idle')
 const gate=useRef(new SpeechSessionGate()).current
 useEffect(()=>{
  if(Capacitor.getPlatform()!=='android'||!Capacitor.isPluginAvailable('LocalMandarinSpeech'))return
  let active=true
  void localSpeech.available().then(r=>{if(active)setAvailable(r.available)}).catch(()=>{})
  return()=>{active=false;const token=gate.cancel();if(token!==null){gate.finish(token);void localSpeech.cancel().catch(()=>{})}}
 },[])
 async function start(onResult:(transcript:string)=>void,onError:(message:string)=>void){
  if(!available)return
  const token=gate.begin()
  if(token===null)return
  setPhase('preparing')
  try{
   let permission=await localSpeech.checkPermissions()
   if(!gate.isCurrent(token))return
   if(permission.microphone!=='granted')permission=await localSpeech.requestPermissions()
   if(!gate.isCurrent(token))return
   if(permission.microphone!=='granted')throw Error('Microphone permission denied. Type your reply instead.')
   setPhase('listening')
   const result=await localSpeech.listen()
   if(gate.isCurrent(token))onResult(result.transcript)
  }catch(e){if(gate.isCurrent(token))onError(e instanceof Error?e.message:'On-device speech could not finish. Try again or type your reply.')}
  finally{if(gate.finish(token))setPhase('idle')}
 }
 async function stop(onError:(message:string)=>void){
  if(phase!=='listening')return
  const token=gate.current()
  setPhase('finishing')
  try{await localSpeech.stop()}catch{if(gate.isCurrent(token))onError('Could not stop listening. Wait for the result or cancel.')}
 }
 async function cancel(){
  const token=gate.cancel()
  if(token===null)return
  setPhase('finishing')
  try{await localSpeech.cancel()}catch{}
  finally{if(gate.finish(token))setPhase('idle')}
 }
 return {available,phase,start,stop,cancel}
}
