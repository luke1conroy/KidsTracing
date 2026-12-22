export const liveTopics=[
 {id:'everyday',label:'Everyday conversation',goal:'Exchange greetings and ask how the learner is.'},
 {id:'family',label:'Family and home',goal:'Role-play a short everyday conversation about family life, meals or home routines. Use fictional details, not private personal information.'},
 {id:'food',label:'Ordering food',goal:'Role-play a server in a restaurant. Ask what the learner wants to eat and drink.'},
 {id:'shopping',label:'Shopping and prices',goal:'Role-play a shop assistant. Practise quantities, prices and polite requests.'},
 {id:'travel',label:'Getting around',goal:'Role-play asking for directions and finding public transport.'},
 {id:'work',label:'Work and introductions',goal:'Practise simple introductions and talking about a fictional job or daily schedule.'},
 {id:'help',label:'Understanding Mandarin',goal:'Practise asking someone to repeat, speak more slowly or explain a word.'}
] as const
export function openingInstruction(topic:string,pace:string):string{
 const selected=liveTopics.find(t=>t.id===topic)??liveTopics[0]
 const speed=pace==='slow'?'Use very short beginner phrases, speak extra slowly, and pause between clauses.':'Speak at a gentle, natural beginner pace.'
 return 'Begin a friendly role-play. '+selected.goal+' '+speed+' Ask one easy question at a time. Accept natural alternative replies, gently correct at most one important mistake per turn, and invite the learner to try again. Never invent pronunciation errors. Include the learning card for each spoken reply.'
}
