export function voiceEndpoint(value:unknown):string|null{
 if(typeof value!=='string'||!value.trim())return null
 try{
  const url=new URL(value.trim())
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/')return null
  return url.origin+'/api/voice'
 }catch{return null}
}
