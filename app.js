/*
  Live Better Community Gym — beginner-friendly prototype
  CONFIG: Change times, capacity, demo accounts and site locations here.
  This is a browser-only demonstration, not real authentication or a shared database.
*/
const CAPACITY = 6;
const SESSION_MINUTES = 60;
const CHECK_IN_EARLY_MINUTES = 15;
const NO_SHOW_LIMIT = 3;
const NO_SHOW_MONTHS = 3;
const TIMES = ["09:30","10:30","11:30","13:30","14:30","15:30","16:30"];
const GYMS = ["ghim","tampines"];
const DEMO_USERS = ["member","member2","member3","member4","member5","member6","staff"];
const TRIAL_USER = "trial"; // Anonymous reservations; never a login account.
const DEMO_PASSWORD = "livebetter";
const STORAGE_KEY = "livebetter-bookings-v1";
const DOC_KEY = "livebetter-terms-v1";
const $ = id => document.getElementById(id);
const langs = {en:0,zh:1,ms:2};
const locales = {en:"en-SG",zh:"zh-SG",ms:"ms-MY"};
function getLocal(key,fallback){try{return JSON.parse(localStorage.getItem(key)) ?? fallback}catch{return fallback}}
function setLocal(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
let language=getLocal("livebetter-language","en");
if(!(language in langs))language="en";
let user=null;
let selectedTab="book";
let pendingAction=null;
let enquiryDraft="";
function t(key){return words[key]?.[langs[language]] ?? key}
function isoDate(date=new Date()){
  const parts = new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Singapore",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
  return ["year","month","day"].map(x=>parts.find(p=>p.type===x).value).join("-");
}
function nextDate(date,n){const d=new Date(date+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
const today=()=>isoDate();
// Community gyms operate Monday–Friday only. All times are Singapore time.
function isOperatingDay(date){
  const day=new Date(date+"T12:00:00Z").getUTCDay();
  return day>=1&&day<=5;
}
function nextOperatingDate(date){
  let next=date;
  while(!isOperatingDay(next))next=nextDate(next,1);
  return next;
}
function dateLabel(date,options={weekday:"long",day:"numeric",month:"long",year:"numeric"}){
  return new Intl.DateTimeFormat(locales[language],{...options,timeZone:"Asia/Singapore"}).format(new Date(date+"T08:00:00Z"));
}
function timeLabel(time){
  const d=new Date("2026-01-01T"+time+":00+08:00");
  return new Intl.DateTimeFormat(locales[language],{hour:"numeric",minute:"2-digit",hour12:true,timeZone:"Asia/Singapore"}).format(d);
}
function sessionStart(date,time){return new Date(date+"T"+time+":00+08:00").getTime()}
function sessionEnd(date,time){return sessionStart(date,time)+SESSION_MINUTES*60*1000}
function elapsed(date,time){return sessionStart(date,time)<=Date.now()}
function ended(item){return sessionEnd(item.date,item.time)<=Date.now()}
function checkInOpen(item){
  const now=Date.now();
  return !item.cancelledAt&&isOperatingDay(item.date)&&!item.checkInAt&&!item.attendanceOverride&&
    now>=sessionStart(item.date,item.time)-CHECK_IN_EARLY_MINUTES*60*1000&&now<sessionEnd(item.date,item.time);
}
// Calendar-month subtraction in Singapore, clamped at the end of shorter months.
function monthsAgo(date,count){
  const d=new Date(date+"T12:00:00Z");const day=d.getUTCDate();
  d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-count);
  const lastDay=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
  d.setUTCDate(Math.min(day,lastDay));return d.toISOString().slice(0,10);
}
function attendanceStatus(item){
  if(item.cancelledAt)return "cancelled";
  if(!isOperatingDay(item.date))return "closed";
  if(item.attendanceOverride==="excused")return "excused";
  if(item.attendanceOverride==="attended"||item.checkInAt)return ended(item)?"attended":"checkedIn";
  if(!ended(item))return "confirmed";
  if(item.attendanceTracked!==true)return "untracked";
  return item.user===TRIAL_USER?"trialMissed":"noShow";
}
function noShowTotal(member){
  if(member===TRIAL_USER)return 0;
  const cutoff=monthsAgo(today(),NO_SHOW_MONTHS);
  return bookings().filter(item=>item.user===member&&item.date>=cutoff&&item.date<=today()&&attendanceStatus(item)==="noShow").length;
}
function updateNoShow(){
  const count=noShowTotal(user);
  $("noShowCount").textContent=count+"/"+NO_SHOW_LIMIT;
  $("noShowBadge").classList.toggle("at-limit",count>=NO_SHOW_LIMIT);
  $("noShowWarning").hidden=count<NO_SHOW_LIMIT;
}
function bookings(){const data=getLocal(STORAGE_KEY,[]);return Array.isArray(data)?data.filter(b=>b&&typeof b.id==="string"&&(DEMO_USERS.includes(b.user)||b.user===TRIAL_USER)&&GYMS.includes(b.gym)&&/^\d{4}-\d{2}-\d{2}$/.test(b.date)&&TIMES.includes(b.time)):[]}
function currentSlot(date,gym,time){return bookings().filter(b=>!b.cancelledAt&&b.date===date&&b.gym===gym&&b.time===time)}
// Older prototype bookings that have already ended are not counted retroactively.
// Existing future/current sessions can participate in the attendance workflow.
function migrateAttendance(){
  const records=bookings();let changed=false;
  const updated=records.map(b=>{
    if(typeof b.attendanceTracked==="boolean")return b;
    changed=true;return {...b,attendanceTracked:!ended(b)&&isOperatingDay(b.date)};
  });
  if(changed)setLocal(STORAGE_KEY,updated);
}
function dateInit(){
  const d=$("bookingDate");d.min=today();
  if(!d.value||d.value<today()){
    const initial=elapsed(today(),TIMES[TIMES.length-1])?nextDate(today(),1):today();
    d.value=nextOperatingDate(initial);
  }
}
function updateLanguage(){
  document.documentElement.lang=language; $("language").value=language;
  document.querySelectorAll("[data-t]").forEach(el=>{el.textContent=t(el.dataset.t)});
  document.querySelectorAll("[data-placeholder]").forEach(el=>{el.placeholder=t(el.dataset.placeholder)});
  if(user){updateGreeting();renderAll()}
  if(!$("enquiryResult").hidden)makeEnquiry(false);
  $("copyStatus").textContent=""; $("loginError").textContent="";
}
function changeLang(value){if(!(value in langs))return;language=value;setLocal("livebetter-language",value);updateLanguage()}
$("language").addEventListener("change",e=>changeLang(e.target.value));
function openLogin(){$("loginError").textContent="";$("password").value="";$("loginDialog").showModal();$("username").focus()}
$("loginButton").addEventListener("click",openLogin);$("heroLogin").addEventListener("click",openLogin);
$("closeLogin").onclick=()=>$("loginDialog").close();
function fillAccount(account){$("username").value=account;$("password").value=DEMO_PASSWORD;$("loginForm").querySelector("[type=submit]").focus()}
$("fillDemo").onclick=()=>fillAccount("member");
$("fillStaff").onclick=()=>fillAccount("staff");
$("loginForm").addEventListener("submit",e=>{
  e.preventDefault();
  const name=$("username").value.trim().toLowerCase();
  if(!DEMO_USERS.includes(name)||$("password").value!==DEMO_PASSWORD){$("loginError").textContent=t("loginInvalid");return}
  user=name; try{sessionStorage.setItem("livebetter-demo-user",user)}catch{}
  $("password").value="";$("loginDialog").close();showMember();
});
function updateGreeting(){
  const staff=user==="staff";
  $("greeting").textContent=t("welcome")+", "+t(staff?"demoStaffName":"demoMemberName")+(user.match(/\d$/)?" "+user.slice(-1):"");
  $("memberAreaLabel").textContent=t(staff?"staffArea":"memberArea");
  $("memberIntroText").textContent=t(staff?"staffIntro":"memberIntro");
  $("noShowBadge").hidden=staff;
}
function showMember(){
  $("publicPage").hidden=true;$("memberPage").hidden=false;$("loginButton").hidden=true;$("logoutButton").hidden=false;
  $("footerLinks").hidden=false;migrateAttendance();dateInit();updateGreeting();setTab(user==="staff"?"staffbook":"book");window.scrollTo(0,0);
}
// Public navigation displays a single page at a time, including on small screens.
const publicPages = ["home","about","eligibility","pricing","perks","videos","contact"];
function showPublicPanel(name, scroll=true){
  const page=publicPages.includes(name)?name:"home";
  for(const panel of document.querySelectorAll(".public-panel"))panel.hidden=panel.id!==page;
  for(const link of document.querySelectorAll(".public-nav a")){
    if(link.hash==="#"+page)link.setAttribute("aria-current","page");else link.removeAttribute("aria-current");
  }
  $("footerLinks").hidden=page==="home";
  if(scroll)window.scrollTo({top:0,behavior:"instant"});
}
function navigatePublic(name){
  const hash="#"+name;
  if(location.hash!==hash){
    try{history.pushState(null,"",hash)}catch{location.hash=hash}
  }
  showPublicPanel(name);
}
function syncPublicLocation(){if(!user)showPublicPanel(location.hash.slice(1))}
document.querySelectorAll('#publicPage a[href^="#"]').forEach(link=>{
  const name=link.hash.slice(1);
  if(publicPages.includes(name))link.addEventListener("click",e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
    e.preventDefault();navigatePublic(name);
  });
});
window.addEventListener("popstate",syncPublicLocation);
window.addEventListener("hashchange",syncPublicLocation);
function showPublic(){
  for(const id of ["attendanceRecords","recordSummary","bookedRecords","registrationRecords","signedRecords"])$(id).replaceChildren();
  $("signatureForm").reset();displayedTermsId=null;$("signatureNotice").textContent="";$("staffBookingStatus").textContent="";
  user=null;try{sessionStorage.removeItem("livebetter-demo-user")}catch{}
  $("memberPage").hidden=true;$("publicPage").hidden=false;$("loginButton").hidden=false;$("logoutButton").hidden=true;
  $("bookingStatus").textContent="";$("uploadStatus").textContent="";navigatePublic("home");
}
$("logoutButton").onclick=showPublic;
$("brand").onclick=e=>{e.preventDefault();if(user){setTab(user==="staff"?"staffbook":"book");window.scrollTo(0,0)}else navigatePublic("home")};
$("backHome").onclick=e=>{e.preventDefault();if(user)showPublic();else navigatePublic("home")};
function setTab(name){
  if(!user)return;
  const staff=user==="staff",allowed=staff?["staffbook","staffbooked","staffrecords","staffdocs"]:["book","bookings","rules","admin"];
  if(!allowed.includes(name))name=allowed[0];
  $("memberTabs").hidden=staff;$("staffTabs").hidden=!staff;
  selectedTab=name;document.querySelectorAll(".tab").forEach(el=>{const active=el.dataset.tab===name;el.classList.toggle("active",active);el.setAttribute("aria-pressed",active)});
  document.querySelectorAll(".panel").forEach(p=>p.hidden=p.id!=="panel-"+name);renderAll();
}
document.querySelectorAll(".tab").forEach(el=>el.onclick=()=>setTab(el.dataset.tab));
function button(text,classes="btn primary"){const b=document.createElement("button");b.type="button";b.className=classes;b.textContent=text;return b}
function renderWeek(){
  const selected=$("bookingDate").value||today();
  const day=new Date(selected+"T12:00:00Z").getUTCDay();
  const start=nextDate(selected,-((day+6)%7));
  $("weekStrip").replaceChildren();
  for(let i=0;i<7;i++){
    const date=nextDate(start,i);const closed=!isOperatingDay(date);const b=button("","day"+(date===selected?" selected":"")+(closed?" closed-day":""));
    b.disabled=date<today()||closed;b.setAttribute("aria-label",dateLabel(date)+(closed?" — "+t("closed"):""));b.setAttribute("aria-pressed",date===selected);
    const name=document.createElement("span");name.textContent=dateLabel(date,{weekday:"short"});
    const num=document.createElement("strong");num.textContent=date.slice(-2).replace(/^0/,"");
    b.append(name,num);
    if(closed){const status=document.createElement("span");status.className="day-closed-label";status.textContent=t("closed");b.append(status)}
    b.onclick=()=>{$("bookingDate").value=date;renderAll()};$("weekStrip").append(b)
  }
  $("prevWeek").disabled=nextDate(start,-3)<today();
}
function moveWeek(n){
  const current=$("bookingDate").value||today();
  let dest=nextDate(current,n*7);
  // When a weekend was selected in the date picker, select Friday of the target week.
  while(!isOperatingDay(dest))dest=nextDate(dest,-1);
  if(dest<today())dest=nextOperatingDate(today());
  $("bookingDate").value=dest;renderAll();
}
$("prevWeek").onclick=()=>moveWeek(-1);$("nextWeek").onclick=()=>moveWeek(1);
$("bookingDate").addEventListener("change",()=>{dateInit();renderAll()});$("gymSelect").addEventListener("change",renderAll);
function renderSlots(){
  dateInit();const date=$("bookingDate").value;const gym=$("gymSelect").value;
  $("selectedDateText").textContent=dateLabel(date);$("slots").replaceChildren();
  if(!isOperatingDay(date)){
    const notice=document.createElement("div");notice.className="empty";notice.setAttribute("role","status");
    const title=document.createElement("h3");title.textContent=t("closedWeekends");
    const message=document.createElement("p");message.textContent=t("selectWeekday");
    const next=button(t("bookClass"));next.onclick=()=>{$("bookingDate").value=nextOperatingDate(date);renderAll()};
    notice.append(title,message,next);$("slots").append(notice);return;
  }
  for(const time of TIMES){
    const existing=currentSlot(date,gym,time);const left=Math.max(0,CAPACITY-existing.length);const own=existing.some(b=>b.user===user);const past=elapsed(date,time);
    const row=document.createElement("article");row.className="slot";
    const timeEl=document.createElement("div");timeEl.className="slot-time";timeEl.textContent=timeLabel(time);
    const state=document.createElement("div");state.className="slot-status"+(past?" closed-status":left===0?" full-status":"");
    const label=document.createElement("span");label.textContent=left+"/"+CAPACITY+" "+t("available");
    const dots=document.createElement("span");dots.className="capacity-dots";dots.setAttribute("aria-hidden","true");for(let i=0;i<CAPACITY;i++){const dot=document.createElement("i");if(i>=left)dot.className="taken";dots.append(dot)}
    state.append(dots,label);
    const b=button(t(own?"booked":past?"past":left===0?"full":"book"),"btn "+(own||past||left===0?"outline":"primary"));
    b.disabled=own||past||left===0;
    b.onclick=()=>askConfirm("confirmBooking",t(gym)+" · "+dateLabel(date)+" · "+timeLabel(time),()=>bookSlot(date,gym,time));
    row.append(timeEl,state,b);$("slots").append(row);
  }
}
function askConfirm(title,description,action){
  pendingAction=action;$("confirmTitle").textContent=t(title);$("confirmText").textContent=description;$("confirmDialog").showModal();
}
$("confirmNo").onclick=()=>{pendingAction=null;$("confirmDialog").close()};
$("confirmYes").onclick=()=>{const action=pendingAction;pendingAction=null;$("confirmDialog").close();if(action)action()};
$("confirmDialog").addEventListener("cancel",()=>pendingAction=null);
// All bookings use the same validation and capacity pool, including staff and trial bookings.
function createBooking(date,gym,time,target){
  if(!user||(!DEMO_USERS.includes(target)&&target!==TRIAL_USER)||(user!=="staff"&&user!==target))return "unavailable";
  const records=bookings(),slot=records.filter(b=>!b.cancelledAt&&b.gym===gym&&b.date===date&&b.time===time);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!GYMS.includes(gym)||!TIMES.includes(time)||!isOperatingDay(date)||date<today()||elapsed(date,time)||slot.length>=CAPACITY||(target!==TRIAL_USER&&slot.some(b=>b.user===target)))return "unavailable";
  const id=typeof crypto.randomUUID==="function"?crypto.randomUUID():String(Date.now())+"-"+Math.random().toString(36).slice(2);
  return setLocal(STORAGE_KEY,[...records,{id,user:target,date,gym,time,attendanceTracked:true,createdAt:new Date().toISOString(),bookedBy:user}])?"bookingSuccess":"saveFailed";
}
function bookSlot(date,gym,time){
  const result=createBooking(date,gym,time,user);
  $("bookingStatus").textContent=t(result);renderAll();
}
function canCancel(item){return !item.cancelledAt&&!elapsed(item.date,item.time)&&!item.checkInAt&&!item.attendanceOverride}
function cancelReservation(id){
  const records=bookings(),item=records.find(b=>b.id===id);
  if(!user||!item||(user!=="staff"&&item.user!==user)||!canCancel(item))return "unavailable";
  return setLocal(STORAGE_KEY,records.map(b=>b.id===id?{...b,cancelledAt:new Date().toISOString(),cancelledBy:user}:b))?"cancelSuccess":"saveFailed";
}
function checkInBooking(id){
  const records=bookings(),item=records.find(b=>b.id===id&&b.user===user);
  if(!item||!checkInOpen(item)){renderAll();showBookingNotice("checkInUnavailable");return}
  const updated=records.map(b=>b.id===id?{...b,attendanceTracked:true,checkInAt:new Date().toISOString()}:b);
  if(setLocal(STORAGE_KEY,updated)){renderAll();showBookingNotice("checkInSuccess")}else showBookingNotice("saveFailed");
}
function showBookingNotice(key){
  const notice=document.createElement("p");notice.className="success";notice.setAttribute("role","status");notice.textContent=t(key);$("myBookings").prepend(notice);
}
function renderMyBookings(){
  const mount=$("myBookings");mount.replaceChildren();
  // Expired sessions are hidden from the member's list but kept in the data.
  const mine=bookings().filter(b=>b.user===user&&!b.cancelledAt&&!ended(b)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  if(!mine.length){
    const empty=document.createElement("div");empty.className="empty";
    const title=document.createElement("h3");title.textContent=t("noBookings");const p=document.createElement("p");p.textContent=t("noBookingsDesc");
    const b=button(t("bookClass"));b.onclick=()=>setTab("book");empty.append(title,p,b);mount.append(empty);return;
  }
  for(const item of mine){
    const card=document.createElement("article");card.className="booking-card";
    const content=document.createElement("div");const title=document.createElement("h3");title.textContent=dateLabel(item.date)+" · "+timeLabel(item.time);
    const p=document.createElement("p");p.textContent=t(item.gym);const badge=document.createElement("span");badge.className="status-tag";
    const status=attendanceStatus(item);badge.textContent=t(status==="closed"?"closedBooking":status);content.append(title,p,badge);card.append(content);
    const actions=document.createElement("div");actions.className="booking-actions";
    if(status==="confirmed"){
      const open=checkInOpen(item);
      const checkIn=button(t(open?"checkIn":"checkInEarly"),"btn "+(open?"primary":"outline"));
      checkIn.disabled=!open;
      checkIn.onclick=()=>askConfirm("checkInConfirm",t(item.gym)+" · "+dateLabel(item.date)+" · "+timeLabel(item.time),()=>checkInBooking(item.id));
      actions.append(checkIn);
    }
    if(canCancel(item)){
      const cancel=button(t("cancel"),"btn outline");cancel.onclick=()=>askConfirm("confirmCancel",t(item.gym)+" · "+dateLabel(item.date)+" · "+timeLabel(item.time),()=>{
        // Recheck the cutoff at confirmation time, including other browser tabs.
        const result=cancelReservation(item.id);renderAll();showBookingNotice(result);
      });actions.append(cancel);
    }
    if(actions.children.length)card.append(actions);
    mount.append(card);
  }
}
function memberLabel(member){
  if(member===TRIAL_USER)return t("trial");
  if(member==="staff")return t("demoStaffName")+" (staff)";
  const n=member.match(/\d+$/)?.[0]||"1";
  return t("demoMemberName")+" "+n+" ("+member+")";
}
function optionList(select,entries,defaultValue){
  const value=select.value||defaultValue;
  select.replaceChildren();
  for(const [id,label,disabled] of entries){
    const option=new Option(label,id);option.disabled=Boolean(disabled);select.add(option);
  }
  const previous=[...select.options].find(o=>o.value===value&&!o.disabled);
  select.value=previous?value:defaultValue;
}
function staffBookingControls(){
  if(user!=="staff")return;
  const options=DEMO_USERS.filter(u=>u!=="staff").map(u=>[u,memberLabel(u)]);
  optionList($("staffBookMember"),[["",t("chooseMember")],...options,[TRIAL_USER,t("trial")]],"");
  const date=$("staffBookDate");date.min=today();
  if(!date.value||date.value<today()){
    const initial=elapsed(today(),TIMES[TIMES.length-1])?nextDate(today(),1):today();
    date.value=nextOperatingDate(initial);
  }
  updateStaffSlots();
}
function updateStaffSlots(){
  if(user!=="staff")return;
  const member=$("staffBookMember").value,gym=$("staffBookGym").value,date=$("staffBookDate").value;
  $("staffTrialNote").hidden=member!==TRIAL_USER;
  const openDay=date&&date>=today()&&isOperatingDay(date);
  const choices=[["",t("chooseTime")]];
  if(openDay)for(const time of TIMES){
    const records=currentSlot(date,gym,time),left=Math.max(0,CAPACITY-records.length);
    const own=member!==TRIAL_USER&&records.some(b=>b.user===member);
    choices.push([time,timeLabel(time)+" — "+(elapsed(date,time)?t("past"):own?t("booked"):left+"/"+CAPACITY+" "+t("available")),elapsed(date,time)||own||left===0]);
  }
  optionList($("staffBookTime"),choices,"");
  const time=$("staffBookTime").value;
  $("staffBookSubmit").disabled=!member||!time||!openDay;
  $("staffAvailability").textContent=!openDay?t("selectWeekday"):time?Math.max(0,CAPACITY-currentSlot(date,gym,time).length)+"/"+CAPACITY+" "+t("available"):t("chooseTime");
}
for(const id of ["staffBookMember","staffBookGym","staffBookDate","staffBookTime"])$(id).addEventListener("change",()=>{$("staffBookingStatus").textContent="";updateStaffSlots()});
$("staffBookingForm").onsubmit=e=>{
  e.preventDefault();if(user!=="staff")return;
  const member=$("staffBookMember").value,gym=$("staffBookGym").value,date=$("staffBookDate").value,time=$("staffBookTime").value;
  if(!member||!time||!date||!isOperatingDay(date))return;
  askConfirm("confirmBooking",memberLabel(member)+" · "+t(gym)+" · "+dateLabel(date)+" · "+timeLabel(time),()=>{
    if(user!=="staff")return;
    const result=createBooking(date,gym,time,member);
    // Reset the slot after a successful reservation; booked sessions show the full roster by default.
    if(result==="bookingSuccess"){$("staffBookTime").value=""}
    renderAll();$("staffBookingStatus").textContent=t(result==="bookingSuccess"?"staffBookingSuccess":result);
  });
};
function staffNotice(key){
  const message=document.createElement("p");message.className="success";message.setAttribute("role","status");message.textContent=t(key);$(selectedTab==="staffbooked"?"bookedRecords":"attendanceRecords").prepend(message);
}
function staffCheckIn(id){
  if(user!=="staff")return;
  const records=bookings(),item=records.find(b=>b.id===id);
  if(!item||!checkInOpen(item)){renderAll();staffNotice("checkInUnavailable");return}
  const updated=records.map(b=>b.id===id?{...b,attendanceTracked:true,checkInAt:new Date().toISOString(),checkInBy:"staff"}:b);
  const ok=setLocal(STORAGE_KEY,updated);renderAll();staffNotice(ok?"correctionSuccess":"saveFailed");
}
function correctAttendance(id,override){
  if(user!=="staff")return;
  const records=bookings(),item=records.find(b=>b.id===id);
  if(!item||item.cancelledAt||!ended(item)||!isOperatingDay(item.date))return;
  if(override!==null&&!["attended","excused"].includes(override))return;
  const status=attendanceStatus(item);
  if(override===null&&!item.attendanceOverride)return;
  if(override!==null&&!["noShow","trialMissed","untracked"].includes(status))return;
  const updated=records.map(b=>b.id===id?{...b,attendanceOverride:override,attendanceReviewedAt:new Date().toISOString(),attendanceReviewedBy:"staff"}:b);
  const ok=setLocal(STORAGE_KEY,updated);renderAll();staffNotice(ok?"correctionSuccess":"saveFailed");
}
function recordStat(label,value){
  const cell=document.createElement("div");const count=document.createElement("strong");count.textContent=value;
  const caption=document.createElement("span");caption.textContent=t(label);cell.append(count,caption);return cell;
}
function renderAttendance(){
  if(user!=="staff")return;
  optionList($("recordMember"),[["all",t("allMembers")],...DEMO_USERS.map(u=>[u,memberLabel(u)]),[TRIAL_USER,t("trial")]],"all");
  const member=$("recordMember").value,filter=$("recordStatus").value;
  const all=bookings().filter(b=>member==="all"||b.user===member);
  const stats=$("recordSummary"),active=all.filter(b=>!b.cancelledAt&&!ended(b)).length;
  stats.replaceChildren(recordStat("totalRecords",all.length),recordStat("activeRecords",active),recordStat("attended",all.filter(b=>["checkedIn","attended"].includes(attendanceStatus(b))).length));
  if(member!==TRIAL_USER){
    const count=member==="all"?DEMO_USERS.reduce((n,u)=>n+noShowTotal(u),0):noShowTotal(member)+"/"+NO_SHOW_LIMIT;
    stats.append(recordStat("noShowLabel",count));
  }
  const records=all.filter(b=>filter==="all"||(filter==="active"&&!b.cancelledAt&&!ended(b))||(filter==="history"&&(b.cancelledAt||ended(b)))||(filter==="noShow"&&attendanceStatus(b)==="noShow")).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
  renderStaffRows(records,$("attendanceRecords"),true);
}
function renderBookedSessions(){
  if(user!=="staff")return;
  const gym=$("bookedGym").value,date=$("bookedDate").value;
  const records=bookings().filter(b=>!b.cancelledAt&&!ended(b)&&(gym==="all"||b.gym===gym)&&(!date||b.date===date)).sort((a,b)=>(a.date+a.time+a.gym).localeCompare(b.date+b.time+b.gym));
  $("bookedCount").textContent=t("totalBookings")+": "+records.length;
  renderStaffRows(records,$("bookedRecords"),false);
}
function renderStaffRows(records,mount,includeHistory){
  mount.replaceChildren();
  if(!records.length){const p=document.createElement("p");p.className="empty";p.textContent=t(includeHistory?"noRecords":"noBookings");mount.append(p);return}
  for(const item of records){
    const row=document.createElement("article");row.className="attendance-card";
    const header=document.createElement("div");const name=document.createElement("h4");name.textContent=memberLabel(item.user);
    const date=document.createElement("p");date.textContent=t(item.gym)+" · "+dateLabel(item.date)+" · "+timeLabel(item.time);
    const status=attendanceStatus(item),badge=document.createElement("span");badge.className="status-tag"+(["noShow","trialMissed"].includes(status)?" no-show-status":status==="cancelled"?" cancelled-status":"");badge.textContent=t(status);header.append(name,date,badge);
    if(item.bookedBy==="staff"&&item.user!=="staff"){const note=document.createElement("p");note.className="record-meta";note.textContent=t("bookedByStaff");header.append(note)}
    if(item.cancelledAt){const note=document.createElement("p");note.className="record-meta";note.textContent=t(item.cancelledBy==="staff"?"cancelledByStaff":"cancelledByMember");header.append(note)}
    if(includeHistory&&item.user!==TRIAL_USER){const note=document.createElement("p");note.className="record-meta";note.textContent=t("noShowLabel")+": "+noShowTotal(item.user)+"/"+NO_SHOW_LIMIT;header.append(note)}
    row.append(header);
    const actions=document.createElement("div");actions.className="booking-actions";
    const description=memberLabel(item.user)+" · "+t(item.gym)+" · "+dateLabel(item.date)+" · "+timeLabel(item.time);
    if(checkInOpen(item)){const b=button(t("checkIn"),"btn primary");b.onclick=()=>askConfirm("checkInConfirm",description,()=>staffCheckIn(item.id));actions.append(b)}
    if(canCancel(item)){const b=button(t("cancel"),"btn outline");b.onclick=()=>askConfirm("confirmCancel",description,()=>{const result=cancelReservation(item.id);renderAll();staffNotice(result)});actions.append(b)}
    const choices=item.cancelledAt?[]:item.attendanceOverride?[["undoCorrection",null]]:status==="noShow"?[["markAttended","attended"],["excuseNoShow","excused"]]:["trialMissed","untracked"].includes(status)?[["markAttended","attended"]]:[];
    for(const [label,override] of choices){const b=button(t(label),"btn outline");b.onclick=()=>askConfirm(label,description,()=>correctAttendance(item.id,override));actions.append(b)}
    if(actions.children.length)row.append(actions);mount.append(row);
  }
}
$("recordMember").addEventListener("change",renderAttendance);
$("recordStatus").addEventListener("change",renderAttendance);
$("bookedGym").addEventListener("change",renderBookedSessions);
$("bookedDate").addEventListener("change",renderBookedSessions);
// The single localStorage entry holds current and previously signed PDF versions
// together with the per-account acknowledgements. It is demo storage, not secure identity.
function validPdf(doc){return doc&&typeof doc.name==="string"&&typeof doc.data==="string"&&/^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/.test(doc.data)}
function termsStore(){
  const raw=getLocal(DOC_KEY,null);
  if(raw?.schema===2&&Array.isArray(raw.docs)&&Array.isArray(raw.signatures))return raw;
  // Keep the PDF uploaded through older prototypes; upgrade on the next save.
  if(validPdf(raw))return {schema:2,currentId:"legacy",docs:[{...raw,id:"legacy",version:1,uploadedAt:null,sample:false}],signatures:[]};
  return {schema:2,currentId:null,docs:[],signatures:[]};
}
function currentTerms(db=termsStore()){return db.docs.find(d=>d.id===db.currentId&&validPdf(d))||null}
function termVersion(doc){return t("version")+" "+doc.version+(doc.sample?" · "+t("sampleOnly"):"")}
function termLabel(doc){return doc?doc.name+" · "+termVersion(doc):t("termsPending")}
function storeTerms(doc){
  if(user!=="staff"||!validPdf(doc))return "fileInvalid";
  const db=termsStore();
  const current=currentTerms(db);
  if(current&&current.data===doc.data&&current.name===doc.name&&current.sample===Boolean(doc.sample))return "uploadSuccess";
  const version=Math.max(0,...db.docs.map(d=>d.version||0))+1;
  const id=typeof crypto.randomUUID==="function"?crypto.randomUUID():String(Date.now())+"-"+Math.random().toString(36).slice(2);
  const retained=db.docs.filter(d=>db.signatures.some(r=>r.docId===d.id));
  const next={...db,currentId:id,docs:[...retained,{...doc,id,version,uploadedAt:new Date().toISOString(),sample:Boolean(doc.sample)}]};
  return setLocal(DOC_KEY,next)?"uploadSuccess":"termsStorageFull";
}
function signedAt(value){
  return new Intl.DateTimeFormat(locales[language],{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Singapore"}).format(new Date(value))+" (SGT)";
}
function pdfBlob(doc){
  const raw=atob(doc.data.split(",")[1]);
  const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
  return new Blob([bytes],{type:"application/pdf"});
}
function saveBlob(blob,filename){
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function viewPdf(doc){
  if(!validPdf(doc))return;
  const url=URL.createObjectURL(pdfBlob(doc));
  const a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener";document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),120000);
}
function downloadPdf(doc){if(validPdf(doc))saveBlob(pdfBlob(doc),doc.name)}
function recordForMember(db,member){return db.signatures.filter(r=>r.member===member).sort((a,b)=>b.signedAt.localeCompare(a.signedAt))}
function saveSignature(docId,name,consent){
  if(!user||user==="staff"||!DEMO_USERS.includes(user)||!consent||!name.trim()||name.trim().length>100)return "signatureInvalid";
  const db=termsStore(),doc=currentTerms(db);
  if(!doc||doc.id!==docId)return "termsChanged";
  if(db.signatures.some(r=>r.member===user&&r.docId===docId))return "alreadySigned";
  const record={member:user,docId,typedName:name.trim(),signedAt:new Date().toISOString(),consentText:t("signatureConsent"),language};
  return setLocal(DOC_KEY,{...db,signatures:[...db.signatures,record]})?"signatureSaved":"termsStorageFull";
}
function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function downloadSignedRecord(docId,member){
  if(!user||(user!=="staff"&&user!==member))return;
  const db=termsStore(),doc=db.docs.find(d=>d.id===docId),record=db.signatures.find(r=>r.docId===docId&&r.member===member);
  if(!record||!validPdf(doc))return;
  // A portable acknowledgement with the original PDF embedded as a download.
  // This does not alter or cryptographically sign the PDF itself.
  const e=escapeHtml;
  const content='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Demo signed registration record</title><style>body{font:16px/1.6 system-ui,sans-serif;max-width:750px;margin:36px auto;padding:20px;color:#143d4a}h1{line-height:1.2}dt{font-weight:700}dd{margin:0 0 14px}a{color:#05665e}aside{background:#eef5f2;border:1px solid #a6c8bd;padding:15px}</style><main><h1>Lions Befrienders Live Better Community Gym</h1><h2>Demo electronic acknowledgement</h2><aside>Prototype only. This is not a legally verified or cryptographically signed PDF.</aside><dl><dt>Demo account</dt><dd>'+e(record.member)+'</dd><dt>Typed signature</dt><dd>'+e(record.typedName)+'</dd><dt>Signed at</dt><dd>'+e(record.signedAt)+' (UTC)</dd><dt>Terms document</dt><dd>'+e(doc.name)+' — Version '+e(doc.version)+(doc.sample?' (sample only)':'')+'</dd><dt>Document reference</dt><dd>'+e(doc.id)+'</dd><dt>Acknowledgement</dt><dd>'+e(record.consentText)+'</dd></dl><a download="'+e(doc.name)+'" href="'+e(doc.data)+'">Download the original terms PDF (exact version signed)</a></main></html>';
  saveBlob(new Blob([content],{type:"text/html;charset=utf-8"}),"LB-demo-acknowledgement-"+member+"-v"+doc.version+".html");
}
function signatureCard(doc,record,includeMember=false){
  const card=document.createElement("article");card.className="signed-card";
  const details=document.createElement("div"),title=document.createElement("h3");title.textContent=includeMember?memberLabel(record.member):doc.name;
  const version=document.createElement("p");version.textContent=(includeMember?doc.name+" · ":"")+termVersion(doc);
  const info=document.createElement("p");info.textContent=t("signedBy")+": "+record.typedName+" · "+signedAt(record.signedAt);
  const badge=document.createElement("span");badge.className="status-tag";badge.textContent=t("signed");
  details.append(title,version,info,badge);
  const actions=document.createElement("div");actions.className="document-actions";
  const original=button(t("downloadPdf"),"btn outline");original.onclick=()=>downloadPdf(doc);
  const receipt=button(t("downloadSigned"),"btn primary");receipt.onclick=()=>downloadSignedRecord(doc.id,record.member);
  actions.append(original,receipt);card.append(details,actions);return card;
}
let displayedTermsId=null;
function renderTerms(){
  if(!user||user==="staff")return;
  const db=termsStore(),doc=currentTerms(db),mine=recordForMember(db,user);
  if(displayedTermsId!==doc?.id){$("signatureForm").reset();displayedTermsId=doc?.id||null}
  $("termsInfo").textContent=termLabel(doc);$("downloadTerms").disabled=!doc;$("viewTerms").disabled=!doc;
  const signed=doc&&mine.some(r=>r.docId===doc.id);
  $("termsSignatureStatus").hidden=!doc;$("termsSignatureStatus").textContent=signed?t("signed"):t("notSigned");
  $("signSection").hidden=!doc||signed;
  const mount=$("signedRecords");mount.replaceChildren();
  if(!mine.length){const empty=document.createElement("p");empty.className="empty";empty.textContent=t("noSignedRecords");mount.append(empty)}
  for(const record of mine){
    const original=db.docs.find(d=>d.id===record.docId);
    if(validPdf(original))mount.append(signatureCard(original,record));
  }
}
$("viewTerms").onclick=()=>{if(user&&user!=="staff")viewPdf(currentTerms())};
$("downloadTerms").onclick=()=>{if(user&&user!=="staff")downloadPdf(currentTerms())};
$("signatureForm").onsubmit=e=>{
  e.preventDefault();if(!user||user==="staff")return;
  const name=$("signatureName").value,consent=$("signatureConsent").checked,id=displayedTermsId;
  if(!consent||!name.trim()){$("signatureNotice").textContent=t("signatureInvalid");return}
  askConfirm("signTerms",t("signatureConfirm")+" "+name.trim(),()=>{
    const result=saveSignature(id,name,consent);if(result==="signatureSaved")$("signatureForm").reset();
    renderTerms();$("signatureNotice").textContent=t(result);
  });
};
function renderStaffDocs(){
  if(user!=="staff")return;
  const db=termsStore(),doc=currentTerms(db);
  $("staffTermsInfo").textContent=termLabel(doc);$("staffViewTerms").disabled=!doc;$("staffDownloadTerms").disabled=!doc;
  $("sampleTerms").hidden=Boolean(doc);$("sampleNote").hidden=Boolean(doc);
  const mount=$("registrationRecords");mount.replaceChildren();
  for(const member of DEMO_USERS.filter(m=>m!=="staff")){
    const mine=recordForMember(db,member),active=doc&&mine.find(r=>r.docId===doc.id);
    const card=document.createElement("article");card.className="registration-card";
    const title=document.createElement("h4");title.textContent=memberLabel(member);
    const state=document.createElement("span");state.className="status-tag";state.textContent=!doc?t("termsPending"):active?t("signed"):t("notSigned");
    card.append(title,state);
    for(const record of mine){
      const original=db.docs.find(d=>d.id===record.docId);
      if(validPdf(original))card.append(signatureCard(original,record));
    }
    mount.append(card);
  }
}
$("staffViewTerms").onclick=()=>{if(user==="staff")viewPdf(currentTerms())};
$("staffDownloadTerms").onclick=()=>{if(user==="staff")downloadPdf(currentTerms())};
$("uploadTerms").onclick=async()=>{
  if(user!=="staff")return;
  const file=$("termsFile").files[0];if(!file||file.size>2*1024*1024||!file.name.toLowerCase().endsWith(".pdf")){$("uploadStatus").textContent=t("fileInvalid");return}
  const head=await file.slice(0,5).text();if(head!=="%PDF-"||user!=="staff"){$("uploadStatus").textContent=t("fileInvalid");return}
  const reader=new FileReader();reader.onload=()=>{
    if(user!=="staff")return;
    const encoded=String(reader.result).split(",")[1];const doc={name:file.name,data:"data:application/pdf;base64,"+encoded,sample:false};
    const result=storeTerms(doc);if(result==="uploadSuccess")$("termsFile").value="";
    $("uploadStatus").textContent=t(result);renderStaffDocs();
  };reader.onerror=()=>$("uploadStatus").textContent=t("saveFailed");reader.readAsDataURL(file)
};
function samplePdf(){
  // Small original PDF for testing only; official terms are still pending.
  const lines=["LB Live Better Community Gym","SAMPLE - NOT OFFICIAL TERMS","This document is for testing electronic acknowledgement.","Do not enter real member information.","Official terms and conditions have not been uploaded."];
  const stream="BT /F1 16 Tf 50 760 Td "+lines.map((line,i)=>(i?"0 -32 Td ":"")+"("+line+") Tj").join("\n")+" ET";
  const objects=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream"];
  let pdf="%PDF-1.4\n",offsets=[0];for(let i=0;i<objects.length;i++){offsets.push(pdf.length);pdf+=(i+1)+" 0 obj\n"+objects[i]+"\nendobj\n"}
  const xref=pdf.length;pdf+="xref\n0 "+offsets.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
  return {name:"LB-sample-terms-DEMO.pdf",data:"data:application/pdf;base64,"+btoa(pdf),sample:true};
}
$("sampleTerms").onclick=()=>{
  if(user!=="staff"||currentTerms())return;
  const result=storeTerms(samplePdf());$("uploadStatus").textContent=t(result);renderStaffDocs()
};
let lastClockState="";
function clockState(){
  const date=$("bookingDate").value||today();
  return JSON.stringify([today(),noShowTotal(user),TIMES.map(time=>elapsed(date,time)),TIMES.map(time=>elapsed($("staffBookDate").value||today(),time)),
    bookings().map(b=>[b.id,attendanceStatus(b),checkInOpen(b),elapsed(b.date,b.time),ended(b)])]);
}
function renderAll(){
  if(!user)return;
  updateNoShow();
  if(selectedTab==="book"){renderWeek();renderSlots()}
  else if(selectedTab==="bookings")renderMyBookings();
  else if(selectedTab==="admin")renderTerms();
  else if(user==="staff"&&selectedTab==="staffbook")staffBookingControls();
  else if(user==="staff"&&selectedTab==="staffbooked")renderBookedSessions();
  else if(user==="staff"&&selectedTab==="staffrecords")renderAttendance();
  else if(user==="staff"&&selectedTab==="staffdocs")renderStaffDocs();
  lastClockState=clockState();
}
function refreshClock(){
  if(!user||$("confirmDialog").open)return;
  // Refresh only when a session starts, ends, or check-in eligibility changes.
  if(clockState()!==lastClockState)renderAll();
}
setInterval(refreshClock,10000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshClock()});
window.addEventListener("storage",e=>{if(e.key===STORAGE_KEY||e.key===DOC_KEY)renderAll()});
function makeEnquiry(show=true){
  const loc=$("enquiryLocation").selectedOptions[0].textContent;const msg=$("enquiryMessage").value.trim();
  if(!msg)return;enquiryDraft=t("location")+": "+loc+"\n"+t("message")+": "+msg;
  $("enquiryDraft").value=enquiryDraft;if(show){$("enquiryResult").hidden=false;$("copyStatus").textContent="";$("enquiryDraft").focus()}
}
$("enquiryForm").onsubmit=e=>{e.preventDefault();makeEnquiry()};
$("copyEnquiry").onclick=async()=>{try{await navigator.clipboard.writeText(enquiryDraft);$("copyStatus").textContent=t("copied")}catch{$("enquiryDraft").select();$("copyStatus").textContent=t("copyFailed")}};
updateLanguage();
showPublicPanel(location.hash.slice(1),false);
try{const saved=sessionStorage.getItem("livebetter-demo-user");if(DEMO_USERS.includes(saved)){user=saved;showMember()}}catch{}
