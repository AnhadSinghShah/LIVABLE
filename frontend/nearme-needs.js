/* Around: reads what a resident typed as a need ("light nahi aa rahi" -> power) and links it to the services in nearme-data.js.
   Word and phrase rules, nothing cleverer: no AI, no network, nothing stored. backend/tests/test_around_search.py runs it.
   Each need:
   - Its name, button wording, category and whether it is urgent, risky or paperwork come from bhopal/services.json, by way of
     nearme-services.js, which must load first. Here are only the rules for reading it. A need missing from that list stops the page's search.
   - "cats": which service categories answer it, first choice first.
   - "proof": what a phone label or office name must say before the page claims the official page lists that contact for this need.
   - "role": which officer in a Bhopal zone office handles it, as the guide steps name them.
   - "words": phrases by strength. 3 settles it, 2 is strong, 1 is a hint, .5 only counts when nothing else fits.
     A phrase matches when all its words are present, in any order. "x" stands for any "no / not / gone / stopped" word.
   - "safety": what to do first, shown with 112 above the answer when the list marks the need "risk".
   Order matters: on a tie the earlier need answers and the other is offered as "Or did you mean". */
'use strict';
(root=>{
const NEEDS=[
 {id:'ambulance',line:'Ambulance',proof:/ambulance/i,words:{3:'ambulance|heart attack|chest pain|dil daura|unconscious|behosh|बेहोश|bleeding|khoon beh|snake bite|snake bit|saanp kaat|saanp kata|सांप काट|suicide|poison|zeher|accident|electric shock|power laga|cant breathe|saans x|medical emergency|paramedic|labour pain|collapsed|fainted|attack|breathing x|not breathing|chhat gir|drowning|doob'}},
 {id:'fire',line:'Fire',proof:/fire/i,words:{3:'fire|gas leak|gas smell|gas badbu|lpg smell|lpg leak|cylinder leak|cylinder blast|smoke|dhuan|धुआं|short circuit'}},
 {id:'police',line:'Police',proof:/police/i,words:{3:'police|theft|stolen|robbery|snatching|loot liya|लूट|crime|assault|marpeet|मारपीट|kidnap|missing person|gumshuda|गुमशुदा|fir darj|fir likh|fir lodge|fir file|eve teasing|broke into|burglary|padosi maar|loudspeaker|loud speaker|dj',4:'dead body|dead person|mara hua person',2:'lost|wallet|violence|jhagda|झगड़ा|noise',.5:'fir'}},
 {id:'women',line:'Women’s helpline',proof:/wom[ae]n/i,words:{3:'women helpline|women safety|women help|harassment|harassing|molest|chedkhani|छेड़खानी|domestic violence|stalking|stalker|husband beats|husband beat|husband hits|pati maar|pati marta',1:'women'}},
 {id:'child',line:'Child helpline',proof:/child/i,words:{3:'child helpline|childline|child labour|child labor|bal shram|child missing|child abuse|child help',1:'child'}},
 {id:'sewage',cats:['water'],proof:/sewer|sewage/i,role:/water works/i,words:{3:'dirty water road|sewer water|drain water|drain overflow|toilet overflow',2:'sewer|manhole|septic',1.5:'drain',1:'overflow|chamber|badbu|smell'}},
 {id:'drainage',cats:['water','municipal'],proof:/water ?logging|disaster/i,role:/zonal officer/i,strict:['water'],words:{3:'waterlog|water logging|water bhar|water jama|water bhara|water stagnation|water stagnant|water filled|underpass water|jalbharav|जलभराव|flood|baadh|बाढ़',3.5:'rain water ghus|rainwater ghus',2:'drainage|rain water|rainwater|water street',1.5:'water road|drain',1:'rain'}},
 {id:'garbage',cats:['garbage','municipal'],proof:/garbage|sanitation|solid waste/i,role:/sanitation/i,words:{4:'dead dog|dead cattle|dead animal',3:'kachragadi|mara hua',2:'garbage|dustbin',1:'sanitation|sweeper|jhadu|झाड़ू|gandagi|गंदगी'}},
 {id:'power',cats:['electricity'],proof:/complaint|help ?line|24x7|toll free/i,words:{3:'power cut|load shedding|loadshedding|transformer|live wire|hanging wire|taar toot|taar gir|light jati|power jati|light baar|power baar|meter jal',2:'power|outage|blackout|voltage|light x',1:'light|pole|taar'}},
 {id:'power_bill',cats:['electricity'],proof:/complaint|help ?line|24x7|toll free/i,words:{3:'power bill|light bill|meter reading|meter kharab|meter wrong|power meter',1.5:'bill high|bill wrong',1:'bill|meter'}},
 {id:'streetlight',cats:['municipal'],proof:/street ?light/i,role:/zonal officer/i,words:{3:'streetlight|street light|road light|pole light|gali light|park light|street lamp',2:'andhera|अंधेरा|dark',1:'light|lamp'}},
 {id:'roads',cats:['municipal'],proof:/\broad/i,role:/zonal officer/i,words:{3:'pothole|broken road|toot road|kharab road|damaged road',2:'footpath|pavement|speed breaker',1:'road'}},
 {id:'hospital',cats:['hospital'],words:{3:'dog bite|dog bit|dog kaat|dog kata|vaccine|vaccination|teekakaran|टीकाकरण|women hospital|child hospital',2.6:'trauma|casualty|icu|er',2:'hospital|doctor|clinic|maternity|operation|surgery|malaria|pregnant|rabies',1:'ilaj|इलाज|treatment|bukhar|बुखार|fever|dengue|bimar|बीमार|sick|injury|chot'}},
 // not urgent, so it has the one health space that can be sold; "checkup" with a word of danger is read as an emergency above
 {id:'planned_care',cats:['hospital'],words:{3:'blood test|sugar test|thyroid test|urine test|dengue test|lab test|full body checkup|health checkup|ct scan|eye checkup',2.5:'opd|checkup|mri|xray|ultrasound|sonography|ecg|endoscopy'}},
 {id:'blood',cats:[],words:{4:'blood bank|blood donor|blood donate|blood donation|blood group|blood need|blood platelets',2:'platelets',1:'blood'}},
 {id:'water_dirty',cats:['water'],not:n=>/sewer/i.test(n)&&!/water|jal/i.test(n),proof:/water|jal\b/i,role:/water works/i,
  safety:['Don’t drink it. Boil it or use other water.','Smells of chemicals or fuel? Boiling won’t help. Use other water.'],
  safety_hi:['इसे न पिएं। उबालें या दूसरा पानी लें।','केमिकल या ईंधन की गंध है? उबालने से ठीक नहीं होगा, दूसरा पानी लें।'],
  safetySrc:{name:'CDC, How to Make Water Safe in an Emergency',url:'https://www.cdc.gov/water-emergency/about/index.html'},
  words:{4:'sewer tap|drain tap|sewer drinking|drain drinking',3:'dirty water|smelly water|muddy water|yellow water|black water|water quality|dirty tap|water badbu|water smell|water saaf x|water clean x|water worm|tap worm',.5:'worm'}},
 {id:'water',cats:['water'],not:n=>/sewer/i.test(n)&&!/water|jal/i.test(n),proof:/water|jal\b/i,role:/water works/i,words:{4:'water meter',3:'tap empty|water supply',2:'water x|water shortage|water kam|water pressure|water tanker|tanker|water leak|pipe leak|leakage|pipeline|pipe burst|tap x|tap dry|water connection|water bill|jal board|jal sansthan|जल आपूर्ति|जल सप्लाई',1:'water|tap|pipe|borewell'}},
 {id:'other',cats:['municipal'],role:/zonal officer/i,words:{2:'park|toilet|encroachment|illegal construction'}},
 {id:'animals',cats:['municipal'],words:{3:'stray dog|dog attack|dog terror',2:'stray|cattle|monkey',1:'dog'}},
 {id:'food',cats:[],words:{4:'food licence|food registration|food safety licence|cafe licence|restaurant licence',3:'fssai|foscos'}},
 {id:'licence',cats:['municipal'],words:{3:'shop licence|trade licence|business licence|vyapar licence'}},
 {id:'tax',cats:['municipal'],words:{3:'property tax|house tax|sampatti kar|संपत्ति कर|sampatti tax'}},
 {id:'municipal',cats:['municipal'],words:{2:'marriage registration|mosquito|fogging|birth certificate|death certificate|building permission|tree gir|tree cut|tree fell|tree fallen',1:'municipal|nagar nigam|mayor|नगर निगम'}},
 {id:'medicine',cats:[],words:{3:'medical store|jan aushadhi',2:'medicine|pharmacy',1.5:'dawa'}},
 {id:'passport',cats:[],words:{3:'passport'}},
 {id:'emergency',words:{.5:'emergency|urgent|sos|bachao|बचाओ|danger|khatra|आपातकाल'}}];
// everyday spellings and Hindi words, read as the one word the phrases above use
const SAME={
 water:'paani pani watr पानी वाटर',power:'bijli bijlee bijali बिजली electricity electric electrical current करंट पावर vidyut विद्युत',light:'lite lights लाइट batti बत्ती',
 hospital:'aspatal aspataal haspatal अस्पताल हॉस्पिटल dawakhana chikitsalaya चिकित्सालय',doctor:'daktar doctors डॉक्टर',ambulance:'ambulence embulance एम्बुलेंस एंबुलेंस',
 garbage:'गार्बेज kachra kachara kachre kachda कचरा कचरे kooda kuda koora kura कूड़ा trash rubbish waste litter',sanitation:'safai सफाई',sewer:'sewage सीवर सीवेज gutter gatar',drain:'ड्रेन nali naali nala naala नाली नाला',
 road:'sadak sarak सड़क रोड',pothole:'gadda gaddha gaddhe gadde khadda गड्ढा गड्ढे',street:'gali गली स्ट्रीट',tap:'taps nal नल nalka',pole:'khamba खंभा',dirty:'ganda gandi gande गंदा गंदी गंदे contaminated',muddy:'matmaila matmela मटमैला मटमैली',black:'kala kali काला काली',yellow:'pila pili पीला पीली',badbu:'badbudar बदबू बदबूदार',drinking:'pine पीने',saaf:'साफ',
 bill:'bills bil बिल',high:'zyada jyada zyaada ज्यादा',wrong:'galat गलत',meter:'मीटर',kharab:'खराब',jati:'jata jaati जाती जाता जा ja',baar:'बार',
 noise:'shor शोर',loudspeaker:'loudspeakers लाउडस्पीकर',dj:'डीजे',mara:'mari mare मरा मरी मरे',hua:'hui hue हुआ हुई हुए',person:'aadmi insaan आदमी man',animal:'janwar jaanwar जानवर animals',
 blood:'khoon khun खून रक्त rakt ब्लड',checkup:'चेकअप',test:'tests jaanch janch जांच जाँच टेस्ट',xray:'एक्सरे',medicine:'medicines दवा दवाई dawai davai tablets',pharmacy:'chemist फार्मेसी',passport:'पासपोर्ट',donor:'donors',platelets:'platelet',
 fire:'फायर aag आग agni damkal दमकल',police:'पुलिस thana थाना',theft:'chori चोरी chor',women:'woman mahila महिला ladies',child:'kid kids children bachcha bachche बच्चा बच्चे',snake:'saanp sanp सांप',
 rain:'barish baarish बारिश barsat बरसात',ghus:'ghusa ghusna enter entered entering घुस घुसा',worm:'worms keede keeda कीड़े कीड़ा insect insects',accident:'एक्सीडेंट दुर्घटना हादसा',flood:'flooded flooding',park:'पार्क udyan',toilet:'shauchalay शौचालय washroom urinal',encroachment:'atikraman अतिक्रमण',
 municipal:'nigam निगम palika corporation municipality bmc mcd lmc mcgm bbmp',dog:'dogs kutta kutte kutton कुत्ता कुत्ते',stray:'awara aawara आवारा',mosquito:'machhar machchar मच्छर mosquitoes',cattle:'gaay gay cow cows गाय saand सांड bull bhains भैंस',gir:'gira giri गिर गिरा गिरी',tree:'ped पेड़',toot:'phata tuta tooti tuti टूट टूटी',kaat:'kata काट',
 licence:'license lisence licenses licences laisens laisence लाइसेंस',shop:'dukan dukaan दुकान shops',cafe:'café कैफे',
 x:'no not nahi nhi nahin nai नहीं without gone gayi gai gayee gyi गई गयी chali cut off gul band bandh बंद stopped stop khatam dry unavailable'};
// words that say nothing about the need; an entry is never looked up by them
const STOP='go up so if us or an kahan kaha kahaan kidhar hai hain h ho hua hui hue na aa aaya aayi aati aata raha rahi rahe rha rhi gaya gaye gya tha thi kya ka ki ke ko se mein me main mai par pe karun karu kare karein karna kaise kab mera meri mere hamara hamare humara yahan wahan bhi please plz pls where is are was were has have hasnt been be the a an my our your their there this that it i we you am need want find get got give show tell help problem problems issue samasya complaint complaints complain shikayat report number numbers contact call phone list near nearest nearby close closest around how to do does did doing in on of for at with from since and or all day days today yesterday morning evening night last week hours very bahut lag office offices area colony city town house home ghar chahiye chaiye government govt sarkari public free someone anyone nobody who what which when why can could will new best working work coming come going police-station station center centre कहाँ कहां है हैं हो रहा रही रहे गया का की के को से में मेरा मेरी मेरे हमारे पर चाहिए आ शिकायत सरकारी नंबर समस्या घर उठा'.split(' ');
// Hinglish has no fixed spelling: "paani", "pani" and "pāni" should be one word. Hindi is typed with or without the nukta and
// the nasal mark (सड़क/सडक, नहीं/नही, गंदा/गन्दा), so all of them are dropped on both sides.
const norm=w=>w.normalize('NFC').toLowerCase().replace(/[\u0901\u0902\u093c]|[ङञणनम]\u094d(?=[कखगघचछजझटठडढतथदधपफबभ])/g,'').replace(/[a-zāīū]+/g,s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ee/g,'i').replace(/oo/g,'u').replace(/([a-z])\1+/g,'$1'));
const split=t=>String(t).normalize('NFC').replace(/['’]/g,'').split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).map(norm);
const CANON=new Map();
for(const[c,l]of Object.entries(SAME))for(const w of [c,...l.split(' ')])if(w)CANON.set(norm(w),norm(c));
for(const n of NEEDS){const x=root.LIVABLE_SERVICES.needs[n.id];if(!x)throw new Error('Not in bhopal/services.json: '+n.id);Object.assign(n,x)}
const RULES=NEEDS.map(n=>[n,Object.entries(n.words).flatMap(([v,s])=>s.split('|').map(p=>[+v,p.split(' ').map(w=>CANON.get(norm(w))||norm(w))]))]);
const VOCAB=new Set([...CANON.keys(),...RULES.flatMap(([,r])=>r.flatMap(([,p])=>p))]);
const STOPS=new Set(STOP.map(norm));
// one slip in a word of five letters or more, two in eight: a wrong, missing, extra or swapped letter
function slips(a,b){const d=[...Array(a.length+1)].map((_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]!==b[j-1]));
  if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)}return d[a.length][b.length]}
const LATIN=/^[a-z]+$/;
// the word the rules use for what was typed, or '' when it is not one of ours
function read(w,last){
 if(VOCAB.has(w))return CANON.get(w)||w;
 if(STOPS.has(w)||/\d/.test(w))return '';
 let hit='';
 for(const v of VOCAB){
  if(v.length>=4&&w.startsWith(v)&&(LATIN.test(w)?/^(s|es|ed|ing|age|al|ging)$/.test(w.slice(v.length)):w.length-v.length<=3))return CANON.get(v)||v;
  if(last&&w.length>=3&&v.startsWith(w)&&(!hit||v.length<hit.length))hit=v} // still typing: "hosp"
 if(!hit&&w.length>=5&&LATIN.test(w)){let best=9;for(const v of VOCAB){if(v[0]!==w[0]||v.length<5||!LATIN.test(v))continue;const s=slips(w,v);if(s<=(Math.min(w.length,v.length)>=8?2:1)&&s<best){best=s;hit=v}}}
 return hit?CANON.get(hit)||hit:''}
// "Accident ho sakta hai" warns of a hazard: nobody is hurt yet, so the rest of the words choose the need. Written as split() spells words.
const AC='(?:acident|एक्सीडेट|दुर्घटना|हादसा)s?';
const HAZARD=new RegExp(`${AC} (?:(?:kabhi|bhi|कभी|भी) )*(?:(?:ho|हो) )?(?:sakt[aei]|सकत[ाेी]|ja+y?ega|जा[एय]?े?गा|hoga|होगा)(?= |$)|${AC} (?:ka|का) (?:khatra|dar|खतरा|डर)|${AC} (?:can|could|may|might|wil|would) (?:hapen|ocur)|(?:can|could|may|might|wil|would) (?:cause|lead to|result in) (?:an? |more |serious |major )*${AC}|(?:risk|danger|chance) of (?:an? )?${AC}`,'g');
/* text -> {need, also, rest}. need: the best reading or null; also: other needs that fit about as well;
   rest: words that are neither filler nor part of any need, which may name an office or a place. "known" says which words name one, so they are not "corrected". */
function find(text,known=()=>false){
 const ws=split(split(text).join(' ').replace(HAZARD,' ')),got=new Set(),rest=[];
 ws.forEach((w,i)=>{const partial=i===ws.length-1&&w.length>=4&&[...VOCAB].some(v=>v.startsWith(w));if(!VOCAB.has(w)&&!STOPS.has(w)&&!partial&&known(w)){rest.push(w);return}const c=read(w,i===ws.length-1);if(c)got.add(c);else if(!STOPS.has(w))rest.push(w)});
 const scored=RULES.map(([n,r],i)=>[n,Math.max(0,...r.filter(([,p])=>p.every(w=>got.has(w))).map(([v])=>v)),i]).filter(([,v])=>v).sort((a,b)=>b[1]-a[1]||a[2]-b[2]);
 const top=scored[0];
 return {need:top?top[0]:null,also:top?scored.slice(1).filter(([n,v])=>(top[1]-v<=.5||v>=2)&&n.id!=='emergency'&&n.id!=='municipal').map(([n])=>n).slice(0,2):[],rest}}
// How long they have waited, in days, from what was typed ("do din se", "since 3 days", "kal se"). 0 when it does not say.
const NUM={ek:1,one:1,'एक':1,do:2,two:2,'दो':2,teen:3,tin:3,three:3,'तीन':3,char:4,chaar:4,four:4,'चार':4,paanch:5,panch:5,five:5,'पांच':5,'पाँच':5,che:6,six:6,'छह':6,saat:7,seven:7,'सात':7,'कई':3,kai:3};
const UNIT=[[/^(din|dino|day|days|दिन|दिनों)$/,1],[/^(hafte|hafta|haftey|week|weeks|हफ्ते|हफ्ता|सप्ताह)$/,7],[/^(mahine|mahina|month|months|महीने|महीना)$/,30]];
function waited(text){const ws=String(text).normalize('NFC').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u);
 for(let i=1;i<ws.length;i++){const u=UNIT.find(([r])=>r.test(ws[i])),n=/^\d{1,3}$/.test(ws[i-1])?+ws[i-1]:NUM[ws[i-1]];if(u&&n)return n*u[1]}
 return /\bkal se\b|since yesterday|कल से/i.test(text)?1:0}
// Words that mean somebody could be hurt before an office answers: 112 is offered above the usual answer.
const RISK=/live wire|hanging wire|naked wire|wire (?:fell|fallen|down)|\bta+r\b.{0,12}\b(?:gir|toot|tut|latak)|तार.{0,12}(?:गिर|टूट|लटक)|spark|चिंगारी|chingari|open manhole|manhole (?:open|khula)|khula manhole|khula chamber|मैनहोल|building (?:fell|collapse)|डूब|\bdoob|drown|dog (?:attack|bit)|kutte ne ka+t|कुत्ते ने काट|\b(?:ped|pedh|trees?)\b.{0,20}\b(?:gir|f[ae]ll|uprooted)|(?:fallen|falling) tree|current (?:lag|mar)|करंट (?:लग|मार)|पे[डढ].{0,20}गिर/i;
const risky=t=>{const n=find(t).need;return RISK.test(String(t).normalize('NFC'))||split(t).join(' ').search(HAZARD)>=0||!!(n&&n.risk)};
// Papers other offices issue by law, so the page can say the corporation does not. Ration cards and schools are left out: the corporation may have a part there.
const NOTCITY=/\ba+dh?a+r\b|\bpass ?port\b|\bpan card\b|\bvoter\b|\bdriving li[cs]en[cs]e\b|\bincome tax\b|आधार|पासपोर्ट|पैन कार्ड|वोटर|ड्राइविंग लाइसेंस|आयकर/i;
const notCity=t=>NOTCITY.test(String(t).normalize('NFC'));
/* A ward number, colony or PIN in what was typed -> {label, wards, zone, why}, or null when it is not in the lists. Never a nearest guess.
   zone is set only when every ward it touches is in one zone; "" means ask first. C: the city in nearme-data.js; A: its lists in nearme-areas.js. */
function place(text,C,A={}){
 if(!C.wards)return null;
 const s=String(text).normalize('NFC').trim(),W=C.wards.list,row=n=>W.find(w=>w[0]===+n);
 const made=(label,wards,why,out)=>{const zs=[...new Set(wards.map(n=>row(n)[1]))];return {label,wards,zone:zs.length===1&&!out?'Zone '+zs[0]:'',zones:zs.sort((a,b)=>a-b),why,out:!!out}};
 const pin=/(?:^|\D)(\d{6})(?!\d)/.exec(s);
 if(pin){const p=A.pins&&A.pins.list[pin[1]];return p?made('PIN '+pin[1],p[0],'pin',p[1]):null}
 const m=/^(?:ward|वार्ड)?\s*(?:no\.?\s*)?(\d{1,2})(?:\s*·.*)?$/i.exec(s)||/(?:\bward|वार्ड)\s*(?:no\.?\s*)?(\d{1,2})(?!\d)/i.exec(s);
 if(m)return row(m[1])?made('',[+m[1]],'ward'):null;
 // the longest name wins, so "Rohit Nagar Phase 1" is not cut short; a mapped colony beats a ward that is only named after it
 const k=' '+split(s).join(' ')+' ';let best=null,len=2;
 const look=(names,make)=>{for(const n of names){const v=split(n).join(' ');if(v.length>len&&k.includes(' '+v+' ')){len=v.length;best=make}}};
 for(const c of (A.colonies||{list:[]}).list)look([c[0],...c[1].split('|')],()=>({...made(c[0],c[2],'colony',c[4]),osm:c[3]}));
 for(const w of W)look([...w[2].split(' · '),...w[3].split('|')],()=>made(w[2].split(' · ')[0],[w[0]],'name'));
 return best&&best()}
// The letter for when an office does not act; told: what, office, city, then the date and number of a saved complaint. Used by Around and by the tracking page.
const RTI={
 en:(w,o,c,on,no)=>`To,\nThe Public Information Officer,\n${o}, ${c}\n\nSubject: Request for information under the Right to Information Act, 2005\n\nI complained about: ${w}\nPlace: [YOUR FULL ADDRESS OR THE EXACT SPOT]\nDate of complaint: ${on||'[DATE]'}\nComplaint number: ${no||'[NUMBER YOU WERE GIVEN]'}\n\nPlease give me:\n1. The action taken on this complaint so far, with dates.\n2. The designation of the officer responsible for it.\n3. The time limit your rules set for this kind of complaint, with a copy of the rule.\n4. The reason for any delay, as recorded in the file.\n\nFee: [CHECK THE FEE AND HOW TO PAY IT WITH THE OFFICE]\n\n[YOUR NAME]\n[ADDRESS FOR THE REPLY]\n[DATE]`,
 hi:(w,o,c,on,no)=>`सेवा में,\nलोक सूचना अधिकारी,\n${o}, ${c}\n\nविषय: सूचना का अधिकार अधिनियम, 2005 के तहत जानकारी\n\nमेरी शिकायत: ${w}\nस्थान: [पूरा पता या सही जगह]\nशिकायत की तारीख: ${on||'[तारीख]'}\nशिकायत क्रमांक: ${no||'[जो नंबर मिला]'}\n\nकृपया यह जानकारी दें:\n1. इस शिकायत पर अब तक क्या कार्रवाई हुई, तारीख सहित।\n2. इसके लिए जिम्मेदार अधिकारी का पद।\n3. ऐसी शिकायत के लिए नियमों में तय समय सीमा, नियम की प्रति सहित।\n4. देरी का कारण, जैसा फाइल में दर्ज है।\n\nशुल्क: [राशि और भुगतान का तरीका कार्यालय से पूछें]\n\n[आपका नाम]\n[जवाब के लिए पता]\n[तारीख]`};
const RTI_SRC={name:'RTI Act 2005, sections 6 and 7',url:'https://www.indembarg.gov.in/images/RTI-Act.pdf'};
root.LIVABLE_NEEDS={NEEDS,RTI,RTI_SRC,find,place,waited,risky,notCity,split,byId:id=>NEEDS.find(n=>n.id===id)};
})(typeof window==='undefined'?globalThis:window);
