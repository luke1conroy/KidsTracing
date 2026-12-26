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
,

  {
    "title": "Morning routine",
    "turns": [
      {
        "prompt": "你起床了吗？",
        "pinyin": "Nǐ qǐchuáng le ma?",
        "meaning": "Are you up yet?",
        "reply": "I'm getting up now.",
        "choices": [
          "我现在起床。",
          "我要睡觉。",
          "我在学校。"
        ],
        "choicePinyin": [
          "Wǒ xiànzài qǐchuáng.",
          "Wǒ yào shuìjiào.",
          "Wǒ zài xuéxiào."
        ],
        "correct": 0,
        "replyPinyin": "Wǒ xiànzài qǐchuáng.",
        "note": "现在 (xiànzài) means now."
      },
      {
        "prompt": "你刷牙了吗？",
        "pinyin": "Nǐ shuā yá le ma?",
        "meaning": "Have you brushed your teeth?",
        "reply": "Not yet, I'll brush them now.",
        "choices": [
          "我吃过了。",
          "还没有，我现在去刷。",
          "我不渴。"
        ],
        "choicePinyin": [
          "Wǒ chī guo le.",
          "Hái méiyǒu, wǒ xiànzài qù shuā.",
          "Wǒ bù kě."
        ],
        "correct": 1,
        "replyPinyin": "Hái méiyǒu, wǒ xiànzài qù shuā.",
        "note": "刷牙 (shuā yá) means brush your teeth."
      },
      {
        "prompt": "早饭想吃什么？",
        "pinyin": "Zǎofàn xiǎng chī shénme?",
        "meaning": "What would you like for breakfast?",
        "reply": "I'd like eggs.",
        "choices": [
          "我要出门。",
          "我很累。",
          "我想吃鸡蛋。"
        ],
        "choicePinyin": [
          "Wǒ yào chūmén.",
          "Wǒ hěn lèi.",
          "Wǒ xiǎng chī jīdàn."
        ],
        "correct": 2,
        "replyPinyin": "Wǒ xiǎng chī jīdàn.",
        "note": "早饭 (zǎofàn) means breakfast."
      }
    ]
  },
  {
    "title": "Playing with children",
    "turns": [
      {
        "prompt": "我们玩什么？",
        "pinyin": "Wǒmen wán shénme?",
        "meaning": "What shall we play?",
        "reply": "Let's play football.",
        "choices": [
          "我想买苹果。",
          "我们踢足球吧。",
          "我在上班。"
        ],
        "choicePinyin": [
          "Wǒ xiǎng mǎi píngguǒ.",
          "Wǒmen tī zúqiú ba.",
          "Wǒ zài shàngbān."
        ],
        "correct": 1,
        "replyPinyin": "Wǒmen tī zúqiú ba.",
        "note": "吧 (ba) softens a suggestion."
      },
      {
        "prompt": "现在轮到谁了？",
        "pinyin": "Xiànzài lúndào shéi le?",
        "meaning": "Whose turn is it now?",
        "reply": "It's your turn.",
        "choices": [
          "轮到你了。",
          "我不知道路。",
          "今天很冷。"
        ],
        "choicePinyin": [
          "Lúndào nǐ le.",
          "Wǒ bù zhīdào lù.",
          "Jīntiān hěn lěng."
        ],
        "correct": 0,
        "replyPinyin": "Lúndào nǐ le.",
        "note": "轮到 (lúndào) means it is someone's turn."
      },
      {
        "prompt": "我们再玩一次好吗？",
        "pinyin": "Wǒmen zài wán yí cì hǎo ma?",
        "meaning": "Shall we play one more time?",
        "reply": "Okay, one more time.",
        "choices": [
          "我不喝茶。",
          "我去买票。",
          "好，再玩一次。"
        ],
        "choicePinyin": [
          "Wǒ bù hē chá.",
          "Wǒ qù mǎi piào.",
          "Hǎo, zài wán yí cì."
        ],
        "correct": 2,
        "replyPinyin": "Hǎo, zài wán yí cì.",
        "note": "一次 (yí cì) means once."
      }
    ]
  },
  {
    "title": "Visiting relatives",
    "turns": [
      {
        "prompt": "你们来了！快进来。",
        "pinyin": "Nǐmen lái le! Kuài jìnlái.",
        "meaning": "You're here! Come in.",
        "reply": "Hello, it's been a long time.",
        "choices": [
          "多少钱？",
          "我不认识路。",
          "你好，好久不见。"
        ],
        "choicePinyin": [
          "Duōshao qián?",
          "Wǒ bú rènshi lù.",
          "Nǐ hǎo, hǎojiǔ bú jiàn."
        ],
        "correct": 2,
        "replyPinyin": "Nǐ hǎo, hǎojiǔ bú jiàn.",
        "note": "好久不见 (hǎojiǔ bú jiàn) means long time no see."
      },
      {
        "prompt": "要不要喝点茶？",
        "pinyin": "Yào bu yào hē diǎn chá?",
        "meaning": "Would you like some tea?",
        "reply": "Yes, thank you.",
        "choices": [
          "好，谢谢。",
          "我去火车站。",
          "明天上班。"
        ],
        "choicePinyin": [
          "Hǎo, xièxie.",
          "Wǒ qù huǒchēzhàn.",
          "Míngtiān shàngbān."
        ],
        "correct": 0,
        "replyPinyin": "Hǎo, xièxie.",
        "note": "要不要 is a natural way to offer something."
      },
      {
        "prompt": "最近怎么样？",
        "pinyin": "Zuìjìn zěnmeyàng?",
        "meaning": "How have you been lately?",
        "reply": "Pretty good, how about you?",
        "choices": [
          "我想买票。",
          "挺好的，你呢？",
          "我没有零钱。"
        ],
        "choicePinyin": [
          "Wǒ xiǎng mǎi piào.",
          "Tǐng hǎo de, nǐ ne?",
          "Wǒ méiyǒu língqián."
        ],
        "correct": 1,
        "replyPinyin": "Tǐng hǎo de, nǐ ne?",
        "note": "挺 (tǐng) means quite or pretty."
      }
    ]
  },
  {
    "title": "Food ingredients",
    "turns": [
      {
        "prompt": "您想点什么？",
        "pinyin": "Nín xiǎng diǎn shénme?",
        "meaning": "What would you like to order?",
        "reply": "Does this dish contain peanuts?",
        "choices": [
          "这道菜里有花生吗？",
          "我想去公园。",
          "我今天不上班。"
        ],
        "choicePinyin": [
          "Zhè dào cài li yǒu huāshēng ma?",
          "Wǒ xiǎng qù gōngyuán.",
          "Wǒ jīntiān bú shàngbān."
        ],
        "correct": 0,
        "replyPinyin": "Zhè dào cài li yǒu huāshēng ma?",
        "note": "道 (dào) is a measure word for dishes."
      },
      {
        "prompt": "有，您对花生过敏吗？",
        "pinyin": "Yǒu, nín duì huāshēng guòmǐn ma?",
        "meaning": "Yes. Are you allergic to peanuts?",
        "reply": "Yes, I am allergic to peanuts.",
        "choices": [
          "我喜欢这个颜色。",
          "对，我对花生过敏。",
          "我想坐地铁。"
        ],
        "choicePinyin": [
          "Wǒ xǐhuan zhège yánsè.",
          "Duì, wǒ duì huāshēng guòmǐn.",
          "Wǒ xiǎng zuò dìtiě."
        ],
        "correct": 1,
        "replyPinyin": "Duì, wǒ duì huāshēng guòmǐn.",
        "note": "对……过敏 (duì ... guòmǐn) means allergic to."
      },
      {
        "prompt": "那您看看别的菜吧。",
        "pinyin": "Nà nín kànkan bié de cài ba.",
        "meaning": "Then have a look at another dish.",
        "reply": "Could you confirm that this one has no peanuts?",
        "choices": [
          "现在几点？",
          "我叫李明。",
          "能确认这道菜没有花生吗？"
        ],
        "choicePinyin": [
          "Xiànzài jǐ diǎn?",
          "Wǒ jiào Lǐ Míng.",
          "Néng quèrèn zhè dào cài méiyǒu huāshēng ma?"
        ],
        "correct": 2,
        "replyPinyin": "Néng quèrèn zhè dào cài méiyǒu huāshēng ma?",
        "note": "确认 (quèrèn) means confirm. In real life also ask about cross-contact."
      }
    ]
  },
  {
    "title": "Buying train tickets",
    "turns": [
      {
        "prompt": "您要去哪儿？",
        "pinyin": "Nín yào qù nǎr?",
        "meaning": "Where would you like to go?",
        "reply": "I'd like to go to Beijing.",
        "choices": [
          "我想吃面条。",
          "我要去北京。",
          "我要买衣服。"
        ],
        "choicePinyin": [
          "Wǒ xiǎng chī miàntiáo.",
          "Wǒ yào qù Běijīng.",
          "Wǒ yào mǎi yīfu."
        ],
        "correct": 1,
        "replyPinyin": "Wǒ yào qù Běijīng.",
        "note": "您 (nín) is a polite form of you."
      },
      {
        "prompt": "要单程票还是往返票？",
        "pinyin": "Yào dānchéngpiào háishi wǎngfǎnpiào?",
        "meaning": "One-way or return ticket?",
        "reply": "A return ticket, please.",
        "choices": [
          "我要一杯水。",
          "我不认识他。",
          "我要往返票。"
        ],
        "choicePinyin": [
          "Wǒ yào yì bēi shuǐ.",
          "Wǒ bú rènshi tā.",
          "Wǒ yào wǎngfǎnpiào."
        ],
        "correct": 2,
        "replyPinyin": "Wǒ yào wǎngfǎnpiào.",
        "note": "还是 (háishi) gives alternatives in a question."
      },
      {
        "prompt": "您想几点出发？",
        "pinyin": "Nín xiǎng jǐ diǎn chūfā?",
        "meaning": "What time would you like to depart?",
        "reply": "Around nine in the morning.",
        "choices": [
          "早上九点左右。",
          "星期五见。",
          "我在家。"
        ],
        "choicePinyin": [
          "Zǎoshang jiǔ diǎn zuǒyòu.",
          "Xīngqīwǔ jiàn.",
          "Wǒ zài jiā."
        ],
        "correct": 0,
        "replyPinyin": "Zǎoshang jiǔ diǎn zuǒyòu.",
        "note": "左右 (zuǒyòu) after a time means approximately."
      }
    ]
  },
  {
    "title": "Returning an item",
    "turns": [
      {
        "prompt": "您好，需要帮忙吗？",
        "pinyin": "Nín hǎo, xūyào bāngmáng ma?",
        "meaning": "Hello, do you need help?",
        "reply": "I'd like to return this item of clothing.",
        "choices": [
          "我想喝牛奶。",
          "我在做饭。",
          "我想退这件衣服。"
        ],
        "choicePinyin": [
          "Wǒ xiǎng hē niúnǎi.",
          "Wǒ zài zuòfàn.",
          "Wǒ xiǎng tuì zhè jiàn yīfu."
        ],
        "correct": 2,
        "replyPinyin": "Wǒ xiǎng tuì zhè jiàn yīfu.",
        "note": "退 (tuì) means return in a shopping context."
      },
      {
        "prompt": "为什么要退呢？",
        "pinyin": "Wèishénme yào tuì ne?",
        "meaning": "Why would you like to return it?",
        "reply": "It's too small.",
        "choices": [
          "太小了。",
          "太热了。",
          "我在学校。"
        ],
        "choicePinyin": [
          "Tài xiǎo le.",
          "Tài rè le.",
          "Wǒ zài xuéxiào."
        ],
        "correct": 0,
        "replyPinyin": "Tài xiǎo le.",
        "note": "太……了 (tài ... le) expresses too much of something."
      },
      {
        "prompt": "您有小票吗？",
        "pinyin": "Nín yǒu xiǎopiào ma?",
        "meaning": "Do you have the receipt?",
        "reply": "Yes, here it is.",
        "choices": [
          "我不会游泳。",
          "有，在这里。",
          "我想去公园。"
        ],
        "choicePinyin": [
          "Wǒ bú huì yóuyǒng.",
          "Yǒu, zài zhèlǐ.",
          "Wǒ xiǎng qù gōngyuán."
        ],
        "correct": 1,
        "replyPinyin": "Yǒu, zài zhèlǐ.",
        "note": "小票 (xiǎopiào) is a shop receipt."
      }
    ]
  }

,

  {
    "title": "Planning a family day out",
    "turns": [
      {
        "prompt": "明天我们去哪儿玩？",
        "pinyin": "Míngtiān wǒmen qù nǎr wán?",
        "meaning": "Where shall we go tomorrow?",
        "reply": "Let's go to the zoo.",
        "choices": [
          "我们去动物园吧。",
          "我们去图书馆吧。",
          "我们去游泳吧。"
        ],
        "choicePinyin": [
          "Wǒmen qù dòngwùyuán ba.",
          "Wǒmen qù túshūguǎn ba.",
          "Wǒmen qù yóuyǒng ba."
        ],
        "correct": 0,
        "replyPinyin": "Wǒmen qù dòngwùyuán ba.",
        "note": "吧 (ba) makes a suggestion."
      },
      {
        "prompt": "我们几点出发？",
        "pinyin": "Wǒmen jǐ diǎn chūfā?",
        "meaning": "What time shall we leave?",
        "reply": "Let's leave at nine.",
        "choices": [
          "我们十点出发吧。",
          "我们九点出发吧。",
          "我们下午出发吧。"
        ],
        "choicePinyin": [
          "Wǒmen shí diǎn chūfā ba.",
          "Wǒmen jiǔ diǎn chūfā ba.",
          "Wǒmen xiàwǔ chūfā ba."
        ],
        "correct": 1,
        "replyPinyin": "Wǒmen jiǔ diǎn chūfā ba.",
        "note": "Put the time before the verb."
      },
      {
        "prompt": "怎么去比较方便？",
        "pinyin": "Zěnme qù bǐjiào fāngbiàn?",
        "meaning": "How is it more convenient to get there?",
        "reply": "Driving is more convenient.",
        "choices": [
          "坐公交车比较方便。",
          "走路比较方便。",
          "开车比较方便。"
        ],
        "choicePinyin": [
          "Zuò gōngjiāochē bǐjiào fāngbiàn.",
          "Zǒulù bǐjiào fāngbiàn.",
          "Kāichē bǐjiào fāngbiàn."
        ],
        "correct": 2,
        "replyPinyin": "Kāichē bǐjiào fāngbiàn.",
        "note": "比较 (bǐjiào) means relatively or comparatively."
      },
      {
        "prompt": "要不要带午饭？",
        "pinyin": "Yào bu yào dài wǔfàn?",
        "meaning": "Shall we bring lunch?",
        "reply": "Yes, let's bring some sandwiches.",
        "choices": [
          "要，带几个三明治吧。",
          "不用，我们在那儿吃。",
          "带点水果就行。"
        ],
        "choicePinyin": [
          "Yào, dài jǐ ge sānmíngzhì ba.",
          "Bú yòng, wǒmen zài nàr chī.",
          "Dài diǎn shuǐguǒ jiù xíng."
        ],
        "correct": 0,
        "replyPinyin": "Yào, dài jǐ ge sānmíngzhì ba.",
        "note": "带 (dài) means bring or take along."
      },
      {
        "prompt": "如果下雨怎么办？",
        "pinyin": "Rúguǒ xiàyǔ zěnme bàn?",
        "meaning": "What if it rains?",
        "reply": "If it rains, we'll go to the museum.",
        "choices": [
          "如果下雨，我们就待在家里。",
          "如果下雨，我们就去博物馆。",
          "如果下雨，我们就改天去。"
        ],
        "choicePinyin": [
          "Rúguǒ xiàyǔ, wǒmen jiù dāi zài jiāli.",
          "Rúguǒ xiàyǔ, wǒmen jiù qù bówùguǎn.",
          "Rúguǒ xiàyǔ, wǒmen jiù gǎitiān qù."
        ],
        "correct": 1,
        "replyPinyin": "Rúguǒ xiàyǔ, wǒmen jiù qù bówùguǎn.",
        "note": "如果……就…… means if…then…."
      }
    ]
  },
  {
    "title": "Dinner with relatives",
    "turns": [
      {
        "prompt": "路上还顺利吗？",
        "pinyin": "Lùshang hái shùnlì ma?",
        "meaning": "Did the journey go smoothly?",
        "reply": "Yes, there wasn't much traffic.",
        "choices": [
          "挺顺利的，路上车不多。",
          "有点堵车。",
          "我们坐火车来的。"
        ],
        "choicePinyin": [
          "Tǐng shùnlì de, lùshang chē bù duō.",
          "Yǒudiǎn dǔchē.",
          "Wǒmen zuò huǒchē lái de."
        ],
        "correct": 0,
        "replyPinyin": "Tǐng shùnlì de, lùshang chē bù duō.",
        "note": "顺利 (shùnlì) means smooth or successful."
      },
      {
        "prompt": "先喝点什么吧？",
        "pinyin": "Xiān hē diǎn shénme ba?",
        "meaning": "What would you like to drink first?",
        "reply": "I'd like some hot tea.",
        "choices": [
          "我想喝点凉水。",
          "我想喝点热茶。",
          "我想喝点果汁。"
        ],
        "choicePinyin": [
          "Wǒ xiǎng hē diǎn liángshuǐ.",
          "Wǒ xiǎng hē diǎn rè chá.",
          "Wǒ xiǎng hē diǎn guǒzhī."
        ],
        "correct": 1,
        "replyPinyin": "Wǒ xiǎng hē diǎn rè chá.",
        "note": "先 (xiān) means first."
      },
      {
        "prompt": "这个菜合你的口味吗？",
        "pinyin": "Zhège cài hé nǐ de kǒuwèi ma?",
        "meaning": "Is this dish to your taste?",
        "reply": "Yes, it's delicious, not too spicy.",
        "choices": [
          "有点太咸了。",
          "我更喜欢那个菜。",
          "很好吃，也不太辣。"
        ],
        "choicePinyin": [
          "Yǒudiǎn tài xián le.",
          "Wǒ gèng xǐhuan nàge cài.",
          "Hěn hǎochī, yě bú tài là."
        ],
        "correct": 2,
        "replyPinyin": "Hěn hǎochī, yě bú tài là.",
        "note": "不太 (bú tài) means not very or not too."
      },
      {
        "prompt": "孩子们最近怎么样？",
        "pinyin": "Háizimen zuìjìn zěnmeyàng?",
        "meaning": "How have the children been lately?",
        "reply": "They're doing well and enjoy playing together.",
        "choices": [
          "他们挺好的，喜欢一起玩。",
          "他们最近有点累。",
          "他们今天去游泳了。"
        ],
        "choicePinyin": [
          "Tāmen tǐng hǎo de, xǐhuan yìqǐ wán.",
          "Tāmen zuìjìn yǒudiǎn lèi.",
          "Tāmen jīntiān qù yóuyǒng le."
        ],
        "correct": 0,
        "replyPinyin": "Tāmen tǐng hǎo de, xǐhuan yìqǐ wán.",
        "note": "一起 (yìqǐ) means together."
      },
      {
        "prompt": "再吃一点儿吧！",
        "pinyin": "Zài chī yìdiǎnr ba!",
        "meaning": "Have a little more!",
        "reply": "Thank you, I'm already full.",
        "choices": [
          "好，再来一点儿米饭。",
          "谢谢，我已经吃饱了。",
          "我还想喝点汤。"
        ],
        "choicePinyin": [
          "Hǎo, zài lái yìdiǎnr mǐfàn.",
          "Xièxie, wǒ yǐjīng chībǎo le.",
          "Wǒ hái xiǎng hē diǎn tāng."
        ],
        "correct": 1,
        "replyPinyin": "Xièxie, wǒ yǐjīng chībǎo le.",
        "note": "已经 (yǐjīng) means already."
      }
    ]
  }

] as const
