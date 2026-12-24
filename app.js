// ===== IronLog UI =====
const APP_VERSION="v5.1";
const REG_KEY="ironlog_profiles";
let reg, st, view="today", sub="program", restT=null, wakeLock=null, histOpen={}, progEx=null, chosenDay=null;
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmtD=d=>new Date(d).toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"});
const today=()=>new Date().toISOString().slice(0,10);
const exById=id=>st.lib.find(e=>e.id===id);
const kg=w=>w===null||w===undefined||w===""?"?":(+w)+" kg";
const keyFor=p=>p==="ted"?"ironlog_v1":"ironlog_"+p;   // Ted keeps the original storage key, so existing data carries over
function fmtRest(sec){ sec=Math.round(sec); return Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0"); }

// ---------- profiles ----------
function loadReg(){
  try{ reg=JSON.parse(localStorage.getItem(REG_KEY)); }catch(e){ reg=null; }
  if(!reg) reg={active:"ted",names:{ted:"Ted",p2:"Partner"}};
  localStorage.setItem(REG_KEY,JSON.stringify(reg));
}
function saveReg(){ localStorage.setItem(REG_KEY,JSON.stringify(reg)); }
function applyTheme(){
  const green=reg.active!=="ted";
  document.body.classList.toggle("theme-green",green);
  const m=document.querySelector('meta[name="theme-color"]'); if(m&&m.setAttribute) m.setAttribute("content",green?"#ffffff":"#0f1115");
}
function switchProfile(p){
  if(st) save();
  reg.active=p; saveReg(); stopRest();
  view="today"; sub="program"; histOpen={}; progEx=null; chosenDay=null; releaseAwake();
  load(); applyTheme(); render(); if(st.active) keepAwake();
}
function load(){
  const p=reg.active; useProfile(p);
  try{ st=JSON.parse(localStorage.getItem(keyFor(p))); }catch(e){ st=null; }
  if(!st){
    st={ver:5,profile:p,lib:buildLibrary(p),sessions:[],blocks:[],pins:{},learn:{},settings:JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),body:[],active:null};
    if(p!=="ted"){ st.settings.targetMin=50; st.settings.targetMax=70; }
    else { st.settings.rest={heavy:150,compound:150,isolation:90}; st.settings.shoulderCare=true; }
    newBlock(st); save();
  }
  // ---- migrations ----
  const fresh=buildLibrary(p);
  if((st.ver||1)<2){ st.lib.forEach(e=>{ const f=fresh.find(x=>x.id===e.id); if(f && !e.custom){ e.fresh=f.fresh; if(!f.exclude && e.exclude) e.exclude=false; } }); }
  if((st.ver||1)<3){
    // move custom exercises whose id collides with new built-ins
    st.lib.filter(e=>e.custom && e.id<=EX_RAW.length).forEach(e=>{ const old=e.id, nid=Math.max(1000,...st.lib.map(x=>x.id))+1; e.id=nid;
      st.sessions.forEach(s=>s.ex.forEach(x=>{ if(x.id===old) x.id=nid; })); st.blocks.forEach(b=>Object.keys(b.slots).forEach(k=>{ if(b.slots[k]===old) b.slots[k]=nid; })); });
    st.lib.forEach(e=>{ const f=fresh.find(x=>x.id===e.id); if(f && !e.custom) e.muscle=f.muscle; });
    st.ver=3;
  }
  fresh.forEach(f=>{ if(!st.lib.some(e=>e.id===f.id)) st.lib.push(f); });   // add any new built-in exercises
  if(st.ver<4){
    if(p==="ted"){
      // Feedback 22 Dec 2026: rests too long - timer now uses exact times (multiplier only used for session-length estimate)
      st.settings.rest={heavy:150,compound:150,isolation:90}; st.settings.restMult=1.0; st.settings.shoulderCare=true;
    }
    st.ver=4;
  }
  if(st.ver<5){
    if(p==="ted"){
      // Feedback: keep lateral raises - the niggle came from stacking heavy shoulder work back to back. Now handled by session ordering.
      const dl=st.lib.find(e=>e.id===36); if(dl){ dl.avoid=false; dl.note="Shoulder care: thumbs neutral/up, ~30deg forward (scapular plane)"; }
      const ur=st.lib.find(e=>e.id===42); if(ur) ur.exclude=false;
      const b=curBlock(st); if(!Object.values(b.slots).includes(36)) b.slots.A5=36;
    }
    st.ver=5;
  }
  fillMissingSlots(st); save();
  st.settings=Object.assign(JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),st.settings);
}
function save(){ localStorage.setItem(keyFor(reg.active),JSON.stringify(st)); }
function toast(msg,ms=2500){ const t=document.createElement("div"); t.className="toast"; t.textContent=msg; document.body.appendChild(t); setTimeout(()=>t.remove(),ms); }
function modal(html){ const m=document.createElement("div"); m.className="modal"; m.innerHTML=`<div class="sheet">${html}</div>`;
  m.addEventListener("click",e=>{ if(e.target===m) m.remove(); }); document.body.appendChild(m); return m; }
function closeModal(){ document.querySelectorAll(".modal").forEach(m=>m.remove()); }
function profileModal(){
  const m=modal(`<h2>Who's training?</h2>${Object.keys(reg.names).map(p=>`<div class="row" style="margin:8px 0">
     <button class="btn big ${p===reg.active?"p":""}" style="flex:1" data-sw="${p}">${esc(reg.names[p])} <span class="sm">${p==="ted"?"· 4-day upper focus":"· 3-day glute focus"}</span></button></div>`).join("")}
     <h3 style="margin-top:14px">Rename</h3>${Object.keys(reg.names).map(p=>`<div class="row" style="margin:6px 0"><input class="field" data-rn="${p}" value="${esc(reg.names[p])}"></div>`).join("")}
     <div class="sm mut">Each person has completely separate workouts, notes, bodyweight, settings and backups.</div>`);
  m.querySelectorAll("[data-sw]").forEach(b=>b.onclick=()=>{ closeModal(); switchProfile(b.dataset.sw); });
  m.querySelectorAll("[data-rn]").forEach(i=>i.onchange=()=>{ reg.names[i.dataset.rn]=i.value.trim()||reg.names[i.dataset.rn]; saveReg(); header(); });
}

// ---------- header ----------
function header(){
  const b=curBlock(st), wk=blockWeek(st);
  $("#who").textContent=reg.names[reg.active]+" ▾";
  $("#hdrInfo").innerHTML=`<span class="sm">${APP_VERSION}</span> · Block ${b.n} · Week ${wk}/${st.settings.blockWeeks}${isDeload(st)?" · <b style='color:var(--warn)'>DELOAD</b>":""}<br>${st.sessions.length} sessions logged`;
}

// ---------- TODAY ----------
function vToday(){
  if(st.active) return vWorkout();
  if(blockComplete(st)){ const old=curBlock(st).n; newBlock(st); save(); toast(`Block ${old} complete - Block ${old+1} generated with fresh variations`,4000); header(); }
  const nd=nextDay(st); const day=chosenDay||nd; const p=planDay(st,day);
  const weekStart=new Date(); weekStart.setDate(weekStart.getDate()-((weekStart.getDay()+6)%7)); weekStart.setHours(0,0,0,0);
  const thisWk=st.sessions.filter(s=>new Date(s.date)>=weekStart).length;
  let warn="";
  const stalled=p.items.filter(i=>i.t.stalled).length, feels=st.sessions.slice(-2).map(s=>s.feel);
  if(!p.deload && (stalled>=3 || (feels.length===2&&feels.every(f=>f==="rough"))))
    warn=`<div class="card" style="border-color:var(--warn)"><b>Recovery check</b><div class="mut">${stalled>=3?stalled+" lifts have stalled. ":""}${feels.length===2&&feels.every(f=>f==="rough")?"Last two sessions felt rough. ":""}An early deload week may help.</div><button class="btn s" data-act="deloadNow" style="margin-top:8px">Start deload week now</button></div>`;
  return `${warn}
  <div class="card"><div class="row sp"><h2>Today</h2><span class="mut">This week: ${thisWk}/${perWeek()}</span></div>
   <div class="mut">Suggested next: <b>${nd} - ${TEMPLATE[nd].name}</b></div>
   <div class="days" style="grid-template-columns:repeat(${perWeek()},1fr)">${DAY_ORDER.map(d=>`<button class="btn ${d===day?"on":""}" data-act="pickDay" data-d="${d}">${d}<div class="sm mut">${TEMPLATE[d].name.split(" ")[0]}</div></button>`).join("")}</div>
   <div class="row sp"><h3>${day} · ${p.name} ${p.deload?'<span class="pill deload">Deload</span>':""}</h3><span class="pill">~${p.est} min</span></div>
   ${p.reordered?`<div class="sm mut">🛡 Order arranged to spread shoulder load - lighter exercises sit between the heavy shoulder ones.</div>`:""}
   ${p.items.map(i=>`<div style="padding:8px 0;border-bottom:1px solid var(--bd)"><div class="row sp"><b>${esc(i.ex.name)}</b><span class="pill ${i.t.kind}">${i.t.kind==="up"?"⬆ weight":i.t.kind==="down"?"⬇ reset":i.t.kind==="baseline"?"baseline":i.t.kind==="new"?"NEW":i.t.kind==="deload"?"deload":"+reps"}</span></div>
     <div class="mut">${i.t.sets} × ${i.t.lo}-${i.t.hi} @ ${kg(i.t.w)}${i.ex.eq==="db"?" /DB":""} · rest ${fmtRest(i.rest)}${i.slot.prehab?" · prehab":""}${i.trimmed?" · trimmed for time":""}${i.added?" · set added":""}</div></div>`).join("")}
   <button class="btn p big" style="margin-top:12px" data-act="start" data-d="${day}">Start ${p.name}</button></div>`;
}
function startWorkout(day){
  const p=planDay(st,day);
  st.active={day,name:p.name,deload:p.deload,block:curBlock(st).n,startedAt:new Date().toISOString(),restRatios:[],
    items:p.items.map(i=>({id:i.ex.id,slot:i.slot.k,t:i.t,rest:i.rest,comment:"",
      sets:i.t.reps.map(r=>({w:i.t.w??"",r:r,done:false}))}))};
  chosenDay=null; save(); keepAwake(); render();
}
function lastLine(id){
  const h=exHistory(st,id,true); if(!h.length) return "No history yet";
  const l=h[h.length-1]; return `Last (${fmtD(l.date)}): `+l.sets.map(s=>`${s.w}×${s.r}`).join(", ");
}
function vWorkout(){
  const a=st.active, el=Math.floor((Date.now()-new Date(a.startedAt))/60000);
  const firstCompound=a.items.findIndex(i=>{const e=exById(i.id);return e.type==="C"&&["bb","db","sm"].includes(e.eq);});
  return `<div class="card"><div class="row sp"><h2>${a.day} · ${esc(a.name)} ${a.deload?'<span class="pill deload">Deload</span>':""}</h2><span class="pill" id="elapsed">${el} min</span></div>
   <div class="mut">Enter weight and reps, then tap <b>Done</b> (it turns into ✓). The rest timer starts automatically and chimes when rest is up.</div></div>`+
  a.items.map((it,ix)=>{ const ex=exById(it.id), t=it.t, wu=(ix===firstCompound&&!a.deload)?warmups(+it.sets[0].w,st.settings.inc[ex.eq]):[];
    return `<div class="card" id="ex${ix}"><div class="row sp"><h3>${esc(ex.name)}</h3><span class="pill ${t.kind}">${t.kind==="new"?"NEW · ":""}${t.lo}-${t.hi}</span></div>
    <div class="mut sm">${esc(t.msg)}${ex.note?" · <i>"+esc(ex.note)+"</i>":""}</div>
    ${st.settings.shoulderCare&&SHOULDER_CUES[ex.pat]?`<div class="sm cue">🛡 ${esc(SHOULDER_CUES[ex.pat])}</div>`:""}
    <div class="lastline">${esc(lastLine(it.id))}</div>
    ${wu.length?`<div class="sm" style="color:var(--warn)">Warm-up: ${wu.map(w=>w.w+"×"+w.r).join(" · ")}</div>`:""}
    <div class="set mut sm" style="margin-bottom:0"><span></span><span style="text-align:center">kg${ex.eq==="db"?" /DB":ex.eq==="bw"?" added":""}</span><span style="text-align:center">reps</span><span></span></div>
    ${it.sets.map((s,si)=>`<div class="set ${s.done?"done":""}"><span class="n">${si+1}</span>
      <input inputmode="decimal" data-in="w" data-i="${ix}" data-s="${si}" value="${esc(s.w)}" placeholder="kg">
      <input inputmode="numeric" data-in="r" data-i="${ix}" data-s="${si}" value="${esc(s.r)}" placeholder="reps">
      <button class="btn ${s.done?"ok":""}" data-act="done" data-i="${ix}" data-s="${si}">${s.done?"✓":"Done"}</button></div>`).join("")}
    <div class="row wrap" style="margin-top:6px">
      <button class="btn s" data-act="addSet" data-i="${ix}">+ Set</button>
      <button class="btn s" data-act="rmSet" data-i="${ix}">− Set</button>
      <button class="btn s" data-act="swap" data-i="${ix}">⇄ Swap</button>
      ${["bb","sm","ez"].includes(ex.eq)?`<button class="btn s" data-act="plates" data-i="${ix}">Plates</button>`:""}
      <button class="btn s" data-act="cmt" data-i="${ix}">✎ Note${it.comment?" •":""}</button>
      <button class="btn s" data-act="timer" data-i="${ix}">⏱ ${fmtRest(it.rest)}</button></div>
    ${it.comment?`<div class="sm" style="margin-top:6px;color:var(--warn)">Note: ${esc(it.comment)}</div>`:""}</div>`; }).join("")+
  `<button class="btn big" data-act="addEx">+ Add exercise</button><div style="height:10px"></div>
   <button class="btn p big" data-act="finish">Finish workout</button><div style="height:10px"></div>
   <button class="btn big d" data-act="discard">Discard workout</button>`;
}
function markDone(ix,si){
  const it=st.active.items[ix], s=it.sets[si];
  if(s.done){ s.done=false; delete s.ts; save(); render(); return; }
  if(s.w===""&&exById(it.id).eq!=="bw"){ toast("Enter a weight first"); return; }
  if(s.r===""||+s.r<=0){ toast("Enter reps first"); return; }
  s.done=true; s.ts=Date.now();
  const prev=it.sets.slice(0,si).reverse().find(x=>x.done&&x.ts);
  if(prev){ const actual=(s.ts-prev.ts)/1000-st.settings.workSec; const ratio=actual/it.rest;
    if(ratio>0.3&&ratio<3) st.active.restRatios.push(+ratio.toFixed(2)); }
  it.sets.slice(si+1).forEach(x=>{ if(!x.done) x.w=s.w; });
  save(); render();
  const remaining=it.sets.some(x=>!x.done) || st.active.items.slice(ix+1).length;
  if(remaining) startRest(it.rest, it.id);
}
// ---------- rest timer with background chime ----------
// The chime is scheduled on the audio clock when the timer starts, so it still plays if the screen locks or you switch apps
// (as long as the app isn't swiped closed). A near-silent tone keeps the audio session alive while resting.
let actx=null, aNodes=[];
function audio(){ try{ if(!actx) actx=new (window.AudioContext||window.webkitAudioContext)(); if(actx.state==="suspended") actx.resume(); }catch(e){ actx=null; } return actx; }
function clearChime(){ aNodes.forEach(n=>{ try{ n.stop(); }catch(e){} }); aNodes=[]; }
function scheduleChime(sec){
  clearChime(); const c=audio(); if(!c) return; const t0=c.currentTime+Math.max(0,sec);
  const keep=c.createOscillator(), kg2=c.createGain(); kg2.gain.value=0.0008; keep.frequency.value=40; keep.connect(kg2); kg2.connect(c.destination);
  keep.start(); keep.stop(t0+4); aNodes.push(keep);
  [0,0.55,1.1].forEach(dt=>[[1047,0.35],[1568,0.18],[2093,0.1]].forEach(([f,v])=>{   // bell: fundamental + partials, exponential decay
    const o=c.createOscillator(), g=c.createGain(); o.type="sine"; o.frequency.value=f;
    g.gain.setValueAtTime(0.0001,t0+dt); g.gain.exponentialRampToValueAtTime(v,t0+dt+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t0+dt+1.4);
    o.connect(g); g.connect(c.destination); o.start(t0+dt); o.stop(t0+dt+1.5); aNodes.push(o); }));
}
function startRest(sec, exId){ restT={end:Date.now()+sec*1000,total:sec,buzzed:false,exId}; scheduleChime(sec); $("#restBar").classList.add("show"); tickRest(); }
function stopRest(){ restT=null; clearChime(); $("#restBar").classList.remove("show"); }
function tickRest(){
  if(!restT) return; const left=Math.round((restT.end-Date.now())/1000), bar=$("#restBar");
  if(left<-300){ stopRest(); return; }                 // auto-stop 5 min over
  const m=Math.floor(Math.abs(left)/60), s=Math.abs(left)%60;
  $("#restT").textContent=(left<0?"+":"")+m+":"+String(s).padStart(2,"0");
  bar.classList.toggle("over",left<=0);
  $("#restStop").textContent=left<=0?"■ Stop":"Skip";
  if(left<=0&&!restT.buzzed){ restT.buzzed=true; if(navigator.vibrate) navigator.vibrate([300,150,300,150,300]); }
}
function finishWorkout(feel){
  const a=st.active, end=new Date();
  const ex=a.items.map(it=>({id:it.id,slot:it.slot,name:exById(it.id).name,comment:it.comment,
    sets:it.sets.filter(s=>s.done).map(s=>({w:+s.w||0,r:+s.r}))})).filter(e=>e.sets.length||e.comment);
  const prs=[];
  ex.forEach(e=>{ if(!e.sets.length) return; const h=exHistory(st,e.id,true); if(!h.length) return;
    const prevBestW=Math.max(...h.flatMap(x=>x.sets.map(s=>s.w))), prevBestE=Math.max(...h.map(x=>bestE1(x.sets)));
    const w=Math.max(...e.sets.map(s=>s.w)), e1=bestE1(e.sets);
    if(w>prevBestW) prs.push(`${e.name}: weight PR ${w} kg`); else if(e1>prevBestE*1.001) prs.push(`${e.name}: est. 1RM PR ${e1.toFixed(1)} kg`); });
  const sess={id:Date.now(),date:a.startedAt,end:end.toISOString(),durMin:Math.round((end-new Date(a.startedAt))/60000),
    day:a.day,name:a.name,block:a.block,deload:a.deload,feel,ex,restRatios:a.restRatios,prs};
  st.sessions.push(sess); curBlock(st).sessions++; st.active=null; stopRest();
  learnRest(st); save(); releaseAwake();
  const vol=ex.reduce((t,e)=>t+e.sets.reduce((s2,s)=>s2+s.w*s.r,0),0);
  modal(`<h2>Workout saved 💪</h2><div>${sess.durMin} min · ${ex.reduce((t,e)=>t+e.sets.length,0)} sets · ${Math.round(vol)} kg volume</div>
   ${prs.length?`<h3 style="margin-top:12px">🏆 New PRs</h3>${prs.map(p=>`<div>${esc(p)}</div>`).join("")}`:""}
   <button class="btn p big" style="margin-top:14px" onclick="closeModal()">Nice</button>`);
  view="today"; render();
}

// ---------- HISTORY ----------
function vHistory(){
  if(!st.sessions.length) return `<div class="card mut">No workouts yet.</div>`;
  const recent=st.sessions.slice(-10), avg=Math.round(recent.reduce((t,s)=>t+s.durMin,0)/recent.length);
  return `<div class="card"><div class="row sp"><b>Average duration (last ${recent.length})</b><span class="pill">${avg} min</span></div></div>`+
  st.sessions.slice().reverse().map(s=>`<div class="card"><div class="row sp" data-act="hOpen" data-id="${s.id}">
    <div><b>${fmtD(s.date)} · ${s.day} ${esc(s.name)}</b><div class="mut">${s.durMin} min · ${s.ex.reduce((t,e)=>t+e.sets.length,0)} sets${s.deload?" · deload":""}${s.feel?" · felt "+s.feel:""}${s.prs&&s.prs.length?" · 🏆"+s.prs.length:""}</div></div><span>${histOpen[s.id]?"▲":"▼"}</span></div>
    ${histOpen[s.id]?`<table style="margin-top:8px">${s.ex.map(e=>`<tr><td><b>${esc(e.name)}</b>${e.comment?`<div class="sm" style="color:var(--warn)">${esc(e.comment)}</div>`:""}</td><td>${e.sets.map(x=>x.w+"×"+x.r).join(", ")}</td></tr>`).join("")}</table>
      <button class="btn s d" style="margin-top:8px" data-act="hDel" data-id="${s.id}">Delete session</button>`:""}</div>`).join("");
}

// ---------- PROGRESS ----------
function vProgress(){
  const ids=[...new Set(st.sessions.flatMap(s=>s.ex.filter(e=>e.sets.length).map(e=>e.id)))];
  if(!progEx&&ids.length) progEx=ids[0];
  const wkAgo=Date.now()-7*864e5, mus={};
  st.sessions.filter(s=>new Date(s.date)>wkAgo).forEach(s=>s.ex.forEach(e=>{ const ex=exById(e.id); if(!ex) return; mus[ex.muscle]=(mus[ex.muscle]||0)+e.sets.length; }));
  const allM=Object.keys(mus);
  let out=`<div class="card"><h2>Weekly sets per muscle (last 7 days)</h2><div class="mut sm">Typical hypertrophy range ~10-20 hard sets/week for priority muscles.</div>
   ${allM.length?allM.sort((a,b)=>mus[b]-mus[a]).map(m=>`<div style="margin:6px 0"><div class="row sp sm"><span>${m}</span><span>${mus[m]}</span></div><div class="bar"><i style="width:${Math.min(100,mus[m]/20*100)}%;background:${mus[m]<10?"var(--warn)":"var(--ok)"}"></i></div></div>`).join(""):'<div class="mut">Log a workout to see this.</div>'}</div>`;
  if(!ids.length) return out;
  const h=exHistory(st,progEx,true), stalled=isStalled(st,progEx);
  const bestW=Math.max(...h.flatMap(x=>x.sets.map(s=>s.w))), bestE=Math.max(...h.map(x=>bestE1(x.sets)));
  out+=`<div class="card"><h2>Exercise progress</h2><select class="field" data-act="progSel">${ids.map(i=>`<option value="${i}" ${i===progEx?"selected":""}>${esc(exById(i).name)}</option>`).join("")}</select>
   <div class="row wrap" style="margin:10px 0"><span class="pill">Best weight ${bestW} kg</span><span class="pill">Best est. 1RM ${bestE.toFixed(1)} kg</span><span class="pill">${h.length} sessions</span>${stalled?'<span class="pill down">Stalled</span>':""}</div>
   <canvas id="pc" width="700" height="260"></canvas><div class="sm mut"><span style="color:var(--acc)">■</span> est. 1RM &nbsp; <span style="color:#3b8fd9">■</span> top weight</div>
   <table style="margin-top:8px">${h.slice().reverse().map(x=>`<tr><td>${fmtD(x.date)}</td><td>${x.sets.map(s=>s.w+"×"+s.r).join(", ")}</td></tr>`).join("")}</table></div>`;
  setTimeout(()=>chart($("#pc"),[{c:accent(),p:h.map(x=>({x:new Date(x.date),y:bestE1(x.sets)}))},{c:"#3b8fd9",p:h.map(x=>({x:new Date(x.date),y:Math.max(...x.sets.map(s=>s.w))}))}]),0);
  return out;
}
function accent(){ return reg.active==="ted"?"#ff7a1a":"#1e9e5a"; }
function chart(cv,series){
  if(!cv||!cv.getContext) return; const g=cv.getContext("2d"); if(!g) return; const W=cv.width, H=cv.height, P=36; g.clearRect(0,0,W,H);
  const pts=series.flatMap(s=>s.p); if(!pts.length) return;
  let x0=Math.min(...pts.map(p=>+p.x)), x1=Math.max(...pts.map(p=>+p.x)), y0=Math.min(...pts.map(p=>p.y)), y1=Math.max(...pts.map(p=>p.y));
  if(x1===x0) x1=x0+864e5; const pad=(y1-y0)*0.1||2; y0-=pad; y1+=pad;
  const X=x=>P+(x-x0)/(x1-x0)*(W-P-10), Y=y=>H-24-(y-y0)/(y1-y0)*(H-34);
  const green=reg.active!=="ted";
  g.strokeStyle=green?"#d5e3da":"#2a2f3a"; g.fillStyle=green?"#5f7368":"#9aa3b2"; g.font="12px system-ui";
  for(let i=0;i<=4;i++){ const y=y0+(y1-y0)*i/4; g.beginPath(); g.moveTo(P,Y(y)); g.lineTo(W-10,Y(y)); g.stroke(); g.fillText(y.toFixed(y1-y0<10?1:0),2,Y(y)+4); }
  g.fillText(new Date(x0).toLocaleDateString("en-GB",{day:"numeric",month:"short"}),P,H-6);
  const r=new Date(x1).toLocaleDateString("en-GB",{day:"numeric",month:"short"}); g.fillText(r,W-10-g.measureText(r).width,H-6);
  series.forEach(s=>{ g.strokeStyle=s.c; g.fillStyle=s.c; g.lineWidth=2.5; g.beginPath();
    s.p.forEach((p,i)=>i?g.lineTo(X(+p.x),Y(p.y)):g.moveTo(X(+p.x),Y(p.y))); g.stroke();
    s.p.forEach(p=>{g.beginPath();g.arc(X(+p.x),Y(p.y),3,0,7);g.fill();}); });
}

// ---------- BODY ----------
function vBody(){
  const b=st.body.slice().sort((a,c)=>a.d<c.d?-1:1);
  const avg=b.map((x,i)=>{const w=b.slice(Math.max(0,i-6),i+1);return {x:new Date(x.d),y:w.reduce((t,q)=>t+q.w,0)/w.length};});
  let chg=""; if(b.length>1){ const last=b[b.length-1], old=b.find(x=>new Date(x.d)>=new Date(new Date(last.d)-28*864e5))||b[0];
    const d=last.w-old.w; chg=`<span class="pill">${d>=0?"+":""}${d.toFixed(1)} kg vs ${fmtD(old.d)}</span>`; }
  setTimeout(()=>chart($("#bc"),[{c:"#3b8fd9",p:b.map(x=>({x:new Date(x.d),y:x.w}))},{c:accent(),p:avg}]),0);
  return `<div class="card"><h2>Bodyweight</h2><div class="row"><input type="date" class="field" id="bd" value="${today()}"><input class="field" id="bw" inputmode="decimal" placeholder="kg" value="${b.length?b[b.length-1].w:""}"><button class="btn p" data-act="bwSave">Save</button></div></div>
  ${b.length?`<div class="card"><div class="row sp"><b>Latest ${b[b.length-1].w} kg</b>${chg}</div><canvas id="bc" width="700" height="260"></canvas><div class="sm mut"><span style="color:#3b8fd9">■</span> daily &nbsp;<span style="color:var(--acc)">■</span> 7-entry average</div>
  <table>${b.slice().reverse().map(x=>`<tr><td>${fmtD(x.d)}</td><td>${x.w} kg</td><td><button class="btn s d" data-act="bwDel" data-d="${x.d}">✕</button></td></tr>`).join("")}</table></div>`:""}`;
}

// ---------- MORE ----------
function vMore(){
  const tabs=[["profiles","👤 Profiles"],["program","Program"],["library","Exercises"],["notes","Notes"],["tools","Tools"],["settings","Settings"],["data","Backup"]];
  let h=`<div class="row wrap" style="margin-bottom:10px">${tabs.map(([k,l])=>`<button class="btn s ${sub===k?"p":""}" data-act="sub" data-k="${k}">${l}</button>`).join("")}</div>`;
  if(sub==="profiles"){
    h+=`<div class="card"><h2>Who's training?</h2>${Object.keys(reg.names).map(p=>`<div class="row" style="margin:8px 0"><button class="btn big ${p===reg.active?"p":""}" data-act="swTo" data-p="${p}">${p===reg.active?"✓ ":""}${esc(reg.names[p])} <span class="sm">${p==="ted"?"· 4-day upper focus":"· 3-day glute focus"}</span></button></div>`).join("")}</div>
    <div class="card"><h3>Names</h3>${Object.keys(reg.names).map(p=>`<div class="row" style="margin:6px 0"><input class="field" id="rn_${p}" value="${esc(reg.names[p])}"><button class="btn s p" data-act="rnSave" data-p="${p}">Save</button></div>`).join("")}
    <div class="sm mut">Each person has completely separate workouts, notes, bodyweight, settings and backups.</div></div>`;
  }
  if(sub==="program"){ const b=curBlock(st);
    h+=`<div class="card"><h2>Block ${b.n} · Week ${blockWeek(st)} of ${st.settings.blockWeeks}</h2><div class="mut">${perWeek()} sessions a week. The last week of each block is a deload. Exercises rotate to new variations each block; main lifts stay for 2 blocks so you can build on them. Each block also brings in 2-3 movements you haven't done before (never in the heavy main-lift slots). Swaps teach the app what you like. On shoulder-heavy days the exercise order is arranged so heavy shoulder work is spread out.</div>
     <div class="row wrap" style="margin-top:10px"><button class="btn s" data-act="newBlock">Start new block now</button><button class="btn s" data-act="deloadNow">Deload this week</button></div></div>`+
    DAY_ORDER.map(d=>{ const order=planDay(st,d).items.map(i=>i.slot);
      return `<div class="card"><h3>${d} · ${TEMPLATE[d].name}</h3><div class="sm mut">In workout order</div>${order.map(sl=>{const e=exById(b.slots[sl.k]);return `<div class="row sp" style="padding:6px 0;border-bottom:1px solid var(--bd)"><div><b>${e?esc(e.name):"-"}</b><div class="sm mut">${sl.sets} sets · ${(e&&e.range||sl.range).join("-")} reps${sl.prehab?" · prehab":""}${e&&isNewMove(st,e)?' · <span style="color:var(--new)">NEW movement</span>':""}${st.pins[sl.k]?" · 📌 pinned":""}</div></div>
      <div class="row"><button class="btn s" data-act="bSwap" data-k="${sl.k}">⇄</button><button class="btn s" data-act="pin" data-k="${sl.k}">${st.pins[sl.k]?"Unpin":"📌"}</button></div></div>`;}).join("")}</div>`; }).join(""); }
  if(sub==="library"){
    h+=`<div class="card"><input class="field" id="libq" placeholder="Search exercises" data-act="libq"><div class="sm mut" style="margin-top:6px">Rating: L love · K like · N neutral · D dislike (never programmed). "Off" = never programmed (e.g. no kit at your gym).</div></div><div id="libList">${libList("")}</div>
    <div class="card"><h3>Add custom exercise</h3><input class="field" id="cxN" placeholder="Name"><div class="row" style="margin-top:6px">
     <select class="field" id="cxE">${Object.entries(EQUIP_NAME).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select>
     <select class="field" id="cxP">${Object.keys(PATTERN_MUSCLE).map(p=>`<option>${p}</option>`).join("")}</select>
     <select class="field" id="cxT"><option value="C">Compound</option><option value="I">Isolation</option></select></div>
     <button class="btn p" style="margin-top:8px" data-act="cxAdd">Add</button></div>`; }
  if(sub==="notes"){ const notes=st.sessions.flatMap(s=>s.ex.filter(e=>e.comment).map(e=>({d:s.date,n:e.name,c:e.comment})));
    h+=`<div class="card"><h2>Exercise notes / feedback</h2><div class="mut">Everything you've flagged during workouts. Copy and send it back for the next design round.</div>
    <button class="btn s" style="margin-top:8px" data-act="copyNotes">Copy all</button></div>`+
    (notes.length?notes.reverse().map(n=>`<div class="card"><b>${esc(n.n)}</b> <span class="mut sm">${fmtD(n.d)}</span><div>${esc(n.c)}</div></div>`).join(""):`<div class="card mut">No notes yet.</div>`); }
  if(sub==="tools"){ h+=`<div class="card"><h2>Plate calculator</h2><div class="row"><input class="field" id="pcW" inputmode="decimal" placeholder="Total kg"><button class="btn p" data-act="pcGo">Calc</button></div><div id="pcOut" style="margin-top:8px"></div><div class="sm mut">Bar ${st.settings.bar} kg. Plates per side shown.</div></div>
    <div class="card"><h2>1RM estimator</h2><div class="row"><input class="field" id="rmW" inputmode="decimal" placeholder="kg"><input class="field" id="rmR" inputmode="numeric" placeholder="reps"><button class="btn p" data-act="rmGo">Go</button></div><div id="rmOut" style="margin-top:8px"></div></div>
    <div class="card"><h2>Rest timer</h2><div class="row wrap">${[60,90,120,150,180,240].map(s=>`<button class="btn s" data-act="rest" data-s="${s}">${fmtRest(s)}</button>`).join("")}</div></div>`; }
  if(sub==="settings"){ const S=st.settings;
    h+=`<div class="card"><h2>Weight increments (kg)</h2><div class="sm mut">Machines/cables learn their real jump from the weights you log; these are only the starting defaults.</div>${Object.keys(S.inc).map(k=>`<div class="row sp" style="margin:6px 0"><span>${EQUIP_NAME[k]}${k==="db"?" (per DB)":k==="mc"||k==="cb"?" (next pin)":k==="bw"?" (added)":""}</span><input class="field" style="width:90px" data-set="inc.${k}" value="${S.inc[k]}"></div>`).join("")}</div>
    <div class="card"><h2>Rest (seconds)</h2>${[["heavy","Heavy compound (≤6 reps)"],["compound","Other compound"],["isolation","Isolation"]].map(([k,l])=>`<div class="row sp" style="margin:6px 0"><span>${l}</span><input class="field" style="width:90px" data-set="rest.${k}" value="${S.rest[k]}"></div>`).join("")}
    <div class="sm mut">The timer uses these exact times. Per-exercise rest can be set in Exercises, or with −15s/+15s on the timer (remembered).</div>
    <div class="row sp" style="margin:6px 0"><span>Actual-rest factor (session length estimate only)</span><input class="field" style="width:90px" data-set="restMult" value="${S.restMult}"></div>
    <label class="row"><input type="checkbox" data-set="autoRestMult" ${S.autoRestMult?"checked":""}> Learn factor from my actual rest times</label>
    <label class="row" style="margin-top:8px"><input type="checkbox" data-set="shoulderCare" ${S.shoulderCare?"checked":""}> Shoulder care mode (cuff-friendlier variations + technique cues)</label>
    <div class="sm mut" style="margin-top:6px">Research: ≥60-90 s rest supports hypertrophy; ~2-3 min on big compounds helps maintain load and reps.</div></div>
    <div class="card"><h2>Session length</h2>${[["targetMin","Target min (minutes)"],["targetMax","Target max (minutes)"],["warmupMin","General warm-up (min)"],["setupSec","Setup per exercise (s)"],["workSec","Time per set (s)"],["blockWeeks","Block length (weeks)"],["bar","Barbell weight (kg)"]].map(([k,l])=>`<div class="row sp" style="margin:6px 0"><span>${l}</span><input class="field" style="width:90px" data-set="${k}" value="${S[k]}"></div>`).join("")}
    <div class="row sp"><span>Plates (kg)</span><input class="field" style="width:200px" data-set="plates" value="${S.plates.join(",")}"></div></div>`; }
  if(sub==="data"){ h+=`<div class="card"><h2>Backup - ${esc(reg.names[reg.active])}</h2><div class="mut">Data lives on this phone, separately for each person. Export a backup regularly (e.g. to Google Drive).</div>
    <div class="row wrap" style="margin-top:10px"><button class="btn p" data-act="exp">Export backup (JSON)</button><button class="btn" data-act="csv">Export sets (CSV)</button>
    <label class="btn">Import backup<input type="file" accept=".json" id="impF" class="hide"></label></div></div>
    <div class="card"><button class="btn d" data-act="reset">Reset ${esc(reg.names[reg.active])}'s data</button></div>`; }
  return h;
}
function libList(q){
  q=q.toLowerCase();
  return st.lib.filter(e=>e.name.toLowerCase().includes(q)||e.muscle.toLowerCase().includes(q)).map(e=>`<div class="card" style="padding:10px"><div class="row sp"><div><b>${esc(e.name)}</b><div class="sm mut">${EQUIP_NAME[e.eq]} · ${e.type==="C"?"Compound":"Isolation"} · ${e.muscle}${e.note?" · "+esc(e.note):""}</div></div>
   <div class="row"><select class="field" style="width:58px;padding:6px" data-lib="pref" data-id="${e.id}">${["L","K","N","D"].map(p=>`<option ${e.pref===p?"selected":""}>${p}</option>`).join("")}</select>
   <button class="btn s ${e.exclude?"d":""}" data-act="libX" data-id="${e.id}">${e.exclude?"Off":"On"}</button></div></div>
   <div class="row sm" style="margin-top:6px"><span class="mut">Start kg</span><input class="field" style="width:80px;padding:6px" data-lib="startW" data-id="${e.id}" value="${e.startW??""}"><span class="mut">Range</span><input class="field" style="width:70px;padding:6px" data-lib="range" data-id="${e.id}" value="${e.range?e.range.join("-"):""}" placeholder="8-12"></div>
   <div class="row sm" style="margin-top:6px"><span class="mut">Rest s</span><input class="field" style="width:70px;padding:6px" data-lib="rest" data-id="${e.id}" value="${e.rest||""}" placeholder="auto"><span class="mut">Jump kg</span><input class="field" style="width:70px;padding:6px" data-lib="inc" data-id="${e.id}" value="${e.inc||""}" placeholder="${learnedInc(st,e)||"auto"}"></div></div>`).join("");
}
function swapModal(slotKey, cur, cb){
  const slot=DAY_ORDER.flatMap(d=>TEMPLATE[d].slots).find(s=>s.k===slotKey), curEx=exById(cur);
  const list=st.lib.filter(e=>!e.exclude&&e.pref!=="D"&&e.id!==cur&&(slot?slot.pats.includes(e.pat):e.muscle===curEx.muscle));
  const others=st.lib.filter(e=>!e.exclude&&e.pref!=="D"&&e.id!==cur&&e.muscle===curEx.muscle&&!list.includes(e));
  const m=modal(`<h2>Swap ${esc(curEx.name)}</h2>${[...list,...others].map(e=>`<button class="btn" style="width:100%;text-align:left;margin:3px 0" data-pick="${e.id}">${esc(e.name)} <span class="mut sm">${e.pref} · ${EQUIP_NAME[e.eq]}${st.settings.shoulderCare&&CUFF_FRIENDLY.includes(e.id)?" · 🛡 shoulder-friendly":""}</span></button>`).join("")}`);
  m.querySelectorAll("[data-pick]").forEach(b=>b.onclick=()=>{ const id=+b.dataset.pick;
    st.learn[cur]=(st.learn[cur]||0)-0.5; st.learn[id]=(st.learn[id]||0)+0.3; closeModal(); cb(id); });
}
function addExModal(){
  const m=modal(`<h2>Add exercise</h2><input class="field" id="aq" placeholder="Search"><div id="al"></div>`);
  const draw=q=>{ m.querySelector("#al").innerHTML=st.lib.filter(e=>e.pref!=="D"&&e.name.toLowerCase().includes(q.toLowerCase())).slice(0,40).map(e=>`<button class="btn" style="width:100%;text-align:left;margin:3px 0" data-pick="${e.id}">${esc(e.name)}</button>`).join("");
    m.querySelectorAll("[data-pick]").forEach(b=>b.onclick=()=>{ const ex=exById(+b.dataset.pick), t=target(st,ex,null,st.active.deload);
      st.active.items.push({id:ex.id,slot:null,t,rest:restFor(st,ex,null),comment:"",sets:t.reps.map(r=>({w:t.w??"",r,done:false}))}); closeModal(); save(); render(); }); };
  draw(""); m.querySelector("#aq").oninput=e=>draw(e.target.value);
}

// ---------- events ----------
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-act]"); if(!b) return; const a=b.dataset.act, d=b.dataset;
  const A=st.active;
  switch(a){
    case "profile": view="more"; sub="profiles"; render(); window.scrollTo(0,0); break;
    case "swTo": switchProfile(d.p); view="more"; sub="profiles"; render(); toast("Now training: "+reg.names[d.p]); break;
    case "rnSave": { const v=$("#rn_"+d.p).value.trim(); if(v){ reg.names[d.p]=v; saveReg(); header(); render(); toast("Saved"); } break; }
    case "nav": view=d.v; render(); window.scrollTo(0,0); break;
    case "pickDay": chosenDay=d.d; render(); break;
    case "start": startWorkout(d.d); break;
    case "done": markDone(+d.i,+d.s); break;
    case "addSet": { const it=A.items[+d.i], l=it.sets[it.sets.length-1]||{w:"",r:""}; it.sets.push({w:l.w,r:l.r,done:false}); save(); render(); break; }
    case "rmSet": { const it=A.items[+d.i]; if(it.sets.length>1&&!it.sets[it.sets.length-1].done) it.sets.pop(); save(); render(); break; }
    case "swap": { const it=A.items[+d.i]; swapModal(it.slot,it.id,id=>{ const ex=exById(id), slot=DAY_ORDER.flatMap(x=>TEMPLATE[x].slots).find(s=>s.k===it.slot);
        const t=target(st,ex,slot,A.deload); Object.assign(it,{id,t,rest:restFor(st,ex,slot),sets:t.reps.map(r=>({w:t.w??"",r,done:false}))});
        if(it.slot && confirm("Keep this swap for the rest of the block?")) curBlock(st).slots[it.slot]=id; save(); render(); }); break; }
    case "cmt": { const it=A.items[+d.i]; const m=modal(`<h2>Note - ${esc(exById(it.id).name)}</h2><textarea class="field" id="ct" placeholder="e.g. elbow niggle, machine busy, felt easy...">${esc(it.comment)}</textarea><button class="btn p big" style="margin-top:8px" id="cs">Save note</button>`);
        m.querySelector("#cs").onclick=()=>{ it.comment=m.querySelector("#ct").value.trim(); closeModal(); save(); render(); }; break; }
    case "timer": startRest(A.items[+d.i].rest, A.items[+d.i].id); break;
    case "rest": startRest(+d.s); break;
    case "restSkip": stopRest(); break;
    case "restAdj": if(restT){ const dlt=+d.s; restT.end+=dlt*1000; restT.buzzed=false; scheduleChime((restT.end-Date.now())/1000); tickRest();
        const ex=restT.exId&&exById(restT.exId); if(ex&&st.active){ const it=st.active.items.find(x=>x.id===ex.id); const nv=Math.max(30,(ex.rest||(it?it.rest:90))+dlt); ex.rest=nv; st.active.items.forEach(x=>{ if(x.id===ex.id) x.rest=nv; }); save(); toast(`${ex.name}: rest now ${fmtRest(nv)}`,1500); } } break;
    case "plates": { const it=A.items[+d.i], nx=it.sets.find(s=>!s.done), w=+(nx?nx.w:it.sets[0].w); const r=plateCalc(w,st.settings.bar,st.settings.plates);
        modal(`<h2>${w} kg</h2>${r?`<div>Per side: <b>${r.plates.join(" + ")||"empty bar"}</b></div>${r.left?`<div class="mut">Can't make last ${r.left} kg with your plates</div>`:""}`:"Less than the bar"}<button class="btn big" style="margin-top:10px" onclick="closeModal()">OK</button>`); break; }
    case "addEx": addExModal(); break;
    case "finish": { const n=A.items.reduce((t,i)=>t+i.sets.filter(s=>s.done).length,0); if(!n){ toast("No sets completed yet"); break; }
        const m=modal(`<h2>How did that feel?</h2><div class="mut">One tap - helps the app spot when you need a deload.</div><div class="row" style="margin-top:12px">
         <button class="btn big" data-f="good">😀 Good</button><button class="btn big" data-f="ok">😐 OK</button><button class="btn big" data-f="rough">😫 Rough</button></div>`);
        m.querySelectorAll("[data-f]").forEach(x=>x.onclick=()=>{ closeModal(); finishWorkout(x.dataset.f); }); break; }
    case "discard": if(confirm("Discard this workout?")){ st.active=null; stopRest(); save(); releaseAwake(); render(); } break;
    case "deloadNow": { const bl=curBlock(st); bl.deloadAt=bl.sessions; save(); toast(`Deload starts now (next ${perWeek()} sessions)`); render(); break; }
    case "newBlock": if(confirm(`Start a new ${st.settings.blockWeeks}-week block with fresh exercise variations?`)){ newBlock(st); save(); render(); } break;
    case "hOpen": histOpen[d.id]=!histOpen[d.id]; render(); break;
    case "hDel": if(confirm("Delete this session?")){ const s=st.sessions.find(x=>x.id==d.id); st.sessions=st.sessions.filter(x=>x.id!=d.id);
        const bl=st.blocks.find(x=>x.n===s.block); if(bl&&bl.sessions>0) bl.sessions--; save(); render(); } break;
    case "bwSave": { const w=parseFloat($("#bw").value), dt=$("#bd").value; if(!(w>30&&w<300)){ toast("Enter a valid weight"); break; }
        st.body=st.body.filter(x=>x.d!==dt); st.body.push({d:dt,w}); save(); toast("Saved"); render(); break; }
    case "bwDel": st.body=st.body.filter(x=>x.d!==d.d); save(); render(); break;
    case "sub": sub=d.k; render(); break;
    case "bSwap": { const bl=curBlock(st); swapModal(d.k,bl.slots[d.k],id=>{ bl.slots[d.k]=id; save(); render(); }); break; }
    case "pin": { const bl=curBlock(st); if(st.pins[d.k]) delete st.pins[d.k]; else st.pins[d.k]=bl.slots[d.k]; save(); render(); break; }
    case "libX": { const e2=exById(+d.id); e2.exclude=!e2.exclude; save(); $("#libList").innerHTML=libList($("#libq").value); break; }
    case "cxAdd": { const n=$("#cxN").value.trim(); if(!n) break; const id=Math.max(1000,...st.lib.map(x=>x.id))+1, p=$("#cxP").value;
        st.lib.push({id,name:n,eq:$("#cxE").value,type:$("#cxT").value,pat:p,muscle:PATTERN_MUSCLE[p],pref:"K",startW:null,startR:null,range:null,note:"",exclude:false,avoid:false,custom:true,fresh:false}); save(); toast("Added"); render(); break; }
    case "copyNotes": { const t=st.sessions.flatMap(s=>s.ex.filter(e=>e.comment).map(e=>`${s.date.slice(0,10)} - ${e.name}: ${e.comment}`)).join("\n");
        navigator.clipboard.writeText(t||"No notes").then(()=>toast("Copied")); break; }
    case "pcGo": { const r=plateCalc(+$("#pcW").value,st.settings.bar,st.settings.plates); $("#pcOut").innerHTML=r?`Per side: <b>${r.plates.join(" + ")||"empty bar"}</b>${r.left?` <span class="mut">(${r.left} kg short)</span>`:""}`:"Less than the bar"; break; }
    case "rmGo": { const w=+$("#rmW").value, r=+$("#rmR").value, rm=e1rm(w,r); $("#rmOut").innerHTML=rm?`Est. 1RM <b>${rm.toFixed(1)} kg</b><div class="sm mut">${[3,5,8,10,12,15].map(n=>`${n} reps ≈ ${(rm/(1+n/30)).toFixed(1)}`).join(" · ")}</div>`:""; break; }
    case "exp": dl(`ironlog-${reg.active}-backup-${today()}.json`,JSON.stringify(st),"application/json"); break;
    case "csv": { const rows=[["date","day","exercise","set","kg","reps","comment"]]; st.sessions.forEach(s=>s.ex.forEach(e=>e.sets.forEach((x,i)=>rows.push([s.date.slice(0,10),s.day,e.name,i+1,x.w,x.r,i===0?e.comment||"":""]))));
        dl(`ironlog-${reg.active}-sets-${today()}.csv`,rows.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(",")).join("\n"),"text/csv"); break; }
    case "reset": if(confirm(`Delete ALL of ${reg.names[reg.active]}'s data? Export a backup first!`)&&confirm("Really delete everything?")){ localStorage.removeItem(keyFor(reg.active)); load(); render(); } break;
  }
});
document.addEventListener("input",e=>{
  const t=e.target; if(!t.dataset) return;
  if(t.dataset.in){ const it=st.active.items[+t.dataset.i].sets[+t.dataset.s]; it[t.dataset.in]=t.value; save(); }
  if(t.dataset.act==="libq") $("#libList").innerHTML=libList(t.value);
});
document.addEventListener("change",e=>{
  const t=e.target; if(!t.dataset) return;
  if(t.dataset.act==="progSel"){ progEx=+t.value; render(); }
  if(t.dataset.lib){ const ex=exById(+t.dataset.id), k=t.dataset.lib;
    if(k==="pref") ex.pref=t.value;
    if(k==="startW") ex.startW=t.value===""?null:+t.value;
    if(k==="rest"||k==="inc") ex[k]=t.value===""?null:+t.value;
    if(k==="range"){ const m=t.value.match(/(\d+)\s*-\s*(\d+)/); ex.range=m?[+m[1],+m[2]]:null; }
    save(); }
  if(t.dataset.set){ const S=st.settings, path=t.dataset.set.split(".");
    const v=t.type==="checkbox"?t.checked:path[0]==="plates"?t.value.split(",").map(Number).filter(x=>x>0).sort((a,b)=>b-a):+t.value;
    if(path.length===2) S[path[0]][path[1]]=v; else S[path[0]]=v; save(); toast("Saved"); }
  if(t.id==="impF"&&t.files[0]){ const r=new FileReader(); r.onload=()=>{ try{ const d=JSON.parse(r.result); if(!d.lib||!d.sessions) throw 0; st=d; save(); load(); toast("Backup restored"); render(); }catch(x){ toast("Not a valid backup"); } }; r.readAsText(t.files[0]); }
});
function dl(name,text,type){ const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([text],{type})); a.download=name; a.click(); }
async function keepAwake(){ try{ if("wakeLock" in navigator && st.active) wakeLock=await navigator.wakeLock.request("screen"); }catch(e){} }
function releaseAwake(){ try{ wakeLock&&wakeLock.release(); }catch(e){} wakeLock=null; }
document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible"){ keepAwake(); tickRest(); } });

function render(){
  header();
  const v={today:vToday,history:vHistory,progress:vProgress,body:vBody,more:vMore}[view];
  $("#main").innerHTML=v();
  document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("on",b.dataset.v===view));
}
setInterval(()=>{ tickRest(); const el=$("#elapsed"); if(el&&st.active) el.textContent=Math.floor((Date.now()-new Date(st.active.startedAt))/60000)+" min"; },500);
loadReg(); load(); applyTheme(); render(); if(st.active) keepAwake();
if(navigator.storage&&navigator.storage.persist) navigator.storage.persist();
if("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
