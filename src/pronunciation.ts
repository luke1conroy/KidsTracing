export type PronunciationLanguage = 'en' | 'zh'

const clipTables = import.meta.glob<Record<string, string>>('./pronunciation-data/clips-*.json', {
 eager: true,
 import: 'default',
})
const adultTables=import.meta.glob<Record<string,string>>('./pronunciation-data/adult-*.json',{eager:true,import:'default'})
const cosyTables=import.meta.glob<Record<string,string>>('./pronunciation-data/cosyvoice-*.json',{eager:true,import:'default'})
export const hasCosyVoice=Object.keys(cosyTables).length>0
const clips = Object.assign(Object.create(null) as Record<string, string>, ...Object.values(adultTables), ...Object.values(clipTables), ...Object.values(cosyTables))
let active: HTMLAudioElement | undefined

function clipFor(text:string,language:PronunciationLanguage){
 const clean=text.normalize('NFC').trim()
 return clips[language+':'+(language==='en'?clean.toUpperCase():clean)]
}

export function canPronounce(text:string,language:PronunciationLanguage):boolean{
 return Boolean(clipFor(text,language))
}

export function stopPronunciation(){
 active?.pause()
 active=undefined
}

/** Play one locally bundled recording; call from a user click/tap. */
export async function playPronunciation(text:string,language:PronunciationLanguage):Promise<boolean>{
 stopPronunciation()
 const clip=clipFor(text,language)
 if(!clip||typeof Audio==='undefined')return false
 try{
  const audio=new Audio('data:audio/mpeg;base64,'+clip)
  active=audio
  audio.addEventListener('ended',()=>{if(active===audio)active=undefined},{once:true})
  await audio.play()
  return true
 }catch{
  return false
 }
}

/** Wait for a bundled clip to finish; cancellation stops playback. */
export function playLessonClip(text:string,language:PronunciationLanguage,signal:AbortSignal):Promise<boolean>{
 return new Promise(resolve=>{
  const clip=clipFor(text,language)
  if(!clip||signal.aborted||typeof Audio==='undefined'){resolve(false);return}
  stopPronunciation()
  const audio=new Audio('data:audio/mpeg;base64,'+clip)
  active=audio
  let settled=false
  const finish=(ok:boolean)=>{
   if(settled)return
   settled=true;clearTimeout(timeout);signal.removeEventListener('abort',cancel)
   audio.removeEventListener('ended',ended);audio.removeEventListener('error',cancel)
   audio.pause();if(active===audio)active=undefined;resolve(ok)
  }
  const cancel=()=>finish(false)
  const ended=()=>finish(true)
  const timeout=setTimeout(cancel,20000)
  signal.addEventListener('abort',cancel,{once:true})
  audio.addEventListener('ended',ended,{once:true})
  audio.addEventListener('error',cancel,{once:true})
  void audio.play().catch(cancel)
 })
}
