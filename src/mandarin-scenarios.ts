export const scenarios=[
 {title:'At home',turns:[
 {prompt:'你吃饭了吗？',pinyin:'Nǐ chī fàn le ma?',meaning:'Have you eaten?',reply:'Not yet.',choices:['还没有。','我很好。','明天见。'],choicePinyin:["Hái méiyǒu.","Wǒ hěn hǎo.","Míngtiān jiàn."],correct:0,replyPinyin:'Hái méiyǒu.',note:'还没有 (hái méiyǒu) means not yet.'},
 {prompt:'你想吃什么？',pinyin:'Nǐ xiǎng chī shénme?',meaning:'What do you want to eat?',reply:'I want to eat noodles.',choices:['我想喝水。','我想吃面条。','我不懂。'],choicePinyin:["Wǒ xiǎng hē shuǐ.","Wǒ xiǎng chī miàntiáo.","Wǒ bù dǒng."],correct:1,replyPinyin:'Wǒ xiǎng chī miàntiáo.',note:'想 (xiǎng) + verb expresses what you want to do.'},
 {prompt:'你要喝水吗？',pinyin:'Nǐ yào hē shuǐ ma?',meaning:'Do you want water?',reply:'Yes, thank you.',choices:['不用了。','对不起。','要，谢谢。'],choicePinyin:["Bú yòng le.","Duìbuqǐ.","Yào, xièxie."],correct:2,replyPinyin:'Yào, xièxie.',note:'Repeat the verb 要 (yào) to answer affirmatively.'}]},
 {title:'Ordering food',turns:[
 {prompt:'你想点什么？',pinyin:'Nǐ xiǎng diǎn shénme?',meaning:'What would you like to order?',reply:'I would like a bowl of rice.',choices:['我要一碗米饭。','我要回家。','我不知道。'],choicePinyin:["Wǒ yào yì wǎn mǐfàn.","Wǒ yào huí jiā.","Wǒ bù zhīdào."],correct:0,replyPinyin:'Wǒ yào yì wǎn mǐfàn.',note:'碗 (wǎn) is a measure word for bowls.'},
 {prompt:'还要别的吗？',pinyin:'Hái yào bié de ma?',meaning:'Anything else?',reply:'Nothing else, thank you.',choices:['多少钱？','不用了，谢谢。','请再说一遍。'],choicePinyin:["Duōshao qián?","Bú yòng le, xièxie.","Qǐng zài shuō yí biàn."],correct:1,replyPinyin:'Bú yòng le, xièxie.',note:'不用了 (bú yòng le) politely declines an offer.'}]},
 {title:'Getting around',turns:[
 {prompt:'你要去哪儿？',pinyin:'Nǐ yào qù nǎr?',meaning:'Where are you going?',reply:'I am going to the train station.',choices:['我去学校。','我在家。','我要去火车站。'],choicePinyin:["Wǒ qù xuéxiào.","Wǒ zài jiā.","Wǒ yào qù huǒchēzhàn."],correct:2,replyPinyin:'Wǒ yào qù huǒchēzhàn.',note:'去 (qù) + place expresses a destination.'},
 {prompt:'你听懂了吗？',pinyin:'Nǐ tīng dǒng le ma?',meaning:'Did you understand?',reply:'Please say it again.',choices:['请再说一遍。','我吃过了。','很好吃。'],choicePinyin:["Qǐng zài shuō yí biàn.","Wǒ chī guo le.","Hěn hǎochī."],correct:0,replyPinyin:'Qǐng zài shuō yí biàn.',note:'再 (zài) + verb means to do something again.'}]}
,
  {
    "title": "Meeting someone",
    "turns": [
      {
        "prompt": "你叫什么名字？",
        "pinyin": "Nǐ jiào shénme míngzi?",
        "meaning": "What is your name?",
        "reply": "My name is Li Ming.",
        "choices": [
          "我叫李明。",
          "我很好。",
          "我在家。"
        ],
        "choicePinyin": [
          "Wǒ jiào Lǐ Míng.",
          "Wǒ hěn hǎo.",
          "Wǒ zài jiā."
        ],
        "correct": 0,
        "replyPinyin": "Wǒ jiào Lǐ Míng.",
        "note": "叫 (jiào) introduces your name."
      },
      {
        "prompt": "你是哪国人？",
        "pinyin": "Nǐ shì nǎ guó rén?",
        "meaning": "What country are you from?",
        "reply": "I am Irish.",
        "choices": [
          "我是老师。",
          "我是爱尔兰人。",
          "我想喝水。"
        ],
        "choicePinyin": [
          "Wǒ shì lǎoshī.",
          "Wǒ shì Ài'ěrlán rén.",
          "Wǒ xiǎng hē shuǐ."
        ],
        "correct": 1,
        "replyPinyin": "Wǒ shì Ài'ěrlán rén.",
        "note": "国 (guó) means country."
      }
    ]
  },
  {
    "title": "Shopping for clothes",
    "turns": [
      {
        "prompt": "你喜欢这件吗？",
        "pinyin": "Nǐ xǐhuan zhè jiàn ma?",
        "meaning": "Do you like this one?",
        "reply": "Yes, I like it.",
        "choices": [
          "我不知道。",
          "我很累。",
          "我喜欢。"
        ],
        "choicePinyin": [
          "Wǒ bù zhīdào.",
          "Wǒ hěn lèi.",
          "Wǒ xǐhuan."
        ],
        "correct": 2,
        "replyPinyin": "Wǒ xǐhuan.",
        "note": "件 (jiàn) is a measure word for clothing."
      },
      {
        "prompt": "你要买这件吗？",
        "pinyin": "Nǐ yào mǎi zhè jiàn ma?",
        "meaning": "Do you want to buy this one?",
        "reply": "How much does it cost?",
        "choices": [
          "多少钱？",
          "几点了？",
          "你好吗？"
        ],
        "choicePinyin": [
          "Duōshao qián?",
          "Jǐ diǎn le?",
          "Nǐ hǎo ma?"
        ],
        "correct": 0,
        "replyPinyin": "Duōshao qián?",
        "note": "多少钱 asks the price."
      }
    ]
  },
  {
    "title": "Making weekend plans",
    "turns": [
      {
        "prompt": "周末你想做什么？",
        "pinyin": "Zhōumò nǐ xiǎng zuò shénme?",
        "meaning": "What do you want to do this weekend?",
        "reply": "I want to go to the park.",
        "choices": [
          "我想睡觉。",
          "我想去公园。",
          "我不饿。"
        ],
        "choicePinyin": [
          "Wǒ xiǎng shuìjiào.",
          "Wǒ xiǎng qù gōngyuán.",
          "Wǒ bú è."
        ],
        "correct": 1,
        "replyPinyin": "Wǒ xiǎng qù gōngyuán.",
        "note": "想去 (xiǎng qù) means want to go."
      },
      {
        "prompt": "我们几点见面？",
        "pinyin": "Wǒmen jǐ diǎn jiànmiàn?",
        "meaning": "What time shall we meet?",
        "reply": "Ten in the morning.",
        "choices": [
          "明天见。",
          "在家里。",
          "上午十点。"
        ],
        "choicePinyin": [
          "Míngtiān jiàn.",
          "Zài jiālǐ.",
          "Shàngwǔ shí diǎn."
        ],
        "correct": 2,
        "replyPinyin": "Shàngwǔ shí diǎn.",
        "note": "上午 (shàngwǔ) means before noon."
      }
    ]
  }
,
  {
    "title": "At the café",
    "turns": [
      {
        "prompt": "你想喝什么？",
        "pinyin": "Nǐ xiǎng hē shénme?",
        "meaning": "What would you like to drink?",
        "reply": "A cup of coffee, please.",
        "choices": [
          "请给我一杯咖啡。",
          "我想回家。",
          "我在工作。"
        ],
        "choicePinyin": [
          "Qǐng gěi wǒ yì bēi kāfēi.",
          "Wǒ xiǎng huí jiā.",
          "Wǒ zài gōngzuò."
        ],
        "correct": 0,
        "replyPinyin": "Qǐng gěi wǒ yì bēi kāfēi.",
        "note": "杯 (bēi) counts cups."
      },
      {
        "prompt": "要加牛奶吗？",
        "pinyin": "Yào jiā niúnǎi ma?",
        "meaning": "Would you like milk?",
        "reply": "A little, thank you.",
        "choices": [
          "不用了。",
          "加一点，谢谢。",
          "我不知道。"
        ],
        "choicePinyin": [
          "Bú yòng le.",
          "Jiā yìdiǎn, xièxie.",
          "Wǒ bù zhīdào."
        ],
        "correct": 1,
        "replyPinyin": "Jiā yìdiǎn, xièxie.",
        "note": "一点 (yìdiǎn) means a little."
      }
    ]
  },
  {
    "title": "Talking about work",
    "turns": [
      {
        "prompt": "你做什么工作？",
        "pinyin": "Nǐ zuò shénme gōngzuò?",
        "meaning": "What do you do for work?",
        "reply": "I am a software engineer.",
        "choices": [
          "我是学生。",
          "我在家。",
          "我是软件工程师。"
        ],
        "choicePinyin": [
          "Wǒ shì xuésheng.",
          "Wǒ zài jiā.",
          "Wǒ shì ruǎnjiàn gōngchéngshī."
        ],
        "correct": 2,
        "replyPinyin": "Wǒ shì ruǎnjiàn gōngchéngshī.",
        "note": "软件 (ruǎnjiàn) means software."
      },
      {
        "prompt": "你今天忙吗？",
        "pinyin": "Nǐ jīntiān máng ma?",
        "meaning": "Are you busy today?",
        "reply": "A little busy.",
        "choices": [
          "有点忙。",
          "很好吃。",
          "明天见。"
        ],
        "choicePinyin": [
          "Yǒudiǎn máng.",
          "Hěn hǎochī.",
          "Míngtiān jiàn."
        ],
        "correct": 0,
        "replyPinyin": "Yǒudiǎn máng.",
        "note": "有点 (yǒudiǎn) means somewhat."
      }
    ]
  },
  {
    "title": "Talking about family",
    "turns": [
      {
        "prompt": "你有孩子吗？",
        "pinyin": "Nǐ yǒu háizi ma?",
        "meaning": "Do you have children?",
        "reply": "I have two children.",
        "choices": [
          "我没有时间。",
          "我有两个孩子。",
          "我喜欢咖啡。"
        ],
        "choicePinyin": [
          "Wǒ méiyǒu shíjiān.",
          "Wǒ yǒu liǎng ge háizi.",
          "Wǒ xǐhuan kāfēi."
        ],
        "correct": 1,
        "replyPinyin": "Wǒ yǒu liǎng ge háizi.",
        "note": "Use 两 (liǎng) before a measure word."
      },
      {
        "prompt": "孩子们在哪儿？",
        "pinyin": "Háizimen zài nǎr?",
        "meaning": "Where are the children?",
        "reply": "They are at home.",
        "choices": [
          "他们很忙。",
          "他们在学校。",
          "他们在家。"
        ],
        "choicePinyin": [
          "Tāmen hěn máng.",
          "Tāmen zài xuéxiào.",
          "Tāmen zài jiā."
        ],
        "correct": 2,
        "replyPinyin": "Tāmen zài jiā.",
        "note": "在 (zài) indicates location."
      }
    ]
  }
] as const
