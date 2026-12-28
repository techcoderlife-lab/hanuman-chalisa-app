// The Hanuman Chalisa by Goswami Tulsidas (16th century, Awadhi) —
// two opening dohas, forty chaupais, and a closing doha.
// Devanagari follows the commonly recited text; meanings are plain English.

export interface Verse {
  label: string;
  hindi: [string, string];
  roman: [string, string];
  meaning: string;
}

export const openingDohas: Verse[] = [
  {
    label: "Doha 1",
    hindi: [
      "श्रीगुरु चरन सरोज रज, निज मनु मुकुरु सुधारि।",
      "बरनऊँ रघुबर बिमल जसु, जो दायकु फल चारि॥",
    ],
    roman: [
      "Shri guru charan saroj raj, nij manu mukuru sudhari",
      "Baranaun Raghubar bimal jasu, jo dayaku phal chari",
    ],
    meaning:
      "With the dust of my guru's lotus feet I clean the mirror of my mind, then I sing the pure glory of Shri Ram, best of the Raghu line, which gives the four fruits of life — dharma, wealth, fulfilled wishes and liberation.",
  },
  {
    label: "Doha 2",
    hindi: [
      "बुद्धिहीन तनु जानिके, सुमिरौं पवनकुमार।",
      "बल बुद्धि बिद्या देहु मोहिं, हरहु कलेस बिकार॥",
    ],
    roman: [
      "Buddhiheen tanu janike, sumiraun Pavan-kumar",
      "Bal buddhi bidya dehu mohin, harahu kales bikar",
    ],
    meaning:
      "Knowing my understanding is small, I remember Hanuman, son of the Wind. Give me strength, wisdom and learning, and take away my troubles and faults.",
  },
];

export const chaupais: Verse[] = [
  {
    label: "1",
    hindi: ["जय हनुमान ज्ञान गुन सागर।", "जय कपीस तिहुँ लोक उजागर॥"],
    roman: ["Jai Hanuman gyan gun sagar", "Jai Kapis tihun lok ujagar"],
    meaning:
      "Glory to Hanuman, an ocean of wisdom and virtue. Glory to the lord of the vanaras, who lights up the three worlds.",
  },
  {
    label: "2",
    hindi: ["राम दूत अतुलित बल धामा।", "अंजनिपुत्र पवनसुत नामा॥"],
    roman: ["Ram doot atulit bal dhama", "Anjani-putra Pavansut nama"],
    meaning:
      "You are Shri Ram's messenger and a home of matchless strength, known as Anjani's son and the son of the Wind.",
  },
  {
    label: "3",
    hindi: ["महाबीर बिक्रम बजरंगी।", "कुमति निवार सुमति के संगी॥"],
    roman: ["Mahabir bikram Bajrangi", "Kumati nivar sumati ke sangi"],
    meaning:
      "Great hero, full of valour, with a body strong as a thunderbolt. You clear away wrong thinking and stay close to those whose thoughts are good.",
  },
  {
    label: "4",
    hindi: ["कंचन बरन बिराज सुबेसा।", "कानन कुंडल कुंचित केसा॥"],
    roman: ["Kanchan baran biraj subesa", "Kanan kundal kunchit kesa"],
    meaning:
      "Your body shines like gold and you are finely dressed. You wear earrings, and your hair is curly.",
  },
  {
    label: "5",
    hindi: ["हाथ बज्र औ ध्वजा बिराजै।", "काँधे मूँज जनेऊ साजै॥"],
    roman: ["Hath bajra au dhvaja birajai", "Kandhe moonj janeu sajai"],
    meaning:
      "In your hands shine the thunderbolt and a flag. A sacred thread of munja grass rests on your shoulder.",
  },
  {
    label: "6",
    hindi: ["शंकर सुवन केसरी नंदन।", "तेज प्रताप महा जग बंदन॥"],
    roman: ["Shankar suvan Kesari nandan", "Tej pratap maha jag bandan"],
    meaning:
      "You are a form of Lord Shiva and the beloved son of Kesari. Your radiance and might are honoured by the whole world.",
  },
  {
    label: "7",
    hindi: ["विद्यावान गुनी अति चातुर।", "राम काज करिबे को आतुर॥"],
    roman: ["Vidyavan guni ati chatur", "Ram kaj karibe ko atur"],
    meaning:
      "You are learned, full of virtue and very wise, and always eager to do Shri Ram's work.",
  },
  {
    label: "8",
    hindi: ["प्रभु चरित्र सुनिबे को रसिया।", "राम लखन सीता मन बसिया॥"],
    roman: ["Prabhu charitra sunibe ko rasiya", "Ram Lakhan Sita man basiya"],
    meaning:
      "You love to hear the story of the Lord. Ram, Lakshman and Sita live in your heart.",
  },
  {
    label: "9",
    hindi: ["सूक्ष्म रूप धरि सियहिं दिखावा।", "बिकट रूप धरि लंक जरावा॥"],
    roman: ["Sukshma roop dhari Siyahin dikhava", "Bikat roop dhari Lank jarava"],
    meaning:
      "In a tiny form you appeared before Sita in Lanka. In a huge, fierce form you set Lanka on fire.",
  },
  {
    label: "10",
    hindi: ["भीम रूप धरि असुर सँहारे।", "रामचंद्र के काज सँवारे॥"],
    roman: ["Bhim roop dhari asur sanhare", "Ramachandra ke kaj sanvare"],
    meaning:
      "In a mighty form you defeated the asuras and completed every task of Shri Ramachandra.",
  },
  {
    label: "11",
    hindi: ["लाय सजीवन लखन जियाये।", "श्रीरघुबीर हरषि उर लाये॥"],
    roman: ["Laye sajivan Lakhan jiyaye", "Shri Raghubir harashi ur laye"],
    meaning:
      "You brought the Sanjivani herb and revived Lakshman. Filled with joy, Shri Ram held you to his heart.",
  },
  {
    label: "12",
    hindi: ["रघुपति कीन्ही बहुत बड़ाई।", "तुम मम प्रिय भरतहि सम भाई॥"],
    roman: ["Raghupati kinhi bahut badai", "Tum mam priya Bharatahi sam bhai"],
    meaning:
      "Shri Ram praised you greatly and said: you are as dear to me as my brother Bharat.",
  },
  {
    label: "13",
    hindi: ["सहस बदन तुम्हरो जस गावैं।", "अस कहि श्रीपति कंठ लगावैं॥"],
    roman: ["Sahas badan tumharo jas gavain", "As kahi Shripati kanth lagavain"],
    meaning:
      "\"Let the thousand-headed Shesh sing your glory,\" said the Lord, and he embraced you.",
  },
  {
    label: "14",
    hindi: ["सनकादिक ब्रह्मादि मुनीसा।", "नारद सारद सहित अहीसा॥"],
    roman: ["Sanakadik Brahmadi munisa", "Narad Sarad sahit Ahisa"],
    meaning:
      "Sages like Sanak, gods like Brahma, the great munis, Narad, Saraswati and Shesh, king of the serpents — all sing your praise.",
  },
  {
    label: "15",
    hindi: ["जम कुबेर दिगपाल जहाँ ते।", "कबि कोबिद कहि सके कहाँ ते॥"],
    roman: ["Jam Kuber Digpal jahan te", "Kabi kobid kahi sake kahan te"],
    meaning:
      "Even Yama, Kuber and the guardians of the directions praise you. How could poets and scholars ever describe your glory in full?",
  },
  {
    label: "16",
    hindi: ["तुम उपकार सुग्रीवहिं कीन्हा।", "राम मिलाय राज पद दीन्हा॥"],
    roman: ["Tum upkar Sugrivahin kinha", "Ram milaye raj pad dinha"],
    meaning:
      "You did a great kindness to Sugriv: you brought him to Shri Ram and helped him win back his throne.",
  },
  {
    label: "17",
    hindi: ["तुम्हरो मंत्र बिभीषन माना।", "लंकेस्वर भए सब जग जाना॥"],
    roman: ["Tumharo mantra Bibhishan mana", "Lankeshvar bhaye sab jag jana"],
    meaning:
      "Vibhishan followed your counsel and became king of Lanka, as the whole world knows.",
  },
  {
    label: "18",
    hindi: ["जुग सहस्र जोजन पर भानू।", "लील्यो ताहि मधुर फल जानू॥"],
    roman: ["Jug sahasra jojan par Bhanu", "Lilyo tahi madhur phal janu"],
    meaning:
      "The sun is thousands of yojanas away, yet as a child you swallowed it, thinking it was a sweet fruit.",
  },
  {
    label: "19",
    hindi: ["प्रभु मुद्रिका मेलि मुख माहीं।", "जलधि लाँघि गये अचरज नाहीं॥"],
    roman: ["Prabhu mudrika meli mukh mahin", "Jaladhi langhi gaye acharaj nahin"],
    meaning:
      "Carrying the Lord's ring in your mouth, you leapt across the ocean. For you, this is no wonder.",
  },
  {
    label: "20",
    hindi: ["दुर्गम काज जगत के जेते।", "सुगम अनुग्रह तुम्हरे तेते॥"],
    roman: ["Durgam kaj jagat ke jete", "Sugam anugrah tumhare tete"],
    meaning: "Every hard task in the world becomes easy by your grace.",
  },
  {
    label: "21",
    hindi: ["राम दुआरे तुम रखवारे।", "होत न आज्ञा बिनु पैसारे॥"],
    roman: ["Ram duare tum rakhvare", "Hot na agya binu paisare"],
    meaning:
      "You guard the door of Shri Ram. No one enters without your leave.",
  },
  {
    label: "22",
    hindi: ["सब सुख लहै तुम्हारी सरना।", "तुम रक्षक काहू को डरना॥"],
    roman: ["Sab sukh lahai tumhari sarna", "Tum rakshak kahu ko darna"],
    meaning:
      "Those who take shelter in you find every happiness. With you as protector, there is no one to fear.",
  },
  {
    label: "23",
    hindi: ["आपन तेज सम्हारो आपै।", "तीनों लोक हाँक तें काँपै॥"],
    roman: ["Apan tej samharo apai", "Tinon lok hank te kanpai"],
    meaning:
      "Only you can hold your own great power. When you roar, the three worlds tremble.",
  },
  {
    label: "24",
    hindi: ["भूत पिसाच निकट नहिं आवै।", "महाबीर जब नाम सुनावै॥"],
    roman: ["Bhoot pisach nikat nahin avai", "Mahabir jab naam sunavai"],
    meaning:
      "Ghosts and evil spirits stay away when the name of the great hero is spoken.",
  },
  {
    label: "25",
    hindi: ["नासै रोग हरै सब पीरा।", "जपत निरंतर हनुमत बीरा॥"],
    roman: ["Nasai rog harai sab pira", "Japat nirantar Hanumat bira"],
    meaning:
      "Illness and pain fade for one who keeps repeating the name of brave Hanuman.",
  },
  {
    label: "26",
    hindi: ["संकट तें हनुमान छुड़ावै।", "मन क्रम बचन ध्यान जो लावै॥"],
    roman: ["Sankat te Hanuman chhudavai", "Man kram bachan dhyan jo lavai"],
    meaning:
      "Hanuman frees from hardship all who remember him in thought, deed and word.",
  },
  {
    label: "27",
    hindi: ["सब पर राम तपस्वी राजा।", "तिन के काज सकल तुम साजा॥"],
    roman: ["Sab par Ram tapasvi raja", "Tin ke kaj sakal tum saja"],
    meaning:
      "Shri Ram, the king who lived as an ascetic, is above all, and you carried out all his work.",
  },
  {
    label: "28",
    hindi: ["और मनोरथ जो कोई लावै।", "सोई अमित जीवन फल पावै॥"],
    roman: ["Aur manorath jo koi lavai", "Soi amit jivan phal pavai"],
    meaning:
      "Whoever comes to you with any wish receives the boundless fruit of life.",
  },
  {
    label: "29",
    hindi: ["चारों जुग परताप तुम्हारा।", "है परसिद्ध जगत उजियारा॥"],
    roman: ["Charon jug partap tumhara", "Hai parsiddh jagat ujiyara"],
    meaning:
      "Your glory shines through all four ages, and its light is known across the world.",
  },
  {
    label: "30",
    hindi: ["साधु संत के तुम रखवारे।", "असुर निकंदन राम दुलारे॥"],
    roman: ["Sadhu sant ke tum rakhvare", "Asur nikandan Ram dulare"],
    meaning:
      "You protect saints and good people. You destroy the asuras and are dear to Shri Ram.",
  },
  {
    label: "31",
    hindi: ["अष्ट सिद्धि नौ निधि के दाता।", "अस बर दीन जानकी माता॥"],
    roman: ["Asht siddhi nau nidhi ke data", "As bar din Janaki mata"],
    meaning:
      "Mother Sita gave you the boon that you can grant the eight siddhis and the nine treasures.",
  },
  {
    label: "32",
    hindi: ["राम रसायन तुम्हरे पासा।", "सदा रहो रघुपति के दासा॥"],
    roman: ["Ram rasayan tumhare pasa", "Sada raho Raghupati ke dasa"],
    meaning:
      "You hold the sweet essence of devotion to Ram. May you always remain the servant of Shri Ram.",
  },
  {
    label: "33",
    hindi: ["तुम्हरे भजन राम को पावै।", "जनम जनम के दुख बिसरावै॥"],
    roman: ["Tumhare bhajan Ram ko pavai", "Janam janam ke dukh bisravai"],
    meaning:
      "Through devotion to you a person reaches Shri Ram and leaves behind the sorrows of many lives.",
  },
  {
    label: "34",
    hindi: ["अंत काल रघुबर पुर जाई।", "जहाँ जन्म हरिभक्त कहाई॥"],
    roman: ["Ant kaal Raghubar pur jai", "Jahan janm Hari-bhakt kahai"],
    meaning:
      "At the end of life the devotee goes to Shri Ram's abode and, wherever born again, is known as a devotee of Hari.",
  },
  {
    label: "35",
    hindi: ["और देवता चित्त न धरई।", "हनुमत सेई सर्ब सुख करई॥"],
    roman: ["Aur devta chitt na dharai", "Hanumat sei sarb sukh karai"],
    meaning:
      "Even one who keeps no other deity in mind finds every joy by serving Hanuman.",
  },
  {
    label: "36",
    hindi: ["संकट कटै मिटै सब पीरा।", "जो सुमिरै हनुमत बलबीरा॥"],
    roman: ["Sankat katai mitai sab pira", "Jo sumirai Hanumat balbira"],
    meaning:
      "For one who remembers mighty, brave Hanuman, troubles are cut away and pain fades.",
  },
  {
    label: "37",
    hindi: ["जै जै जै हनुमान गोसाईं।", "कृपा करहु गुरुदेव की नाईं॥"],
    roman: ["Jai jai jai Hanuman Gosain", "Kripa karahu gurudev ki nain"],
    meaning:
      "Glory, glory, glory to Lord Hanuman. Please bless me as a guru blesses a disciple.",
  },
  {
    label: "38",
    hindi: ["जो सत बार पाठ कर कोई।", "छूटहि बंदि महा सुख होई॥"],
    roman: ["Jo sat bar path kar koi", "Chhutahi bandi maha sukh hoi"],
    meaning:
      "Whoever recites this a hundred times is freed from bondage and finds great joy.",
  },
  {
    label: "39",
    hindi: ["जो यह पढ़ै हनुमान चालीसा।", "होय सिद्धि साखी गौरीसा॥"],
    roman: ["Jo yah padhai Hanuman Chalisa", "Hoy siddhi sakhi Gaurisa"],
    meaning:
      "Whoever reads this Hanuman Chalisa gains success, and Lord Shiva, husband of Gauri, is witness to it.",
  },
  {
    label: "40",
    hindi: ["तुलसीदास सदा हरि चेरा।", "कीजै नाथ हृदय महँ डेरा॥"],
    roman: ["Tulsidas sada Hari chera", "Kijai nath hriday mahan dera"],
    meaning:
      "Tulsidas, forever a servant of Hari, prays: Lord, please make your home in my heart.",
  },
];

export const closingDoha: Verse = {
  label: "Closing doha",
  hindi: [
    "पवनतनय संकट हरन, मंगल मूरति रूप।",
    "राम लखन सीता सहित, हृदय बसहु सुर भूप॥",
  ],
  roman: [
    "Pavan tanay sankat haran, mangal murati roop",
    "Ram Lakhan Sita sahit, hriday basahu sur bhoop",
  ],
  meaning:
    "Son of the Wind, remover of troubles, form of all that is auspicious: O king among the gods, please live in my heart along with Ram, Lakshman and Sita.",
};
