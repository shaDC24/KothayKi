'use strict';
let state;
const selected=()=>services.find(s=>s.key===el('service').value);
function alertUser(msg,error=false){
 const out=el('status');
 out.textContent=msg;
 out.hidden=false;
 out.className=error?'error':'';
 out.scrollIntoView({block:'nearest'});
}
async function request(path,payload){
 const settings=payload===undefined?{}:{method:'POST',headers:{'X-Campus':'admin'},body:payload};
 const response=await fetch('/api/'+path,settings);
 const result=await response.json();
 if(!response.ok)throw Error(result.error);
 return result;
}
function showDocs(){
 const item=selected();
 el('docs').value=state.docs[item.key]||item.docs;
}
function summary(){
 const a=el('a').value,b=el('b').value;
 el('confirmed').checked=false;
 el('summary').textContent=a&&b&&a!==b?
   'প্রকাশের পর '+defaults[baseOffice(a)][0]+' → '+bn(b)+' এবং '+defaults[baseOffice(b)][0]+' → '+bn(a)+'।':'দুটি আলাদা অফিস নির্বাচন করুন।';
}
async function readState(){
 state=await request('admin');
 el('end').min=state.today;
 el('history').replaceChildren();
 if(!state.notices.length)el('history').textContent='এখন কোনো নোটিশ নেই।';
 for(const n of state.notices){
   const article=document.createElement('article');
   const title=document.createElement('strong');
   title.textContent=labelOf(n.a)+' ↔ '+labelOf(n.b);
   const span=document.createElement('p');
   span.textContent=(n.start>state.today?'নির্ধারিত':'চলমান')+' · '+bn(n.start)+' — '+bn(n.end);
   const details=document.createElement('details');
   const heading=document.createElement('summary');
   heading.textContent='নোটিশের লেখা';
   details.append(heading,n.source);
   const button=document.createElement('button');
   button.textContent='বাতিল করুন';
   button.onclick=async()=>{
     if(!confirm('নোটিশটি বাতিল করতে চান?'))return;
     try{
       await request('revoke',JSON.stringify({id:n.id}));
       await readState();alertUser('নোটিশ বাতিল হয়েছে।');
     }catch(e){alertUser(e.message,true)}
   };
   article.append(title,span,details,button);
   el('history').append(article);
 }
}
function clearDraft(){
 for(const id of ['a','b','start','end'])el(id).value='';
 el('hint').textContent='';
 summary();
}
for(const id of ['a','b']){
 el(id).add(new Option('বেছে নিন',''));
 for(const key of offices)el(id).add(new Option(labelOf(numberOf(key)),numberOf(key)));
}
for(const id of ['a','b','start','end'])el(id).oninput=summary;
el('source').oninput=clearDraft;
el('example').onclick=()=>{
 if(!state)return;
 el('file').value='';
 const end=new Date(state.today+'T00:00:00Z');
 end.setUTCDate(end.getUTCDate()+6);
 el('source').value=bn(state.today+' থেকে '+end.toISOString().slice(0,10)+' পর্যন্ত রেজিস্ট্রার অফিস (১০৪) এবং পরীক্ষা শাখা (১০৫) তাদের কক্ষ বিনিময় করবে।');
 clearDraft();
 el('preview').click();
};
async function extract(input){
 clearDraft();
 el('preview').disabled=true;
 el('hint').textContent='লেখা পরীক্ষা করা হচ্ছে…';
 try{
   const data=await request('preview',input);
   el('source').value=data.source;
   if(data.rooms.length)[el('a').value,el('b').value]=data.rooms;
   if(data.dates.length)[el('start').value,el('end').value]=data.dates;
   el('hint').textContent=data.rooms.length&&data.dates.length?'সম্ভাব্য কক্ষ ও তারিখ পাওয়া গেছে। প্রকাশের আগে মিলিয়ে নিন।':'সব তথ্য শনাক্ত হয়নি। নিচে সঠিক তথ্য পূরণ করুন।';
   summary();
 }catch(e){el('hint').textContent=e.message}
 finally{el('preview').disabled=false}
}
el('preview').onclick=()=>extract(el('source').value);
el('file').onchange=()=>{
 const file=el('file').files[0];if(!file)return;
 el('source').value='';clearDraft();
 if(file.size>2000000){el('hint').textContent='ফাইলটি সর্বোচ্চ ২ MB হতে পারে।';return}
 extract(file);
};
el('approve').onsubmit=async e=>{
 e.preventDefault();
 el('publish').disabled=true;
 try{
   const data=Object.fromEntries(['a','b','start','end','source'].map(id=>[id,el(id).value]));
   await request('approve',JSON.stringify(data));
   clearDraft();el('source').value='';el('file').value='';
   await readState();alertUser('নোটিশ অনুমোদিত হয়েছে।');
 }catch(e){alertUser(e.message,true)}
 finally{el('publish').disabled=false}
};
for(const s of services)el('service').add(new Option(s.title,s.key));
el('service').onchange=showDocs;
async function save(docs){
 try{
   await request('docs',JSON.stringify({service:el('service').value,docs}));
   await readState();showDocs();alertUser('কাগজপত্রের তালিকা সংরক্ষিত হয়েছে।');
 }catch(e){alertUser(e.message,true)}
}
el('edit').onsubmit=e=>{e.preventDefault();if(el('docs').value.trim())save(el('docs').value.trim())};
el('restore').onclick=()=>save('');
readState().then(showDocs).catch(e=>alertUser(e.message,true));
