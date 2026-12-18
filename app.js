/* ============================================================
   สมุดรายจ่ายของฉัน — app.js  (ใช้ร่วมกันทุกหน้า)
   1 ค่าคงที่ · 2 ตัวช่วย+ข้อมูล · 3 ส่วนกลาง UI · 4 ตรรกะ · 5 แต่ละหน้า
   ข้อมูลเก็บใน localStorage คีย์ "expense-tracker-v1"
   ============================================================ */
"use strict";

/* ---------- 1. ค่าคงที่ ---------- */
const CATS=[["อาหาร","🍜"],["เครื่องดื่ม","🧋"],["เดินทาง","🚌"],["ของใช้","🛍️"],["เน็ต/โทรศัพท์","📱"],["บันเทิง","🎮"],["อื่นๆ","📌"]];
// คำสำคัญสำหรับจัดหมวดอัตโนมัติ (เรียงตามความสำคัญ)
const RULES=[["เดินทาง","รถ,วิน,แท็กซี่,grab,bolt,น้ำมัน,เดินทาง,มอไซค์,ตั๋ว,bts,mrt,เรือ"],["เน็ต/โทรศัพท์","เน็ต,เติมเงิน,ซิม,โทรศัพท์,wifi"],["เครื่องดื่ม","กาแฟ,ชา,น้ำ,นม,โกโก้,ชานม,คาเฟ่,cafe,โค้ก,เป๊ปซี่,สมูทตี้"],["อาหาร","ข้าว,ก๋วยเตี๋ยว,หมู,ไก่,กับข้าว,อาหาร,ส้มตำ,ขนม,มื้อ,เส้น,ผัด,โจ๊ก,ไข่,พิซซ่า,kfc,มาม่า,บะหมี่,ปลา,กุ้ง,ต้ม,แกง,ไอติม,ผลไม้"],["บันเทิง","หนัง,เกม,netflix,spotify,เที่ยว,คาราโอเกะ,เหล้า,เบียร์,คอนเสิร์ต"],["ของใช้","สบู่,ยาสีฟัน,ซื้อ,ของใช้,เสื้อ,กางเกง,ปากกา,สมุด,ปริ้น,ถ่ายเอกสาร,แชมพู,ยา"]];
const COL=["#8b5cf6","#d946ef","#38bdf8","#f472b6","#a78bfa","#34d399","#fbbf24"];
const MON=["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
const MS=["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
const DAYS=["อาทิตย์","จันทร์","อังคาร","พุธ","พฤหัสบดี","ศุกร์","เสาร์"];
const KEY="expense-tracker-v1";
const PAGE=document.body.dataset.page;
const NAV=[["app.html","home","📝","บันทึก"],["history.html","history","🗓️","ประวัติ"],["summary.html","summary","📊","สรุป"],["auto.html","auto","⚡","อัตโนมัติ"]];

/* ---------- 2. ตัวช่วย + ข้อมูล ---------- */
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,"0");
const ymd=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const P=s=>new Date(s+"T00:00:00");
const addD=(s,n)=>{const d=P(s);d.setDate(d.getDate()+n);return ymd(d)};
const diff=(a,b)=>Math.round((P(b)-P(a))/864e5);
const baht=n=>"฿"+Number(n).toLocaleString("th-TH",{maximumFractionDigits:2});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dim=(y,m)=>new Date(y,m+1,0).getDate();
const sum=a=>a.reduce((t,i)=>t+i.amount,0);
const dlabel=s=>+s.slice(8)+" "+MS[+s.slice(5,7)-1];
const icOf=c=>(CATS.find(q=>q[0]===c)||["","📌"])[1];
const TODAY=()=>ymd(new Date());
const dayName=s=>s===TODAY()?"วันนี้":s===addD(TODAY(),-1)?"เมื่อวาน":"วัน"+DAYS[P(s).getDay()];
const rd=()=>matchMedia("(prefers-reduced-motion:reduce)").matches;
const guess=s=>{if(!S.cfg.autocat)return null;s=s.toLowerCase();for(const [c,w] of RULES)if(w.split(",").some(k=>s.includes(k)))return c;return null};

let S={items:[],funds:[],rec:[],theme:"",tgt:5,recap:"",skip:false,cfg:{}};
try{const r=localStorage.getItem(KEY);if(r)Object.assign(S,JSON.parse(r))}catch(e){}
S.cfg=Object.assign({autocat:true,learn:true,recap:true,low:20},S.cfg||{});
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast("บันทึกลงเบราว์เซอร์ไม่ได้ ลองสำรองข้อมูลไว้")}};

/* ---------- 3. ส่วนกลาง UI ---------- */
document.body.insertAdjacentHTML("beforeend",'<div class="toast" id="toast" role="status"><span id="tmsg"></span><button id="tund" hidden>เลิกทำ</button></div>');
function toast(t,undo){const e=$("toast"),u=$("tund");$("tmsg").textContent=t;u.hidden=!undo;u.onclick=()=>{undo();e.classList.remove("show")};e.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("show"),undo?6000:2300)}
function burst(list){if(rd())return;for(let i=0;i<14;i++){const s=document.createElement("span");s.className="fx";s.textContent=list[i%list.length];s.style.left="50%";s.style.top="55%";s.style.setProperty("--x",(Math.random()*340-170)+"px");s.style.setProperty("--y",(-Math.random()*260-60)+"px");s.style.setProperty("--r",(Math.random()*360-180)+"deg");document.body.appendChild(s);setTimeout(()=>s.remove(),1300)}}
function count(el,v,fmt){if(!el)return;const from=el._v||0;el._v=v;const t0=performance.now();(function f(t){const k=rd()?1:Math.min(1,(t-t0)/700),e=1-Math.pow(1-k,3);el.textContent=fmt(from+(v-from)*e);if(k<1)requestAnimationFrame(f)})(t0)}
function chrome(){
  const mb=$("mbar");
  if(mb)mb.innerHTML='<div class="dots" aria-hidden="true"><i></i><i></i><i></i></div><a class="brand" href="index.html?home">💜 สมุดรายจ่ายของฉัน</a><div class="mb"><button class="ic-btn" id="theme" aria-label="สลับโหมดสว่าง/มืด"></button></div>';
  const dk=$("dock");if(dk)dk.innerHTML=NAV.map(n=>`<a href="${n[0]}" class="${n[1]===PAGE?"on":""}"><span>${n[2]}</span>${n[3]}</a>`).join("");
  const setT=t=>{document.documentElement.dataset.theme=t;const b=$("theme");if(b)b.textContent=t==="dark"?"☀️":"🌙"};
  setT(S.theme||"dark");
  const b=$("theme");if(b)b.onclick=()=>{S.theme=document.documentElement.dataset.theme==="dark"?"light":"dark";setT(S.theme);save()};
}
// ไฟส่องตามเมาส์บนการ์ด
document.addEventListener("pointermove",e=>{const c=e.target.closest&&e.target.closest(".card");if(c){const r=c.getBoundingClientRect();c.style.setProperty("--mx",e.clientX-r.left+"px");c.style.setProperty("--my",e.clientY-r.top+"px")}});
// เปลี่ยนหน้าแบบ fade
document.addEventListener("click",e=>{const a=e.target.closest("a[href]");if(!a||a.target||e.metaKey||e.ctrlKey||e.shiftKey||!/\.html/.test(a.getAttribute("href")))return;e.preventDefault();document.body.classList.add("out");setTimeout(()=>{location.href=a.href},rd()?0:220)});
addEventListener("pageshow",()=>document.body.classList.remove("out"));
// กด / เพื่อพิมพ์บันทึกทันที
document.addEventListener("keydown",e=>{if(e.key==="/"&&$("smart")&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();$("smart").focus()}});
// ลบรายการ / ลบทั้งวัน (ใช้ร่วมกัน) พร้อมเลิกทำ
document.addEventListener("click",e=>{
  const dd=e.target.closest("[data-dd]");
  if(dd){const d=dd.dataset.dd,a=S.items.filter(i=>i.date===d),b=S.funds.filter(f=>f.date===d);S.items=S.items.filter(i=>i.date!==d);S.funds=S.funds.filter(f=>f.date!==d);save();render();toast("ลบทั้งวัน "+dlabel(d)+" แล้ว",()=>{S.items.push(...a);S.funds.push(...b);save();render()});return}
  const b=e.target.closest(".del[data-t]");if(!b)return;
  const k=b.dataset.t==="i"?"funds":"items",id=+b.dataset.id,rec=S[k].find(x=>x.id===id);if(!rec)return;
  S[k]=S[k].filter(x=>x.id!==id);save();render();toast("ลบแล้ว",()=>{S[k].push(rec);save();render()});
});

/* ---------- 4. ตรรกะ ---------- */
// รายการซ้ำอัตโนมัติ
function recHit(r,d){const dt=P(d),w=dt.getDay();if(r.freq==="all")return true;if(r.freq==="wk")return w>0&&w<6;if(r.freq==="w")return w===+r.on;if(r.freq==="m")return dt.getDate()===Math.min(+r.on,dim(dt.getFullYear(),dt.getMonth()));return false}
function recLabel(r){return r.freq==="all"?"ทุกวัน":r.freq==="wk"?"จันทร์–ศุกร์":r.freq==="w"?"ทุกวัน"+DAYS[r.on]:"ทุกวันที่ "+r.on+" ของเดือน"}
function nextHit(r){let d=addD(TODAY(),1);for(let i=0;i<400;i++){if(recHit(r,d))return d;d=addD(d,1)}return null}
function runRec(){let n=0;const t=TODAY();S.rec.forEach(r=>{let d=addD(r.last,1),g=0;while(d<=t&&g++<400){if(recHit(r,d)){const o={id:Date.now()+Math.random(),date:d,amount:r.amount,note:r.note,auto:1};if(r.kind==="in")S.funds.push(o);else{o.cat=r.cat;S.items.push(o)}n++}d=addD(d,1)}r.last=t});if(n){save();setTimeout(()=>toast("⚡ เพิ่มรายการอัตโนมัติ "+n+" รายการ"),700)}}
// เงินแต่ละก้อนอยู่ได้กี่วัน (ใช้เงินก้อนที่ได้ก่อนก่อน)
function rounds(){
  const F=[...S.funds].sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id),I=[...S.items].sort((a,b)=>a.date.localeCompare(b.date));
  const run=[];let c=0;I.forEach(i=>{c+=i.amount;run.push([i.date,c])});
  const totS=c,t=TODAY(),out=[];let cum=0,prevEnd=null,act=false;
  F.forEach(f=>{const before=cum;cum+=f.amount;const start=prevEnd&&prevEnd>f.date?prevEnd:f.date;const hit=run.find(r=>r[1]>=cum-1e-9);
    if(hit){const end=hit[0]<start?start:hit[0];out.push({f,start,end,days:diff(start,end)+1,state:"done",spent:f.amount});prevEnd=end}
    else if(!act){act=true;out.push({f,start,end:null,days:Math.max(1,diff(start,t)+1),state:"live",spent:Math.min(f.amount,Math.max(0,totS-before))})}
    else out.push({f,start,end:null,days:0,state:"wait",spent:0})});
  return out;
}
function avg7(){if(!S.items.length)return 0;const t=TODAY(),first=S.items.map(i=>i.date).sort()[0];const w=Math.min(7,Math.max(1,diff(first,t)+1)),from=addD(t,-(w-1));return sum(S.items.filter(i=>i.date>=from&&i.date<=t))/w}
function state(){const R=rounds(),bal=sum(S.funds)-sum(S.items),unf=sum(R.filter(r=>r.state!=="done").map(r=>r.f));return {R,bal,pct:bal>0&&unf?Math.min(1,bal/unf):0}}
// ข้อความสรุปเงินคงเหลือ + พยากรณ์วันเงินหมด
function hero(){
  const t=TODAY(),{bal,pct}=state();let msg="",lbl="เงินที่เหลือ";
  if(!S.funds.length){lbl="ยังไม่มีเงินในกระเป๋า";msg="เริ่มต้น 2 ขั้น: ① พิมพ์ “ได้เงิน 500” ② พิมพ์รายจ่าย เช่น “ชานม 45” แล้วเว็บจะบอกว่าเงินอยู่ได้อีกกี่วัน"}
  else if(bal<=0)msg=bal===0?"เงินก้อนนี้หมดพอดี ได้ก้อนใหม่แล้วพิมพ์ “ได้เงิน ...”":"ใช้เกินที่ได้มา "+baht(-bal);
  else{const a=avg7();if(a>0){const left=bal/a,d=Math.floor(left);msg="ตอนนี้ใช้วันละประมาณ "+baht(Math.round(a))+" เงินจะอยู่ได้อีก "+(left<1?"ไม่ถึง 1 วัน":d+" วัน (ถึงราววันที่ "+dlabel(addD(t,d))+")")}else msg="ยังไม่มีรายจ่าย เงินยังอยู่ครบ"}
  return {bal,pct,msg,lbl,low:S.funds.length>0&&bal>0&&pct<S.cfg.low/100}
}
function insights(){
  const t=TODAY(),{R}=state(),td=sum(S.items.filter(i=>i.date===t)),a7=avg7(),rows=[];
  if(a7>0&&td>0){const q=td/a7;rows.push([q>1.15?"📈":q<.85?"📉":"⚖️",q>1.15?"วันนี้ใช้สูงกว่าค่าเฉลี่ย 7 วัน":q<.85?"วันนี้ใช้ต่ำกว่าค่าเฉลี่ย 7 วัน":"วันนี้ใช้ใกล้เคียงค่าเฉลี่ย"])}
  const mi=S.items.filter(i=>i.date.startsWith(t.slice(0,7)));
  if(mi.length){const by={};mi.forEach(i=>by[i.cat]=(by[i.cat]||0)+i.amount);const e=Object.entries(by).sort((a,b)=>b[1]-a[1])[0];rows.push([icOf(e[0]),"เดือนนี้ใช้กับ"+e[0]+"มากสุด "+Math.round(e[1]/sum(mi)*100)+"%"])}
  const dn=R.filter(x=>x.state==="done");if(dn.length)rows.push(["⏳","เงินแต่ละก้อนอยู่ได้เฉลี่ย "+(Math.round(dn.reduce((s,x)=>s+x.days,0)/dn.length*10)/10)+" วัน"]);
  return rows;
}
// อ่านข้อความที่พิมพ์ → จ่าย/ได้เงิน, จำนวน, หมวด, วันที่ (จำราคา+หมวดจากประวัติได้)
let addDate=TODAY();
function parse(raw){
  let s=raw.trim().replace(/(\d),(\d{3})/g,"$1$2");if(!s)return null;
  let off=null,t=s;
  if(/เมื่อวานซืน/.test(t)){off=-2;t=t.replace(/เมื่อวานซืน/,"")}else if(/เมื่อวาน/.test(t)){off=-1;t=t.replace(/เมื่อวาน/,"")}
  t=t.replace(/วันนี้/g,"");
  const isIn=/^\s*(ได้|รับ|เงินเข้า|\+)|ได้เงิน|รับเงิน|เงินเข้า|ได้รับ/.test(s);
  const m=[...t.matchAll(/\d+(?:\.\d+)?/g)];let amount=null,note,auto=false;
  if(m.length){const l=m[m.length-1];amount=parseFloat(l[0]);note=t.slice(0,l.index)+" "+t.slice(l.index+l[0].length)}else note=t;
  note=note.replace(/บาท|฿/g,"");
  if(isIn)note=note.replace(/ได้รับเงิน|ได้เงิน|รับเงิน|เงินเข้า|ได้รับ|^\s*ได้|^\s*รับ|^\s*\+/g,"");
  note=note.replace(/\s+/g," ").trim();
  const k=note.toLowerCase(),rev=S.cfg.learn?[...(isIn?S.funds:S.items)].reverse():[];
  const same=k?rev.find(i=>(i.note||"").toLowerCase()===k):null;
  if(amount===null){const h=isIn&&!k?rev[0]:same||(k?rev.find(i=>(i.note||"").toLowerCase().includes(k)):null);if(!h)return {err:1};amount=h.amount;auto=true}
  return {isIn,amount,note,auto,cat:isIn?null:(same&&same.cat)||guess(note)||"อื่นๆ",date:off===null?addDate:addD(TODAY(),off)};
}
// แถวรายการ (ใช้ร่วมกันทุกหน้า) — แสดงวันที่ทุกแถว
const row=(i,t,n)=>t==="i"?`<div class="item in" style="animation-delay:${n*45}ms"><div class="ic">💰</div><div><div class="n">${esc(i.note||"ได้รับเงิน")} ${i.auto?"⚡":""}</div><div class="d">ได้เงินมา · ${dlabel(i.date)}</div></div><div class="p">+${baht(i.amount)}</div><button class="del" data-t="i" data-id="${i.id}" aria-label="ลบ">✕</button></div>`:`<div class="item" style="animation-delay:${n*45}ms"><div class="ic">${icOf(i.cat)}</div><div><div class="n">${esc(i.note||i.cat)} ${i.auto?"⚡":""}</div><div class="d">${esc(i.cat)} · ${dlabel(i.date)}</div></div><div class="p">−${baht(i.amount)}</div><button class="del" data-t="o" data-id="${i.id}" aria-label="ลบ">✕</button></div>`;

function render(){({home:renderHome,history:renderHist,summary:renderSum,auto:renderRec}[PAGE]||(()=>{}))()}

/* ---------- 5a. หน้าต้อนรับ (index.html) ---------- */
const DEMO=[["ชานม 45","🧋 เครื่องดื่ม · ฿45 · วันนี้"],["ข้าวมันไก่ 50 เมื่อวาน","🍜 อาหาร · ฿50 · เมื่อวาน"],["ได้เงิน 500 จากแม่","💰 ได้เงินมา · ฿500 · วันนี้"],["ค่าวิน 30","🚌 เดินทาง · ฿30 · วันนี้"]];
function pageWelcome(){
  if(S.skip&&!location.search.includes("home")){location.replace("app.html");return}
  const h=hero();count($("lBal"),Math.max(h.bal,0),baht);$("lMsg").textContent=h.msg;
  $("skipc").checked=!!S.skip;$("skipc").onchange=e=>{S.skip=e.target.checked;save()};
  const inp=$("demoIn"),out=$("demoOut");let di=0,ci=0;
  if(rd()){inp.textContent=DEMO[0][0];out.textContent=DEMO[0][1];out.classList.add("on")}
  else(function tick(){const [txt,res]=DEMO[di];
    if(ci<txt.length){ci++;inp.textContent=txt.slice(0,ci);setTimeout(tick,75)}
    else{out.textContent=res;out.classList.add("on");setTimeout(()=>{inp.textContent="";out.classList.remove("on");out.textContent="";ci=0;di=(di+1)%DEMO.length;setTimeout(tick,500)},2000)}})();
  if("IntersectionObserver" in window){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("show");io.unobserve(e.target)}}),{threshold:.12});document.querySelectorAll(".rv").forEach(el=>io.observe(el))}
  else document.querySelectorAll(".rv").forEach(el=>el.classList.add("show"));
}

/* ---------- 5b. หน้าบันทึก (app.html) ---------- */
let ovr=null,FQ=[];
function renderHome(){
  const now=new Date(),t=ymd(now),hr=now.getHours(),h=hero();
  $("greet").textContent=hr<11?"อรุณสวัสดิ์ ☀️":hr<17?"สวัสดีตอนบ่าย":hr<20?"สวัสดีตอนเย็น":"สวัสดีตอนค่ำ 🌙";
  $("todayLabel").textContent="วัน"+DAYS[now.getDay()]+"ที่ "+now.getDate()+" "+MON[now.getMonth()]+" "+(now.getFullYear()+543);
  count($("hBal"),Math.max(h.bal,0),baht);$("hLbl").textContent=h.lbl;$("hMsg").textContent=h.msg;
  $("alert").hidden=!h.low;$("alert").textContent="⚠️ เงินเหลือไม่ถึง "+S.cfg.low+"% แล้ว ระวังหมดไว";
  $("batt").style.width=h.pct*100+"%";$("batt").classList.toggle("low",h.low||(S.funds.length>0&&h.bal<=0));$("pctT").textContent="เหลือ "+Math.round(h.pct*100)+"%";
  $("ins").innerHTML=insights().slice(0,3).map(x=>`<span class="tag">${x[0]} ${x[1]}</span>`).join("");
  const ti=S.items.filter(i=>i.date===t).sort((a,b)=>b.id-a.id),tf=S.funds.filter(f=>f.date===t);
  $("tTotal").textContent=ti.length?"ใช้ไป "+baht(sum(ti)):"";
  const all=[...tf.map((i,n)=>row(i,"i",n)),...ti.slice(0,5).map((i,n)=>row(i,"o",n+tf.length))];
  $("tList").innerHTML=all.length?all.join("")+(ti.length>5?`<div class="empty" style="padding:10px">และอีก ${ti.length-5} รายการ · <a href="history.html" style="color:var(--c4)">ดูทั้งหมดในประวัติ</a></div>`:""):'<div class="empty">วันนี้ยังไม่มีรายการ พิมพ์ในช่องด้านบนได้เลย</div>';
  renderFreq();showPrev();
}
const HINT="ตัวอย่าง: “ชานม 45” = จ่าย 45 บาท · “ได้เงิน 500” = ได้เงินมา · พิมพ์แค่ “ชานม” ระบบจำราคาเดิมให้ · กด / เพื่อพิมพ์ทันที";
function showPrev(){const p=parse($("smart").value),e=$("sPrev"),pc=$("pcats");pc.hidden=true;
  if(!p){e.className="prev";e.textContent=HINT;return}
  if(p.err){e.className="prev";e.textContent="ใส่จำนวนเงินด้วยนะ เช่น ชานม 45";return}
  const c=ovr||p.cat;
  e.className="prev ok";e.textContent=(p.isIn?"💰 ได้เงินมา":icOf(c)+" จ่าย · "+c)+" · "+baht(p.amount)+(p.auto?" (จำราคาเดิม)":"")+(p.note?" · "+p.note:"")+" · "+dayName(p.date)+" "+dlabel(p.date);
  if(!p.isIn){pc.hidden=false;pc.innerHTML=CATS.map(x=>`<button class="chip mini${x[0]===c?" on":""}" data-c="${x[0]}">${x[1]} ${x[0]}</button>`).join("")}
}
function setDC(k){[...$("dc").children].forEach(x=>x.classList.toggle("on",x.dataset.dc===k));
  if(k==="pick"){$("dPick").style.display="block";$("dPick").value=addDate;$("dPick").focus()}else{$("dPick").style.display="none";addDate=addD(TODAY(),+k)}showPrev()}
function commit(isIn,a,d,note,c){const rec={id:Date.now()+Math.random(),date:d,amount:Math.round(a*100)/100,note:note},k=isIn?"funds":"items";
  if(!isIn)rec.cat=c;S[k].push(rec);save();burst(isIn?["💰","✨","💜"]:["✨","💜"]);render();
  toast((isIn?"ได้เงินมา +":"จ่าย −")+baht(a)+" · "+dlabel(d),()=>{S[k]=S[k].filter(x=>x.id!==rec.id);save();render()})}
function smartAdd(){const p=parse($("smart").value);if(!p||p.err){toast("พิมพ์พร้อมจำนวนเงิน เช่น ชานม 45");return}commit(p.isIn,p.amount,p.date,p.note,ovr||p.cat);$("smart").value="";ovr=null;setDC("0")}
function renderFreq(){
  const g={};[...S.items].sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id).forEach(i=>{const k=(i.note||"").trim().toLowerCase();if(!k)return;const o=g[k]=g[k]||{n:0};o.n++;o.note=i.note;o.amt=i.amount;o.cat=i.cat});
  FQ=Object.values(g).filter(x=>x.n>=2).sort((a,b)=>b.n-a.n).slice(0,6);
  if(FQ.length){$("fqL").textContent="ที่ใช้บ่อย · กดครั้งเดียวบันทึกเลย";$("fq").innerHTML=FQ.map((x,i)=>`<button class="chip" data-q="${i}">${icOf(x.cat)} ${esc(x.note)} ${x.amt}</button>`).join("")}
  else{$("fqL").textContent="ลองกดดู";$("fq").innerHTML=["ข้าวมันไก่ 50","ชานม 45","ค่าวิน 30","ได้เงิน 500"].map(x=>`<button class="chip" data-ex="${x}">${x}</button>`).join("")}
}
function weekRecap(){
  if(!S.cfg.recap||!$("recd"))return;
  const t=TODAY(),mon=addD(t,-((P(t).getDay()+6)%7));if(S.recap===mon)return;
  const a=addD(mon,-7),b=addD(mon,-1),its=S.items.filter(i=>i.date>=a&&i.date<=b);
  S.recap=mon;save();if(!its.length)return;
  const tot=sum(its),by={};its.forEach(i=>by[i.cat]=(by[i.cat]||0)+i.amount);const top=Object.entries(by).sort((x,y)=>y[1]-x[1])[0],sd=new Set(its.map(i=>i.date)).size;
  const pa=addD(a,-7),prev=sum(S.items.filter(i=>i.date>=pa&&i.date<a)),cmp=prev>0?(tot<prev?"📉 น้อยกว่าสัปดาห์ก่อน "+Math.round((1-tot/prev)*100)+"%":"📈 มากกว่าสัปดาห์ก่อน "+Math.round((tot/prev-1)*100)+"%"):"";
  $("recB").innerHTML=`<h2>🗞️ สรุปสัปดาห์ที่แล้ว</h2><div class="hint">${dlabel(a)} – ${dlabel(b)}</div><div class="verdict">ใช้ไป ${baht(tot)}</div><div class="story"><div class="al"><span>📊</span><span>เฉลี่ยวันละ ${baht(Math.round(tot/7))}</span></div><div class="al"><span>${icOf(top[0])}</span><span>ใช้กับ“${esc(top[0])}”มากสุด ${baht(top[1])}</span></div><div class="al"><span>✅</span><span>ไม่ได้ใช้เงินเลย ${7-sd} วัน</span></div>${cmp?`<div class="al"><span>🔁</span><span>${cmp}</span></div>`:""}</div>`;
  setTimeout(()=>{if($("recd").showModal)$("recd").showModal()},900);
}
function pageHome(){
  $("smart").oninput=()=>{ovr=null;showPrev()};
  $("pcats").onclick=e=>{const b=e.target.closest("[data-c]");if(b){ovr=b.dataset.c;showPrev()}};
  $("dc").onclick=e=>{const b=e.target.closest("[data-dc]");if(b)setDC(b.dataset.dc)};
  $("dPick").onchange=e=>{if(e.target.value){addDate=e.target.value;showPrev()}};
  $("sGo").onclick=smartAdd;$("smart").addEventListener("keydown",e=>{if(e.key==="Enter")smartAdd()});
  $("fq").onclick=e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.q!==undefined){const x=FQ[+b.dataset.q];commit(false,x.amt,addDate,x.note,x.cat)}else if(b.dataset.ex){$("smart").value=b.dataset.ex;showPrev();$("smart").focus()}};
  $("recX").onclick=()=>$("recd").close();$("recd").addEventListener("click",e=>{if(e.target===$("recd"))$("recd").close()});
  renderHome();weekRecap();
}

/* ---------- 5c. หน้าประวัติ (history.html) ---------- */
let hm=new Date(),hf="all",hq="";hm.setDate(1);
function renderHist(){
  const y=hm.getFullYear(),m=hm.getMonth(),pre=hq?"":y+"-"+pad(m+1);
  $("hLabel").textContent=hq?"ผลการค้นหา":MON[m]+" "+(y+543);
  const match=e=>!hq||((e.note||"")+" "+(e.cat||"ได้เงิน")).toLowerCase().includes(hq);
  const E=[];if(hf!=="out")S.funds.forEach(f=>f.date.startsWith(pre)&&match(f)&&E.push({...f,t:"i"}));if(hf!=="in")S.items.forEach(i=>i.date.startsWith(pre)&&match(i)&&E.push({...i,t:"o"}));
  const sp=sum(E.filter(e=>e.t==="o")),gt=sum(E.filter(e=>e.t==="i"));
  $("hSum").textContent=E.length?"ใช้ไป "+baht(sp)+(gt?" · ได้เงิน "+baht(gt):"")+" · "+E.length+" รายการ":"";
  if(!E.length){$("hist").innerHTML='<div class="empty">'+(hq?"ไม่พบรายการที่ค้นหา":"เดือนนี้ยังไม่มีรายการ")+'</div>';return}
  const G={};E.forEach(e=>(G[e.date]=G[e.date]||[]).push(e));let n=0;
  $("hist").innerHTML=Object.keys(G).sort().reverse().map(d=>{const L=G[d].sort((a,b)=>b.id-a.id),s=sum(L.filter(e=>e.t==="o")),g=sum(L.filter(e=>e.t==="i"));
    return `<div class="gh"><div><b>${dayName(d)}</b><small>${dlabel(d)}</small></div><div class="gt2">${s?"−"+baht(s):""}${g?" <span style='color:var(--in)'>+"+baht(g)+"</span>":""}<button class="chip mini" data-dd="${d}">ลบทั้งวัน</button></div></div>`+L.map(e=>row(e,e.t,Math.min(n++,8))).join("")}).join("");
}
function pageHistory(){
  $("hfl").onclick=e=>{const b=e.target.closest("[data-f]");if(b){hf=b.dataset.f;[...$("hfl").children].forEach(x=>x.classList.toggle("on",x===b));renderHist()}};
  $("q").oninput=e=>{hq=e.target.value.trim().toLowerCase();renderHist()};
  $("hPrev").onclick=()=>{hm.setMonth(hm.getMonth()-1);renderHist()};$("hNext").onclick=()=>{hm.setMonth(hm.getMonth()+1);renderHist()};
  renderHist();
}

/* ---------- 5d. หน้าสรุป (summary.html) ---------- */
let mode="month",cur=new Date();
function key(){return mode==="day"?ymd(cur):mode==="month"?cur.getFullYear()+"-"+pad(cur.getMonth()+1):String(cur.getFullYear())}
function renderSum(){
  const now=new Date(),t=ymd(now),mk=t.slice(0,7),yk=t.slice(0,4);
  const mi=S.items.filter(i=>i.date.startsWith(mk)),yi=S.items.filter(i=>i.date.startsWith(yk)),ti=S.items.filter(i=>i.date===t);
  count($("sDay"),sum(ti),baht);$("sDayS").textContent=ti.length+" รายการ";count($("sMonth"),sum(mi),baht);$("sMonthS").textContent=mi.length+" รายการ";count($("sYear"),sum(yi),baht);$("sYearS").textContent=yi.length+" รายการ";
  const k=key(),y=cur.getFullYear(),m=cur.getMonth();
  const its=S.items.filter(i=>i.date.startsWith(k)),got=sum(S.funds.filter(f=>f.date.startsWith(k))),tot=sum(its);
  $("curLabel").textContent=mode==="day"?dayName(ymd(cur))+" "+dlabel(ymd(cur)):mode==="month"?MON[m]+" "+(y+543):"ปี "+(y+543);
  let days;if(mode==="day")days=1;else if(mode==="month")days=(y===now.getFullYear()&&m===now.getMonth())?now.getDate():(new Date(y,m,1)>now?0:dim(y,m));else days=y===now.getFullYear()?diff(y+"-01-01",t)+1:(y>now.getFullYear()?0:(y%4===0?366:365));
  const avg=days?tot/days:0,sd=new Set(its.map(i=>i.date));
  let pk,pdays,pn;if(mode==="day"){pk=addD(ymd(cur),-1);pdays=1;pn="เมื่อวาน"}else if(mode==="month"){const d=new Date(y,m-1,1);pk=d.getFullYear()+"-"+pad(d.getMonth()+1);pdays=dim(d.getFullYear(),d.getMonth());pn="เดือนก่อน"}else{pk=String(y-1);pdays=(y-1)%4===0?366:365;pn="ปีก่อน"}
  const ptot=sum(S.items.filter(i=>i.date.startsWith(pk))),pavg=ptot/pdays;
  const v=$("verdict");v.className="verdict";
  if(!days)v.textContent="ช่วงนี้ยังมาไม่ถึง";
  else if(!its.length)v.textContent="ยังไม่มีรายจ่ายในช่วงนี้ 🎉";
  else if(ptot>0){const r=(avg-pavg)/pavg,pc=Math.round(Math.abs(r)*100);if(r<-.1){v.className="verdict good";v.textContent="👏 ประหยัดกว่า"+pn+" "+pc+"%"}else if(r>.1){v.className="verdict bad";v.textContent="⚠️ ใช้มากกว่า"+pn+" "+pc+"%"}else v.textContent="👌 ใช้ใกล้เคียงกับ"+pn}
  else if(got>0){const r=tot/got;v.className="verdict"+(r>1?" bad":" good");v.textContent=r>1?"⚠️ ใช้เกินที่ได้มา":"👍 ใช้ไป "+Math.round(r*100)+"% ของที่ได้มา"}
  else v.textContent="💸 ใช้ไป "+baht(tot);
  $("facts").innerHTML=[["ใช้ไปทั้งหมด",baht(tot)],["เฉลี่ยต่อวัน",baht(Math.round(avg))],["ได้รับเงิน",baht(got)],["จำนวนรายการ",its.length+" รายการ"]].map(x=>`<div class="fact"><div class="l">${x[0]}</div><div class="v">${x[1]}</div></div>`).join("");
  const by={};its.forEach(i=>by[i.cat]=(by[i.cat]||0)+i.amount);const ent=Object.entries(by).sort((a,b)=>b[1]-a[1]);
  const L=[];
  if(its.length){
    L.push(["💸","ใช้ไป "+baht(tot)+(days>1?" เฉลี่ยวันละ "+baht(Math.round(avg)):"")]);
    if(ent.length)L.push([icOf(ent[0][0]),"ใช้กับ“"+ent[0][0]+"”มากสุด "+Math.round(ent[0][1]/tot*100)+"% ("+baht(ent[0][1])+")"]);
    if(mode!=="day"){const bd={};its.forEach(i=>bd[i.date]=(bd[i.date]||0)+i.amount);const e=Object.entries(bd).sort((a,b)=>b[1]-a[1])[0];L.push(["📅","วันที่ใช้เยอะสุดคือ "+dayName(e[0])+" "+dlabel(e[0])+" ("+baht(e[1])+")"]);if(days>1)L.push(["✅","มี "+(days-sd.size)+" วันที่ไม่ได้ใช้เงินเลย จาก "+days+" วัน"])}
    if(got>0)L.push(["💰","ได้รับเงิน "+baht(got)+" ใช้ไป "+Math.round(tot/got*100)+"% "+(tot>got?"(ใช้เกินที่ได้มา)":"(เหลือ "+baht(got-tot)+")")]);
    if(ptot>0)L.push(["🔁",pn+"ใช้ไป "+baht(ptot)+" (เฉลี่ยวันละ "+baht(Math.round(pavg))+")"])}
  $("story").innerHTML=L.map((x,i)=>`<div class="al" style="animation-delay:${i*70}ms"><span>${x[0]}</span><span>${x[1]}</span></div>`).join("");
  if(ent.length){let acc=0;const st=ent.map(([c,x],i)=>{const a=acc/tot*100;acc+=x;return COL[i%7]+" "+a+"% "+acc/tot*100+"%"}).join(",");
    $("donut").innerHTML=`<div class="dn"><div class="donut" style="background:conic-gradient(${st})"><div><span>${baht(tot)}</span><small>รวม</small></div></div><div class="lg">`+ent.map(([c,x],i)=>`<div><i style="background:${COL[i%7]}"></i><span>${icOf(c)} ${esc(c)} · ${Math.round(x/tot*100)}%</span><b>${baht(x)}</b></div>`).join("")+`</div></div>`}
  else $("donut").innerHTML='<div class="empty">ยังไม่มีข้อมูลในช่วงนี้</div>';
  const cb=$("chartBox");
  if(mode==="day")cb.innerHTML="";
  else{const vals=[],labs=[];if(mode==="month")for(let d=1;d<=dim(y,m);d++){vals.push(sum(its.filter(i=>i.date===k+"-"+pad(d))));labs.push(d===1||d%5===0?d:"")}else for(let mm=0;mm<12;mm++){vals.push(sum(its.filter(i=>+i.date.slice(5,7)===mm+1)));labs.push(MS[mm])}
    const mx=Math.max(...vals,1);cb.innerHTML=`<div class="chart" role="img" aria-label="กราฟรายจ่าย">`+vals.map((x,i)=>`<div class="c${x?"":" z"}" title="${baht(x)}"><i style="height:${x?Math.max(4,x/mx*100):2}%;animation-delay:${i*14}ms"></i><span>${labs[i]}</span></div>`).join("")+`</div>`}
  const R=rounds().reverse();
  if(!R.length)$("rounds").innerHTML='<div class="empty">ยังไม่มีข้อมูล พิมพ์ “ได้เงิน 500” ที่หน้าบันทึกเพื่อเริ่ม</div>';
  else{const mx=Math.max(...R.map(r=>r.days),1);
    $("rounds").innerHTML=R.map(r=>{const a=r.f.amount,x=`<button class="del" data-t="i" data-id="${r.f.id}" aria-label="ลบเงินก้อนนี้">✕</button>`,nm=r.f.note?" · "+esc(r.f.note):"";
      if(r.state==="wait")return `<div class="rd wait"><div><div class="n">${baht(a)}</div><div class="d">ได้มาวันที่ ${dlabel(r.f.date)}${nm}</div></div><div class="days">รอใช้</div>${x}</div>`;
      const live=r.state==="live",w=live?(1-r.spent/a)*100:r.days/mx*100;
      return `<div class="rd ${live?"live":""}"><div><div class="n">${baht(a)}${live?" · กำลังใช้อยู่":""}</div><div class="d">ได้มาวันที่ ${dlabel(r.f.date)}${nm} · ${live?"เหลือ "+baht(a-r.spent):"เฉลี่ยวันละ "+baht(Math.round(a/r.days))}</div></div><div class="days">${live?"วันที่ "+r.days:"อยู่ได้ "+r.days+" วัน"}</div>${x}<div class="t"><i style="width:${Math.max(3,w)}%"></i></div></div>`}).join("")}
  const {bal}=state(),td=sum(ti),tg=S.tgt||5;
  $("tg").innerHTML=[3,4,5,7,10].map(n=>`<button class="chip${n===tg?" on":""}" data-t="${n}">${n} วัน</button>`).join("");
  let r="ได้เงินมาก่อน แล้วจะคำนวณให้";
  if(S.funds.length){if(bal<=0)r="ตอนนี้เงินหมดแล้ว";else{const base=(bal+td)/tg,left=base-td;r="ใช้ได้วันละ "+baht(Math.floor(base))+" · "+(left>=0?"วันนี้เหลืออีก "+baht(Math.floor(left)):"วันนี้เกินไป "+baht(Math.ceil(-left))+" พรุ่งนี้ลองประหยัดหน่อย")}}
  $("planR").textContent=r;
}
function pageSummary(){
  $("tg").onclick=e=>{const b=e.target.closest("[data-t]");if(b){S.tgt=+b.dataset.t;save();renderSum()}};
  $("tabs").onclick=e=>{const b=e.target.closest("button");if(!b)return;mode=b.dataset.m;[...$("tabs").children].forEach(x=>x.classList.toggle("on",x===b));renderSum()};
  const shift=n=>{if(mode==="day")cur.setDate(cur.getDate()+n);else if(mode==="month"){cur.setDate(1);cur.setMonth(cur.getMonth()+n)}else cur.setFullYear(cur.getFullYear()+n);renderSum()};
  $("pPrev").onclick=()=>shift(-1);$("pNext").onclick=()=>shift(1);
  renderSum();
}

/* ---------- 5e. หน้าอัตโนมัติ & ตั้งค่า (auto.html) ---------- */
function fillOn(){const f=$("rFreq").value,s=$("rOn");$("rOnW").style.display=f==="w"||f==="m"?"block":"none";s.innerHTML=f==="w"?DAYS.map((d,i)=>`<option value="${i}">วัน${d}</option>`).join(""):f==="m"?Array.from({length:31},(_,i)=>`<option value="${i+1}">วันที่ ${i+1}</option>`).join(""):""}
function renderRec(){
  $("rList").innerHTML=S.rec.length?S.rec.map(r=>{const n=nextHit(r);return `<div class="ar"><div><div>${r.kind==="in"?"💰 ได้เงิน":icOf(r.cat)} ${esc(r.note)} · ${baht(r.amount)}</div><div class="d">${recLabel(r)}${n?" · ครั้งถัดไป "+dayName(n)+" "+dlabel(n):""}</div></div><button class="del" data-r="${r.id}" aria-label="เลิกอัตโนมัติ">✕</button></div>`}).join(""):'<div class="empty">ยังไม่มีรายการซ้ำ เช่น ค่ารถทุกวัน หรือค่าขนมทุกวันจันทร์</div>';
}
function dl(name,text,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function pageAuto(){
  [["cAuto","autocat"],["cLearn","learn"],["cRecap","recap"]].forEach(([id,k])=>{$(id).checked=!!S.cfg[k];$(id).onchange=e=>{S.cfg[k]=e.target.checked;save();toast("บันทึกการตั้งค่าแล้ว")}});
  $("cLow").value=String(S.cfg.low);$("cLow").onchange=e=>{S.cfg.low=+e.target.value;save();toast("บันทึกการตั้งค่าแล้ว")};
  $("rFreq").onchange=fillOn;fillOn();
  $("rAdd").onclick=()=>{const n=$("rNote").value.trim(),a=parseFloat($("rAmt").value),f=$("rFreq").value;if(!n||!(a>0)){toast("ใส่ชื่อรายการและจำนวนเงินก่อนนะ");return}
    S.rec.push({id:Date.now(),kind:$("rKind").value,note:n,amount:a,cat:guess(n)||"อื่นๆ",freq:f,on:(f==="w"||f==="m")?+$("rOn").value:0,last:addD(TODAY(),-1)});runRec();save();$("rNote").value="";$("rAmt").value="";renderRec();toast("ตั้งอัตโนมัติแล้ว")};
  $("rList").onclick=e=>{const b=e.target.closest("[data-r]");if(b){const r=S.rec.find(x=>x.id===+b.dataset.r);S.rec=S.rec.filter(x=>x.id!==+b.dataset.r);save();renderRec();toast("เลิกอัตโนมัติแล้ว (รายการที่เพิ่มไปแล้วยังอยู่)",()=>{S.rec.push(r);save();renderRec()})}};
  $("csv").onclick=()=>{const q=s=>'"'+String(s).replace(/"/g,'""')+'"';const rows=[["วันที่","ประเภท","หมวด","รายละเอียด","จำนวนเงิน"],...[...S.items.map(i=>[i.date,"จ่าย",i.cat,i.note,i.amount]),...S.funds.map(i=>[i.date,"รับ","",i.note,i.amount])].sort((a,b)=>a[0].localeCompare(b[0]))];dl("รายรับรายจ่าย.csv","\ufeff"+rows.map(r=>r.map(q).join(",")).join("\n"),"text/csv")};
  $("bak").onclick=()=>dl("expense-backup-"+TODAY()+".json",JSON.stringify(S),"application/json");
  $("rst").onclick=()=>$("file").click();
  $("file").onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const d=JSON.parse(r.result);if(!Array.isArray(d.items))throw 0;if(confirm("แทนที่ข้อมูลปัจจุบันด้วยข้อมูลสำรอง "+d.items.length+" รายการ?")){S=Object.assign({items:[],funds:[],rec:[],theme:S.theme,tgt:5,recap:"",skip:S.skip,cfg:S.cfg},d);save();renderRec();toast("นำข้อมูลกลับมาแล้ว")}}catch(x){toast("ไฟล์สำรองไม่ถูกต้อง")}};r.readAsText(f);e.target.value=""};
  $("wipe").onclick=()=>{if(confirm("ลบข้อมูลทั้งหมด? กู้คืนไม่ได้ (แนะนำให้กดสำรองข้อมูลก่อน)")&&confirm("ยืนยันอีกครั้ง: ลบทุกอย่างจริงๆ?")){S.items=[];S.funds=[];S.rec=[];S.recap="";save();renderRec();toast("ล้างข้อมูลแล้ว")}};
  renderRec();
}

/* ---------- เริ่มทำงาน ---------- */
chrome();
runRec();
({welcome:pageWelcome,home:pageHome,history:pageHistory,summary:pageSummary,auto:pageAuto}[PAGE]||(()=>{}))();
