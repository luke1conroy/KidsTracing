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
 {"name":"Morning and bedtime","group":"Family life","goal":"Practise waking up, getting dressed, brushing teeth and preparing for bed."},
 {"name":"Playing with children","group":"Family life","goal":"Suggest games, take turns, praise effort and give simple instructions."},
 {"name":"School drop-off","group":"Family life","goal":"Discuss pickup times, packed lunches and school arrangements."},
 {"name":"Family meals","group":"Family life","goal":"Invite people to eat, offer more food and discuss what everyone likes."},
 {"name":"Birthdays and celebrations","group":"Family life","goal":"Wish someone a happy birthday, discuss gifts and arrange a celebration."},
 {"name":"Talking with in-laws","group":"Family life","goal":"Use polite forms of address, ask about family news and express thanks."},
 {"name":"Food preferences and allergies","group":"Everyday life","goal":"Explain food preferences, ask about ingredients and confirm fictional dietary restrictions."},
 {"name":"Paying and splitting a bill","group":"Everyday life","goal":"Ask for the bill, choose a payment method and split costs."},
 {"name":"Returns and exchanges","group":"Everyday life","goal":"Explain why an item needs returning, ask for a different size and request a receipt."},
 {"name":"Household chores","group":"Everyday life","goal":"Discuss tidying, washing clothes, cleaning and sharing responsibilities."},
 {"name":"Home repairs","group":"Everyday life","goal":"Describe a household problem and arrange a repair visit."},
 {"name":"At the airport","group":"Getting around","goal":"Check in, ask about baggage and find the departure gate."},
 {"name":"Buying train tickets","group":"Getting around","goal":"Choose a destination, departure time and one-way or return ticket."},
 {"name":"At the pharmacy","group":"Practical Mandarin","goal":"Describe everyday symptoms in a fictional situation and ask a pharmacist for help, without practising medical advice."},
 {"name":"Lost property","group":"Practical Mandarin","goal":"Describe a missing item, where you last saw it and how to contact you using fictional details."},
 {"name":"Phone calls","group":"Practical Mandarin","goal":"Answer a call, ask who is speaking, leave a message and confirm information."},
 {"name":"Internet and phones","group":"Practical Mandarin","goal":"Ask for Wi-Fi, explain a connection problem and request help with a device."},
 {"name":"Exercise and sports","group":"Social life","goal":"Discuss sports, exercise routines and when to meet for a game."},
 {"name":"Chinese festivals","group":"Social life","goal":"Discuss Spring Festival, Mid-Autumn Festival, greetings and family traditions."},
 {"name":"Telling a story","group":"Conversation skills","goal":"Tell a short story in chronological order with past events and follow-up details."},
 {"name":"Giving opinions","group":"Conversation skills","goal":"Express agreement and disagreement politely, give reasons and ask for another person's opinion."},
 {"name":"Comparing options","group":"Conversation skills","goal":"Compare size, price, convenience and personal preferences before deciding."},
 {"name":"Making invitations","group":"Conversation skills","goal":"Invite someone to an activity, accept or politely decline and arrange another time."},
 {"name":"Yesterday and tomorrow","group":"Conversation skills","goal":"Describe yesterday's activities and explain what you plan to do tomorrow."},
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
