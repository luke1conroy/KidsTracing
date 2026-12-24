/** Guided conversation objectives. No network or provider dependency. */
export const tutorTopics=[
 {name:'Greetings and introductions',group:'Foundations',goal:'Introduce yourself, ask someone their name and exchange greetings.'},
 {name:'Numbers and prices',group:'Foundations',goal:'Say numbers, ask how much something costs and confirm a price.'},
 {name:'Time and dates',group:'Foundations',goal:'Ask and answer questions about dates, clock times and plans.'},
 {name:'Family and home',group:'Foundations',goal:'Describe your family, rooms at home and everyday activities.'},
 {name:'Daily routines',group:'Foundations',goal:'Describe a typical day and ask another person about their routine.'},
 {name:'Ordering food',group:'Everyday life',goal:'Order a meal and drink, ask about ingredients and request the bill.'},
 {name:'Shopping',group:'Everyday life',goal:'Ask for sizes, compare prices and decide whether to buy something.'},
 {name:'Coffee and tea',group:'Everyday life',goal:'Order a drink, choose temperature and sweetness, and politely change an order.'},
 {name:'Supermarket',group:'Everyday life',goal:'Find groceries, ask about quantities and pay at the checkout.'},
 {name:'Cooking at home',group:'Everyday life',goal:'Discuss ingredients, quantities and simple cooking steps.'},
 {name:'Directions',group:'Getting around',goal:'Ask for directions, understand left and right, and confirm a destination.'},
 {name:'Travel',group:'Getting around',goal:'Ask about transport, tickets, times and delays.'},
 {name:'Hotel check-in',group:'Getting around',goal:'Confirm a booking, ask about facilities and report a simple problem.'},
 {name:'Taxi and public transport',group:'Getting around',goal:'Explain a destination, ask about the fare and confirm where to get off.'},
 {name:'Weather and plans',group:'Social life',goal:'Talk about the weather and suggest or change plans.'},
 {name:'Hobbies and interests',group:'Social life',goal:'Describe what you like doing, ask follow-up questions and explain preferences.'},
 {name:'Visiting relatives',group:'Social life',goal:'Greet relatives politely, offer or accept food and make small talk.'},
 {name:'School and children',group:'Social life',goal:'Discuss a child’s routine, school activities and simple arrangements using fictional details.'},
 {name:'Work and technology',group:'Social life',goal:'Explain your job in simple Mandarin and discuss an everyday technical problem without confidential details.'},
 {name:'Appointments',group:'Practical Mandarin',goal:'Arrange, confirm or reschedule an everyday appointment.'},
 {name:'Asking for help',group:'Practical Mandarin',goal:'Explain a simple problem, ask for assistance and confirm instructions.'},
 {name:'Free conversation',group:'Practical Mandarin',goal:'Follow the learner’s interests while practising relevant vocabulary and conversational repair.'},
] as const
export const tutorLevels=['Beginner','Elementary','Intermediate'] as const
export const tutorDurations=[5,10,15] as const
export function lessonInstructions(topic:string,level:string,minutes:number){
 const lesson=tutorTopics.find(t=>t.name===topic)??tutorTopics[0]
 const difficulty=level==='Intermediate'
  ?'Use mostly Mandarin, natural multi-clause sentences and follow-up questions. Ask for explanations and opinions. Give English help when requested.'
  :level==='Elementary'
   ?'Use short natural sentences, everyday follow-up questions and mostly familiar vocabulary. Give an English hint only when needed.'
   :'Use short, high-frequency Mandarin phrases, teach no more than five new expressions at a time and provide English support after each question.'
 const duration=tutorDurations.some(m=>m===minutes)?minutes:5
 return 'Lesson objective: '+lesson.goal+' Target about '+duration+' minutes (not a strict timer). '+difficulty+' Start with a brief warm-up, then role-play the scenario, gradually reduce hints and finish with a short recall check. If I struggle, simplify or repeat; if I succeed, vary the question. Prioritise a natural exchange rather than a lecture. Do not invent completed practice or score pronunciation precisely from a transcript.'
}
