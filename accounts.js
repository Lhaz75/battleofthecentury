// Comptes joueurs, scores et Hall of Fame.
// Stockage : Postgres si DATABASE_URL est défini (Neon), sinon un fichier JSON local (dev / secours).
const crypto = require("crypto");
const T = o => Object.assign(Object.create(null), o);   // table sans prototype : une clé envoyée par le client ("constructor", "toString"…) n'y trouve jamais rien
// ordre des chapitres du mode histoire (king-9 = interlude Barcom, joué avant le combat contre Shin)
// succès des arcs 3 à 6 (12 nov.) : étoiles d'un arc, couronne sur tous ses chapitres
const STORY_NEED = T({ "king-9": "king-14" });   // chapitre déplacé (Joker avant Barcom, 12 nov.) : Barcom demande aussi Jennifer (à garder en phase avec ST_NEED dans index.html)
const stArc = (s, a, n) => !!s.story && Object.keys(s.story).filter(k => k.startsWith("arc" + a + "-")).reduce((x, k) => x + s.story[k], 0) >= n;
const stCrownAll = (s, a) => !!s.storyH && STORY_ORDER.filter(k => k.startsWith("arc" + a + "-")).every(k => s.storyH[k]);
const STORY_TEST = /^$/;
const EXTRA_AFTER = T({ "extra-4": "arc2-7", "extra-1": "arc2-15", "extra-5": "arc3-17", "extra-2": "arc3-8", "extra-3": "arc6-4" });   // souvenirs : débloqués par un chapitre de l'histoire   // arcs en test (lecture seule pour les joueurs) : vider la regex (/^$/) pour ouvrir
// magasin de persos : prix selon le coût (fighters.json) ; persos de départ et persos de l'histoire exclus (à garder en phase avec CHAR_START / STORY_CH dans index.html)
const RPG_BAG = 96;   // taille du sac des Terres désolées (à garder égale à RPG_BAG dans index.html) : les objets identiques s'empilent, une pile = une place
const rpgRoom = (bag, it) => bag.includes(it) || new Set(bag).size < RPG_BAG;
const SHOP_START = new Set(["maitre", "sage", "linh", "bat", "vieux", "dans", "huey", "shuren", "nuage", "shachi", "shoki", "general", "mamiya", "ein", "rima", "bella"]);
const SHOP_STORY = new Set(["zeed", "ventre", "spade", "sarge", "colonel", "rival", "madara", "kiba", "joker", "jackal", "devil", "fourbe", "diamond", "club", "fox", "barcom", "amiba", "demon", "hyo", "boltz", "taiga", "solia", "uighur"]);
const SHOP_LIST = new Set(["raohshura", "kenj", "tokij", "shuj", "ryukenj", "jukeij", "jagij", "kenshin", "ryu", "biao", "kasumi", "shuken", "tesshin", "ogai", "rofu", "wei", "feiyan", "jugai", "garuda", "asura", "mang", "charles", "liu", "yasaka", "taiyan", "dayan", "sanga", "seiji", "frieda", "asam", "kai", "bukoh", "satora"]);   // seuls persos en vente (liste de David) ; les autres s'obtiennent par l'histoire
let SHOP_COST = null;
function SHOP_PRICE(id) {
  if (!SHOP_COST) { SHOP_COST = {}; try { const f = JSON.parse(fs.readFileSync(path.join(__dirname, "public", "fighters.json"), "utf8")); for (const x of f.fighters || []) if (!x.npc) SHOP_COST[x.id] = x.cost; } catch (e) {} }
  if (!(id in SHOP_COST) || !SHOP_LIST.has(id)) return 0;
  return { 1: 100, 2: 150, 3: 250, 4: 400, 5: 600 }[SHOP_COST[id]] || 250;
}
// voyage (mode RPG) : à garder en phase avec RPG_ITEMS, RPG_ZONE, RPG_DROP, RPG_PTS et RPG_PRICE dans index.html
const RPG_IT = T({ "raryuban": [3, 0], "sept-etoiles": [3, 0], "bottes-desert": [0, 1], "veste-loques": [0, 1], "bandes-poing": [0, 1], "bandages": [0, 0], "gourde": [0, 0], "bandana": [0, 1], "gants-cloutes": [1, 1], "epaulettes": [1, 1], "casque-punk": [1, 1], "viande-sechee": [1, 0],
  "talisman-yuria": [2, 1], "carte-puits": [2, 0], "masque-fer": [2, 1], "ceinturon-clous": [2, 1], "ceinture-ermite": [3, 1], "brassard-nanto": [3, 1], "epaulette-shin": [4, 1], "casque-jagi": [5, 1], "ceinture-king": [5, 1],
  "bottes-cuir": [1, 1], "bottes-ferrees": [3, 1], "bottes-sang": [4, 1], "casque-pointes": [1, 1], "heaume-noir": [3, 1], "heaume-sang": [4, 1], "heaume-daioh": [5, 1], "collier-crocs": [5, 1],
  "bandes-cloutees": [1, 1], "bandes-rouges": [3, 1], "bandes-lion": [4, 1], "gantelets-pointes": [3, 1], "gantelets-sang": [4, 1],
  "plastron-rouille": [1, 1], "plastron-ferre": [3, 1], "plastron-sang": [4, 1],
  "epauliere-cloutee": [1, 1], "epauliere-ferree": [3, 1], "medaillon-ferre": [3, 1], "ceinture-ferree": [3, 1], "gantelets-ferres": [3, 1], "heaume-ferre": [3, 1], "armure-kenoh": [4, 1], "gantelets-kenoh": [4, 1], "ceinture-kenoh": [4, 1], "bottes-kenoh": [4, 1], "bride-kokuoh": [4, 1], "armure-souther": [4, 1], "veste-shu": [4, 1], "bottes-shu": [5, 1], "veste-ken": [5, 1], "fusil-jagi": [3, 1], "yoyo-mamiya": [2, 1], "dynamite-jackal": [3, 0], "cheche": [2, 1], "cache-poussiere": [2, 1], "ceinture-gourde": [2, 1], "mitaines-cuir": [2, 1], "lunettes-sable": [2, 1], "epauliere-sang": [4, 1], "ceinture-sang": [4, 1], "amulette-sang": [4, 1],
  "remede-medicine": [2, 0], "eau-pure": [3, 0], "grenade": [2, 0], "tsubo-toki": [4, 0], "essence": [1, 0],
  "ceinture-munitions": [0, 1], "ceinture-cuir": [1, 1], "ceinture-lion": [3, 1], "ceinture-crane": [4, 1],
  "jambieres-rouille": [1, 1], "jambieres-pointes": [3, 1], "jambieres-sang": [4, 1], "bandana-bat": [3, 1], "ruban-lin": [3, 1], "livre-amiba": [5, 1], "masque-souther": [5, 1], "fouet-cassandra": [5, 1], "epaulette-rei": [5, 1], "bandes-azur": [2, 1], "jambieres-soleil": [2, 1], "etoile-chariot": [4, 1], "veste-moto": [2, 1], "photo-jaunie": [0, 1], "croc-loup": [1, 1], "cuirasse-etoiles": [4, 1], "gantelets-successeur": [4, 1], "bottes-ourse": [4, 1], "robe-toki": [4, 1], "bandes-genie": [4, 1], "sandales-saint": [4, 1], "cuirasse-geolier": [4, 1], "chaines-cassandra": [4, 1], "bottes-pleurs": [4, 1] });   // id : [rareté, équipable]
// zones : étapes qui donnent du butin, étape à avoir battue pour ouvrir la zone, légendaire du boss (5 %)
const RPG_ZONES = T({ mamiya: { need: ["sc:sc_shin", "mamiya:jagi"], nodes: { zeed: "fight", old: "event", kiba: "elite", ruines: "fight", madara: "elite", daioh: "boss" }, leg: "collier-crocs" },   // Jagi aura sa zone (3), avec le Casque de Jagi
  sc: { nodes: { sc_zeed: "fight", sc_spade: "fight", sc_village: "event", sc_diamond: "elite", sc_club: "fight", sc_chateau: "fight", sc_heart: "elite", sc_shin: "boss" }, leg: "ceinture-king" },
  jg: { need: ["mamiya:daioh", "mamiya:jagi"], nodes: { jg_entree: "fight", jg_ville: "event", jg_jackal: "elite", jg_rues: "fight", jg_garde: "elite", jg_jagi: "boss" }, leg: "casque-jagi" },
  am: { need: ["jg:jg_jagi"], nodes: { am_route: "fight", am_village: "event", am_goum: "elite", am_pont: "fight", am_cave: "elite", am_amiba: "boss" }, leg: "livre-amiba" },
  cs: { need: ["am:am_amiba"], nodes: { cs_seeker: "fight", cs_village: "event", cs_targel: "elite", cs_ruines: "fight", cs_portes: "elite", cs_uighur: "boss" }, leg: "fouet-cassandra" },
  yd: { need: ["cs:cs_uighur"], nodes: { yd_route: "fight", yd_village: "event", yd_galf: "elite", yd_convoi: "fight", yd_dagar: "elite", yd_yuda: "boss" }, leg: "epaulette-rei" },
  so: { need: ["yd:yd_yuda", "yuda:yuda"], nodes: { so_galzus: "fight", so_village: "event", so_jumeaux: "elite", so_chantier: "fight", so_garde: "elite", so_souther: "boss" }, leg: "masque-souther" } });
for (const z of Object.values(RPG_ZONES)) z.nodes = T(z.nodes);
const RPG_PTS = T({ fight: 6, event: 8, elite: 10, boss: 25 }), RPG_PTS_AGAIN = T({ fight: 1, event: 1, elite: 2, boss: 5 });   // première fois / étape déjà faite
const RPG_PITY = 15;
const RPG_LEG2 = T({ so: ["so_garde", "bottes-shu"], jg: ["jg_jagi", "veste-ken"] });   // à garder en phase avec RPG_LEG2 dans index.html   // victoires max sans la légendaire d'une source (boss de zone, élite de la garde)
const RPG_DROP = { fight: [50, 35, 15], event: [0, 0, 100], elite: [0, 48, 35, 15, 2], boss: [0, 0, 0, 84, 16], again: [60, 30, 10], dmFight: [0, 30, 45, 20, 5], dmElite: [0, 0, 50, 35, 15] };   // dm* : Étoile de la mort (11 nov., idée de Jérôme)   // again : événement déjà fait (commun / peu commun)   // poids par rareté
const RPG_SHOP = T({ "bottes-desert": 20, "veste-loques": 20, "bandes-poing": 20, "ceinture-munitions": 20, "ceinture-cuir": 40, "bandages": 20, "gourde": 20, "bandana": 20, "gants-cloutes": 40, "epaulettes": 40, "casque-punk": 40, "bottes-cuir": 40, "casque-pointes": 40, "bandes-cloutees": 40, "plastron-rouille": 40, "essence": 40, "viande-sechee": 40, "talisman-yuria": 80, "carte-puits": 80, "remede-medicine": 80, "masque-fer": 80, "ceinturon-clous": 80, "bandes-azur": 80, "jambieres-soleil": 80, "veste-moto": 80, "photo-jaunie": 20, "croc-loup": 40, "cheche": 80, "cache-poussiere": 80, "ceinture-gourde": 80, "mitaines-cuir": 80, "lunettes-sable": 80, "jambieres-rouille": 40, "epauliere-cloutee": 40, "grenade": 80 });
const RPG_ID = /^[a-z][a-z-]{1,23}(~((hp[1235]|lg1h?|my1h?|ld1h?|rg1h?)(\+[hlmdr]{1,3})?|\+[hlmdr]{1,3}))?$/;   // objet, avec ou sans bonus de qualité (butin) et bonus de forge (+lettres)
// forge : 2 objets identiques -> le même avec une étoile de plus, bonus choisi par le joueur. À garder en phase avec index.html (FORGE_*)
const FORGE_FEE = [10, 20, 40, 70, 120, 200], FORGE_CAP = [1, 2, 3, 3, 3, 3], FORGE_RAGE = 2;
const RPG_RAGE = {"talisman-yuria": 2, "jambieres-soleil": 1, "etoile-chariot": 2, "veste-moto": 1, "croc-loup": 1, "sandales-saint": 1, "casque-pointes": 1, "heaume-sang": 1, "ceinture-kenoh": 1, "bride-kokuoh": 1, "cheche": 1, "lunettes-sable": 1, "bandes-rouges": 1, "ceinture-crane": 1, "epauliere-cloutee": 1, "epauliere-sang": 1, "ceinture-sang": 1, "bandana": 1};   // rage de base des objets (plafond de rage à la forge)
const rpgStars = a => { if (!a) return 0; const [lp, fp = ""] = a.split("+"); return (lp ? ((lp === "hp1" || lp === "hp2") ? 1 : (lp === "hp5" || /h$/.test(lp)) ? 3 : 2) : 0) + fp.length; };
const rpgRageOf = id => { const [b, a = ""] = id.split("~"), [lp, fp = ""] = a.split("+"); return (RPG_RAGE[b] || 0) + (/^rg1/.test(lp) ? 1 : 0) + fp.split("").filter(c => c === "r").length; };
// forme unique : un bonus de forge "+h" sans bonus de butin = le même objet que "~hp2" (Jérôme, 3 nov.) -> on range le "h" en hp2 pour que les deux s'empilent et se forgent ensemble
const rpgCanon = id => { if (typeof id !== "string") return id; const [b, a] = id.split("~"); if (a == null) return id; let [lp, fp = ""] = a.split("+"); if (!lp && fp.includes("h")) { lp = "hp2"; fp = fp.replace("h", ""); } return b + "~" + lp + (fp ? "+" + fp : ""); };
const rpgForgeOut = (id, c) => { const [b, a = ""] = id.split("~"), [lp, fp = ""] = a.split("+"); return rpgCanon(b + "~" + lp + "+" + (fp + c).split("").sort().join("")); };
const rpgOk = x => typeof x === "string" && RPG_ID.test(x) && !!RPG_IT[x.split("~")[0]];
const RPG_ZONEONLY = { "cuirasse-etoiles": "jg", "gantelets-successeur": "jg", "bottes-ourse": "jg", "robe-toki": "am", "bandes-genie": "am", "sandales-saint": "am", "cuirasse-geolier": "cs", "chaines-cassandra": "cs", "bottes-pleurs": "cs", "ceinture-ferree": "sc", "gantelets-ferres": "mamiya", "bottes-ferrees": "jg", "medaillon-ferre": "am", "heaume-ferre": "cs", "plastron-ferre": "yd", "armure-kenoh": "kenoh", "gantelets-kenoh": "kenoh", "ceinture-kenoh": "kenoh", "bottes-kenoh": "kenoh", "bride-kokuoh": "kenoh", "armure-souther": "so", "veste-shu": "so", "bottes-shu": "so", "veste-ken": "jg", "heaume-sang": "sc", "gantelets-sang": "sc", "ceinture-sang": "sc", "epauliere-sang": "old", "plastron-sang": "mamiya", "bottes-sang": "mamiya", "amulette-sang": "mamiya", "jambieres-sang": "old" };   // set de sang : chaque pièce ne tombe que dans sa zone
// réglages des terres désolées modifiables depuis l'admin (stockés en base, "rpgcfg") : rareté, prix, zone, retrait du butin, poids de butin, légendaire et taux du boss
let RPG_CFG = {};
const cfgIt = id => (RPG_CFG.items && Object.prototype.hasOwnProperty.call(RPG_CFG.items, id) && RPG_CFG.items[id]) || {};
const rpgRar = id => cfgIt(id).r != null ? cfgIt(id).r : RPG_IT[id][0];
const PUNK_CRIES = ["abeshi", "hidebu", "tawaba", "uwaraba", "pappippu", "chinya", "awabyu"];   // à garder en phase avec PUNK_CRIES dans index.html
const SANG_Z = ["jg", "am", "cs", "yd"], SANG_SET = new Set(["heaume-sang", "gantelets-sang", "ceinture-sang", "plastron-sang", "bottes-sang", "amulette-sang"]);   // le set de sang tombe aussi dans les zones 3 à 6 (demande de Jérôme)
const rpgZoneOf = id => cfgIt(id).zone !== undefined ? (cfgIt(id).zone || null) : (RPG_ZONEONLY[id] || null);
const rpgDropW = kind => (RPG_CFG.drop && RPG_CFG.drop[kind]) || RPG_DROP[kind];
const rpgPrice = id => cfgIt(id).price != null ? cfgIt(id).price : RPG_SHOP[id];
const rpgLeg = zone => { const c = RPG_CFG.zones && RPG_CFG.zones[zone] || {}, Z = RPG_ZONES[zone] || {}; return { leg: c.leg !== undefined ? (c.leg || null) : Z.leg, rate: c.legRate != null ? c.legRate : 0.05 }; };
function rpgCfgClean(c) {   // ne garde que des valeurs sûres
  const o = {}, num = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, Math.round(v * 100) / 100)) : undefined; }, idOk = s => typeof s === "string" && /^[a-z0-9][a-z0-9_-]{0,23}$/.test(s);
  if (c && c.items && typeof c.items === "object") { o.items = {}; for (const [id, v] of Object.entries(c.items).slice(0, 300)) { if (!RPG_IT[id] || !v || typeof v !== "object") continue; const x = {};
    if (v.r != null) x.r = num(v.r, 0, 5); if (v.price != null) x.price = num(v.price, 0, 9999); if (v.zone !== undefined) x.zone = RPG_ZONES[v.zone] ? v.zone : ""; if (v.off) x.off = true;
    for (const k of ["hp", "rage", "end", "heal", "healAll", "bomb", "steal", "mend", "backlash", "steel", "blood", "fuel"]) if (v[k] != null && num(v[k], -50, 100) !== undefined) x[k] = num(v[k], -50, 100);
    for (const k of ["well", "revive", "tsubo"]) if (v[k] != null && num(v[k], 0, 1) !== undefined) x[k] = num(v[k], 0, 1);
    if (Array.isArray(v.dmg)) x.dmg = [0, 1, 2].map(i => num(v.dmg[i] || 0, -20, 40) || 0);
    for (const k of Object.keys(x)) if (x[k] === undefined) delete x[k]; if (Object.keys(x).length) o.items[id] = x; } }
  if (c && c.drop && typeof c.drop === "object") { o.drop = {}; for (const k of Object.keys(RPG_DROP)) if (Array.isArray(c.drop[k])) { const w = c.drop[k].slice(0, 6).map(v => num(v, 0, 10000) || 0); if (w.some(v => v > 0)) o.drop[k] = w; } }
  if (c && c.zones && typeof c.zones === "object") { o.zones = {}; for (const [z, v] of Object.entries(c.zones)) { if (!RPG_ZONES[z] || !v || typeof v !== "object") continue; const x = {};
    if (v.leg !== undefined) x.leg = RPG_IT[v.leg] ? v.leg : ""; if (v.legRate != null) x.legRate = num(v.legRate, 0, 1);
    if (v.nodes && typeof v.nodes === "object") { x.nodes = {}; for (const [n, p] of Object.entries(v.nodes).slice(0, 30)) { if (!/^[a-z_]{1,20}$/.test(n) || !p || typeof p !== "object") continue; const y = {};
      if (p.ai != null) y.ai = num(p.ai, 0, 1); if (p.hp != null) y.hp = num(p.hp, 0.2, 8); if (p.boss != null) y.boss = num(p.boss, 0.2, 10); if (Array.isArray(p.foe)) { const f = p.foe.filter(idOk).slice(0, 6); if (f.length) y.foe = f; }
      for (const k of Object.keys(y)) if (y[k] === undefined) delete y[k]; if (Object.keys(y).length) x.nodes[n] = y; } }
    if (Object.keys(x).length) o.zones[z] = x; } }
  if (c && c.fighters && typeof c.fighters === "object") { o.fighters = {}; for (const [id, v] of Object.entries(c.fighters).slice(0, 400)) { if (!idOk(id) || !v || typeof v !== "object") continue; const x = {};
    if (v.hp != null) x.hp = num(v.hp, 1, 300); if (v.ult != null) x.ult = num(v.ult, 0, 99); if (Array.isArray(v.t)) x.t = v.t.slice(0, 8).map(d => d == null || d === "" ? null : num(d, 0, 60));
    for (const k of Object.keys(x)) if (x[k] === undefined) delete x[k]; if (Object.keys(x).length) o.fighters[id] = x; } }
  return o;
}
const WHEEL_ONLY = new Set(["raryuban", "sept-etoiles"]);   // objets de la roue du destin : jamais en butin ni au bazar
function rpgRoll(kind, leg, zone, legRate) {
  const w = rpgDropW(kind), rnd = n => Math.floor(Math.random() * n);
  let x = Math.random() * w.reduce((s, v) => s + v, 0), r = 0; while (r < w.length - 1 && x >= w[r]) { x -= w[r]; r++; }
  const ids = Object.keys(RPG_IT).filter(id => rpgRar(id) === r && !WHEEL_ONLY.has(id) && !cfgIt(id).off && (!rpgZoneOf(id) || rpgZoneOf(id) === zone || (SANG_SET.has(id) && SANG_Z.includes(zone)))); if (!ids.length) return []; let it = ids[rnd(ids.length)];
  // qualité (objets équipables) : 6 % parfait, 24 % renforcé
  if (RPG_IT[it][1]) { const q = Math.random(), cap = FORGE_CAP[rpgRar(it)] ?? 3; if (q < 0.06 && cap >= 2) it += "~" + ["hp3", "lg1", "my1", "ld1", "rg1"][rnd(5)]; else if (q < 0.30) it += "~" + ["hp1", "hp2"][rnd(2)]; }   // étoiles max selon la rareté (communs : ★ au plus)
  const out = [it];
  if (kind === "boss") { out.push(...rpgRoll("fight", null, zone)); if (leg && Math.random() < (legRate == null ? 0.05 : legRate)) out.unshift(leg); }
  return out;
}
function rpgClean(inv) {
  const bag = []; for (const x0 of (Array.isArray(inv && inv.bag) ? inv.bag : []).slice(0, 2000)) { const x = rpgCanon(x0); if (rpgOk(x) && rpgRoom(bag, x)) bag.push(x); }
  const cleanEq = src => { const eq = {};
    for (const [f, o] of Object.entries(src && typeof src === "object" && src || {}).slice(0, 150)) {
      if (!/^[a-z0-9]{1,16}$/.test(f) || !o || typeof o !== "object") continue;
      const e = {}; for (const k of ["head", "body", "waist", "hands", "feet", "relic"]) { const v = rpgCanon(o[k]); if (rpgOk(v)) e[k] = v; }
      if (Object.keys(e).length) eq[f] = e;
    } return eq; };
  const eq = cleanEq(inv && inv.eq), eq2 = cleanEq(inv && inv.eq2), on = {};   // deux tenues par perso : eq = la tenue portée, eq2 = l'autre ; on[f] = 2 si la tenue portée est la tenue 2
  for (const [f, v] of Object.entries(inv && typeof inv.on === "object" && inv.on || {}).slice(0, 150)) if (/^[a-z0-9]{1,16}$/.test(f) && v === 2) on[f] = 2;
  const lock = [...new Set((Array.isArray(inv && inv.lock) ? inv.lock : []).slice(0, 200).map(rpgCanon).filter(rpgOk))];   // objets verrouillés (favoris) : ne se vendent pas (Jérôme, 8 nov.)
  return { bag, eq, eq2, on, lock };
}
// le nouvel inventaire ne contient que des objets déjà possédés (on peut déplacer, utiliser, jeter ; jamais ajouter)
function rpgWithin(n, cur) {
  const all = v => [...v.bag, ...[v.eq, v.eq2 || {}].flatMap(q => Object.values(q).flatMap(e => Object.values(e)))], have = new Map();
  for (const x of all(cur)) have.set(x, (have.get(x) || 0) + 1);
  for (const x of all(n)) { const c = have.get(x) || 0; if (!c) return false; have.set(x, c - 1); }
  return true;
}
const STORY_ORDER = ["king-0", "king-2", "king-3", "king-4", "king-5", "king-6", "arc2-1", "king-10", "arc2-2", "king-11", "king-12", "king-13", "king-14", "king-7", "king-9", "king-8", "arc2-3", "arc2-4", "arc2-19", "arc2-5", "arc2-17", "arc2-6", "arc2-26", "arc2-7", "arc2-18", "arc2-8", "arc2-9", "arc2-10", "arc2-11", "arc2-12", "arc2-13", "arc2-14", "arc2-25", "arc2-15", "arc2-16", "arc2-20", "arc2-21", "arc2-22", "arc2-24", "arc3-1", "arc3-2", "arc3-17", "arc3-3", "arc3-4", "arc3-5", "arc3-6", "arc3-7", "arc3-8", "arc3-9", "arc3-10", "arc3-11", "arc3-12", "arc3-15", "arc3-13", "arc3-16", "arc3-14", "arc4-1", "arc4-2", "arc4-3", "arc4-4", "arc4-5", "arc4-6", "arc4-7", "arc4-8", "arc4-9", "arc4-10", "arc4-11", "arc4-12", "arc4-13", "arc4-14", "arc4-15", "arc4-16", "arc4-17", "arc4-18", "arc4-19", "arc4-20", "arc5-1", "arc5-2", "arc5-3", "arc5-4", "arc5-5", "arc5-6", "arc5-7", "arc5-8", "arc5-9", "arc5-10", "arc5-11", "arc5-12", "arc5-13", "arc5-14", "arc6-1", "arc6-2", "arc6-3", "arc6-4", "arc6-5", "arc6-6", "arc6-7", "arc6-8", "arc6-9", "arc6-10", "arc6-11", "arc6-12", "arc6-13", "arc6-14", "arc6-15", "arc6-16", "arc6-17", "arc6-18", "arc6-19", "arc6-20", "arc6-21", "extra-4", "extra-1", "extra-5", "extra-2", "extra-3"];
const fs = require("fs");
const path = require("path");

const NAME_RE = /^[\p{L}\p{N}_\- .]{3,16}$/u;
const AVATAR_MAX = 80 * 1024;
const AVATAR_TYPES = { "image/webp": 1, "image/jpeg": 1, "image/png": 1 };
const SESSION_DAYS = 90;
const DEFAULT_STATS = () => ({ elo: 1000, pts: 0, aiW: 0, aiL: 0, vsW: 0, vsL: 0, streak: 0, best: 0, tW: 0, fav: {} });

const sha = s => crypto.createHash("sha256").update(s).digest("hex");
const scrypt = (pw, salt) => new Promise((ok, ko) => crypto.scrypt(pw, salt, 64, (e, k) => e ? ko(e) : ok(k.toString("hex"))));

// ---------------- stockage ----------------
function jsonStore(file) {
  let db = { users: [], sessions: {}, next: 1, tourneys: {} };
  try { db = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) {}
  db.tourneys = db.tourneys || {};
  let t = null;
  const save = () => { clearTimeout(t); t = setTimeout(() => fs.mkdir(path.dirname(file), { recursive: true }, () =>
    fs.writeFile(file, JSON.stringify(db), () => {})), 300); };
  const pub = u => u && ({ ...u, avatar: undefined });
  return {
    kind: "json",
    async init() {},
    async createUser(name, pass, salt) {
      const lc = name.toLowerCase();
      if (db.users.some(u => u.name_lc === lc)) return null;
      const u = { id: db.next++, name, name_lc: lc, pass, salt, created: Date.now(), avatar: null, avatar_type: null, avatar_v: 0, stats: DEFAULT_STATS() };
      db.users.push(u); save(); return pub(u);
    },
    async byName(name) { const u = db.users.find(u => u.name_lc === name.toLowerCase()); return u ? { ...u, banned: !!u.banned } : null; },
    async byId(id) { const u = pub(db.users.find(u => u.id === id)); if (u) u.banned = !!u.banned; return u; },
    async addSession(hash, uid) { db.sessions[hash] = { uid, t: Date.now() }; save(); },
    async session(hash) { const s = db.sessions[hash]; if (!s || Date.now() - s.t > SESSION_DAYS * 864e5) return null; return this.byId(s.uid); },
    async dropSession(hash) { delete db.sessions[hash]; save(); },
    async setAvatar(uid, b64, type) { const u = db.users.find(u => u.id === uid); if (!u) return; u.avatar = b64; u.avatar_type = type; u.avatar_v = (u.avatar_v || 0) + 1; save(); return u.avatar_v; },
    async avatar(uid) { const u = db.users.find(u => u.id === uid); return u && u.avatar ? { buf: Buffer.from(u.avatar, "base64"), type: u.avatar_type, v: u.avatar_v } : null; },
    async saveStats(uid, stats) { const u = db.users.find(u => u.id === uid); if (u) { u.stats = stats; save(); } },
    async top(kind, n) {
      const list = db.users.filter(u => !u.banned).filter(u => kind === "elo" ? u.stats.vsW + u.stats.vsL > 0 : kind === "surv" ? (u.stats.surv || 0) > 0 : kind === "dojo" ? (u.stats.dojo || 0) > 0 : u.stats.pts > 0)
        .sort((a, b) => kind === "elo" ? b.stats.elo - a.stats.elo : kind === "surv" ? (b.stats.surv || 0) - (a.stats.surv || 0) : kind === "dojo" ? (b.stats.dojo || 0) - (a.stats.dojo || 0) : b.stats.pts - a.stats.pts).slice(0, n);
      return list.map(pub);
    },
    async getSetting(k) { return (db.settings || {})[k] ?? null; },
    async touch(uid, ip) { const u = db.users.find(u => u.id === uid); if (u) { u.last_ip = ip; u.last_seen = Date.now(); if (!u.first_ip) u.first_ip = ip; save(); } },
    async listUsers() { return db.users.map(u => ({ id: u.id, name: u.name, created: u.created, last_seen: u.last_seen || null, last_ip: u.last_ip || null, first_ip: u.first_ip || null, banned: !!u.banned, avatar_v: u.avatar_v || 0, stats: u.stats })); },
    async setPassword(uid, pass, salt) { const u = db.users.find(u => u.id === uid); if (!u) return; u.pass = pass; u.salt = salt; for (const k of Object.keys(db.sessions)) if (db.sessions[k].uid === uid) delete db.sessions[k]; save(); },
    async setBanned(uid, b) { const u = db.users.find(u => u.id === uid); if (!u) return; u.banned = !!b; if (b) for (const k of Object.keys(db.sessions)) if (db.sessions[k].uid === uid) delete db.sessions[k]; save(); },
    async deleteUser(uid) { db.users = db.users.filter(u => u.id !== uid); for (const k of Object.keys(db.sessions)) if (db.sessions[k].uid === uid) delete db.sessions[k]; save(); },
    async setSetting(k, v) { db.settings = db.settings || {}; db.settings[k] = v; save(); },
    async getTourney(code) { const t = db.tourneys[code]; return t ? JSON.parse(JSON.stringify(t)) : null; },
    async saveTourney(t) { db.tourneys[t.code] = JSON.parse(JSON.stringify({ ...t, updated: Date.now() })); save(); },
    async openTourneys() { const now = Date.now(); return Object.values(db.tourneys).filter(t => t.status !== "done" && now - (t.updated || 0) < 6 * 3600e3).sort((a, b) => b.created - a.created).slice(0, 30); },
    async rank(uid, kind) {
      const me = db.users.find(u => u.id === uid); if (!me) return null;
      const k = kind === "elo" ? "elo" : "pts";
      if (kind === "elo" && me.stats.vsW + me.stats.vsL === 0) return null;
      if (kind !== "elo" && me.stats.pts === 0) return null;
      return 1 + db.users.filter(u => (kind === "elo" ? u.stats.vsW + u.stats.vsL > 0 : true) && u.stats[k] > me.stats[k]).length;
    }
  };
}

function pgStore(url, PgPool) {
  const { Pool } = PgPool || require("pg");
  const pool = new Pool({ connectionString: url, ssl: /sslmode=disable|localhost/.test(url) ? false : { rejectUnauthorized: false }, max: 4 });
  pool.on("error", e => console.error("pg (connexion inactive coupée)", e.message));   // sans ça, une coupure de la base fait planter tout le serveur
  const q = (sql, args) => pool.query(sql, args);
  const row = r => r && ({ id: r.id, name: r.name, name_lc: r.name_lc, pass: r.pass, salt: r.salt, created: +r.created, avatar_v: r.avatar_v, banned: !!r.banned, stats: { ...DEFAULT_STATS(), ...(r.stats || {}) } });
  const COLS = "id,name,name_lc,pass,salt,created,avatar_v,banned,stats";
  return {
    kind: "postgres",
    async init() {
      await q(`CREATE TABLE IF NOT EXISTS boc_users (id SERIAL PRIMARY KEY, name TEXT NOT NULL, name_lc TEXT NOT NULL UNIQUE, pass TEXT NOT NULL, salt TEXT NOT NULL,
        created BIGINT NOT NULL, avatar TEXT, avatar_type TEXT, avatar_v INT NOT NULL DEFAULT 0, stats JSONB NOT NULL)`);
      await q(`CREATE TABLE IF NOT EXISTS boc_sessions (hash TEXT PRIMARY KEY, uid INT NOT NULL, t BIGINT NOT NULL)`);
      for (const c of ["banned BOOLEAN NOT NULL DEFAULT false", "last_ip TEXT", "first_ip TEXT", "last_seen BIGINT"]) await q(`ALTER TABLE boc_users ADD COLUMN IF NOT EXISTS ${c}`);
      await q(`CREATE TABLE IF NOT EXISTS boc_settings (k TEXT PRIMARY KEY, v JSONB NOT NULL)`);
      await q(`CREATE TABLE IF NOT EXISTS boc_tourneys (code TEXT PRIMARY KEY, status TEXT NOT NULL, created BIGINT NOT NULL, updated BIGINT NOT NULL, data JSONB NOT NULL)`);
    },
    async createUser(name, pass, salt) {
      try {
        const r = await q(`INSERT INTO boc_users (name,name_lc,pass,salt,created,stats) VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${COLS}`,
          [name, name.toLowerCase(), pass, salt, Date.now(), JSON.stringify(DEFAULT_STATS())]);
        return row(r.rows[0]);
      } catch (e) { if (e.code === "23505") return null; throw e; }
    },
    async byName(name) { const r = await q(`SELECT ${COLS} FROM boc_users WHERE name_lc=$1`, [name.toLowerCase()]); return row(r.rows[0]); },
    async byId(id) { const r = await q(`SELECT ${COLS} FROM boc_users WHERE id=$1`, [id]); return row(r.rows[0]); },
    async addSession(hash, uid) { await q(`INSERT INTO boc_sessions (hash,uid,t) VALUES ($1,$2,$3)`, [hash, uid, Date.now()]); },
    async session(hash) {
      const r = await q(`SELECT uid,t FROM boc_sessions WHERE hash=$1`, [hash]); const s = r.rows[0];
      if (!s || Date.now() - +s.t > SESSION_DAYS * 864e5) return null; return this.byId(s.uid);
    },
    async dropSession(hash) { await q(`DELETE FROM boc_sessions WHERE hash=$1`, [hash]); },
    async setAvatar(uid, b64, type) { const r = await q(`UPDATE boc_users SET avatar=$2, avatar_type=$3, avatar_v=avatar_v+1 WHERE id=$1 RETURNING avatar_v`, [uid, b64, type]); return r.rows[0] && r.rows[0].avatar_v; },
    async avatar(uid) { const r = await q(`SELECT avatar,avatar_type,avatar_v FROM boc_users WHERE id=$1`, [uid]); const a = r.rows[0]; return a && a.avatar ? { buf: Buffer.from(a.avatar, "base64"), type: a.avatar_type, v: a.avatar_v } : null; },
    async saveStats(uid, stats) { await q(`UPDATE boc_users SET stats=$2 WHERE id=$1`, [uid, JSON.stringify(stats)]); },
    async top(kind, n) {
      const where = kind === "elo" ? `((stats->>'vsW')::int + (stats->>'vsL')::int) > 0` : kind === "surv" ? `COALESCE((stats->>'surv')::int,0) > 0` : kind === "dojo" ? `COALESCE((stats->>'dojo')::int,0) > 0` : `(stats->>'pts')::int > 0`;
      const ord = kind === "elo" ? `(stats->>'elo')::int` : kind === "surv" ? `COALESCE((stats->>'surv')::int,0)` : kind === "dojo" ? `COALESCE((stats->>'dojo')::int,0)` : `(stats->>'pts')::int`;
      const r = await q(`SELECT ${COLS} FROM boc_users WHERE NOT banned AND ${where} ORDER BY ${ord} DESC, id ASC LIMIT $1`, [n]); return r.rows.map(row);
    },
    async getSetting(k) { const r = await q(`SELECT v FROM boc_settings WHERE k=$1`, [k]); return r.rows[0] ? r.rows[0].v : null; },
    async touch(uid, ip) { await q(`UPDATE boc_users SET last_ip=$2, last_seen=$3, first_ip=COALESCE(first_ip,$2) WHERE id=$1`, [uid, ip, Date.now()]); },
    async listUsers() { const r = await q(`SELECT id,name,created,last_seen,last_ip,first_ip,banned,avatar_v,stats FROM boc_users ORDER BY id DESC`); return r.rows.map(x => ({ id: x.id, name: x.name, created: +x.created, last_seen: x.last_seen ? +x.last_seen : null, last_ip: x.last_ip, first_ip: x.first_ip, banned: !!x.banned, avatar_v: x.avatar_v, stats: { ...DEFAULT_STATS(), ...(x.stats || {}) } })); },
    async setPassword(uid, pass, salt) { await q(`UPDATE boc_users SET pass=$2, salt=$3 WHERE id=$1`, [uid, pass, salt]); await q(`DELETE FROM boc_sessions WHERE uid=$1`, [uid]); },
    async setBanned(uid, b) { await q(`UPDATE boc_users SET banned=$2 WHERE id=$1`, [uid, !!b]); if (b) await q(`DELETE FROM boc_sessions WHERE uid=$1`, [uid]); },
    async deleteUser(uid) { await q(`DELETE FROM boc_sessions WHERE uid=$1`, [uid]); await q(`DELETE FROM boc_users WHERE id=$1`, [uid]); },
    async setSetting(k, v) { await q(`INSERT INTO boc_settings (k,v) VALUES ($1,$2) ON CONFLICT (k) DO UPDATE SET v=$2`, [k, JSON.stringify(v)]); },
    async getTourney(code) { const r = await q(`SELECT data FROM boc_tourneys WHERE code=$1`, [code]); return r.rows[0] ? r.rows[0].data : null; },
    async saveTourney(t) { await q(`INSERT INTO boc_tourneys (code,status,created,updated,data) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (code) DO UPDATE SET status=$2, updated=$4, data=$5`, [t.code, t.status, t.created, Date.now(), JSON.stringify(t)]); },
    async openTourneys() { const r = await q(`SELECT data FROM boc_tourneys WHERE status<>'done' AND updated>$1 ORDER BY created DESC LIMIT 30`, [Date.now() - 6 * 3600e3]); return r.rows.map(x => x.data); },
    async rank(uid, kind) {
      const me = await this.byId(uid); if (!me) return null;
      if (kind === "elo") {
        if (me.stats.vsW + me.stats.vsL === 0) return null;
        const r = await q(`SELECT COUNT(*)::int AS n FROM boc_users WHERE ((stats->>'vsW')::int + (stats->>'vsL')::int) > 0 AND (stats->>'elo')::int > $1`, [me.stats.elo]); return r.rows[0].n + 1;
      }
      if (me.stats.pts === 0) return null;
      const r = await q(`SELECT COUNT(*)::int AS n FROM boc_users WHERE (stats->>'pts')::int > $1`, [me.stats.pts]); return r.rows[0].n + 1;
    }
  };
}

// ---------------- logique ----------------
function makeAccounts({ store, getDuel, hasDuel, version, build, ready, hooks = {} }) {
  const sys = (k, a) => { try { hooks.sys && hooks.sys(k, a); } catch (e) {} };   // messages système du chat
  // administrateurs : pseudos listés dans la variable ADMINS (séparés par des virgules)
  const ADMINS = new Set(String(process.env.ADMINS || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean));
  const isAdmin = u => !!u && ADMINS.has(String(u.name).toLowerCase());
  // mot de passe perdu (admin) : variable RESET_PW="Pseudo:nouveaumotdepasse" sur Render, puis la retirer une fois connecté
  if (process.env.RESET_PW) Promise.resolve(ready).then(async () => {
    const raw = String(process.env.RESET_PW), i = raw.indexOf(":"), name = raw.slice(0, i).trim(), pw = raw.slice(i + 1);
    if (i < 1 || pw.length < 6) return console.log("RESET_PW ignoré : format Pseudo:motdepasse (6 caractères minimum)");
    const t = await store.byName(name); if (!t) return console.log("RESET_PW : pseudo introuvable", name);
    const salt = crypto.randomBytes(16).toString("hex"); await store.setPassword(t.id, await scrypt(pw, salt), salt);
    console.log(`RESET_PW : mot de passe de ${t.name} remplacé. Retire la variable RESET_PW sur Render.`);
  }).catch(e => console.error("RESET_PW", e.message));
  // testeurs : voient les arcs en test comme les admins (liste d'ids gérée depuis l'admin, stockée en base)
  let testers = new Set();
  Promise.resolve(ready).then(() => store.getSetting("testers")).then(v => { if (Array.isArray(v)) testers = new Set(v); }).catch(() => {});
  Promise.resolve(ready).then(() => store.getSetting("rpgcfg")).then(v => { if (v && typeof v === "object") RPG_CFG = rpgCfgClean(v); }).catch(() => {});
  const TESTER_NAMES = new Set(["mordikar"]);   // testeurs ajoutés par pseudo (en plus de ceux nommés depuis l'admin)
  const isTesterOnly = u => !!u && (testers.has(u.id) || TESTER_NAMES.has(String(u.name).toLowerCase()));
  const isTester = u => !!u && (isAdmin(u) || isTesterOnly(u));
  // maintenance : MAINTENANCE=1 la force, sinon réglage stocké en base (modifiable par un admin depuis le jeu)
  let maint = { on: false, msg: "" };
  const maintOn = () => process.env.MAINTENANCE === "1" || maint.on;
  // IP bannies : réglage stocké en base, gardé en mémoire
  let ipBans = [];
  Promise.resolve(ready).then(() => store.getSetting("ipbans")).then(v => { if (Array.isArray(v)) ipBans = v; }).catch(() => {});
  const ipBanned = ip => !!ip && ipBans.some(b => b.ip === ip);
  Promise.resolve(ready).then(() => store.getSetting("maintenance")).then(v => { if (v) maint = { on: !!v.on, msg: String(v.msg || "") }; }).catch(() => {});
  const settleHooks = [];
  const matches = new Map();      // code -> { host: uid, guest: uid, done }
  const lastSolo = new Map();     // uid -> timestamp
  const presence = new Map();     // uid -> {user public, where, t}
  const ONLINE_MS = 75e3;
  function onlineList() { const now = Date.now(), out = [];
    for (const [id, p] of presence) { if (now - p.t > ONLINE_MS) presence.delete(id); else out.push(p); }
    return out.sort((x, y) => (y.stats && y.stats.pts || 0) - (x.stats && x.stats.pts || 0)); }
  const lastSurv = new Map();     // uid -> timestamp (survie)
  const lastArc = new Map();
  const lastDojo = new Map();     // uid -> timestamp (dojo)
  const lastRpg = new Map();      // uid -> timestamp (voyage)
  const lastKo = new Map();       // uid -> timestamp (compteur de KO)
  const lastStory = new Map();      // uid -> timestamp (arcade)
  const tries = new Map();        // ip -> { n, t }

  const limited = ip => { const now = Date.now(); const e = tries.get(ip) || { n: 0, t: now }; if (now - e.t > 60000) { e.n = 0; e.t = now; } e.n++; tries.set(ip, e); return e.n > 12; };
  const pubUser = u => ({ id: u.id, name: u.name, avatar: u.avatar_v ? `/api/avatar/${u.id}?v=${u.avatar_v}` : null, stats: (({ decks, survRun, arcRun, arcBonusRun, ...r }) => r)(u.stats || {}), created: u.created, ...(isAdmin(u) ? { admin: true } : {}), ...(isTesterOnly(u) ? { tester: true } : {}) });
  // version allégée pour les listes (joueurs en ligne, Hall of Fame) : sans sac, histoire ni succès, sinon chaque ping renvoie des dizaines de Ko
  const SLIM = ["pts", "elo", "look", "vsW", "vsL", "aiW", "aiL", "tW", "dojo", "surv", "best"];
  const slimUser = u => { const p = pubUser(u), s = p.stats || {}, st = {}; for (const k of SLIM) if (s[k] != null) st[k] = s[k];
    const fav = Object.entries(s.fav || {}).sort((a, b) => b[1] - a[1])[0]; if (fav) st.fav = { [fav[0]]: fav[1] }; return { ...p, stats: st }; };
  async function newSession(u) { const tok = crypto.randomBytes(32).toString("hex"); await store.addSession(sha(tok), u.id); return tok; }
  const seen = new Map();
  async function auth(req) { const h = req.headers.authorization || ""; const tok = h.startsWith("Bearer ") ? h.slice(7) : ""; if (!/^[0-9a-f]{64}$/.test(tok)) return null;
    const u = await store.session(sha(tok)); if (!u || u.banned) return null;
    const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
    if (Date.now() - (seen.get(u.id) || 0) > 10 * 60e3) { seen.set(u.id, Date.now()); store.touch(u.id, ip).catch(() => {}); }
    return u; }
  // statistiques d'équilibrage par combattant (vraies parties) : vg/vw = versus, ag/aw = contre l'IA
  let faces = {};
  Promise.resolve(ready).then(() => store.getSetting("faces")).then(v => { if (v && typeof v === "object") faces = v; }).catch(() => {});
  // cadrages des illustrations (combat) et vignettes refaites par l'admin
  let frames = { p: {}, b: {} }; let framesAt = 0;
  Promise.resolve(ready).then(() => store.getSetting("frames")).then(v => { if (v && v.p && v.b) frames = v; }).catch(() => {});
  let fstats = { since: Date.now(), f: {}, n: { v: 0, a: 0 } }, fDirty = false;
  Promise.resolve(ready).then(() => store.getSetting("fstats")).then(v => { if (v && v.f) fstats = v; }).catch(() => {});
  setInterval(() => { if (fDirty) { fDirty = false; store.setSetting("fstats", fstats).catch(() => { fDirty = true; }); } }, 30000);
  function fRecord(team, won, kind) {
    const ids = Array.isArray(team) ? [...new Set(team.filter(id => typeof id === "string" && /^[a-z0-9]{2,12}$/.test(id)))].slice(0, 5) : [];
    ids.forEach((id, i) => { const f = fstats.f[id] = fstats.f[id] || { vg: 0, vw: 0, ag: 0, aw: 0, lg: 0, lw: 0 };
      f[kind + "g"]++; if (won) f[kind + "w"]++;
      if (i === 0 && kind === "v") { f.lg++; if (won) f.lw++; } });
    if (ids.length) fDirty = true;
  }
  // succès : t = palier (1 bronze, 2 argent, 3 or), c = condition sur les stats, f = exploit signalé en fin de partie
  const ACH_PTS = { 1: 10, 2: 25, 3: 50 };
  const DAILY_PTS = 40;
  const dayKey = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Brussels" });
  // roue du destin (le Dōshi) : un tour par jour ; le serveur tire le résultat
  const WHEEL_SEG = ["fav", "bless", "jackpot", "treasure", "ryo100", "doom", "ryo", "trial"];   // ordre des cases sur la roue illustrée (bleu, vert, or, violet, argent, noir, brun, rouge)   // ordre des cases sur la roue
  const WHEEL_W = { ryo: 26, fav: 12, bless: 12, ryo100: 12, trial: 10, treasure: 12, jackpot: 4, doom: 12 };
  const WHEEL_FRAMES = ["or", "sang", "etoiles", "raryu", "nuit"];
  const dayBefore = d => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() - 1); return x.toISOString().slice(0, 10); };
  const ryoGive = (st, n) => { st.ryoSpent = (st.ryoSpent || 0) - n; };   // les ryō offerts ne touchent pas aux points
  // après un combat : étoile protectrice (victoire avec le perso désigné) et étoile de la mort (combat suivant, gagné) doublent les ryō
  const wheelWin = (st, team, won, gain, pvp) => { const W = st.wheel; if (!W || !gain) { if (W && W.doom && !pvp) delete W.doom; return 0; } const day = dayKey(); let x = 0;
    if (won && W.fav && W.fav.day === day && Array.isArray(team) && team.includes(W.fav.id)) x += gain;
    if (W.doom && !pvp) { if (won) x += gain; delete W.doom; }
    if (x > 0) ryoGive(st, x); return x; };
  function wheelSpin(u) {
    const st = u.stats, W = st.wheel = st.wheel || {}, day = dayKey(), rnd = n => Math.floor(Math.random() * n);
    if (W.day === day) return null;
    W.streak = W.day === dayBefore(day) ? (W.streak || 0) + 1 : 1; W.day = day; W.n = (W.n || 0) + 1;
    const lucky = W.streak % 7 === 0;   // 7e jour d'affilée : forcément une bonne étoile
    const pool = lucky ? ["ryo100", "fav", "trial", "jackpot"] : WHEEL_SEG;
    let x = Math.random() * pool.reduce((s, k) => s + WHEEL_W[k], 0), seg = pool[0]; for (const k of pool) { if (x < WHEEL_W[k]) { seg = k; break; } x -= WHEEL_W[k]; }
    const R = { seg, lucky }, own = W.frames = W.frames || [], tit = W.titles = W.titles || [];
    const frame = () => { const f = WHEEL_FRAMES.filter(f => !own.includes(f)); if (!f.length) return null; const k = f[rnd(f.length)]; own.push(k); return k; };
    const title = k => { if (tit.includes(k)) return null; tit.push(k); return k; };
    const tester = isTester(u), inv = tester ? (st.rpg = rpgClean(st.rpg)) : null, bagOk = !!inv;
    if (seg === "ryo") { R.ryo = [20, 30, 40, 50][rnd(4)]; ryoGive(st, R.ryo); }
    else if (seg === "ryo100") { R.ryo = 100; ryoGive(st, 100); }
    else if (seg === "fav") { const played = Object.entries(st.fav || {}).sort((a, b) => b[1] - a[1]).slice(0, 8).map(e => e[0]);
      if (played.length) { R.fighter = played[rnd(played.length)]; W.fav = { id: R.fighter, day }; } else { R.seg = "ryo"; R.ryo = 50; ryoGive(st, 50); } }
    else if (seg === "trial") { const own2 = Array.isArray(st.chars) ? st.chars : [], left = [...SHOP_LIST].filter(id => !own2.includes(id));
      if (left.length) { R.fighter = left[rnd(left.length)]; W.trial = { id: R.fighter, day }; } else { R.seg = "ryo100"; R.ryo = 100; ryoGive(st, 100); } }
    else if (seg === "bless") W.bless = day;
    else if (seg === "treasure") {
      if (bagOk) { const r = Math.random(), it = r < 0.25 ? "raryuban" : r < 0.5 ? "sept-etoiles" : rpgRoll("elite", null, null)[0]; if (it && rpgRoom(inv.bag, it)) { inv.bag.push(it); R.item = it; } }
      if (!R.item) { const f = frame(); if (f) R.frame = f; else { R.ryo = 50; ryoGive(st, 50); } } }
    else if (seg === "jackpot") { R.ryo = 300; ryoGive(st, 300); const f = frame(); if (f) R.frame = f; R.title = title("elu"); }
    else if (seg === "doom") { W.doom = 1; W.doomN = (W.doomN || 0) + 1; if (W.doomN >= 3) R.title = title("survivant"); }
    if (W.streak >= 7) { const t = title("protege"); if (t) R.title = R.title || t; }
    W.last = R; return R;
  }
  // défi de la semaine : clé = lundi de la semaine (heure de Bruxelles)
  const weekKey = (off = 0) => { const d = new Date(dayKey() + "T12:00:00Z"); const wd = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - wd + off * 7); return d.toISOString().slice(0, 10); };
  const wkCache = new Map();
  async function wkGet(k) { if (wkCache.has(k)) return wkCache.get(k); const v = (await store.getSetting("weekly:" + k)) || { foe: null, entries: {}, awarded: false }; wkCache.set(k, v); return v; }
  async function wkSave(k, v) { wkCache.set(k, v); await store.setSetting("weekly:" + k, v); }
  const wkCmp = (a, b) => (a.cost - b.cost) || (a.rounds - b.rounds) || (a.lost - b.lost) || (a.t - b.t);
  const wkRank = w => Object.entries(w.entries || {}).map(([id, e]) => ({ id: +id, ...e })).sort(wkCmp);
  const WK_PRIZE = [100, 60, 40];
  async function wkAward() {
    const pk = weekKey(-1), w = await wkGet(pk); if (w.awarded) return;
    w.awarded = true; await wkSave(pk, w);
    const top = wkRank(w).slice(0, 3);
    for (let i = 0; i < top.length; i++) { const u = await store.byId(top[i].id); if (!u) continue;
      u.stats.pts += WK_PRIZE[i]; u.stats.wkPod = (u.stats.wkPod || 0) + 1; if (i === 0) { u.stats.wkWin = (u.stats.wkWin || 0) + 1; u.stats.wkRun = u.stats.wkLastW === weekKey(-2) ? (u.stats.wkRun || 0) + 1 : 1; u.stats.wkLastW = pk; }
      achCheck(u.stats); await store.saveStats(u.id, u.stats); }
  }
  const lastWk = new Map();
  // ---- boss mondial : un boss par semaine, PV communs, 3 essais par jour, dégâts comptés jusqu'à un plafond par joueur ----
  const BOSS_LIST = ["uighur", "fudodemon", "colo", "demon", "hyo", "han", "general", "fourbe", "emp", "shuken", "nuage", "sage", "yasaka", "liu", "taiyan", "rival", "narc", "aveugle", "vieux"];   // rotation, un par semaine (choix de David, 22 oct.) : Uighur dès la semaine du 26 oct., puis Fudō le Démon, Ken-Oh, Kaioh, Hyō, Han, Falco, Jagi, Souther
  const BOSS_TEST = false;              // ouvert à tous depuis le 13 nov. 2026 (avant : phase test réservée aux testeurs, sans récompenses, boss séparé)
  const BOSS_TRIES = 3, BOSS_RUN_MAX = 600, BOSS_HP_PER = 180, BOSS_HP_MIN = 1500;
  const BOSS_CAP = test => test ? .35 : .15;
  const BOSS_REW = { all: 100, top: 150 };
  const bossCache = new Map(), bossRuns = new Map();
  const bossKey = test => (test ? "bossT:" : "boss:") + weekKey();
  async function bossGet(test) {
    const k = bossKey(test); if (bossCache.has(k)) return bossCache.get(k);
    let b = await store.getSetting(k);
    if (!b) {
      const wi = Math.floor(Date.parse(weekKey() + "T12:00:00Z") / (7 * 864e5));
      let max = 800;
      if (!test) { const act = (await store.listUsers()).filter(x => !x.banned && x.last_seen && Date.now() - x.last_seen < 14 * 864e5).length; max = Math.max(BOSS_HP_MIN, Math.round(act * BOSS_HP_PER / 100) * 100); }
      b = { k, id: BOSS_LIST[(((wi - 2964) % BOSS_LIST.length) + BOSS_LIST.length) % BOSS_LIST.length], max, hp: max, entries: {}, tries: {}, dead: false, killer: null, killedAt: 0, created: Date.now() };
      await store.setSetting(k, b);
    }
    bossCache.set(k, b); return b;
  }
  async function bossSave(b) { bossCache.set(b.k, b); await store.setSetting(b.k, b); }
  const bossRank = b => Object.entries(b.entries || {}).map(([id, e]) => ({ id: +id, ...e })).filter(e => e.dmg > 0).sort((x, y) => (y.dmg - x.dmg) || (x.t - y.t));
  function bossPub(b, u, test) {
    const r = bossRank(b), mi = r.findIndex(e => e.id === u.id), e = (b.entries || {})[u.id], tr = b.tries[u.id], d = dayKey();
    return { week: weekKey(), ends: weekKey(1), id: b.id, max: b.max, hp: b.hp, dead: b.dead, killer: b.killer && b.killer.name, killedAt: b.killedAt,
      left: b.dead ? 0 : BOSS_TRIES - (tr && tr.d === d ? tr.n : 0), tries: BOSS_TRIES, cap: Math.ceil(b.max * BOSS_CAP(test)),
      me: e ? { dmg: e.dmg, n: e.n, best: e.best, rank: mi >= 0 ? mi + 1 : null } : null,
      top: r.slice(0, 10).map(x => ({ id: x.id, name: x.name, dmg: x.dmg, n: x.n, team: x.team })), n: r.length, players: Object.keys(b.entries || {}).length, test, rew: BOSS_REW };
  }
  async function bossAward(b) {
    const top = new Set(bossRank(b).slice(0, 3).map(e => e.id));
    for (const id of Object.keys(b.entries || {})) { const u = await store.byId(+id); if (!u) continue;
      u.stats.pts += BOSS_REW.all + (top.has(+id) ? BOSS_REW.top : 0); u.stats.bossN = (u.stats.bossN || 0) + 1;
      if (b.killer && b.killer.id === +id) u.stats.bossKill = (u.stats.bossKill || 0) + 1;
      achCheck(u.stats); await store.saveStats(u.id, u.stats); }
  }
  const ACH = {
    first: { t: 1, c: s => s.aiW >= 1 }, ai10: { t: 1, c: s => s.aiW >= 10 }, ai50: { t: 2, c: s => s.aiW >= 50 }, ai200: { t: 3, c: s => s.aiW >= 200 },
    vs1: { t: 1, c: s => s.vsW >= 1 }, vs10: { t: 2, c: s => s.vsW >= 10 }, vs50: { t: 3, c: s => s.vsW >= 50 },
    elo1200: { t: 2, c: s => s.elo >= 1200 }, elo1400: { t: 3, c: s => s.elo >= 1400 },
    streak5: { t: 2, c: s => s.best >= 5 }, streak10: { t: 3, c: s => s.best >= 10 },
    surv5: { t: 1, c: s => (s.surv || 0) >= 5 }, surv10: { t: 2, c: s => (s.surv || 0) >= 10 }, surv20: { t: 3, c: s => (s.surv || 0) >= 20 },
    tour1: { t: 2, c: s => (s.tW || 0) >= 1 }, tour5: { t: 3, c: s => (s.tW || 0) >= 5 },
    roster15: { t: 1, c: s => Object.keys(s.fav || {}).length >= 15 }, roster30: { t: 2, c: s => Object.keys(s.fav || {}).length >= 30 },
    flawless: { t: 2, f: 1 }, comeback: { t: 2, f: 1 }, ultko: { t: 1, f: 1 }, combo4: { t: 1, f: 1 }, combo5: { t: 2, f: 1 },
    arc1: { t: 2, c: s => (s.arcClears || 0) >= 1 }, arc5: { t: 3, c: s => (s.arcClears || 0) >= 5 }, arcsecret: { t: 2, c: s => (s.arcSecret || 0) >= 1 },
    story1: { t: 2, c: s => s.story && s.story["king-8"] != null }, story27: { t: 3, c: s => s.story && Object.keys(s.story).filter(k => /^king-/.test(k)).reduce((a, k) => a + s.story[k], 0) >= 27 },
    storylegend: { t: 3, c: s => s.storyH && STORY_ORDER.filter(k => /^king-/.test(k)).every(k => s.storyH[k]) },
    story2a: { t: 2, c: s => s.story && s.story["arc2-7"] != null }, story2b: { t: 2, c: s => s.story && s.story["arc2-9"] != null },
    rpgz1: { t: 2, c: s => !!(s.rpgSeen && s.rpgSeen["sc:sc_shin"]) }, rpgz2: { t: 2, c: s => !!(s.rpgSeen && s.rpgSeen["mamiya:daioh"]) },
    storylegend2: { t: 3, c: s => s.storyH && STORY_ORDER.filter(k => /^arc2-/.test(k)).every(k => s.storyH[k]) },
    story2s: { t: 3, c: s => s.story && Object.keys(s.story).filter(k => /^arc2-/.test(k)).reduce((a, k) => a + s.story[k], 0) >= 27 },
    story3a: { t: 2, c: s => s.story && s.story["arc3-9"] != null },
    story3b: { t: 2, c: s => s.story && s.story["arc3-14"] != null },
    story3s: { t: 3, c: s => stArc(s, 3, 27) },
    storylegend3: { t: 3, c: s => stCrownAll(s, 3) },
    story4a: { t: 2, c: s => s.story && s.story["arc4-14"] != null },
    story4b: { t: 2, c: s => s.story && s.story["arc4-20"] != null },
    story4s: { t: 3, c: s => stArc(s, 4, 36) },
    storylegend4: { t: 3, c: s => stCrownAll(s, 4) },
    story5a: { t: 2, c: s => s.story && s.story["arc5-10"] != null },
    story5b: { t: 2, c: s => s.story && s.story["arc5-12"] != null },
    story5s: { t: 3, c: s => stArc(s, 5, 27) },
    storylegend5: { t: 3, c: s => stCrownAll(s, 5) },
    story6a: { t: 2, c: s => s.story && s.story["arc6-17"] != null },
    story6b: { t: 2, c: s => s.story && s.story["arc6-21"] != null },
    story6s: { t: 3, c: s => stArc(s, 6, 36) },
    storylegend6: { t: 3, c: s => stCrownAll(s, 6) },
    bosshit: { t: 1, c: s => (s.bossN || 0) >= 1 }, bosskill: { t: 2, c: s => (s.bossKill || 0) >= 1 },
    weekpod: { t: 2, c: s => (s.wkPod || 0) >= 1 }, weekwin: { t: 3, c: s => (s.wkWin || 0) >= 1 }, weekwin3: { t: 3, c: s => (s.wkRun || 0) >= 3 },
    daily1: { t: 1, c: s => (s.dailyN || 0) >= 1 }, daily10: { t: 2, c: s => (s.dailyN || 0) >= 10 }, daily30: { t: 3, c: s => (s.dailyN || 0) >= 30 },
    dojokyu: { t: 1, c: s => (s.dojoBest || 0) >= 6 }, dojodan: { t: 2, c: s => (s.dojoBest || 0) >= 11 }, dojomaster: { t: 3, c: s => (s.dojoBest || 0) >= 20 },
    duo: { t: 1, f: 1 }, quintet: { t: 1, f: 1 }, clanwin: { t: 1, f: 1 }, cheap: { t: 2, f: 1 },
    ko100: { t: 1, c: s => (s.kos || 0) >= 100 }, ko500: { t: 2, c: s => (s.kos || 0) >= 500 }, ko1000: { t: 2, c: s => (s.kos || 0) >= 1000 }, ko5000: { t: 3, c: s => (s.kos || 0) >= 5000 }, ko10000: { t: 3, c: s => (s.kos || 0) >= 10000 },
    cry1: { t: 1, c: s => Object.keys(s.cries || {}).length >= 1 }, cryall: { t: 3, c: s => PUNK_CRIES.every(k => (s.cries || {})[k]) }
  };
  // débloque ce qui est atteint ; renvoie les nouveaux succès (les points sont ajoutés aux stats)
  function achCheck(st, feats) {
    st.ach = st.ach || {}; const out = [], now = Date.now();
    const fs = new Set(Array.isArray(feats) ? feats.filter(x => typeof x === "string").slice(0, 12) : []);
    for (const [id, a] of Object.entries(ACH)) {
      if (st.ach[id]) continue;
      const ok = a.c ? a.c(st) : fs.has(id);
      if (ok) { st.ach[id] = now; st.pts += ACH_PTS[a.t]; out.push(id); }
    }
    return out;
  }
  function bumpFav(st, team) { (Array.isArray(team) ? team : []).slice(0, 5).forEach(id => { if (typeof id === "string" && /^[a-z0-9]{2,12}$/.test(id)) st.fav[id] = (st.fav[id] || 0) + 1; }); }
  function streak(st, won) { if (won) { st.streak = (st.streak || 0) + 1; st.best = Math.max(st.best || 0, st.streak); } else st.streak = 0; }
  const expect = (a, b) => 1 / (1 + Math.pow(10, (b - a) / 400));

  async function settle(code, loserRole) {
    const m = matches.get(code); if (!m || m.done) return;
    m.done = true;
    const winRole = loserRole === "host" ? "guest" : "host";
    const W = m[winRole] ? await store.byId(m[winRole]) : null, Lo = m[loserRole] ? await store.byId(m[loserRole]) : null;
    if (W && Lo && W.id !== Lo.id) {
      const e = expect(W.stats.elo, Lo.stats.elo), k = 32, d = Math.max(1, Math.round(k * (1 - e)));
      W.stats.elo += d; Lo.stats.elo = Math.max(100, Lo.stats.elo - d);
    }
    const nc = !!(getDuel(code) || {}).newch;   // défi lancé pendant un combat contre l'IA : +50 % de points
    if (W) { W.stats.vsW++; W.stats.pts += nc ? 38 : 25; wheelWin(W.stats, m.teams && m.teams[winRole], true, nc ? 38 : 25, true); streak(W.stats, true); bumpFav(W.stats, m.teams && m.teams[winRole]); achCheck(W.stats); await store.saveStats(W.id, W.stats); }
    if (Lo) { Lo.stats.vsL++; Lo.stats.pts += nc ? 8 : 5; streak(Lo.stats, false); bumpFav(Lo.stats, m.teams && m.teams[loserRole]); achCheck(Lo.stats); await store.saveStats(Lo.id, Lo.stats); }
    { const d = getDuel(code) || {}; const tW = (m.teams && m.teams[winRole]) || d[winRole + "Team"], tL = (m.teams && m.teams[loserRole]) || d[loserRole + "Team"]; fRecord(tW, true, "v"); fRecord(tL, false, "v"); fstats.n = fstats.n || { v: 0, a: 0 }; fstats.n.v++; }
    for (const h of settleHooks) { try { await h(code, loserRole); } catch (e) { console.error("settle hook", e.message); } }
    setTimeout(() => matches.delete(code), 3600e3);
  }
  // perdant lu dans l'état de la partie stocké par le serveur de relais
  function loserFromDuel(code) {
    const d = getDuel(code); if (!d || !d.state) return null;
    let st; try { st = JSON.parse(d.state); } catch (e) { return null; }
    if (!st || !st.over) return null;
    const dead = side => side && side.team && side.team.every(t => t.ko);
    if (dead(st.p)) return "host"; if (dead(st.a)) return "guest"; return null;
  }

  const routes = {
    "POST /api/register": async (req, body, ip) => {
      if (limited(ip)) return [429, { error: "slow" }];
      const name = String(body.name || "").trim().replace(/\s+/g, " "), pw = String(body.password || "");
      if (!NAME_RE.test(name)) return [400, { error: "name" }];
      if (pw.length < 6 || pw.length > 100) return [400, { error: "password" }];
      const salt = crypto.randomBytes(16).toString("hex");
      const u = await store.createUser(name, await scrypt(pw, salt), salt);
      if (!u) return [409, { error: "taken" }];
      await store.touch(u.id, ip);
      sys("chNew", [u.name]);
      return [200, { token: await newSession(u), user: pubUser(u) }];
    },
    "POST /api/login": async (req, body, ip) => {
      if (limited(ip)) return [429, { error: "slow" }];
      const u = await store.byName(String(body.name || "").trim().replace(/\s+/g, " "));
      const pw = String(body.password || "");
      if (!u) { await scrypt(pw, "x".repeat(32)); return [401, { error: "bad" }]; }
      const h = await scrypt(pw, u.salt);
      if (!crypto.timingSafeEqual(Buffer.from(h, "hex"), Buffer.from(u.pass, "hex"))) return [401, { error: "bad" }];
      if (u.banned) return [403, { error: "banned" }];
      await store.touch(u.id, ip);
      return [200, { token: await newSession(u), user: pubUser(u) }];
    },
    "POST /api/logout": async req => { const lu = await auth(req).catch(() => null); if (lu) presence.delete(lu.id); const h = (req.headers.authorization || "").slice(7); if (h) await store.dropSession(sha(h)); return [200, { ok: true }]; },
    "GET /api/me": async req => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      if (achCheck(u.stats).length) await store.saveStats(u.id, u.stats);
      return [200, { user: pubUser(u), rank: { elo: await store.rank(u.id, "elo"), pts: await store.rank(u.id, "pts") } }];
    },
    // équipes sauvegardées (privées : jamais renvoyées dans les profils publics)
    // défi du jour : le défi est construit côté jeu à partir de la date (heure belge) ; le serveur garde qui l'a réussi
    "GET /api/weekly": async req => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      await wkAward().catch(e => console.error("weekly award", e.message));
      const k = weekKey(), w = await wkGet(k), r = wkRank(w), mi = r.findIndex(e => e.id === u.id);
      const prev = wkRank(await wkGet(weekKey(-1))).slice(0, 3).map(e => ({ name: e.name, cost: e.cost, rounds: e.rounds, lost: e.lost, team: e.team }));
      return [200, { week: k, ends: weekKey(1), foe: w.foe, n: r.length, top: r.slice(0, 10).map(e => ({ id: e.id, name: e.name, cost: e.cost, rounds: e.rounds, lost: e.lost, team: e.team })), me: mi >= 0 ? { rank: mi + 1, ...r[mi] } : null, prev, prize: WK_PRIZE }];
    },
    "POST /api/weekly/init": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const k = weekKey(), w = await wkGet(k);
      if (body.week !== k) return [409, { error: "week" }];
      if (!w.foe) { const foe = Array.isArray(body.foe) ? body.foe.filter(x => typeof x === "string" && /^[a-z0-9]{2,12}$/.test(x)).slice(0, 5) : []; if (foe.length < 2) return [400, { error: "foe" }]; w.foe = foe; await wkSave(k, w); }
      return [200, { foe: w.foe }];
    },
    "POST /api/weekly/result": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const k = weekKey(), w = await wkGet(k), now = Date.now();
      if (body.week !== k) return [409, { error: "week" }];
      if (now - (lastWk.get(u.id) || 0) < 20000) return [429, { error: "slow" }];
      lastWk.set(u.id, now);
      const cost = Math.floor(+body.cost), rounds = Math.floor(+body.rounds), lost = Math.floor(+body.lost);
      const team = Array.isArray(body.team) ? body.team.filter(x => typeof x === "string" && /^[a-z0-9]{2,12}$/.test(x)).slice(0, 5) : [];
      if (!body.win || !(cost >= 1 && cost <= 10) || !(rounds >= 1 && rounds <= 300) || !(lost >= 0 && lost <= 2000) || team.length < 2) return [400, { error: "bad" }];
      const e = { name: u.name, cost, rounds, lost, team, t: now }, old = w.entries[u.id], better = !old || wkCmp(e, old) < 0;
      if (better) { w.entries[u.id] = e; await wkSave(k, w); }
      const r = wkRank(w), mi = r.findIndex(x => x.id === u.id);
      return [200, { better, rank: mi + 1, n: r.length, best: w.entries[u.id] }];
    },
    "GET /api/boss": async req => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      if (BOSS_TEST && !isTester(u)) return [403, { error: "test" }];
      return [200, bossPub(await bossGet(BOSS_TEST), u, BOSS_TEST)];
    },
    "POST /api/boss/start": async req => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      if (BOSS_TEST && !isTester(u)) return [403, { error: "test" }];
      const b = await bossGet(BOSS_TEST), d = dayKey();
      if (b.dead) return [409, { error: "dead" }];
      let t = b.tries[u.id]; if (!t || t.d !== d) t = { d, n: 0 };
      if (t.n >= BOSS_TRIES) return [429, { error: "tries" }];
      t.n++; b.tries[u.id] = t;
      const tok = crypto.randomBytes(12).toString("hex"); bossRuns.set(u.id, { tok, k: b.k, t: Date.now() }); (b.runs = b.runs || {})[u.id] = { tok, t: Date.now() };
      await bossSave(b);
      return [200, { tok, ...bossPub(b, u, BOSS_TEST) }];
    },
    "POST /api/boss/result": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const b = await bossGet(BOSS_TEST);
      const pr = (b.runs || {})[u.id], run = bossRuns.get(u.id) || (pr ? { tok: pr.tok, k: b.k, t: pr.t } : null);
      if (!run || run.tok !== String(body.tok || "")) return [409, { error: "run" }];
      bossRuns.delete(u.id); if (b.runs) delete b.runs[u.id];
      if (run.k !== b.k) return [409, { error: "week" }];
      const raw = Math.floor(+body.dmg);
      if (!(raw >= 0 && raw <= BOSS_RUN_MAX) || (raw > 0 && Date.now() - run.t < 15000)) return [400, { error: "bad" }];
      const team = Array.isArray(body.team) ? body.team.filter(x => typeof x === "string" && /^[a-z0-9]{2,12}$/.test(x)).slice(0, 5) : [];
      const e = b.entries[u.id] = b.entries[u.id] || { name: u.name, dmg: 0, n: 0, best: 0, team: [], t: Date.now() };
      const cap = Math.ceil(b.max * BOSS_CAP(BOSS_TEST)), hp0 = b.hp;
      const counted = b.dead ? 0 : Math.max(0, Math.min(raw, cap - e.dmg, b.hp));
      e.name = u.name; e.n++; if (counted > 0) { e.dmg += counted; e.t = Date.now(); }
      if (raw >= e.best) { e.best = raw; if (team.length) e.team = team; }
      b.hp -= counted;
      let killed = false;
      if (b.hp <= 0 && !b.dead) { b.hp = 0; b.dead = true; b.killer = { id: u.id, name: u.name }; b.killedAt = Date.now(); killed = true; }
      await bossSave(b);
      if (!BOSS_TEST) { const p0 = Math.ceil(hp0 / b.max * 4), p1 = Math.ceil(b.hp / b.max * 4);
        if (killed) sys("chBossKill", [b.id, u.name]); else if (p1 < p0) sys("chBossPct", [b.id, Math.round(b.hp / b.max * 100)]); }
      if (killed && !BOSS_TEST) await bossAward(b).catch(er => console.error("boss award", er.message));
      const me = killed && !BOSS_TEST ? await store.byId(u.id) : null;
      return [200, { raw, counted, capped: !b.dead && counted < Math.min(raw, hp0), killed, ...(me ? { user: pubUser(me) } : {}), ...bossPub(b, u, BOSS_TEST) }];
    },
    "POST /api/admin/boss": async (req, body) => {
      const u = await auth(req); if (!isAdmin(u)) return [403, { error: "admin" }];
      const b = await bossGet(BOSS_TEST);
      if (body.action === "tries") { b.tries = {}; await bossSave(b); }
      else if (body.action === "untry" && body.id) { const t = b.tries[+body.id]; if (t && t.d === dayKey() && t.n > 0) { t.n--; await bossSave(b); } }
      else if (body.action === "reset") { bossCache.delete(b.k); await store.setSetting(b.k, null); }
      else if (body.action === "hp" && +body.hp > 0) { b.hp = Math.min(b.max, Math.floor(+body.hp)); b.dead = false; b.killer = null; await bossSave(b); }
      return [200, bossPub(await bossGet(BOSS_TEST), u, BOSS_TEST)];
    },
    "GET /api/daily": async req => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const day = dayKey(); return [200, { day, done: u.stats.daily === day, streak: u.stats.dailyN || 0 }];
    },
    "POST /api/daily/done": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const day = dayKey(), st = u.stats;
      if (body.day !== day) return [409, { error: "day" }];
      if (st.daily === day) return [409, { error: "done" }];
      st.daily = day; st.dailyN = (st.dailyN || 0) + 1; st.pts += DAILY_PTS;
      const ach = achCheck(st); await store.saveStats(u.id, st);
      return [200, { user: pubUser(u), gain: DAILY_PTS, ach }];
    },
    "POST /api/wheel": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const st = u.stats, W = st.wheel = st.wheel || {};
      if (body.act === "look") {   // cadre et titre choisis parmi ceux gagnés
        const L = st.look = st.look || {}, f = body.frame == null ? null : String(body.frame), t = body.title == null ? null : String(body.title);
        if (f !== null) { if (f === "" ) delete L.frame; else if ((W.frames || []).includes(f)) L.frame = f; else return [400, { error: "bad" }]; }
        if (t !== null) { if (t === "") delete L.title; else if ((W.titles || []).includes(t)) L.title = t; else return [400, { error: "bad" }]; }
        await store.saveStats(u.id, st); return [200, { user: pubUser(u) }];
      }
      const R = wheelSpin(u); if (!R) return [409, { error: "done" }];
      await store.saveStats(u.id, st);
      return [200, { user: pubUser(u), res: R, seg: WHEEL_SEG.indexOf(R.seg) }];
    },
    "GET /api/decks": async req => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      return [200, { decks: u.stats.decks || [] }];
    },
    "POST /api/decks": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const list = Array.isArray(body.decks) ? body.decks.slice(0, 12) : null; if (!list) return [400, { error: "bad" }];
      const ok = [];
      for (const d of list) {
        const team = Array.isArray(d && d.team) ? d.team.filter(id => typeof id === "string" && /^[a-z0-9]{2,12}$/.test(id)).slice(0, 5) : [];
        if (team.length < 2 || new Set(team).size !== team.length) continue;
        ok.push({ name: String(d.name || "").trim().slice(0, 24) || "Équipe", team });
      }
      u.stats.decks = ok; await store.saveStats(u.id, u.stats);
      return [200, { decks: ok }];
    },
    "POST /api/password": async (req, body, ip) => {
      if (limited(ip)) return [429, { error: "slow" }];
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const full = await store.byName(u.name); const old = String(body.old || ""), pw = String(body.password || "");
      const h = await scrypt(old, full.salt);
      if (!crypto.timingSafeEqual(Buffer.from(h, "hex"), Buffer.from(full.pass, "hex"))) return [400, { error: "oldpw" }];
      if (pw.length < 6 || pw.length > 100) return [400, { error: "password" }];
      const salt = crypto.randomBytes(16).toString("hex"); await store.setPassword(u.id, await scrypt(pw, salt), salt);
      return [200, { token: await newSession(u) }];
    },
    "POST /api/avatar": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const m = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(String(body.image || ""));
      if (!m || !AVATAR_TYPES[m[1]]) return [400, { error: "image" }];
      const buf = Buffer.from(m[2], "base64");
      if (buf.length > AVATAR_MAX || buf.length < 100) return [400, { error: "size" }];
      const sig = buf.slice(0, 12).toString("binary");
      const okSig = m[1] === "image/png" ? sig.startsWith("\x89PNG") : m[1] === "image/jpeg" ? sig.startsWith("\xff\xd8") : sig.startsWith("RIFF") && sig.slice(8, 12) === "WEBP";
      if (!okSig) return [400, { error: "image" }];
      const v = await store.setAvatar(u.id, m[2], m[1]);
      return [200, { avatar: `/api/avatar/${u.id}?v=${v}` }];
    },
    "POST /api/result": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const st = u.stats, now = Date.now();
      // début d'un combat contre l'IA : si le précédent n'a jamais été terminé (page fermée en cours de route), il compte comme une défaite
      if (body.mode === "open") {
        const was = st.soloOpen && now - st.soloOpen < 6 * 3600e3;
        if (was) { st.aiL++; streak(st, false); }
        st.soloOpen = now; await store.saveStats(u.id, st);
        return [200, { user: pubUser(u), abandoned: !!was }];
      }
      if (body.mode === "close") { if (st.soloOpen) { delete st.soloOpen; await store.saveStats(u.id, st); } return [200, { ok: true }]; }   // victoire admin (bouton WIN) : combat fermé sans résultat
      if (body.mode !== "solo") return [400, { error: "mode" }];
      if (st.soloOpen) { delete st.soloOpen; await store.saveStats(u.id, st); }
      if (now - (lastSolo.get(u.id) || 0) < 45000) return [429, { error: "slow" }];
      lastSolo.set(u.id, now);
      const won = !!body.win;
      const LV = T({ easy: [5, 1], norm: [10, 2], hard: [15, 3], hokuto: [20, 4] }), lv = LV[body.lv] ? body.lv : "norm", gain = LV[lv][won ? 0 : 1];
      if (won) st.aiW++; else st.aiL++; st.pts += gain; const wb = wheelWin(st, body.team, won, gain);
      streak(st, won); bumpFav(st, body.team);
      if (lv === "norm") { fRecord(body.team, won, "a"); fstats.n = fstats.n || { v: 0, a: 0 }; fstats.n.a++; }   // stats d'équilibrage : niveau normal seulement
      const ach = achCheck(st, won ? body.feats : []);
      await store.saveStats(u.id, st);
      return [200, { user: pubUser(u), ach, gain, wb }];
    },
    // histoire : un chapitre à la fois, dans l'ordre ; 20 pts au premier passage, +10 par nouvelle étoile
    "POST /api/story": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const ch = String(body.ch || ""), idx = STORY_ORDER.indexOf(ch), stars = Math.floor(+body.stars), st = u.stats;
      if (idx < 0 || !(stars >= 1 && stars <= 3)) return [400, { error: "bad" }];
      if (STORY_TEST.test(ch) && !isTester(u)) return [403, { error: "test" }];   // arc en test : réservé aux admins
      // arc en test : progression à part (storyTest), sans points, succès ni déblocages ; à la sortie de l'arc, les testeurs le rejouent pour de vrai
      const aw = !!body.adminWin && isAdmin(u);   // victoire admin (bouton WIN) : progression de test, sans points ni succès
      const inTest = STORY_TEST.test(ch) || aw;
      const real = st.story = st.story || {}, prog = inTest ? (st.storyTest = st.storyTest || {}) : real;
      const prev = EXTRA_AFTER[ch] || (idx > 0 ? STORY_ORDER[idx - 1] : null);
      if (prev && real[prev] == null && (st.storyTest || {})[prev] == null && prog[ch] == null) return [409, { error: "bad" }];
      { const nd = STORY_NEED[ch]; if (nd && real[nd] == null && (st.storyTest || {})[nd] == null && prog[ch] == null) return [409, { error: "bad" }]; }
      const now = Date.now(); if (!aw && now - (lastStory.get(u.id) || 0) < 15000) return [429, { error: "slow" }];
      if (!aw) lastStory.set(u.id, now);
      if (inTest) { const s = Math.min(3, stars); prog[ch] = Math.max(s, prog[ch] == null ? 0 : prog[ch]); await store.saveStats(u.id, st); return [200, { user: pubUser(u), gain: 0, ach: [], test: true }]; }
      const had = prog[ch] == null ? -1 : prog[ch];
      // objectifs réussis (bits), cumulés d'une partie à l'autre : 3 étoiles = les deux objectifs, même sur des parties différentes
      const pc = x => (x & 1) + ((x >> 1) & 1), mk = Math.floor(+body.mask) & 3, M = st.storyM = st.storyM || {};
      const easy = body.diff === "e"; if (easy && stars > 2) return [400, { error: "bad" }];
      let best = stars; if (!easy && pc(mk) === stars - 1) { M[ch] = (M[ch] || 0) | mk; best = Math.max(stars, 1 + pc(M[ch])); }
      let gain = 0; if (had < 0) gain += 20; gain += 10 * Math.max(0, best - Math.max(0, had));
      prog[ch] = Math.max(best, had); st.pts += gain;
      if (had < 0 && body.boss) sys("chStory", [u.name, ch]);
      if (body.diff === "h" && stars >= 3) { const H = st.storyH = st.storyH || {}; if (!H[ch]) { H[ch] = 1; st.pts += 15; gain += 15; } }
      const wb = wheelWin(st, body.team, true, gain); const ach = achCheck(st, body.feats); await store.saveStats(u.id, st);
      return [200, { user: pubUser(u), gain, ach, wb }];
    },
    // magasin (v1.0) : persos à débloquer avec les ryō (ryō = points gagnés - ryō dépensés ; les points de niveau ne bougent pas)
    "POST /api/shop": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const id = String(body.fighter || ""), price = SHOP_PRICE(id), st = u.stats;
      if (!price) return [400, { error: "bad" }];
      const own = st.chars = Array.isArray(st.chars) ? st.chars : [];
      if (own.includes(id)) return [409, { error: "owned" }];
      const ryo = (st.pts || 0) - (st.ryoSpent || 0);
      if (ryo < price) return [402, { error: "poor" }];
      own.push(id); st.ryoSpent = (st.ryoSpent || 0) + price;
      await store.saveStats(u.id, st);
      return [200, { user: pubUser(u) }];
    },
    // arcade : la tour, un étage à la fois dans l'ordre ; le combat secret (bonus) est facultatif, une fois par montée
    "POST /api/arc": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const tw = ["s", "c", "l"].includes(body.tower) ? body.tower : "c", N = { s: 5, c: 8, l: 12 }[tw], TOPB = { s: 20, c: 40, l: 80 }[tw];   // 3 tours : courte, classique, légende
      const floor = Math.floor(+body.floor), won = !!body.win, bonus = !!body.bonus, st = u.stats;
      if (!(floor >= 1 && floor <= N)) return [400, { error: "bad" }];
      const now = Date.now();
      if (bonus) {
        if (!won) return [200, { user: pubUser(u), gain: 0 }];
        if (st.arcBonusRun || (st.arcRun || 0) < 2 || now - (lastArc.get(u.id) || 0) < 20000) return [409, { error: "bad" }];
        lastArc.set(u.id, now); st.arcBonusRun = 1; st.arcSecret = (st.arcSecret || 0) + 1; st.pts += 30;
        const ach = achCheck(st, body.feats); await store.saveStats(u.id, st); return [200, { user: pubUser(u), gain: 30, ach }];
      }
      if (!won) { st.arcRun = 0; st.arcBonusRun = 0; wheelWin(st, null, false, 0); await store.saveStats(u.id, st); return [200, { user: pubUser(u), gain: 0 }]; }
      if (now - (lastArc.get(u.id) || 0) < 20000) return [429, { error: "slow" }];
      if (floor !== 1 && (floor !== (st.arcRun || 0) + 1 || (st.arcTw || "c") !== tw)) return [409, { error: "bad" }];
      if (floor === 1) { st.arcBonusRun = 0; st.arcTw = tw; }
      lastArc.set(u.id, now);
      let gain = (tw === "s" ? 3 : 5) + 3 * floor; if (floor === N) { gain += TOPB; st.arcClears = (st.arcClears || 0) + 1; }
      const bk = tw === "s" ? "arcS" : tw === "l" ? "arcL" : "arc";
      st.arcRun = floor === N ? 0 : floor; st[bk] = Math.max(st[bk] || 0, floor); st.pts += gain; bumpFav(st, body.team); const wb = wheelWin(st, body.team, true, gain);
      const ach = achCheck(st, body.feats);
      await store.saveStats(u.id, st);
      return [200, { user: pubUser(u), gain, ach, wb }];
    },
    // dojo : combats sans fin contre des disciples ; 4 points par grade (0 novice … 20 Maître), +1/+2/+3 selon l'adversaire, -1 à la défaite
    "POST /api/dojo": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const tier = Math.floor(+body.tier), won = !!body.win, st = u.stats;
      if (!(tier >= 0 && tier <= 2)) return [400, { error: "bad" }];
      const now = Date.now(); if (now - (lastDojo.get(u.id) || 0) < 20000) return [429, { error: "slow" }];
      lastDojo.set(u.id, now);
      const rank = p => Math.max(0, Math.min(20, Math.floor(p / 4))), before = st.dojo || 0;
      const gain = won ? [6, 10, 15][tier] + Math.floor(rank(before) / 2) : 1;
      const best0 = st.dojoBest || 0;
      st.dojo = Math.max(0, before + (won ? tier + 1 : -1)); st.dojoBest = Math.max(best0, rank(st.dojo));
      if (st.dojoBest > best0 && st.dojoBest >= 3) sys("chDojo", [u.name, st.dojoBest]);
      if (won) st.dojoW = (st.dojoW || 0) + 1;
      st.pts += gain; bumpFav(st, body.team); const wb = wheelWin(st, body.team, won, won ? gain : 0);
      const ach = achCheck(st, won ? body.feats : []);
      await store.saveStats(u.id, st);
      return [200, { user: pubUser(u), gain, ach, wb }];
    },
    // voyage (mode RPG, zone 1 en test : admins et testeurs). Le serveur tire le butin et garde le sac : le client ne peut que déplacer ou retirer des objets.
    "POST /api/rpg": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      if (!isTester(u)) return [403, { error: "test" }];
      const st = u.stats, act = String(body.act || "save"), inv = st.rpg = rpgClean(st.rpg);
      let gain = 0, ach = [], loot = [], lost = 0, first = false, saved = "ok", wb = 0;
      if (act === "win") {
        const zone = String(body.zone || "mamiya"), Z = RPG_ZONES[zone], node = String(body.node || ""), kind = Z && Z.nodes[node]; if (!kind) return [400, { error: "bad" }];
        if (Z.need && ![].concat(Z.need).some(k => (st.rpgSeen || {})[k])) return [403, { error: "locked" }];
        const aw = !!body.adminWin && isAdmin(u);   // victoire admin (bouton WIN) : avance et butin pour tester, sans points ni succès
        const now = Date.now(); if (!aw && now - (lastRpg.get(u.id) || 0) < 20000) return [429, { error: "slow" }];
        if (!aw) lastRpg.set(u.id, now);
        // Étoile de la mort : difficulté 2, ouverte quand le boss de la zone est battu au moins une fois ; ennemis équipés, meilleur butin
        const dm = !!body.dm; if (dm && !((st.rpgZC || {})[zone] >= 1)) return [403, { error: "locked" }];
        const seen = st.rpgSeen = st.rpgSeen || {}, key = zone + ":" + node; first = !seen[key]; seen[key] = 1;
        if (!aw) { gain = (first ? RPG_PTS : RPG_PTS_AGAIN)[kind]; st.pts += gain; bumpFav(st, body.team); wb = wheelWin(st, body.team, true, gain); if (dm) { gain *= 2; st.pts += gain / 2; } if (kind === "boss") { st.rpgClears = (st.rpgClears || 0) + 1; const zc = st.rpgZC = st.rpgZC || {}; zc[zone] = (zc[zone] || 0) + 1; if (dm) { const zd = st.rpgDM = st.rpgDM || {}; zd[zone] = (zd[zone] || 0) + 1; } } }   // rpgZC : boss battu par zone (Jérôme, 6 nov.)
        // un objet la première fois sur chaque étape ; le boss en lâche à chaque fois
        const rolls = dm ? (kind === "boss" ? [...rpgRoll("boss", rpgLeg(zone).leg, zone, Math.min(1, rpgLeg(zone).rate * 2)), ...rpgRoll("dmElite", null, zone)] : kind === "elite" ? rpgRoll("dmElite", null, zone) : kind === "fight" ? rpgRoll("dmFight", null, zone) : kind === "event" ? rpgRoll("fight", null, zone) : []) : first || kind === "boss" ? rpgRoll(kind, rpgLeg(zone).leg, zone, rpgLeg(zone).rate) : kind === "event" ? rpgRoll("again", null, zone) : kind === "elite" ? rpgRoll("fight", null, zone) : kind === "fight" ? rpgRoll("again", null, zone) : [];   // combat refait : un objet blanc ou bleu, pour équiper les autres équipes   // élite refaite : butin d'un combat normal   // événement refait : un petit objet
        // 2e légendaire d'une zone, sur une étape précise (Bottes de Shu sur la garde de la zone 7, Veste de Kenshiro sur Jagi en zone 3) : même taux que la légendaire du boss
        const l2 = RPG_LEG2[zone], has2 = l2 && node === l2[0]; if (has2 && Math.random() < rpgLeg(zone).rate * (dm ? 2 : 1)) rolls.unshift(l2[1]);
        // garantie de légendaire (6 nov.) : la RPG_PITY-ième victoire sans la légendaire d'une source la donne forcément ; compteur par source, remis à zéro quand elle tombe
        if (!aw) { const p = st.rpgPity = st.rpgPity || {}, L = rpgLeg(zone).leg, srcs = [];
          if (kind === "boss" && L) srcs.push([zone, L]); if (has2) srcs.push([l2[0], l2[1]]);
          for (const [pk, pid] of srcs) { if (rolls.includes(pid)) p[pk] = 0; else { p[pk] = (p[pk] || 0) + 1; if (p[pk] >= RPG_PITY) { rolls.unshift(pid); p[pk] = 0; } } } }
        for (const it of rolls) { if (rpgRoom(inv.bag, it)) { inv.bag.push(it); loot.push(it); } else lost++; }
        if (!aw) ach = achCheck(st, body.feats);
      } else if (act === "buy") {
        const item = String(body.item || ""), price = rpgPrice(item);
        if (!price) return [400, { error: "bad" }];
        if (!rpgRoom(inv.bag, item)) return [409, { error: "full" }];
        if ((st.pts || 0) - (st.ryoSpent || 0) < price) return [402, { error: "poor" }];
        st.ryoSpent = (st.ryoSpent || 0) + price; inv.bag.push(item);
      } else if (act === "forge") {   // forge du bazar : 2 objets identiques du sac -> 1 objet avec une étoile de plus, contre des ryō
        const item = String(body.item || ""), c = String(body.pick || ""), b = item.split("~")[0];
        if (!rpgOk(item) || !RPG_IT[b][1] || !"hlmdr".includes(c) || c.length !== 1 || rpgStars(item.split("~")[1]) >= (FORGE_CAP[rpgRar(b)] ?? 3) || (c === "r" && rpgRageOf(item) >= FORGE_RAGE)) return [400, { error: "bad" }];
        const out = rpgForgeOut(item, c); if (!rpgOk(out)) return [400, { error: "bad" }];
        const ks = inv.bag.reduce((r, x, i) => (x === item ? [...r, i] : r), []); if (ks.length < 2) return [400, { error: "bad" }];
        const fee = FORGE_FEE[rpgRar(item.split("~")[0])] || 10; if ((st.pts || 0) - (st.ryoSpent || 0) < fee) return [402, { error: "poor" }];
        st.ryoSpent = (st.ryoSpent || 0) + fee; inv.bag.splice(ks[1], 1); inv.bag.splice(ks[0], 1, out); loot = [out];
      } else if (act === "sell") {   // vendre un objet au bazar
        const item = String(body.item || ""), k = inv.bag.indexOf(item); if (k < 0 || !rpgOk(item) || (inv.lock || []).includes(item)) return [400, { error: "bad" }];
        const price = [5, 10, 20, 35, 60, 100][rpgRar(item.split("~")[0])] || 5;
        inv.bag.splice(k, 1); ryoGive(st, price); gain = price;
      } else if (act === "save") {
        if (body.inv) { const n = rpgClean(body.inv); if (rpgWithin(n, inv)) st.rpg = n; else saved = "rejected"; }
      } else return [400, { error: "bad" }];
      const gift = [];   // objets rendus par un admin
      if (Array.isArray(st.rpgGift) && st.rpgGift.length) { for (const g of st.rpgGift) if (rpgOk(g) && rpgRoom(st.rpg.bag, g)) { st.rpg.bag.push(g); gift.push(g); } delete st.rpgGift; }
      st.rpg.bag.sort((x, y) => RPG_IT[y.split("~")[0]][0] - RPG_IT[x.split("~")[0]][0]);
      await store.saveStats(u.id, st);
      return [200, { user: pubUser(u), gain, ach, loot, lost, first, saved, wb, gift }];
    },
    // survie : une vague à la fois, dans l'ordre (la vague 1 lance une nouvelle série)
    "POST /api/surv": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const wave = Math.floor(+body.wave), won = !!body.win, st = u.stats;
      if (!(wave >= 1 && wave <= 999)) return [400, { error: "bad" }];
      const now = Date.now();
      if (!won) { st.survRun = 0; wheelWin(st, null, false, 0); await store.saveStats(u.id, st); return [200, { user: pubUser(u), gain: 0 }]; }
      if (now - (lastSurv.get(u.id) || 0) < 20000) return [429, { error: "slow" }];
      if (wave !== 1 && wave !== (st.survRun || 0) + 1) return [409, { error: "bad" }];
      lastSurv.set(u.id, now);
      const gain = 5 + wave;
      st.survRun = wave; st.surv = Math.max(st.surv || 0, wave); st.pts += gain; bumpFav(st, body.team); const wb = wheelWin(st, body.team, true, gain);
      const ach = achCheck(st, body.feats);
      await store.saveStats(u.id, st);
      return [200, { user: pubUser(u), gain, ach, wb }];
    },
    "POST /api/match": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const code = String(body.code || ""), role = body.role;
      if (!/^[A-Z]{4}$/.test(code) || (role !== "host" && role !== "guest")) return [400, { error: "bad" }];
      if (!getDuel(code)) return [404, { error: "nomatch" }];
      const m = matches.get(code) || { teams: {} }; if (m.done) return [409, { error: "done" }];
      if (m[role] && m[role] !== u.id) return [409, { error: "taken" }];
      m[role] = u.id; m.teams[role] = body.team; matches.set(code, m);
      return [200, { ok: true }];
    },
    "POST /api/match/end": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const code = String(body.code || ""); const m = matches.get(code);
      if (!m) return [404, { error: "nomatch" }];
      const role = m.host === u.id ? "host" : m.guest === u.id ? "guest" : null; if (!role) return [403, { error: "role" }];
      if (body.forfeit) { await settle(code, role); return [200, { ok: true }]; }
      const loser = loserFromDuel(code); if (!loser) return [409, { error: "notover" }];
      await settle(code, loser);
      const me = await store.byId(u.id);
      const ach = achCheck(me.stats, loser !== role ? body.feats : []); if (ach.length) await store.saveStats(me.id, me.stats);
      return [200, { user: pubUser(me), ach }];
    },
    // adversaire disparu (page fermée) : plus aucun coup depuis 90 s alors que c'est à lui de jouer → victoire réclamée
    "POST /api/match/claim": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const code = String(body.code || ""); const m = matches.get(code);
      if (!m) return [404, { error: "nomatch" }]; if (m.done) return [409, { error: "done" }];
      const role = m.host === u.id ? "host" : m.guest === u.id ? "guest" : null; if (!role) return [403, { error: "role" }];
      const d = getDuel(code); if (!d || !d.state) return [404, { error: "nomatch" }];
      if (Date.now() - (d._s || d._t || 0) < 90000) return [409, { error: "active" }];
      let st; try { st = JSON.parse(d.state); } catch (e) { return [409, { error: "bad" }]; }
      if (!st || st.over) return [409, { error: "over" }];
      if (!st.pending && st.turn === (role === "host" ? "p" : "a")) return [409, { error: "yourturn" }];
      const other = role === "host" ? "guest" : "host";
      await settle(code, other);
      const me = await store.byId(u.id);
      return [200, { ok: true, user: pubUser(me) }];
    },
    // présence : chaque client connecté pingue toutes les 30 s
    "POST /api/ping": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const where = ["menu", "ai", "solo", "surv", "dojo", "arc", "story", "vs", "queue", "tour"].includes(body.where) ? body.where : "menu";
      presence.set(u.id, { ...slimUser(u), where, t: Date.now() });
      return [200, { online: onlineList() }];
    },
    "GET /api/online": async () => [200, { online: onlineList() }],
    "GET /api/status": async () => [200, { version, build, maintenance: { on: maintOn(), msg: maint.msg, forced: process.env.MAINTENANCE === "1" } }],
    "GET /api/rpgcfg": async () => [200, { ok: true, cfg: RPG_CFG }],
    "POST /api/admin/rpgcfg": async (req, body) => {
      const u = await auth(req); if (!isAdmin(u)) return [403, { error: "admin" }];
      RPG_CFG = body.reset ? {} : rpgCfgClean(body.cfg || {});
      await store.setSetting("rpgcfg", RPG_CFG);
      console.log(`Réglages des terres désolées ${body.reset ? "remis à zéro" : "modifiés"} par ${u.name}`);
      return [200, { ok: true, cfg: RPG_CFG }];
    },
    "POST /api/admin/maintenance": async (req, body) => {
      const u = await auth(req); if (!isAdmin(u)) return [403, { error: "admin" }];
      maint = { on: !!body.on, msg: String(body.msg || "").slice(0, 400) };
      await store.setSetting("maintenance", maint);
      console.log(`Maintenance ${maint.on ? "activée" : "désactivée"} par ${u.name}`);
      return [200, { maintenance: { on: maintOn(), msg: maint.msg, forced: process.env.MAINTENANCE === "1" } }];
    },
    // pastilles des combattants recadrées par l'admin (stockées en base : le disque de Render est effacé à chaque déploiement)
    "GET /api/faces": async () => [200, { faces: faces }],
    "POST /api/admin/face": async (req, body) => {
      const u = await auth(req); if (!isAdmin(u)) return [403, { error: "admin" }];
      const id = String(body.id || ""); if (!/^[a-z0-9]{2,12}$/.test(id)) return [400, { error: "bad" }];
      if (body.reset) { delete faces[id]; await store.setSetting("face:" + id, null); await store.setSetting("faces", faces); return [200, { faces }]; }
      const m = /^data:(image\/(?:webp|png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(String(body.image || ""));
      if (!m) return [400, { error: "image" }];
      const buf = Buffer.from(m[2], "base64"); if (buf.length > 90 * 1024 || buf.length < 100) return [400, { error: "size" }];
      await store.setSetting("face:" + id, { type: m[1], data: m[2], crop: body.crop || null });
      faces[id] = Date.now().toString(36); await store.setSetting("faces", faces);
      console.log(`Pastille de ${id} recadrée par ${u.name}`);
      return [200, { faces }];
    },
    "GET /api/frames": async () => { const now = Date.now(); if (now - framesAt > 60000) { framesAt = now; try { const v = await store.getSetting("frames"); if (v && v.p && v.b) frames = v; } catch (e) {} } return [200, { frames }]; },   // relu en base au plus une fois par minute (cadrages faits sur un autre serveur pendant un redéploiement)
    "POST /api/admin/frame": async (req, body) => {
      const u = await auth(req); if (!isAdmin(u)) return [403, { error: "admin" }];
      // relit les cadrages en base avant de modifier : pendant un redéploiement, l'ancien et le nouveau serveur tournent ensemble et l'un écraserait le travail de l'autre (12 nov.)
      try { const v = await store.getSetting("frames"); if (v && v.p && v.b) frames = v; } catch (e) {}
      if (body.kind === "s") {   // pastille d'un chapitre du mode histoire (id du chapitre → id du perso), 2 déc.
        const id = String(body.id || ""); if (!/^[a-z]{2,6}[0-9]?-[0-9]{1,3}$/.test(id)) return [400, { error: "bad" }];
        frames.s = frames.s || {};
        if (body.reset) delete frames.s[id];
        else { const f = String(body.f || ""); if (!/^[a-z0-9]{2,12}$/.test(f)) return [400, { error: "bad" }]; frames.s[id] = f; }
        await store.setSetting("frames", frames); console.log(`Pastille du chapitre ${id} modifiée par ${u.name}`);
        return [200, { frames }];
      }
      const id = String(body.id || ""), kind = body.kind === "b" ? "b" : body.kind === "u" ? "u" : body.kind === "a" ? "a" : body.kind === "h" ? "h" : body.kind === "c" ? "c" : "p"; frames.u = frames.u || {}; frames.a = frames.a || {}; frames.h = frames.h || {}; frames.c = frames.c || {}; if (!/^[a-z0-9]{2,12}$/.test(id)) return [400, { error: "bad" }];
      if (body.reset) { delete frames[kind][id]; if (kind === "b") await store.setSetting("bust:" + id, null); await store.setSetting("frames", frames); return [200, { frames }]; }
      const c = body.crop || {}, n = v => Math.round(Number(v) || 0), crop = { x: n(c.x), y: n(c.y), w: Math.max(40, Math.min(1200, n(c.w))) };
      if (kind === "h") {   // accueil : perso affiché (f), grand visuel PC (x,y décalage %, w zoom %) et vignette mobile (tx,ty position %, tw zoom %)
        const cl = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, Math.round(x))) : d; };
        const hh = { x: cl(c.x, -60, 60, 0), y: cl(c.y, -40, 40, 0), w: cl(c.w, 50, 200, 100), tx: cl(c.tx, 0, 100, 50), ty: cl(c.ty, 0, 100, 0), tw: cl(c.tw, 100, 300, 100), t: Date.now().toString(36) };
        if (/^[a-z0-9]{2,12}$/.test(String(c.f || ""))) hh.f = String(c.f);
        frames.h[id] = hh; await store.setSetting("frames", frames); console.log(`Accueil : visuel du mode ${id} modifié par ${u.name}`);
        return [200, { frames }];
      }
      if (kind === "c") {   // portrait d'un compagnon du mode histoire (Bat, Lin…) : position x,y en %, zoom w en % (19 nov.)
        const k = v => Math.max(0, Math.min(100, n(v)));
        frames.c[id] = { x: k(c.x), y: k(c.y), w: Math.max(100, Math.min(400, n(c.w) || 100)), t: Date.now().toString(36) }; await store.setSetting("frames", frames); console.log(`Cadrage du compagnon ${id} modifié par ${u.name}`);
        return [200, { frames }];
      }
      if (kind === "a") {   // carte d'arc du mode histoire : position (x,y en %), zoom (w en %) et perso affiché (f)
        const k = v => Math.max(0, Math.min(100, n(v)));
        const a = { x: k(c.x), y: k(c.y), w: Math.max(100, Math.min(400, n(c.w) || 100)), t: Date.now().toString(36) };
        if (/^[a-z0-9]{2,12}$/.test(String(c.f || ""))) a.f = String(c.f);
        frames.a[id] = a; await store.setSetting("frames", frames); console.log(`Cadrage de la carte ${id} modifié par ${u.name}`);
        return [200, { frames }];
      }
      if (kind === "b") {
        const m = /^data:(image\/(?:webp|png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(String(body.image || ""));
        if (!m) return [400, { error: "image" }];
        const buf = Buffer.from(m[2], "base64"); if (buf.length > 90 * 1024 || buf.length < 100) return [400, { error: "size" }];
        await store.setSetting("bust:" + id, { type: m[1], data: m[2] });
        crop.v = Date.now().toString(36);
      }
      crop.t = Date.now().toString(36);
      frames[kind][id] = crop; await store.setSetting("frames", frames);
      console.log(`Cadrage ${kind === "b" ? "vignette" : "combat"} de ${id} modifié par ${u.name}`);
      return [200, { frames }];
    },
    "GET /api/admin/face": async (req, body, ip, url) => {
      const u = await auth(req); if (!isAdmin(u)) return [403, { error: "admin" }];
      const f = await store.getSetting("face:" + (url.searchParams.get("id") || "")); return [200, { crop: f && f.crop || null }];
    },
    "GET /api/admin/fstats": async req => {
      const u = await auth(req); if (!isAdmin(u)) return [403, { error: "admin" }];
      return [200, fstats];
    },
    "POST /api/admin/fstats/reset": async req => {
      const u = await auth(req); if (!isAdmin(u)) return [403, { error: "admin" }];
      fstats = { since: Date.now(), f: {}, n: { v: 0, a: 0 } }; await store.setSetting("fstats", fstats); console.log(`Stats d'équilibrage remises à zéro par ${u.name}`);
      return [200, fstats];
    },
    "GET /api/admin/users": async req => {
      const u = await auth(req); if (!isAdmin(u)) return [403, { error: "admin" }];
      const list = (await store.listUsers()).map(x => ({ ...x, admin: isAdmin(x), tester: isTesterOnly(x), avatar: x.avatar_v ? `/api/avatar/${x.id}?v=${x.avatar_v}` : null, ipBanned: ipBanned(x.last_ip) }));
      return [200, { users: list, ipBans }];
    },
    // compteur de KO (idée de maxGfive) : chaque perso adverse mis KO, tous modes confondus ; envoyé par le client en fin de combat
    "POST /api/kos": async (req, body) => {
      const u = await auth(req); if (!u) return [401, { error: "auth" }];
      const n = Math.floor(+body.n); if (!(n >= 1 && n <= 20)) return [400, { error: "bad" }];
      const now = Date.now(); if (now - (lastKo.get(u.id) || 0) < 5000) return [429, { error: "slow" }]; lastKo.set(u.id, now);
      const st = u.stats; st.kos = (st.kos || 0) + n; const newCries = [];
      for (const c of (Array.isArray(body.cries) ? body.cries : []).slice(0, 7)) if (PUNK_CRIES.includes(c) && !(st.cries || {})[c]) { st.cries = st.cries || {}; st.cries[c] = Date.now(); newCries.push(c); }   // cris des punks débloqués (combo ou ultime)
      const ach = achCheck(st); await store.saveStats(u.id, st);
      return [200, { user: pubUser(u), ach, newCries }];
    },
    "POST /api/admin/user": async (req, body) => {
      const u = await auth(req); if (!isAdmin(u)) return [403, { error: "admin" }];
      const t = await store.byId(+body.id); if (!t) return [404, { error: "notfound" }];
      if (body.action === "give") {   // rendre un objet à un joueur (objets perdus) : il arrive dans son sac à sa prochaine action dans les Terres désolées
        const item = String(body.item || ""); if (!rpgOk(item)) return [400, { error: "bad" }];
        const n = Math.max(1, Math.min(20, Math.floor(+body.n) || 1)), st = t.stats || {}; st.rpgGift = [...(Array.isArray(st.rpgGift) ? st.rpgGift : []), ...Array(n).fill(item)].slice(-60);
        await store.saveStats(t.id, st); console.log(`Admin ${u.name} : donne ${n} × ${item} à ${t.name}`); return [200, { ok: true }];
      }
      if (isAdmin(t) && body.action !== "reset") return [400, { error: "self" }];
      if (body.action === "reset") {
        const A = "abcdefghjkmnpqrstuvwxyz23456789"; const pw = Array.from(crypto.randomBytes(10), b => A[b % A.length]).join("");
        const salt = crypto.randomBytes(16).toString("hex"); await store.setPassword(t.id, await scrypt(pw, salt), salt);
        console.log(`Admin ${u.name} : mot de passe de ${t.name} réinitialisé`); return [200, { password: pw }];
      }
      if (body.action === "ban" || body.action === "unban") { await store.setBanned(t.id, body.action === "ban"); console.log(`Admin ${u.name} : ${body.action} ${t.name}`); return [200, { ok: true }]; }
      if (body.action === "tester" || body.action === "untester") { if (body.action === "tester") testers.add(t.id); else testers.delete(t.id); await store.setSetting("testers", [...testers]); console.log(`Admin ${u.name} : ${body.action} ${t.name}`); return [200, { ok: true }]; }
      if (body.action === "delete") { await store.deleteUser(t.id); console.log(`Admin ${u.name} : compte ${t.name} supprimé`); return [200, { ok: true }]; }
      return [400, { error: "bad" }];
    },
    "POST /api/admin/ipban": async (req, body) => {
      const u = await auth(req); if (!isAdmin(u)) return [403, { error: "admin" }];
      const ip = String(body.ip || "").trim().slice(0, 64); if (!/^[0-9a-fA-F:.]{3,64}$/.test(ip)) return [400, { error: "bad" }];
      const myIp = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
      if (body.ban && ip === myIp) return [400, { error: "self" }];
      ipBans = ipBans.filter(b => b.ip !== ip);
      if (body.ban) ipBans.push({ ip, t: Date.now(), who: String(body.who || "").slice(0, 32) });
      await store.setSetting("ipbans", ipBans); console.log(`Admin ${u.name} : IP ${ip} ${body.ban ? "bannie" : "débannie"}`);
      return [200, { ipBans }];
    },
    // lecture publique pour les widgets du site hokutolegacy.com (aucune donnée privée)
    "GET /api/public/board": async () => {
      const slim = u => { const p = pubUser(u); return { id: p.id, name: p.name, avatar: p.avatar || null, elo: p.stats ? p.stats.elo : p.elo, look: p.stats && p.stats.look || null, pts: p.stats ? p.stats.pts : p.pts, w: p.stats ? (p.stats.vsW || 0) + (p.stats.aiW || 0) : 0 }; };
      const [elo, pts] = await Promise.all([store.top("elo", 10), store.top("pts", 10)]);
      const k = weekKey(), w = await wkGet(k), r = wkRank(w);
      const prev = wkRank(await wkGet(weekKey(-1))).slice(0, 3).map(e => ({ name: e.name, cost: e.cost, rounds: e.rounds, lost: e.lost, team: e.team }));
      return [200, { at: Date.now(), online: onlineList().length, elo: elo.map(slim), pts: pts.map(slim),
        weekly: { week: k, ends: weekKey(1), foe: w.foe || [], n: r.length, top: r.slice(0, 10).map(e => ({ name: e.name, cost: e.cost, rounds: e.rounds, lost: e.lost, team: e.team })), prev, prize: WK_PRIZE } }];
    },
    "GET /api/top": async (req, body, ip, url) => {
      const k = url.searchParams.get("kind"), kind = k === "pts" || k === "surv" || k === "dojo" ? k : "elo";
      return [200, { kind, list: (await store.top(kind, 50)).map(slimUser) }];
    }
  };

  // extensions (tournois) : accès aux routes, à l'auth et au règlement des matchs
  const ext = { routes, auth, pubUser, store, getDuel, hasDuel, matches, onSettle: fn => settleHooks.push(fn), settle };
  require("./tourney").install(ext);

  const locks = new Map();   // jeton -> dernière requête en cours de ce joueur
  async function handle(req, res) {
    const url = new URL(req.url, "http://x");
    const send = (code, obj, extra) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra }); res.end(JSON.stringify(obj)); };
    const fm = /^\/api\/face\/([a-z0-9]{2,12})$/.exec(url.pathname);
    if (req.method === "GET" && fm) {
      try { const f = await store.getSetting("face:" + fm[1]); if (!f || !f.data) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { "Content-Type": f.type || "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" }); return res.end(Buffer.from(f.data, "base64")); }
      catch (e) { res.writeHead(500); return res.end(); }
    }
    const bm = /^\/api\/bust\/([a-z0-9]{2,12})$/.exec(url.pathname);
    if (req.method === "GET" && bm) {
      try { const f = await store.getSetting("bust:" + bm[1]); if (!f || !f.data) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { "Content-Type": f.type || "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" }); return res.end(Buffer.from(f.data, "base64")); }
      catch (e) { res.writeHead(500); return res.end(); }
    }
    const am = /^\/api\/avatar\/(\d+)$/.exec(url.pathname);
    if (req.method === "GET" && am) {
      try { const a = await store.avatar(+am[1]); if (!a) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { "Content-Type": a.type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" }); return res.end(a.buf); }
      catch (e) { res.writeHead(500); return res.end(); }
    }
    let fn = routes[req.method + " " + url.pathname];
    const tm = /^\/api\/tourney\/([A-Z]{5})(?:\/(join|leave|start|award|kick))?$/.exec(url.pathname);
    if (!fn && tm) { const f = routes[req.method + " /api/tourney/:code" + (tm[2] ? "/" + tm[2] : "")]; if (f) fn = (rq, b, ip, u) => f(rq, b, ip, u, tm[1]); }
    if (!fn) return send(404, { error: "notfound" });
    // pendant la maintenance : seules la connexion, la lecture et l'admin restent ouvertes
    const open = req.method === "GET" || ["/api/login", "/api/logout", "/api/admin/maintenance", "/api/match/end"].includes(url.pathname);
    if (maintOn() && !open) { const u = await auth(req).catch(() => null); if (!isAdmin(u)) return send(503, { error: "maintenance" }); }
    let raw = "", big = false;
    req.on("data", c => { raw += c; if (raw.length > 150 * 1024) { big = true; req.destroy(); } });
    req.on("end", async () => {
      if (big) return;
      let body = {}; if (raw) { try { body = JSON.parse(raw); } catch (e) { return send(400, { error: "json" }); } }
      if (!body || typeof body !== "object" || Array.isArray(body)) body = {};
      const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
      const run = async () => {
        try { const [code, obj] = await fn(req, body, ip, url); send(code, obj, url.pathname.startsWith("/api/public/") ? { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=60" } : undefined); }
        catch (e) { console.error("api", url.pathname, e.message); send(500, { error: "server" }); }
      };
      // un joueur à la fois : chaque route lit les stats, les modifie puis les réécrit en entier. Deux requêtes simultanées du même joueur
      // (fin de combat + compteur de KO, par exemple) s'écrasaient l'une l'autre : butin ou points perdus. Elles passent maintenant l'une après l'autre.
      const key = req.method !== "GET" && /^Bearer [0-9a-f]{64}$/.test(req.headers.authorization || "") ? req.headers.authorization : "";
      if (!key) return run();
      const next = (locks.get(key) || Promise.resolve()).then(run, run); locks.set(key, next);
      next.finally(() => { if (locks.get(key) === next) locks.delete(key); });
    });
  }
  return { handle, ipBanned, auth, isAdmin };
}

module.exports = { jsonStore, pgStore, makeAccounts };
