
'use strict';
const el = id => document.getElementById(id);
const bn = value => String(value).replace(/[0-9]/g,d=>'০১২৩৪৫৬৭৮৯'[d]);
// One corridor, with a doorway for each room and a central entrance.
const defaults = {
 gate:['মূল প্রবেশপথ','',270,231],
 student:['ছাত্রসেবা','১০১',100,109],
 library:['লাইব্রেরি','১০২',270,109],
 accounts:['হিসাব শাখা','১০৩',440,109],
 registrar:['রেজিস্ট্রার','১০৪',100,191],
 exam:['পরীক্ষা শাখা','১০৫',440,191]
};
const services = [
 {label:'সার্টিফিকেট',title:'মূল সার্টিফিকেট সংগ্রহ',docs:'স্টুডেন্ট আইডি ও রেজিস্ট্রেশন কার্ড',
 keys:['সার্টিফিকেট','সার্টিফিকিট','সনদ','certificate','certificate ta','sartificate','certif','sertificate','সার্টিফিকেইট'],
 steps:[['student','আবেদন ফরম নিন'],['library','লাইব্রেরি ক্লিয়ারেন্স নিন'],['accounts','বকেয়া যাচাই করুন'],['registrar','ফরম জমা দিয়ে সনদ নিন']]},
 {label:'আইডি কার্ড',title:'হারানো আইডি কার্ড',docs:'রেজিস্ট্রেশন কার্ড ও এক কপি ছবি',
 keys:['আইডি','আই ডি','id card','idcard','আইডি কার্ড','id hariye','lost id','identity card','id হারিয়ে','পরিচয় পত্র','পরিচয়পত্র'],
 steps:[['student','হারানোর তথ্য জানান'],['accounts','নতুন কার্ডের ফি জমা দিন'],['student','রসিদ দেখিয়ে আবেদন করুন']]},
 {label:'ট্রান্সক্রিপ্ট',title:'ট্রান্সক্রিপ্ট সংগ্রহ',docs:'স্টুডেন্ট আইডি ও ফলাফলের কপি',
 keys:['transcript','ট্রান্সক্রিপ্ট','মার্কশিট','মার্কশীট','marksheet','mark sheet','নম্বরপত্র','academic record'],
 steps:[['exam','ফলাফল যাচাই করান'],['accounts','ট্রান্সক্রিপ্টের ফি দিন'],['registrar','রসিদ দিয়ে ট্রান্সক্রিপ্ট নিন']]},
 {label:'ফি জমা',title:'সেমিস্টার ফি জমা',docs:'স্টুডেন্ট আইডি',
 keys:['বেতন','টাকা','ফি জমা','fee','fees','tuition','payment','pay semester dues','টিউশন','বকেয়া','বকেয়া','টিউশান','taka','beton','ফি দিতে','ফি কোথায়','ফি কত','ফি দেব'],
 steps:[['accounts','ফি জমা দিয়ে রসিদ নিন']]},
 {label:'বই ফেরত',title:'লাইব্রেরির বই ফেরত',docs:'বই ও লাইব্রেরি কার্ড',
 keys:['বই','boi','book','books','লাইব্রেরি ক্লিয়ারেন্স','library clearance'],
 steps:[['library','কাউন্টারে বই ফেরত দিন']]}
];
const places = {
 gate:['প্রবেশপথ','গেট','gate','entrance'],student:['ছাত্রসেবা','student service','student affairs'],
 library:['লাইব্রেরি','লাইব্রেরী','library','লাইব্রের'],
 accounts:['হিসাব','accounts','account','একাউন্ট','অ্যাকাউন্ট'],
 registrar:['রেজিস্ট্রার','রেজিস্টার','registrar','register office'],
 exam:['পরীক্ষা শাখা','exam office','exam section','পরীক্ষা নিয়ন্ত্রক']
};

const clean = value=>value.toLowerCase().replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d)).normalize('NFC').replace(/\s+/g,' ').trim();

const serviceKeys=['certificate','id','transcript','fee','book'];
services.forEach((item,i)=>item.key=serviceKeys[i]);
const numberOf = id=>clean(defaults[id][1])||'gate';
const offices=Object.keys(defaults).filter(id=>id!=='gate');
const baseOffice = room=>offices.find(id=>numberOf(id)===room)||'gate';
const labelOf = room=>room==='gate'?'মূল প্রবেশপথ':defaults[baseOffice(room)][0]+' · '+bn(room);
