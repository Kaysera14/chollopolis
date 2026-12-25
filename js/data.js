/* Chollópolis: todos los datos y textos del juego. Edita aquí cartas, mercados, mejoras o precios. */
(function (root) {
  'use strict';
  const { tr } = root.I18n || require('./i18n.js');
  const RAREZAS = [
    { n: tr('Common'), w: 46, v: [1.2, 5] }, { n: tr('Uncommon'), w: 27, v: [4, 12] }, { n: tr('Rare'), w: 15, v: [16, 48] },
    { n: tr('Holo rare'), w: 8, v: [60, 170] }, { n: tr('Secret'), w: 3, v: [260, 620] }, { n: tr('Mythic'), w: 1, v: [900, 2300] },
  ];
  const ORDEN = [0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 5]; // rareza de las 12 criaturas de cada colección
  const VARIANTES = [
    { n: '', s: '', m: 1, w: 66 }, { n: tr('Reverse'), s: 'Rev', m: 1.6, w: 21 }, { n: 'Holo', s: 'Holo', m: 2.6, w: 11 }, { n: tr('Rainbow'), s: tr('Rainbow'), m: 6, w: 2.2 }, { n: tr('Gold'), s: tr('Gold##short'), m: 14, w: .7 },
  ];
  // nombre | tipo | cuerpo | tono principal | tono secundario | rasgos | etiquetas de tendencia
  const COLECCIONES = [
    { n: tr('Base Series'), cr: `Pebblet|Gólem|golem|35|50||roca
Mosskit|Bestia|bestia|105|60|pt|bosque,mono
Pomjelly|Limo|limo|330|350|o|mono
Trillwing|Ave|ave|200|45||volador
Fanglet|Bestia|bestia|25|40|pct|garra
Capshroom|Hongo|hongo|5|40||bosque
Goldgill|Pez|pez|18|45||agua
Rampartusk|Gólem|golem|210|40|h|roca,garra
Waspector|Insecto|avispa|48|200|w|volador
Blazaur|Dragón|dragon|12|42|hws|dragón,fuego
Gryphowl|Ave|ave|42|210|hcg|volador,garra
King Gloop|Limo|limo|130|48|kg|meta` },
    { n: tr('Ember Lands'), cr: `Emberkin|Espíritu|espiritu|22|48|f|fuego,mono
Cinderhop|Bestia|bestia|8|30|lt|fuego,mono
Sootbug|Insecto|escarabajo|0|20||fuego
Coalossus|Gólem|golem|0|20|f|fuego,roca
Lavarva|Insecto|oruga|14|45||fuego
Flaretail|Bestia|bestia|20|48|ptf|fuego,garra
Sparkoatl|Serpiente|serpiente|32|0|f|fuego
Magmantula|Insecto|arana|6|40||fuego,sombra
Ashwraith|Espíritu|espiritu|0|20|h|fuego,sombra
Volcorn|Bestia|bestia|350|38|hpf|fuego,meta
Pyrandra|Dragón|dragon|28|350|hwf|dragón,fuego
Ignarok|Demonio|demonio|0|40|hwf|fuego,sombra,meta` },
    { n: tr('Abyssal Trench'), cr: `Bubblub|Limo|limo|195|210|o|agua,mono
Anchovolt|Pez|pez|205|180||agua
Pinchlet|Crustáceo|cangrejo|8|30||agua,garra
Jellisse|Espíritu|medusa|290|320||agua
Eelectra|Serpiente|serpiente|52|210|f|agua
Puffinch|Pez|pez|45|25|s|agua,mono
Squidbeard|Molusco|pulpo|275|45|c|agua
Sharkley|Pez|pez|215|200|a|agua,garra
Coraloss|Gólem|golem|345|180|s|agua,roca
Abyssoul|Espíritu|medusa|185|50|h|agua,sombra
Krakenio|Molusco|pulpo|345|0|hg|agua,meta
Leviazure|Dragón|dragon|190|48|hws|dragón,agua` },
    { n: tr('Hollow Woods'), cr: `Acornling|Planta|planta|30|105||bosque,mono
Bramblet|Planta|planta|110|330|s|bosque
Chubbapillar|Insecto|oruga|90|45||bosque
Hollowl|Ave|ave|28|45|cg|bosque,volador
Duskfox|Bestia|bestia|265|30|pt|bosque,sombra
Shroomoss|Hongo|hongo|275|180|g|bosque
Staghorn|Bestia|bestia|35|52|ah|bosque
Mantisaber|Insecto|mantis|100|330||bosque,garra
Trunkmander|Planta|golem|95|28|s|bosque,roca
Mistwolf|Bestia|bestia|200|185|ptg|bosque,garra
Fairoot|Espíritu|polilla|140|310|g|bosque,volador
Oakdrake|Dragón|dragon|105|30|hws|dragón,bosque,meta` },
    { n: tr('Cosmic Drift'), cr: `Cometot|Espíritu|espiritu|200|48|f|cosmos,mono
Lunabun|Bestia|bestia|230|48|lt|cosmos,mono
Satellit|Gólem|golem|190|210|o|cosmos
Astrogoo|Limo|limo|255|300|og|cosmos
Meteorbug|Insecto|escarabajo|255|30|h|cosmos,roca
Orbitron|Gólem|golem|280|50|g|cosmos,roca
Gravifin|Pez|pez|270|180|s|cosmos
Nebulisse|Espíritu|medusa|315|200|g|cosmos
Quasaraven|Ave|ave|265|185|hw|cosmos,volador
Eclipserpent|Serpiente|serpiente|245|48|hg|cosmos,sombra
Supernovyrm|Dragón|dragon|225|320|hwg|dragón,cosmos
Vacuon|Demonio|demonio|270|185|hg|cosmos,sombra,meta` },
    { n: tr('Night Veil'), cr: `Batling|Ave|murcielago|280|330||sombra,volador
Palewick|Espíritu|espiritu|240|50||sombra
Crowlock|Ave|ave|240|45||sombra,volador
Widowisp|Insecto|arana|265|0||sombra
Gargolet|Gólem|golem|230|0|hw|sombra,roca
Hexcat|Bestia|bestia|275|70|ptg|sombra,mono
Whisperling|Espíritu|espiritu|170|300|g|sombra
Vampmoth|Insecto|polilla|340|270||sombra,volador
Hornox|Demonio|demonio|345|45|h|sombra,garra
Reapkin|Espíritu|espiritu|0|0|hg|sombra,meta
Queen Umbra|Demonio|demonio|300|50|hwk|sombra,meta
Noctarion|Dragón|dragon|270|0|hwsg|dragón,sombra` },
  ];
  // tipo y etiquetas son claves internas; esto es lo que se lee
  const TIPOS = { Gólem: tr('Golem'), Bestia: tr('Beast'), Limo: tr('Slime'), Ave: tr('Bird'), Hongo: tr('Fungus'), Pez: tr('Fish'), Insecto: tr('Insect'), Dragón: tr('Dragon'), Espíritu: tr('Spirit'), Serpiente: tr('Serpent'), Demonio: tr('Demon'), Crustáceo: tr('Crustacean'), Molusco: tr('Mollusc'), Planta: tr('Plant') };
  const ETIQ = { roca: tr('rock'), bosque: tr('forest'), mono: tr('cute'), volador: tr('flying'), garra: tr('claw'), agua: tr('water'), dragón: tr('dragon'), fuego: tr('fire'), meta: tr('meta'), sombra: tr('shadow'), cosmos: tr('cosmos') };
  const CR = [];
  COLECCIONES.forEach((s, k) => s.cr.split('\n').forEach((l, i) => {
    const [n, tipo, cuerpo, h1, h2, op, tags] = l.split('|'), r = ORDEN[i], id = CR.length;
    const az = x => { const v = Math.sin((id + 1) * x) * 43758.5453; return v - Math.floor(v); };
    const [a, b] = RAREZAS[r].v;
    CR.push({ id, n: tr(n), tipo, tn: TIPOS[tipo], cuerpo, h1: +h1, h2: +h2, op, tags: tags.split(','), set: k, r, base: +(a * (b / a) ** az(12.9898)).toFixed(2), ps: 60 + Math.round(az(4.1) * 110), pop: 20 + Math.round(az(7.7) * 78), oferta: Math.max(3, Math.round(92 - r * 17 + az(3.3) * 12)), vol: 15 + Math.round(az(9.1) * 80), pot: 40 + Math.round(az(5.5) * 55) });
  }));
  // Códice: clave = criatura*10 + variante (+5000 si es primera edición)
  const variantesDe = c => CR[c].r >= 3 ? [0, 1, 2, 3, 4] : CR[c].r === 2 ? [0, 1, 2, 4] : [0, 1, 2];
  const CODICE = [0, 1].flatMap(ed => COLECCIONES.map((s, i) => ({ n: s.n, set: i, ed, k: [] })));
  for (const c of CR) for (const v of variantesDe(c.id)) { CODICE[c.set].k.push(c.id * 10 + v); CODICE[c.set + 6].k.push(5000 + c.id * 10 + v); }

  const ESTADOS = [[92, tr('Gem candidate'), 1.3], [80, tr('Pristine'), 1.15], [64, tr('Near mint'), 1], [45, tr('Lightly played'), .75], [25, tr('Played'), .5], [0, tr('Damaged'), .25]];
  const NOTAS = { 0: .03, 1: .9, 2: .45, 3: .5, 4: .55, 5: .65, 6: .8, 7: 1, 8: 1.45, 9: 2.3, 9.5: 3.5, 10: 6, 11: 26 };
  const NOTA_TXT = { 0: tr('Fake'), 1: tr('Poor'), 2: tr('Bad'), 3: tr('Weak'), 4: tr('Passable'), 5: tr('Average'), 6: tr('Good'), 7: tr('Very good'), 8: tr('Great'), 9: 'Mint', 9.5: 'Mint+', 10: tr('Gem'), 11: tr('Black seal') };
  const CASAS = [
    { id: 'rayo', n: tr('Bolt'), d: tr('Fast and cheap. Slightly less impressive on resale.'), fee: 25, envio: 6, t: 30, m: .9, caos: .05, col: '#1c72c4', mej: 'rayo' },
    { id: 'noble', n: 'Noble', d: tr('Pricey, slow, and its seal makes collectors cry.'), fee: 80, envio: 14, t: 60, m: 1.2, caos: .03, col: '#c4232b', mej: 'noble' },
    { id: 'cubeta', n: tr('Dart'), d: tr('Graded by a man throwing darts. Sometimes a gem, sometimes the wrong creature.'), fee: 15, envio: 4, t: 20, m: .85, caos: .35, col: '#c96a12', mej: 'cubeta' },
  ];
  const MERCADOS = [
    { n: 'Chollópolis', col: '#1f63d8', rep: 0, tilt: 0, pide: 1, w: { raw: 60, slab: 8, lote: 16, archivador: 12, bolsa: 4 } },
    { n: tr('Neighbour Wall'), col: '#4552d6', rep: 5, tilt: -.05, pide: .88, w: { raw: 55, slab: 5, lote: 22, archivador: 18 } },
    { n: tr('Lola\'s List'), col: '#c2570c', rep: 25, tilt: .06, pide: .84, fake: 1.7, w: { raw: 72, slab: 6, lote: 14, archivador: 8 } },
    { n: 'DirectoShop', col: '#c4186b', rep: 70, tilt: .12, pide: 1.05, w: { raw: 26, slab: 8, lote: 28, bolsa: 38 } },
    { n: tr('Sleeve House'), col: '#0b8157', rep: 160, tilt: .22, pide: 1.02, fake: .3, w: { raw: 6, slab: 94 } },
    { n: tr('Perez Storage'), col: '#6d4bc9', rep: 320, tilt: .16, pide: .8, w: { trastero: 55, archivador: 25, lote: 20 } },
    { n: tr('The Strongbox'), col: '#101216', rep: 700, tilt: .95, pide: 1.22, fake: 0, w: { slab: 80, raw: 20 } },
  ];
  const VENDEDORES = {
    despistado: { p: 26, pide: [.28, .8], um: .55, f: .02, u: [tr('granny_connie'), tr('uncle_frank59'), tr('garage_clearout'), tr('moving_asap'), tr('no_idea_what_it_is'), tr('my_ex_collected')], t: [tr('{c} from my son\'s drawer'), tr('Card with a critter ({c})'), tr('{c}, no idea if it\'s worth anything'), tr('Selling {c}, need the space'), tr('{c} found in a coat')], d: [tr('It was my nephew\'s. It\'s a bit shiny, I did notice that.'), tr('I\'m told people buy these. Just asking.'), tr('I used it as a bookmark, but lovingly.'), tr('It has some numbers on it. No clue. Pick up before lunch.')] },
    normal: { p: 44, pide: [.68, 1.2], um: .72, f: .04, u: [tr('martins_cards'), tr('laura_collects'), tr('double_sleeved'), tr('corner_shop_lou'), tr('cards_and_coffee'), tr('opened_pack')], t: ['{c}', tr('{c}, ships protected'), tr('{c}, sleeved'), tr('{c}, exactly as pictured')], d: [tr('Ships in a rigid sleeve with cardboard. No surprises.'), tr('Slight whitening on one corner, visible in the photo.'), tr('Selling duplicates to finish my set.'), tr('Price slightly negotiable. I don\'t reply to “hi”.')] },
    flipado: { p: 18, pide: [1.25, 2.4], um: .8, f: .05, u: [tr('TotalInvestor'), 'ToTheMoon_K', tr('guaranteed_gem10'), tr('cardboard_bro'), tr('HODL_cardboard')], t: [tr('INVESTMENT: {c}'), tr('{c} GEM 10 CANDIDATE!!!'), tr('{c} SUPER RARE (read)'), tr('{c}, will triple by summer')], d: [tr('If you don\'t know what it is, don\'t ask. If you do, don\'t either.'), tr('Price goes up every time someone offers less.'), tr('Investment grade. My cousin knows about this and says yes.'), tr('The lighting doesn\'t do it justice. Or me.')] },
    estafador: { p: 12, pide: [.3, .72], um: .5, f: .62, u: [tr('100percent_real'), tr('surely_original'), tr('not_a_scam'), tr('cheap_cards_8812'), tr('authentic_authentic')], t: [tr('{c} 100% ORIGINAL'), tr('{c} authentic (for real)'), tr('{c} LAST ONE today'), tr('{c} original not copy')], d: [tr('100% authentic. No questions, no returns.'), tr('Photo from the internet, but mine is the same. Fast payment.'), tr('I have 40 like this, all unique.'), tr('Smells a bit like ink, that\'s normal for the good ones.')] },
    curador: { p: 0, pide: [.95, 1.35], um: .93, f: 0, u: [tr('Strongbox Curator')], t: ['{c}'], d: [tr('Selected piece. Price includes the display lighting.'), tr('Authenticated, encapsulated and frankly expensive. Buy it anyway.')] },
  };
  // Los dos anuncios del tutorial
  const GUION = {
    ganga: { por: tr('granny_connie'), tit: tr('Card with a green critter'), d: tr('It was my nephew\'s. It\'s a bit shiny, I did notice that.') },
    estafa: { por: tr('100percent_real'), tit: tr('Gold Blazaur 100% ORIGINAL'), d: tr('100% authentic. No questions, no returns.') },
  };
  const LADOS = [tr('centred'), tr('leans left'), tr('leans right'), tr('leans up'), tr('leans down'), tr('leans up and left'), tr('leans down and right')];
  const LOTES = {
    lote: { n: tr('Mystery lot'), t: [tr('Card lot, no peeking'), tr('Clearing out the whole closet'), tr('Box of assorted cards'), tr('Cards and dust, sold together')] },
    archivador: { n: tr('Binder'), t: [tr('Uncle\'s binder, never sorted'), tr('Chunky collector\'s album'), tr('Binder with stuck pages')] },
    bolsa: { n: tr('Capsule bag'), t: [tr('Graded mystery bag: open it and weep'), tr('Premium mystery capsule')] },
    trastero: { n: tr('Storage unit'), t: [tr('Unit 14B, nine months unpaid'), tr('Storage unit with damp and hope'), tr('Storage unit from an old kiosk')] },
  };
  const NIVELES = [
    { n: tr('Bedroom reseller'), d: tr('A folding table and too much confidence.'), slots: 12, equipo: 0, feed: 0, desc: 0, rep: 0 },
    { n: tr('Serious side gig'), d: tr('Parcels leave the garage at eleven at night.'), c: 600, neto: 1500, r: 8, slots: 15, equipo: 1, feed: 3, desc: 1, rep: 1 },
    { n: tr('Card shop'), d: tr('There\'s a sign now. It\'s crooked, but it\'s a sign.'), c: 5e3, neto: 12e3, r: 45, slots: 25, equipo: 3, feed: 6, desc: 2, rep: 2 },
    { n: tr('Cardboard specialist'), d: tr('People call for your opinion and you have one.'), c: 30e3, neto: 70e3, r: 220, slots: 40, equipo: 5, feed: 9, desc: 3, rep: 4 },
    { n: tr('Regional distributor'), d: tr('You own a hand truck. It has a name.'), c: 160e3, neto: 350e3, r: 900, slots: 60, equipo: 7, feed: 12, desc: 4, rep: 7 },
    { n: tr('Cardboard empire'), d: tr('Magazines write about you. Badly, but they write.'), c: 900e3, neto: 1.8e6, r: 2800, slots: 100, equipo: 10, feed: 15, desc: 5, rep: 12 },
  ];
  const MEJORAS = [
    [1, 'filtros', tr('Search filters'), tr('Shows the estimated value of every listing. No more guessing.'), 50],
    [1, 'lupa', tr('Magnifying glass'), tr('Shows centring and reliable condition hints.'), 100],
    [1, 'uv', tr('Ultraviolet lamp'), tr('Shows the fake risk of every listing.'), 250],
    [1, 'estante', tr('Shelves'), tr('+20 inventory slots. Your closet thanks you.'), 200],
    [1, 'silbato', tr('Whistle'), tr('Rotate the market by hand, once every 90 seconds.'), 400, 0, 90],
    [2, 'bot', tr('Listing bot'), tr('Cuts selling fees by a quarter.'), 750],
    [2, 'cubeta', tr('Dart membership'), tr('Lets you grade at Dart. Good luck.'), 600],
    [2, 'rayo', tr('Bolt membership'), tr('Lets you grade at Bolt.'), 1000],
    [2, 'labia', tr('Smooth-talk course'), tr('Sellers accept lower offers.'), 900],
    [2, 'carrito', tr('Shopping trolley'), tr('Manual rotation drops to every 60 seconds.'), 1800, 0, 60],
    [3, 'retira', tr('Auto-withdraw'), tr('Sales move from the wallet to your cash on their own.'), 2000],
    [3, 'codice', tr('Album alert'), tr('Flags listings of cards you\'ve never owned.'), 1500],
    [3, 'gangas', tr('Bargain bot'), tr('Points out the most underpriced listings.'), 3500],
    [3, 'noble', tr('Noble membership'), tr('Lets you grade at Noble, the most prestigious.'), 4000],
    [3, 'paleta', tr('The Magpie\'s paddle'), tr('Opens the auction pit. Needs 45 reputation.'), 4000, 45],
    [3, 'nave', tr('Your own storage unit'), tr('+40 inventory slots.'), 6000],
    [3, 'verif', tr('Verified seller'), tr('Hardly anyone backs out, and they pay sooner.'), 7500],
    [4, 'masivo', tr('Chain reveal'), tr('Opens every finished capsule at once.'), 5000],
    [4, 'recert', tr('Cracking bench'), tr('Break capsules to grade the card again.'), 8500],
    [4, 'mega', tr('Megaphone'), tr('Buyers arrive 50% faster.'), 18e3],
    [4, 'ala', tr('Warehouse'), tr('+100 inventory slots.'), 35e3],
    [4, 'soplon', tr('Tipster network'), tr('Manual rotation drops to every 35 seconds.'), 25e3, 0, 35],
    [5, 'autopuja', tr('Proxy bidding'), tr('Set a ceiling and the Magpie bids for you.'), 60e3],
    [5, 'insta', tr('Express grading'), tr('Grading houses take half as long.'), 100e3],
    [5, 'algo', tr('Friend of the algorithm'), tr('Buyers 60% faster.'), 220e3],
    [5, 'linea', tr('Direct line'), tr('Manual rotation drops to every 15 seconds.'), 150e3, 0, 15],
    [6, 'centro', tr('Logistics centre'), tr('+300 inventory slots.'), 900e3],
    [6, 'caos', tr('Chaos module'), tr('Doubles the chance of a black seal.'), 1.5e6],
  ].map(([lv, id, n, d, c, rep, rota]) => ({ lv, id, n, d, c, rep: rep || 0, rota }));
  const LOCALES = [
    { n: tr('Folding table'), d: tr('It wobbles. So do the customers.'), c: 0, h: 4, tr: 2, m: .08 },
    { n: tr('Flea market stall'), d: tr('Between the socks and the phone cases.'), c: 6e3, h: 8, tr: 3, m: .15 },
    { n: tr('Corner shop'), d: tr('A window, a little bell and the smell of fresh cardboard.'), c: 60e3, h: 16, tr: 4.5, m: .24 },
    { n: tr('Flagship store'), d: tr('Glass cases and a queue on release days.'), c: 700e3, h: 28, tr: 6.5, m: .33 },
    { n: tr('Imperial headquarters'), d: tr('They come by the busload from out of town.'), c: 8e6, h: 40, tr: 10, m: .42 },
  ];
  const EQUIPO = {
    ojeador: { n: tr('Scout'), d: tr('Hunts cheap cards alone and drops them in the team stock.'), hace: tr('Scanning listings'), t: 17, c: 2500 },
    vendedor: { n: tr('Seller'), d: tr('Sells what the scouts bring in. This is where the profit is.'), hace: tr('Moving stock'), t: 15, c: 2500 },
    promotora: { n: tr('Promoter'), d: tr('Runs the socials: more shop visits and steady reputation.'), hace: tr('Filming a video'), t: 22, c: 2500 },
    tasadora: { n: tr('Appraiser'), d: tr('Sends your best cards for grading and opens the results.'), hace: tr('Checking corners'), t: 40, c: 5000 },
    encargada: { n: tr('Manager'), d: tr('Speeds up the whole team and prevents blunders.'), hace: tr('Sorting out shifts'), t: 20, c: 5000 },
  };
  const RANGOS = [{ n: tr('Rookie'), v: 1, e: .1 }, { n: tr('Pro'), v: .62, e: .05, c: 15e3 }, { n: tr('Veteran'), v: .38, e: .015, c: 120e3 }];
  const NOMBRES = ['Remedios', 'Paquito', 'Vanesa', 'Eustaquio', 'Noa', 'Rufino', 'Candela', 'Jacinto', 'Pilar', 'Gonzalo', 'Maruja', 'Iker', 'Dolores', 'Bruno', 'Amparo', 'Nico'];
  const RIVALES = [tr('Mr Loot'), tr('AuntieCoo'), tr('Wartkin'), tr('TheReliquary'), tr('Cold_Coin'), tr('The Collector'), tr('WildBid'), tr('Lord Moss')];
  const EVENTOS = [
    { n: tr('DracoCon'), tags: ['dragón', 'fuego'], m: 1.45, t: tr('DracoCon opens. Dragons and fire go through the roof.') },
    { n: tr('Cosmic Festival'), tags: ['cosmos'], m: 1.5, t: tr('Meteor shower: everything cosmic is soaring.') },
    { n: tr('Sleepless Night'), tags: ['sombra'], m: 1.45, t: tr('Shadow cards fetch a premium tonight.') },
    { n: tr('Ocean Week'), tags: ['agua'], m: 1.45, t: tr('A fish documentary has done a lot of damage.') },
    { n: tr('Cute Craze'), tags: ['mono'], m: 1.7, t: tr('A video of cute cards has 40 million views.') },
    { n: tr('Forest Fair'), tags: ['bosque'], m: 1.45, t: tr('Collectors in hiking boots flood the market.') },
    { n: tr('1st edition fever'), ed: 1, tags: [], m: 1.9, t: tr('Everyone wants first editions at once.') },
    { n: tr('The Magpie\'s Bazaar'), urraca: 1, tags: [], m: 1, t: tr('The Magpie puts out twice the lots, with fewer rivals.') },
    { n: tr('Surprise reprint'), set: 1, tags: [], m: .62, t: tr('{s} is being reprinted. Prices drop.') },
    { n: tr('Claw scandal'), tags: ['garra', 'roca'], m: .68, t: tr('A tournament bans claw and rock cards.') },
    { n: tr('New meta'), tags: ['meta'], m: 1.5, t: tr('Tournament cards sell out everywhere.') },
  ];
  const RUMORES = [tr('Word is {c} will be in the TV show.'), tr('A YouTuber showed {c} for four seconds.'), tr('Rumour has it a warehouse is full of {c}.'), tr('Someone overpaid for {c}.'), tr('The whole forum is sick of {c}.'), tr('{c} was spotted in the background of a celebrity photo.')];

  const L = (n, d, g, eur, f, oculto) => ({ n, d, g, eur, f, oculto });
  const LOGROS = [
    L(tr('First sale'), tr('Sell your first card.'), 0, 15, s => s.stats.ventas >= 1), L(tr('First purchase'), tr('Buy your first listing.'), 0, 10, s => s.stats.compras >= 1),
    L(tr('Encapsulated'), tr('Get your first graded card.'), 0, 25, s => s.stats.certs >= 1), L(tr('Scratch and see'), tr('Open a lot or a binder.'), 0, 20, s => s.stats.lotes >= 1),
    L(tr('Open for business'), tr('Sell something in your physical shop.'), 0, 25, s => s.stats.tienda >= 1), L(tr('Shameless haggler'), tr('Get an offer accepted.'), 0, 35, s => s.stats.ofertas >= 1),
    L(tr('Fair tourist'), tr('Buy something during an event.'), 0, 45, s => s.stats.evento >= 1), L(tr('Search party'), tr('Use the search bar.'), 0, 20, s => s.stats.busca >= 1),
    L(tr('Fresh pack'), tr('Open your first pack.'), 0, 30, s => s.stats.sobres >= 1), L(tr('On the payroll'), tr('Hire someone.'), 0, 40, s => s.stats.contratos >= 1),
    L(tr('Surgeon\'s hands'), tr('Restore a card successfully.'), 0, 40, s => s.stats.restaura >= 1), L(tr('Museum piece'), tr('Put a card in the showcase.'), 0, 25, s => s.stats.vitrina >= 1),
    L(tr('Fooled me once'), tr('Discover you\'re holding a fake.'), 0, 30, s => s.stats.falsas >= 1), L(tr('Spring cleaning'), tr('Sell off a bundle of bulk.'), 0, 20, s => s.stats.liquida >= 1),
    L(tr('Leave the logo alone'), tr('Click the logo ten times.'), 0, 20, s => s.stats.logo >= 10, 1), L(tr('The nerve'), tr('Offend a seller with your offer.'), 0, 1, s => s.stats.insultos >= 1, 1),
    L(tr('A hundred sales'), tr('Sell 100 cards.'), 1, 400, s => s.stats.ventas >= 100), L(tr('Gem'), tr('Get a grade 10.'), 1, 250, s => s.stats.dieces >= 1),
    L(tr('Going once, going twice'), tr('Win an auction.'), 1, 300, s => s.stats.subastas >= 1), L(tr('Ten grand'), tr('Reach a net worth of €10,000.'), 1, 500, s => s.stats.netoMax >= 1e4),
    L(tr('Salaried appraiser'), tr('Grade 50 cards.'), 1, 1500, s => s.stats.certs >= 50), L(tr('Hooked on foil'), tr('Open 25 packs.'), 1, 800, s => s.stats.sobres >= 25),
    L(tr('Storage king'), tr('Open 5 storage units.'), 1, 2500, s => s.stats.trasteros >= 5), L(tr('Mythic in hand'), tr('Get a mythic card.'), 1, 1000, s => s.stats.miticas >= 1),
    L(tr('A quarter of the album'), tr('Complete 25% of the album.'), 1, 1000, s => s.codice.length >= CODICE.reduce((a, x) => a + x.k.length, 0) * .25), L(tr('Set complete'), tr('Complete a set.'), 1, 5000, s => CODICE.some(x => x.k.every(k => s.codice.includes(k)))),
    L(tr('Full house'), tr('Display 16 cards at once.'), 1, 2000, s => s.items.filter(i => i.st === 'tienda').length >= 16), L(tr('The market roars'), tr('Make over €1,000 on a single card.'), 1, 500, s => s.stats.mejor >= 1000),
    L(tr('Full staff'), tr('Have one of every role.'), 1, 5000, s => Object.keys(EQUIPO).every(k => s.equipo.some(e => e.k === k))), L(tr('Silver tongue'), tr('Close 50 offers.'), 1, 2000, s => s.stats.ofertas >= 50),
    L(tr('A thousand sales'), tr('Sell 1,000 cards.'), 2, 20e3, s => s.stats.ventas >= 1000), L(tr('Cardboard millionaire'), tr('Reach a net worth of one million.'), 2, 50e3, s => s.stats.netoMax >= 1e6),
    L(tr('Black seal'), tr('Get a black seal.'), 2, 25e3, s => s.stats.negros >= 1), L(tr('Twenty-five gems'), tr('Get 25 grade 10s.'), 2, 15e3, s => s.stats.dieces >= 25),
    L(tr('Empire'), tr('Reach the final business level.'), 2, 100e3, s => s.nivel >= 6), L(tr('Half the library'), tr('Complete 50% of the album.'), 2, 20e3, s => s.codice.length >= CODICE.reduce((a, x) => a + x.k.length, 0) * .5),
    L(tr('Complete album'), tr('Own every card in the game.'), 2, 5e6, s => CODICE.every(x => x.k.every(k => s.codice.includes(k)))), L(tr('Golden gavel'), tr('Win 50 auctions.'), 2, 40e3, s => s.stats.subastas >= 50),
    L(tr('Imperial headquarters'), tr('Open the last premises.'), 2, 500e3, s => s.local >= 4), L(tr('New franchise'), tr('Hand over the business.'), 2, 1000, s => s.estrellas >= 1),
  ];
  const D = { TIPOS, ETIQ, GUION, LADOS, RAREZAS, VARIANTES, COLECCIONES, CR, CODICE, TOTAL: CODICE.reduce((a, x) => a + x.k.length, 0), variantesDe, ESTADOS, NOTAS, NOTA_TXT, CASAS, MERCADOS, VENDEDORES, LOTES, NIVELES, MEJORAS, LOCALES, EQUIPO, RANGOS, NOMBRES, RIVALES, EVENTOS, RUMORES, LOGROS };
  root.Datos = D; if (typeof module !== 'undefined') module.exports = D;
})(typeof window !== 'undefined' ? window : globalThis);
