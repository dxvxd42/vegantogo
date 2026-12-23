/* VeganToGo – Zutaten-Analyse (läuft komplett lokal auf dem Gerät)
 * Jede Regel: re = Muster, veg / vegan = 'no' | 'maybe' | null (keine Auswirkung)
 */
(function (root) {
  'use strict';
  var B = '(?:^|[^a-zäöüß])';           // Wortanfang
  // E-Nummer: „E120“, „E-120“, „E 120“ – aber keine Mengenangabe („Erdnüsse 120 g“, „Vitamin E 120 mg“)
  var E = function (n) { return '(?:e-?|' + B + 'e\\s-?)' + n + '(?![0-9]|\\s?(?:g|kg|mg|µg|μg|ug|ml|cl|l|kcal|kj|i\\.?e|%)(?![a-zäöüß]))'; };
  var A = '(?![a-zäöüß])';              // Wortende

  // Begriffe, die harmlos sind, obwohl sie ein „Tier-Wort“ enthalten
  var EXCLUDE = [
    'kakaobutter', 'kakao-butter', 'sheabutter', 'shea-butter', 'erdnussbutter', 'mandelbutter', 'nussbutter',
    'cashewbutter', 'kokosbutter', 'kokosnussbutter', 'butterkohl', 'buttersäure', 'butterbohne', 'butterpilz', 'butternut', 'cocoa butter', 'shea butter', 'peanut butter',
    'kokosmilch', 'kokosnussmilch', 'hafermilch', 'sojamilch', 'mandelmilch', 'reismilch', 'dinkelmilch', 'haselnussmilch',
    'cashewmilch', 'erbsenmilch', 'hanfmilch', 'erdnussmilch', 'macadamiamilch', 'pistazienmilch', 'lupinenmilch', 'pflanzenmilch', 'coconut milk', 'almond milk', 'oat milk', 'soy milk', 'soya milk', 'rice milk',
    'milchsäure', 'milchsaure', 'milchsaeure', 'lactic acid', 'milchdistel', 'milchfrei', 'ohne milch', 'frei von milch',
    'laktosefrei', 'lactosefrei', 'lactose free', 'lactose-free', 'dairy free', 'dairy-free', 'eifrei', 'ohne ei',
    'kokossahne', 'hafersahne', 'sojasahne', 'pflanzensahne', 'kokosrahm', 'pflanzenrahm', 'hafer-cuisine', 'soja-cuisine',
    'sojajoghurt', 'soja-joghurt', 'kokosjoghurt', 'haferjoghurt', 'joghurtkultur', 'joghurt-kultur', 'joghurtalternative',
    'cashewkäse', 'veganer käse', 'vegan cheese', 'käsealternative', 'honigmelone', 'fruchtfleisch', 'kokosfleisch',
    'fleischtomate', 'fleischersatz', 'ohne fleisch', 'fleischlos', 'fleischfrei', 'lammsalat', 'lämmersalat', 'wildreis',
    'wilder reis', 'wildkräuter', 'mikrobielles lab', 'mikrobielle lab', 'mikrobiellem lab', 'pflanzliches lab',
    'ohne tierische', 'frei von tierischen', 'keine tierischen', 'nicht tierisch', 'jackfruit', 'zimtrinde',
    'muschelnudel', 'speckbohne', 'sahnesteif', 'wurstkraut', 'wachtelbohne', 'porcini', 'meatless', 'tamarind', 'glycerindi', 'vegetable suet', 'vegetable oyster', 'oyster mushroom', 'pisto manchego', 'lemon rind', 'orange rind', 'lime rind',
    'krabbenapfel', 'hirschhornsalz', 'austernpilz', 'austernseitling', 'eier-nudel-form', 'blutorange'
  ].map(function (x) {
    // Mehrteilige Begriffe nur ab Wortanfang – sonst verdeckt „oat milk“ auch „g[oat milk]“
    return new RegExp((/[ -]/.test(x) ? '(^|[^a-zäöüß])' : '()') + x, 'g');
  });

  // Zusammenhänge, in denen ein „Tier-Wort“ keine tierische Zutat ist. Ausgeblendet wird immer nur das eine Wort.
  var HARMLESS = [
    // „vegane Wurst“, „pflanzlicher Käse“ (nicht „nicht vegane …“)
    /(?:^|[^a-zäöüß])(?:rein\s+)?(?:vegane|pflanzliche|plant-based\s|vegan\s(?=(?:sausage|ham|bacon|cheese|butter|cream|chicken|beef|egg|mayo|milk|yogh?urt)))[nrsm]?\s*[a-zäöüß-]+/g,
    // „Tofuwurst“, „Soja-Hack“, „Erbseneiweiß“
    /(?:^|[^a-zäöüß])(?:bio-?)?(?:tofu|soja|seitan|tempeh|lupinen?|erbsen|weizen|kartoffel|reis|hanf|jackfruit|pilz|gemüse|pflanzen|linsen|kichererbsen|ackerbohnen|sonnenblumen|mandel|cashew|hafer|kokos)-?(?:protein-?)?(?:wurst|würst(?:chen|el)?|fleisch|schinken|salami|speck|käse|joghurt|sahne|butter|milch|creme|cream|eiwei(?:ß|ss))(?:pulver|isolat|konzentrat|hydrolysat|erzeugnis)?(?![a-zäöüß])/g,
    // Gewürze FÜR Fleisch usw. („Hähnchengewürz“) – „Gewürzschinken“ bleibt eine tierische Zutat
    /[a-zäöüß-]*(?:fleisch|wurst|schinken|speck|fisch|lachs|hähnchen|hühnchen|geflügel|enten?|gans|gänse|braten|rinder|schweine|lamm|wild|steak|honigkuchen|rührei|eier)-?(?:braten|kuchen)?-?gewürz(?:e|en|mischung|mischungen|zubereitung|salz)?(?![a-zäöüß])/g,
    // „käsefrei“, „laktosefreie“, „schweinefleischfrei“
    /[a-zäöüß-]+frei(?:e[nrsm]?)?(?![a-zäöüß])/g,
    // „ohne Knochen“, „kein Ei“, „ohne Zusatz von Gelatine“
    /(?:^|[^a-zäöüß])(?:ohne|keine?[nrs]?|frei\s+von)\s+(?:(?:zusatz\s+von|zugesetzte[nrs]?|tierische[nrs]?)\s+)?[a-zäöüß-]+/g
  ];
  // „vegetarische Wurst“: kein Fleisch, kann aber Ei oder Milch enthalten
  var VEGGIE = /(?:^|[^a-zäöüß])(vegetarische[nrsm]?\s+[a-zäöüß-]+)/g;

  var RULES = [
    // ---------- nicht vegetarisch ----------
    { k: 'Fleisch', re: 'fleisch|meat(?:balls?)?' + A + '|frikadelle|bulette|gulasch(?!gewürz)|bratensaft|bratenfond|bratenjus|' + B + 'offal', veg: 'no', vegan: 'no' },
    { k: 'Schwein', re: 'schwein|pork|porc|eisbein|kass?eler|spanferkel', veg: 'no', vegan: 'no' },
    { k: 'Rind', re: 'rind(?!e(?!r))|beef|ochsen(?!herz)|' + B + 'oxtail', veg: 'no', vegan: 'no' },
    { k: 'Kalb', re: 'kalb|veal', veg: 'no', vegan: 'no' },
    { k: 'Lamm', re: '(?:^|[^fkh])lamm|hammel|' + B + 'lamb' + A + '|mutton', veg: 'no', vegan: 'no' },
    { k: 'Geflügel', re: 'geflügel|huhn|hühner(?!ei)|hähnchen|poulet|' + B + 'puten?|truthahn|hühnchen|' + B + 'ente' + A + '|' + B + 'enten(?!grütze|salat|ei)|' + B + 'gans' + A + '|gänse|chicken|turkey|poultry|' + B + '(?:duck|goose|quail|pheasant|partridge|guinea fowl)' + A + '|fasan|foie gras|wachtel(?!ei)|' + B + 'strauß(?:en)?(?:filet|steak)', veg: 'no', vegan: 'no' },
    { k: 'Wild', re: B + 'wild(?:fleisch|ragout|gulasch|fond|bret|brät|schinken|salami|pastete)|wildschwein|hirsch|' + B + 'reh(?:' + 'fleisch|keule|ragout|rücken)?' + A + '|kaninchen|' + B + 'hasen?(?:keule|rücken|pfeffer|ragout)?' + A + '|' + B + '(?:pferd|elch|bison|rentier|känguru|gämse|ziege|zicklein|schaf|rabbit)' + A + '|venison', veg: 'no', vegan: 'no' },
    { k: 'Wurst/Schinken', re: 'schinken|speck|salami|wurst|würst|mortadella|cervelat|[ck]abanoss?i|kabanos|guanciale|' + B + 'nduja|pastrami|bresaola|merguez|pepperoni|chorizo|pancetta|prosciutto|bacon|' + B + 'ham' + A, veg: 'no', vegan: 'no' },
    { k: 'Innereien/Blut', re: B + 'leber(?:käse?|pastete|knödel|spätzle|klöße?|streich|aufstrich|parfait|creme)?' + A + '|geflügelleber|innereien|knochen|kutteln|schwarte|' + B + 'blut' + A + '|blutplasma|bluteiwei|h[äa]e?moglobin|naturdarm|schafsaitling|' + E('542'), veg: 'no', vegan: 'no' },
    { k: 'Fisch/Meeresfrüchte', re: 'fisch(?!er)|fischerei|' + B + 'fish|(?:^|[^f])lachs|salmon|thunfisch|tuna|kabeljau|hering|sardelle|sardine|anchovi|anchov|makrele|forelle|garnele|shrimp|prawn|krabbe|' + B + 'crab|krebs|hummer|lobster|langust|muschel|auster|tintenfisch|kalmar|oktopus|surimi|kaviar|' + B + 'rogen|lebertran|kalamar|calamar|' + B + '(?:sepia|zander|hecht|matjes|bückling|garum|bottarga|bonito|pulpo|krake|(?:wels|aal)(?:filet)?' + A + ')' +
      '|seehecht|räucheraal|barsch|karpfen|dorade|scholle(?:n?filet)?' + A + '|sprotte|pangasius|heilbutt|steinbutt|dorsch|seezunge|flunder|tilapia|scampi|gambas?' + A +
      '|octopus|squid|krill|saibling|felchen|steinbeißer|meeresfr[üu]cht|meerestier|krustentier|schalentier|weichtier|crevette|kaisergranat|shellfish|seafood|' + B + '(?:cod|haddock|trout|mackerel|herring|pollock|hake|halibut|mussels?|clams?|oysters?|scallops?)' + A, veg: 'no', vegan: 'no' },
    { k: 'Schnecken', re: 'weinbergschnecke|escargot|(?:^|[^a-zäöüß-])schnecken' + A, veg: 'no', vegan: 'no' },
    { k: 'Gelatine/Kollagen', re: 'gelatine|gelatin(?!i[sz])|[ck]ollagen|elastin' + A + '|hausenblase|isinglass|aspik|' + E('441'), veg: 'no', vegan: 'no' },
    { k: 'Tierische Enzyme', re: 'pepsin|pan[ck]reatin|trypsin', veg: 'no', vegan: 'no' },
    { k: 'Tierisches Fett', re: '(?:^|[^r])schmalz|talg' + A + '|griebe|nierenfett|' + B + 'suet' + A + '|animal fat|tallow|' + B + 'lard' + A + '|tierische[sn]? fett', veg: 'no', vegan: 'no' },
    { k: 'Karmin (Läuse)', re: '(?:^|[^o])[kc]armin|(?:^|[^o] ?)carmine|cochenille(?!rot a)|cochineal(?! red a)|' + E('120'), veg: 'no', vegan: 'no' },
    { k: 'Tierisches Lab', re: 'kälberlab|kalbslab|tierisches lab|animal rennet', veg: 'no', vegan: 'no' },

    // ---------- vegetarisch, aber nicht vegan ----------
    { k: 'Milch', re: 'milch|milk' + '|' + B + '(?:lait|dairy)' + A, veg: null, vegan: 'no' },
    { k: 'Molke', re: 'molke|whey|la[ck]talbumin|la[ck]toglobulin|la[ck]toferrin|[ck]olostrum', veg: null, vegan: 'no' },
    { k: 'Laktose', re: 'laktose|lactose|milchzucker', veg: null, vegan: 'no' },
    { k: 'Kasein', re: 'kasein|casein|caseinat|kaseinat', veg: null, vegan: 'no' },
    { k: 'Butter', re: 'butter|' + B + '(?:ghee|beurre)', veg: null, vegan: 'no' },
    { k: 'Sahne/Rahm', re: 'sahne|' + B + '(?:sauer|schlag|voll)?rahm|' + B + 'cream' + A + '|schmand|cr[èe]me (?:fra[îi]che|double)|(?:schlag|kaffee)obers', veg: null, vegan: 'no' },
    { k: 'Käse/Joghurt', re: 'käse|kaese|cheese|parmesan|mozzarella|gouda|emmentaler|cheddar|' + B + 'quark|joghurt|jogurt|yoghurt|yogurt|kefir|skyr|ricotta|mascarpone|' + B + 'topfen' + A + '|t?zatziki', veg: null, vegan: 'no' },
    { k: 'Käse (evtl. tierisches Lab)', re: B + '(?:feta|brie|camembert|pecorino|grana padano|gruy[èe]re|burrata|halloumi|raclette|gorgonzola|manchego|provolone|tilsiter|edamer|appenzeller|paneer)' + A, veg: 'maybe', vegan: 'no' },
    { k: 'Eiweiß (Herkunft unklar)', re: B + 'eiwei(?:ß|ss)(?:pulver|isolat|konzentrat|hydrolysat)(?!\\s+aus\\s)', veg: 'maybe', vegan: 'maybe' },
    { k: 'Ei', re: B + '(?:ei|eier|eiern|eigelb|eiklar|eiweiß|eiweiss|eidotter)' + A +
      // Zusammensetzungen: „Eiprotein“, „Eiernudeln“, „Trockenei“, „Bodenhaltungseier“
      '|' + B + 'ei(?:er)?-?(?:protein|albumin|erzeugnis|zubereitung|masse|pulver|likör|nudel|teigware|stich|schnee|speise|schaum|produkt|bestandteil|lecithin|extrakt|salat)' +
      '|(?:trocken|flüssig|frisch|rühr|spiegel|schaum|land|bio|haltungs|enten|gänse|wachtel|hühner|voll)-?(?:ei|eier|eiern)' + A + '|trocken(?:voll)?-?ei(?:wei(?:ß|ss)|gelb|klar)' +
      '|albumin(?!at)|albumen|baiser|meringue|hühnerei|vollei|eigelb|eiklar|eipulver|eidotter|freilandei|' + B + 'eggs?' + A + '|' + E('1105') + '|lysozym', veg: null, vegan: 'no' },
    { k: 'Honig/Bienenprodukte', re: 'honig|honey|propolis|gel[ée]e royale|royal jelly|bienen(?:wachs|pollen|brot)|blütenpollen|' + B + 'perga' + A + '|bees ?wax|' + E('901'), veg: null, vegan: 'no' },
    { k: 'Schellack', re: 'schellack|shellac|' + E('904'), veg: null, vegan: 'no' },
    { k: 'Lanolin (Wollfett)', re: 'lanolin|wollwachs|wollfett|' + E('913'), veg: null, vegan: 'no' },
    { k: 'Lactit', re: 'lactit|laktit|' + E('966'), veg: null, vegan: 'no' },
    { k: 'Tierische Herkunft', re: 'tierisch', veg: 'maybe', vegan: 'no' },

    // ---------- möglicherweise tierisch ----------
    { k: 'Emulgator E471 & Co.', re: E('47[0-9][a-f]?') + '|' + E('48[12]') + '|' + E('49[1-5]') + '|' + E('570') + '|mono-? ?und diglyceride|monoglyceride|diglyceride', veg: 'maybe', vegan: 'maybe' },
    { k: 'Geschmacksverstärker E627/E631', re: E('62[7-9]') + '|' + E('63[0-5]') + '|inosinat|guanylat|ribonukleotid', veg: 'maybe', vegan: 'maybe' },
    { k: 'L-Cystein E920', re: E('92[01]') + '|cystein|cystin', veg: 'maybe', vegan: 'maybe' },
    { k: 'Vitamin D3', re: 'vitamin d3|cholecalciferol', veg: null, vegan: 'maybe' },
    { k: 'Omega-3 (evtl. Fischöl)', re: 'omega-?3|' + B + 'dha' + A + '|' + B + 'epa' + A, veg: 'maybe', vegan: 'maybe' },
    { k: 'Worcestersauce (meist mit Sardellen)', re: 'wor(?:ces|ches)ter', veg: 'maybe', vegan: 'maybe' },
    { k: 'Dashi (meist mit Fisch)', re: B + 'dashi', veg: 'maybe', vegan: 'maybe' },
    { k: 'Mayonnaise (meist mit Ei)', re: 'mayonnaise|majonäse|remoulade|' + B + 'aioli', veg: null, vegan: 'maybe' },
    { k: 'Wild (evtl. Fleisch)', re: '(?:^|[,;:]\\s*(?:\\d[\\d.,]*\\s*%\\s*)?)wild(?=\\s*(?:\\d[\\d.,]*\\s*%)?\\s*(?:[,;(]|$))', veg: 'maybe', vegan: 'maybe' },
    { k: 'Sülze/Pastete', re: 'sülze|' + B + 'pastete' + A, veg: 'maybe', vegan: 'maybe' },
    { k: 'Chitosan (oft Krebstiere)', re: 'chitosan|glu[ck]osamin|chondroitin', veg: 'maybe', vegan: 'maybe' },
    { k: 'Keratin', re: B + 'keratin', veg: 'maybe', vegan: 'no' },
    { k: 'Lab', re: B + 'lab' + A + '|labferment|rennet', veg: 'maybe', vegan: 'maybe' }
  ];
  RULES.forEach(function (r) { r.rx = new RegExp(r.re, 'g'); });

  /* Spurenhinweise ausblenden – aber NUR den Hinweis selbst: Zutaten, die danach (oder ohne Punkt dahinter) stehen,
     müssen geprüft werden, sonst gilt ein Produkt fälschlich als vegan. Ende des Hinweises ist
     1. das abschließende Verb („kann Spuren von … enthalten“, „in einem Betrieb …, der … verarbeitet“), sonst
     2. das letzte Allergen einer direkt folgenden Aufzählung („Spuren von Nüssen, Milch, Ei“). */
  var TRACE_HEAD = /(?:kann|können)\s+(?:auch\s+)?(?:geringe\s+)?(?:spuren|anteile)|spuren\s+von|may\s+contain|traces\s+of|(?:hergestellt|produziert)\s+in\s+einem\s+betrieb|in\s+einem\s+betrieb/g;
  var TRACE_VERB = /^(?:(?!zutaten|ingredients|inhaltsstoffe)[^.]){0,300}?(?:enthalten|(?:verarbeite[nt]|verwende[nt]|verpack(?:en|t)|hergestellt)(?:\s+(?:wird|werden))?)(?![a-zäöüß])/;
  var TRACE_LIST = new RegExp('^[\\s,;:()/&+-]*(?:' + [
    // Bindewörter und Beiwörter
    'und', 'oder', 'sowie', 'auch', 'von', 'an', 'anderen?', 'weiteren?', 'sonstigen?', 'geringe', 'spuren', 'enthalten', 'möglich', 'sind', 'nicht', 'ausgeschlossen',
    'and', 'or', 'other', 'of', 'traces', 'tree', 'glutenhaltige[mnrs]?',
    // kennzeichnungspflichtige Allergene (nur das bloße Wort – „Vollmilchpulver“ oder „Eigelb“ ist eine Zutat)
    'gluten', 'getreide', 'weizen', 'roggen', 'gerste', 'hafer', 'dinkel', 'wheat', 'cereals',
    'krebstieren?', 'krustentieren?', 'schalentieren?', 'weichtieren?', 'crustaceans?', 'molluscs?', 'shellfish',
    'ei', 'eiern?', 'eggs?', 'fisch(?:en)?', 'fish', 'milch(?:eiweiß|bestandteilen?|erzeugnissen?|produkten?)?', 'milk', 'laktose', 'lactose',
    'soja(?:bohnen?)?', 'soya?', 'soybeans?', 'sellerie', 'celery', 'senf', 'mustard', 'sesam(?:samen)?', 'sesame', 'lupinen?', 'lupin', 'sulfiten?', 'schwefeldioxid',
    '(?:erd|hasel|wal|schalen|pekan|para|macadamia|cashew)?-?n[uü]ss(?:en?)?', '(?:erd|hasel|wal|schalen|pekan|para|macadamia|cashew)?-?nuß', '(?:pea|hazel|wal)?nuts?', 'schalenfrüchten?', 'mandeln?', 'almonds?', 'cashews?', 'cashewkernen?', 'pistazien?'
  ].join('|') + ')(?![a-zäöüß])');
  // Länge des Spurenhinweises ab Position 0 von rest; headLen = Länge des erkannten Anfangs
  function traceLength(rest, headLen) {
    var tail = rest.slice(headLen), n = 0, m = TRACE_VERB.exec(tail);
    // „Kann Spuren enthalten von Milch, Ei“: Verb direkt am Anfang → die Aufzählung kommt erst danach
    if (m) n = m[0].length;
    // „… hergestellt, in dem auch Milch verarbeitet wird“: der Nebensatz gehört noch zum Hinweis
    if (m && /^\s*,?\s*(?:in\s+(?:dem|welchem)|der|welcher|wo)\s/.test(tail.slice(n))) {
      var m2 = TRACE_VERB.exec(tail.slice(n));
      if (m2) n += m2[0].length;
    }
    if (!m || /^\s*(?:enthalten|hergestellt|verarbeitet)$/.test(m[0])) {
      while ((m = TRACE_LIST.exec(tail.slice(n)))) n += m[0].length;
    }
    if (tail[n] === '.') n++;
    return headLen + n;
  }

  var TC = { n: 'no', m: 'maybe', y: null, '-': null, s: null };
  var CLASS_RX = /^(?:emulgatoren?|emulsifiers?|säuerungsmittel|säureregulatoren?|verdickungsmittel|geliermittel|stabilisatoren?|farbstoffe?|konservierungsstoffe?|antioxidationsmittel|backtriebmittel|feuchthaltemittel|überzugsmittel|geschmacksverstärker|süßungsmittel|süssungsmittel|trennmittel|festigungsmittel|mehlbehandlungsmittel|komplexbildner|füllstoffe?|zusatzstoffe?|bio-?|organic|aus)\s+/;
  function taxKey(seg) {
    return seg.toLowerCase()
      .replace(/\d+(?:[.,]\d+)?\s*%/g, ' ')
      .replace(/(^|[^a-z])e[\s-]?(\d{3,4})\s?([a-f]|\((?:i|ii|iii|iv|v)\))?(?![0-9a-z])/g, function (_, p, n, x) { return p + 'e' + n + (x || ''); })
      .replace(/\s+/g, ' ').replace(/^[\s\-–.]+|[\s\-–.]+$/g, '');
  }
  // Wörter, die auf deutschen Packungen etwas anderes bedeuten als in der (mehrsprachigen) Datenbank
  var TAX_FIX = { 'sole': 'yy', 'creme': 'mm', 'crème': 'mm' };
  // mehrdeutige kurze Namen: nur als ganze Zutat werten, nicht als Wort innerhalb einer unbekannten Zutat
  var TAX_AMBIG = /^(?:angler|animal|basa|bear|beaver|bib|bogue|bone|bull|camel|chuck|cisco|colby|colin|coppa|cream|cusk|dab|edam|fontal|horse|köhler|langres|ling|lodde|lotte|moose|munsters?|muenster|pout|regato|ren|roach|roe|romano|salema|salers|schotten?|scup|sirte|speck|spot|steers|weever|wachsester|zieger|cantal|beaufort|barsch|butter|milk)$/;
  // längste bekannte Zutat innerhalb einer unbekannten finden („Entenkeule gegart“) → [{a, b, code}]
  function partsTax(TAX, seg) {
    var W = [], rx = /[^\s\/]+/g, m, out = [];
    while ((m = rx.exec(seg))) W.push([m.index, m.index + m[0].length]);
    for (var i = 0; i < W.length; i++) {
      for (var n = Math.min(4, W.length - i); n > 0; n--) {
        var a = W[i][0], b = W[i + n - 1][1];
        while (a < b && /[\s.\-–"'„“”]/.test(seg[a])) a++;
        while (b > a && /[\s.\-–"'„“”]/.test(seg[b - 1])) b--;
        var k = seg.slice(a, b).replace(/\s+/g, ' '), c = b - a > 2 && Object.prototype.hasOwnProperty.call(TAX, k) ? TAX[k] : undefined;
        if (!c || TAX_FIX[k] || (c[0] !== 'n' && c !== 'yy') || (n === 1 && TAX_AMBIG.test(k))) continue;
        out.push({ a: a, b: b, code: c }); i += n - 1; break;
      }
    }
    return out;
  }
  function lookupTax(TAX, seg) {
    var k = taxKey(seg), c = TAX_FIX[k] || TAX[k];
    if (c === undefined) { var k2 = k.replace(CLASS_RX, ''); if (k2 !== k) c = TAX[k2]; }
    if (c === undefined) { var k3 = k.replace(/\s+\d+(?:\.\d+)?\s*(?:g|mg|kg)?$/, ''); if (k3 !== k) c = TAX[k3]; }
    return c;
  }

  function ruleHit(word) { return RULES.some(function (r) { r.rx.lastIndex = 0; var h = r.rx.test(word); r.rx.lastIndex = 0; return h; }); }

  function mask(s, start, len) { return s.slice(0, start) + ' '.repeat(len) + s.slice(start + len); }

  /* Ergebnis: { hits:[{k,veg,vegan,term,start,end}], traces:[Text], hasText } */
  function analyseText(text) {
    var res = { hits: [], traces: [], soft: [], hasText:!!(text && text.trim().length > 2) };
    if (!res.hasText) return res;
    // Texterkennung liest kleines l oft als großes I („SeeIachs“) – mitten im Wort zurückdrehen (gleiche Länge)
    text = text.replace(/([a-zäöüß])I(?=[a-zäöüß])/g, '$1l');
    var s = text.toLowerCase().replace(/[_*]/g, ' ');
    if (s.length !== text.length) s = text.replace(/[_*]/g, ' ').toLowerCase(); // Sicherheitsnetz
    var m;
    TRACE_HEAD.lastIndex = 0;
    while ((m = TRACE_HEAD.exec(s))) {
      var tl = traceLength(s.slice(m.index), m[0].length);
      res.traces.push(text.substr(m.index, tl).trim()); s = mask(s, m.index, tl);
      TRACE_HEAD.lastIndex = m.index + tl;
    }

    // 1) Ganze Zutaten mit der Open-Food-Facts-Taxonomie abgleichen (eingebettet, offline)
    var TAX = root.VCTax, rest = [];
    if (TAX) {
      var segSrc = s.replace(/(\d),(\d)/g, '$1.$2').replace(/\.(?=\s)/g, ','), SEG = /[^,;()\[\]{}:•·\n]+/g, sm;
      while ((sm = SEG.exec(segSrc))) {
        var raw = sm[0], l = 0, r = raw.length;
        while (l < r && /[\s.\-–]/.test(raw[l])) l++;
        while (r > l && /[\s.\-–]/.test(raw[r - 1])) r--;
        if (r - l < 2) continue;
        var code = lookupTax(TAX, raw.slice(l, r));
        if (!code) { rest.push([sm.index + l, sm.index + r]); continue; }
        var a = sm.index + l, b = sm.index + r;
        if (code === 'ss') res.soft.push(text.slice(a, b).trim());
        else if (code[0] !== 'y' || code[1] === 'n' || code[1] === 'm') {
          res.hits.push({ k: 'Datenbank', veg: TC[code[1]], vegan: TC[code[0]], term: text.slice(a, b).replace(/\s*\d+(?:[.,]\d+)?\s*%/g, '').trim(), start: a, end: b, ws: a, we: b, tax: 1 });
        }
        s = mask(s, a, b - a); // bekannte Zutat: nicht nochmal mit Stichwörtern prüfen
      }
    }

    // 2) Harmlose Zusammenhänge ausblenden („vegane Wurst“, „ohne Milch“, „Kakaobutter“)
    var blank = function (t) { return ' '.repeat(t.length); };
    while ((m = VEGGIE.exec(s))) {
      var vs = m.index + m[0].length - m[1].length, word = m[1].replace(/^\S+\s+/, '');
      if (ruleHit(word)) res.hits.push({ k: 'Vegetarische Alternative (evtl. Ei/Milch)', veg: null, vegan: 'maybe', term: text.substr(vs, m[1].length), start: vs, end: vs + m[1].length, ws: vs, we: vs + m[1].length });
      s = mask(s, vs, m[1].length);
    }
    HARMLESS.concat(EXCLUDE).forEach(function (rx) { s = s.replace(rx, blank); });

    // 3) Bekannte Zutaten innerhalb unbekannter Angaben („Entenkeule gegart“)
    rest.forEach(function (q) {
      partsTax(TAX, s.slice(q[0], q[1])).forEach(function (h) {
        var a = q[0] + h.a, b = q[0] + h.b;
        if (h.code !== 'yy') res.hits.push({ k: 'Datenbank', veg: TC[h.code[1]], vegan: TC[h.code[0]], term: text.slice(a, b), start: a, end: b, ws: a, we: b, tax: 1 });
        s = mask(s, a, b - a);
      });
    });

    // 4) Stichwort-Regeln für alles, was die Datenbank nicht kennt
    var taken = new Array(s.length);
    RULES.forEach(function (r) {
      r.rx.lastIndex = 0;
      while ((m = r.rx.exec(s))) {
        var start = m.index, str = m[0];
        // führendes Trennzeichen aus dem Wortanfangs-Muster abschneiden
        while (str.length && /[^a-zäöüß0-9]/.test(str[0])) { start++; str = str.slice(1); }
        if (!str.length) { r.rx.lastIndex++; continue; }
        if (taken[start]) continue;
        // ganzes Wort für die Anzeige erweitern
        var ws = start, we = start + str.length;
        while (ws > 0 && /[a-zäöüß-]/.test(s[ws - 1])) ws--;
        while (we < s.length && /[a-zäöüß0-9]/.test(s[we])) we++;
        for (var i = start; i < start + str.length; i++) taken[i] = 1;
        res.hits.push({ k: r.k, veg: r.veg, vegan: r.vegan, term: text.slice(ws, we).replace(/^[-\s]+|[-\s]+$/g, ''), start: start, end: start + str.length, ws: ws, we: we });
      }
    });
    res.hits.sort(function (a, b) { return a.start - b.start; });
    return res;
  }

  var NOISY = ['en:sugar', 'en:cane-sugar', 'en:white-sugar', 'en:beet-sugar', 'en:raw-cane-sugar', 'en:brown-sugar', 'en:icing-sugar', 'en:flavouring', 'en:natural-flavouring', 'en:colour', 'en:vitamins'];

  function flattenIngredients(list, out) {
    out = out || [];
    (list || []).forEach(function (i) { out.push(i); if (i.ingredients) flattenIngredients(i.ingredients, out); });
    return out;
  }

  function hasTag(tags, names) {
    return (tags || []).some(function (t) {
      var v = String(t).toLowerCase().split(':').pop();
      return names.indexOf(v) !== -1;
    });
  }

  /* Gesamturteil. status: yes | likely | maybe | no | unknown */
  function evaluate(p) {
    p = p || {};
    var text = p.ingredients_text_de || p.ingredients_text || p.ingredients_text_en || '';
    var local = analyseText(text);
    var offIngr = flattenIngredients(p.ingredients);
    var tags = p.ingredients_analysis_tags || [];
    var labels = p.labels_tags || [];
    var notes = [];

    function decide(diet) {
      var key = diet === 'vegan' ? 'vegan' : 'vegetarian';
      var localKey = diet === 'vegan' ? 'vegan' : 'veg';
      var labelYes = diet === 'vegan'
        ? hasTag(labels, ['vegan', 'eu-vegan', 'v-label-vegan', 'vegan-society', 'certified-vegan'])
        : hasTag(labels, ['vegetarian', 'vegetarisch', 'eu-vegetarian', 'v-label-vegetarian', 'vegan', 'eu-vegan', 'v-label-vegan']);
      var offTag = 'unknown';
      if (hasTag(tags, ['non-' + key])) offTag = 'no';
      else if (hasTag(tags, ['maybe-' + key])) offTag = 'maybe';
      else if (hasTag(tags, [key])) offTag = 'yes';

      var no = [], maybe = [];
      local.hits.forEach(function (h) { if (h[localKey] === 'no') no.push(h.term); else if (h[localKey] === 'maybe') maybe.push(h.term); });
      var offMaybeReal = 0;
      offIngr.forEach(function (i) {
        var t = (i.text || i.id || '').replace(/^[a-z]{2}:/, '');
        if (i[key] === 'no') no.push(t);
        else if (i[key] === 'maybe' && NOISY.indexOf(i.id) === -1) { maybe.push(t); offMaybeReal++; }
      });
      // OFF stuft z. B. Zucker als „vielleicht“ ein (Knochenkohle, in der EU unüblich) – nur das? Dann ignorieren.
      if (offTag === 'maybe' && !offMaybeReal && offIngr.length && !local.hits.some(function (h) { return h[localKey] === 'maybe'; })) offTag = 'unknown';
      var status;
      if (no.length || offTag === 'no') status = 'no';
      else if (labelYes) status = 'yes';
      else if (maybe.length || offTag === 'maybe') status = 'maybe';
      else if (offTag === 'yes') status = 'yes';
      else if (local.hasText) status = 'likely';
      else status = 'unknown';
      if (labelYes && status === 'no') notes.push('Das Produkt trägt ein ' + (diet === 'vegan' ? 'Vegan' : 'Vegetarisch') + '-Label, die Zutatenliste enthält aber Hinweise auf tierische Zutaten. Bitte Packung prüfen.');
      return { status: status, label: labelYes, offTag: offTag, no: uniq(no), maybe: uniq(maybe) };
    }
    var vegan = decide('vegan'), veg = decide('veg');
    if (veg.status === 'no') vegan.status = 'no';
    if (vegan.status === 'yes' && veg.status !== 'no') veg.status = 'yes';
    if (vegan.status === 'likely' && (veg.status === 'maybe' || veg.status === 'unknown')) veg.status = 'likely';
    if (local.soft.length && vegan.status === 'likely')
      notes.push('Enthält ' + uniq(local.soft).join(', ') + ' – Aromen sind fast immer pflanzlich, können in seltenen Fällen aber tierisch sein.');
    return { vegan: vegan, veg: veg, local: local, text: text, notes: uniq(notes) };
  }

  function uniq(a) {
    var seen = {}, out = [];
    a.forEach(function (x) { var k = String(x).toLowerCase().trim(); if (k && !seen[k]) { seen[k] = 1; out.push(String(x).trim()); } });
    return out;
  }

  // Tierische Zutaten, die im Wortschatz der Texterkennung fehlen („Ta1g“ → „Talg“ statt „Talc“)
  var OCR_WORDS = ('talg rindertalg rinderfett schmalz calamari calamares sepia zander hecht matjes sprotten bückling räucheraal wolfsbarsch dorade ' +
    'meeresfrüchte eiprotein trockenei trockeneiweiß trockeneigelb hühnereiweiß worcestersauce kollagen elastin pepsin leberpastete leberkäse entenkeule').split(' ');

  var api = { OCR_WORDS: OCR_WORDS, analyseText: analyseText, evaluate: evaluate, RULES: RULES, isAnimalWord: function (w) { return ruleHit(String(w).toLowerCase()); } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VCAnalyse = api;
})(typeof window !== 'undefined' ? window : globalThis);
