/** A recognition request owns a generation until it finishes or is cancelled.
 * Stale native callbacks must not mutate the UI of a newer conversation. */
export class SpeechSessionGate {
 private generation=0
 private busy=false
 begin():number|null{
  if(this.busy)return null
  this.busy=true
  return ++this.generation
 }
 isCurrent(token:number):boolean{return this.busy&&this.generation===token}
 current():number{return this.generation}
 cancel():number|null{
  if(!this.busy)return null
  return ++this.generation
 }
 finish(token:number):boolean{
  if(!this.isCurrent(token))return false
  this.busy=false
  return true
 }
}
