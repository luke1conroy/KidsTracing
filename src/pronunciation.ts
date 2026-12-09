export type PronunciationLanguage = 'en' | 'zh'

const clipTables = import.meta.glob<Record<string, string>>('./pronunciation-data/clips-*.json', {
 eager: true,
 import: 'default',
})
const clips = Object.assign(Object.create(null) as Record<string, string>, ...Object.values(clipTables))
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
