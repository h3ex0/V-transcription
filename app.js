/* LiveCaptions – call assist
   Live speech -> transcript -> auto-capture (name, company, services, card). */
(() => {
'use strict';
const $ = id => document.getElementById(id);

/* ───────────────────────── dictionaries ───────────────────────── */
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const COMPANIES = (window.PROVIDERS || []).map(p => {
  const up = x => x.charAt(0).toUpperCase() + x.slice(1);
  const names = [p.name, ...(p.aka || [])].map(x => x.toLowerCase())
    .filter((x,i,arr) => arr.indexOf(x) === i).sort((a,b) => b.length - a.length)
    .map(x => escRe(p.cs ? up(x) : x).replace(/\s+/g, '[\\s-]?'));
  const body = '(?<![\\w&+])(?:' + names.join('|') + ')(?![\\w])';
  // ambiguous common words (Cox, Dish, Max…) only count when capitalised in the transcript
  const re = new RegExp(body, p.cs ? 'g' : 'gi');
  return { id: p.name.toLowerCase().replace(/[^a-z0-9]+/g,'-'), name:p.name, color:p.color, re, cs:!!p.cs, p };
});
const CHANNELS = (window.CHANNELS || []).map(c => {
  const up = x => x.charAt(0).toUpperCase() + x.slice(1);
  const names = [c.name, ...(c.aka || [])].map(x => x.toLowerCase().replace(/[!+]$/,''))
    .filter((x,i,arr) => x && arr.indexOf(x) === i).sort((a,b) => b.length - a.length)
    .map(x => escRe(c.cs ? up(x) : x).replace(/\\ /g, '[\\s-]?').replace(/\s+/g, '[\\s-]?'));
  const re = new RegExp('(?<![\\w&+])(?:' + names.join('|') + ')(?![\\w])', c.cs ? 'g' : 'gi');
  return { name:c.name, cat:c.cat, re };
});
const CHAN_NUM = { zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20 };
const LOCAL_RE = /\b(local (?:channels?|stations?|networks?|news|programming|tv|broadcast(?:s|ers)?)|locals|over[- ]the[- ]air|antenna channels)\b/gi;
const CHAN_N_RE = /\bchannels?\s+(\d{1,4}|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\b/gi;
const CALLSIGN_RE = /\b([WK][A-Z]{2,3})(?:[- ]?(?:TV|DT|HD))?\b/g;
const NOT_CALLSIGN = new Set(['WIFI','WTF','KFC','WWE','WWF','KIDS','WHAT','WITH','WILL','WELL','WHEN','WERE','KIND','KEEP','KNOW','WANT','WEEK','WORK','WANT','WAIT','WENT','WORD','KEPT','KNEW']);
const SERVICES = [
  { id:'tv',        label:'TV',            color:'#a78bfa', re:/\b(tv|t\.v\.|television|cable|channels?|dvr|set[- ]top)\b/gi },
  { id:'internet',  label:'Internet',      color:'#22d3ee', re:/\b(internet|wi-?fi|broadband|router|modem|fiber|gig(?:abit)?)\b/gi },
  { id:'phone',     label:'Home phone',    color:'#34d399', re:/\b(landline|home phone|voice (?:line|service))\b/gi },
  { id:'mobile',    label:'Mobile',        color:'#fb923c', re:/\b(mobile|cell(?:ular| ?phone)?|wireless|sim card)\b/gi },
  { id:'streaming', label:'Streaming',     color:'#f472b6', re:/\b(streaming|stream|netflix|hulu|peacock|hbo|max)\b/gi },
  { id:'security',  label:'Home security', color:'#facc15', re:/\b(security(?! (?:code|number))|alarm|camera)s?\b/gi },
];
const BRAND = {
  visa:  { name:'VISA',       label:'Visa',             len:[16], cvv:3, gaps:[4,8,12], g1:'#1d4ed8', g2:'#0ea5e9', pill:'#3b82f6' },
  mc:    { name:'MASTERCARD', label:'Mastercard',       len:[16], cvv:3, gaps:[4,8,12], g1:'#27272a', g2:'#b45309', pill:'#f97316' },
  amex:  { name:'AMEX',       label:'American Express', len:[15], cvv:4, gaps:[4,10],   g1:'#0f766e', g2:'#22d3ee', pill:'#14b8a6' },
  disc:  { name:'DISCOVER',   label:'Discover',         len:[16], cvv:3, gaps:[4,8,12], g1:'#9a3412', g2:'#fb923c', pill:'#fb923c' },
  diners:{ name:'DINERS',     label:'Diners Club',      len:[14], cvv:3, gaps:[4,10],   g1:'#334155', g2:'#64748b', pill:'#94a3b8' },
  jcb:   { name:'JCB',        label:'JCB',              len:[16], cvv:3, gaps:[4,8,12], g1:'#14532d', g2:'#22c55e', pill:'#22c55e' },
  union: { name:'UNIONPAY',   label:'UnionPay',         len:[16], cvv:3, gaps:[4,8,12], g1:'#7f1d1d', g2:'#0e7490', pill:'#ef4444' },
  none:  { name:'',           label:'Card',             len:[16], cvv:3, gaps:[4,8,12], g1:'#312e81', g2:'#6d28d9', pill:'#6d28d9' },
};
const SPOKEN_BRANDS = [
  ['visa', /\bvisa\b/i], ['mc', /\b(master ?card|mastercard)\b/i], ['amex', /\b(amex|american express)\b/i],
  ['disc', /\bdiscover\b/i], ['diners', /\bdiners( club)?\b/i], ['jcb', /\bj\.? ?c\.? ?b\.?\b/i], ['union', /\bunion ?pay\b/i],
];

/* ───────────────────────── state ───────────────────────── */
const S = {
  listening:false, demo:false, speaker:'auto', callStart:0, awaitName:0,
  phone:'', zip:'', phoneManual:false, zipManual:false,
  names:[], first:'', last:'', nameWeak:false, channels:[], local:false,
  name:'', nameManual:false,
  companies:[],            // [{id|null, name, color}]
  services:new Set(),
  lines:[],                // {t, text, card}
  card:{ digits:'', preview:'', exp:'', cvv:'', holder:'', active:false, manual:false,
         armedUntil:0, spoken:'', lastDigitAt:0, pending:null, pendingUntil:0, secured:false, changeAt:0 },
};

/* ───────────────────────── helpers ───────────────────────── */
const esc = s => s.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const cap = s => s.replace(/(^|[\s'-])([a-z])/g, (_,a,b) => a + b.toUpperCase());
const hhmmss = d => d.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});

/* ───────────────────────── digit parsing ─────────────────────────
   Understands: 4111, "four one one one", "oh", "double four", "forty one",
   "twenty twenty eight", and tolerant homophones (for / to / won …).   */
const ONES = {zero:0,oh:0,o:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9};
const HOMO = {to:2,too:2,for:4,fore:4,won:1,ate:8,tree:3,free:3,sex:6,fife:5};
const TEENS = {ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19};
const TENS = {twenty:2,thirty:3,forty:4,fourty:4,fifty:5,sixty:6,seventy:7,eighty:8,ninety:9};

function digitRuns(text){
  const toks = [];
  const re = /[A-Za-z0-9']+/g; let m;
  while ((m = re.exec(text))) toks.push({ w:m[0].toLowerCase(), s:m.index, e:m.index+m[0].length });
  // classify
  const kind = toks.map(t => /^\d+$/.test(t.w) ? 'd' : (t.w in ONES && t.w !== 'o') || t.w in TEENS || t.w in TENS || t.w==='double' || t.w==='triple' ? 'd'
                  : (t.w==='o' || t.w in HOMO) ? 'h' : null);
  // homophone only counts when touching a definite digit token
  for (let pass=0; pass<3; pass++)
    kind.forEach((k,i) => { if (k==='h' && (kind[i-1]==='d' || kind[i+1]==='d')) kind[i]='d'; });
  const runs = []; let cur = null;
  for (let i=0; i<toks.length; i++){
    if (kind[i] !== 'd'){ cur = null; continue; }
    const t = toks[i], w = t.w; let d = '';
    if (/^\d+$/.test(w)) d = w;
    else if (w in TEENS) d = String(TEENS[w]);
    else if (w in TENS){
      const nx = toks[i+1];
      if (nx && kind[i+1]==='d' && nx.w in ONES && ONES[nx.w] > 0 && nx.w!=='o'){ d = TENS[w]+''+ONES[nx.w]; i++; t.e = nx.e; }
      else d = TENS[w]+'0';
    }
    else if (w==='double' || w==='triple'){
      const nx = toks[i+1];
      const v = nx && (nx.w in ONES ? ONES[nx.w] : nx.w in HOMO ? HOMO[nx.w] : /^\d$/.test(nx.w) ? +nx.w : null);
      if (v === null || v === undefined) { cur = null; continue; }
      d = String(v).repeat(w==='double'?2:3); i++; t.e = nx.e;
    }
    else d = String(w in ONES ? ONES[w] : HOMO[w]);
    if (!cur){ cur = { digits:'', start:t.s, end:t.e }; runs.push(cur); }
    cur.digits += d; cur.end = t.e;
  }
  return runs;
}

/* ───────────────────────── card utils ───────────────────────── */
function digitBrand(d){
  if (/^4/.test(d)) return 'visa';
  if (/^(5[1-5]|2(2[2-9][1-9]|2[3-6]|27[01]|2720))/.test(d)) return 'mc';
  if (/^3[47]/.test(d)) return 'amex';
  if (/^(6011|65|64[4-9]|622(12[6-9]|1[3-9]|[2-8]|9[01]|92[0-5]))/.test(d)) return 'disc';
  if (/^62/.test(d)) return 'union';
  if (/^(30[0-5]|36|38|39)/.test(d)) return 'diners';
  if (/^35(2[89]|[3-8])/.test(d)) return 'jcb';
  return 'none';
}
// number prefix wins; before enough digits are known, fall back to a brand the customer said aloud
function brandOf(d){ const b = digitBrand(d); return b !== 'none' ? b : (S.card.spoken || 'none'); }
const expectedLen = d => BRAND[brandOf(d)].len[0];
function luhn(d){
  let sum=0, alt=false;
  for (let i=d.length-1;i>=0;i--){ let n=+d[i]; if(alt){n*=2; if(n>9)n-=9;} sum+=n; alt=!alt; }
  return d.length>=12 && sum%10===0;
}
function groupDigits(d){
  const gaps = BRAND[brandOf(d)].gaps; let out='';
  for (let i=0;i<d.length;i++){ if (gaps.includes(i)) out+=' '; out+=d[i]; }
  return out;
}
function parseExpiry(d){
  let m,y;
  if (d.length===3){ m=d[0]; y=d.slice(1); }
  else if (d.length===4){ m=d.slice(0,2); y=d.slice(2); }
  else if (d.length>=5){ m=d.slice(0,d.length-4); y=d.slice(-2); }
  else return null;
  if (+m<1 || +m>12) return null;
  return m.padStart(2,'0') + '/' + y;
}

/* ───────────────────────── entity extraction ───────────────────────── */
const STOP = new Set(('calling looking trying having interested with from at a an the just not here so and but going planning wanting ' +
  'wondering actually currently still also very really sorry good fine great okay ok ready new on in to for about your my yes no sure ' +
  'probably happy glad thinking hoping been getting paying one customer of is it how what who need want would like wanted can could ' +
  'please thanks thank you i im speaking calling today again back there then now having having doing trying using phone told sir mam ' +
  'speaking xfinity comcast directv spectrum charter verizon cox optimum dish frontier').split(/\s+/));
const NM = "([A-Za-z][A-Za-z'-]+)(?:\\s+([A-Za-z][A-Za-z'-]+))?", NM_CAP = "([A-Z][a-z'-]+)(?:\\s+([A-Z][a-z'-]+))?";
const RELS = 'wife|husband|spouse|partner|son|daughter|mother|mom|father|dad|brother|sister|roommate|friend|girlfriend|boyfriend|landlord|grandmother|grandfather|aunt|uncle|neighbor|boss|assistant|nephew|niece';
const HOLDER_RE = /\bname on (?:the |my )?card(?: is|'s)?\s+([A-Za-z][A-Za-z'-]+)(?:\s+([A-Za-z][A-Za-z'-]+))?(?:\s+([A-Za-z][A-Za-z'-]+))?/i;
['perfect','alright','welcome','please','maam','hello','hi','hey','morning','afternoon','evening','calling','great','okay','thanks','thank','sir','yes','yeah','sure','right','correct','absolutely','definitely','certainly','excellent','awesome','wonderful','fantastic','actually','basically','honestly','unfortunately','anyway','later','tomorrow','monday','tuesday','wednesday','thursday','friday','saturday','sunday','january','february','march','april','june','july','august','september','october','november','december','spanish','english','american','canadian','mexican','state','city','county']
  .forEach(w => STOP.add(w));
/* every pattern: g = index of the first-name capture group; role = label shown on the chip */
const NAME_PATTERNS = [
  { re:new RegExp("\\b(?:my (?:full |first |last )?name(?: is|'s)|name(?: is|'s)|you(?:'re| are) speaking (?:with|to)|speaking with|call me)\\s+"+NM, 'gi'), g:1, weak:false, role:(w)=>w==='agent'?'Agent':'Customer' },
  { re:new RegExp("\\b(?:this is|i am|i'm|it's|its)\\s+"+NM_CAP, 'g'), g:1, weak:true, role:(w)=>w==='agent'?'Agent':'Customer' },
  { re:new RegExp("\\b(?:first name(?: is)?)\\s+"+NM, 'gi'), g:1, weak:false, part:'first', role:(w)=>w==='agent'?'Agent':'Customer' },
  { re:new RegExp("\\b(?:last name|surname)(?: is)?\\s+"+NM, 'gi'), g:1, weak:false, part:'last', role:(w)=>w==='agent'?'Agent':'Customer' },
  { re:new RegExp("\\b[Mm]y ("+RELS+")(?:'s name)?(?: name)?(?: is| named|,)?\\s+"+NM_CAP, 'g'), g:2, weak:false, role:(w,m)=>cap(m[1]) },
  { re:new RegExp("\\b(?:account (?:is )?(?:under|in the name of|holder is|belongs to)|under the name(?: of)?|in the name of|primary (?:account )?holder(?: is)?)\\s+"+NM_CAP, 'gi'), g:1, weak:false, role:()=>'Account holder', cs:true },
  { re:new RegExp("\\bauthorized (?:user|person|contact|party)(?: is)?\\s+"+NM_CAP, 'gi'), g:1, weak:false, role:()=>'Authorized user', cs:true },
  { re:new RegExp("\\b(?:[Hh]i|[Hh]ello|[Tt]hanks|[Tt]hank you|[Oo]kay|[Aa]lright|[Pp]erfect|[Gg]reat|[Ss]ure|[Gg]ood (?:morning|afternoon|evening)),?\\s+(?:(?:Mr|Mrs|Ms|Miss)\\.?\\s+)?"+NM_CAP, 'g'), g:1, weak:true, addressed:true, role:(w)=>w==='agent'?'Customer':'Agent' },
  { re:new RegExp("\\b(?:Mr|Mrs|Ms|Miss)\\.?\\s+"+NM_CAP, 'g'), g:1, weak:true, addressed:true, role:(w)=>w==='agent'?'Customer':'Agent' },
];
const isEntityWord = w => [...COMPANIES, ...SERVICES, ...CHANNELS].some(c => { c.re.lastIndex = 0; const r = c.re.test(w); c.re.lastIndex = 0; return r; });
function findNames(text, who){
  const out = [], seen = new Set();
  for (const P of NAME_PATTERNS){
    P.re.lastIndex = 0; let m;
    while ((m = P.re.exec(text))){
      const w1 = m[P.g], w2 = m[P.g+1];
      if (!w1 || STOP.has(w1.toLowerCase()) || isEntityWord(w1)) continue;
      const parts = [w1]; if (w2 && !STOP.has(w2.toLowerCase()) && !isEntityWord(w2)) parts.push(w2);
      const str = parts.join(' '), start = m.index + m[0].indexOf(w1);
      const key = start + ':' + str.toLowerCase(); if (seen.has(key)) continue; seen.add(key);
      out.push({ name: cap(str.toLowerCase()), start, end: start + str.length, weak: P.weak, part: P.part, role: P.role(who, m), addressed: !!P.addressed });
    }
  }
  return out.sort((a,b) => a.start - b.start);
}
const findName = text => findNames(text, 'customer').find(n => !n.part && n.role === 'Customer' && !n.addressed) || null;

const nameKey = s => s.toLowerCase().split(/\s+/).filter(Boolean);
const sameName = (a, b) => { const x = nameKey(a), y = nameKey(b), [sm, lg] = x.length <= y.length ? [x,y] : [y,x]; return sm.every(t => lg.includes(t)); };
function addOther(role, name){
  const i = S.names.findIndex(n => sameName(n.name, name));
  if (i >= 0){ if (name.length > S.names[i].name.length){ S.names[i].name = name; return true; } return false; }
  if (S.name && sameName(S.name, name) && role !== 'Agent') return false;
  if (role === 'Agent' && S.names.some(n => n.role === 'Agent')) return false;     // one agent name is enough
  S.names.push({ name, role }); if (S.names.length > 12) S.names.shift(); return true;
}
function addName(n){
  if (n.part){                                       // "first name is X … last name is Y"
    if (n.role !== 'Customer') return false;
    S[n.part === 'first' ? 'first' : 'last'] = n.name;
    const full = [S.first, S.last].filter(Boolean).join(' ');
    if (!S.nameManual && full && S.name !== full){ S.name = full; S.nameWeak = false; return true; }
    return false;
  }
  if (n.role === 'Customer'){
    if (n.weak && n.addressed && S.name) return false;      // "Thanks, Maria" only matters when we have nobody yet
    if (S.nameManual) return S.name && !sameName(S.name, n.name) && !n.weak ? addOther('Also on call', n.name) : false;
    if (!S.name){ S.name = n.name; S.nameWeak = n.weak; return true; }
    if (sameName(S.name, n.name)){
      if (n.name.length > S.name.length){ S.name = n.name; S.nameWeak = S.nameWeak && n.weak; return true; }
      if (!n.weak && S.nameWeak){ S.nameWeak = false; return true; }
      return false;
    }
    if (S.nameWeak && !n.weak){ S.name = n.name; S.nameWeak = false; return true; }   // a stated name beats an inferred one
    return n.weak ? false : addOther('Also on call', n.name);
  }
  if (n.weak && n.role === 'Agent' && S.names.some(x => x.role === 'Agent')) return false;
  return addOther(n.role, n.name);
}

function allMatches(text){
  const ranges = [];
  COMPANIES.forEach(c => { c.re.lastIndex = 0; let m; while((m = c.re.exec(text))) ranges.push({s:m.index,e:m.index+m[0].length,cls:'co',ref:c}); });
  SERVICES.forEach(c => { c.re.lastIndex = 0; let m; while((m = c.re.exec(text))) ranges.push({s:m.index,e:m.index+m[0].length,cls:'sv',ref:c}); });
  CHANNELS.forEach(c => { c.re.lastIndex = 0; let m; while((m = c.re.exec(text))) ranges.push({s:m.index,e:m.index+m[0].length,cls:'ch',ref:{name:c.name,cat:c.cat}}); });
  LOCAL_RE.lastIndex = 0; { let m; while((m = LOCAL_RE.exec(text))) ranges.push({s:m.index,e:m.index+m[0].length,cls:'ch',ref:{name:'Local channels',cat:'local',local:true}}); }
  CHAN_N_RE.lastIndex = 0; { let m; while((m = CHAN_N_RE.exec(text))){ const n = /^\d/.test(m[1]) ? m[1] : CHAN_NUM[m[1].toLowerCase()]; ranges.push({s:m.index,e:m.index+m[0].length,cls:'ch',ref:{name:'Channel ' + n,cat:'other'}}); } }
  CALLSIGN_RE.lastIndex = 0; { let m; while((m = CALLSIGN_RE.exec(text))) if (!NOT_CALLSIGN.has(m[1])) ranges.push({s:m.index,e:m.index+m[0].length,cls:'ch',ref:{name:m[0].replace(/[- ]/g,'-').toUpperCase(),cat:'local'}}); }
  // a match inside a longer match of the same kind ("Fox" inside "Fox News") is dropped
  return ranges.filter(r => !ranges.some(o => o !== r && o.cls === r.cls && o.s <= r.s && o.e >= r.e && (o.e - o.s) > (r.e - r.s)));
}

function extractEntities(text, final, who, namesOnly){
  who = who || 'customer';
  if (namesOnly){ let ch = false; if (final) findNames(text, who).forEach(n => { if (addName(n)) ch = true; }); if (ch) renderInfo(); return; }
  const found = allMatches(text);
  let changed = false;
  found.forEach(r => {
    if (r.cls==='co' && !S.companies.some(c => c.id===r.ref.id)){ S.companies.push({id:r.ref.id,name:r.ref.name,color:r.ref.color}); changed = true; }
    if (r.cls==='sv' && !S.services.has(r.ref.id)){ S.services.add(r.ref.id); changed = true; }
  });
  found.forEach(r => {
    if (r.cls !== 'ch') return;
    if (r.ref.local){ if (!S.local){ S.local = true; changed = true; } return; }
    if (r.ref.cat === 'local' && !S.local){ S.local = true; changed = true; }
    if (!S.channels.some(c => c.name === r.ref.name)){ S.channels.push({ name:r.ref.name, cat:r.ref.cat }); changed = true; }
  });
  if (final) findNames(text, who).forEach(n => { if (addName(n)) changed = true; });
  if (final && !S.nameManual && !S.name && S.awaitName > Date.now() && !findNames(text, 'customer').length && !found.length){
    const w = text.replace(/[.,!?]/g,'').trim().split(/\s+/).filter(x => !/^(it's|its|yes|yeah|sure|um|uh|okay|ok|hi|hello|hey|so|and|the|my|is|this)$/i.test(x));
    if (w.length>=1 && w.length<=3 && w.every(x => /^[A-Za-z][A-Za-z'-]+$/.test(x) && !STOP.has(x.toLowerCase()))){
      S.name = cap(w.join(' ').toLowerCase()); S.nameWeak = false; S.awaitName = 0; changed = true;
    }
  }
  if (final){
    const h = text.match(HOLDER_RE);
    if (h && !S.card.holder){ S.card.holder = cap(h.slice(1).filter(Boolean).filter(w=>!STOP.has(w.toLowerCase())).join(' ').toLowerCase()); changed = true; }
  }
  if (changed) renderInfo();
}

/* ───────────────────────── card capture ───────────────────────── */
const CARD_WORDS = /\b(card|credit|debit|visa|master ?card|amex|american express|discover|payment)\b/i;
const NON_CARD   = /\b(phone|call ?back|zip|postal|account|address|street|social|ssn|apartment|apt|order)\b/i;
const EXP_WORDS  = /\b(expir\w*|exp)\b/gi;
const CVV_WORDS  = /\b(cvv|cvc|security code|verification (?:code|number))\b/gi;
const CHAN_WORDS = /\bchannels?\b/gi;
const PHONE_WORDS = /\b(phone(?: number)?|call me at|reach me at|call ?back number|cell(?: number)?|mobile number|contact number)\b/gi;
const ZIP_WORDS  = /\b(zip(?: ?code)?|postal code)\b/gi;
const CORRECTION = /\b(no wait|wait no|sorry|start over|start again|let me start|that'?s wrong|wrong number|scratch that|correction|hold on)\b/i;
const NAME_ASK   = /\b(your (?:full |first |last )?name|who am i (?:speaking|talking)|may i (?:ask )?(?:who|your name))\b/i;
const AGENT_RE   = /\b(thank(?:s| you) for (?:calling|contacting|choosing)|how (?:can|may) i (?:help|assist)|(?:can|may|could) i (?:please )?(?:get|have|grab|take)|can you (?:please )?(?:confirm|verify|spell|read|give)|let me (?:pull|check|verify|look|see|get|go ahead|set|confirm|transfer|put)|i can (?:help|set|see|get|offer|do|go)|i(?:'ll| will) (?:go ahead|get|set|send|process|be|just)|to (?:confirm|verify)|for (?:security|verification)|is that (?:correct|right)|did i get that|have a (?:great|good|wonderful)|anything else|one moment|bear with me|what(?:'s| is) (?:your|the) |which (?:card|service|package|plan)|would you like|are you (?:looking|interested|still)|our (?:plans?|packages?|offers?)|per month|promotion|what card|read that back)\b/i;
const validPrefix = d => digitBrand(d) !== 'none';
const fmtPhone = d => { if (d.length===11 && d[0]==='1') d = d.slice(1); return d.length===10 ? `(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6)}` : null; };

function ownerRuns(text){
  // assign each digit run to 'exp' | 'cvv' | null (card number) by the nearest preceding keyword
  const marks = [];
  let m;
  EXP_WORDS.lastIndex = 0; while((m = EXP_WORDS.exec(text))) marks.push({i:m.index+m[0].length,t:'exp'});
  CVV_WORDS.lastIndex = 0; while((m = CVV_WORDS.exec(text))) marks.push({i:m.index+m[0].length,t:'cvv'});
  PHONE_WORDS.lastIndex = 0; while((m = PHONE_WORDS.exec(text))) marks.push({i:m.index+m[0].length,t:'phone'});
  ZIP_WORDS.lastIndex = 0; while((m = ZIP_WORDS.exec(text))) marks.push({i:m.index+m[0].length,t:'zip'});
  CHAN_WORDS.lastIndex = 0; while((m = CHAN_WORDS.exec(text))) marks.push({i:m.index+m[0].length,t:'chan'});
  marks.sort((a,b) => a.i-b.i);
  const runs = digitRuns(text);
  runs.forEach(r => { r.owner = null; marks.forEach(k => { if (k.i <= r.start) r.owner = k.t; }); });
  return { runs, marks, lastMark: marks[marks.length-1] };
}

function setCardDigits(d){
  const c = S.card; d = d.slice(0,19);
  if (d !== c.digits){ c.digits = d; c.changeAt = performance.now(); }
}

function extractCard(text, final){
  const c = S.card, now = Date.now();
  if (c.secured && final && !c.active && c.digits.length >= expectedLen(c.digits)) return;
  const lower = text.toLowerCase();
  if (CARD_WORDS.test(lower)) c.armedUntil = now + 60000;
  if (final && !c.manual) for (const [k,re] of SPOKEN_BRANDS) if (re.test(text)){ c.spoken = k; c.changeAt = performance.now(); break; }
  if (final && !c.manual && CORRECTION.test(lower) && c.digits && c.digits.length < expectedLen(c.digits)){
    setCardDigits(''); c.active = true; c.lastDigitAt = now; c.armedUntil = now + 60000; toast('Card digits cleared — listening again');
  }
  const { runs, lastMark } = ownerRuns(text);
  const segmentOnlyDigits = runs.length===1 && text.replace(/[^A-Za-z0-9]/g,'').length <= runs[0].digits.length+6;
  let preview = '';
  let tail = c.digits;

  runs.forEach(r => {
    let owner = r.owner;
    if (!owner && c.pending && now < c.pendingUntil) owner = c.pending;
    if (owner==='exp'){
      if (!final) return;
      const e = parseExpiry(r.digits); if (e){ c.exp = e; c.pending = null; renderCard(); }
      return;
    }
    if (owner==='cvv'){
      if (!final) return;
      if (r.digits.length>=3 && r.digits.length<=4){ c.cvv = r.digits; c.pending = null; renderCard(); }
      return;
    }
    if (owner==='chan') return;                // "channel 11" is not part of a card number
    if (owner==='phone'){
      if (!final) return; const ph = fmtPhone(r.digits);
      if (ph && !S.phoneManual){ S.phone = ph; c.pending = null; renderInfo(); }
      return;
    }
    if (owner==='zip'){
      if (!final) return;
      if (r.digits.length>=5 && !S.zipManual){ S.zip = r.digits.slice(0,5); c.pending = null; renderInfo(); }
      return;
    }
    // a bare 10-digit run with no card context is a phone number, not a card
    if (!owner && !(now < c.armedUntil || c.active) && /^1?\d{10}$/.test(r.digits) && r.digits.length <= 11){
      if (final && !S.phoneManual && !S.phone){ S.phone = fmtPhone(r.digits); renderInfo(); }
      return;
    }
    // card number run
    if (c.manual) return;
    const armed = now < c.armedUntil || c.active ||
      (S.smart && tail.length===0 && r.digits.length>=8 && validPrefix(r.digits) && !NON_CARD.test(lower));
    if (!armed) return;
    if (r.digits.length < 2 && !segmentOnlyDigits) return;
    const room = Math.max(0, (tail.length ? expectedLen(tail) : 19) - tail.length);
    const take = r.digits.slice(0, room || 0);
    if (!take && tail.length) return;
    if (final){ tail += take; }
    else preview += take;
  });

  // keyword with no digits after it yet → remember what the next digits are for
  if (final && lastMark && lastMark.t !== 'chan' && !runs.some(r => r.start >= (lastMark.i))){ c.pending = lastMark.t; c.pendingUntil = now + 20000; }

  if (final){
    if (tail !== c.digits){
      c.active = true; c.lastDigitAt = now; setCardDigits(tail);
      if (c.digits.length >= expectedLen(c.digits)){
        c.active = false; c.armedUntil = 0;
        if ($('autoSecure').checked) secure(true);
      }
    }
    c.preview = '';
  } else {
    const room = Math.max(0, (c.digits ? expectedLen(c.digits) : 19) - c.digits.length);
    const p = preview.slice(0, room);
    if (p !== c.preview){ c.preview = p; c.changeAt = performance.now(); if (p) c.lastDigitAt = now; }
  }
  renderCard();
}

/* ───────────────────────── transcript ───────────────────────── */
function lineHtml(text, hasCard, who){
  const ranges = allMatches(text);
  findNames(text, who || 'customer').forEach(n => ranges.push({s:n.start,e:n.end,cls:'nm'}));
  if (hasCard) ownerRuns(text).runs.forEach(r => { if (r.digits.length>=2) ranges.push({s:r.start,e:r.end,cls:'cd',digits:true}); });
  ranges.sort((a,b) => a.s-b.s || b.e-a.e);
  let out='', pos=0;
  for (const r of ranges){
    if (r.s < pos) continue;
    out += esc(text.slice(pos, r.s));
    let seg = text.slice(r.s, r.e);
    if (r.digits && S.card.secured) seg = '••••';
    out += `<mark class="${r.cls}">${esc(seg)}</mark>`;
    pos = r.e;
  }
  return out + esc(text.slice(pos));
}
const EMPTY_HTML = $('empty').outerHTML;   // captured once — #empty is replaced as soon as the first line arrives
function renderFeed(stick=true){
  const feed = $('feed');
  const rows = S.lines.map((l,i) => `<div class="line ${l.who||'customer'}"><time>${hhmmss(l.t)}</time><p><button type="button" class="who ${l.who||'customer'}" data-flip="${i}" title="Wrong speaker? Click to switch">${l.who==='agent'?'Agent':'Customer'}</button>${lineHtml(l.text, l.card, l.who)}</p></div>`).join('');
  feed.innerHTML = rows || EMPTY_HTML;
  if (stick) feed.scrollTop = feed.scrollHeight;
}
function addLine(text, who){
  const hasCard = ownerRuns(text).runs.some(r => r.digits.length>=2);
  S.lines.push({ t:new Date(), text, card:hasCard, who });
  if (!S.callStart) S.callStart = Date.now();
  renderFeed(); persist();
}

function setCaption(finalText, interim, who){
  $('capWho').textContent = (finalText || interim) && who ? (who === 'agent' ? 'Agent' : 'Customer') : '';
  $('capFinal').textContent = finalText || '';
  $('capInterim').textContent = interim || '';
}
let capTimer = 0;
function showInterim(t, who){ clearTimeout(capTimer); setCaption('', t, who); }
function showFinal(t, who){
  setCaption(t, '', who); clearTimeout(capTimer);
  capTimer = setTimeout(() => setCaption('', ''), 5000);
}

/* who is talking?  Auto = script heuristics (agent phrases); otherwise the manual toggle */
function classify(text){ return S.speaker !== 'auto' ? S.speaker : (AGENT_RE.test(text) ? 'agent' : 'customer'); }
const ignoreAgent = () => $('ignoreAgent').checked;

/* drop echoes / replayed finals so the same sentence is never captioned twice */
const recent = [];
function isDuplicate(text){
  const n = text.toLowerCase().replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ').trim(), now = Date.now();
  while (recent.length && now - recent[0].t > 10000) recent.shift();
  const digitish = digitRuns(text).some(r => r.digits.length >= 3);
  const win = digitish ? 1500 : 8000;
  const dup = recent.some(p => now - p.t < win && (p.n === n ||
    (!digitish && n.length > 12 && (p.n.includes(n) || n.includes(p.n)) && Math.min(p.n.length,n.length)/Math.max(p.n.length,n.length) > .8)));
  if (!dup) recent.push({ n, t:now }); else S.dupes = (S.dupes||0) + 1;
  return dup;
}

/* the agent's own lines never fill fields — they only tell us what the customer will say next */
function armFromAgent(text){
  const c = S.card, now = Date.now();
  if (CARD_WORDS.test(text)) c.armedUntil = now + 60000;
  const { lastMark } = ownerRuns(text);
  if (lastMark && lastMark.t !== 'chan'){ c.pending = lastMark.t; c.pendingUntil = now + 20000; }
  if (NAME_ASK.test(text)) S.awaitName = now + 15000;
  renderCard();
}

function onInterim(text, who){
  text = text.trim(); if (!text) return;
  who = who || classify(text);
  showInterim(text, who);
  if (who === 'agent' && ignoreAgent()) return;
  extractEntities(text, false, who);
  extractCard(text, false);
}
/* speakers instead of headset: the mic's recogniser may already have captioned the customer's words as "Agent".
   When the exact call-audio transcript arrives, take that line over (and keep the more accurate text). */
function reclaimFromAgent(text){
  const words = s => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean));
  const w = words(text); if (w.size < 3) return false;
  for (let i = S.lines.length - 1; i >= 0 && i >= S.lines.length - 6; i--){
    const l = S.lines[i];
    if (l.who !== 'agent' || Date.now() - l.t.getTime() > 12000) continue;
    const v = words(l.text); let hit = 0; w.forEach(x => v.has(x) && hit++);
    if (hit / (w.size + v.size - hit) >= .65){ l.who = 'customer'; l.text = text; l.card = ownerRuns(text).runs.some(r => r.digits.length >= 2); renderFeed(); return true; }
  }
  return false;
}
function onFinal(text, who){
  text = text.trim(); if (!text) return;
  if (who === 'customer' && S.dual && reclaimFromAgent(text)){ extractEntities(text, true, 'customer'); extractCard(text, true); return; }
  if (isDuplicate(text)) return;
  who = who || classify(text);
  showFinal(text, who);
  addLine(text, who);
  if (who === 'agent' && ignoreAgent()){ armFromAgent(text); extractEntities(text, true, 'agent', true); return; }
  extractEntities(text, true, who);
  extractCard(text, true);
}

/* ───────────────────────── render: info ───────────────────────── */
function renderInfo(){
  const ni = $('nameInput');
  if (document.activeElement !== ni) ni.value = S.name;
  $('nameTag').textContent = S.name ? (S.nameManual ? 'edited' : 'auto') : '';
  $('nameTag').className = 'tag ' + (S.nameManual ? 'manual' : 'auto');
  for (const [k,el,tag] of [['phone',$('phoneInput'),$('phoneTag')],['zip',$('zipInput'),$('zipTag')]]){
    if (document.activeElement !== el) el.value = S[k];
    tag.textContent = S[k] ? (S[k+'Manual'] ? 'edited' : 'auto') : ''; tag.className = 'tag ' + (S[k+'Manual'] ? 'manual' : 'auto');
  }
  $('nameChips').innerHTML = S.names.map((n,i) =>
    `<span class="chip on" style="--c:#34d399" data-promote="${i}" title="Click to make this the customer name"><i></i>${esc(n.name)}<small>${esc(n.role)}</small><button data-rmn="${i}" aria-label="Remove ${esc(n.name)}">✕</button></span>`).join('');
  const cc = window.CHANNEL_CATS || {};
  $('channelChips').innerHTML =
    `<span class="chip ${S.local?'on':''}" style="--c:${cc.local.color}" data-local="1" role="button" tabindex="0"><i></i>Local channels</span>` +
    S.channels.map((c,i) => `<span class="chip on" style="--c:${(cc[c.cat]||cc.other).color}"><i></i>${esc(c.name)}<small>${(cc[c.cat]||cc.other).label}</small><button data-rmc="${i}" aria-label="Remove ${esc(c.name)}">✕</button></span>`).join('');
  renderChecklist(); persist();

  $('companyChips').innerHTML = S.companies.map((c,i) =>
    `<span class="chip on" style="--c:${c.color}"><i></i>${esc(c.name)}<button data-rm="${i}" aria-label="Remove ${esc(c.name)}">✕</button></span>`).join('');

  if (typeof renderDirectory==='function' && $('dirGrid')) renderDirectory();
  $('serviceChips').innerHTML = SERVICES.map(s =>
    `<span class="chip ${S.services.has(s.id)?'on':''}" style="--c:${s.color}" data-sv="${s.id}" role="button" tabindex="0"><i></i>${s.label}</span>`).join('');
}

/* ───────────────────────── render: card ───────────────────────── */
const mask = d => d.replace(/\d/g,'*');
function shownNumber(){ const f = groupDigits(S.card.digits); return S.card.secured ? mask(f) : f; }

function renderCard(){
  const c = S.card, num = $('cardNumber'), tot = c.digits.length;
  if (document.activeElement !== num || c.secured) num.value = shownNumber();
  num.readOnly = c.secured;
  const setIf = (el, v) => { if (document.activeElement !== el) el.value = v; };
  setIf($('cardExp'), c.secured && c.exp ? '**/**' : c.exp);
  setIf($('cardCvv'), c.secured && c.cvv ? mask(c.cvv) : c.cvv);
  setIf($('cardHolder'), c.holder);
  $('cardExp').readOnly = $('cardCvv').readOnly = c.secured;

  const exp = expectedLen(c.digits);
  const bk = brandOf(c.digits + c.preview), bd = BRAND[bk];
  document.querySelectorAll('.bpill').forEach(p => p.classList.toggle('on', p.dataset.b === bk));
  $('brandTag').textContent = bk !== 'none' ? bd.label + (digitBrand(c.digits)==='none' ? ' · heard' : '') : '';
  $('cardCvv').maxLength = bd.cvv; $('cardCvv').placeholder = '•'.repeat(bd.cvv);
  const luhnEl = $('luhn');
  if (tot >= exp){ const ok = luhn(c.digits); luhnEl.textContent = ok ? '✓ valid' : '✕ check'; luhnEl.className = 'luhn ' + (ok?'ok':'bad'); }
  else { luhnEl.textContent = tot ? `${tot}/${exp}` : ''; luhnEl.className = 'luhn'; }

  const pill = $('cardState'); let txt='Waiting', cls='pill';
  if (c.secured){ txt='Secured 🔒'; cls+=' sec'; }
  else if (c.active || c.preview){ txt = `${bk!=='none'?bd.label+' · ':''}Listening · ${tot + c.preview.length}/${exp}`; cls+=' listen'; }
  else if (tot >= exp){ txt = (bk!=='none'?bd.label+' · ':'') + (luhn(c.digits) ? 'valid' : 'check digits'); cls += luhn(c.digits) ? ' ok' : ' warn'; }
  else if (tot){ txt = `Partial ${tot}/${exp}`; cls+=' warn'; }
  else if (Date.now() < c.armedUntil){ txt = 'Armed'; cls+=' warn'; }
  pill.textContent = txt; pill.className = cls;

  $('cardTag').textContent = tot ? (c.manual ? 'edited' : 'auto') : '';
  $('cardTag').className = 'tag ' + (c.manual ? 'manual' : 'auto');
  const sb = $('secureBtn');
  sb.textContent = c.secured ? '👁 Reveal' : '🔒 Secure ****';
  sb.classList.toggle('on', c.secured);
  $('listenBtn').classList.toggle('armed', c.active || Date.now() < c.armedUntil && !tot);
  const sig = c.digits + c.exp + c.cvv + c.secured; if (sig !== c._sig){ c._sig = sig; c.touchAt = Date.now(); }
  renderChecklist();
  if (c.secured) renderFeed(false);
  dirty = true;
}

$('brandStrip').innerHTML = Object.entries(BRAND).filter(([k])=>k!=='none').map(([k,b]) => `<span class="bpill" data-b="${k}" style="--c:${b.pill}">${b.label}</span>`).join('');

/* ───────────────────────── card canvas ───────────────────────── */
const cv = $('cardCanvas'), cx = cv.getContext('2d');
let dirty = true;
(function hidpi(){ const r = window.devicePixelRatio || 1; cv.width = 380*r; cv.height = 236*r; cx.scale(r,r); })();

function rr(x,y,w,h,r){ cx.beginPath(); cx.roundRect ? cx.roundRect(x,y,w,h,r) : cx.rect(x,y,w,h); }
function drawCard(t){
  const c = S.card, W=380, H=236;
  const total = c.digits + c.preview;
  const b = BRAND[brandOf(total)];
  cx.clearRect(0,0,W,H);
  // body
  const g = cx.createLinearGradient(0,0,W,H); g.addColorStop(0,b.g1); g.addColorStop(1,b.g2);
  rr(0,0,W,H,20); cx.fillStyle = g; cx.fill();
  // shine
  const sh = cx.createRadialGradient(W*.85,-20,10,W*.85,-20,260); sh.addColorStop(0,'rgba(255,255,255,.35)'); sh.addColorStop(1,'rgba(255,255,255,0)');
  cx.fillStyle = sh; rr(0,0,W,H,20); cx.fill();
  cx.strokeStyle='rgba(255,255,255,.18)'; cx.lineWidth=1; rr(.5,.5,W-1,H-1,20); cx.stroke();

  // listening scan line
  if (c.active || c.preview){
    const x = ((t/9) % (W+120)) - 60;
    const sg = cx.createLinearGradient(x-50,0,x+50,0); sg.addColorStop(0,'rgba(255,255,255,0)'); sg.addColorStop(.5,'rgba(255,255,255,.22)'); sg.addColorStop(1,'rgba(255,255,255,0)');
    cx.save(); rr(0,0,W,H,20); cx.clip(); cx.fillStyle=sg; cx.fillRect(x-50,0,100,H); cx.restore();
  }

  // chip
  const cg = cx.createLinearGradient(30,60,76,100); cg.addColorStop(0,'#fde68a'); cg.addColorStop(1,'#d19b2c');
  rr(30,62,48,36,7); cx.fillStyle=cg; cx.fill();
  cx.strokeStyle='rgba(0,0,0,.28)'; cx.lineWidth=1;
  cx.beginPath(); cx.moveTo(30,80); cx.lineTo(78,80); cx.moveTo(54,62); cx.lineTo(54,98); cx.stroke();
  // contactless
  cx.strokeStyle='rgba(255,255,255,.8)'; cx.lineWidth=2.2; cx.lineCap='round';
  for (let i=0;i<3;i++){ cx.beginPath(); cx.arc(100,80,10+i*7,-.7,.7); cx.stroke(); }

  // brand mark
  cx.fillStyle='#fff'; cx.textAlign='right'; cx.textBaseline='middle';
  if (b.name==='MASTERCARD'){
    cx.globalAlpha=.9; cx.fillStyle='#eb001b'; cx.beginPath(); cx.arc(322,50,17,0,7); cx.fill();
    cx.fillStyle='#f79e1b'; cx.beginPath(); cx.arc(342,50,17,0,7); cx.fill(); cx.globalAlpha=1;
  } else if (b.name==='AMEX'){
    rr(W-98,34,68,32,6); cx.fillStyle='#fff'; cx.fill(); cx.fillStyle='#0b6fb8'; cx.font='900 17px system-ui,sans-serif'; cx.textAlign='center'; cx.fillText('AMEX', W-64, 51); cx.textAlign='right';
  } else if (b.name){
    cx.font = b.name==='VISA' ? 'italic 800 28px system-ui,sans-serif' : '800 17px system-ui,sans-serif';
    cx.fillText(b.name, W-30, 50);
  } else { cx.font='600 12px system-ui,sans-serif'; cx.fillStyle='rgba(255,255,255,.55)'; cx.fillText('CARD', W-30, 50); }

  // number
  const gaps = b.gaps, len = Math.max(b.len[0], total.length);
  cx.font = '600 25px ui-monospace,"SF Mono",Consolas,monospace'; cx.textAlign='left'; cx.textBaseline='alphabetic';
  const adv = 15.4, gapW = 11; let x = 30;
  const age = performance.now() - c.changeAt;
  for (let i=0;i<len;i++){
    if (gaps.includes(i)) x += gapW;
    const have = i < c.digits.length, prev = !have && i < total.length;
    let ch = have || prev ? (c.secured && have ? '*' : total[i]) : '•';
    cx.save();
    const fresh = (have || prev) && i === total.length-1 && age < 450;
    cx.globalAlpha = have ? 1 : prev ? .75 : .32;
    if (fresh){ const k = 1 + .35*(1-age/450); cx.translate(x+adv/2,150); cx.scale(k,k); cx.translate(-(x+adv/2),-150); cx.shadowColor='#fff'; cx.shadowBlur=14; }
    cx.fillStyle = '#fff'; cx.shadowColor = fresh ? '#fff' : 'rgba(0,0,0,.35)'; cx.shadowBlur = fresh ? 14 : 3; cx.shadowOffsetY = fresh?0:1;
    cx.fillText(ch, x, 156);
    cx.restore();
    x += adv;
  }

  // footer
  cx.shadowBlur=0; cx.shadowOffsetY=0;
  cx.font='600 9px system-ui,sans-serif'; cx.fillStyle='rgba(255,255,255,.6)';
  cx.fillText('CARDHOLDER', 30, 186); cx.fillText('EXPIRES', 270, 186);
  cx.font='600 16px system-ui,sans-serif'; cx.fillStyle='#fff';
  const holder = (c.holder || S.name || 'FULL NAME').toUpperCase();
  cx.fillText(holder.length>22 ? holder.slice(0,21)+'…' : holder, 30, 208);
  cx.font='600 16px ui-monospace,Consolas,monospace';
  cx.fillText(c.exp ? (c.secured ? '**/**' : c.exp) : 'MM/YY', 270, 208);
  if (c.secured){
    cx.font='700 11px system-ui,sans-serif'; cx.fillStyle='#fed7aa'; cx.textAlign='right'; cx.fillText('🔒 SECURED', W-30, 208);
  }
}
(function loop(t){
  const c = S.card, animating = c.active || c.preview || performance.now() - c.changeAt < 500;
  if (dirty || animating){ drawCard(t); dirty = false; }
  requestAnimationFrame(loop);
})(0);

/* ───────────────────────── card actions ───────────────────────── */
function secure(on){
  S.card.secured = on;
  if (on) S.card.active = false;
  renderCard(); renderFeed(false);
}
function wipe(){
  const c = S.card;
  Object.assign(c, { spoken:'', digits:'', preview:'', exp:'', cvv:'', holder:'', active:false, manual:false, armedUntil:0, pending:null, secured:false, changeAt:performance.now() });
  renderCard(); renderFeed(false);
}
$('secureBtn').onclick = () => secure(!S.card.secured);
$('wipeBtn').onclick = wipe;
$('listenBtn').onclick = () => {
  const c = S.card; c.manual = false; c.secured = false;
  if (c.digits.length >= expectedLen(c.digits)) c.digits = '';   // new capture
  c.active = true; c.lastDigitAt = Date.now(); c.armedUntil = Date.now() + 60000; renderCard();
};
S.smart = true;
$('smartStart').onchange = e => S.smart = e.target.checked;

$('cardNumber').addEventListener('input', e => {
  const el = e.target;
  const caretDigits = el.value.slice(0, el.selectionStart).replace(/\D/g,'').length;
  const d = el.value.replace(/\D/g,'').slice(0,19);
  S.card.manual = true; S.card.active = false; S.card.preview = '';
  setCardDigits(d);
  el.value = groupDigits(d);
  let pos = 0, seen = 0;
  while (pos < el.value.length && seen < caretDigits){ if (/\d/.test(el.value[pos])) seen++; pos++; }
  el.setSelectionRange(pos,pos);
  renderCard();
});
$('cardExp').addEventListener('input', e => {
  let d = e.target.value.replace(/\D/g,'').slice(0,4);
  S.card.exp = d.length>2 ? d.slice(0,2)+'/'+d.slice(2) : d; e.target.value = S.card.exp; dirty = true;
});
$('cardCvv').addEventListener('input', e => { S.card.cvv = e.target.value.replace(/\D/g,'').slice(0,4); e.target.value = S.card.cvv; });
$('cardHolder').addEventListener('input', e => { S.card.holder = e.target.value; dirty = true; });
['cardNumber','cardExp','cardCvv','cardHolder'].forEach(id => $(id).addEventListener('blur', renderCard));

// silence timeout → stop "listening" state
setInterval(() => {
  const c = S.card;
  if (c.active && Date.now() - c.lastDigitAt > 15000){ c.active = false; renderCard(); }
  else if (!c.active && c.armedUntil && Date.now() > c.armedUntil){ c.armedUntil = 0; renderCard(); }
}, 700);

/* ───────────────────────── info editing ───────────────────────── */
$('nameInput').addEventListener('input', e => {
  S.name = e.target.value.trim(); S.nameManual = !!S.name;
  $('nameTag').textContent = S.name ? 'edited' : ''; $('nameTag').className = 'tag manual'; dirty = true;
});
$('nameInput').addEventListener('blur', renderInfo);
$('nameChips').addEventListener('click', e => {
  const rm = e.target.closest('[data-rmn]');
  if (rm){ S.names.splice(+rm.dataset.rmn, 1); renderInfo(); return; }
  const c = e.target.closest('[data-promote]'); if (!c) return;
  const i = +c.dataset.promote, n = S.names[i]; if (!n) return;
  const old = S.name; S.name = n.name; S.nameWeak = false; S.nameManual = true; S.names.splice(i, 1);
  if (old) S.names.push({ name: old, role: 'Also on call' });
  renderInfo(); toast(n.name + ' is now the customer name');
});
$('nameAdd').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return; e.preventDefault();
  const v = e.target.value.trim(); if (!v) return;
  if (!S.names.some(n => sameName(n.name, v))) S.names.push({ name: cap(v.toLowerCase()), role: 'Added' });
  e.target.value = ''; renderInfo();
});
$('channelChips').addEventListener('click', e => {
  const rm = e.target.closest('[data-rmc]');
  if (rm){ S.channels.splice(+rm.dataset.rmc, 1); renderInfo(); return; }
  if (e.target.closest('[data-local]')){ S.local = !S.local; renderInfo(); }
});
$('channelChips').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-local]')){ e.preventDefault(); S.local = !S.local; renderInfo(); } });
$('channelInput').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return; e.preventDefault();
  const v = e.target.value.trim(); if (!v) return;
  const known = CHANNELS.find(c => c.name.toLowerCase() === v.toLowerCase());
  const entry = known ? { name:known.name, cat:known.cat } : (/^[WK][A-Za-z]{2,3}(-?(TV|DT))?$/i.test(v) ? { name:v.toUpperCase(), cat:'local' } : { name:v, cat:'other' });
  if (entry.cat === 'local') S.local = true;
  if (!S.channels.some(c => c.name.toLowerCase() === entry.name.toLowerCase())) S.channels.push(entry);
  e.target.value = ''; renderInfo();
});
$('companyChips').addEventListener('click', e => {
  const b = e.target.closest('[data-rm]'); if (!b) return;
  S.companies.splice(+b.dataset.rm, 1); renderInfo();
});
$('companyInput').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return; e.preventDefault();
  const v = e.target.value.trim(); if (!v) return;
  const known = COMPANIES.find(c => c.name.toLowerCase()===v.toLowerCase() || (c.re.lastIndex=0, c.re.test(v))); COMPANIES.forEach(c => c.re.lastIndex = 0);
  const entry = known ? {id:known.id,name:known.name,color:known.color} : {id:null,name:cap(v),color:'#94a3b8'};
  if (!S.companies.some(c => c.name===entry.name)) S.companies.push(entry);
  e.target.value=''; renderInfo();
});
const toggleSv = el => { const id = el.dataset.sv; if (!id) return; S.services.has(id) ? S.services.delete(id) : S.services.add(id); renderInfo(); };
$('serviceChips').addEventListener('click', e => { const c = e.target.closest('[data-sv]'); if (c) toggleSv(c); });
$('serviceChips').addEventListener('keydown', e => { if (e.key==='Enter' || e.key===' '){ const c = e.target.closest('[data-sv]'); if (c){ e.preventDefault(); toggleSv(c); } } });

/* ───────────────────────── speech recognition ─────────────────────────
   Two sources:
   · AGENT    = your headset mic  → browser speech recognition (default mic)
   · CUSTOMER = shared call audio (screen/tab share) → on-device Whisper (whisper-worker.js)
   Each source has its own engine, so the labels are exact — no guessing. Whisper runs locally; call audio never leaves the computer. */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let wantListening = false, micStream = null, agentCh = null, custCh = null;

function setStatus(txt, cls=''){ $('statusText').textContent = txt; $('status').className = 'status ' + cls; }
function banner(msg){ const b = $('banner'); b.hidden = !msg; b.textContent = msg || ''; }
const liveStatus = () => setStatus(custCh && custCh.stream ? 'Listening · 2 sources' : 'Listening', 'live');

function makeChannel(who, track, stream, engine){ return { who, track, stream, engine: engine || 'speech', rec:null, fail:0 }; }
function forcedWho(ch){ return S.dual ? ch.who : undefined; }   // dual → exact label, else heuristic

function buildRec(ch){
  const r = new SR();
  r.continuous = true; r.interimResults = true; r.maxAlternatives = 1; r.lang = $('lang').value;
  r.onresult = ev => {
    let interim = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++){
      const res = ev.results[i], t = res[0].transcript;
      if (res.isFinal) onFinal(t, forcedWho(ch)); else interim += t;
    }
    if (interim) onInterim(interim, forcedWho(ch));
  };
  r.onerror = ev => {
    if (ev.error === 'no-speech' || ev.error === 'aborted') return;
    if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed'){ wantListening = false; banner('Microphone permission was blocked. Allow mic access in the browser address bar and try again.'); }
    else if (ev.error === 'network') banner('Speech service unreachable (network). Check your connection.');
    else banner(`Speech error (${ch.who}): ` + ev.error);
  };
  r.onstart = () => { r._t0 = Date.now(); };
  r.onend = () => {
    if (!wantListening || ch.dead){ if (!wantListening && !(agentCh && agentCh.rec) ) uiIdle(); return; }
        const lived = Date.now() - (r._t0 || 0);
    ch.fail = lived < 1500 ? Math.min(ch.fail + 1, 5) : 0;
    const delay = ch.fail ? Math.min(300 * 2 ** ch.fail, 5000) : 60;
    if (ch.fail >= 2) setStatus('Reconnecting…', 'live');
    setTimeout(() => { if (wantListening && !ch.dead){ liveStatus(); startChannel(ch); } }, delay);
  };
  return r;
}
function startChannel(ch){
  if (ch.engine === 'whisper'){ startWhisperCapture(ch); return; }
  ch.rec = buildRec(ch);
  try { ch.rec.start(); } catch(e){ banner('Could not start recognition: ' + e.message); }
}

function uiIdle(){ setStatus('Idle'); $('micLabel').textContent = 'Start captions'; $('micBtn').classList.remove('on'); }
async function startMic(){
  if (!SR){ banner('This browser has no Web Speech API. Use Chrome or Edge (Windows/Mac/Android), or type a line below.'); return; }
  banner('');
  try { micStream = await navigator.mediaDevices.getUserMedia({ audio:{ echoCancellation:true, noiseSuppression:true, autoGainControl:true } }); }
  catch(_){ banner('Microphone permission was blocked. Allow mic access in the browser address bar and try again.'); return; }
  wantListening = true;
  agentCh = makeChannel('agent', null, micStream);
  startChannel(agentCh);
  if (custCh && custCh.stream && !custCh.dead){ custCh.fail = 0; startChannel(custCh); }
  liveStatus(); $('micLabel').textContent = 'Stop captions'; $('micBtn').classList.add('on');
  stopLevel.agent = startLevel(micStream, $('meter'));
  if (!S.callStart) S.callStart = Date.now();
}
function stopMic(){
  wantListening = false;
  [agentCh, custCh].forEach(ch => { try { ch && ch.rec && ch.rec.stop(); } catch(_){} });
  stopWhisperCapture();
  if (stopLevel.agent){ stopLevel.agent(); stopLevel.agent = null; }
  if (micStream){ micStream.getTracks().forEach(t => t.stop()); micStream = null; }
  agentCh = null; uiIdle(); setCaption('', '');
}
$('micBtn').onclick = () => wantListening ? stopMic() : startMic();
$('lang').onchange = () => { if (wantListening) [agentCh, custCh].forEach(ch => { try { ch && ch.rec && ch.rec.stop(); } catch(_){} }); };

/* customer side = the call audio shared via screen/tab capture, transcribed on-device */
const WHISPER = { worker:null, state:'idle', pct:0, queue:[], busy:false, cap:null, err:'' };
function wState(state, extra){ WHISPER.state = state; if (state === 'loading') WHISPER.pct = extra || 0; if (state === 'error') WHISPER.err = extra || ''; sourceUi(); }
function ensureWorker(){
  if (WHISPER.worker) return;
  let w;
  try { w = new Worker('whisper-worker.js', { type:'module' }); }
  catch(e){ wState('error', 'Module workers are not available here (open the page over https, not file://)'); return; }
  WHISPER.worker = w;
  w.onmessage = ({ data }) => {
    if (data.type === 'progress') wState('loading', data.pct);
    else if (data.type === 'ready'){ wState('ready'); pump(); }
    else if (data.type === 'error'){ WHISPER.busy = false; wState('error', data.message); }
    else if (data.type === 'result'){ WHISPER.busy = false; handleWhisperText(data.text); pump(); }
  };
  w.onerror = e => wState('error', e.message || 'worker failed to start');
  const es = $('lang').value.startsWith('es');
  w.postMessage({ type:'load', model: es ? 'Xenova/whisper-base' : 'Xenova/whisper-base.en' });
  wState('loading', 0);
}
function pump(){
  if (WHISPER.state !== 'ready' || WHISPER.busy || !WHISPER.queue.length) return;
  const audio = WHISPER.queue.shift(); WHISPER.busy = true;
  setCaption('', 'transcribing call audio…', 'customer');
  WHISPER.worker.postMessage({ type:'transcribe', audio, language: $('lang').value.startsWith('es') ? 'spanish' : undefined }, [audio.buffer]);
}
const JUNK = /^\s*(\[.*\]|\(.*\)|\*.*\*|♪.*|thanks? for watching\.?|you\.?|\.+)\s*$/i;
function handleWhisperText(text){
  setCaption('', '');
  text = (text || '').replace(/(\d),(?=\d)/g, '$1').trim();      // "4,111" → "4111"
  if (!text || JUNK.test(text)) return;
  onFinal(text, 'customer');
}

/* energy-based voice-activity detection → utterance segments (16 kHz mono) → worker queue */
function startWhisperCapture(ch){
  stopWhisperCapture(); ensureWorker();
  const ac = new (window.AudioContext || window.webkitAudioContext)({ sampleRate:16000 });
  const src = ac.createMediaStreamSource(new MediaStream(ch.stream.getAudioTracks()));
  const sp = ac.createScriptProcessor(2048, 1, 1);
  const mute = ac.createGain(); mute.gain.value = 0;            // keeps the node running but outputs silence — nothing is ever played
  src.connect(sp); sp.connect(mute); mute.connect(ac.destination);
  const FRAME = 2048 / ac.sampleRate;
  let noise = .005, pre = [], seg = [], silent = 0, voicedFrames = 0, inSpeech = false;
  const finish = () => {
    const frames = seg, vf = voicedFrames; seg = []; inSpeech = false; silent = 0; voicedFrames = 0;
    if (vf * FRAME < .35) return;                                // too short — a click or breath
    const out = new Float32Array(frames.length * 2048); frames.forEach((f,i) => out.set(f, i*2048));
    if (WHISPER.queue.length >= 6){ WHISPER.queue.shift(); toast('Call-audio transcription is falling behind — oldest segment skipped'); }
    WHISPER.queue.push(out); pump();
  };
  sp.onaudioprocess = e => {
    const f = new Float32Array(e.inputBuffer.getChannelData(0));
    let s = 0; for (const v of f) s += v*v; const rms = Math.sqrt(s / f.length);
    const voiced = rms > Math.max(.01, noise * 3);
    if (!voiced) noise = noise * .95 + rms * .05;
    if (!inSpeech){
      pre.push(f); if (pre.length > 3) pre.shift();
      if (voiced){ inSpeech = true; seg = pre; pre = []; silent = 0; voicedFrames = 1; }
      return;
    }
    seg.push(f);
    if (voiced){ silent = 0; voicedFrames++; } else silent++;
    if (silent * FRAME >= .8 || seg.length * FRAME >= 18) finish();
  };
  WHISPER.cap = { ac, sp, src, mute };
}
function stopWhisperCapture(){
  const c = WHISPER.cap; if (!c) return; WHISPER.cap = null;
  try { c.sp.onaudioprocess = null; c.src.disconnect(); c.sp.disconnect(); c.mute.disconnect(); c.ac.close(); } catch(_){}
  WHISPER.queue.length = 0;
}

async function connectCustomer(){
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia){ banner('This browser cannot share screen/tab audio. Use Chrome or Edge on desktop.'); return; }
  let stream;
  try { stream = await navigator.mediaDevices.getDisplayMedia({ video:true, audio:{ echoCancellation:false, noiseSuppression:false, autoGainControl:false }, systemAudio:'include' }); }
  catch(_){ return; }  // user cancelled the share dialog
  const at = stream.getAudioTracks()[0];
  if (!at){ stream.getTracks().forEach(t => t.stop()); banner('No audio was shared. In the share dialog pick the call TAB (or “Entire screen”) and tick “Share tab audio” / “Share system audio”, then click Share.'); return; }
  banner('');
  // keep the video track alive (stopping it can end the whole capture in some Chrome builds); it is never displayed
  stream.getVideoTracks().forEach(t => { t.enabled = false; });
  at.onended = () => disconnectCustomer(true);
  custCh = makeChannel('customer', at, stream, 'whisper'); S.dual = true;
  stopLevel.cust = startLevel(stream, $('meter2'));
  ensureWorker();
  if (wantListening){ startChannel(custCh); liveStatus(); }
  sourceUi(); toast('Call audio connected — your mic = Agent, call audio = Customer');
}
function disconnectCustomer(lost){
  if (!custCh) return;
  custCh.dead = true; stopWhisperCapture();
  custCh.stream.getTracks().forEach(t => t.stop());
  if (stopLevel.cust){ stopLevel.cust(); stopLevel.cust = null; }
  custCh = null; S.dual = false; sourceUi();
  if (wantListening) liveStatus();
  if (lost === true) toast('Call audio sharing stopped — back to single-mic mode');
}
function sourceUi(){
  document.body.classList.toggle('dual', S.dual);
  $('custBtn').textContent = S.dual ? '🎧 Call audio connected · disconnect' : '🎧 Share call audio';
  $('custBtn').classList.toggle('on', S.dual);
  let note;
  if (!S.dual) note = 'One mic: labels are guessed. Share the call tab/screen audio for exact Agent / Customer labels.';
  else if (WHISPER.state === 'loading') note = `Loading on-device speech model… ${WHISPER.pct}% (first time only, ~80 MB)`;
  else if (WHISPER.state === 'error') note = '⚠ Customer transcription failed: ' + WHISPER.err;
  else if (WHISPER.state === 'ready') note = 'Mic = Agent · Call audio = Customer (exact, transcribed on this computer)';
  else note = 'Starting…';
  $('srcNote').textContent = note;
}
$('custBtn').onclick = () => S.dual ? disconnectCustomer() : connectCustomer();

/* level meters (visual only — analysers are never connected to the speakers, so nothing is ever played back) */
const stopLevel = {};
function drawBars(canvas, level){
  const x = canvas.getContext('2d'); x.clearRect(0,0,canvas.width,canvas.height);
  const bars = 12, w = 4, gap = 3.2;
  for (let i=0;i<bars;i++){
    const on = level*bars*1.4 > i, h = 6 + (i%4)*4 + (on ? 4 : 0);
    x.fillStyle = on ? (i>9?'#fb7185':i>6?'#fbbf24':'#34d399') : 'rgba(255,255,255,.12)';
    x.fillRect(6 + i*(w+gap), (canvas.height-h)/2, w, h);
  }
}
drawBars($('meter'), 0); drawBars($('meter2'), 0);
function startLevel(stream, canvas){
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const an = ac.createAnalyser(); an.fftSize = 512; ac.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(an);
    const buf = new Uint8Array(an.fftSize); let raf = 0;
    const tick = () => { an.getByteTimeDomainData(buf); let s=0; for (const v of buf) s += (v-128)*(v-128); drawBars(canvas, Math.min(1, Math.sqrt(s/buf.length)/40)); raf = requestAnimationFrame(tick); };
    tick();
    return () => { cancelAnimationFrame(raf); ac.close(); drawBars(canvas, 0); };
  } catch(_){ return () => {}; }
}

/* ───────────────────────── manual line + demo ───────────────────────── */
$('manualForm').addEventListener('submit', e => { e.preventDefault(); const i = $('manualInput'); if (i.value.trim()) onFinal(i.value); i.value=''; });

const DEMO = [
  "Thanks for calling, how can I help you today?",
  "Hi, my name is Maria Gonzalez and I'm calling about my Xfinity account.",
  "I'd like to move my TV and internet over from Spectrum, and maybe look at DirecTV for the sports channels.",
  "Great, I can set that up. What card would you like to use for the first payment?",
  "Sure, the card number is four one one one, one one one one",
  "one one one one, one one one one",
  "expiration date oh three twenty eight",
  "and the security code is seven three one",
];
let demoToken = 0;
async function runDemo(){
  if (S.demo){ demoToken++; S.demo = false; $('demoBtn').textContent = '▶ Demo call'; return; }
  wipeAll(); const my = ++demoToken; S.demo = true;
  $('demoBtn').textContent = '■ Stop demo'; setStatus('Demo', 'demo');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  for (const line of DEMO){
    const words = line.split(' ');
    for (let i=1;i<=words.length;i++){ if (my!==demoToken) break; onInterim(words.slice(0,i).join(' ')); await sleep(120); }
    if (my!==demoToken) break;
    onFinal(line); await sleep(700);
  }
  if (my===demoToken){ S.demo = false; $('demoBtn').textContent = '▶ Demo call'; setStatus(wantListening?'Listening':'Idle', wantListening?'live':''); }
}
$('demoBtn').onclick = runDemo;

/* ───────────────────────── misc buttons ───────────────────────── */
function wipeAll(){
  S.lines = []; S.name=''; S.nameManual=false; S.companies=[]; S.services=new Set();
  S.names=[]; S.first=S.last=''; S.nameWeak=false; S.channels=[]; S.local=false;
  S.phone=''; S.zip=''; S.phoneManual=S.zipManual=false; S.awaitName=0; S.callStart=0; recent.length=0;
  wipe(); renderInfo(); renderFeed(); setCaption('','');
}
$('clearBtn').onclick = wipeAll;
const maskedText = text => { let out = '', pos = 0; ownerRuns(text).runs.forEach(r => { if (r.digits.length >= 2){ out += text.slice(pos, r.start) + '••••'; pos = r.end; } }); return out + text.slice(pos); };
const download = (name, blob) => { const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); };
$('dlBtn').onclick = () => {
  const txt = S.lines.map(l => `[${hhmmss(l.t)}] ${l.who==='agent'?'AGENT':'CUSTOMER'}: ` + (l.card ? maskedText(l.text) : l.text)).join('\n');
  download('transcript.txt', new Blob([txt], {type:'text/plain'}));   // card digits are always masked in exports
};

$('chanList').innerHTML = CHANNELS.map(c => `<option value="${esc(c.name)}">`).join('');

/* ───────────────────────── toast · timer · checklist ───────────────────────── */
let toastT = 0;
function toast(msg){ const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2800); }
const pad = n => String(n).padStart(2,'0');
setInterval(() => {
  const s = S.callStart ? Math.floor((Date.now() - S.callStart) / 1000) : 0;
  $('timer').textContent = (s >= 3600 ? pad(Math.floor(s/3600)) + ':' : '') + pad(Math.floor(s/60) % 60) + ':' + pad(s % 60);
}, 1000);

function renderChecklist(){
  const c = S.card, done = c.digits.length >= expectedLen(c.digits);
  const items = [['Name', !!S.name], ['Provider', S.companies.length > 0], ['Service', S.services.size > 0], ['Channels', S.local || S.channels.length > 0], ['Phone', !!S.phone],
                 ['Card', done], ['Secured', c.secured && done]];
  $('checklist').innerHTML = items.map(([l,ok]) => `<span class="ck ${ok?'done':''}">${l}</span>`).join('');
}

$('feed').addEventListener('click', e => {
  const b = e.target.closest('[data-flip]'); if (!b) return;
  const l = S.lines[+b.dataset.flip]; if (!l) return;
  l.who = l.who === 'agent' ? 'customer' : 'agent';
  if (l.who === 'customer' && ignoreAgent()){ extractEntities(l.text, true, 'customer'); extractCard(l.text, true); }   // it was the customer after all — capture it now
  renderFeed(false); persist(); toast('Marked as ' + l.who);
});

/* ───────────────────────── speaker control ───────────────────────── */
function setSpeaker(v){
  S.speaker = v;
  document.querySelectorAll('#spkSeg button').forEach(b => b.classList.toggle('on', b.dataset.spk === v));
  persist();
}
$('spkSeg').addEventListener('click', e => { const b = e.target.closest('[data-spk]'); if (b) setSpeaker(b.dataset.spk); });

/* ───────────────────────── phone / zip editing ───────────────────────── */
$('phoneInput').addEventListener('input', e => { S.phone = e.target.value; S.phoneManual = !!S.phone; renderChecklist(); persist(); });
$('zipInput').addEventListener('input', e => { e.target.value = S.zip = e.target.value.replace(/\D/g,'').slice(0,5); S.zipManual = !!S.zip; persist(); });
['phoneInput','zipInput'].forEach(id => $(id).addEventListener('blur', renderInfo));

/* ───────────────────────── summary / end call ───────────────────────── */
function summaryData(){
  const c = S.card, bk = brandOf(c.digits), full = c.digits.length >= expectedLen(c.digits);
  return {
    customer: S.name || null,
    otherNames: S.names.map(n => `${n.name} (${n.role})`),
    channels: { local: S.local, requested: S.channels.map(c => c.name) },
    providers: S.companies.map(x => x.name),
    services: SERVICES.filter(s => S.services.has(s.id)).map(s => s.label),
    phone: S.phone || null, zip: S.zip || null,
    card: c.digits ? { network: BRAND[bk].label, last4: c.digits.slice(-4), complete: full, luhnValid: full ? luhn(c.digits) : null,
                       expiryCaptured: !!c.exp, cvvCaptured: !!c.cvv, secured: c.secured } : null,
    durationSeconds: S.callStart ? Math.round((Date.now() - S.callStart) / 1000) : 0,
    transcript: S.lines.map(l => ({ time: hhmmss(l.t), speaker: l.who || 'customer', text: l.card ? maskedText(l.text) : l.text })),
  };
}
function summaryText(){
  const d = summaryData(), m = Math.floor(d.durationSeconds/60);
  return [
    `Customer : ${d.customer || '—'}`,
    `Names    : ${d.otherNames.join(', ') || '—'}`,
    `Provider : ${d.providers.join(', ') || '—'}`,
    `Services : ${d.services.join(', ') || '—'}`,
    `Channels : ${[d.channels.local ? 'Local channels' : '', ...d.channels.requested].filter(Boolean).join(', ') || '—'}`,
    `Phone    : ${d.phone || '—'}    ZIP: ${d.zip || '—'}`,
    `Card     : ${d.card ? `${d.card.network} •••• ${d.card.last4}  ${d.card.complete ? (d.card.luhnValid ? '(valid)' : '(check digits)') : '(incomplete)'}  expiry ${d.card.expiryCaptured?'✓':'✗'}  cvv ${d.card.cvvCaptured?'✓':'✗'}` : '—'}`,
    `Duration : ${m}m ${d.durationSeconds % 60}s`,
  ].join('\n');
}
function endCall(){
  if (wantListening) stopMic();
  if (S.demo){ demoToken++; S.demo = false; }
  $('sumText').textContent = summaryText();
  const dlg = $('endDlg'); dlg.showModal ? dlg.showModal() : dlg.setAttribute('open','');
}
$('endBtn').onclick = endCall;
$('sumCopy').onclick = async () => { try { await navigator.clipboard.writeText(summaryText()); toast('Summary copied'); } catch(_){ toast('Copy failed — select the text manually'); } };
$('sumJson').onclick = () => download('call-summary.json', new Blob([JSON.stringify(summaryData(), null, 2)], {type:'application/json'}));
$('sumWipe').onclick = () => {
  if (wantListening) stopMic();
  wipeAll(); clearTimeout(saveT);
  try { localStorage.removeItem(SESSION_KEY); } catch(_){}
  $('endDlg').close(); toast('Call finished — all data wiped');
};

/* ───────────────────────── session restore (never includes card data) ───────────────────────── */
const SESSION_KEY = 'lc.session.v1'; let saveT = 0, restoring = true;
function persist(){
  if (restoring) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => { try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({
      name:S.name, nameManual:S.nameManual, phone:S.phone, zip:S.zip, phoneManual:S.phoneManual, zipManual:S.zipManual,
      companies:S.companies, services:[...S.services], callStart:S.callStart, speaker:S.speaker,
      names:S.names, channels:S.channels, local:S.local,
      lines:S.lines.slice(-300).map(l => ({ t:+l.t, who:l.who, text: l.card ? maskedText(l.text) : l.text })),
    })); } catch(_){} }, 400);
}
function restore(){
  try {
    const j = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); if (!j) return;
    Object.assign(S, { name:j.name||'', nameManual:!!j.nameManual, phone:j.phone||'', zip:j.zip||'', phoneManual:!!j.phoneManual, zipManual:!!j.zipManual,
      companies:j.companies||[], services:new Set(j.services||[]), callStart:j.callStart||0,
      names:j.names||[], channels:j.channels||[], local:!!j.local });
    S.lines = (j.lines||[]).map(l => ({ t:new Date(l.t), who:l.who, text:l.text, card:false }));
    setSpeaker(j.speaker || 'auto');
    if (S.lines.length || S.name) toast('Restored your previous session (card data is never saved)');
  } catch(_){}
}

/* ───────────────────────── card idle auto-wipe ───────────────────────── */
setInterval(() => {
  const c = S.card;
  if ($('autoWipe').checked && (c.digits || c.exp || c.cvv) && c.touchAt && Date.now() - c.touchAt > 600000){ wipe(); toast('Card details auto-wiped after 10 minutes idle'); }
}, 20000);

/* ───────────────────────── keyboard shortcuts (Alt+…) ───────────────────────── */
document.addEventListener('keydown', e => {
  if (!e.altKey || e.ctrlKey || e.metaKey) return;
  const act = { KeyM: () => $('micBtn').click(), KeyS: () => $('secureBtn').click(), KeyL: () => $('listenBtn').click(), KeyE: endCall,
    KeyA: () => { const o = ['auto','customer','agent']; setSpeaker(o[(o.indexOf(S.speaker)+1) % 3]); toast('Speaker: ' + S.speaker); } }[e.code];
  if (act){ e.preventDefault(); act(); }
});

/* ───────────────────────── provider directory ───────────────────────── */
const SVC_LABEL = {tv:'TV',internet:'Internet',phone:'Phone',mobile:'Mobile',streaming:'Streaming',security:'Security'};
let dirCat = 'all', dirQ = '';
function renderDirectory(){
  const q = dirQ.trim().toLowerCase();
  const list = COMPANIES.filter(c => (dirCat==='all' || c.p.cat.includes(dirCat)) &&
    (!q || [c.name, c.p.note || '', ...(c.p.aka||[])].join(' ').toLowerCase().includes(q)));
  $('dirCount').textContent = `· ${list.length} of ${COMPANIES.length}`;
  $('dirGrid').innerHTML = list.map(c => {
    const on = S.companies.some(x => x.id === c.id);
    return `<button class="pcard ${on?'on':''}" style="--c:${c.color}" data-pid="${c.id}" type="button">
      <span class="badge">${esc(c.name.replace(/[^A-Za-z0-9]/g,'').charAt(0).toUpperCase())}</span>
      <span class="pinfo"><div class="pname">${esc(c.name)}</div><div class="pnote">${esc(c.p.note || c.p.aka.slice(0,2).join(', ') || '\u00a0')}</div>
      <div class="psvc">${c.p.svc.map(s => `<i>${SVC_LABEL[s]}</i>`).join('')}</div></span></button>`;
  }).join('') || '<p class="hint">No provider matches.</p>';
}
$('dirTabs').innerHTML = window.PROVIDER_CATS.map(([k,l]) => `<button class="tab ${k==='all'?'on':''}" data-cat="${k}" type="button">${l}</button>`).join('');
$('dirTabs').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return;
  dirCat = b.dataset.cat; document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t===b)); renderDirectory(); });
$('dirSearch').addEventListener('input', e => { dirQ = e.target.value; renderDirectory(); });
$('dirGrid').addEventListener('click', e => {
  const b = e.target.closest('[data-pid]'); if (!b) return;
  const c = COMPANIES.find(x => x.id === b.dataset.pid), i = S.companies.findIndex(x => x.id === c.id);
  if (i >= 0) S.companies.splice(i,1); else { S.companies.push({id:c.id,name:c.name,color:c.color}); c.p.svc.length===1 && S.services.add(c.p.svc[0]); }
  renderInfo();
});

/* test hook */
window.LiveCaptions = { handleWhisperText: t => handleWhisperText(t), onInterim, onFinal, state:S, secure, wipe };

restore(); restoring = false; sourceUi();
renderInfo(); renderCard(); renderFeed();
if (!SR) banner('Live speech needs Chrome or Edge. You can still try the Demo call or type lines in the box below the transcript.');
})();
