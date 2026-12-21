// ===== IronLog engine: programming, progression, timing =====
const PREF_SCORE = {L:3,K:2,N:1,D:-99};
function buildLibrary(){
  return EX_RAW.map((r,i)=>{
    const id=i+1, s=START[id]||[];
    return {id, name:r[0], eq:r[1], type:r[2], pat:r[3], muscle:PATTERN_MUSCLE[r[3]],
      pref:PREF[i], startW:s[0]??null, startR:s[1]??null, range:s[2]||null, note:s[3]||"",
      exclude:(s[4]||"").includes("x"), avoid:(s[4]||"").includes("w"), custom:false, fresh:(s[4]||"").includes("n")};
  });
}
// Weekly template: 4 sessions. pri: lower = more important (trimmed last)
const TEMPLATE = {
 A:{name:"Push", slots:[
  {k:"A1",pats:["hp"],eq:["bb","db","sm"],range:[5,8],sets:3,heavy:true,anchor:true,pri:1,pin:1},
  {k:"A2",pats:["ip"],range:[8,10],sets:3,pri:2},
  {k:"A3",pats:["vp"],eq:["bb","db"],range:[5,8],sets:3,heavy:true,anchor:true,pri:1,pin:28},
  {k:"A4",pats:["fly"],range:[10,12],sets:3,pri:4},
  {k:"A5",pats:["lat"],type:"I",range:[12,15],sets:3,pri:3},
  {k:"A6",pats:["tri"],range:[8,12],sets:3,pri:5}]},
 B:{name:"Pull", slots:[
  {k:"B1",pats:["vpl"],eq:["bw"],range:[8,12],sets:3,heavy:true,pri:1,pin:53},
  {k:"B2",pats:["row"],eq:["bb","db"],range:[5,8],sets:3,heavy:true,anchor:true,pri:1,pin:61},
  {k:"B3",pats:["hinge"],type:"C",range:[5,8],sets:3,heavy:true,anchor:true,pri:2,pin:80},
  {k:"B4",pats:["vpl","lati"],eq:["cb","db","mc","pl"],range:[8,12],sets:3,pri:3},
  {k:"B5",pats:["rd"],range:[8,12],sets:3,pri:4},
  {k:"B6",pats:["bi"],range:[8,12],sets:3,pri:5}]},
 C:{name:"Upper", slots:[
  {k:"C1",pats:["ip","hp"],range:[8,10],sets:3,pri:1},
  {k:"C2",pats:["vpl"],eq:["cb","pl","mc","bw"],range:[8,12],sets:3,pri:1},
  {k:"C3",pats:["vp"],range:[8,12],sets:3,pri:2},
  {k:"C4",pats:["row"],range:[8,12],sets:3,pri:2},
  {k:"C5",pats:["lat"],type:"I",range:[12,15],sets:3,pri:3},
  {k:"C6",pats:["tri"],range:[10,12],sets:3,pri:4},
  {k:"C7",pats:["bi"],range:[10,12],sets:2,pri:5}]},
 D:{name:"Legs + Arms + Abs", slots:[
  {k:"D1",pats:["sq"],range:[5,8],sets:3,heavy:true,pri:1,pin:116},
  {k:"D2",pats:["hamI"],range:[10,12],sets:3,pri:2},
  {k:"D3",pats:["calf"],range:[12,15],sets:3,pri:4},
  {k:"D4",pats:["bi"],range:[10,12],sets:3,pri:3},
  {k:"D5",pats:["tri"],range:[10,12],sets:3,pri:3},
  {k:"D6",pats:["core"],range:[10,15],sets:3,pri:2},
  {k:"D7",pats:["qi","sl"],range:[12,15],sets:2,pri:6}]}
};
const DAY_ORDER=["A","B","C","D"];
const DEFAULT_SETTINGS = {
  inc:{bb:1.5,ez:1.5,sm:1.5,db:2,mc:5,cb:2.5,pl:2.5,bw:2.5},
  rest:{heavy:180,compound:150,isolation:90},
  restMult:1.15, autoRestMult:true, workSec:45, setupSec:90, warmupMin:8,
  targetMin:60, targetMax:75, blockWeeks:8, bar:20,
  plates:[25,20,15,10,5,2.5,1.25,0.75]
};
function round(x,step){ return Math.round(x/step)*step; }
function e1rm(w,r){ if(!r) return 0; return (w||0)*(1+r/30); }

// ---------- exercise selection for a block ----------
function isNewMove(st,ex){ return (ex.pref==="N"||ex.fresh) && ex.startW===null && !hasHistory(st,ex.id); }
function scoreEx(ex, st, slot, prevId, newCount, quota){
  let s = PREF_SCORE[ex.pref]??1;
  if(isNewMove(st,ex)){                 // deliberately introduce unfamiliar movements
    if(!slot.heavy && newCount<quota) s += 2.2; else s -= 1.5;
  }
  if(ex.startW!==null || hasHistory(st,ex.id)) s+=0.6;
  s += (st.learn[ex.id]||0);
  if(ex.avoid) s-=3;
  if(prevId===ex.id) s-=2.5;          // rotate variations each block
  return s;
}
function hasHistory(st,id){ return st.sessions.some(se=>se.ex.some(e=>e.id===id&&e.sets.length)); }
function candidates(st, slot){
  return st.lib.filter(ex=>!ex.exclude && ex.pref!=="D" && slot.pats.includes(ex.pat)
    && (!slot.eq||slot.eq.includes(ex.eq)) && (!slot.type||slot.type===ex.type));
}
function pickBlock(st, blockNo){
  const prev = st.blocks.length? st.blocks[st.blocks.length-1].slots : {};
  const used = new Set(), slots={}; let newCount=0; const quota = blockNo===1?2:3;
  const all=[]; DAY_ORDER.forEach(d=>TEMPLATE[d].slots.forEach(s=>all.push(s)));
  all.sort((a,b)=>(b.anchor?1:0)-(a.anchor?1:0)||a.pri-b.pri);
  for(const slot of all){
    const userPin = st.pins[slot.k];
    if(userPin && st.lib.find(e=>e.id===userPin && !e.exclude)){ slots[slot.k]=userPin; used.add(userPin); continue; }
    // anchors keep their lift for 2 blocks; default pins used for block 1
    if(slot.anchor && prev[slot.k] && blockNo%2===0){ slots[slot.k]=prev[slot.k]; used.add(prev[slot.k]); continue; }
    if(blockNo===1 && slot.pin && !used.has(slot.pin)){ slots[slot.k]=slot.pin; used.add(slot.pin); continue; }
    const c = candidates(st,slot).filter(e=>!used.has(e.id))
      .map(e=>({e,s:scoreEx(e,st,slot,prev[slot.k],newCount,quota)})).sort((a,b)=>b.s-a.s);
    if(c.length){ slots[slot.k]=c[0].e.id; used.add(c[0].e.id); if(isNewMove(st,c[0].e)) newCount++; }
  }
  return slots;
}
function newBlock(st){
  const n = st.blocks.length+1;
  const b = {n, start:new Date().toISOString(), slots:pickBlock(st,n), sessions:0, forceDeload:false};
  st.blocks.push(b); return b;
}
function curBlock(st){ if(!st.blocks.length) newBlock(st); return st.blocks[st.blocks.length-1]; }
function blockWeek(st){
  const b=curBlock(st); return Math.min(st.settings.blockWeeks, Math.floor(b.sessions/4)+1);
}
function isDeload(st){ const b=curBlock(st);
  if(b.deloadAt!=null && b.sessions>=b.deloadAt) return true;
  return blockWeek(st)===st.settings.blockWeeks; }
function blockComplete(st){ const b=curBlock(st);
  return b.sessions>=st.settings.blockWeeks*4 || (b.deloadAt!=null && b.sessions>=b.deloadAt+4); }
function nextDay(st){
  const b=curBlock(st), done=st.sessions.filter(s=>s.block===b.n);
  const wk = Math.floor(b.sessions/4);
  const thisWeek = done.slice(wk*4).map(s=>s.day);
  return DAY_ORDER.find(d=>!thisWeek.includes(d)) || "A";
}

// ---------- progression ----------
function exHistory(st,id,includeDeload=false){
  const out=[];
  for(const se of st.sessions){ if(se.deload && !includeDeload) continue;
    for(const e of se.ex) if(e.id===id && e.sets.length) out.push({date:se.date, sets:e.sets, deload:se.deload}); }
  return out.sort((a,b)=>a.date<b.date?-1:1);
}
function incFor(st,ex){ return st.settings.inc[ex.eq]??2.5; }
function rangeFor(ex,slot){ return ex.range || (slot&&slot.range) || [8,12]; }
function bestE1(sets){ return Math.max(0,...sets.map(s=>e1rm(s.w,s.r))); }
function isStalled(st,id){
  const h=exHistory(st,id); if(h.length<4) return false;
  const last3=h.slice(-3).map(x=>bestE1(x.sets)), before=Math.max(...h.slice(0,-3).map(x=>bestE1(x.sets)));
  return Math.max(...last3) <= before*1.005;
}
function target(st, ex, slot, deload){
  const [lo,hi]=rangeFor(ex,slot), inc=incFor(st,ex);
  const h=exHistory(st,ex.id), sets=slot? slot.sets : 3;
  let t={w:ex.startW, reps:Array(sets).fill(lo), lo, hi, sets, msg:"", kind:"start"};
  if(!h.length){
    if(isNewMove(st,ex)){ t.msg="NEW movement - learn the technique: do 1-2 light feeler sets first, then pick a weight that leaves 2-3 reps in reserve at "+lo+"-"+hi+" reps. The app progresses it from there"; t.kind="new"; }
    else if(ex.startW===null){ t.msg="No baseline yet - pick a weight you can do for "+lo+"-"+hi+" reps and log it"; t.kind="baseline"; }
    else { t.msg="Starting from your recorded weight"; t.reps=Array(sets).fill(ex.startR&&ex.startR>=lo&&ex.startR<=hi?ex.startR:lo); }
  } else {
    const last=h[h.length-1], wTop=Math.max(...last.sets.map(s=>s.w||0));
    const work=last.sets.filter(s=>(s.w||0)>=wTop);
    const allHit = work.length>=Math.min(sets,last.sets.length) && work.every(s=>s.r>=hi);
    const prev=h.length>1?h[h.length-2]:null;
    const firstLow = last.sets[0].r<lo && prev && prev.sets[0].r<lo;
    if(allHit){ t.w=+(wTop+inc).toFixed(2); t.reps=Array(sets).fill(lo); t.kind="up";
      t.msg = (ex.eq==="mc"||ex.eq==="cb") ? "Hit "+hi+" on every set - go up to the next pin (~+"+inc+" kg), back to "+lo+" reps"
            : ex.eq==="bw" ? "Hit "+hi+" on every set - add +"+inc+" kg (belt/DB), back to "+lo+" reps"
            : "Hit "+hi+" on every set - add +"+inc+" kg"+(ex.eq==="db"?" per DB":"")+", back to "+lo+" reps"; }
    else if(firstLow && !(ex.eq==="bw" && !wTop)){ t.w=Math.max(0,+(round(wTop*0.93,inc)).toFixed(2)); t.reps=Array(sets).fill(lo); t.kind="down";
      t.msg="Below "+lo+" reps two sessions running - reset ~7% and build back"; }
    else { t.w=wTop; t.kind="reps";
      t.reps=Array.from({length:sets},(_,i)=>{const r=last.sets[i]?last.sets[i].r:lo; return Math.min(hi,Math.max(lo,r+1));});
      t.msg="Same weight - beat last time by a rep where you can (target "+hi+" on all sets to move up)"; }
    if(isStalled(st,ex.id)){ t.stalled=true; t.msg+=". STALLED 3 sessions - consider swapping variation."; }
  }
  if(deload){ t.sets=Math.max(2,Math.ceil(sets/2)); t.reps=Array(t.sets).fill(lo);
    if(t.w) t.w=+(round(t.w*0.9,inc)).toFixed(2); t.kind="deload"; t.msg="Deload: lighter, fewer sets, stop ~3 reps shy of failure"; }
  return t;
}
function restFor(st,ex,slot){
  const r=st.settings.rest, [lo]=rangeFor(ex,slot);
  const base = ex.type==="I" ? r.isolation : (slot&&slot.heavy&&lo<=6 ? r.heavy : r.compound);
  return base;
}
// ---------- session plan with time fitting ----------
function estimateMin(st, items){
  const S=st.settings; let sec=S.warmupMin*60;
  for(const it of items){ sec+=S.setupSec + it.t.sets*S.workSec + (it.t.sets-1)*it.rest*S.restMult; }
  return Math.round(sec/60);
}
function planDay(st, day){
  const b=curBlock(st), deload=isDeload(st);
  const items = TEMPLATE[day].slots.map(slot=>{
    const id=b.slots[slot.k]; const ex=st.lib.find(e=>e.id===id); if(!ex) return null;
    return {slot, ex, t:target(st,ex,slot,deload), rest:restFor(st,ex,slot)};
  }).filter(Boolean);
  if(!deload){
    let guard=0;
    while(estimateMin(st,items)>st.settings.targetMax && guard++<20){
      const c=items.filter(i=>i.t.sets>2).sort((a,b)=>b.slot.pri-a.slot.pri)[0]; if(!c) break;
      c.t.sets--; c.t.reps=c.t.reps.slice(0,c.t.sets); c.trimmed=true;
    }
    guard=0;
    while(estimateMin(st,items)<st.settings.targetMin-5 && guard++<10){
      const c=items.filter(i=>i.ex.type==="I"&&i.t.sets<4).sort((a,b)=>a.slot.pri-b.slot.pri)[0]; if(!c) break;
      c.t.sets++; c.t.reps.push(c.t.reps[c.t.reps.length-1]); c.added=true;
    }
  }
  return {day, name:TEMPLATE[day].name, deload, items, est:estimateMin(st,items)};
}
function learnRest(st){
  const rs=[]; st.sessions.slice(-8).forEach(s=>(s.restRatios||[]).forEach(x=>rs.push(x)));
  if(st.settings.autoRestMult && rs.length>=10){
    rs.sort((a,b)=>a-b); const med=rs[Math.floor(rs.length/2)];
    st.settings.restMult=Math.min(1.6,Math.max(0.8,+med.toFixed(2)));
  }
}
function warmups(w,inc){ if(!w||w<30) return [];
  return [[0.4,8],[0.6,5],[0.8,3]].map(([p,r])=>({w:Math.max(20,round(w*p,inc||2.5)),r})); }
function plateCalc(total,bar,plates){
  let side=(total-bar)/2; if(side<0) return null; const out=[];
  for(const p of plates){ while(side>=p-1e-9){ out.push(p); side-=p; } }
  return {plates:out, left:+(side*2).toFixed(2)};
}
if(typeof module!=="undefined") module.exports={isNewMove,blockComplete,buildLibrary,TEMPLATE,DEFAULT_SETTINGS,newBlock,curBlock,planDay,target,nextDay,blockWeek,isDeload,exHistory,isStalled,plateCalc,warmups,learnRest,e1rm};
