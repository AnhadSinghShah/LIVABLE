/* Ask Liv: turns LIVABLE's data files into short records, finds the ones that fit a question, and checks an answer against them.
   Runs in two places: in the page (problems and emergencies are answered there, nothing is sent) and in the Worker, functions/api/ask.js.
   Every fact on Liv's card comes from a record: {id, kind, title, name?, text, phones, label, src:{name,url}, date, page, words}.
   No figure, name or number is written here; records are built from the files that hold them. backend/tests/test_ask.py runs it. */
'use strict';
(root=>{
const N=root.LIVABLE_NEEDS,DATA=root.LIVABLE_NEARME,C=DATA.cities.bhopal,AREAS=(root.LIVABLE_AREAS||{}).bhopal,GUIDES=root.LIVABLE_SERVICES.guides;
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const day=v=>{const [y,m,d]=String(v).slice(0,10).split('-');return d?`${+d} ${MON[m-1]} ${y}`:m?`${MON[m-1]} ${y}`:y};
const crore=v=>`₹${(v/1e7).toFixed(2)} crore`;
const LABELS={verified:['Verified','सत्यापित'],officially_reported:['Officially reported','आधिकारिक स्रोत से'],independently_reported:['Independently reported','स्वतंत्र रिपोर्ट'],citizen_submitted:['Citizen submitted','नागरिक की दी जानकारी'],unconfirmed:['Unconfirmed','अपुष्ट'],disputed:['Disputed','विवादित'],no_public_update_found:['No public update found','कोई सार्वजनिक जानकारी नहीं मिली'],none:['Not yet labelled','अभी लेबल नहीं लगा']};
const rec=r=>({phones:[],text:'',words:'',...r});

// ---------- the records
function build(){
 const out=[],add=r=>out.push(rec(r));
 for(const g of GUIDES)add({id:'need-'+g.id,kind:'service',title:g.title,title_hi:(N.byId(g.id)||{}).name_hi,text:[`Handled by: ${g.authority}.`,g.tip,g.takes&&g.takes.text].filter(Boolean).join(' '),phones:g.phones,label:'officially_reported',src:g.src[0],date:g.checked,page:'fix/'+g.id,words:`${g.id} ${(N.byId(g.id)||{}).say||''} ${g.title}`});
 // each kind of problem in the service list, with how sure LIVABLE is that this body handles it
 const S=root.LIVABLE_SERVICE_LIST;
 if(S)for(const s of S.services){const a=S.authorities[s.authority]||{},src=S.sources[(s.sources||[])[0]];if(!src)continue;
  add({id:'svc-'+s.code,kind:'service',title:s.name,title_hi:s.name_hi,text:`${s.status==='unknown'?`LIVABLE has not confirmed who handles this. A place to ask: ${s.who||a.name||''}.`:`Handled by: ${s.who||a.name||''}${s.branch?', '+s.branch:''}${s.status==='likely'?' (likely, not confirmed by an official page)':''}.`} ${s.why||''}`,phones:s.call?[].concat(s.call).filter(p=>p.n):a.phones||[],label:s.status==='official'?'officially_reported':'unconfirmed',src,date:src.checked,page:'bhopal/services'})}
 for(const s of [...DATA.national,...C.services])add({id:s.id,kind:/^bpl-zone/.test(s.id)?'zone':s.cat==='hospital'?'hospital':'contact',title:s.name,name:s.name,text:[s.cat==='hospital'?'Government hospital.':'',s.address&&'Address: '+s.address+'.',s.hours&&'Hours: '+s.hours+'.',s.phones.map(p=>p.label).join('; ')+'.',s.note].filter(Boolean).join(' '),phones:s.phones,label:s.label,src:s.src,date:s.checked,page:/^bpl-zone/.test(s.id)?'bhopal/zones':'nearme/bhopal',words:s.id.replace('bpl-','')+' '+s.cat+(/^bpl-zone/.test(s.id)?' zone officer office':'')});
 if(C.next)add({id:'cm-helpline',kind:'contact',title:C.next.name,name:C.next.name,text:`For when an office does not answer or act. Hours: ${C.next.hours}. Time limit for an answer: ${C.next.limit}.`,phones:[{n:C.next.n,label:C.next.name}],label:C.next.label,src:C.next.src,date:C.next.checked,page:'nearme/bhopal',words:'complaint escalate chief minister helpline nobody answers'});
 const R=root.LIVABLE_REPS;
 if(R){const b=R.cities.bhopal,l=b.local,W=C.wards.list,src=k=>({name:R.sources[k].name,url:R.sources[k].url});
  l.wards.list.forEach(([en,hi],i)=>{const w=W[i];add({id:'ward-'+(i+1),kind:'councillor',title:`Councillor, ward ${i+1}`,title_hi:`पार्षद, वार्ड ${i+1}`,name:en,name_hi:hi,text:`Councillor (parshad) of ward ${i+1}${w&&w[2]?` (${w[2]})`:''}. Likely zone ${w?w[1]:'not known'}, from a newspaper report of 2022. LIVABLE does not hold a phone number for councillors; the corporation’s own list prints one for each ward.`,label:l.status,src:{name:l.wards.name,url:l.wards.url},date:l.checked,page:'bhopal/councillors',words:`councillor ward ${w?w[2]+' '+w[3]:''}`})});
  add({id:'councillors',kind:'list',title:'Councillors of Bhopal, ward by ward',title_hi:'भोपाल के पार्षद, वार्ड के हिसाब से',text:`There is one councillor for each of the ${l.wards.list.length} wards. To name one, LIVABLE needs the ward number or the colony.`,label:l.status,src:{name:l.wards.name,url:l.wards.url},date:l.checked,page:'bhopal/councillors',words:'councillor my ward colony'});
  for(const [i,p] of l.people.entries())add({id:'office-'+i,kind:'person',title:p.role,name:p.name,text:p.note||'',label:l.status,src:src(p.src),date:l.checked,page:'city#reps',words:p.role});
  add({id:'mlas',kind:'list',title:'MLAs of Bhopal, seat by seat',title_hi:'भोपाल के विधायक, सीट के हिसाब से',text:`LIVABLE holds the MLAs of ${b.mla.seats.length} assembly seats: ${b.mla.seats.map(s=>s.seat).join(', ')}. It has no official list that matches wards or colonies to seats, so it cannot say which one is yours.`,label:b.mla.status,src:src(b.mla.src),date:b.mla.checked,page:'city#reps',words:'mla assembly my seat'});
  for(const s of b.mla.seats)add({id:'mla-'+s.no,kind:'person',title:`MLA for ${s.seat} (seat ${s.no})`,name:s.name,text:`Member of the state assembly. Party: ${s.party}. LIVABLE has no official list that matches wards to assembly seats.`,label:b.mla.status,src:src(s.src||b.mla.src),date:b.mla.checked,page:'city#reps',words:'mla assembly '+s.seat});
  for(const m of b.mps){const f=m.fund,w=f&&f.works;add({id:'mp-'+m.id,kind:'person',title:`MP for ${m.seat} (Lok Sabha)`,name:m.name,text:`Party: ${m.party}. Questions named on in Parliament: ${m.p.questions}. Debates: ${m.p.debates}.${w?` MP fund, as of ${day(w.asOf)}: allocated ${crore(f.allocated)}, paid ${crore(w.paid)}, ${w.completed[0]} works completed of ${w.sanctioned[0]} sanctioned.`:''} ${m.email?'Official email: '+m.email+'.':''}`,label:'officially_reported',src:src(w?'mplads':'lsMembers'),date:R.checked,page:'city#reps',words:'mp parliament fund mplads '+m.seat})}}
 const F=root.LIVABLE_CITY_NUMBERS;
 if(F)for(const [k,m] of Object.entries(F.cities.bhopal.metrics)){const M=F.metrics.find(x=>x.id===k)||{};
  m.rows.forEach((r,i)=>{const s=F.sources[r.src];if(!s)return;add({id:`num-${k}-${i}`,kind:'number',title:M.name,text:`${r.value} ${r.unit}: ${r.period}. ${r.kind==='press'?'Printed by a newspaper.':''} ${r.note||''}`,label:r.label,src:{name:s.name,url:s.url},date:s.checked,page:'city#numbers',words:`${k} ${M.name} crime number figure ${M.newsQuery||''}`.replace(k==='trees'||M.group==='water'?/crime/:/^$/,'')})})}
 const T=root.LIVABLE_MEMORY;
 if(T)for(const t of T.timelines)if(t.city==='bhopal'){
  for(const e of t.entries){const s=e.sources[0];add({id:'mem-'+e.id,kind:'memory',title:e.title,topic:t.title,text:`${e.when}. ${e.body}`,label:e.label,src:{name:s.name,url:s.url},date:s.checked,page:'memory#e-'+e.id,words:t.title+' bada talab'})}
  (t.open||[]).forEach((o,i)=>{const e=t.entries.find(x=>x.id===o.refs[0]),s=e&&e.sources[0];if(s)add({id:'open-'+i,kind:'memory',title:o.title,topic:t.title,text:'Still unresolved. '+o.body,label:o.label,src:{name:s.name,url:s.url},date:s.checked,page:'memory#e-'+e.id,words:t.title+' bada talab unresolved'})})}
 return out}

// ---------- live records: the air and the news, from LIVABLE's own database
const BANDS=[[30,'Good'],[60,'Satisfactory'],[90,'Moderate'],[120,'Poor'],[250,'Very poor'],[Infinity,'Severe']],band=v=>BANDS.find(b=>Math.round(v)<=b[0])[1]; // as in home.js
const when=v=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true}).format(new Date(v));
function air(rows){
 const pm=(rows||[]).filter(r=>r.pollutant==='pm25'&&r.is_measured!==false&&r.value!=null).sort((a,b)=>b.value-a.value);if(!pm.length)return [];
 const newest=Math.max(...pm.map(r=>+new Date(r.measured_at))),fresh=pm.filter(r=>newest-new Date(r.measured_at)<=3*36e5),avg=Math.round(fresh.reduce((a,r)=>a+r.value,0)/fresh.length),st=r=>String(r.station_name).replace(/,\s*[^,]+?\s+-\s+[A-Z]{2,}$/,'');
 return [rec({id:'air',kind:'air',title:'Air in Bhopal',title_hi:'भोपाल की हवा',text:`${band(avg)}, roughly: ${avg} µg/m³ fine dust (PM2.5), average of ${fresh.length} station${fresh.length>1?'s':''}, measured ${when(newest)}. Highest: ${Math.round(fresh[0].value)} at ${st(fresh[0])}. Single readings, not the official AQI. Places without a station are not estimated.`,label:'officially_reported',src:{name:'OpenAQ, '+(fresh[0].operator||'official stations'),url:'https://openaq.org/'},date:new Date(newest).toISOString(),page:'city#air'})]}
const news=rows=>(rows||[]).filter(d=>/^https?:/.test(d.url||'')).map(d=>rec({id:'news-'+d.id,kind:'news',title:d.title_en||d.title,title_hi:d.language==='hi'?d.title:'',machine:!!d.title_en&&!String(d.title_en_method||'').startsWith('human:'),text:`Headline${d.title_en&&d.language!=='en'?` (${d.title})`:''} in ${d.publisher||'a news site'}, ${when(d.published_at||d.sort_date)}. ${String(d.extract||'').slice(0,240)}`,label:LABELS[d.verification]?d.verification:'none',src:{name:d.publisher||'News site',url:d.url},date:d.published_at||d.sort_date,page:'city#news'}));

// ---------- reading a question
// words residents use for what the records call something else; the need reader's own spellings come first
const ALSO={};for(const [k,v] of Object.entries({councillor:'councilor counsellor counselor parshad parsad pasad corporator पार्षद काउंसलर',mp:'sansad saansad सांसद एमपी',mla:'vidhayak vidhayk एमएलए विधायक',mayor:'mahapaur mahapor महापौर मेयर',comisioner:'commissioner ayukt आयुक्त कमिश्नर',murder:'murders hatya hatyaen qatl हत्या हत्याएं मर्डर',theft:'thefts',lake:'talab talaab taalab jheel तालाब झील लेक',uper:'upper bada bade बड़ा बड़े अपर',dam:'dams bandh बांध डैम',air:'hawa pradushan pollution polluted aqi dust smog हवा प्रदूषण एयर',news:'khabar khabre khabren khabrein samachar headline headlines खबर खबरें समाचार न्यूज़',zone:'jon ज़ोन जोन',ward:'वार्ड',hectares:'pedon',kidnaping:'kidnappings kidnapped apaharan abduction अपहरण',rape:'rapes balatkar बलात्कार',fund:'funds nidhi निधि',crime:'crimes apradh अपराध क्राइम',metro:'मेट्रो',sewage:'sewer',level:'levels star',food:'fssai'}))for(const w of [k,...v.split(' ')])ALSO[N.split(w)[0]]=N.split(k)[0];
const EXTRA=new Set(N.split('who whom whose kaun kon kisne which tell about batao bataiye bataye bata sunao hai hain bhopal bhopals भोपाल कौन बताओ बताइए बारे bare latest taza aaj ताज़ा आज kitna kitne kitni कितना कितने कितनी many much now abhi अभी unka uska unki uski inka iska उनका उसका इनका aur और also what mera naam name नाम livable liv current please thing things anything any was were happened happening happen hua chal'));
const reader=q=>N.find(q.replace(/\b(?:daftar|dafter|thanks?|dams?(?! ghut))\b/gi,'')); // read as "doctor", "thug" and "dam ghutna" by a reader that forgives spelling
const words=t=>N.split(t).filter(w=>!N.stop(w)&&!EXTRA.has(w)).map(w=>ALSO[w]||ALSO[N.canon(w)]||N.canon(w));
let index=null;
const look=r=>new Set([...words(`${r.title} ${r.title_hi||''} ${r.name||''} ${r.name_hi||''} ${r.words}`)].concat(words(r.text).map(w=>'~'+w)));
/* The records that fit best, at most n. A word in the title counts more than one in the text, a rare word more than a common one. */
function find(q,{live=[],keep=[],n=12}={}){
 index=index||build().map(r=>[r,look(r)]);
 const all=[...index,...live.map(r=>[r,look(r)])],ws=[...new Set(words(q))],place=N.place(q,C,AREAS),df=w=>all.filter(([,s])=>s.has(w)||s.has('~'+w)).length;
 const idf=Object.fromEntries(ws.map(w=>{const d=df(w);return [w,d?Math.log(1+all.length/d):0]}));
 const at=new Set(place?[...place.wards.map(x=>'ward-'+x),...place.zones.map(z=>'bpl-zone-'+String(z).padStart(2,'0'))]:[]),need=reader(q).need,zone=/(?:\bzone|ज़ोन|जोन)\s*(\d{1,2})/i.exec(q);
 if(zone)at.add('bpl-zone-'+zone[1].padStart(2,'0'));
 const score=([r,s])=>ws.reduce((a,w)=>a+(s.has(w)?idf[w]:s.has('~'+w)?idf[w]*.5:0),0)+(at.has(r.id)?9:0)+(need&&r.id==='need-'+need.id?4:0)+(r.kind==='air'&&ws.includes('air')?6:0)+(r.kind==='news'&&ws.includes('news')?4:0)+(r.id==='councillors'&&ws.includes('councilor')?5:0)+(r.id==='mlas'&&ws.includes('mla')?5:0);
 const first=keep.map(id=>(all.find(([r])=>r.id===id)||[])[0]).filter(Boolean);
 const rest=all.map(x=>[x[0],score(x)]).filter(([r,v])=>v>1.5&&!first.includes(r)).sort((a,b)=>b[1]-a[1]);
 return [...first,...rest.map(([r])=>r)].slice(0,n)}

// ---------- which language, and answers that need no AI
const hinglish=/\b(hai|hain|h|nahi|nahin|nhi|kaun|kon|kya|kab|kahan|kaise|kitn[aei]|mer[aei]|hamar[aei]|ka|ki|ke|ko|se|mein|me|aur|unka|unki|uska|batao|karo|karna|chahiye|gay[ai]|raha|rahi|aaya|paani|bijli|kachra|sadak|aag|lagi|parshad|vidhayak|hawa|khabar)\b/i;
const lang=t=>/[ऀ-ॿ]/.test(t)?'hi':hinglish.test(t)?'hinglish':'en';
const say=(l,en,hi,hg)=>l==='hi'?hi:l==='hinglish'?hg:en;
const contact=id=>index.find(([r])=>r.id===id)[0],pick=(id,...ns)=>{const r=contact(id);return ns.length?{...r,phones:ns.map(n=>r.phones.find(p=>p.n===n)).filter(Boolean)}:r};
const URGENT={ambulance:['108'],fire:['101'],police:['100'],women:['1090','181'],child:['1098'],emergency:['100','101','108']};
// questions that want a fact, not an office: "how many", "news", "why"
const INFO=/how many|how much|\bnews\b|statistic|\bfigures?\b|\brate\b|\bwhy\b|\bwhen\b|\blevel\b|kitn|\bkyu|\bkyon|\bkab\b|khabar|aankde|ankde|\blast year\b|\bcases\b|\b20\d\d\b|कितन|क्यों|\bकब\b|खबर|आंकड़|समाचार|मामले/i;
const HEALTH=/\bpains?\b|\bheadache|\bdard\b|medicine|\bdaw(?:a|ai|aa)\b|\btablet|diabet|cancer|symptom|blood pressure|\bdisease|\bcovid|\binfection|\bdose\b|\bmental health|दर्द|दवा|बीमारी|मधुमेह|कैंसर/i;
// a crime happening, in words the need reader does not have; a question about crime (INFO) is not one
const CRIME=/\b(?:murder|rape|kidnap|stabb|robb|molest|assault|attacked|threaten)|\b(?:hitting|beating|following|harassing) (?:me|her|him|us)\b|\bhatya|maar rah[aei]|peet rah[aei]|chhed|balatkar|apaharan|हत्या|बलात्कार|अपहरण|छेड़|मार रह[ाेी]|पीट रह[ाेी]|हमला|मर्डर/i;
// words of a plain complaint that change nothing about who handles it
const AUX=new Set(N.split('uthaya utha uthate uthane gaya gayi gaye aaya aayi aata raha rahi rahe hua hui wala wale since days day week weeks month yesterday today morning night kal parso din dino hafte mahine subah raat bahut very again still please help complaint complain shikayat number call उठाया उठा उठाते गया गयी गई आता रहा रही रहे दिन दिनों कल हफ्ते महीने सुबह रात बहुत शिकायत नंबर'));
const SELF=/suicid|kill my ?self|end my life|want to die|marna chaht|mar jana|jaan de|aatmahatya|आत्महत्या|मरना चाह|जान दे/i;
/* {answer_text, records, urgent?, ask?} when the question is settled here; null when it needs the AI. ask: show this now, and ask as well. */
function local(q){
 index=index||build().map(r=>[r,look(r)]);
 const l=lang(q),r=reader(q),need=r.need,info=INFO.test(q),risky=N.risky(q),place=N.place(q,C,AREAS);
 const nat=()=>contact('erss-112'),help=(...n)=>pick('bpl-helplines',...n);
 if(SELF.test(q))return {language:l,urgent:true,answer_text:say(l,'You matter. Please call 112 now, or 108 for an ambulance, and stay near someone you trust.','आप अहम हैं। अभी 112 पर, या एम्बुलेंस के लिए 108 पर कॉल करें, और किसी भरोसेमंद व्यक्ति के पास रहें।','Aap ahem hain. Abhi 112 par, ya ambulance ke liye 108 par call karein, aur kisi bharosemand vyakti ke paas rahein.'),records:[nat(),help('108')]};
 if(need&&need.urgent&&URGENT[need.id]){
  const ns=URGENT[need.id];
  return {language:l,urgent:true,ask:info&&!['ambulance'].includes(need.id),answer_text:say(l,`${need.name}: call 112 now.`,`${need.name_hi}: अभी 112 पर कॉल करें।`,`${need.name}: abhi 112 par call karein.`),records:[nat(),help(...ns)]}}
 if(need&&need.id==='hospital'||HEALTH.test(q))return {language:l,answer_text:say(l,'I can’t give medical advice. These are government hospitals in Bhopal. In an emergency, call 112 or 108.','मैं इलाज की सलाह नहीं दे सकती। ये भोपाल के सरकारी अस्पताल हैं। इमरजेंसी में 112 या 108 पर कॉल करें।','Main ilaj ki salah nahi de sakti. Ye Bhopal ke sarkari aspatal hain. Emergency mein 112 ya 108 par call karein.'),records:[...index.map(([x])=>x).filter(x=>x.kind==='hospital'),nat(),help('108')]};
 const g=need&&GUIDES.find(x=>x.id===need.id);
 if(!g&&!info&&CRIME.test(q))return {language:l,urgent:true,ask:true,answer_text:say(l,'If this is happening now, call 112.','अगर यह अभी हो रहा है, तो 112 पर कॉल करें।','Agar ye abhi ho raha hai, to 112 par call karein.'),records:[nat(),help('100')]};
 if(!g)return risky?{language:l,urgent:true,ask:true,answer_text:say(l,'If anyone is in danger, call 112 now.','अगर किसी को खतरा है, तो अभी 112 पर कॉल करें।','Agar kisi ko khatra hai, to abhi 112 par call karein.'),records:[nat()]}:null;
 const p=g.phones[0],safe=l==='hi'?need.safety_hi:need.safety,out=[];
 if(risky&&!need.safety)out.push(say(l,'If anyone is in danger, call 112 first.','अगर किसी को खतरा है, तो पहले 112 पर कॉल करें।','Agar kisi ko khatra hai, to pehle 112 par call karein.'));
 if(safe)out.push(safe[0]);
 out.push(p?say(l,`${g.title}: call ${p.label}.`,`${need.name_hi}: ${p.label_hi||p.label} को कॉल करें।`,`${need.name}: ${p.label} ko call karein.`):say(l,`${g.title}: ask ${g.office||g.authority}.`,`${need.name_hi}: ${g.authority_hi||g.authority} से पूछें।`,`${need.name}: ${g.authority} se poochein.`));
 const zones=place&&g.zoned&&place.zone?[pick('bpl-zone-'+String(place.zones[0]).padStart(2,'0'))]:[];
 if(zones.length)out.push(say(l,`Likely ${place.zone}.`,`संभावित ज़ोन ${place.zones[0]}।`,`Shayad ${place.zone}.`));
 const hit={language:l,answer_text:out.join(' '),records:[...(risky?[nat()]:[]),contact('need-'+need.id),...zones],urgent:risky};
 // a plain problem is settled here; a question about it, or words the reader does not know, goes on to the AI with this as the safety net
 return info||(r.rest.some(w=>!/^\d+$/.test(w)&&!AUX.has(w))&&!place)?{...hit,ask:true,weak:!risky}:hit}

// ---------- checking an answer
const plain=t=>String(t).replace(/[०-९]/g,d=>'०१२३४५६७८९'.indexOf(d)).replace(/(\d),(?=\d)/g,'$1'),runs=t=>plain(t).match(/\d+/g)||[];
const SPELT=/(?:\b(?:zero|one|two|three|four|five|six|seven|eight|nine|double|ek|do|teen|char|chaar|paanch|panch|chhe|chah|saat|aath|nau)\b[\s,-]*){3,}|(?:(?:शून्य|एक|दो|तीन|चार|पांच|पाँच|छह|छः|सात|आठ|नौ)[\s,-]+){2,}(?:शून्य|एक|दो|तीन|चार|पांच|पाँच|छह|छः|सात|आठ|नौ)/i;
const facts=r=>[r.title,r.title_hi,r.name,r.name_hi,r.text,...r.phones.flatMap(p=>[p.n,p.label]),r.date?day(r.date):'',LABELS[r.label]?LABELS[r.label].join(' '):''].filter(Boolean).join(' \n ');
/* Keeps only the sentences the cited records can carry: every run of digits must stand in one of them, no number spelt out as words,
   no link, and nobody named who is not in them. {id} is where the model wants a person's name: it is filled in from the record. */
function clean(text,cited){
 const ok=new Set(cited.flatMap(r=>runs(facts(r)))),body=cited.map(facts).join('\n');
 const people=(index||[]).filter(([r])=>r.name&&/councillor|person/.test(r.kind)).flatMap(([r])=>[r.name,r.name_hi]).filter(n=>n&&n.includes(' '));
 return String(text||'').split(/(?<=[.!?।])\s+/).map(s=>{
  let bad=false;s=s.replace(/\{([\w-]+)\}/g,(m,id)=>{const r=cited.find(x=>x.id===id);if(!r||!/councillor|person/.test(r.kind)){bad=true;return ''}return (/[ऀ-ॿ]/.test(text)&&(r.name_hi||r.title_hi))||r.name||r.title});
  if(bad||/https?:|www\.|[{}<>]/.test(s)||SPELT.test(s)||runs(s).some(n=>!ok.has(n))||people.some(n=>s.includes(n)&&!body.includes(n)))return '';
  return s}).filter(Boolean).join(' ').trim().slice(0,600)}

// ---------- when LIVABLE has nothing
const PAGES={'':['Around','Around'],city:['City memory','सिटी मेमोरी'],'city#news':['the news feed','खबरें'],'city#numbers':['Bhopal in numbers','भोपाल के आंकड़े'],'city#reps':['your representatives','आपके प्रतिनिधि'],'city#air':['the air','हवा'],'bhopal/councillors':['the councillors list','पार्षदों की सूची'],'bhopal/services':['the services list','सेवाओं की सूची'],'bhopal/zones':['the zone offices','ज़ोन दफ्तर'],memory:['the Upper Lake timeline','बड़ा तालाब की टाइमलाइन'],'nearme/bhopal':['Around','Around']};
function none(q,near=[]){const l=lang(q),w=words(q),p=near[0]?near[0].page.replace(/^memory#.*/,'memory').replace(/^fix\/.*/,''):w.includes('news')?'city#news':w.some(x=>/^(mp|mla|mayor|councilor)$/.test(x))?'city#reps':w.includes('lake')?'memory':INFO.test(q)?'city#numbers':'city';
 const n=PAGES[p]||PAGES.city;
 return {language:l,none:true,answer_text:say(l,`I don’t have that yet. The closest page is ${n[0]}.`,`मेरे पास यह अभी नहीं है। सबसे नज़दीकी पेज: ${n[1]}।`,`Mere paas ye abhi nahi hai. Sabse kareeb ka page: ${n[0]}.`),records:[],page:PAGES[p]?p:'city',page_name:n[l==='hi'?1:0]}}
root.LIVABLE_ASK={build,find,local,clean,none,air,news,lang,words,day,LABELS};
})(typeof window==='undefined'?globalThis:window);
