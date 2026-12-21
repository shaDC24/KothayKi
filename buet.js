'use strict';
// Independent snapshot of BUET Controller of Examinations guidance, 2026-12-22.
// These are collection rooms, not application counters or physical coordinates.
const el=id=>document.getElementById(id);
const services={
 transcript:{
   title:'ট্রান্সক্রিপ্ট',keys:['transcript','trancript','ট্রান্সক্রিপ্ট','ট্রান্সক্রিপট'],
   ug:'৩০৯',pg:'৩০৬',items:['মূল প্রভিশনাল পাস সার্টিফিকেট (PPC)','জাতীয় পরিচয়পত্র অথবা পাসপোর্ট']
 },
 ppc:{
   title:'প্রভিশনাল সনদ',keys:['ppc','provisional','সাময়িক','সাময়িক','প্রভিশনাল'],
   ug:'৩১০',pg:'৩০৬',items:['মূল টেস্টিমোনিয়াল','এসএসসি সার্টিফিকেট','জাতীয় পরিচয়পত্র অথবা পাসপোর্ট']
 },
 grade:{
   title:'গ্রেড শিট',keys:['grade sheet','gradesheet','grade-sheet','গ্রেড শিট','গ্রেডশিট','মার্কশিট','marksheet'],
   ug:'৩০৮',pg:'৩০৮',items:['স্টুডেন্ট আইডি, জাতীয় পরিচয়পত্র অথবা পাসপোর্টের যেকোনো একটি']
 },
 recheck:{
   title:'গ্রেড পুনর্নিরীক্ষণ',keys:['recheck','re-check','re check','review','রিচেক','পুনর্নিরীক্ষণ','পুনঃনিরীক্ষণ','খাতা চ্যালেঞ্জ']
 },
 certificate:{
   title:'মূল সনদ',keys:['original certificate','certificate','সার্টিফিকেট','সনদ','সনদপত্র'],
   ug:'৩১০',pg:'৩০৬',items:['মূল প্রভিশনাল পাস সার্টিফিকেট (PPC)','জাতীয় পরিচয়পত্র অথবা পাসপোর্ট','প্রযোজ্য হলে গাউন স্লিপ']
 }
};
const refs={
 'certificates':'আবেদন ও ফরমের নিয়ম',
 'receiving-certificates':'সংগ্রহের কক্ষ, সময় ও কাগজপত্র',
 'grade-recheck':'গ্রেড পুনর্নিরীক্ষণের নিয়ম',
 'contact':'অফিসের যোগাযোগ'
};
let selected='transcript';
const program=el('program');
function display(){
 window.speechSynthesis?.cancel();
 el('speechStatus').textContent='';
 el('speak').textContent='নির্দেশনা শুনুন';
 el('message').textContent='';
 el('results').hidden=false;
 const service=services[selected],pg=program.value==='pg';
 const original=selected==='certificate', recheck=selected==='recheck';
 const before=original&&el('stage').value==='before';
 for(const b of el('options').children)b.setAttribute('aria-pressed',b.value===selected);
 el('degree').textContent=program.selectedOptions[0].textContent;
 el('title').textContent=service.title;
 el('stageLabel').hidden=!original;
 el('biis').hidden=el('packing').hidden=recheck;
 const steps=[];
 if(recheck){
   steps.push('শেষ টার্মের গ্রেড শিট প্রস্তুত রাখুন।','সোনালী ব্যাংকে প্রতি কোর্সের জন্য ১০০ টাকা জমা দিন।',
     'ফল প্রকাশের তারিখ থেকে এক মাসের মধ্যে গ্রেড শিটসহ আবেদন পরীক্ষা নিয়ন্ত্রকের অফিসে জমা দিন।');
 }else{
   steps.push('BIIS-এ লগইন করে '+service.title+'-এর আবেদন করুন।');
   if(original){
     if(before){
       steps.push('উচ্চশিক্ষার জন্য জরুরি প্রয়োজন হলে PPC ও প্রমাণপত্র (যেমন অফার লেটার) একসঙ্গে PDF করে BIIS-এ দিন।',
         'অনুমোদনের পর ফি দিন। প্রক্রিয়ায় সর্বোচ্চ ১৪ কর্মদিবস লাগতে পারে। BIIS-এ অনুমোদনের তথ্য ও বার্তা দেখে সংগ্রহ করতে যান।');
     }else{
       steps.push('PPC জমা দিন। সমাবর্তনের পর '+(pg?'স্নাতকোত্তরের ফি ৩,৫০০':'স্নাতকের ফি ৩,০০০')+' টাকা।');
     }
   }else{
     steps.push('অনলাইনে আবেদন করতে না পারলে নিচের আবেদন নির্দেশিকায় '+({transcript:'৫.৪',ppc:'৫.৩',grade:'৫.৬'})[selected]+' অনুচ্ছেদ দেখুন।');
   }
   if(!before)steps.push('নথি প্রস্তুত হলে নিচের কাগজপত্র নিয়ে নির্ধারিত সময়ে সংগ্রহ করুন।');
 }
 const list=document.createElement('ol');
 for(const text of steps){
   const row=document.createElement('li');row.textContent=text;list.append(row);
 }
 el('instructions').replaceChildren(list);
 const items=[...(service.items||[])];
 if(before)items[1]='মূল জাতীয় পরিচয়পত্র';
 el('items').replaceChildren();
 for (const item of items){
   const label=document.createElement('label'), box=document.createElement('input');
   box.type='checkbox';box.onchange=progress;
   label.append(box,item);el('items').append(label);
 }
 progress();
 el('roomLabel').textContent=recheck?'আবেদন জমা':'সংগ্রহের কক্ষ';
 el('room').textContent=recheck?'পরীক্ষা নিয়ন্ত্রকের অফিস':'কক্ষ '+service[program.value];
 el('hours').textContent=recheck?'সময়সীমা · ফল প্রকাশের এক মাসের মধ্যে':'শনিবার–বুধবার · দুপুর ২টা–৩টা ৪৫ মিনিট (ছুটির দিন বাদে)';
 el('help').textContent=recheck?'জমা দেওয়ার নির্দিষ্ট কক্ষ ও সময় অফিস থেকে জেনে নিন।':'কক্ষ বন্ধ থাকলে ২০৩ নম্বর কক্ষে যোগাযোগ করুন।';
 const sources=recheck?['grade-recheck','contact']:['certificates','receiving-certificates','contact'];
 el('references').replaceChildren(...sources.map(key=>{
   const link=document.createElement('a');
   link.href='https://coe.buet.ac.bd/'+key+'.html';
   link.target='_blank';link.rel='noopener noreferrer';
   link.textContent=refs[key]+' ↗';return link;
 }));
}
function progress(){
 const boxes=el('items').querySelectorAll('input');
 const count=[...boxes].filter(input=>input.checked).length;
 el('progress').textContent=count===boxes.length?'তালিকা দেখা শেষ।':'আরও '+(boxes.length-count).toLocaleString('bn-BD')+'টি বিষয় মিলিয়ে নিন।';
}
function lookup(value){
 const q=value.normalize('NFC').toLowerCase().trim();
 const key=Object.keys(services).find(k=>services[k].keys.some(s=>q.includes(s.normalize('NFC'))));
 if(!key || /duplicate|lost|হারিয়ে|ডুপ্লিকেট|verification|attestation|সত্যায়ন/.test(q)){
   window.speechSynthesis?.cancel();
   el('message').textContent='এই অনুরোধের জন্য যাচাই করা নির্দেশনা নেই। তালিকা থেকে একটি সেবা বেছে নিন।';
   el('results').hidden=true;
   for(const b of el('options').children)b.setAttribute('aria-pressed','false');
   return;
 }
 if(/\b(pg|postgraduate|masters)\b|স্নাতকোত্তর/.test(q))program.value='pg';
 else if(/\b(ug|undergraduate)\b|স্নাতক/.test(q))program.value='ug';
 selected=key;
 if(key==='certificate'){
   if(/আগে|before/.test(q))el('stage').value='before';
   else if(/পরে|after/.test(q))el('stage').value='after';
 }
 display();
}
for(const [key,service] of Object.entries(services)){
 const btn=document.createElement('button');
 btn.textContent=key==='ppc'?'PPC':service.title;
 btn.value=key;
 btn.onclick=()=>{selected=key;el('query').value='';display()};
 el('options').append(btn);
}
program.onchange=()=>{el('query').value='';if(!el('results').hidden)display()};
el('stage').onchange=()=>{el('query').value='';display()};
el('search').onsubmit=e=>{e.preventDefault();lookup(el('query').value)};
setupVoice(lookup,()=>['degree','title','instructions','items','destination'].map(id=>el(id).innerText).join('। '));
display();
