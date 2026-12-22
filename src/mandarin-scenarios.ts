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
,

  {
    "title": "Shopping for groceries",
    "turns": [
      {
        "prompt": "你想买什么？",
        "pinyin": "Nǐ xiǎng mǎi shénme?",
        "meaning": "What would you like to buy?",
        "reply": "I would like to buy some apples.",
        "choices": [
          "我想睡觉。",
          "我想买一些苹果。",
          "我不认识他。"
        ],
        "choicePinyin": [
          "Wǒ xiǎng shuìjiào.",
          "Wǒ xiǎng mǎi yìxiē píngguǒ.",
          "Wǒ bú rènshi tā."
        ],
        "correct": 1,
        "replyPinyin": "Wǒ xiǎng mǎi yìxiē píngguǒ.",
        "note": "一些 (yìxiē) means some."
      },
      {
        "prompt": "你要几个？",
        "pinyin": "Nǐ yào jǐ ge?",
        "meaning": "How many would you like?",
        "reply": "Three, please.",
        "choices": [
          "星期三。",
          "三点钟。",
          "我要三个。"
        ],
        "choicePinyin": [
          "Xīngqīsān.",
          "Sān diǎn zhōng.",
          "Wǒ yào sān ge."
        ],
        "correct": 2,
        "replyPinyin": "Wǒ yào sān ge.",
        "note": "个 (ge) is a common measure word for apples."
      },
      {
        "prompt": "还需要什么？",
        "pinyin": "Hái xūyào shénme?",
        "meaning": "What else do you need?",
        "reply": "Nothing else, thank you.",
        "choices": [
          "别的不用了，谢谢。",
          "我在学校。",
          "请问厕所在哪儿？"
        ],
        "choicePinyin": [
          "Bié de bú yòng le, xièxie.",
          "Wǒ zài xuéxiào.",
          "Qǐngwèn cèsuǒ zài nǎr?"
        ],
        "correct": 0,
        "replyPinyin": "Bié de bú yòng le, xièxie.",
        "note": "别的 (bié de) refers to other things."
      }
    ]
  },
  {
    "title": "Picking up the children",
    "turns": [
      {
        "prompt": "你来接孩子吗？",
        "pinyin": "Nǐ lái jiē háizi ma?",
        "meaning": "Are you here to pick up the children?",
        "reply": "Yes, I am here to pick them up.",
        "choices": [
          "我想买衣服。",
          "对，我来接他们。",
          "我不喝茶。"
        ],
        "choicePinyin": [
          "Wǒ xiǎng mǎi yīfu.",
          "Duì, wǒ lái jiē tāmen.",
          "Wǒ bù hē chá."
        ],
        "correct": 1,
        "replyPinyin": "Duì, wǒ lái jiē tāmen.",
        "note": "接 (jiē) can mean to pick someone up."
      },
      {
        "prompt": "孩子今天玩得很开心。",
        "pinyin": "Háizi jīntiān wán de hěn kāixīn.",
        "meaning": "Your child had a lot of fun today.",
        "reply": "That's great!",
        "choices": [
          "我不知道。",
          "我明天上班。",
          "太好了！"
        ],
        "choicePinyin": [
          "Wǒ bù zhīdào.",
          "Wǒ míngtiān shàngbān.",
          "Tài hǎo le!"
        ],
        "correct": 2,
        "replyPinyin": "Tài hǎo le!",
        "note": "太好了 (tài hǎo le) is a natural expression of delight."
      },
      {
        "prompt": "明天还来吗？",
        "pinyin": "Míngtiān hái lái ma?",
        "meaning": "Will you come again tomorrow?",
        "reply": "Yes, see you tomorrow.",
        "choices": [
          "来，明天见。",
          "我要喝咖啡。",
          "我没有苹果。"
        ],
        "choicePinyin": [
          "Lái, míngtiān jiàn.",
          "Wǒ yào hē kāfēi.",
          "Wǒ méiyǒu píngguǒ."
        ],
        "correct": 0,
        "replyPinyin": "Lái, míngtiān jiàn.",
        "note": "Repeat 来 (lái) to answer yes, then use 明天见 to say see you tomorrow."
      }
    ]
  },
  {
    "title": "Asking for help in Chinese",
    "turns": [
      {
        "prompt": "你会说中文吗？",
        "pinyin": "Nǐ huì shuō Zhōngwén ma?",
        "meaning": "Can you speak Chinese?",
        "reply": "I can speak a little.",
        "choices": [
          "我很高兴。",
          "我会说一点儿。",
          "我在做饭。"
        ],
        "choicePinyin": [
          "Wǒ hěn gāoxìng.",
          "Wǒ huì shuō yìdiǎnr.",
          "Wǒ zài zuòfàn."
        ],
        "correct": 1,
        "replyPinyin": "Wǒ huì shuō yìdiǎnr.",
        "note": "会 (huì) expresses a learned ability."
      },
      {
        "prompt": "你听得懂吗？",
        "pinyin": "Nǐ tīng de dǒng ma?",
        "meaning": "Can you understand what you hear?",
        "reply": "Please speak a little more slowly.",
        "choices": [
          "我想喝水。",
          "我现在回家。",
          "请说慢一点儿。"
        ],
        "choicePinyin": [
          "Wǒ xiǎng hē shuǐ.",
          "Wǒ xiànzài huí jiā.",
          "Qǐng shuō màn yìdiǎnr."
        ],
        "correct": 2,
        "replyPinyin": "Qǐng shuō màn yìdiǎnr.",
        "note": "慢一点儿 (màn yìdiǎnr) means a little slower."
      },
      {
        "prompt": "这样可以吗？",
        "pinyin": "Zhèyàng kěyǐ ma?",
        "meaning": "Is this okay?",
        "reply": "Yes, I understand now. Thank you.",
        "choices": [
          "可以，我现在听懂了，谢谢。",
          "我不喜欢苹果。",
          "我是学生。"
        ],
        "choicePinyin": [
          "Kěyǐ, wǒ xiànzài tīng dǒng le, xièxie.",
          "Wǒ bù xǐhuan píngguǒ.",
          "Wǒ shì xuésheng."
        ],
        "correct": 0,
        "replyPinyin": "Kěyǐ, wǒ xiànzài tīng dǒng le, xièxie.",
        "note": "听懂 (tīng dǒng) means to understand by listening."
      }
    ]
  }
] as const
