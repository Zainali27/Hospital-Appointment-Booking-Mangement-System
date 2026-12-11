/* Yahya Hospital - user interface logic. All data comes from the Flask API (see api.js). */
const DN=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],DF=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const pad=n=>String(n).padStart(2,"0");
const ymd=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const tm=s=>{const[a,b]=s.split(":");return +a*60+ +b};
const ft=m=>{const h=Math.floor(m/60),x=h>=12?"PM":"AM";return pad(h%12||12)+":"+pad(m%60)+" "+x};
const dayOf=s=>new Date(s+"T00:00").getDay();
const today=ymd(new Date());
const nowMin=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()};
const dateAdd=n=>{const d=new Date();d.setDate(d.getDate()+n);return ymd(d)};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

const S={view:"dash",role:"patient",pinErr:"",declined:0,cancel:null,docs:[],appts:[],
b:{dis:"",spec:"",doc:"",date:dateAdd(1),time:"",step:1,res:null,p:{name:"",phone:"",age:"",reason:""},errs:{},done:null}};
let P={fs:0,hc:false};try{P=Object.assign(P,JSON.parse(localStorage.getItem("yh-prefs")||"{}"))}catch(e){}
function applyP(){document.body.style.fontSize=(16+P.fs*2)+"px";document.body.classList.toggle("hc",!!P.hc);try{localStorage.setItem("yh-prefs",JSON.stringify(P))}catch(e){}}
const D=id=>S.docs.find(d=>d.id==id);
const slotsOf=d=>{const a=[];for(let m=tm(d.start);m<tm(d.end);m+=30)a.push(m);return a};
const booked=(id,date,m)=>S.appts.some(a=>a.doc==id&&a.date==date&&a.time==m&&a.st=="Confirmed");
const daysTxt=d=>d.days.length==7?"Every day":d.days.map(x=>DN[x]).join(", ");
const freeNow=d=>d.days.includes(new Date().getDay())&&!d.leave.includes(today)&&nowMin()>=tm(d.start)&&nowMin()<tm(d.end);

const DIS=[["Toothache or gum pain","Dentist"],["Eye pain or blurry vision","Eye Specialist"],["Fever, cold or flu","General Physician"],["Stomach pain","General Physician"],["Child illness (under 14)","Child Specialist"],["Injury or surgery needed","Surgeon"]];
function nextDate(d){for(let i=0;i<30;i++){const x=dateAdd(i);if(d.days.includes(dayOf(x))&&!d.leave.includes(x)&&!(x==today&&nowMin()>=tm(d.end)-30))return x}return today}
function pickDoc(sp){return S.docs.filter(d=>d.spec==sp).sort((a,b)=>nextDate(a).localeCompare(nextDate(b)))[0]}
const LOGO=(s,bg,fg)=>`<svg viewBox="0 0 64 64" width="${s}" height="${s}" role="img" aria-label="Yahya Hospital logo"><circle cx="32" cy="32" r="30" style="fill:${bg}"/><rect x="26" y="12" width="12" height="40" rx="4" style="fill:${fg}"/><rect x="12" y="26" width="40" height="12" rx="4" style="fill:${fg}"/><path d="M14 32h9l3-5 5 10 4-5h13" fill="none" style="stroke:${bg}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function toast(t,u){const e=document.getElementById("toast");e.textContent=t;toast.u=u||null;if(u){const b=document.createElement("button");b.className="btn sec";b.textContent="Undo";b.dataset.undo="1";b.style.cssText="margin-left:12px;min-height:36px;padding:4px 12px";e.appendChild(b)}e.style.display="block";clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display="none",u?7000:2600)}

async function load(){
 const [m,d,a]=await Promise.all([api("GET","/api/me"),api("GET","/api/doctors"),api("GET","/api/appointments")]);
 if(m.ok){S.role=m.role;S.declined=m.declined}
 if(d.ok)S.docs=d.docs;
 if(a.ok)S.appts=a.appts;
 if(!m.ok)toast(m.msg)
}
function dash(){
 const ad=S.role=="admin",pool=ad?S.appts:S.appts.filter(a=>a.owner=="me"),act=pool.filter(a=>a.st=="Confirmed"),td=act.filter(a=>a.date==today).length,up=act.filter(a=>a.date>=today).sort((a,b)=>a.date.localeCompare(b.date)||a.time-b.time).slice(0,5),av=S.docs.filter(d=>freeNow(d)).length;
 const x=nowMin()/1440*100;
 const rows=S.docs.map(d=>{const on=d.days.includes(new Date().getDay())&&!d.leave.includes(today);
  const l=tm(d.start)/14.4,w=(tm(d.end)-tm(d.start))/14.4;
  return `<div class="tl-row"><div><b>${d.name}</b><small>${d.spec}</small></div><div><div class="track"><div class="bar ${on?"":"off"}" style="left:${l}%;width:${w}%"></div><div class="now" style="left:${x}%"></div></div><small>${on?`${ft(tm(d.start))} – ${ft(tm(d.end))}`:"Not sitting today"} ${freeNow(d)?'<span class="badge b-ok">Available now</span>':""}</small></div></div>`}).join("");
 return `<div class="card hero">${LOGO(72,"var(--pri)","var(--surf)")}<div><div class="hn">Yahya Hospital</div><div class="sub" style="margin:0">Caring for you, every day. Book your doctor in three easy steps.</div></div></div><h2>Dashboard</h2><p class="sub">Today is ${DF[new Date().getDay()]}, ${today}. Bookings are allowed only inside each doctor’s sitting hours.</p>
 <div class="stats"><div class="stat"><b>${S.docs.length}</b><span>Doctors in clinic</span></div><div class="stat"><b>${av}</b><span>Available now</span></div><div class="stat"><b>${act.length}</b><span>${ad?"Confirmed appointments":"My appointments"}</span></div><div class="stat"><b>${td}</b><span>${ad?"Appointments today":"My appointments today"}</span></div>${ad?`<div class="stat"><b>${S.declined}</b><span>Declined attempts</span></div>`:""}</div>
 <div class="card"><h3>Who sits when, today</h3><div class="tl-scale"><div></div><div><span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>12 AM</span></div></div>${rows}<p class="sub" style="margin:12px 0 0">Green bar = sitting hours. Red line = current time.</p></div>
 ${ad?adminList():myUpcoming(up)}`}

function myUpcoming(up){const ad=false;return `<div class="card"><h3>${ad?"Upcoming appointments (all patients)":"My upcoming appointments"}</h3>${up.length?`<div class="scroll"><table><tr><th>ID</th><th>Patient</th><th>Doctor</th><th>When</th></tr>${up.map(a=>`<tr><td>${a.id}</td><td>${esc(a.name)}</td><td>${D(a.doc).name}</td><td>${a.date}, ${ft(a.time)}</td></tr>`).join("")}</table></div>`:`<p>No upcoming appointments.${ad?"":" Use “Book Appointment” to add one."}</p>`}${ad?"":`<div style="margin-top:12px"><button class="btn" data-go="book">Book appointment</button></div>`}</div>`}

function adminList(){
 const l=[...S.appts].sort((a,b)=>b.date.localeCompare(a.date)||a.time-b.time);
 return `<div class="card"><h3>All appointments (${l.length})</h3><p class="sub" style="margin-bottom:12px">Staff only. Use Delete to remove an appointment (you can undo). </p><p style="margin:0 0 12px"><button class="btn sec" data-act="csv">Export to CSV</button></p>${l.length?`<div class="scroll"><table><tr><th>ID</th><th>Patient</th><th>Phone</th><th>Reason</th><th>Doctor</th><th>When</th><th>Status</th><th></th></tr>${l.map(a=>`<tr><td>${a.id}</td><td>${esc(a.name)}, ${esc(a.age)}</td><td>${esc(a.phone)}</td><td>${esc(a.reason)}</td><td>${D(a.doc).name}</td><td>${a.date}, ${ft(a.time)}</td><td><span class="badge ${a.st=="Confirmed"?"b-ok":"b-off"}">${a.st}</span></td><td>${S.cancel==a.id?`<span class="row">Delete this appointment? <button class="btn dng" data-yesdel="${a.id}">Yes, delete</button><button class="btn sec" data-no="1">Keep it</button></span>`:`<button class="btn dng" data-del="${a.id}">Delete</button>`}</td></tr>`).join("")}</table></div>`:`<p>No appointments yet.</p>`}</div>`}

function docs(){return `<h2>Doctors</h2><p class="sub">Choose a doctor by specialty. Each one has fixed days and hours.</p><div class="card scroll"><table><tr><th>Doctor</th><th>Specialty</th><th>Days</th><th>Hours</th><th>Fee</th><th>Status</th><th></th></tr>${S.docs.map(d=>`<tr><td><b>${d.name}</b></td><td>${d.spec}</td><td>${daysTxt(d)}</td><td>${ft(tm(d.start))} – ${ft(tm(d.end))}</td><td>Rs. ${d.fee}</td><td>${d.leave.includes(today)?'<span class="badge b-off">On leave today</span>':freeNow(d)?'<span class="badge b-ok">Available now</span>':'<span class="badge b-warn">Outside hours</span>'}</td><td>${S.role=="admin"?"":`<button class="btn sec" data-pick="${d.id}">Book</button>`}</td></tr>`).join("")}</table></div>`}

function book(){
 const b=S.b,d=b.doc?D(b.doc):null,specs=[...new Set(S.docs.map(x=>x.spec))];
 const st=n=>`<span class="${b.step==n?"on":""}" ${b.step==n?'aria-current="step"':""}>`;
 let h=`<h2>Book Appointment</h2><p class="sub">Three short steps: pick a time, enter details, confirm.</p><div class="steps">${st(1)}1. Doctor and time</span>${st(2)}2. Patient details</span>${st(3)}3. Confirm</span></div>`;
 if(b.step==1){
  const sp=b.dis?DIS.find(x=>x[0]==b.dis)[1]:"",list=S.docs.filter(x=>!sp||x.spec==sp);
  const times=[];for(let m=360;m<1440;m+=30)times.push(m);
  h+=`<div class="card"><div class="grid2"><div><label for="dis">What is the problem?</label><select id="dis"><option value="">Select a problem</option>${DIS.map(x=>`<option ${b.dis==x[0]?"selected":""}>${x[0]}</option>`).join("")}</select></div>
  <div><label for="doc">Doctor${b.dis?" (auto-selected, you can change it)":""}</label><select id="doc"><option value="">Select a doctor</option>${list.map(x=>`<option value="${x.id}" ${b.doc==x.id?"selected":""}>${x.name} (${x.spec})</option>`).join("")}</select></div>
  <div><label for="date">Date</label><input type="date" id="date" min="${today}" value="${b.date}"></div>
  <div><label for="time">Preferred time</label><select id="time"><option value="">Select a time</option>${times.map(m=>`<option value="${m}" ${b.time!=="" &&+b.time==m?"selected":""}>${ft(m)}</option>`).join("")}</select></div></div>`;
  if(d){h+=`<p class="sub" style="margin:14px 0 0"><b>${d.name}</b> sits ${daysTxt(d)}, ${ft(tm(d.start))} – ${ft(tm(d.end))}. Tap a slot below, or try any time above to see how the system responds.</p><div class="slots" role="group" aria-label="Time slots for ${b.date}">${slotsOf(d).map(m=>{const bk=booked(d.id,b.date,m)||(b.date==today&&m<=nowMin());return `<button class="slot" data-slot="${m}" aria-pressed="${+b.time==m&&b.time!==""}" ${bk?"disabled":""}>${ft(m)}${bk?" (booked)":""}</button>`}).join("")}</div>`}
  if(b.res)h+=`<div class="alert bad" role="alert"><b>Appointment declined.</b> ${b.res.msg}${b.res.sug!=null?`<div style="margin-top:8px"><button class="btn sec" data-use="${b.res.sug}">Use nearest free slot: ${ft(b.res.sug)}</button></div>`:""}</div>`;
  h+=`<div style="margin-top:16px"><button class="btn" data-act="check">Check availability</button></div></div>`}
 if(b.step==2){
  const e=b.errs,p=b.p,f=(k,l,t,ph)=>`<label for="${k}">${l}</label><input id="${k}" type="${t}" value="${esc(p[k])}" placeholder="${ph}" ${e[k]?'aria-invalid="true"':""}>${e[k]?`<div class="err" role="alert">${e[k]}</div>`:""}`;
  h+=`<div class="alert ok">Slot available: <b>${d.name}</b>, ${b.date}, ${ft(+b.time)}.</div><div class="card"><div class="grid2"><div>${f("name","Full name","text","e.g. Ayesha Khan")}</div><div>${f("phone","Phone number (required)","tel","e.g. 03001234567")}</div><div>${f("age","Age","number","e.g. 30")}</div><div>${f("reason","Reason for visit","text","e.g. Toothache")}</div></div><div class="row" style="margin-top:16px"><button class="btn sec" data-act="back1">Back</button><button class="btn" data-act="review">Review booking</button></div></div>`}
 if(b.step==3){const p=b.p;h+=`<div class="card"><h3>Please check your booking</h3><dl class="sum"><dt>Doctor</dt><dd>${d.name} (${d.spec})</dd><dt>Date and time</dt><dd>${b.date}, ${ft(+b.time)}</dd><dt>Patient</dt><dd>${esc(p.name)}, age ${esc(p.age)}, ${esc(p.phone)}</dd><dt>Reason</dt><dd>${esc(p.reason)}</dd><dt>Fee</dt><dd>Rs. ${d.fee}</dd></dl><p>Do you want to confirm this appointment?</p><div class="row"><button class="btn sec" data-act="back2">Edit details</button><button class="btn" data-act="confirm">Confirm booking</button></div></div>`}
 if(b.step==4){const a=b.done,dd=D(a.doc);h=`<h2>Appointment Confirmed</h2><div class="alert ok" role="status"><b>Booked successfully.</b> Your appointment ID is <b>${a.id}</b>.</div><div class="card"><dl class="sum"><dt>Doctor</dt><dd>${dd.name} (${dd.spec})</dd><dt>Date and time</dt><dd>${a.date}, ${ft(a.time)}</dd><dt>Patient</dt><dd>${esc(a.name)}</dd></dl><div class="row"><button class="btn" data-go="mine">View my appointments</button><button class="btn sec" data-act="again">Book another</button></div></div>`}
 return h}

function mine(){
 const l=S.appts.filter(a=>a.owner=="me").sort((a,b)=>b.date.localeCompare(a.date)||a.time-b.time);
 return `<h2>My Appointments</h2><p class="sub">Cancel an appointment here. A cancelled slot becomes free for others.</p><div class="card scroll">${l.length?`<table><tr><th>ID</th><th>Patient</th><th>Doctor</th><th>When</th><th>Status</th><th></th></tr>${l.map(a=>`<tr><td>${a.id}</td><td>${esc(a.name)}</td><td>${D(a.doc).name}</td><td>${a.date}, ${ft(a.time)}</td><td><span class="badge ${a.st=="Confirmed"?"b-ok":"b-off"}">${a.st}</span></td><td>${a.st!="Confirmed"?"":S.cancel==a.id?`<span class="row">Cancel this appointment? <button class="btn dng" data-yes="${a.id}">Yes, cancel</button><button class="btn sec" data-no="1">Keep it</button></span>`:`<button class="btn sec" data-cancel="${a.id}">Cancel</button>`}</td></tr>`).join("")}</table>`:`<p>You have no appointments yet. Use “Book Appointment” to add one.</p>`}</div>`}

function appts(){return `<h2>All Appointments</h2>`+adminList()}
function login(){return `<h2>Admin login</h2><p class="sub">Only clinic staff can see all patient records. Demo PIN: 1234.</p><div class="card"><label for="pin">PIN</label><input id="pin" type="password" inputmode="numeric" autocomplete="off" ${S.pinErr?'aria-invalid="true"':""}>${S.pinErr?`<div class="err" role="alert">${S.pinErr}</div>`:""}<div class="row" style="margin-top:14px"><button class="btn sec" data-go="dash">Cancel</button><button class="btn" data-act="login">Log in</button></div></div>`}
function admin(){
 return `<h2>Admin Panel</h2><p class="sub">Receptionist view: change sitting hours and mark leave days. The booking rules update straight away.</p>${S.docs.map(d=>`<div class="card"><h3>${d.name} <span class="sub">${d.spec}</span></h3><div class="grid2"><div><label for="s${d.id}">Starts</label><input type="time" id="s${d.id}" value="${d.start}"></div><div><label for="e${d.id}">Ends</label><input type="time" id="e${d.id}" value="${d.end}"></div><div><label for="l${d.id}">Mark leave on</label><input type="date" id="l${d.id}" min="${today}"></div><div><label>Leave days</label><div>${d.leave.length?d.leave.join(", "):"None"}</div></div></div><div class="row" style="margin-top:14px"><button class="btn" data-hrs="${d.id}">Save hours</button><button class="btn sec" data-lv="${d.id}">Add leave</button>${d.leave.length?`<button class="btn sec" data-clr="${d.id}">Clear leave</button>`:""}</div></div>`).join("")}`}

function render(){
 const ad=S.role=="admin";
 if(ad&&!["dash","docs","appts","admin"].includes(S.view))S.view="dash";
 if(!ad&&!["dash","docs","book","mine","login"].includes(S.view))S.view="dash";
 const items=ad?[["dash","Dashboard"],["docs","Doctors"],["appts","All Appointments"],["admin","Manage Doctors"]]:[["dash","Dashboard"],["docs","Doctors"],["book","Book Appointment"],["mine","My Appointments"]];
 document.getElementById("nav").innerHTML=`<h1 class="brand">${LOGO(44,"#fff","var(--nav)")}<span>Yahya Hospital<small>Appointment Booking</small></span></h1><div class="who">Signed in as: <b>${ad?"Admin":"Patient"}</b></div>`+items.map(([k,l])=>`<button data-go="${k}" aria-current="${k==S.view?"page":"false"}">${l}</button>`).join("")+`<button class="sw" data-act="${ad?"topatient":"toadmin"}">${ad?"Switch to Patient view":"Admin login"}</button>`+`<div class="tools" role="group" aria-label="Accessibility tools"><button data-act="fs-" aria-label="Smaller text">A-</button><button data-act="fs+" aria-label="Larger text">A+</button><button data-act="hc" aria-pressed="${!!P.hc}">Contrast</button></div>`;
 document.getElementById("main").innerHTML=({dash,docs,book,mine,admin,appts,login})[S.view]()}
function go(v){S.view=v;S.cancel=null;render();window.scrollTo(0,0)}
function resetBook(){S.b={dis:"",spec:"",doc:"",date:dateAdd(1),time:"",step:1,res:null,p:{name:"",phone:"",age:"",reason:""},errs:{},done:null}}


document.addEventListener("click",async e=>{
 const t=e.target.closest("button");if(!t)return;const b=S.b,ds=t.dataset;
 if(ds.undo){const u=toast.u;toast.u=null;document.getElementById("toast").style.display="none";if(u)await u();return}
 if(ds.go){if(ds.go=="book"&&b.step==4)resetBook();return go(ds.go)}
 if(ds.pick){resetBook();S.b.doc=ds.pick;S.b.spec=D(ds.pick).spec;S.b.date=nextDate(D(ds.pick));return go("book")}
 if(ds.slot){b.time=ds.slot;b.res=null;return render()}
 if(ds.use){b.time=ds.use;b.res=null;return render()}
 if(ds.cancel){S.cancel=ds.cancel;return render()}
 if(ds.no){S.cancel=null;return render()}
 if(ds.yes){const id=ds.yes,r=await api("POST","/api/appointments/"+id+"/cancel");if(!r.ok)return toast(r.msg);S.cancel=null;await load();
  toast("Appointment "+id+" cancelled.",async()=>{const q=await api("POST","/api/appointments/"+id+"/restore",{mode:"cancel"});if(!q.ok)return toast(q.msg);await load();toast("Appointment restored.");render()});return render()}
 if(ds.del&&S.role=="admin"){S.cancel=ds.del;return render()}
 if(ds.yesdel&&S.role=="admin"){const id=ds.yesdel,r=await api("DELETE","/api/appointments/"+id);if(!r.ok)return toast(r.msg);S.cancel=null;await load();
  toast("Appointment deleted.",async()=>{const q=await api("POST","/api/appointments/"+id+"/restore",{mode:"delete"});if(!q.ok)return toast(q.msg);await load();toast("Appointment restored.");render()});return render()}
 if(ds.hrs){const s=document.getElementById("s"+ds.hrs).value,en=document.getElementById("e"+ds.hrs).value;if(!s||!en||tm(s)>=tm(en))return toast("End time must be after start time.");
  const r=await api("PUT","/api/doctors/"+ds.hrs,{start:s,end:en});if(!r.ok)return toast(r.msg);await load();toast(D(ds.hrs).name+"’s hours saved.");return render()}
 if(ds.lv){const v=document.getElementById("l"+ds.lv).value;if(!v)return toast("Choose a leave date first.");
  const r=await api("POST","/api/doctors/"+ds.lv+"/leave",{date:v});if(!r.ok)return toast(r.msg);await load();toast("Leave added for "+D(ds.lv).name+".");return render()}
 if(ds.clr){await api("DELETE","/api/doctors/"+ds.clr+"/leave");await load();toast("Leave days cleared.");return render()}
 const a=ds.act;if(!a)return;
 if(a=="toadmin"){S.pinErr="";return go("login")}
 if(a=="topatient"){await api("POST","/api/logout");await load();return go("dash")}
 if(a=="login"){const r=await api("POST","/api/login",{pin:document.getElementById("pin").value});
  if(r.ok){S.pinErr="";await load();toast("Admin signed in.");return go("dash")}S.pinErr=r.msg;return render()}
 if(a=="check"){if(!b.doc){b.res={msg:"Please select a doctor first."};return render()}
  const r=await api("POST","/api/check",{doc:b.doc,date:b.date,time:b.time});
  if(r.ok){b.res=null;b.step=2;return render()}b.res=r;await load();return render()}
 if(a=="back1"){b.step=1;return render()}
 if(a=="back2"){b.step=2;return render()}
 if(a=="review"){["name","phone","age","reason"].forEach(k=>b.p[k]=document.getElementById(k).value.trim());const p=b.p,er={};
  if(p.name.length<3)er.name="Enter the patient’s full name (at least 3 letters).";
  if(!/^03\d{9}$/.test(p.phone))er.phone=p.phone?"Enter an 11-digit number starting with 03, like 03001234567.":"Phone number is required. Enter 11 digits starting with 03, like 03001234567.";
  if(!(+p.age>=1&&+p.age<=110))er.age="Enter an age between 1 and 110.";
  if(p.reason.length<3)er.reason="Briefly describe the reason for the visit.";
  b.errs=er;if(Object.keys(er).length)return render();b.step=3;return render()}
 if(a=="confirm"){const r=await api("POST","/api/appointments",{doc:+b.doc,date:b.date,time:+b.time,...b.p});
  if(!r.ok){await load();if(r.errs){b.errs=r.errs;b.step=2}else{b.res=r;b.step=1}return render()}
  b.done=r.appt;b.step=4;await load();return render()}
 if(a=="again"){resetBook();return render()}
 if(a=="fs+"||a=="fs-"){P.fs=Math.max(-1,Math.min(3,P.fs+(a=="fs+"?1:-1)));applyP();return toast("Text size changed.")}
 if(a=="hc"){P.hc=!P.hc;applyP();return render()}
 if(a=="csv"){window.location.href="/api/export.csv";return toast("Downloading appointments file.")}
});
document.addEventListener("change",e=>{const b=S.b,i=e.target.id;
 if(i=="dis"){b.dis=e.target.value;b.res=null;if(b.dis){const sp=DIS.find(x=>x[0]==b.dis)[1],d=pickDoc(sp);b.spec=sp;b.doc=d.id;b.date=nextDate(d);b.time="";b.p.reason=b.dis;toast("Doctor selected for you: "+d.name+" ("+sp+")")}else b.spec="";render()}
 if(i=="doc"){b.doc=e.target.value;if(b.doc)b.spec=D(b.doc).spec;b.res=null;render()}
 if(i=="date"){b.date=e.target.value;b.res=null;render()}
 if(i=="time"){b.time=e.target.value;b.res=null;render()}});
(async()=>{applyP();await load();render();setInterval(async()=>{if(S.view=="dash"){await load();render()}},60000)})();
