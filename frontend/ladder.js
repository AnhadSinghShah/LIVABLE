/* The escalation ladder of a case: whose turn it is, on which day, and the message a resident can send. Words only: LIVABLE sends none of them.
   Used by the case page in the browser (track.js), by the page the server writes (functions/track/[code].js) and by backend/tests/test_ladder.py.
   The days are LIVABLE's suggestion, not an official rule. */
'use strict';
(root=>{
const DAYS=[0,3,7,15,21,30],DAY=864e5;
const add=(d,n)=>new Date(Date.parse(d)+n*DAY).toISOString().slice(0,10),gap=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/DAY);
const TITLE={0:['Tell the office that has to fix it','ठीक करने वाले दफ्तर को बताएं'],3:['Remind the same office','उसी दफ्तर को याद दिलाएं'],7:['Ask the ward councillor and the zonal officer','पार्षद और ज़ोन अधिकारी से कहें'],
 15:['Write to the head of the department, or your MLA','विभाग के बड़े अधिकारी या विधायक को लिखें'],21:['File with CM Helpline 181','सीएम हेल्पलाइन 181 पर दर्ज करें'],30:['Write to your MP, or ask with an RTI','सांसद को लिखें, या RTI से पूछें']};
// every step with its date and where it stands: done (somebody said they sent it), now (the newest one due), open (its day passed, nobody said so), todo
function plan(t,today){
 const age=gap(t.made_on,today),by=Object.fromEntries((t.steps||[]).map(s=>[s.step,s])),cm=t.official_to==='cm';
 const done=d=>!!by[d]||d===21&&cm,due=DAYS.filter(d=>d<=age),last=due[due.length-1],now=t.status!=='fixed'&&!done(last)?last:null;
 return DAYS.map(day=>({day,due:add(t.made_on,day),title:TITLE[day],n:by[day]?+by[day].n:0,on:by[day]?by[day].on:day===21&&cm?t.official_on:null,state:done(day)?'done':day===now?'now':day<=age?'open':'todo'}))}
// what happens next: the step due now, or the next one with its date; null once it is fixed or every step is behind it
const next=(t,today)=>t.status==='fixed'?null:plan(t,today).find(s=>s.state==='now')||plan(t,today).find(s=>s.state==='todo'&&s.day>gap(t.made_on,today))||null;
/* The message in one language. f: {need, place, ward, on, days, what, no, office, url}, all already in that language and as text.
   It says what the public record says, and never that LIVABLE filed anything with the government. */
function message(day,l,f){
 const hi=l==='hi',say=(en,h)=>hi?h:en,age=f.days<1?say('today','आज'):f.days===1?say('1 day','1 दिन'):say(`${f.days} days`,`${f.days} दिन`);
 const facts=[`${say('Problem','समस्या')}: ${f.need}${f.what?` (${f.what})`:''}`,`${say('Place','जगह')}: ${f.place}`,`${say('On record since','दर्ज')}: ${f.on}`,`${say('Official complaint number','सरकारी शिकायत नंबर')}: ${f.no||say('not received yet','अभी नहीं मिला')}`,`${say('Public record','सार्वजनिक रिकॉर्ड')}: ${f.url}`].join('\n');
 const councillor=f.ward?say(`Councillor, Ward ${f.ward}`,`पार्षद, वार्ड ${f.ward}`):say('Ward councillor','वार्ड पार्षद');
 const [to,ask]={
  0:[f.office,say('Please fix this and give me a complaint number.','कृपया इसे ठीक करें और मुझे शिकायत नंबर दें।')],
  3:[f.office,say(`Reminder: this has been open for ${age}. Please tell me when it will be fixed, and the complaint number.`,`याद दिलाने के लिए: यह ${age} से बाकी है। कृपया बताएं कब तक ठीक होगा, और शिकायत नंबर दें।`)],
  7:[f.power?f.office:say(`${councillor} / Zonal officer`,`${councillor} / ज़ोन अधिकारी`),say(`This has been open for ${age}. Please ask the responsible office to act, and tell residents the date.`,`यह ${age} से बाकी है। कृपया ज़िम्मेदार दफ्तर से काम करवाएं और लोगों को तारीख बताएं।`)],
  15:[say(`Head of department, ${f.office} / MLA`,`विभाग प्रमुख, ${f.office} / विधायक`),say(`This is still open after ${age}. Please have it looked at, fix a date for the repair and tell me which officer is responsible.`,`${age} बाद भी यह बाकी है। कृपया इसे दिखवाएं, मरम्मत की तारीख तय करें और बताएं कि ज़िम्मेदार अधिकारी कौन हैं।`)],
  21:[say('CM Helpline 181','सीएम हेल्पलाइन 181'),say(`This is still open after ${age}. Please register my complaint and give me its number.`,`${age} बाद भी यह बाकी है। कृपया मेरी शिकायत दर्ज करें और उसका नंबर दें।`)],
  30:[say('Member of Parliament, Bhopal','सांसद, भोपाल'),say(`This is still open after ${age}. Please take it up with the department and tell residents what it answers.`,`${age} बाद भी यह बाकी है। कृपया विभाग से बात करें और उसका जवाब लोगों को बताएं।`)]}[day];
 return `${say('To','सेवा में')}: ${to}\n\n${facts}\n\n${ask}`}
// one calendar file with every step still to come, as whole-day entries with an alert at 10 am. No account or phone number needed.
function ics(t,today,title,url){
 const flat=d=>d.replace(/-/g,''),text=s=>s.replace(/([\\;,])/g,'\\$1').replace(/\n/g,'\\n');
 const rows=plan(t,today).filter(s=>s.state==='todo');
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//LIVABLE//Case reminders//EN',...rows.flatMap(s=>['BEGIN:VEVENT',`UID:${t.code}-${s.day}@livable.today`,`DTSTAMP:${flat(today)}T000000Z`,`DTSTART;VALUE=DATE:${flat(s.due)}`,`SUMMARY:${text(`${title}: ${s.title[0]}`)}`,`DESCRIPTION:${text(`${s.title[1]}\n${url}`)}`,'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:LIVABLE','TRIGGER:PT10H','END:VALARM','END:VEVENT']),'END:VCALENDAR'].join('\r\n')}
root.LIVABLE_LADDER={DAYS,TITLE,plan,next,message,ics,add,gap};
})(typeof window==='undefined'?globalThis:window);
