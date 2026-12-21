'use strict';
async function showQR(){
 const {base}=await (await fetch('/api/state')).json();
 el('note').textContent=new URL(base).hostname==='127.0.0.1'?
 'লোকাল ডেমো · লিংক এই কম্পিউটারেই চলবে। ফোনে স্ক্যানের জন্য একই Wi-Fi থেকে সার্ভারের --lan মোড ব্যবহার করুন।':
 'একই Wi-Fi থেকে ফোনের ক্যামেরায় স্ক্যান করুন। প্রতিটি কোড নির্দিষ্ট কক্ষ থেকে পথ দেখাবে।';
 for(const id of Object.keys(defaults)){
   const room=numberOf(id),name=id==='gate'?'মূল প্রবেশপথ':'কক্ষ '+bn(room);
   const card=document.createElement('article');
   card.className='card';
   const heading=document.createElement('h2');
   heading.textContent='কোথায় কী · '+name;
   const img=new Image();
   img.src='/qr.svg?room='+room;img.alt=name+' এর QR কোড';
   const a=document.createElement('a');
   a.href=base+'#'+room;a.textContent=a.href;
   card.append(heading,img,a);
   el('codes').append(card);
 }
}
el('print').onclick=()=>window.print();
showQR().catch(()=>el('note').textContent='সার্ভার চালু করে আবার চেষ্টা করুন।');
