'use strict';
function setupVoice(lookup,narration){
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
if(Recognition&&window.isSecureContext){
 const mic=el('mic');
 mic.hidden=false;
 mic.title='বাংলায় বলুন। ব্রাউজার অডিও অনলাইনে পাঠাতে পারে।';
 mic.onclick=()=>{
   if(!mic.dataset.permitted){
     if(!confirm('কথা বুঝতে ব্রাউজার অডিও অনলাইনে পাঠাতে পারে। চালু করবেন?'))return;
     mic.dataset.permitted='yes';
   }
   const recognition=new Recognition();
   recognition.lang='bn-BD';
   mic.disabled=true;
   el('message').textContent='শুনছি…';
   recognition.onresult=e=>{el('query').value=e.results[0][0].transcript;lookup(el('query').value)};
   recognition.onerror=()=>{el('message').textContent='কথা শোনা যায়নি। মাইক্রোফোনের অনুমতি যাচাই করুন অথবা লিখে খুঁজুন।'};
   recognition.onend=()=>{mic.disabled=false;if(el('message').textContent==='শুনছি…')el('message').textContent='আবার বলুন অথবা লিখে খুঁজুন।'};
   try{recognition.start()}catch{recognition.onerror();recognition.onend()}
 };
}
if(window.speechSynthesis){
 const speech=window.speechSynthesis;
 el('speak').hidden=false;
 el('speak').onclick=()=>{
   if(speech.speaking){speech.cancel();return}
   const voice=speech.getVoices().find(v=>v.lang.startsWith('bn'));
   const msg=new SpeechSynthesisUtterance(narration());
   msg.lang='bn-BD';
   if(voice)msg.voice=voice;
   msg.onstart=()=>{el('speak').textContent='থামান'};
   msg.onend=()=>{el('speak').textContent='নির্দেশনা শুনুন'};
   msg.onerror=e=>{
     msg.onend();
     if(!['canceled','interrupted'].includes(e.error))el('speechStatus').textContent='ডিভাইসে বাংলা কণ্ঠ চালু আছে কি না দেখুন।';
   };
   speech.speak(msg);
 };
}
}
