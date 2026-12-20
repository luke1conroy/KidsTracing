import {canPronounce,playLessonClip} from './pronunciation'
export function speakLine(text:string,language:'zh'|'en',signal:AbortSignal,slow=false):Promise<boolean>{
 if(signal.aborted)return Promise.resolve(false)
 if(slow&&canPronounce(text+' [slow]',language))return playLessonClip(text+' [slow]',language,signal)
 if(canPronounce(text,language)&&!slow)return playLessonClip(text,language,signal)
 if(!('speechSynthesis' in window))return Promise.resolve(false)
 const synth=window.speechSynthesis
 const voices=synth.getVoices().filter(v=>v.localService&&v.lang.toLowerCase().startsWith(language))
 const voice=voices.find(v=>language==='zh'&&v.lang.toLowerCase()==='zh-cn')??voices[0]
 if(!voice)return canPronounce(text,language)?playLessonClip(text,language,signal):Promise.resolve(false)
 return new Promise(resolve=>{
  const u=new SpeechSynthesisUtterance(text);u.voice=voice;u.lang=voice.lang;u.rate=slow ? .72 : .95
  let done=false
  const finish=(ok:boolean)=>{if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',cancel);u.onend=null;u.onerror=null;resolve(ok)}
  const cancel=()=>{finish(false);synth.cancel()}
  const timer=setTimeout(cancel,25000)
  signal.addEventListener('abort',cancel,{once:true})
  u.onend=()=>finish(true);u.onerror=()=>finish(false)
  try{synth.speak(u)}catch{finish(false)}
 })
}
