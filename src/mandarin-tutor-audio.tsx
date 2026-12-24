import {useEffect,useRef,useState} from 'react'
import {Capacitor,registerPlugin} from '@capacitor/core'
import {canPronounce,playPronunciation,stopPronunciation} from './pronunciation'
const localVoice=registerPlugin<{speak(options:{text:string;slow:boolean}):Promise<void>;stop():Promise<void>}>('LocalMandarinVoice')
const android=Capacitor.getPlatform()==='android'
export function TutorAudio({text}:{text:string}){
 const recorded=canPronounce(text,'zh')
 const [status,setStatus]=useState('')
 const sequence=useRef(0)
 useEffect(()=>()=>{sequence.current++;stopPronunciation();if(android)void localVoice.stop().catch(()=>{})},[text])
 async function play(slow:boolean){
  const turn=++sequence.current
  setStatus('')
  stopPronunciation()
  try{
   if(android)await localVoice.stop().catch(()=>{})
   if(turn!==sequence.current)return
   if(recorded){
    const clip=slow&&canPronounce(text+' [slow]','zh')?text+' [slow]':text
    if(!await playPronunciation(clip,'zh')&&turn===sequence.current)setStatus('Recording could not play.')
   }else if(android){
    setStatus('Using installed device voice (not CosyVoice).')
    await localVoice.speak({text,slow})
    if(turn===sequence.current)setStatus('')
   }
  }catch(e){if(turn===sequence.current)setStatus(e instanceof Error?e.message:'Offline device voice unavailable. Check Android text-to-speech settings.')}
 }
 if(!recorded&&!android)return <small>Recording not available for this phrase.</small>
 return <div><button onClick={()=>void play(false)}>{recorded?'Listen to recording':'Listen · device voice'}</button>{(!recorded||canPronounce(text+' [slow]','zh'))&&<button onClick={()=>void play(true)}>Slow</button>}{status&&<p role="status">{status}</p>}</div>
}
