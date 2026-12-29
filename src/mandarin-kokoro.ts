import {Capacitor,registerPlugin} from '@capacitor/core'
export const kokoroVoices=[{id:3,label:'Female 1'},{id:4,label:'Female 2'},{id:5,label:'Female 3'},{id:58,label:'Male 1'},{id:59,label:'Male 2'},{id:60,label:'Male 3'}] as const
export const kokoroAudition='你好！你今天过得怎么样？你想喝茶还是喝咖啡？我想了解你的家乡。'
export type KokoroMetrics={synthesisMs:number;audioSeconds:number;playbackStartMs:number}
const kokoro=registerPlugin<{check():Promise<{available:boolean;loadMs:number}>;speak(options:{text:string;sid:number;slow:boolean;language?:'zh'|'en'}):Promise<KokoroMetrics>;stop():Promise<void>}>('LocalKokoroVoice')
export const kokoroAvailable=()=>Capacitor.getPlatform()==='android'&&Capacitor.isPluginAvailable('LocalKokoroVoice')
export async function checkKokoro(){if(!kokoroAvailable())throw Error('Kokoro is only available in the Android experiment APK.');return kokoro.check()}
export async function stopKokoro(){if(kokoroAvailable())await kokoro.stop().catch(()=>{})}
export async function speakKokoro(text:string,sid:number,signal:AbortSignal,slow=false,language:'zh'|'en'='zh'){
 if(!kokoroAvailable())throw Error('Kokoro is only available in the Android experiment APK.')
 if(language==='en'?sid!==2:!kokoroVoices.some(v=>v.id===sid))throw Error('Select a supported local language voice.')
 if(signal.aborted)return null
 const stop=()=>{void stopKokoro()};signal.addEventListener('abort',stop,{once:true})
 try{return signal.aborted?null:await kokoro.speak({text,sid,slow,language})}
 finally{signal.removeEventListener('abort',stop)}
}
