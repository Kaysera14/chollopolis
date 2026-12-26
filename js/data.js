/* All game data and texts. Edit cards, markets, upgrades and prices here. */
(function (root) {
  'use strict';
  const { tr } = root.I18n || require('./i18n.js');
  const RARITIES = [
    { n: tr('Common'), w: 46, v: [1.2, 5] },
    { n: tr('Uncommon'), w: 27, v: [4, 12] },
    { n: tr('Rare'), w: 15, v: [16, 48] },
    { n: tr('Holo rare'), w: 8, v: [60, 170] },
    { n: tr('Secret'), w: 3, v: [260, 620] },
    { n: tr('Mythic'), w: 1, v: [900, 2300] },
  ];
  const RARITY_ORDER = [0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 5]; // rarity of the 12 creatures in each set
  const VARIANTS = [
    { n: '', s: '', m: 1, w: 66 },
    { n: tr('Reverse'), s: 'Rev', m: 1.6, w: 21 },
    { n: 'Holo', s: 'Holo', m: 2.6, w: 11 },
    { n: tr('Rainbow'), s: tr('Rainbow'), m: 6, w: 2.2 },
    { n: tr('Gold'), s: tr('Gold##short'), m: 14, w: 0.7 },
  ];
  // name | type | body shape | main hue | second hue | features | trend tags
  const SETS = [
    {
      n: tr('Base Series'),
      creatures: `Pebblet|Golem|golem|35|50||rock
Mosskit|Beast|beast|105|60|pt|forest,cute
Pomjelly|Slime|slime|330|350|o|cute
Trillwing|Bird|bird|200|45||flying
Fanglet|Beast|beast|25|40|pct|claw
Capshroom|Fungus|fungus|5|40||forest
Goldgill|Fish|fish|18|45||water
Rampartusk|Golem|golem|210|40|h|rock,claw
Waspector|Insect|wasp|48|200|w|flying
Blazaur|Dragon|dragon|12|42|hws|dragon,fire
Gryphowl|Bird|bird|42|210|hcg|flying,claw
King Gloop|Slime|slime|130|48|kg|meta`,
    },
    {
      n: tr('Ember Lands'),
      creatures: `Emberkin|Spirit|spirit|22|48|f|fire,cute
Cinderhop|Beast|beast|8|30|lt|fire,cute
Sootbug|Insect|beetle|0|20||fire
Coalossus|Golem|golem|0|20|f|fire,rock
Lavarva|Insect|caterpillar|14|45||fire
Flaretail|Beast|beast|20|48|ptf|fire,claw
Sparkoatl|Serpent|serpent|32|0|f|fire
Magmantula|Insect|spider|6|40||fire,shadow
Ashwraith|Spirit|spirit|0|20|h|fire,shadow
Volcorn|Beast|beast|350|38|hpf|fire,meta
Pyrandra|Dragon|dragon|28|350|hwf|dragon,fire
Ignarok|Demon|demon|0|40|hwf|fire,shadow,meta`,
    },
    {
      n: tr('Abyssal Trench'),
      creatures: `Bubblub|Slime|slime|195|210|o|water,cute
Anchovolt|Fish|fish|205|180||water
Pinchlet|Crustacean|crab|8|30||water,claw
Jellisse|Spirit|jellyfish|290|320||water
Eelectra|Serpent|serpent|52|210|f|water
Puffinch|Fish|fish|45|25|s|water,cute
Squidbeard|Mollusc|octopus|275|45|c|water
Sharkley|Fish|fish|215|200|a|water,claw
Coraloss|Golem|golem|345|180|s|water,rock
Abyssoul|Spirit|jellyfish|185|50|h|water,shadow
Krakenio|Mollusc|octopus|345|0|hg|water,meta
Leviazure|Dragon|dragon|190|48|hws|dragon,water`,
    },
    {
      n: tr('Hollow Woods'),
      creatures: `Acornling|Plant|plant|30|105||forest,cute
Bramblet|Plant|plant|110|330|s|forest
Chubbapillar|Insect|caterpillar|90|45||forest
Hollowl|Bird|bird|28|45|cg|forest,flying
Duskfox|Beast|beast|265|30|pt|forest,shadow
Shroomoss|Fungus|fungus|275|180|g|forest
Staghorn|Beast|beast|35|52|ah|forest
Mantisaber|Insect|mantis|100|330||forest,claw
Trunkmander|Plant|golem|95|28|s|forest,rock
Mistwolf|Beast|beast|200|185|ptg|forest,claw
Fairoot|Spirit|moth|140|310|g|forest,flying
Oakdrake|Dragon|dragon|105|30|hws|dragon,forest,meta`,
    },
    {
      n: tr('Cosmic Drift'),
      creatures: `Cometot|Spirit|spirit|200|48|f|cosmos,cute
Lunabun|Beast|beast|230|48|lt|cosmos,cute
Satellit|Golem|golem|190|210|o|cosmos
Astrogoo|Slime|slime|255|300|og|cosmos
Meteorbug|Insect|beetle|255|30|h|cosmos,rock
Orbitron|Golem|golem|280|50|g|cosmos,rock
Gravifin|Fish|fish|270|180|s|cosmos
Nebulisse|Spirit|jellyfish|315|200|g|cosmos
Quasaraven|Bird|bird|265|185|hw|cosmos,flying
Eclipserpent|Serpent|serpent|245|48|hg|cosmos,shadow
Supernovyrm|Dragon|dragon|225|320|hwg|dragon,cosmos
Vacuon|Demon|demon|270|185|hg|cosmos,shadow,meta`,
    },
    {
      n: tr('Night Veil'),
      creatures: `Batling|Bird|bat|280|330||shadow,flying
Palewick|Spirit|spirit|240|50||shadow
Crowlock|Bird|bird|240|45||shadow,flying
Widowisp|Insect|spider|265|0||shadow
Gargolet|Golem|golem|230|0|hw|shadow,rock
Hexcat|Beast|beast|275|70|ptg|shadow,cute
Whisperling|Spirit|spirit|170|300|g|shadow
Vampmoth|Insect|moth|340|270||shadow,flying
Hornox|Demon|demon|345|45|h|shadow,claw
Reapkin|Spirit|spirit|0|0|hg|shadow,meta
Queen Umbra|Demon|demon|300|50|hwk|shadow,meta
Noctarion|Dragon|dragon|270|0|hwsg|dragon,shadow`,
    },
  ];
  // types and tags are internal keys; these are the texts players read
  const TYPES = {
    Golem: tr('Golem'),
    Beast: tr('Beast'),
    Slime: tr('Slime'),
    Bird: tr('Bird'),
    Fungus: tr('Fungus'),
    Fish: tr('Fish'),
    Insect: tr('Insect'),
    Dragon: tr('Dragon'),
    Spirit: tr('Spirit'),
    Serpent: tr('Serpent'),
    Demon: tr('Demon'),
    Crustacean: tr('Crustacean'),
    Mollusc: tr('Mollusc'),
    Plant: tr('Plant'),
  };
  const TAG_NAMES = {
    rock: tr('rock'),
    forest: tr('forest'),
    cute: tr('cute'),
    flying: tr('flying'),
    claw: tr('claw'),
    water: tr('water'),
    dragon: tr('dragon'),
    fire: tr('fire'),
    meta: tr('meta'),
    shadow: tr('shadow'),
    cosmos: tr('cosmos'),
  };
  const CR = [];
  SETS.forEach((s, k) =>
    s.creatures.split('\n').forEach((l, i) => {
      const [n, type, shape, h1, h2, op, tags] = l.split('|'),
        r = RARITY_ORDER[i],
        id = CR.length;
      const rollLow = x => {
        const v = Math.sin((id + 1) * x) * 43758.5453;
        return v - Math.floor(v);
      };
      const [a, b] = RARITIES[r].v;
      CR.push({
        id,
        n: tr(n),
        type,
        tn: TYPES[type],
        shape,
        h1: +h1,
        h2: +h2,
        op,
        tags: tags.split(','),
        set: k,
        r,
        base: +(a * (b / a) ** rollLow(12.9898)).toFixed(2),
        ps: 60 + Math.round(rollLow(4.1) * 110),
        pop: 20 + Math.round(rollLow(7.7) * 78),
        supply: Math.max(3, Math.round(92 - r * 17 + rollLow(3.3) * 12)),
        volatility: 15 + Math.round(rollLow(9.1) * 80),
        potential: 40 + Math.round(rollLow(5.5) * 55),
      });
    }),
  );
  // Album key = creature * 10 + variant (+5000 for a first edition)
  const variantsOf = c => (CR[c].r >= 3 ? [0, 1, 2, 3, 4] : CR[c].r === 2 ? [0, 1, 2, 4] : [0, 1, 2]);
  const ALBUM_SETS = [0, 1].flatMap(ed => SETS.map((s, i) => ({ n: s.n, set: i, ed, k: [] })));
  for (const c of CR)
    for (const v of variantsOf(c.id)) {
      ALBUM_SETS[c.set].k.push(c.id * 10 + v);
      ALBUM_SETS[c.set + 6].k.push(5000 + c.id * 10 + v);
    }

  const CONDITIONS = [
    [92, tr('Gem candidate'), 1.3],
    [80, tr('Pristine'), 1.15],
    [64, tr('Near mint'), 1],
    [45, tr('Lightly played'), 0.75],
    [25, tr('Played'), 0.5],
    [0, tr('Damaged'), 0.25],
  ];
  const GRADE_FACTORS = {
    0: 0.03,
    1: 0.9,
    2: 0.45,
    3: 0.5,
    4: 0.55,
    5: 0.65,
    6: 0.8,
    7: 1,
    8: 1.45,
    9: 2.3,
    9.5: 3.5,
    10: 6,
    11: 26,
  };
  const GRADE_TEXT = {
    0: tr('Fake'),
    1: tr('Poor'),
    2: tr('Bad'),
    3: tr('Weak'),
    4: tr('Passable'),
    5: tr('Average'),
    6: tr('Good'),
    7: tr('Very good'),
    8: tr('Great'),
    9: 'Mint',
    9.5: 'Mint+',
    10: tr('Gem'),
    11: tr('Black seal'),
  };
  const HOUSES = [
    {
      id: 'bolt',
      n: 'Bolt',
      d: tr('Fast and cheap. Slightly less impressive on resale.'),
      fee: 25,
      shipping: 6,
      t: 30,
      m: 0.9,
      chaos: 0.05,
      col: '#1c72c4',
      membership: 'bolt',
    },
    {
      id: 'noble',
      n: 'Noble',
      d: tr('Pricey, slow, and its seal makes collectors cry.'),
      fee: 80,
      shipping: 14,
      t: 60,
      m: 1.2,
      chaos: 0.03,
      col: '#c4232b',
      membership: 'noble',
    },
    {
      id: 'dart',
      n: 'Dart',
      d: tr('Graded by a man throwing darts. Sometimes a gem, sometimes the wrong creature.'),
      fee: 15,
      shipping: 4,
      t: 20,
      m: 0.85,
      chaos: 0.35,
      col: '#c96a12',
      membership: 'dart',
    },
  ];
  // Dart's printing errors: chance per card, and what a collector pays, as a multiple of the card's value
  const MISPRINTS = {
    swap: { n: tr('Wrong card inside'), d: tr('The label is right. The creature is not.'), chance: 0.004, m: 14 },
    impossible: { n: tr('Impossible grade'), d: tr('There is no such grade. There is now.'), chance: 0.01, m: 8 },
    upside: { n: tr('Upside-down label'), d: tr('Someone was in a hurry, or upside down.'), chance: 0.025, m: 4 },
    name: { n: tr('Wrong name'), d: tr('They wrote a different name on the label.'), chance: 0.08, m: 1.6 },
  };
  const MARKETS = [
    { n: 'Chollópolis', col: '#1f63d8', rep: 0, tilt: 0, ask: 1, w: { raw: 60, slab: 8, lot: 16, binder: 12, bag: 4 } },
    {
      n: tr('Neighbour Wall'),
      col: '#4552d6',
      rep: 5,
      tilt: -0.05,
      ask: 0.88,
      w: { raw: 55, slab: 5, lot: 22, binder: 18 },
    },
    {
      n: tr("Lola's List"),
      col: '#c2570c',
      rep: 25,
      tilt: 0.06,
      ask: 0.84,
      fakeFactor: 1.7,
      w: { raw: 72, slab: 6, lot: 14, binder: 8 },
    },
    { n: 'DirectoShop', col: '#c4186b', rep: 70, tilt: 0.12, ask: 1.05, w: { raw: 26, slab: 8, lot: 28, bag: 38 } },
    {
      n: tr('Sleeve House'),
      col: '#0b8157',
      rep: 160,
      tilt: 0.22,
      ask: 1.02,
      fakeFactor: 0.3,
      w: { raw: 6, slab: 94 },
    },
    {
      n: tr('Perez Storage'),
      col: '#6d4bc9',
      rep: 320,
      tilt: 0.16,
      ask: 0.8,
      w: { storageUnit: 55, binder: 25, lot: 20 },
    },
    {
      n: tr('The Strongbox'),
      col: '#101216',
      rep: 700,
      tilt: 0.95,
      ask: 1.22,
      fakeFactor: 0,
      w: { slab: 80, raw: 20 },
    },
  ];
  const SELLERS = {
    clueless: {
      p: 26,
      ask: [0.28, 0.8],
      minOffer: 0.55,
      f: 0.02,
      u: [
        tr('granny_connie'),
        tr('uncle_frank59'),
        tr('garage_clearout'),
        tr('moving_asap'),
        tr('no_idea_what_it_is'),
        tr('my_ex_collected'),
      ],
      t: [
        tr("{c} from my son's drawer"),
        tr('Card with a critter ({c})'),
        tr("{c}, no idea if it's worth anything"),
        tr('Selling {c}, need the space'),
        tr('{c} found in a coat'),
        tr('{c}, my kids have moved out'),
        tr("A {c}, I think that's its name"),
        tr('{c} that came with the wardrobe'),
        tr('{c}, or I throw it out on Sunday'),
        tr('Little monster {c}, very well behaved'),
      ],
      d: [
        tr("It was my nephew's. It's a bit shiny, I did notice that."),
        tr("I'm told people buy these. Just asking."),
        tr('I used it as a bookmark, but lovingly.'),
        tr('It has some numbers on it. No clue. Pick up before lunch.'),
        tr("I dusted it with a damp cloth. Then I read you shouldn't."),
        tr('There were more. The dog had opinions about them.'),
        tr("I'd rather it went to someone who knows what it is."),
        tr("My husband says it's worth a fortune. My husband says a lot of things."),
      ],
    },
    normal: {
      p: 44,
      ask: [0.68, 1.2],
      minOffer: 0.72,
      f: 0.04,
      u: [
        tr('martins_cards'),
        tr('laura_collects'),
        tr('double_sleeved'),
        tr('corner_shop_lou'),
        tr('cards_and_coffee'),
        tr('opened_pack'),
      ],
      t: [
        '{c}',
        tr('{c}, ships protected'),
        tr('{c}, sleeved'),
        tr('{c}, exactly as pictured'),
        tr('{c}, posted tomorrow'),
        tr('{c}, spare copy'),
        tr('{c}, straight from the pack'),
        tr('{c}, open to offers'),
      ],
      d: [
        tr('Ships in a rigid sleeve with cardboard. No surprises.'),
        tr('Slight whitening on one corner, visible in the photo.'),
        tr('Selling duplicates to finish my set.'),
        tr("Price slightly negotiable. I don't reply to “hi”."),
        tr('Two photos, front and back. Ask for more if you need them.'),
        tr('Kept in a binder away from the sun. And from my brother.'),
        tr('I post on Tuesdays and Fridays. Today is never Tuesday or Friday.'),
        tr('Bought twice by mistake. It happens more than I admit.'),
      ],
    },
    hype: {
      p: 18,
      ask: [1.25, 2.4],
      minOffer: 0.8,
      f: 0.05,
      u: [tr('TotalInvestor'), 'ToTheMoon_K', tr('guaranteed_gem10'), tr('cardboard_bro'), tr('HODL_cardboard')],
      t: [
        tr('INVESTMENT: {c}'),
        tr('{c} GEM 10 CANDIDATE!!!'),
        tr('{c} SUPER RARE (read)'),
        tr('{c}, will triple by summer'),
        tr('{c} ROCKET, last chance'),
        tr('My retirement plan: {c}'),
        tr('{c} UNDERVALUED (trust me)'),
        tr('Not selling {c}. Unless.'),
      ],
      d: [
        tr("If you don't know what it is, don't ask. If you do, don't either."),
        tr('Price goes up every time someone offers less.'),
        tr('Investment grade. My cousin knows about this and says yes.'),
        tr("The lighting doesn't do it justice. Or me."),
        tr("I've drawn a chart. The line goes up. I drew it going up."),
        tr('Serious buyers only. I am also serious, on weekdays.'),
        tr("In ten years you'll remember this listing. I already do."),
        tr('Sold my car to buy these. Selling these to buy a car.'),
      ],
    },
    scammer: {
      p: 12,
      ask: [0.3, 0.72],
      minOffer: 0.5,
      f: 0.62,
      u: [
        tr('100percent_real'),
        tr('surely_original'),
        tr('not_a_scam'),
        tr('cheap_cards_8812'),
        tr('authentic_authentic'),
      ],
      t: [
        tr('{c} 100% ORIGINAL'),
        tr('{c} authentic (for real)'),
        tr('{c} LAST ONE today'),
        tr('{c} original not copy'),
        tr('{c} REAL REAL REAL'),
        tr('{c} from official factory'),
        tr('{c} cheap because yes'),
        tr('{c} with certificate of certificate'),
      ],
      d: [
        tr('100% authentic. No questions, no returns.'),
        tr('Photo from the internet, but mine is the same. Fast payment.'),
        tr('I have 40 like this, all unique.'),
        tr("Smells a bit like ink, that's normal for the good ones."),
        tr('Do not hold up to the light. It is shy.'),
        tr('The name is spelled that way on the special ones.'),
        tr('My account is new because the other one was too good.'),
        tr('If you find it cheaper, that one is fake.'),
      ],
    },
    curator: {
      p: 0,
      ask: [0.95, 1.35],
      minOffer: 0.93,
      f: 0,
      u: [tr('Strongbox Curator')],
      t: ['{c}'],
      d: [
        tr('Selected piece. Price includes the display lighting.'),
        tr('Authenticated, encapsulated and frankly expensive. Buy it anyway.'),
        tr('Previously in a drawer in Geneva. A very good drawer.'),
        tr('Please breathe away from the case.'),
      ],
    },
  };
  // The two tutorial listings
  const SCRIPTED = {
    bargain: {
      sellerName: tr('granny_connie'),
      title: tr('Card with a green critter'),
      d: tr("It was my nephew's. It's a bit shiny, I did notice that."),
    },
    scam: {
      sellerName: tr('100percent_real'),
      title: tr('Gold Blazaur 100% ORIGINAL'),
      d: tr('100% authentic. No questions, no returns.'),
    },
  };
  // What can give a fake away when you look at it, and how the player names it
  const TELLS = [null, tr('The number'), tr('The name'), tr('The stars'), tr('The colours'), tr('The drawing')];
  // What a seller says to someone they know. The clueless and the investors have their own way of putting it.
  const GREETINGS = {
    friend: {
      clueless: [
        tr('Oh, it is you, dear. I kept this one aside from the bin.'),
        tr('My favourite customer. Well, my only one.'),
      ],
      normal: [
        tr('Good to see you again. For you, a better price.'),
        tr('You pay on time and you say hello. Rare thing.'),
      ],
      hype: [tr('My partner! We go to the top together.'), tr('For you I lower the target. Slightly.')],
    },
    known: {
      clueless: [tr('You bought from me before, did you not?')],
      normal: [tr('Hello again. The last one arrived well, I hope.')],
      hype: [tr('I remember you. You have potential.')],
    },
    cold: {
      clueless: [tr('My daughter told me about you.')],
      normal: [tr('You again. Let us see how you behave today.')],
      hype: [tr('You did not believe in the project.')],
    },
    enemy: {
      clueless: [tr('For you, no discount. And stand up straight.')],
      normal: [tr('The price is the price. For you, a bit more.')],
      hype: [tr('People like you are why the chart goes down.')],
    },
  };
  // Collectors who place orders. Each one only wants creatures with their tag.
  const COLLECTORS = [
    {
      n: tr('Remedios'),
      d: tr('Grandmother of nine'),
      tag: 'cute',
      says: [
        tr('It is for my grandson. The favourite, but do not tell the others.'),
        tr('If it has big eyes, I want it.'),
      ],
    },
    {
      n: tr('Bruno'),
      d: tr('Retired firefighter'),
      tag: 'fire',
      says: [
        tr('Thirty years putting them out. Now I collect them.'),
        tr('Send it well wrapped. You never know with these.'),
      ],
    },
    {
      n: tr('Marina'),
      d: tr('Lighthouse keeper'),
      tag: 'water',
      says: [
        tr('There is not much to do up here. Take your time, but not too much.'),
        tr('If it smells of salt, better.'),
      ],
    },
    {
      n: tr('Ovidio'),
      d: tr('Night porter'),
      tag: 'shadow',
      says: [tr('Bring it after midnight. Or whenever, I am always here.'), tr('I do not sleep, so I collect.')],
    },
    {
      n: tr('Amelia'),
      d: tr('Pilot afraid of heights'),
      tag: 'flying',
      says: [tr('Somebody has to enjoy flying.'), tr('I keep it in the cockpit. It calms me down.')],
    },
    {
      n: tr('Professor Canto'),
      d: tr('Geologist'),
      tag: 'rock',
      says: [
        tr('My students say I have a heart of stone. I wish.'),
        tr('I have waited two hundred million years. I can wait a bit more.'),
      ],
    },
    {
      n: tr('Tino'),
      d: tr('Dentist'),
      tag: 'claw',
      says: [tr('Look at those fangs. Not one cavity.'), tr('It is for the waiting room. It helps people behave.')],
    },
    {
      n: tr('Valeria'),
      d: tr('Former champion'),
      tag: 'meta',
      says: [tr('I lost a final to this card. Now I want it on my side.'), tr('I do not play any more. I only win.')],
    },
  ];
  const LEANS = [
    tr('centred'),
    tr('left##lean'),
    tr('right##lean'),
    tr('up##lean'),
    tr('down##lean'),
    tr('up left##lean'),
    tr('down right##lean'),
  ];
  const LOT_TYPES = {
    lot: {
      n: tr('Mystery lot'),
      t: [
        tr('Card lot, no peeking'),
        tr('Clearing out the whole closet'),
        tr('Box of assorted cards'),
        tr('Cards and dust, sold together'),
        tr('Shoebox, contents unknown'),
        tr('Everything that was under the bed'),
        tr('Pile of cards, sold by the kilo'),
        tr("My ex's cards, today only"),
      ],
    },
    binder: {
      n: tr('Binder'),
      t: [
        tr("Uncle's binder, never sorted"),
        tr("Chunky collector's album"),
        tr('Binder with stuck pages'),
        tr('Binder with a dinosaur on the cover'),
        tr("Album two cards short of finished, or so I'm told"),
        tr('Binder labelled “DO NOT TOUCH”'),
      ],
    },
    bag: {
      n: tr('Capsule bag'),
      t: [
        tr('Graded mystery bag: open it and weep'),
        tr('Premium mystery capsule'),
        tr('Blind capsule, no crying afterwards'),
        tr('Graded something, sealed anyway'),
      ],
    },
    storageUnit: {
      n: tr('Storage unit'),
      t: [
        tr('Unit 14B, nine months unpaid'),
        tr('Storage unit with damp and hope'),
        tr('Storage unit from an old kiosk'),
        tr("Unit 7, the key is lost but the door isn't"),
        tr('Storage unit with a piano in front'),
        tr('Unit of a man who collected everything'),
      ],
    },
  };
  const LEVELS = [
    {
      n: tr('Bedroom reseller'),
      d: tr('A folding table and too much confidence.'),
      slots: 12,
      team: 0,
      feed: 0,
      discount: 0,
      rep: 0,
    },
    {
      n: tr('Serious side gig'),
      d: tr('Parcels leave the garage at eleven at night.'),
      c: 600,
      netWorth: 1500,
      r: 8,
      slots: 15,
      team: 2,
      feed: 3,
      discount: 1,
      rep: 1,
    },
    {
      n: tr('Card shop'),
      d: tr("There's a sign now. It's crooked, but it's a sign."),
      c: 5e3,
      netWorth: 12e3,
      r: 45,
      slots: 25,
      team: 3,
      feed: 6,
      discount: 2,
      rep: 2,
    },
    {
      n: tr('Cardboard specialist'),
      d: tr('People call for your opinion and you have one.'),
      c: 30e3,
      netWorth: 70e3,
      r: 220,
      slots: 40,
      team: 5,
      feed: 9,
      discount: 3,
      rep: 4,
    },
    {
      n: tr('Regional distributor'),
      d: tr('You own a hand truck. It has a name.'),
      c: 160e3,
      netWorth: 350e3,
      r: 900,
      slots: 60,
      team: 7,
      feed: 12,
      discount: 4,
      rep: 7,
    },
    {
      n: tr('Cardboard empire'),
      d: tr('Magazines write about you. Badly, but they write.'),
      c: 900e3,
      netWorth: 1.8e6,
      r: 2800,
      slots: 100,
      team: 10,
      feed: 15,
      discount: 5,
      rep: 12,
    },
  ];
  const UPGRADES = [
    [1, 'filters', tr('Search filters'), tr('Shows the estimated value of every listing. No more guessing.'), 50],
    [1, 'magnifier', tr('Magnifying glass'), tr('Shows centring and reliable condition hints.'), 100],
    [1, 'uv', tr('Ultraviolet lamp'), tr('Shows the fake risk of every listing.'), 250],
    [1, 'shelves', tr('Shelves'), tr('+20 inventory slots. Your closet thanks you.'), 200],
    [1, 'whistle', tr('Whistle'), tr('Rotate the market by hand, once every 90 seconds.'), 400, 0, 90],
    [2, 'bot', tr('Listing bot'), tr('Cuts selling fees by a quarter.'), 750],
    [2, 'dart', tr('Dart account'), tr('Send cards to Dart Grading. Good luck.'), 600],
    [2, 'bolt', tr('Bolt account'), tr('Send cards to Bolt Grading.'), 1000],
    [2, 'smoothTalk', tr('Smooth-talk course'), tr('Sellers accept lower offers.'), 900],
    [2, 'trolley', tr('Shopping trolley'), tr('Manual rotation drops to every 60 seconds.'), 1800, 0, 60],
    [2, 'letterOpener', tr('Letter opener'), tr('Opening every capsule at once drops to €4 each.'), 800],
    [3, 'autoWithdraw', tr('Auto-withdraw'), tr('Sales move from the wallet to your cash on their own.'), 2000],
    [3, 'album', tr('Album alert'), tr("Flags listings of cards you've never owned."), 1500],
    [3, 'bargains', tr('Bargain bot'), tr('Points out the most underpriced listings.'), 3500],
    [3, 'noble', tr('Noble account'), tr('Send cards to Noble Grading, the most prestigious.'), 4000],
    [3, 'paddle', tr("The Magpie's paddle"), tr('Opens the auction pit. Needs 45 reputation.'), 4000, 45],
    [3, 'storage', tr('Your own storage unit'), tr('+40 inventory slots.'), 6000],
    [3, 'verified', tr('Verified seller'), tr('Hardly anyone backs out, and they pay sooner.'), 7500],
    [3, 'openingTable', tr('Opening table'), tr('Opening every capsule at once drops to €2 each.'), 2500],
    [4, 'bulkReveal', tr('Chain reveal'), tr('Opening every capsule at once is free.'), 5000],
    [4, 'recert', tr('Cracking bench'), tr('Break capsules to grade the card again.'), 8500],
    [
      4,
      'autopilot',
      tr('Inventory assistant'),
      tr('Grades, displays and sells your cards on its own, by the rules you set.'),
      20e3,
    ],
    [3, 'steadyHands', tr('Steady hands'), tr('In the back room the marker moves a third slower.'), 3000],
    [
      4,
      'restoreKit',
      tr('Restoring kit'),
      tr('Restores with one press for a normal result, never a perfect one. By hand, the marker is slower still.'),
      15e3,
    ],
    [
      4,
      'errands',
      tr('Errand runner'),
      tr('Delivers your orders and buys what you are asked for and what is on your wish list.'),
      30e3,
    ],
    [4, 'mega', tr('Megaphone'), tr('Buyers arrive 50% faster.'), 18e3],
    [4, 'warehouse', tr('Warehouse'), tr('+100 inventory slots.'), 35e3],
    [4, 'tipsters', tr('Tipster network'), tr('Manual rotation drops to every 35 seconds.'), 25e3, 0, 35],
    [
      5,
      'marketSense',
      tr('Market sense'),
      tr('Your inventory assistant waits when a price is down, sells when it is up and raises what is already listed.'),
      90e3,
    ],
    [5, 'proxyBid', tr('Proxy bidding'), tr('Set a ceiling and the Magpie bids for you.'), 60e3],
    [5, 'insta', tr('Express grading'), tr('Grading houses take half as long.'), 100e3],
    [5, 'algo', tr('Friend of the algorithm'), tr('Buyers 60% faster.'), 220e3],
    [5, 'hotline', tr('Direct line'), tr('Manual rotation drops to every 15 seconds.'), 150e3, 0, 15],
    [6, 'logistics', tr('Logistics centre'), tr('+300 inventory slots.'), 900e3],
    [6, 'chaos', tr('Chaos module'), tr('Doubles the chance of a black seal.'), 1.5e6],
  ].map(([lv, id, n, d, c, rep, rotate]) => ({ lv, id, n, d, c, rep: rep || 0, rotate }));
  const PREMISES = [
    { n: tr('Folding table'), d: tr('It wobbles. So do the customers.'), c: 0, h: 4, tr: 2, m: 0.08 },
    { n: tr('Flea market stall'), d: tr('Between the socks and the phone cases.'), c: 6e3, h: 8, tr: 3, m: 0.15 },
    {
      n: tr('Corner shop'),
      d: tr('A window, a little bell and the smell of fresh cardboard.'),
      c: 60e3,
      h: 16,
      tr: 4.5,
      m: 0.24,
    },
    { n: tr('Flagship store'), d: tr('Glass cases and a queue on release days.'), c: 700e3, h: 28, tr: 6.5, m: 0.33 },
    {
      n: tr('Imperial headquarters'),
      d: tr('They come by the busload from out of town.'),
      c: 8e6,
      h: 40,
      tr: 10,
      m: 0.42,
    },
  ];
  const ROLES = {
    scout: {
      n: tr('Scout'),
      many: tr('Scouts'),
      d: tr('Hunts cheap cards alone and drops them in the team stock.'),
      doing: tr('Scanning listings'),
      t: 17,
      c: 2500,
    },
    seller: {
      n: tr('Seller'),
      many: tr('Sellers'),
      d: tr('Sells what the scouts bring in. This is where the profit is.'),
      doing: tr('Moving stock'),
      t: 15,
      c: 2500,
    },
    promoter: {
      n: tr('Promoter'),
      many: tr('Promoters'),
      d: tr('Runs the socials: more shop visits and steady reputation.'),
      doing: tr('Filming a video'),
      t: 22,
      c: 2500,
    },
    appraiser: {
      n: tr('Appraiser'),
      many: tr('Appraisers'),
      d: tr('Grades the best of the team stock before it is sold. Your own cards are left alone.'),
      doing: tr('Checking corners'),
      t: 40,
      c: 5000,
    },
    manager: {
      n: tr('Manager'),
      many: tr('Managers'),
      d: tr('Speeds up the whole team and prevents blunders.'),
      doing: tr('Sorting out shifts'),
      t: 20,
      c: 5000,
    },
  };
  // Ready-made rules for the team. Each one says what it is for.
  const STRATEGIES = {
    careful: {
      n: tr('Careful'),
      d: tr('Buys little and only when it is clearly cheap. Good for starting out or when cash is short.'),
      rules: { max: 65, ceiling: 10, minR: 0, keepNew: false, gradingMin: 60, house: 'bolt' },
    },
    fast: {
      n: tr('Fast turnover'),
      d: tr('Buys almost anything with a margin and moves it. Lots of sales and steady reputation.'),
      rules: { max: 85, ceiling: 20, minR: 0, keepNew: false, gradingMin: 40, house: 'bolt' },
    },
    rare: {
      n: tr('Rare hunter'),
      d: tr('Ignores the cheap stuff and spends more per card. Fewer sales, bigger ones.'),
      rules: { max: 80, ceiling: 40, minR: 2, keepNew: false, gradingMin: 100, house: 'noble' },
    },
    album: {
      n: tr('Album filler'),
      d: tr('Pays more and goes first for the cards missing from your album. It earns less, but the album grows.'),
      rules: { max: 95, ceiling: 25, minR: 0, keepNew: true, gradingMin: 60, house: 'bolt' },
    },
    grading: {
      n: tr('Grading house'),
      d: tr('For when you have an appraiser. Sends more cards for grading, and to the most prestigious house.'),
      rules: { max: 75, ceiling: 30, minR: 1, keepNew: false, gradingMin: 25, house: 'noble' },
    },
  };
  const RANKS = [
    { n: tr('Rookie'), v: 1, e: 0.1 },
    { n: tr('Pro'), v: 0.62, e: 0.05, c: 15e3 },
    { n: tr('Veteran'), v: 0.38, e: 0.015, c: 120e3 },
  ];
  const STAFF_NAMES = [
    'Remedios',
    'Paquito',
    'Vanesa',
    'Eustaquio',
    'Noa',
    'Rufino',
    'Candela',
    'Jacinto',
    'Pilar',
    'Gonzalo',
    'Maruja',
    'Iker',
    'Dolores',
    'Bruno',
    'Amparo',
    'Nico',
  ];
  const RIVALS = [
    tr('Mr Loot'),
    tr('AuntieCoo'),
    tr('Wartkin'),
    tr('TheReliquary'),
    tr('Cold_Coin'),
    tr('The Collector'),
    tr('WildBid'),
    tr('Lord Moss'),
  ];
  const EVENTS = [
    {
      n: tr('DracoCon'),
      tags: ['dragon', 'fire'],
      m: 1.45,
      t: tr('DracoCon opens. Dragons and fire go through the roof.'),
    },
    { n: tr('Cosmic Festival'), tags: ['cosmos'], m: 1.5, t: tr('Meteor shower: everything cosmic is soaring.') },
    { n: tr('Sleepless Night'), tags: ['shadow'], m: 1.45, t: tr('Shadow cards fetch a premium tonight.') },
    { n: tr('Ocean Week'), tags: ['water'], m: 1.45, t: tr('A fish documentary has done a lot of damage.') },
    { n: tr('Cute Craze'), tags: ['cute'], m: 1.7, t: tr('A video of cute cards has 40 million views.') },
    { n: tr('Forest Fair'), tags: ['forest'], m: 1.45, t: tr('Collectors in hiking boots flood the market.') },
    { n: tr('1st edition fever'), ed: 1, tags: [], m: 1.9, t: tr('Everyone wants first editions at once.') },
    {
      n: tr("The Magpie's Bazaar"),
      magpie: 1,
      tags: [],
      m: 1,
      t: tr('The Magpie puts out twice the lots, with fewer rivals.'),
    },
    { n: tr('Surprise reprint'), set: 1, tags: [], m: 0.62, t: tr('{s} is being reprinted. Prices drop.') },
    { n: tr('Claw scandal'), tags: ['claw', 'rock'], m: 0.68, t: tr('A tournament bans claw and rock cards.') },
    { n: tr('New meta'), tags: ['meta'], m: 1.5, t: tr('Tournament cards sell out everywhere.') },
  ];
  const RUMOURS = [
    tr('Word is {c} will be in the TV show.'),
    tr('A YouTuber showed {c} for four seconds.'),
    tr('Rumour has it a warehouse is full of {c}.'),
    tr('Someone overpaid for {c}.'),
    tr('The whole forum is sick of {c}.'),
    tr('{c} was spotted in the background of a celebrity photo.'),
  ];

  const TOTAL = ALBUM_SETS.reduce((a, x) => a + x.k.length, 0);
  // progress returns [so far, needed]
  const L = (n, d, g, eur, progress, secret) => ({
    n,
    d,
    g,
    eur,
    progress,
    secret,
    f: s => progress(s)[0] >= progress(s)[1],
  });
  const ACHIEVEMENTS = [
    L(tr('First sale'), tr('Sell your first card.'), 0, 15, s => [s.stats.sales, 1]),
    L(tr('First purchase'), tr('Buy your first listing.'), 0, 10, s => [s.stats.purchases, 1]),
    L(tr('Encapsulated'), tr('Get your first graded card.'), 0, 25, s => [s.stats.cardsGraded, 1]),
    L(tr('Scratch and see'), tr('Open a lot or a binder.'), 0, 20, s => [s.stats.lotsOpened, 1]),
    L(tr('Open for business'), tr('Sell something in your physical shop.'), 0, 25, s => [s.stats.shopSales, 1]),
    L(tr('Shameless haggler'), tr('Get an offer accepted.'), 0, 35, s => [s.stats.offersAccepted, 1]),
    L(tr('Fair tourist'), tr('Buy something during an event.'), 0, 45, s => [s.stats.eventPurchases, 1]),
    L(tr('Search party'), tr('Use the search bar.'), 0, 20, s => [s.stats.searches, 1]),
    L(tr('Fresh pack'), tr('Open your first pack.'), 0, 30, s => [s.stats.packsOpened, 1]),
    L(tr('On the payroll'), tr('Hire someone.'), 0, 40, s => [s.stats.hires, 1]),
    L(tr("Surgeon's hands"), tr('Restore a card successfully.'), 0, 40, s => [s.stats.restorations, 1]),
    L(tr('Museum piece'), tr('Put a card in the showcase.'), 0, 25, s => [s.stats.showcased, 1]),
    L(tr('Fooled me once'), tr("Discover you're holding a fake."), 0, 30, s => [s.stats.fakesFound, 1]),
    L(tr('Spring cleaning'), tr('Sell off a bundle of bulk.'), 0, 20, s => [s.stats.bundlesSold, 1]),
    L(tr('Leave the logo alone'), tr('Click the logo ten times.'), 0, 20, s => [s.stats.logoClicks, 10], 1),
    L(tr('The nerve'), tr('Offend a seller with your offer.'), 0, 1, s => [s.stats.insults, 1], 1),
    L(tr('A hundred sales'), tr('Sell 100 cards.'), 1, 400, s => [s.stats.sales, 100]),
    L(tr('Gem'), tr('Get a grade 10.'), 1, 250, s => [s.stats.tens, 1]),
    L(tr('Going once, going twice'), tr('Win an auction.'), 1, 300, s => [s.stats.auctionsWon, 1]),
    L(tr('Ten grand'), tr('Reach a net worth of €10,000.'), 1, 500, s => [s.stats.peakNetWorth, 1e4]),
    L(tr('Salaried appraiser'), tr('Grade 50 cards.'), 1, 1500, s => [s.stats.cardsGraded, 50]),
    L(tr('Hooked on foil'), tr('Open 25 packs.'), 1, 800, s => [s.stats.packsOpened, 25]),
    L(tr('Storage king'), tr('Open 5 storage units.'), 1, 2500, s => [s.stats.storageUnits, 5]),
    L(tr('Mythic in hand'), tr('Get a mythic card.'), 1, 1000, s => [s.stats.mythics, 1]),
    L(tr('A quarter of the album'), tr('Complete 25% of the album.'), 1, 1000, s => [
      s.album.length,
      Math.ceil(TOTAL * 0.25),
    ]),
    L(tr('Set complete'), tr('Complete a set.'), 1, 5000, s => {
      const owned = new Set(s.album),
        sets = ALBUM_SETS.map(x => [x.k.filter(k => owned.has(k)).length, x.k.length]);
      return sets.sort((a, b) => b[0] / b[1] - a[0] / a[1])[0];
    }),
    L(tr('Full house'), tr('Display 16 cards at once.'), 1, 2000, s => [
      s.items.filter(i => i.st === 'shop').length,
      16,
    ]),
    L(tr('The market roars'), tr('Make over €1,000 on a single card.'), 1, 500, s => [s.stats.bestSale, 1000]),
    L(tr('Full staff'), tr('Have one of every role.'), 1, 5000, s => [
      Object.keys(ROLES).filter(k => s.team.some(e => e.k === k)).length,
      Object.keys(ROLES).length,
    ]),
    L(tr('Silver tongue'), tr('Close 50 offers.'), 1, 2000, s => [s.stats.offersAccepted, 50]),
    L(tr('A thousand sales'), tr('Sell 1,000 cards.'), 2, 20e3, s => [s.stats.sales, 1000]),
    L(tr('Cardboard millionaire'), tr('Reach a net worth of one million.'), 2, 50e3, s => [s.stats.peakNetWorth, 1e6]),
    L(tr('Black seal'), tr('Get a black seal.'), 2, 25e3, s => [s.stats.blackSeals, 1]),
    L(tr('Twenty-five gems'), tr('Get 25 grade 10s.'), 2, 15e3, s => [s.stats.tens, 25]),
    L(tr('Empire'), tr('Reach the final business level.'), 2, 100e3, s => [s.level, 6]),
    L(tr('Half the library'), tr('Complete 50% of the album.'), 2, 20e3, s => [s.album.length, Math.ceil(TOTAL * 0.5)]),
    L(tr('Complete album'), tr('Own every card in the game.'), 2, 5e6, s => [s.album.length, TOTAL]),
    L(tr('Golden gavel'), tr('Win 50 auctions.'), 2, 40e3, s => [s.stats.auctionsWon, 50]),
    L(tr('Imperial headquarters'), tr('Open the last premises.'), 2, 500e3, s => [s.premises, 4]),
    L(tr('Fully equipped'), tr('Own every upgrade.'), 2, 100e3, s => [s.upgrades.length, UPGRADES.length]),
    L(tr('Printing error'), tr('Get a capsule that Dart got wrong.'), 1, 750, s => [s.stats.misprints, 1]),
    L(tr('Trained eye'), tr('Spot 10 fakes just by looking.'), 1, 1500, s => [s.stats.fakesSpotted, 10]),
    L(tr('Special delivery'), tr('Deliver a collector order.'), 0, 40, s => [s.stats.orders, 1]),
    L(tr('By appointment'), tr('Deliver 25 collector orders.'), 1, 3000, s => [s.stats.orders, 25]),
    L(tr('Little black book'), tr('Deliver an order to every collector.'), 2, 25e3, s => [
      s.served.length,
      COLLECTORS.length,
    ]),
  ];
  const D = {
    MISPRINTS,
    STRATEGIES,
    TYPES,
    TAG_NAMES,
    SCRIPTED,
    LEANS,
    TELLS,
    GREETINGS,
    RARITIES,
    ALERT_AT: 0.15, // how far a price has to move for an alert
    VARIANTS,
    SETS,
    CR,
    ALBUM_SETS,
    COLLECTORS,
    TOTAL,
    variantsOf,
    CONDITIONS,
    GRADE_FACTORS,
    GRADE_TEXT,
    HOUSES,
    MARKETS,
    SELLERS,
    LOT_TYPES,
    LEVELS,
    UPGRADES,
    PREMISES,
    ROLES,
    RANKS,
    STAFF_NAMES,
    RIVALS,
    EVENTS,
    RUMOURS,
    ACHIEVEMENTS,
  };
  root.GameData = D;
  if (typeof module !== 'undefined') module.exports = D;
})(typeof window !== 'undefined' ? window : globalThis);
