/* eslint-disable */
import { decorateForm, validateField, validators, FIELD_KIND } from '../../utils/fields.js';
import { FEATURES } from "../../config/features.js";
import { toast } from '../../components/Toasts/toast.js';
import { FORM_KINDS } from '../../constant/forms.js';
import { $, $$, esc, fmtDate, ico } from '../../utils/helpers.js';
import { curBase, route } from '../../utils/router.js';
import { STORE, state } from '../../utils/state.js';
import LocalStorage from '../../config/LocalStorage.js';
import { confirmBox } from '../../utils/confirm.js';
import useServices from './hooks/useServices.js';
import { viewLogin } from '../Login/Login.js';
import { pagerHTML, ago } from '../Activity/Activity.js';

const _svc = useServices();

/**
 * Load the admin submissions feed from the API into state.ADMIN.
 */
export async function loadAdmin(){
  if(!LocalStorage.isAdmin()||state.ADMIN.loading)return;
  state.ADMIN.loading=true;
  state.ADMIN.err="";
  try{
    const rows=await _svc.getSubmissions({kind:state.ADMIN.tab==="all"?null:state.ADMIN.tab});
    rows.sort((a,b)=>(b.at||0)-(a.at||0));
    state.ADMIN.rows=rows;state.ADMIN.loaded=true;
  }catch(e){state.ADMIN.err="Could not load submissions. Try Refresh in a moment.";}
  state.ADMIN.loading=false;
  if(curBase()==="admin")paintAdmin();
}

/**
 * Rows of the admin submissions feed after the active search/filters.
 */
export function adminRows(){
  return state.ADMIN.rows||[];
}

/**
 * One-line human summary of a submission row for the admin list.
 * @param {object} r record
 */
export function summarize(r){const d=r.data||{};const pick={register:["company","country","goal","seeking"],login:["email","company"],edit:["company","goal","seeking"],search:["goal","intent","engine"],intro:["toName","message"],funding:["company","type","amount"],deal:["company","stageName","amount"],ad:["format","company","budget"],alerts:["email","topics"],newsletter:["email"],contact:["subject","message"]}[r.kind]||Object.keys(d).slice(0,3);return pick.map(k=>d[k]).filter(Boolean).map(v=>String(v)).join(" · ").slice(0,160);}


/* ── Pagination for every admin table ───────────────────────────────────
   Each .atbl-wrap table with more than ADM_PAGE rows is paged in the browser (the tables of the Activity tab
   are paged by the server and are skipped). Runs after every repaint of #adm_body; the page you are on is
   remembered per section and tab, and goes back to 1 when the number of rows changes (filter or search). */
const ADM_PAGE = 15;
const _admPg = {};
let _admObs = null;
/**
 * Add paging controls to the admin table.
 */
function admPaginate() {
  const body = $("#adm_body"); if (!body) return;
  body.querySelectorAll(".atbl-wrap").forEach((w, idx) => {
    if (w.dataset.pgd || w.hasAttribute("data-server-paged")) return;
    const tb = w.querySelector("table.atbl tbody"); if (!tb) return;
    const rows = [...tb.children].filter(r => r.tagName === "TR");
    w.dataset.pgd = "1";
    if (rows.length <= ADM_PAGE) return;
    const key = (state.ADMIN.section || "submissions") + "|" + (state.ADMIN.tab || "") + "|" + idx;
    const st = _admPg[key] || (_admPg[key] = { page: 1, n: rows.length });
    if (st.n !== rows.length) { st.page = 1; st.n = rows.length; }
    const pages = Math.ceil(rows.length / ADM_PAGE);
    const bar = document.createElement("nav"); bar.className = "pager"; bar.setAttribute("aria-label", "Pages"); bar.dataset.noTrack = "";
    w.after(bar);
    const paint = () => {
      st.page = Math.min(Math.max(st.page, 1), pages);
      rows.forEach((r, i) => { r.hidden = !(i >= (st.page - 1) * ADM_PAGE && i < st.page * ADM_PAGE); });
      const nums = []; for (let i = 1; i <= pages; i++) { if (i === 1 || i === pages || Math.abs(i - st.page) <= 1) nums.push(i); else if (nums[nums.length - 1] !== "…") nums.push("…"); }
      bar.innerHTML = `<span>Showing ${(st.page - 1) * ADM_PAGE + 1}-${Math.min(st.page * ADM_PAGE, rows.length)} of ${rows.length}</span><span class="pg"><button type="button" class="pgb" data-p="${st.page - 1}" ${st.page <= 1 ? "disabled" : ""} aria-label="Previous page">&larr;</button>${nums.map(n => n === "…" ? `<span class="gap">…</span>` : `<button type="button" class="pgb" data-p="${n}" ${n === st.page ? 'aria-current="page"' : ""}>${n}</button>`).join("")}<button type="button" class="pgb" data-p="${st.page + 1}" ${st.page >= pages ? "disabled" : ""} aria-label="Next page">&rarr;</button></span>`;
      bar.querySelectorAll("button[data-p]").forEach(b => b.onclick = () => { st.page = +b.dataset.p; paint(); });
    };
    paint();
  });
}
/**
 * Re-run the admin table paging whenever its content changes.
 */
function admWatch() {
  const body = $("#adm_body"); if (!body) return;
  if (_admObs) _admObs.disconnect();
  let q = 0;
  _admObs = new MutationObserver(() => { cancelAnimationFrame(q); q = requestAnimationFrame(admPaginate); });
  _admObs.observe(body, { childList: true, subtree: true });
  admPaginate();
}

/**
 * Render the admin page into the app container.
 * @param {HTMLElement} app mount node (#app)
 */
export function viewAdmin(app){
  if(!LocalStorage.isLoggedIn()){
    return viewLogin(app,undefined,{admin:true});
  }
  if(!LocalStorage.isAdmin()){
    app.innerHTML=`<section><div class="wrap narrow"><span class="kicker">Admin console</span><h1 class="page-h">Chamber admins only.</h1><div class="card" style="display:flex;gap:14px;align-items:flex-start"><span style="font-size:22px;color:var(--gold-text);display:inline-flex">${ico("lock")}</span><div><b>This area is restricted to chamber staff.</b><p class="muted" style="margin:6px 0 0">Contact the chamber if you believe you should have access.</p></div></div></div></section>`;return;
  }
  app.innerHTML=`
  <section><div class="wrap">
    <div class="top">
      <div><span class="kicker">Admin console</span><h1 class="page-h" style="margin-bottom:2px">Admin console.</h1><p class="muted">Members, funding and site content.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-sm" onclick="if(!state.ADMIN.section||state.ADMIN.section==='submissions'){admOverviewRefresh()}else{state.ADMIN.loaded=false;loadAdmin();paintAdmin()}">${ico("refresh")} Refresh</button></div>
    </div>
    <div class="toolbar" style="margin-bottom:0">
      <button class="fbtn adm-tab" data-s="submissions" aria-pressed="${state.ADMIN.section==='submissions'||!state.ADMIN.section}" onclick="admSection('submissions')">${ico("grid")} Overview</button>
      <button class="fbtn adm-tab" data-s="requests" aria-pressed="${state.ADMIN.section==='requests'}" onclick="admSection('requests')">${ico("shield")} Membership requests<span class="tab-n" id="admReqN" hidden></span></button>
      <button class="fbtn adm-tab" data-s="news" aria-pressed="${state.ADMIN.section==='news'}" onclick="admSection('news')">${ico("news")} News</button>
      ${FEATURES.ads?`<button class="fbtn adm-tab" data-s="adrequests" aria-pressed="${state.ADMIN.section==='adrequests'}" onclick="admSection('adrequests')">${ico("mega")} Ad Requests</button>`:""}
      ${FEATURES.ads?`<button class="fbtn adm-tab" data-s="adproducts" aria-pressed="${state.ADMIN.section==='adproducts'}" onclick="admSection('adproducts')">${ico("star")} Ad Products</button>`:""}
      <button class="fbtn adm-tab" data-s="content" aria-pressed="${state.ADMIN.section==='content'}" onclick="admSection('content')">${ico("grid")} Content</button>
      <button class="fbtn adm-tab" data-s="deals" aria-pressed="${state.ADMIN.section==='deals'}" onclick="admSection('deals')">${ico("briefcase")} Deals</button>
      <button class="fbtn adm-tab" data-s="funding" aria-pressed="${state.ADMIN.section==='funding'}" onclick="admSection('funding')">${ico("rocket")} Funding</button>
      <button class="fbtn adm-tab" data-s="members" aria-pressed="${state.ADMIN.section==='members'}" onclick="admSection('members')">${ico("users")} Members</button>
      <button class="fbtn adm-tab" data-s="users" aria-pressed="${state.ADMIN.section==='users'}" onclick="admSection('users')">${ico("user")} Users</button>
      <button class="fbtn adm-tab" data-s="activity" aria-pressed="${state.ADMIN.section==='activity'}" onclick="admSection('activity')">${ico("eye")} Activity</button>
      <button class="fbtn adm-tab" data-s="subscribers" aria-pressed="${state.ADMIN.section==='subscribers'}" onclick="admSection('subscribers')">${ico("bell")} Subscribers</button>
      <button class="fbtn adm-tab" data-s="contact" aria-pressed="${state.ADMIN.section==='contact'}" onclick="admSection('contact')">${ico("send")} Contact</button>
    </div>
    <div class="admreq-bar" id="admReqBar" hidden><span class="dotp"></span><b id="admReqTxt"></b><button class="btn btn-sm btn-primary" onclick="admSection('requests')">Review now</button></div>
    <div id="adm_body"></div>
  </div></section>`;
  updateAdmToolbar(state.ADMIN.section || 'submissions');
  refreshReqBadge();
  admWatch();
  if(!state.ADMIN.loaded)loadAdmin();
  paintAdmin();
}

/**
 * Show only the toolbar controls that belong to the current admin section.
 * @param {string} s value
 */
function updateAdmToolbar(s){
  $$(".adm-tab").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.s === s)));
}

/**
 * Switch the admin console to another section (members, news, deals...).
 * @param {string} s value
 */
export function admSection(s){
  if(!FEATURES.ads && (s==='adproducts'||s==='adrequests')) s='submissions';
  state.ADMIN.section = s;
  updateAdmToolbar(s);
  { const bar=$("#admReqBar"), n=$("#admReqN"); if(bar) bar.hidden = s==="requests" || !n || n.hidden; }
  if(s==='news') paintNewsAdmin();
  else if(s==='adproducts') paintAdProducts();
  else if(s==='adrequests') { _adReqLoaded=false; paintAdRequests(); }
  else if(s==='content') paintContent();
  else if(s==='deals') { _admDealsLoaded=false; paintAdminDeals(); }
  else if(s==='funding') { _admFundingLoaded=false; paintAdminFunding(); }
  else if(s==='requests') { paintAdminRequests(); }
  else if(s==='members') { _admMembersLoaded=false; paintAdminMembers(); }
  else if(s==='users') { _admUsersLoaded=false; paintAdminUsers(); }
  else if(s==='activity') { _admActUser=null; _admActPage=1; paintAdminActivity(); }
  else if(s==='subscribers') { _admSubsLoaded=false; paintAdminSubscribers(); }
  else if(s==='contact') { _admContactLoaded=false; paintAdminContact(); }
  else paintAdmin();
}

/**
 * Render the admin feed table for the current tab and filters.
 */
export function paintAdmin(){
  if(state.ADMIN.section==='news'){if($("#adm_body"))paintNewsAdmin();return;}
  if(state.ADMIN.section==='adproducts'){if($("#adm_body"))paintAdProducts();return;}
  if(state.ADMIN.section==='adrequests'){if($("#adm_body"))paintAdRequests();return;}
  if(state.ADMIN.section==='content'){if($("#adm_body"))paintContent();return;}
  if(state.ADMIN.section==='deals'){if($("#adm_body"))paintAdminDeals();return;}
  if(state.ADMIN.section==='funding'){if($("#adm_body"))paintAdminFunding();return;}
  if(state.ADMIN.section==='requests'){if($("#adm_body"))paintAdminRequests();return;}
  if(state.ADMIN.section==='members'){if($("#adm_body"))paintAdminMembers();return;}
  if(state.ADMIN.section==='users'){if($("#adm_body"))paintAdminUsers();return;}
  if(state.ADMIN.section==='activity'){if($("#adm_body"))paintAdminActivity();return;}
  if(state.ADMIN.section==='subscribers'){if($("#adm_body"))paintAdminSubscribers();return;}
  if(state.ADMIN.section==='contact'){if($("#adm_body"))paintAdminContact();return;}
  paintAdminOverview();
}

let _ovBusy=false;
/**
 * Reload the overview lists.
 */
export async function admOverviewRefresh(){
  if(_ovBusy)return;
  const btn=$(".ov-tools .icon-btn");if(btn)btn.classList.add("ov-spin");
  _ovBusy=true;
  try{
    const [m,f]=await Promise.all([_svc.getMembers({limit:200}),_svc.getAdminFunding({limit:200})]);
    _admMembers=m||[];_admFunding=f||[];_admMembersLoaded=true;_admFundingLoaded=true;
  }finally{_ovBusy=false;}
  if(!state.ADMIN.section||state.ADMIN.section==='submissions')paintAdminOverview();
}
/**
 * Overview: how many members there are with their details, and the funding listings.
 */
export async function paintAdminOverview(){
  const body=$("#adm_body");if(!body)return;
  if(!_admMembersLoaded||!_admFundingLoaded){
    if(_ovBusy)return;
    _ovBusy=true;
    body.innerHTML=`<div class="thinking" role="status" style="margin-top:16px"><div class="radar"><svg viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="20" stroke="var(--line)" stroke-width="2"/><path d="M22 2 a20 20 0 0 1 20 20" stroke="var(--blue-bright)" stroke-width="2.5" stroke-linecap="round"/></svg></div><div><b>Loading…</b></div></div>`;
    try{
      const [m,f]=await Promise.all([_admMembersLoaded?_admMembers:_svc.getMembers({limit:200}),_admFundingLoaded?_admFunding:_svc.getAdminFunding({limit:200})]);
      _admMembers=m||[];_admMembersLoaded=true;_admFunding=f||[];_admFundingLoaded=true;
    }finally{_ovBusy=false;}
  }
  if(state.ADMIN.section&&state.ADMIN.section!=='submissions')return;
  const ms=_admMembers,fs=_admFunding;
  const mine=m=>fs.filter(f=>[m._id,m.user_id,m.owner_user_id].filter(Boolean).some(id=>String(id)===String(f.member_id)||String(id)===String(f.owner_user_id)));
  const init=n=>String(n||"?").trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase();
  body.innerHTML=`
    <div class="ov-card">
      <div class="ov-head">
        <div><h2>Users</h2><p class="muted">Everyone registered on the platform and the funding they have listed.</p></div>
        <div class="ov-tools"><span class="ov-total" title="Total users"><b>${ms.length}</b> total user${ms.length===1?"":"s"}</span><button class="icon-btn" onclick="admOverviewRefresh()" aria-label="Refresh" title="Refresh">${ico("refresh")}</button></div>
      </div>
      ${ms.length?`<div class="atbl-wrap ov-wrap"><table class="atbl ov-tbl"><thead><tr><th>User</th><th>Contact</th><th>Sector</th><th>Membership</th><th>Status</th><th>Funding</th></tr></thead><tbody>${ms.map((m,i)=>{const n=mine(m).length;return `<tr><td><div class="ov-user"><span class="ov-av">${esc(init(m.company_name))}</span><div><b>${esc(m.company_name||"")}</b><div class="muted">${esc(m.country_name||"")}</div></div></div></td><td class="ov-contact">${esc(m.contact_person||"")}${m.email?`<div class="muted" style="user-select:all">${esc(m.email)}</div>`:""}${m.phone?`<div class="muted">${esc(m.phone)}</div>`:""}</td><td class="muted">${esc(m.sector||"")}</td><td><span class="tag plain">${esc(m.tier||"")}</span></td><td><span class="tag">${esc(m.status||"")}</span></td><td>${n?`<button class="ov-fbtn" onclick="admUserFunding(${i})">${ico("eye")}View · ${n} listing${n===1?"":"s"}</button>`:`<span class="muted">None</span>`}</td></tr>`;}).join("")}</tbody></table></div>`:`<div class="empty" style="margin:16px">${ico("users")} No users yet.</div>`}
    </div>`;
}

/**
 * Open a popup listing every funding listing one user has posted, one row per listing.
 * @param {number} i index of the user in the overview list
 */
export function admUserFunding(i){
  const m=_admMembers[i];if(!m)return;
  const list=_admFunding.filter(f=>[m._id,m.user_id,m.owner_user_id].filter(Boolean).some(id=>String(id)===String(f.member_id)||String(id)===String(f.owner_user_id)));
  const old=$("#ovFundOv");if(old)old.remove();
  const ov=document.createElement("div");ov.className="fe-ov";ov.id="ovFundOv";
  ov.innerHTML=`<div class="fe-card ov-modal" role="dialog" aria-modal="true" aria-label="Funding listings">
    <div class="fe-head"><div><h2>Funding listings</h2><p class="muted" style="margin:2px 0 0;font-size:13.5px">${esc(m.company_name||"")} · ${list.length} listing${list.length===1?"":"s"}</p></div><button type="button" class="fe-x" aria-label="Close">×</button></div>
    <div class="ov-rows">${list.map(f=>`<div class="ov-row">
      <div class="ov-r-main"><b>${esc(f.company||f.company_name||"")}</b><span class="tag">${esc(f.type||"")}</span><span class="tag">${esc(f.status||"")}</span></div>
      <div class="ov-r-grid"><div><span class="muted">Amount</span><b>${esc(f.amount||"Undisclosed")}</b></div><div><span class="muted">Sector</span><b>${esc(f.sector||"")}</b></div><div><span class="muted">Listed on</span><b>${esc(fmtDate(f.createdAt))}</b></div></div>
      ${f.description?`<p class="ov-r-desc">${esc(f.description)}</p>`:""}
    </div>`).join("")}</div></div>`;
  document.body.appendChild(ov);document.body.style.overflow="hidden";
  const close=()=>{ov.remove();document.body.style.overflow="";document.removeEventListener("keydown",key);};
  const key=e=>{if(e.key==="Escape")close();};
  document.addEventListener("keydown",key);
  ov.onclick=e=>{if(e.target===ov)close();};
  ov.querySelector(".fe-x").onclick=close;
}

/**
 * HTML of the detail panel for one submission row.
 * @param {object} r record
 */
export function adminDetail(r){
  const k=FORM_KINDS[r.kind]||{label:r.kind,ic:"file"};const d=r.data||{};
  const label=s=>s.replace(/_/g," ").replace(/([a-z])([A-Z])/g,"$1 $2");
  return `<div class="drawer"><div class="top" style="align-items:center"><span class="tag">${ico(k.ic)}${esc(k.label)}</span><button class="icon-btn" style="width:34px;height:34px" onclick="state.ADMIN.sel=null;paintAdmin()" aria-label="Close details">${ico("x")}</button></div>
    <h3 style="margin:12px 0 2px;font-size:19px">${esc((r.who&&r.who.name)||"Unnamed visitor")}</h3>
    <div class="muted">${esc(fmtDate(r.at))}</div>
    <dl class="kv">
      ${r.who&&r.who.company?`<dt>Company</dt><dd>${esc(r.who.company)}</dd>`:""}
      ${r.who&&r.who.email?`<dt>Email</dt><dd style="user-select:all">${esc(r.who.email)}</dd>`:""}
      ${Object.entries(d).filter(([kk])=>kk!=="fid"&&kk!=="to"&&kk!=="stage").map(([kk,v])=>`<dt>${esc(label(kk))}</dt><dd>${esc(typeof v==="object"?JSON.stringify(v):String(v))}</dd>`).join("")}
      <dt>Account</dt><dd>${String(r.uid).startsWith("sample-")?"Sample data":r.uid==="this-device"?"This device":esc(state.ADMIN.names[r.uid]||"Signed-in viewer")}</dd>
    </dl></div>`;
}

/**
 * Select an admin feed tab and redraw.
 * @param {string} k key
 */
export function admTab(k){state.ADMIN.tab=k;state.ADMIN.sel=null;paintAdmin();}

/**
 * Download the current admin feed as a CSV file.
 */
export async function exportCSV(){
  await _svc.exportSubmissionsCSV();
}


/* ── News management ─────────────────────────────────────────────────── */

const NEWS_CATS = ["Policy Brief","Investor Update","Trade Alert","Market Report","Opportunity","General"];

let _newsArticles = [];
let _newsEditing = null; // null=list, "new"=new form, article._id=edit form

/**
 * Load (if needed) and draw the news admin section.
 */
export async function paintNewsAdmin() {
  const body = $("#adm_body"); if (!body) return;
  body.innerHTML = `<div class="thinking" role="status" style="margin-top:16px"><div class="radar"><svg viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="20" stroke="var(--line)" stroke-width="2"/><path d="M22 2 a20 20 0 0 1 20 20" stroke="var(--blue-bright)" stroke-width="2.5" stroke-linecap="round"/></svg></div><div><b>Loading articles…</b></div></div>`;
  _newsArticles = await _svc.getNews();
  _newsEditing = null;
  if (state.ADMIN.section !== 'news') return;
  renderNewsSection();
}

/**
 * Draw the news section UI from cached data.
 */
function renderNewsSection() {
  const body = $("#adm_body"); if (!body) return;
  if (_newsEditing !== null) { renderNewsForm(); return; }
  const list = _newsArticles;
  body.innerHTML = `
    <div class="top" style="margin-top:16px">
      <div><b>${list.length}</b> article${list.length===1?"":"s"}</div>
      <button class="btn btn-sm btn-primary" onclick="newsNew()">${ico("rocket")} New article</button>
    </div>
    ${list.length ? `<div class="atbl-wrap"><table class="atbl"><thead><tr><th>Title</th><th>Category</th><th>Date</th><th></th></tr></thead><tbody>
      ${list.map(a => `<tr>
        <td><b>${esc(a.title)}</b><div class="muted" style="font-size:12px">${esc(a.excerpt||"").slice(0,80)}</div></td>
        <td><span class="tag">${esc(a.category||"")}</span></td>
        <td class="muted" style="white-space:nowrap">${esc(fmtDate(a.published_at||a.createdAt))}</td>
        <td style="white-space:nowrap;display:flex;gap:6px">
          <button class="btn btn-sm" onclick="newsView('${esc(a._id)}')">${ico("eye")} View</button>
          <button class="btn btn-sm" onclick="newsEdit('${esc(a._id)}')">${ico("edit")} Edit</button>
          <button class="btn btn-sm" style="color:var(--red,#e55)" onclick="newsDel('${esc(a._id)}')">${ico("trash")} Delete</button>
        </td>
      </tr>`).join("")}
    </tbody></table></div>`
    : `<div class="empty" style="margin-top:24px">${ico("news")} No articles yet. Click "New article" to publish the first one.</div>`}`;
}

/**
 * Draw the news form UI from cached data.
 */
function renderNewsForm() {
  const body = $("#adm_body"); if (!body) return;
  const a = _newsEditing === "new" ? {} : (_newsArticles.find(x => x._id === _newsEditing) || {});
  const isNew = _newsEditing === "new";
  body.innerHTML = `
    <div class="top" style="margin-top:16px">
      <button class="btn btn-sm" onclick="newsCancel()">${ico("arrow")} Back to list</button>
      <h2 style="font-size:18px;margin:0">${isNew ? "New article" : "Edit article"}</h2>
    </div>
    <form class="card" id="newsForm" novalidate style="margin-top:16px;display:flex;flex-direction:column;gap:14px">
      <div class="form-grid">
        <div class="field full"><label for="nf_title">${ico("file")} Title <span class="req">*</span></label><input id="nf_title" value="${esc(a.title||"")}" placeholder="Article headline"></div>
        <div class="field"><label for="nf_cat">${ico("grid")} Category <span class="req">*</span></label><select id="nf_cat">${NEWS_CATS.map(c=>`<option ${(a.category||""===c)?"selected":""}>${esc(c)}</option>`).join("")}</select></div>
        <div class="field">
          <label>${ico("image")} Article image <span class="muted" style="font-weight:400">(optional)</span></label>
          ${a.image_url ? `<div id="nf_img_prev" style="margin-bottom:8px"><img src="${esc(a.image_url)}" style="max-width:100%;max-height:140px;border-radius:8px;object-fit:cover"><br><button type="button" class="btn btn-sm" style="margin-top:6px;color:var(--red,#e55)" onclick="newsImgClear()">× Remove image</button></div>` : `<div id="nf_img_prev" style="display:none"></div>`}
          <label for="nf_img_file" id="nf_img_drop" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;border:2px dashed var(--line);border-radius:10px;padding:16px 12px;cursor:pointer;text-align:center;${a.image_url?"display:none":""}">
            <span style="color:var(--blue-text);font-size:22px;display:inline-flex">${ico("image")}</span>
            <span style="font-size:13px;color:var(--text-soft)">Click to upload, or drag an image here</span>
            <span style="font-size:11px;color:var(--text-muted)">JPG, PNG or WebP</span>
          </label>
          <input type="file" id="nf_img_file" accept="image/*" style="display:none">
          <div id="nf_img_status" style="font-size:12px;color:var(--text-soft);margin-top:4px"></div>
        </div>
      </div>
      <div class="field full"><label for="nf_excerpt">${ico("file")} Excerpt / summary</label><textarea id="nf_excerpt" rows="2" maxlength="400" placeholder="1–2 sentence summary shown in the list…">${esc(a.excerpt||"")}</textarea></div>
      <div class="field full"><label for="nf_body">${ico("news")} Full article body</label><textarea id="nf_body" rows="10" placeholder="Full article text…">${esc(a.body||a.content||"")}</textarea></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn btn-primary" id="nf_save" type="submit">${ico("rocket")} ${isNew?"Publish article":"Save changes"}</button>
        <button class="btn" type="button" onclick="newsCancel()">Cancel</button>
      </div>
    </form>`;

  let _newsImgUrl = a.image_url || null;
  let _newsImgUploading = false;

  window.newsImgClear = () => {
    _newsImgUrl = null;
    const prev = $("#nf_img_prev"); if (prev) { prev.style.display = "none"; prev.innerHTML = ""; }
    const drop = $("#nf_img_drop"); if (drop) drop.style.display = "flex";
  };

  const imgFile = $("#nf_img_file");
  const imgDrop = $("#nf_img_drop");
  if (imgDrop) imgDrop.onclick = () => imgFile && imgFile.click();
  if (imgFile) imgFile.onchange = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    const status = $("#nf_img_status");
    const btn = $("#nf_save");
    if (status) status.textContent = "Uploading…";
    if (btn) { btn.disabled = true; }
    _newsImgUploading = true;
    const url = await _svc.uploadImage(file);
    _newsImgUploading = false;
    if (btn) btn.disabled = false;
    if (url) {
      _newsImgUrl = url;
      const prev = $("#nf_img_prev");
      if (prev) { prev.style.display = ""; prev.innerHTML = `<img src="${esc(url)}" style="max-width:100%;max-height:140px;border-radius:8px;object-fit:cover"><br><button type="button" class="btn btn-sm" style="margin-top:6px;color:var(--red,#e55)" onclick="newsImgClear()">× Remove image</button>`; }
      if (imgDrop) imgDrop.style.display = "none";
      if (status) status.textContent = "";
    } else {
      if (status) status.textContent = "Upload failed. Try again.";
      e.target.value = "";
    }
  };

  // Colour-coding + validation (SOP): red = required, green = optional.
  const newsSpec = decorateForm({
    nf_title: { kind: FIELD_KIND.MANDATORY, msg: "Enter a title" },
    nf_cat: { kind: FIELD_KIND.MANDATORY },
    nf_excerpt: { kind: FIELD_KIND.OPTIONAL },
    nf_body: { kind: FIELD_KIND.OPTIONAL },
  });
  $("#newsForm").onsubmit = async (e) => {
    e.preventDefault();
    if (!newsSpec.validate()) { toast("Required", "Title and category are required.", false); return; }
    if (_newsImgUploading) { toast("Please wait", "Image is still uploading…", false); return; }
    const title = $("#nf_title").value.trim();
    const category = $("#nf_cat").value;
    if (!title || !category) { toast("Required", "Title and category are required.", false); return; }
    const btn = $("#nf_save"); btn.disabled = true; btn.textContent = "Saving…";
    const payload = {
      title, category,
      excerpt: $("#nf_excerpt").value.trim(),
      body: $("#nf_body").value.trim(),
      image_url: _newsImgUrl || null,
      status: "published",
      published_at: Date.now(),
    };
    let ok;
    if (isNew) ok = await _svc.createNews(payload);
    else ok = await _svc.updateNews(a._id, payload);
    if (ok) { _newsArticles = await _svc.getNews(); _newsEditing = null; renderNewsSection(); }
    else { btn.disabled = false; btn.innerHTML = `${ico("rocket")} ${isNew?"Publish article":"Save changes"}`; }
  };
}

/**
 * Open the blank news form.
 */
export function newsNew() { _newsEditing = "new"; renderNewsForm(); }
/**
 * Open the news form for an existing record.
 * @param {string} id record id
 */
export function newsEdit(id) { _newsEditing = id; renderNewsForm(); }
/**
 * Close the news form without saving.
 */
export function newsCancel() { _newsEditing = null; renderNewsSection(); }
/**
 * Delete a news record (the API call asks the admin to confirm first).
 * @param {string} id record id
 */
export async function newsDel(id) {
  if (!(await confirmBox({ title: "Delete this article?", message: "This cannot be undone.", confirmText: "Delete" }))) return;
  const ok = await _svc.deleteNews(id);
  if (ok) { _newsArticles = _newsArticles.filter(a => a._id !== id); renderNewsSection(); }
}

/* ── Ad Requests management ──────────────────────────────────────────── */

const AD_REQ_STATUSES = ["new", "contacted", "booked"];
const AD_REQ_STATUS_COLOR = { new: "color:var(--blue-text)", contacted: "color:var(--gold-text)", booked: "color:var(--green-text)" };
let _adRequests = [];
let _adReqFilter = "all";
let _adReqLoaded = false;
let _adReqLoading = false;

/**
 * Load (if needed) and draw the ad requests section.
 * @param {boolean} [forceReload] refetch instead of using cache
 */
export async function paintAdRequests(forceReload = false) {
  const body = $("#adm_body"); if (!body) return;
  if (_adReqLoading) return;
  if (!_adReqLoaded || forceReload) {
    _adReqLoading = true;
    body.innerHTML = `<div class="thinking" role="status" style="margin-top:16px"><div class="radar"><svg viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="20" stroke="var(--line)" stroke-width="2"/><path d="M22 2 a20 20 0 0 1 20 20" stroke="var(--blue-bright)" stroke-width="2.5" stroke-linecap="round"/></svg></div><div><b>Loading ad requests…</b></div></div>`;
    _adRequests = await _svc.getAdRequests({ limit: 200 });
    _adReqLoaded = true;
    _adReqLoading = false;
  }
  if (state.ADMIN.section !== 'adrequests') return;
  renderAdRequests();
}

/**
 * Draw the ad requests UI from cached data.
 */
function renderAdRequests() {
  const body = $("#adm_body"); if (!body) return;
  const counts = { all: _adRequests.length };
  AD_REQ_STATUSES.forEach(s => counts[s] = _adRequests.filter(r => r.status === s).length);
  const list = _adReqFilter === "all" ? _adRequests : _adRequests.filter(r => r.status === _adReqFilter);

  body.innerHTML = `
    <div class="astat" style="margin-top:16px">
      <button class="kpi" aria-pressed="${_adReqFilter==='all'}" onclick="adReqFilter('all')"><span class="ki">${ico("mega")}</span><div><div class="n">${counts.all}</div><div class="l">All requests</div></div></button>
      <button class="kpi" aria-pressed="${_adReqFilter==='new'}" onclick="adReqFilter('new')"><span class="ki" style="background:var(--blue-soft,#e8f0fe);color:var(--blue-text)">${ico("inbox")}</span><div><div class="n">${counts.new||0}</div><div class="l">New</div></div></button>
      <button class="kpi" aria-pressed="${_adReqFilter==='contacted'}" onclick="adReqFilter('contacted')"><span class="ki" style="background:var(--gold-soft);color:var(--gold-text)">${ico("send")}</span><div><div class="n">${counts.contacted||0}</div><div class="l">Contacted</div></div></button>
      <button class="kpi" aria-pressed="${_adReqFilter==='booked'}" onclick="adReqFilter('booked')"><span class="ki" style="background:var(--green-soft);color:var(--green-text)">${ico("check")}</span><div><div class="n">${counts.booked||0}</div><div class="l">Booked</div></div></button>
    </div>
    ${list.length ? `<div class="atbl-wrap" style="margin-top:12px"><table class="atbl"><thead><tr><th>Date</th><th>Company</th><th>Email</th><th>Format</th><th>Budget</th><th>Sector</th><th>Message</th><th>Status</th></tr></thead><tbody>
      ${list.map(r => `<tr>
        <td class="muted" style="white-space:nowrap;font-size:12px">${esc(fmtDate(r.createdAt))}</td>
        <td><b>${esc(r.company)}</b></td>
        <td style="user-select:all;font-size:13px">${esc(r.email)}</td>
        <td><span class="tag">${esc(r.format)}</span></td>
        <td class="muted">${esc(r.budget || "—")}</td>
        <td class="muted">${esc(r.target_sector || "Any")}</td>
        <td class="muted" style="font-size:13px;max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${esc(r.message || "")}">${esc(r.message || "—")}</td>
        <td>
          <select class="adreq-status" data-id="${esc(r._id)}" style="font-size:13px;padding:4px 8px;border-radius:6px;border:1px solid var(--line);background:var(--surface);${AD_REQ_STATUS_COLOR[r.status]||""}">
            ${AD_REQ_STATUSES.map(s => `<option value="${s}" ${r.status===s?"selected":""}>${s.charAt(0).toUpperCase()+s.slice(1)}</option>`).join("")}
          </select>
        </td>
      </tr>`).join("")}
    </tbody></table></div>`
    : `<div class="empty" style="margin-top:24px">${ico("mega")} No ad requests ${_adReqFilter !== "all" ? `with status "${_adReqFilter}"` : "yet"}.</div>`}`;

  $$(".adreq-status").forEach(sel => {
    sel.onchange = async (e) => {
      const id = sel.dataset.id;
      const status = sel.value;
      const ok = await _svc.updateAdRequestStatus(id, status);
      if (ok) {
        const req = _adRequests.find(r => r._id === id);
        if (req) req.status = status;
        sel.style.cssText = `font-size:13px;padding:4px 8px;border-radius:6px;border:1px solid var(--line);background:var(--surface);${AD_REQ_STATUS_COLOR[status]||""}`;
        renderAdRequests();
      }
    };
  });
}

/**
 * Filter the ad req list by the chosen value and redraw.
 * @param {string} f filter value
 */
export function adReqFilter(f) { _adReqFilter = f; renderAdRequests(); }

/* ── Ad Products management ──────────────────────────────────────────── */

const AD_PERIODS = ["month", "issue"];
let _adProducts = [];
let _adpEditing = null; // null=list, "new"=new, id=edit

/**
 * Load (if needed) and draw the ad products section.
 */
export async function paintAdProducts() {
  const body = $("#adm_body"); if (!body) return;
  body.innerHTML = `<div class="thinking" role="status" style="margin-top:16px"><div class="radar"><svg viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="20" stroke="var(--line)" stroke-width="2"/><path d="M22 2 a20 20 0 0 1 20 20" stroke="var(--blue-bright)" stroke-width="2.5" stroke-linecap="round"/></svg></div><div><b>Loading ad products…</b></div></div>`;
  _adProducts = await _svc.getAdProducts();
  _adpEditing = null;
  if (state.ADMIN.section !== 'adproducts') return;
  renderAdProducts();
}

/**
 * Draw the ad products UI from cached data.
 */
function renderAdProducts() {
  const body = $("#adm_body"); if (!body) return;
  if (_adpEditing !== null) { renderAdProductForm(); return; }
  body.innerHTML = `
    <div class="top" style="margin-top:16px">
      <div><b>${_adProducts.length}</b> ad product${_adProducts.length === 1 ? "" : "s"} · shown on the Advertise page as pricing cards</div>
      <button class="btn btn-sm btn-primary" onclick="adpNew()">${ico("rocket")} New product</button>
    </div>
    ${_adProducts.length ? `<div class="atbl-wrap"><table class="atbl"><thead><tr><th>Name</th><th>Description</th><th>Price</th><th>Period</th><th>Active</th><th></th></tr></thead><tbody>
      ${_adProducts.map(p => `<tr>
        <td><b>${esc(p.name)}</b></td>
        <td class="muted" style="font-size:13px">${esc(p.description || "")}</td>
        <td><b>USD ${Number(p.price_usd).toLocaleString("en-US")}</b></td>
        <td class="muted">/ ${esc(p.period || "month")}</td>
        <td><span class="tag ${p.active !== false ? "plain" : ""}" style="${p.active !== false ? "color:var(--green-text)" : "color:var(--red,#e55)"}">${p.active !== false ? "Active" : "Inactive"}</span></td>
        <td style="white-space:nowrap;display:flex;gap:6px">
          <button class="btn btn-sm" onclick="adpEdit('${esc(p._id)}')">${ico("edit")} Edit</button>
          <button class="btn btn-sm" style="color:var(--red,#e55)" onclick="adpDel('${esc(p._id)}')">${ico("trash")} Delete</button>
        </td>
      </tr>`).join("")}
    </tbody></table></div>`
    : `<div class="empty" style="margin-top:24px">${ico("star")} No ad products yet. Add one to populate the Advertise page pricing section.</div>`}`;
}

/**
 * Draw the ad product form UI from cached data.
 */
function renderAdProductForm() {
  const body = $("#adm_body"); if (!body) return;
  const p = _adpEditing === "new" ? {} : (_adProducts.find(x => x._id === _adpEditing) || {});
  const isNew = _adpEditing === "new";
  body.innerHTML = `
    <div class="top" style="margin-top:16px">
      <button class="btn btn-sm" onclick="adpCancel()">${ico("arrow")} Back to list</button>
      <h2 style="font-size:18px;margin:0">${isNew ? "New ad product" : "Edit ad product"}</h2>
    </div>
    <form class="card" id="adpForm" novalidate style="margin-top:16px;display:flex;flex-direction:column;gap:14px">
      <div class="form-grid">
        <div class="field full"><label for="ap_name">${ico("star")} Name <span class="req">*</span></label>
          <input id="ap_name" value="${esc(p.name || "")}" placeholder="e.g. Leaderboard banner">
        </div>
        <div class="field full"><label for="ap_desc">${ico("file")} Description</label>
          <input id="ap_desc" value="${esc(p.description || "")}" placeholder="e.g. Top of Directory & Search">
        </div>
        <div class="field"><label for="ap_price">${ico("coins")} Price (USD) <span class="req">*</span></label>
          <input id="ap_price" type="number" min="0" step="1" value="${p.price_usd ?? ""}">
        </div>
        <div class="field"><label for="ap_period">${ico("calendar")} Billing period</label>
          <select id="ap_period">${AD_PERIODS.map(per => `<option value="${per}" ${(p.period || "month") === per ? "selected" : ""}>${per}</option>`).join("")}</select>
        </div>
        <div class="field"><label style="display:flex;gap:8px;align-items:center;cursor:pointer">
          <input type="checkbox" id="ap_active" style="width:18px;height:18px" ${p.active !== false ? "checked" : ""}> Active (shown on Advertise page)
        </label></div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn btn-primary" id="ap_save" type="submit">${ico("rocket")} ${isNew ? "Create product" : "Save changes"}</button>
        <button class="btn" type="button" onclick="adpCancel()">Cancel</button>
      </div>
    </form>`;
  const adpSpec = decorateForm({
    ap_name: { kind: FIELD_KIND.MANDATORY, msg: "Enter a name" },
    ap_price: { kind: FIELD_KIND.MANDATORY, rule: (v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0, msg: "Enter a price of 0 or more" },
    ap_desc: { kind: FIELD_KIND.OPTIONAL },
    ap_period: { kind: FIELD_KIND.OPTIONAL },
  });
  $("#adpForm").onsubmit = async (e) => {
    e.preventDefault();
    if (!adpSpec.validate()) { toast("Required", "Name and price are required.", false); return; }
    const name = $("#ap_name").value.trim();
    const price_usd = parseFloat($("#ap_price").value);
    if (!name || isNaN(price_usd)) { toast("Required", "Name and price are required.", false); return; }
    const btn = $("#ap_save"); btn.disabled = true; btn.textContent = "Saving…";
    const payload = {
      name,
      description: $("#ap_desc").value.trim() || null,
      price_usd,
      period: $("#ap_period").value,
      active: $("#ap_active").checked,
    };
    let ok;
    if (isNew) ok = await _svc.createAdProduct(payload);
    else ok = await _svc.updateAdProduct(p._id, payload);
    if (ok) { _adProducts = await _svc.getAdProducts(); _adpEditing = null; renderAdProducts(); }
    else { btn.disabled = false; btn.innerHTML = `${ico("rocket")} ${isNew ? "Create product" : "Save changes"}`; }
  };
}

/**
 * Open the blank adp form.
 */
export function adpNew() { _adpEditing = "new"; renderAdProductForm(); }
/**
 * Open the adp form for an existing record.
 * @param {string} id record id
 */
export function adpEdit(id) { _adpEditing = id; renderAdProductForm(); }
/**
 * Close the adp form without saving.
 */
export function adpCancel() { _adpEditing = null; renderAdProducts(); }
/**
 * Delete a adp record (the API call asks the admin to confirm first).
 * @param {string} id record id
 */
export async function adpDel(id) {
  if (!(await confirmBox({ title: "Delete this ad product?", message: "It will no longer appear on the Advertise page.", confirmText: "Delete" }))) return;
  const ok = await _svc.deleteAdProduct(id);
  if (ok) { _adProducts = _adProducts.filter(p => p._id !== id); renderAdProducts(); }
}

/* ── Admin Deals ─────────────────────────────────────────────────────── */

const DEAL_STAGE_NAMES = ["Interest Sent","Data Room","Intro Call","Due Diligence","Term Sheet","Closed"];
let _admDeals = [];
let _admDealsLoaded = false;
let _admDealsLoading = false;
let _admDealsStageFilter = "";

/**
 * Load (if needed) and draw the admin deals section.
 */
export async function paintAdminDeals() {
  const body = $("#adm_body"); if (!body) return;
  if (_admDealsLoading) return;
  if (!_admDealsLoaded) {
    _admDealsLoading = true;
    body.innerHTML = `<div class="thinking" role="status" style="margin-top:16px"><div class="radar"><svg viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="20" stroke="var(--line)" stroke-width="2"/><path d="M22 2 a20 20 0 0 1 20 20" stroke="var(--blue-bright)" stroke-width="2.5" stroke-linecap="round"/></svg></div><div><b>Loading deals…</b></div></div>`;
    _admDeals = await _svc.getAdminDeals({ limit: 200 });
    _admDealsLoaded = true;
    _admDealsLoading = false;
  }
  if (state.ADMIN.section !== 'deals') return;
  renderAdminDeals();
}

/**
 * Draw the admin deals UI from cached data. Read-only: owners and investors move their own deals.
 */
function renderAdminDeals() {
  const body = $("#adm_body"); if (!body) return;
  const list = _admDealsStageFilter === "" ? _admDeals : _admDeals.filter(d => d.stage === Number(_admDealsStageFilter));
  const ans = { pending: "Waiting", accepted: "Accepted", declined: "Declined" };
  const party = (p) => p && (p.company || p.contact || p.email)
    ? `<b>${esc(p.company || p.contact || "")}</b><div class="muted" style="font-size:12px">${esc([p.company ? p.contact : "", p.email].filter(Boolean).join(" · "))}</div>`
    : `<span class="muted">—</span>`;

  body.innerHTML = `
    <div class="ov-card">
      <div class="ov-head">
        <div><h2>Deals</h2><p class="muted">Every investor interest in a funding listing. Owners and investors move their own deals; this page is for monitoring.</p></div>
        <div class="ov-tools">
          <select id="adm_deal_stage" aria-label="Filter by stage" onchange="admDealsFilter(this.value)">
            <option value="">All stages</option>${DEAL_STAGE_NAMES.map((n, i) => `<option value="${i}" ${_admDealsStageFilter === String(i) ? "selected" : ""}>${i} · ${n}</option>`).join("")}
          </select>
          <span class="ov-total"><b>${list.length}</b> deal${list.length === 1 ? "" : "s"}</span>
          <button class="icon-btn" onclick="admDealsRefresh()" aria-label="Refresh" title="Refresh">${ico("refresh")}</button>
        </div>
      </div>
      ${list.length ? `<div class="atbl-wrap ov-wrap"><table class="atbl ov-tbl"><thead><tr><th>Listing</th><th>Owner</th><th>Investor</th><th>Stage</th><th>Owner's answer</th><th>Created</th><th></th></tr></thead><tbody>
        ${list.map((d, i) => {
          const l = d.funding_listing_id || d.listing || {};
          const stage = d.stage ?? 0;
          return `<tr>
            <td><b>${esc(l.company || "—")}</b><div class="muted" style="font-size:12px">${esc([l.type, l.amount].filter(Boolean).join(" · "))}</div></td>
            <td>${party(d.owner)}</td>
            <td>${party(d.investor || { email: d.user_id && d.user_id.email })}</td>
            <td><span class="tag">${esc(DEAL_STAGE_NAMES[stage] || stage)}</span></td>
            <td><span class="tag plain">${esc(ans[d.response] || "Waiting")}</span></td>
            <td class="muted" style="white-space:nowrap;font-size:12.5px">${esc(fmtDate(d.createdAt))}</td>
            <td><button class="ov-fbtn" onclick="admDealView(${_admDeals.indexOf(d)})">${ico("eye")}View</button></td>
          </tr>`;
        }).join("")}
      </tbody></table></div>`
      : `<div class="empty" style="margin:16px">${ico("briefcase")} No deals ${_admDealsStageFilter !== "" ? "at this stage" : "yet"}.</div>`}
    </div>`;
}

/**
 * Reload the deals in the background and redraw without a loading screen.
 */
export async function admDealsRefresh() {
  const btn = $(".ov-tools .icon-btn"); if (btn) btn.classList.add("ov-spin");
  _admDeals = (await _svc.getAdminDeals({ limit: 200 })) || [];
  _admDealsLoaded = true;
  if (state.ADMIN.section === 'deals') renderAdminDeals();
}

/**
 * Open a popup with the full picture of one deal: listing, both parties and the stage history.
 * @param {number} i index in the loaded deals
 */
export function admDealView(i) {
  const d = _admDeals[i]; if (!d) return;
  const l = d.funding_listing_id || d.listing || {};
  const inv = d.investor || { email: d.user_id && d.user_id.email };
  const old = $("#ovDealOv"); if (old) old.remove();
  const box = (title, p) => `<div class="ov-box"><span class="muted">${title}</span><b>${esc(p.company || "—")}</b>${[p.contact, p.email, p.phone, p.country].filter(Boolean).map(x => `<div>${esc(x)}</div>`).join("")}</div>`;
  const hist = (d.events || []).map(e => `<li><b>${esc(DEAL_STAGE_NAMES[e.to] ?? e.to)}</b><span class="muted"> from ${esc(DEAL_STAGE_NAMES[e.from] ?? e.from)} · ${esc(fmtDate(e.at))}</span></li>`).join("");
  const ov = document.createElement("div"); ov.className = "fe-ov"; ov.id = "ovDealOv";
  ov.innerHTML = `<div class="fe-card ov-modal" role="dialog" aria-modal="true" aria-label="Deal details">
    <div class="fe-head"><div><h2>${esc(l.company || "Deal")}</h2><p class="muted" style="margin:2px 0 0;font-size:13.5px">${esc([l.type, l.amount, l.sector].filter(Boolean).join(" · "))}</p></div><button type="button" class="fe-x" aria-label="Close">×</button></div>
    <div class="ov-r-main" style="margin-top:12px"><span class="tag">${esc(DEAL_STAGE_NAMES[d.stage ?? 0] || d.stage)}</span><span class="tag plain">Owner's answer: ${esc({ pending: "Waiting", accepted: "Accepted", declined: "Declined" }[d.response] || "Waiting")}</span><span class="muted" style="font-size:13px">Started ${esc(fmtDate(d.createdAt))}</span></div>
    <div class="ov-two">${box("Listing owner", d.owner || {})}${box("Investor", inv)}</div>
    <h3 style="margin:18px 0 8px;font-size:16px">Stage history</h3>
    ${hist ? `<ul class="ov-hist">${hist}</ul>` : `<p class="muted" style="margin:0">No stage changes yet. The deal is still at the first stage.</p>`}
  </div>`;
  document.body.appendChild(ov); document.body.style.overflow = "hidden";
  const key = e => { if (e.key === "Escape") close(); };
  const close = () => { ov.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", key); };
  document.addEventListener("keydown", key);
  ov.onclick = e => { if (e.target === ov) close(); };
  ov.querySelector(".fe-x").onclick = close;
}

export function admDealsFilter(f) { _admDealsStageFilter = f; renderAdminDeals(); }

/* ── Admin Funding ───────────────────────────────────────────────────── */

const FUNDING_STATUSES = ["live","closed","hidden"];
const FUNDING_STATUS_COLOR = { live: "color:var(--green-text)", closed: "color:var(--red,#e55)", hidden: "color:var(--text-soft)" };
const DOC_TITLES = ["Investment teaser","Financials & projections","Cap table","Legal & compliance"];

let _admFunding = [];
let _admFundingLoaded = false;
let _admFundingLoading = false;
let _admFundingStatusFilter = "";
let _admFundingSelected = null; // listing id currently showing data room
let _admFundingDocs = [];

/**
 * Load (if needed) and draw the admin funding section.
 */
export async function paintAdminFunding() {
  const body = $("#adm_body"); if (!body) return;
  if (_admFundingLoading) return;
  if (!_admFundingLoaded) {
    _admFundingLoading = true;
    body.innerHTML = `<div class="thinking" role="status" style="margin-top:16px"><div class="radar"><svg viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="20" stroke="var(--line)" stroke-width="2"/><path d="M22 2 a20 20 0 0 1 20 20" stroke="var(--blue-bright)" stroke-width="2.5" stroke-linecap="round"/></svg></div><div><b>Loading listings…</b></div></div>`;
    _admFunding = await _svc.getAdminFunding({ limit: 200 });
    _admFundingLoaded = true;
    _admFundingLoading = false;
  }
  if (state.ADMIN.section !== 'funding') return;
  renderAdminFunding();
}

/**
 * Draw the admin funding UI from cached data. Owners upload their own data-room documents; the admin only reviews.
 */
let _admFundingQ = "";
let _admFundingType = "";
function renderAdminFunding() {
  const body = $("#adm_body"); if (!body) return;
  const q = _admFundingQ.trim().toLowerCase();
  const byStatus = (s) => _admFunding.filter(f => f.status === s).length;
  let list = _admFunding;
  if (_admFundingStatusFilter) list = list.filter(f => f.status === _admFundingStatusFilter);
  if (_admFundingType) list = list.filter(f => f.type === _admFundingType);
  if (q) list = list.filter(f => JSON.stringify([f.company, f.sector, f.type, f.amount, f.owner]).toLowerCase().includes(q));
  const types = [...new Set(_admFunding.map(f => f.type).filter(Boolean))];
  const pill = (key, label, n, dot) => `<button class="ov-pill" aria-pressed="${_admFundingStatusFilter === key}" onclick="admFundingFilter('${key}')">${dot ? `<i class="ov-dot" style="background:${dot}"></i>` : ""}${label}<b>${n}</b></button>`;

  body.innerHTML = `
    <div class="ov-card">
      <div class="ov-head">
        <div><h2>Funding listings</h2><p class="muted">Every listing members have published. Owners manage their own data room; you can review documents and change a listing's visibility.</p></div>
        <div class="ov-tools"><span class="ov-total"><b>${list.length}</b> of ${_admFunding.length}</span><button class="icon-btn" onclick="admFundingRefresh()" aria-label="Refresh" title="Refresh">${ico("refresh")}</button></div>
      </div>
      <div class="ov-bar">
        <div class="ov-pills">${pill("", "All", _admFunding.length, "")}${pill("live", "Live", byStatus("live"), "#16a34a")}${pill("closed", "Closed", byStatus("closed"), "#dc2626")}${pill("hidden", "Hidden", byStatus("hidden"), "#94a3b8")}</div>
        <div class="ov-find"><span class="si">${ico("search")}</span><input id="adm_fund_q" placeholder="Search company, sector, owner…" value="${esc(_admFundingQ)}" aria-label="Search listings"></div>
        <select id="adm_fund_type" aria-label="Filter by type" onchange="admFundingType(this.value)"><option value="">All types</option>${types.map(t => `<option ${_admFundingType === t ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
      </div>
      ${list.length ? `<div class="atbl-wrap ov-wrap"><table class="atbl ov-tbl"><thead><tr><th>Listing</th><th>Owner</th><th>Amount</th><th>Sector</th><th>Interest</th><th>Status</th><th></th></tr></thead><tbody>
        ${list.map(f => `<tr>
          <td><b>${esc(f.company || f.company_name || "")}</b><div class="muted" style="font-size:12px"><span class="tag" style="margin-right:6px">${esc(f.type || "")}</span>${esc(fmtDate(f.createdAt))}</div></td>
          <td>${f.owner && (f.owner.company || f.owner.contact) ? `<b>${esc(f.owner.contact || f.owner.company)}</b><div class="muted" style="font-size:12px">${esc([f.owner.email, f.owner.phone].filter(Boolean).join(" · "))}</div>` : `<span class="muted">—</span>`}</td>
          <td><b>${esc(f.amount || "Undisclosed")}</b></td>
          <td class="muted">${esc(f.sector || "")}</td>
          <td class="muted" style="white-space:nowrap">${f.deal_count || 0} investor${(f.deal_count || 0) === 1 ? "" : "s"}</td>
          <td><select class="adm-fund-status" data-id="${esc(f._id)}" style="font-size:13px;padding:5px 9px;border-radius:8px;border:1px solid var(--line);background:var(--surface);${FUNDING_STATUS_COLOR[f.status] || ""}">${FUNDING_STATUSES.map(s => `<option value="${s}" ${f.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></td>
          <td><button class="ov-fbtn" onclick="admFundingOpenRoom('${esc(f._id)}')">${ico("eye")}View · ${f.doc_count || 0} doc${(f.doc_count || 0) === 1 ? "" : "s"}</button></td>
        </tr>`).join("")}
      </tbody></table></div>` : `<div class="empty" style="margin:16px">${ico("rocket")} No listings match.</div>`}
    </div>`;

  const qi = $("#adm_fund_q");
  if (qi) qi.oninput = e => { _admFundingQ = e.target.value; const pos = e.target.selectionStart; renderAdminFunding(); const n = $("#adm_fund_q"); n.focus(); n.setSelectionRange(pos, pos); };
  $$(".adm-fund-status").forEach(sel => {
    sel.onchange = async () => {
      const id = sel.dataset.id, status = sel.value;
      const ok = await _svc.updateFundingStatus(id, status);
      if (ok) { const item = _admFunding.find(f => f._id === id); if (item) item.status = status; renderAdminFunding(); }
    };
  });
}

/**
 * Reload the funding listings in the background and redraw without a loading screen.
 */
export async function admFundingRefresh() {
  const btn = $(".ov-tools .icon-btn"); if (btn) btn.classList.add("ov-spin");
  _admFunding = (await _svc.getAdminFunding({ limit: 200 })) || [];
  _admFundingLoaded = true;
  if (state.ADMIN.section === 'funding') renderAdminFunding();
}

/**
 * Filter the funding list by type.
 * @param {string} t type
 */
export function admFundingType(t) { _admFundingType = t; renderAdminFunding(); }

/**
 * Open the full details of one listing: what it is, who owns it, how many investors, and its data-room documents.
 * @param {string} id funding listing id
 */
export async function admFundingOpenRoom(id) {
  const f = _admFunding.find(x => x._id === id); if (!f) return;
  _admFundingSelected = id;
  const old = $("#ovFundDet"); if (old) old.remove();
  const ov = document.createElement("div"); ov.className = "fe-ov"; ov.id = "ovFundDet";
  const o = f.owner || {};
  const row = (k, v) => v ? `<div><span class="muted">${k}</span><b>${esc(v)}</b></div>` : "";
  ov.innerHTML = `<div class="fe-card ov-modal" role="dialog" aria-modal="true" aria-label="Listing details">
    <div class="fe-head"><div><h2>${esc(f.company || f.company_name || "Listing")}</h2><p class="muted" style="margin:2px 0 0;font-size:13.5px">${esc([f.type, f.amount, f.sector].filter(Boolean).join(" · "))}</p></div><button type="button" class="fe-x" aria-label="Close">×</button></div>
    <div class="ov-r-main" style="margin-top:12px"><span class="tag">${esc(f.status || "")}</span><span class="muted" style="font-size:13px">Listed ${esc(fmtDate(f.createdAt))} · ${f.deal_count || 0} investor${(f.deal_count || 0) === 1 ? "" : "s"} interested</span></div>
    ${f.description ? `<p class="ov-r-desc" style="margin-top:10px">${esc(f.description)}</p>` : ""}
    <div class="ov-box" style="margin-top:14px"><span class="muted">Listing owner</span><b>${esc(o.company || "—")}</b>${[o.contact, o.email, o.phone, o.country].filter(Boolean).map(x => `<div>${esc(x)}</div>`).join("")}</div>
    <h3 style="margin:18px 0 8px;font-size:16px">Data room documents</h3>
    <div id="ovFundDocs"><p class="muted" style="margin:0">Loading…</p></div>
  </div>`;
  document.body.appendChild(ov); document.body.style.overflow = "hidden";
  const key = e => { if (e.key === "Escape") close(); };
  const close = () => { ov.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", key); _admFundingSelected = null; };
  document.addEventListener("keydown", key);
  ov.onclick = e => { if (e.target === ov) close(); };
  ov.querySelector(".fe-x").onclick = close;
  _admFundingDocs = await _svc.getDataRoomDocs(id);
  paintFundDocs();
}

function paintFundDocs() {
  const box = $("#ovFundDocs"); if (!box) return;
  box.innerHTML = _admFundingDocs.length
    ? `<div class="ov-rows">${_admFundingDocs.map(d => `<div class="ov-row" style="display:flex;align-items:center;gap:12px;justify-content:space-between"><div style="min-width:0"><b>${esc(d.title)}</b><div class="muted" style="font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(d.file_name || "File")}</div></div><div style="display:flex;gap:8px;flex:none">${d.file_url ? `<a class="ov-fbtn" href="${esc(d.file_url)}" target="_blank" rel="noopener">${ico("eye")}Open</a>` : ""}<button class="ov-fbtn" style="color:var(--red,#dc2626)" onclick="admRoomDel('${esc(d._id)}')">${ico("x")}Remove</button></div></div>`).join("")}</div>`
    : `<p class="muted" style="margin:0">The owner hasn't uploaded any documents yet.</p>`;
}

/**
 * Remove one data-room document (moderation; the owner uploads their own).
 * @param {string} docId data-room document id
 */
export async function admRoomDel(docId) {
  if (!(await confirmBox({ title: "Remove this document?", message: "It will be taken out of the data room.", confirmText: "Remove" }))) return;
  const ok = await _svc.deleteDataRoomDoc(docId);
  if (ok) {
    _admFundingDocs = _admFundingDocs.filter(d => d._id !== docId);
    const f = _admFunding.find(x => x._id === _admFundingSelected); if (f) f.doc_count = _admFundingDocs.length;
    paintFundDocs();
  }
}

/**
 * Filter the funding list by the chosen value and redraw.
 * @param {string} f filter value
 */
export function admFundingFilter(f) { _admFundingStatusFilter = f; renderAdminFunding(); }

/* ── Content management (Partners / Testimonials / Trending) ─────────── */

let _contentTab = 'partners'; // partners | testimonials | trending
let _partners = [], _testimonials = [], _trending = [];
let _contentEditing = null; // null=list, "new"=new, id=edit
let _contentLoaded = false;

const SEED_CONTENT = {
  partners: ["Asian Institute of Management","China Construction Bank","Asian Development Bank","BRICS+ Universities Association","SHIELD Group"].map((name, i) => ({ name, active: true, sort_order: i })),
  trending: ["halal packaged foods","wheat & edible oils","logistics JV partner","solar EPC","Islamic trade finance","IoT devices OEM"].map((keyword, i) => ({ keyword, active: true, sort_order: i })),
  testimonials: [
    { quote: "A supermarket group in KL found three qualified halal suppliers in a week. Intent matching did what months of trade-fair cards never could.", name: "Farah Aziz", company: "KL Prime Grocers, Malaysia", initials: "FA" },
    { quote: "We listed a USD 6M raise and were introduced to two corridor funds within days. The reasoning attached to each match saved us hours of screening.", name: "Dewi Pratama", company: "Garuda Logistics Tech, Indonesia", initials: "DP" },
    { quote: "As a fund, inbound quality is the whole game. WorldTradeAccess sends us deals that fit our thesis and geography.", name: "Omar Rashid", company: "Gulf Bridge Capital, UAE", initials: "OR" },
  ].map((t, i) => ({ ...t, active: true, sort_order: i })),
};

/**
 * Copy the Home page sample items of the current tab into the database so they can be edited.
 */
export async function contentSeed() {
  const tab = _contentTab;
  const fn = tab === 'partners' ? _svc.createPartner : tab === 'testimonials' ? _svc.createTestimonial : _svc.createTrending;
  for (const item of SEED_CONTENT[tab]) await fn(item, true);
  _contentLoaded = false;
  await paintContent();
  toast("Imported", "Sample items added. You can edit or delete them now.");
}

/**
 * Load (if needed) and draw the content section.
 */
export async function paintContent() {
  const body = $("#adm_body"); if (!body) return;
  if (!_contentLoaded) {
    body.innerHTML = `<div class="thinking" role="status" style="margin-top:16px"><div class="radar"><svg viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="20" stroke="var(--line)" stroke-width="2"/><path d="M22 2 a20 20 0 0 1 20 20" stroke="var(--blue-bright)" stroke-width="2.5" stroke-linecap="round"/></svg></div><div><b>Loading content…</b></div></div>`;
    [_partners, _testimonials, _trending] = await Promise.all([_svc.getPartners(), _svc.getTestimonials(), _svc.getTrending()]);
    _contentLoaded = true;
  }
  if (state.ADMIN.section !== 'content') return;
  _contentEditing = null;
  renderContent();
}

/**
 * Draw the content UI from cached data.
 */
function renderContent() {
  const body = $("#adm_body"); if (!body) return;
  if (_contentEditing !== null) { renderContentForm(); return; }
  const items = _contentTab === 'partners' ? _partners : _contentTab === 'testimonials' ? _testimonials : _trending;
  body.innerHTML = `
    <div class="toolbar" style="margin-top:16px;margin-bottom:0">
      <button class="fbtn" aria-pressed="${_contentTab==='partners'}" onclick="contentTab('partners')">${ico("handshake")} Partners <span class="n">${_partners.length}</span></button>
      <button class="fbtn" aria-pressed="${_contentTab==='testimonials'}" onclick="contentTab('testimonials')">${ico("user")} Testimonials <span class="n">${_testimonials.length}</span></button>
      <button class="fbtn" aria-pressed="${_contentTab==='trending'}" onclick="contentTab('trending')">${ico("sparkle")} Trending Keywords <span class="n">${_trending.length}</span></button>
    </div>
    <div class="top" style="margin-top:14px">
      <div class="muted">Shown live on the Home page</div>
      <button class="btn btn-sm btn-primary" onclick="contentNew()">${ico("rocket")} Add ${_contentTab === 'partners' ? 'partner' : _contentTab === 'testimonials' ? 'testimonial' : 'keyword'}</button>
    </div>
    ${items.length ? `<div class="atbl-wrap"><table class="atbl"><thead><tr>${
      _contentTab === 'partners' ? '<th>Name</th><th>Website</th><th>Logo</th><th>Active</th><th></th>' :
      _contentTab === 'testimonials' ? '<th>Quote</th><th>Name</th><th>Company</th><th>Active</th><th></th>' :
      '<th>Keyword</th><th>Sort order</th><th>Active</th><th></th>'
    }</tr></thead><tbody>
      ${items.map(item => `<tr>
        ${_contentTab === 'partners' ? `
          <td><b>${esc(item.name)}</b></td>
          <td class="muted">${esc(item.website || '—')}</td>
          <td>${item.logo_url ? `<img src="${esc(item.logo_url)}" alt="" style="height:28px;max-width:90px;object-fit:contain;border-radius:4px">` : '<span class="muted">—</span>'}</td>` :
        _contentTab === 'testimonials' ? `
          <td style="max-width:240px"><span style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">"${esc(item.quote)}"</span></td>
          <td><b>${esc(item.name)}</b></td>
          <td class="muted">${esc(item.company)}</td>` : `
          <td><b>${esc(item.keyword)}</b></td>
          <td class="muted">${item.sort_order ?? 0}</td>`}
        <td><span class="tag" style="${item.active !== false ? 'color:var(--green-text)' : 'color:var(--red,#e55)'}">${item.active !== false ? 'Active' : 'Hidden'}</span></td>
        <td style="white-space:nowrap;display:flex;gap:6px">
          <button class="btn btn-sm" onclick="contentView('${esc(item._id)}')">${ico("eye")} View</button>
          <button class="btn btn-sm" onclick="contentEdit('${esc(item._id)}')">${ico("edit")} Edit</button>
          <button class="btn btn-sm" style="color:var(--red,#e55)" onclick="contentDel('${esc(item._id)}')">${ico("trash")}</button>
        </td>
      </tr>`).join("")}
    </tbody></table></div>`
    : `<div class="empty" style="margin-top:24px;display:grid;gap:10px;justify-items:center;text-align:center"><div>${ico("grid")} No ${_contentTab} yet. The Home page is showing its built-in sample ${_contentTab === 'trending' ? 'keywords' : _contentTab} until you add your own.</div><button class="btn btn-sm btn-primary" onclick="contentSeed()">${ico("download")} Import the samples so I can edit them</button></div>`}`;
}

/**
 * Draw the content form UI from cached data.
 */
function renderContentForm() {
  const body = $("#adm_body"); if (!body) return;
  const items = _contentTab === 'partners' ? _partners : _contentTab === 'testimonials' ? _testimonials : _trending;
  const item = _contentEditing === "new" ? {} : (items.find(x => x._id === _contentEditing) || {});
  const isNew = _contentEditing === "new";
  const label = _contentTab === 'partners' ? 'partner' : _contentTab === 'testimonials' ? 'testimonial' : 'keyword';

  const fields = _contentTab === 'partners' ? `
    <div class="field full"><label>Name <span class="req">*</span></label><input id="cf_name" value="${esc(item.name || '')}" placeholder="e.g. Asian Development Bank"></div>
    <div class="field"><label>Website</label><input id="cf_website" value="${esc(item.website || '')}" placeholder="https://..."></div>
    <div class="field full"><label>Logo <span class="muted">(optional)</span></label>${imgPickerHTML("cf_logo", item.logo_url, "Drop a logo here, or click to upload")}</div>
    <div class="field"><label>Sort order</label><input id="cf_sort" type="number" value="${item.sort_order ?? 0}"></div>` :
  _contentTab === 'testimonials' ? `
    <div class="field full"><label>Quote <span class="req">*</span></label><textarea id="cf_quote" rows="3">${esc(item.quote || '')}</textarea></div>
    <div class="field"><label>Name <span class="req">*</span></label><input id="cf_name" value="${esc(item.name || '')}" placeholder="e.g. Farah Aziz"></div>
    <div class="field"><label>Company <span class="req">*</span></label><input id="cf_company" value="${esc(item.company || '')}" placeholder="e.g. KL Prime Grocers, Malaysia"></div>
    <div class="field"><label>Initials</label><input id="cf_initials" value="${esc(item.initials || '')}" placeholder="FA (auto if blank)" maxlength="3"></div>
    <div class="field full"><label>Photo <span class="muted">(optional)</span></label>${imgPickerHTML("cf_avatar", item.avatar_url, "Drop a photo here, or click to upload")}</div>
    <div class="field"><label>Sort order</label><input id="cf_sort" type="number" value="${item.sort_order ?? 0}"></div>` : `
    <div class="field full"><label>Keyword <span class="req">*</span></label><input id="cf_keyword" value="${esc(item.keyword || '')}" placeholder="e.g. halal packaged foods"></div>
    <div class="field"><label>Sort order</label><input id="cf_sort" type="number" value="${item.sort_order ?? 0}"></div>`;

  body.innerHTML = `
    <div class="top" style="margin-top:16px">
      <button class="btn btn-sm" onclick="contentCancel()">${ico("arrow")} Back</button>
      <h2 style="font-size:18px;margin:0">${isNew ? `Add ${label}` : `Edit ${label}`}</h2>
    </div>
    <form class="card" id="contentForm" novalidate style="margin-top:16px;display:flex;flex-direction:column;gap:14px">
      <div class="form-grid">${fields}
        <div class="field"><label style="display:flex;gap:8px;align-items:center;cursor:pointer">
          <input type="checkbox" id="cf_active" style="width:18px;height:18px" ${item.active !== false ? "checked" : ""}> Active (shown on Home page)
        </label></div>
      </div>
      <div style="display:flex;gap:10px">
        <button class="btn btn-primary" id="cf_save" type="submit">${ico("rocket")} ${isNew ? "Add" : "Save"}</button>
        <button class="btn" type="button" onclick="contentCancel()">Cancel</button>
      </div>
    </form>`;

  wireImgPicker("cf_logo"); wireImgPicker("cf_avatar");
  // Only the ids of the active tab exist in the DOM; decorateForm ignores the rest.
  const contentSpec = decorateForm(_contentTab === 'partners'
    ? { cf_name: { kind: FIELD_KIND.MANDATORY, msg: "Enter a name" }, cf_website: { kind: FIELD_KIND.OPTIONAL, rule: validators.url, msg: "Enter a valid website" }, cf_sort: { kind: FIELD_KIND.OPTIONAL } }
    : _contentTab === 'testimonials'
    ? { cf_quote: { kind: FIELD_KIND.MANDATORY, msg: "Enter the quote" }, cf_name: { kind: FIELD_KIND.MANDATORY, msg: "Enter a name" }, cf_company: { kind: FIELD_KIND.MANDATORY, msg: "Enter the company" }, cf_initials: { kind: FIELD_KIND.OPTIONAL }, cf_sort: { kind: FIELD_KIND.OPTIONAL } }
    : { cf_keyword: { kind: FIELD_KIND.MANDATORY, msg: "Enter a keyword" }, cf_sort: { kind: FIELD_KIND.OPTIONAL } });
  $("#contentForm").onsubmit = async (e) => {
    e.preventDefault();
    if (!contentSpec.validate()) { toast("Check the form", "Please fix the highlighted fields.", false); return; }
    const btn = $("#cf_save"); btn.disabled = true; btn.textContent = "Saving…";
    let payload = { active: $("#cf_active").checked, sort_order: Number($("#cf_sort")?.value || 0) };
    if (_contentTab === 'partners') {
      const name = $("#cf_name").value.trim();
      if (!name) { toast("Required", "Name is required.", false); btn.disabled = false; btn.textContent = isNew ? "Add" : "Save"; return; }
      payload = { ...payload, name, website: $("#cf_website").value.trim() || null, logo_url: $("#cf_logo").value.trim() || null };
    } else if (_contentTab === 'testimonials') {
      const quote = $("#cf_quote").value.trim(), name = $("#cf_name").value.trim(), company = $("#cf_company").value.trim();
      if (!quote || !name || !company) { toast("Required", "Quote, name and company are required.", false); btn.disabled = false; btn.textContent = isNew ? "Add" : "Save"; return; }
      payload = { ...payload, quote, name, company, initials: $("#cf_initials").value.trim() || null, avatar_url: $("#cf_avatar").value.trim() || null };
    } else {
      const keyword = $("#cf_keyword").value.trim();
      if (!keyword) { toast("Required", "Keyword is required.", false); btn.disabled = false; btn.textContent = isNew ? "Add" : "Save"; return; }
      payload = { ...payload, keyword };
    }
    let ok;
    if (_contentTab === 'partners') ok = isNew ? await _svc.createPartner(payload) : await _svc.updatePartner(item._id, payload);
    else if (_contentTab === 'testimonials') ok = isNew ? await _svc.createTestimonial(payload) : await _svc.updateTestimonial(item._id, payload);
    else ok = isNew ? await _svc.createTrending(payload) : await _svc.updateTrending(item._id, payload);
    if (ok) {
      [_partners, _testimonials, _trending] = await Promise.all([_svc.getPartners(), _svc.getTestimonials(), _svc.getTrending()]);
      _contentEditing = null; renderContent();
    } else { btn.disabled = false; btn.textContent = isNew ? "Add" : "Save"; }
  };
}

/**
 * Markup for an image picker: preview with a remove button, plus a click / drag-and-drop upload area.
 * The uploaded file's URL is kept in a hidden input with the given id.
 * @param {string} id hidden input id
 * @param {string} url current image url
 * @param {string} hint text shown in the drop area
 * @returns {string}
 */
function imgPickerHTML(id, url, hint) {
  return `<div class="ip" id="${id}_ip" data-has="${url ? 1 : 0}">
    <input type="hidden" id="${id}" value="${esc(url || "")}">
    <div class="ip-prev" ${url ? "" : "hidden"}><img alt="" src="${esc(url || "")}"><button type="button" class="ip-x" aria-label="Remove image" title="Remove image">${ico("x")}</button></div>
    <label class="ip-drop" ${url ? "hidden" : ""}>${ico("download")}<b>${esc(hint)}</b><span>JPG, PNG or WebP</span><input type="file" accept="image/*" hidden></label>
    <div class="ip-status" aria-live="polite"></div>
  </div>`;
}

/**
 * Attach upload, drag-and-drop and remove behaviour to an image picker.
 * @param {string} id hidden input id used in imgPickerHTML
 */
function wireImgPicker(id) {
  const root = $("#" + id + "_ip"); if (!root) return;
  const val = $("#" + id), prev = root.querySelector(".ip-prev"), drop = root.querySelector(".ip-drop"), file = root.querySelector("input[type=file]"), st = root.querySelector(".ip-status");
  const saveBtn = () => document.querySelector("#cf_save, form button[type=submit]");
  const show = (url) => {
    val.value = url || "";
    prev.hidden = !url; drop.hidden = !!url;
    prev.querySelector("img").src = url || "";
  };
  const upload = async (f) => {
    if (!f) return;
    if (!/^image\//.test(f.type)) { st.textContent = "Please choose an image file."; return; }
    st.textContent = "Uploading…"; root.classList.add("busy");
    const b = saveBtn(); if (b) b.disabled = true;
    const url = await _svc.uploadImage(f);
    root.classList.remove("busy"); if (b) b.disabled = false;
    if (url) { show(url); st.textContent = ""; } else { st.textContent = "Upload failed. Try again."; }
    file.value = "";
  };
  file.onchange = e => upload(e.target.files && e.target.files[0]);
  ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", e => upload(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]));
  root.querySelector(".ip-x").onclick = () => { show(""); st.textContent = ""; };
}

/**
 * Switch the content tab and redraw.
 * @param {string} t type/tab key
 */
export function contentTab(t) { _contentTab = t; _contentEditing = null; renderContent(); }
/**
 * Open the blank content form.
 */
export function contentNew() { _contentEditing = "new"; renderContentForm(); }
/**
 * Open the content form for an existing record.
 * @param {string} id record id
 */
export function contentEdit(id) { _contentEditing = id; renderContentForm(); }
/**
 * Close the content form without saving.
 */
export function contentCancel() { _contentEditing = null; renderContent(); }
/**
 * Delete a content record (the API call asks the admin to confirm first).
 * @param {string} id record id
 */
export async function contentDel(id) {
  if (!(await confirmBox({ title: "Delete this item?", message: "This cannot be undone.", confirmText: "Delete" }))) return;
  let ok;
  if (_contentTab === 'partners') ok = await _svc.deletePartner(id);
  else if (_contentTab === 'testimonials') ok = await _svc.deleteTestimonial(id);
  else ok = await _svc.deleteTrending(id);
  if (ok) {
    [_partners, _testimonials, _trending] = await Promise.all([_svc.getPartners(), _svc.getTestimonials(), _svc.getTrending()]);
    renderContent();
  }
}


/**
 * Read-only detail popup used by the admin tabs ("View" buttons).
 * @param {string} title heading
 * @param {string} sub small line under the heading
 * @param {Array<[string,string]>} rows label/value pairs (values are escaped)
 * @param {string} [img] optional image url
 */
function admViewModal(title, sub, rows, img) {
  const old = $("#vwOv"); if (old) old.remove();
  const ov = document.createElement("div"); ov.className = "fe-ov"; ov.id = "vwOv";
  ov.innerHTML = `<div class="fe-card vw-card" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="fe-head"><div><h2>${esc(title)}</h2>${sub ? `<p class="muted" style="margin:2px 0 0;font-size:13.5px">${esc(sub)}</p>` : ""}</div><button type="button" class="fe-x" aria-label="Close">×</button></div>
    ${img ? `<img class="vw-img" src="${esc(img)}" alt="">` : ""}
    <dl class="vw-dl">${rows.filter(r => r[1] !== undefined && r[1] !== null && r[1] !== "").map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(String(v)).replace(/\n/g, "<br>")}</dd></div>`).join("")}</dl>
    <div class="fe-foot"><button type="button" class="btn btn-primary" id="vw_close">Close</button></div>
  </div>`;
  document.body.appendChild(ov); document.body.style.overflow = "hidden";
  const key = e => { if (e.key === "Escape") close(); };
  const close = () => { ov.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", key); };
  document.addEventListener("keydown", key);
  ov.onclick = e => { if (e.target === ov) close(); };
  ov.querySelector(".fe-x").onclick = close; ov.querySelector("#vw_close").onclick = close;
}
/**
 * Show a news article read-only.
 * @param {string} id record id
 */
export function newsView(id) {
  const a = _newsArticles.find(x => x._id === id); if (!a) return;
  admViewModal(a.title, [a.category, fmtDate(a.published_at || a.createdAt)].filter(Boolean).join(" · "), [["Summary", a.excerpt], ["Article", a.body || a.content], ["Status", a.status]], a.image_url);
}
/**
 * Show a content item (partner, testimonial or keyword) read-only.
 * @param {string} id record id
 */
export function contentView(id) {
  const items = _contentTab === 'partners' ? _partners : _contentTab === 'testimonials' ? _testimonials : _trending;
  const x = items.find(i => i._id === id); if (!x) return;
  const live = x.active !== false ? "Active, shown on the Home page" : "Hidden";
  if (_contentTab === 'partners') admViewModal(x.name, "Partner", [["Website", x.website], ["Display order", x.sort_order], ["Status", live]], x.logo_url);
  else if (_contentTab === 'testimonials') admViewModal(x.name, x.company, [["Quote", x.quote], ["Initials", x.initials], ["Display order", x.sort_order], ["Status", live]], x.avatar_url);
  else admViewModal(x.keyword, "Trending keyword", [["Display order", x.sort_order], ["Status", live]]);
}
/**
 * Show a user's account details read-only.
 * @param {string} id user id
 */
export function admUserView(id) {
  const u = _admUsers.find(x => (x._id || x.id) === id); if (!u) return;
  const m = u.member || {};
  admViewModal(u.full_name || u.name || m.contact || u.email, u.email, [["Company", m.company], ["Country", m.country], ["Sector", m.sector], ["Phone", m.phone], ["Membership", [m.tier, m.status].filter(Boolean).join(" · ")], ["Role", u.role], ["Last sign-in", u.last_login_at ? fmtDate(u.last_login_at) : "Never"], ["Joined", fmtDate(u.createdAt || u.created_at)]]);
}

/* ── Admin Members ───────────────────────────────────────────────────── */

const MEMBER_STATUSES = ["live","pending","hidden"];
const MEMBER_TIERS    = ["open","bacc","baicte"];
const MEMBER_SECTORS  = ["Finance","Investment","Infrastructure","Resources","Trade","Opportunity"];
const MEMBER_STATUS_COLOR = { live:"color:var(--green-text)", pending:"color:var(--gold-text)", hidden:"color:var(--text-soft)" };

let _admMembers = [];
let _admMembersLoaded = false;
let _admMembersLoading = false;
let _admMemberStatusFilter = "";
let _admMemberTierFilter = "";
let _admMemberSectorFilter = "";

/**
 * Load (if needed) and draw the admin members section.
 */
export async function paintAdminMembers() {
  const body = $("#adm_body"); if (!body) return;
  if (_admMembersLoading) return;
  if (!_admMembersLoaded) {
    _admMembersLoading = true;
    body.innerHTML = `<div class="thinking" role="status" style="margin-top:16px"><div class="radar"><svg viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="20" stroke="var(--line)" stroke-width="2"/><path d="M22 2 a20 20 0 0 1 20 20" stroke="var(--blue-bright)" stroke-width="2.5" stroke-linecap="round"/></svg></div><div><b>Loading members…</b></div></div>`;
    _admMembers = await _svc.getMembers({ limit: 200 });
    _admMembersLoaded = true;
    _admMembersLoading = false;
  }
  if (state.ADMIN.section !== 'members') return;
  renderAdminMembers();
}

/**
 * Draw the admin members UI from cached data.
 */
function renderAdminMembers() {
  const body = $("#adm_body"); if (!body) return;
  let list = _admMembers;
  if (_admMemberStatusFilter) list = list.filter(m => m.status === _admMemberStatusFilter);
  if (_admMemberTierFilter)   list = list.filter(m => m.tier === _admMemberTierFilter);
  if (_admMemberSectorFilter) list = list.filter(m => m.sector === _admMemberSectorFilter);

  body.innerHTML = `
    <div class="top" style="margin-top:16px;flex-wrap:wrap;gap:8px">
      <div class="muted"><b>${_admMembers.length}</b> total members · <b>${list.length}</b> shown</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <select id="adm_mem_status" style="font-size:13px;padding:4px 8px;border-radius:6px;border:1px solid var(--line);background:var(--surface)" onchange="admMembersFilter()">
          <option value="">All statuses</option>${MEMBER_STATUSES.map(s=>`<option value="${s}" ${_admMemberStatusFilter===s?"selected":""}>${s}</option>`).join("")}
        </select>
        <select id="adm_mem_tier" style="font-size:13px;padding:4px 8px;border-radius:6px;border:1px solid var(--line);background:var(--surface)" onchange="admMembersFilter()">
          <option value="">All tiers</option>${MEMBER_TIERS.map(t=>`<option value="${t}" ${_admMemberTierFilter===t?"selected":""}>${t}</option>`).join("")}
        </select>
        <select id="adm_mem_sector" style="font-size:13px;padding:4px 8px;border-radius:6px;border:1px solid var(--line);background:var(--surface)" onchange="admMembersFilter()">
          <option value="">All sectors</option>${MEMBER_SECTORS.map(s=>`<option value="${s}" ${_admMemberSectorFilter===s?"selected":""}>${s}</option>`).join("")}
        </select>
        <button class="btn btn-sm" onclick="_admMembersLoaded=false;paintAdminMembers()">${ico("refresh")} Refresh</button>
      </div>
    </div>
    ${list.length ? `<div class="atbl-wrap" style="margin-top:12px"><table class="atbl"><thead><tr><th>Company</th><th>Contact</th><th>Sector</th><th>Status</th><th>Tier</th><th>Verified</th><th>Sponsored</th></tr></thead><tbody>
      ${list.map(m => `<tr>
        <td><b>${esc(m.company_name||"")}</b><div class="muted" style="font-size:11px">${esc(m.country_name||"")}</div></td>
        <td class="muted" style="font-size:13px">${esc(m.contact_person||"")}${m.email?`<br><span style="user-select:all">${esc(m.email)}</span>`:""}</td>
        <td class="muted">${esc(m.sector||"")}</td>
        <td><select class="adm-mem-status" data-id="${esc(m._id)}" style="font-size:13px;padding:4px 8px;border-radius:6px;border:1px solid var(--line);background:var(--surface);${MEMBER_STATUS_COLOR[m.status]||""}">
          ${MEMBER_STATUSES.map(s=>`<option value="${s}" ${m.status===s?"selected":""}>${s}</option>`).join("")}
        </select></td>
        <td><select class="adm-mem-tier" data-id="${esc(m._id)}" style="font-size:13px;padding:4px 8px;border-radius:6px;border:1px solid var(--line);background:var(--surface)">
          ${MEMBER_TIERS.map(t=>`<option value="${t}" ${m.tier===t?"selected":""}>${t}</option>`).join("")}
        </select></td>
        <td><input type="checkbox" class="adm-mem-verified" data-id="${esc(m._id)}" ${m.is_verified?"checked":""} title="Verified"></td>
        <td><input type="checkbox" class="adm-mem-sponsored" data-id="${esc(m._id)}" ${m.is_sponsored?"checked":""} title="Sponsored"></td>
      </tr>`).join("")}
    </tbody></table></div>`
    : `<div class="empty" style="margin-top:24px">${ico("users")} No members match the current filters.</div>`}`;

  const patchMember = async (id, patch) => {
    const ok = await _svc.updateMember(id, patch);
    if (ok) { const m = _admMembers.find(x=>x._id===id); if (m) Object.assign(m, patch); }
  };
  $$(".adm-mem-status").forEach(sel => { sel.onchange = () => patchMember(sel.dataset.id, { status: sel.value }).then(() => { sel.style.cssText = `font-size:13px;padding:4px 8px;border-radius:6px;border:1px solid var(--line);background:var(--surface);${MEMBER_STATUS_COLOR[sel.value]||""}`; }); });
  $$(".adm-mem-tier").forEach(sel => { sel.onchange = () => patchMember(sel.dataset.id, { tier: sel.value }); });
  $$(".adm-mem-verified").forEach(cb => { cb.onchange = () => patchMember(cb.dataset.id, { is_verified: cb.checked }); });
  $$(".adm-mem-sponsored").forEach(cb => { cb.onchange = () => patchMember(cb.dataset.id, { is_sponsored: cb.checked }); });
}

/**
 * Filter the members list by the chosen value and redraw.
 */
export function admMembersFilter() {
  _admMemberStatusFilter = $("#adm_mem_status")?.value || "";
  _admMemberTierFilter   = $("#adm_mem_tier")?.value   || "";
  _admMemberSectorFilter = $("#adm_mem_sector")?.value || "";
  renderAdminMembers();
}

/* ── Membership requests ─────────────────────────────────────────────── */

let _reqFilter = "pending";
const TIER_LABEL = { bacc: "BACC Member", baicte: "BAICT&E Member", open: "Open Listing" };

/**
 * Update the pending count on the tab and the attention bar at the top of the console.
 * @param {number} [n] known count; fetched when omitted
 */
async function refreshReqBadge(n) {
  if (n === undefined) { const r = await _svc.getMembershipRequests("pending"); n = r ? r.pending : 0; }
  const b = $("#admReqN"); if (b) { b.hidden = !n; b.textContent = String(n); }
  const bar = $("#admReqBar"); if (bar) {
    bar.hidden = !n || state.ADMIN.section === "requests";
    const t = $("#admReqTxt"); if (t) t.textContent = n === 1 ? "1 membership request is waiting for your decision" : `${n} membership requests are waiting for your decision`;
  }
}

/**
 * Load and draw the membership requests queue.
 */
export async function paintAdminRequests() {
  const body = $("#adm_body"); if (!body) return;
  body.innerHTML = `<div class="thinking" role="status" style="margin-top:16px"><div><b>Loading requests…</b></div></div>`;
  const r = await _svc.getMembershipRequests(_reqFilter);
  if (state.ADMIN.section !== "requests") return;
  const list = r?.requests || [];
  refreshReqBadge(r ? r.pending : undefined);
  const chip = (k, l) => `<button class="fbtn" aria-pressed="${_reqFilter === k}" onclick="admReqFilter('${k}')">${l}</button>`;
  const row = m => {
    const q = m.tier_request || {};
    const kind = q.status === "pending" ? ((m.tier || "open") === "open" ? "Upgrade request" : "Switch request") : q.status === "approved" ? "Approved" : "Rejected";
    const when = q.status === "pending" ? q.requested_at : q.decided_at;
    const acts = q.status === "pending"
      ? `<button class="btn btn-sm btn-primary" onclick="admReqApprove('${esc(m._id)}')">${ico("check")} Approve</button><button class="btn btn-sm" onclick="admReqAskReject('${esc(m._id)}')">${ico("x")} Reject</button>`
      : `<span class="tag ${q.status === "approved" ? "green" : ""}">${q.status === "approved" ? "Approved" : "Rejected"}</span>`;
    return `<div class="rq" id="rq_${esc(m._id)}">
      <div><h3>${esc(m.company_name || "")} <span class="tag">${esc(kind)}</span></h3>
        <div class="meta">Wants <b>${esc(TIER_LABEL[q.requested_tier] || q.requested_tier || "")}</b>${q.status === "pending" ? ` · now ${esc(TIER_LABEL[m.tier || "open"])}` : ""} · ${when ? esc(fmtDate(when)) : ""}<br>${esc(m.contact_person || "")}${m.email ? ` · <span style="user-select:all">${esc(m.email)}</span>` : ""}${m.country_name ? ` · ${esc(m.country_name)}` : ""}${m.sector ? ` · ${esc(m.sector)}` : ""}${m.website ? `<br><a href="${esc(m.website)}" target="_blank" rel="noopener">${esc(m.website)}</a>` : ""}${m.review_status === "needs_review" ? `<br><b style="color:#C23B3B">Flagged by the duplicate check. Look at it before approving.</b>` : ""}${q.status === "rejected" && q.reject_reason ? `<br>Reason: ${esc(q.reject_reason)}` : ""}</div></div>
      <div class="acts">${acts}</div>
      <div class="why" id="why_${esc(m._id)}"><input type="text" id="why_in_${esc(m._id)}" maxlength="300" placeholder="Reason shown to the member (optional)"><button class="btn btn-sm btn-danger" onclick="admReqReject('${esc(m._id)}')">Confirm reject</button><button class="btn btn-sm" onclick="admReqAskReject('${esc(m._id)}',true)">Cancel</button></div>
    </div>`;
  };
  body.innerHTML = `
    <div class="top" style="margin-top:16px;flex-wrap:wrap;gap:8px">
      <div class="toolbar" style="margin:0">${chip("pending", "Waiting")}${chip("approved", "Approved")}${chip("rejected", "Rejected")}${chip("all", "All")}</div>
      <button class="btn btn-sm" onclick="admSection('requests')">${ico("refresh")} Refresh</button>
    </div>
    ${list.length ? list.map(row).join("") : `<div class="empty" style="margin-top:24px">${ico("shield")} ${_reqFilter === "pending" ? "No requests are waiting. New BACC or BAICT&amp;E requests will show up here." : "Nothing to show here yet."}</div>`}`;
}

/**
 * Switch the queue filter.
 * @param {string} k pending | approved | rejected | all
 */
export function admReqFilter(k) { _reqFilter = k; paintAdminRequests(); }

/**
 * Show or hide the reason box under a request.
 * @param {string} id member id
 * @param {boolean} [hide] close instead of open
 */
export function admReqAskReject(id, hide) {
  const w = $("#why_" + id); if (!w) return;
  w.classList.toggle("show", !hide);
  if (!hide) $("#why_in_" + id)?.focus();
}

/**
 * Approve a request and refresh the queue.
 * @param {string} id member id
 */
export async function admReqApprove(id) {
  if (await _svc.decideMembership(id, "approve")) paintAdminRequests();
}

/**
 * Reject a request with the typed reason and refresh the queue.
 * @param {string} id member id
 */
export async function admReqReject(id) {
  const reason = ($("#why_in_" + id)?.value || "").trim();
  if (await _svc.decideMembership(id, "reject", reason)) paintAdminRequests();
}

/* ── Admin Users ─────────────────────────────────────────────────────── */

let _admUsers = [];
let _admUsersLoaded = false;
let _admUsersLoading = false;

/**
 * Load (if needed) and draw the admin users section.
 */
export async function paintAdminUsers() {
  const body = $("#adm_body"); if (!body) return;
  if (_admUsersLoading) return;
  if (!_admUsersLoaded) {
    _admUsersLoading = true;
    body.innerHTML = `<div class="thinking" role="status" style="margin-top:16px"><div class="radar"><svg viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="20" stroke="var(--line)" stroke-width="2"/><path d="M22 2 a20 20 0 0 1 20 20" stroke="var(--blue-bright)" stroke-width="2.5" stroke-linecap="round"/></svg></div><div><b>Loading users…</b></div></div>`;
    _admUsers = await _svc.getUsers({ limit: 200 });
    _admUsersLoaded = true;
    _admUsersLoading = false;
  }
  if (state.ADMIN.section !== 'users') return;
  renderAdminUsers();
}

/**
 * Draw the admin users UI from cached data.
 */
let _admUsersQ = "";
let _admUsersRole = "";
function renderAdminUsers() {
  const body = $("#adm_body"); if (!body) return;
  const myUid = (() => { try { const t = localStorage.getItem("wta_token"); if (!t) return null; const p = t.split(".")[1]; return JSON.parse(atob(p)).uid; } catch { return null; } })();
  const q = _admUsersQ.trim().toLowerCase();
  let list = _admUsers;
  if (_admUsersRole) list = list.filter(u => (u.role || "member") === _admUsersRole);
  if (q) list = list.filter(u => JSON.stringify([u.email, u.full_name, u.name, u.member]).toLowerCase().includes(q));
  const init = n => String(n || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();

  body.innerHTML = `
    <div class="ov-card">
      <div class="ov-head">
        <div><h2>Users</h2><p class="muted">Everyone who can sign in, with their business and contact details.</p></div>
        <div class="ov-tools"><span class="ov-total"><b>${list.length}</b> of ${_admUsers.length}</span><button class="icon-btn" onclick="admUsersRefresh()" aria-label="Refresh" title="Refresh">${ico("refresh")}</button></div>
      </div>
      <div class="ov-bar">
        <div class="ov-find" style="margin-left:0;max-width:420px"><span class="si">${ico("search")}</span><input id="adm_user_q" placeholder="Search name, email, phone or company…" value="${esc(_admUsersQ)}" aria-label="Search users"></div>
        <select id="adm_user_role" aria-label="Filter by role" onchange="admUsersRoleFilter(this.value)"><option value="">All roles</option><option value="member" ${_admUsersRole === "member" ? "selected" : ""}>Members</option><option value="admin" ${_admUsersRole === "admin" ? "selected" : ""}>Admins</option></select>
      </div>
      ${list.length ? `<div class="atbl-wrap ov-wrap"><table class="atbl ov-tbl"><thead><tr><th>User</th><th>Company</th><th>Phone</th><th>Membership</th><th>Last sign-in</th><th>Joined</th><th>Role</th><th></th></tr></thead><tbody>
        ${list.map(u => {
          const isSelf = u._id === myUid || u.id === myUid;
          const m = u.member || {};
          const nm = u.full_name || u.name || m.contact || "";
          return `<tr>
            <td><div class="ov-user"><span class="ov-av">${esc(init(nm || u.email))}</span><div><b>${esc(nm || "—")}</b><div class="muted" style="font-size:12.5px;user-select:all">${esc(u.email || "")}</div></div></div></td>
            <td>${m.company ? `<b>${esc(m.company)}</b><div class="muted" style="font-size:12px">${esc([m.country, m.sector].filter(Boolean).join(" · "))}</div>` : `<span class="muted">No business listing</span>`}</td>
            <td class="muted" style="white-space:nowrap">${esc(m.phone || "—")}</td>
            <td>${m.tier ? `<span class="tag plain">${esc(m.tier)}</span>${m.status ? `<span class="tag" style="margin-left:6px">${esc(m.status)}</span>` : ""}` : `<span class="muted">—</span>`}</td>
            <td class="muted" style="font-size:12.5px;white-space:nowrap">${u.last_login_at ? esc(fmtDate(u.last_login_at)) : "Never"}</td>
            <td class="muted" style="font-size:12.5px;white-space:nowrap">${esc(fmtDate(u.createdAt || u.created_at))}</td>
            <td>${isSelf
              ? `<span class="tag" title="You cannot change your own role">${esc(u.role || "member")}</span>`
              : `<select class="adm-user-role" data-id="${esc(u._id || u.id || "")}" style="font-size:13px;padding:5px 9px;border-radius:8px;border:1px solid var(--line);background:var(--surface)"><option value="member" ${u.role === "member" ? "selected" : ""}>member</option><option value="admin" ${u.role === "admin" ? "selected" : ""}>admin</option></select>`}</td>
            <td style="text-align:right"><button class="ov-fbtn" onclick="admUserView('${esc(u._id || u.id || "")}')">${ico("eye")}View</button></td>
          </tr>`;
        }).join("")}
      </tbody></table></div>` : `<div class="empty" style="margin:16px">${ico("user")} No users match.</div>`}
    </div>`;

  const qi = $("#adm_user_q");
  if (qi) qi.oninput = e => { _admUsersQ = e.target.value; const pos = e.target.selectionStart; renderAdminUsers(); const n = $("#adm_user_q"); n.focus(); n.setSelectionRange(pos, pos); };
  $$(".adm-user-role").forEach(sel => {
    sel.onchange = async () => {
      const id = sel.dataset.id;
      const u0 = _admUsers.find(x => (x._id || x.id) === id);
      const prev = (u0 && u0.role) || "member";
      const next = sel.value;
      if (next === prev) return;
      const who = (u0 && (u0.full_name || u0.email)) || "this user";
      const makeAdmin = next === "admin";
      const sure = await confirmBox(makeAdmin
        ? { title: `Make ${who} an admin?`, message: "An admin can approve or reject membership requests, edit or remove members and listings, publish news, read contact messages and change other users' roles. They will be signed out now and must log in again to get admin access.", confirmText: "Yes, make admin" }
        : { title: `Remove admin access from ${who}?`, message: "They will lose access to the Admin console and become a normal member. They will be signed out now and must log in again.", confirmText: "Yes, remove admin" });
      if (!sure) { sel.value = prev; return; }
      const ok = await _svc.updateUserRole(id, next);
      if (ok) { if (u0) u0.role = next; } else { sel.value = prev; }
    };
  });
}

/**
 * Reload the users in the background and redraw without a loading screen.
 */
export async function admUsersRefresh() {
  const btn = $(".ov-tools .icon-btn"); if (btn) btn.classList.add("ov-spin");
  _admUsers = (await _svc.getUsers({ limit: 200 })) || [];
  _admUsersLoaded = true;
  if (state.ADMIN.section === 'users') renderAdminUsers();
}

/**
 * Filter users by role.
 * @param {string} r role
 */
export function admUsersRoleFilter(r) { _admUsersRole = r; renderAdminUsers(); }

/* ── Admin Activity (click tracking of members who agreed) ──────────── */

let _admActUser = null, _admActPage = 1, _admActType = "", _admActQ = "";

let _admDet = null;
const ADM_DET_N = 8;
/**
 * Draw one card of the admin member-activity detail ("v" viewed table, "s" searches) at its current page.
 * @param {string} k "v" or "s"
 */
function paintAdmDetail(k) {
  if (!_admDet) return;
  const { d, items, pg } = _admDet;
  const el = $(k === "v" ? "#amv" : "#ams"); if (!el) return;
  const all = k === "v" ? items : (d.searches || []);
  const pages = Math.max(1, Math.ceil(all.length / ADM_DET_N));
  if (pg[k] >= pages) pg[k] = pages - 1;
  const cur = pg[k], list = all.slice(cur * ADM_DET_N, cur * ADM_DET_N + ADM_DET_N);
  const pager = all.length > ADM_DET_N ? `<div class="ac-pg" style="padding:10px 18px"><span>${cur * ADM_DET_N + 1}–${Math.min(all.length, cur * ADM_DET_N + ADM_DET_N)} of ${all.length}</span><span><button class="pgb" ${cur <= 0 ? "disabled" : ""} onclick="admDetPage('${k}',-1)" aria-label="Previous">${ico("back")}</button><button class="pgb" ${cur >= pages - 1 ? "disabled" : ""} onclick="admDetPage('${k}',1)" aria-label="Next">${ico("arrow")}</button></span></div>` : "";
  if (k === "v") {
    el.innerHTML = `<div class="ov-head"><div><h2>Viewed</h2><p class="muted">Directory and funding listings, newest first.</p></div><span class="ov-total"><b>${all.length}</b></span></div>
      ${all.length ? `<div class="atbl-wrap ov-wrap"><table class="atbl ov-tbl"><thead><tr><th>Listing</th><th>Type</th><th>Details</th><th>When</th></tr></thead><tbody>${list.map(x => `<tr><td><b>${esc(x.name)}</b></td><td><span class="tag ${x.t === "Funding" ? "gold" : ""}">${x.t}</span></td><td class="muted" style="font-size:13px">${esc([x.kind, x.sector, x.country].filter(Boolean).join(" · ") || "—")}</td><td class="muted" style="font-size:12.5px;white-space:nowrap">${esc(ago(x.at))}</td></tr>`).join("")}</tbody></table></div>${pager}` : `<div class="empty" style="margin:16px">${ico("eye")} Nothing viewed yet.</div>`}`;
  } else {
    el.innerHTML = `<div class="ov-head"><div><h2>Searches</h2><p class="muted">What they asked the AI matcher.</p></div><span class="ov-total"><b>${all.length}</b></span></div>
      ${all.length ? `<ul class="am-ul">${list.map(x => `<li><span class="ac-ic">${ico("search")}</span><div class="ac-tx"><b>${esc(x.intent || "(empty)")}</b><span>${x.goal ? "Looking to " + esc(x.goal) : "—"}</span></div><time>${esc(ago(x.at))}</time></li>`).join("")}</ul>${pager}` : `<div class="empty" style="margin:16px">${ico("search")} No searches yet.</div>`}`;
  }
}
/**
 * Move a card of the admin member-activity detail to the previous or next page.
 * @param {string} k "v" or "s"
 * @param {number} dlt -1 or 1
 */
export function admDetPage(k, dlt) { if (!_admDet) return; _admDet.pg[k] = Math.max(0, _admDet.pg[k] + dlt); paintAdmDetail(k); }

/**
 * Load (if needed) and draw the admin activity section.
 */
export async function paintAdminActivity() {
  const body = $("#adm_body"); if (!body) return;
  body.innerHTML = `<div class="thinking" role="status" style="margin-top:16px"><div class="radar"><svg viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="20" stroke="var(--line)" stroke-width="2"/><path d="M22 2 a20 20 0 0 1 20 20" stroke="var(--blue-bright)" stroke-width="2.5" stroke-linecap="round"/></svg></div><div><b>Loading activity…</b></div></div>`;
  const ini = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map(x => x[0]).join("").toUpperCase();
  const track = (c) => c === "granted" ? `<span class="tr-pill on">On</span>` : c === "withdrawn" || c === "declined" ? `<span class="tr-pill off">Off</span>` : `<span class="tr-pill ask">Not asked yet</span>`;
  if (_admActUser) {
    const d = await _svc.getUserActivity(_admActUser, {});
    if (state.ADMIN.section !== 'activity') return;
    if (!d) { _admActUser = null; return paintAdminActivity(); }
    const u = d.user || {}, name = u.company || u.name || u.email || "Deleted user";
    _admDet = { d, name, u, items: [...(d.members || []).map(x => ({ ...x, t: "Directory" })), ...(d.funding || []).map(x => ({ ...x, t: "Funding" }))].sort((a, b) => b.at - a.at), pg: { v: 0, s: 0 } };
    const stat = (n, l) => `<div class="am-stat"><b>${n}</b><span>${l}</span></div>`;
    body.innerHTML = `
      <button class="linkish" style="margin-top:14px" onclick="admActBack()">&larr; All members</button>
      <div class="am-head">
        <span class="am-av">${esc(ini(name))}</span>
        <div class="am-id"><h2>${esc(name)}</h2><div class="muted">${esc(u.email || "")}${u.country ? " · " + esc(u.country) : ""}${u.sector ? " · " + esc(u.sector) : ""}</div></div>
        ${track(d.consent && d.consent.status)}
        <div class="am-stats">${stat((d.totals && d.totals.members) || 0, "Directory views")}${stat((d.totals && d.totals.funding) || 0, "Funding views")}${stat((d.searches || []).length, "Searches")}</div>
      </div>
      <div class="am-cols">
        <div class="ov-card" id="amv"></div>
        <div class="ov-card" id="ams"></div>
      </div>`;
    paintAdmDetail("v"); paintAdmDetail("s");
    return;
  }
  const r = await _svc.getUserActivitySummary({ q: _admActQ, page: _admActPage, limit: 25 });
  if (state.ADMIN.section !== 'activity') return;
  const pg = r.pagination;
  body.innerHTML = `
    <div class="ov-card">
      <div class="ov-head">
        <div><h2>Member activity</h2><p class="muted">What each member viewed and searched for. Click a member for details.</p></div>
        <div class="ov-tools"><span class="ov-total"><b>${pg.total}</b> member${pg.total === 1 ? "" : "s"}</span></div>
      </div>
      <div class="ov-bar"><div class="muted" style="font-size:12.5px"><b>Tracking</b> = the member agreed to have their clicks and page views recorded. Searches are always shown.</div><div class="ov-find"><span class="si">${ico("search")}</span><input id="adm_act_q" placeholder="Search email, name or company…" value="${esc(_admActQ)}" aria-label="Search activity"></div></div>
      ${r.users.length ? `<div class="atbl-wrap ov-wrap" data-server-paged><table class="atbl ov-tbl"><thead><tr><th>Member</th><th>Directory</th><th>Funding</th><th>Searches</th><th>Last active</th><th>Tracking</th><th></th></tr></thead><tbody>${r.users.map(u => `<tr onclick="admActOpen('${esc(u.user_id)}')" style="cursor:pointer">
          <td><div class="ov-user"><span class="ov-av">${esc(ini(u.company || u.name || u.email || "Deleted user"))}</span><div><b>${(u.company || u.name || u.email) ? esc(u.company || u.name || u.email) : `<span class="muted">Deleted user</span>`}</b><div class="muted" style="font-size:12.5px">${esc(u.email || "")}</div></div></div></td>
          <td>${u.members || 0}</td><td>${u.funding || 0}</td><td>${u.searches || 0}</td>
          <td class="muted" style="font-size:12.5px;white-space:nowrap">${u.last_at ? esc(ago(u.last_at)) : "—"}</td>
          <td>${track(u.consent)}</td><td style="text-align:right"><button class="ov-fbtn" onclick="admActOpen('${esc(u.user_id)}')">${ico("eye")}View</button></td></tr>`).join("")}</tbody></table></div>`
        : `<div class="empty" style="margin:16px">${ico("eye")} No activity recorded yet.</div>`}
      ${pagerHTML(pg.page, pg.pages, pg.total, pg.limit, "admActPage")}
    </div>`;
  const qi = $("#adm_act_q");
  if (qi) { let tm; qi.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { _admActQ = qi.value.trim(); _admActPage = 1; paintAdminActivity().then(() => { const n = $("#adm_act_q"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }); }, 300); }; }
}
/**
 * Open the detail view for one act record.
 * @param {string} id record id
 */
export function admActOpen(id) { _admActUser = id; _admActPage = 1; _admActType = ""; paintAdminActivity(); }
/**
 * Return from the act detail to the list.
 */
export function admActBack() { _admActUser = null; _admActPage = 1; paintAdminActivity(); }
/**
 * Go to another page of the act list.
 * @param {number} n number/index
 */
export function admActPage(n) { _admActPage = n; paintAdminActivity(); }
/**
 * Filter the act list by event type.
 * @param {string} t type/tab key
 */
export function admActType(t) { _admActType = t; _admActPage = 1; paintAdminActivity(); }

/* ── Admin Subscribers ───────────────────────────────────────────────── */

let _admSubs = [];
let _admSubsLoaded = false;
let _admSubsLoading = false;
let _admSubsTypeFilter = "";

/**
 * Load (if needed) and draw the admin subscribers section.
 */
export async function paintAdminSubscribers() {
  const body = $("#adm_body"); if (!body) return;
  if (_admSubsLoading) return;
  if (!_admSubsLoaded) {
    _admSubsLoading = true;
    body.innerHTML = `<div class="thinking" role="status" style="margin-top:16px"><div class="radar"><svg viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="20" stroke="var(--line)" stroke-width="2"/><path d="M22 2 a20 20 0 0 1 20 20" stroke="var(--blue-bright)" stroke-width="2.5" stroke-linecap="round"/></svg></div><div><b>Loading subscribers…</b></div></div>`;
    _admSubs = await _svc.getSubscriptions({ limit: 500 });
    _admSubsLoaded = true;
    _admSubsLoading = false;
  }
  if (state.ADMIN.section !== 'subscribers') return;
  renderAdminSubscribers();
}

/**
 * Draw the admin subscribers UI from cached data.
 */
let _admSubsQ = "";
function renderAdminSubscribers() {
  const body = $("#adm_body"); if (!body) return;
  const typeOf = (s) => s.type || s.subscription_type || "";
  const q = _admSubsQ.trim().toLowerCase();
  let list = _admSubsTypeFilter ? _admSubs.filter(s => typeOf(s) === _admSubsTypeFilter) : _admSubs;
  if (q) list = list.filter(s => String(s.email || "").toLowerCase().includes(q));
  const alerts = _admSubs.filter(s => typeOf(s) === "alerts").length;
  const newsletter = _admSubs.filter(s => typeOf(s) === "newsletter").length;
  const pill = (key, label, n) => `<button class="ov-pill" aria-pressed="${_admSubsTypeFilter === key}" onclick="admSubsFilter('${key}')">${label}<b>${n}</b></button>`;
  const label = (t) => t === "alerts" ? "News alerts" : t === "newsletter" ? "Newsletter" : "—";

  body.innerHTML = `
    <div class="ov-card">
      <div class="ov-head">
        <div><h2>Subscribers</h2><p class="muted">${FEATURES.newsletter?"People who signed up for news alerts or the monthly newsletter.":"People who signed up for news alerts."}</p></div>
        <div class="ov-tools"><span class="ov-total"><b>${list.length}</b> of ${_admSubs.length}</span><button class="icon-btn" onclick="admSubsRefresh()" aria-label="Refresh" title="Refresh">${ico("refresh")}</button></div>
      </div>
      <div class="ov-bar">
        <div class="ov-pills">${pill("", "All", _admSubs.length)}${pill("alerts", "News alerts", alerts)}${FEATURES.newsletter?pill("newsletter", "Newsletter", newsletter):""}</div>
        <div class="ov-find"><span class="si">${ico("search")}</span><input id="adm_subs_q" placeholder="Search email…" value="${esc(_admSubsQ)}" aria-label="Search subscribers"></div>
      </div>
      ${list.length ? `<div class="atbl-wrap ov-wrap"><table class="atbl ov-tbl"><thead><tr><th>Email</th><th>Subscribed to</th><th>Topics</th><th>Signed up</th><th></th></tr></thead><tbody>
        ${list.map(s => `<tr>
          <td style="user-select:all"><b>${esc(s.email || "")}</b></td>
          <td><span class="tag">${esc(label(typeOf(s)))}</span></td>
          <td>${(s.topics && s.topics.length) ? `<div class="ov-tag-list">${s.topics.map(t => `<span class="tag plain">${esc(t)}</span>`).join("")}</div>` : `<span class="muted">${esc(s.list || "—")}</span>`}</td>
          <td class="muted" style="font-size:12.5px;white-space:nowrap">${s.createdAt ? esc(fmtDate(s.createdAt)) : "—"}</td>
          <td style="text-align:right"><button class="ov-del" onclick="admSubsDel('${esc(s._id)}')">${ico("trash")}Remove</button></td>
        </tr>`).join("")}
      </tbody></table></div>` : `<div class="empty" style="margin:16px">${ico("bell")} No subscribers ${q || _admSubsTypeFilter ? "match" : "yet"}.</div>`}
    </div>`;
  const qi = $("#adm_subs_q");
  if (qi) qi.oninput = e => { _admSubsQ = e.target.value; const pos = e.target.selectionStart; renderAdminSubscribers(); const n = $("#adm_subs_q"); n.focus(); n.setSelectionRange(pos, pos); };
}

/**
 * Reload the subscribers in the background and redraw without a loading screen.
 */
export async function admSubsRefresh() {
  const btn = $(".ov-tools .icon-btn"); if (btn) btn.classList.add("ov-spin");
  _admSubs = (await _svc.getSubscriptions({ limit: 500 })) || [];
  _admSubsLoaded = true;
  if (state.ADMIN.section === 'subscribers') renderAdminSubscribers();
}

/**
 * Filter the subs list by the chosen value and redraw.
 * @param {string} t type/tab key
 */
export function admSubsFilter(t) { _admSubsTypeFilter = t; renderAdminSubscribers(); }

/**
 * Remove one subscriber after a centered confirmation popup.
 * @param {string} id record id
 */
export async function admSubsDel(id) {
  if (!(await confirmBox({ title: "Remove this subscriber?", message: "They will stop receiving emails from you.", confirmText: "Remove" }))) return;
  const ok = await _svc.deleteSubscription(id);
  if (ok) { _admSubs = _admSubs.filter(s => s._id !== id); renderAdminSubscribers(); }
}

/* ── Admin Contact ───────────────────────────────────────────────────── */

const CONTACT_STATUSES = ["new","read","replied"];
const CONTACT_STATUS_COLOR = { new:"color:var(--blue-text)", read:"color:var(--text-soft)", replied:"color:var(--green-text)" };

let _admContact = [];
let _admContactLoaded = false;
let _admContactLoading = false;
let _admContactStatusFilter = "";

/**
 * Load (if needed) and draw the admin contact section.
 */
export async function paintAdminContact() {
  const body = $("#adm_body"); if (!body) return;
  if (_admContactLoading) return;
  if (!_admContactLoaded) {
    _admContactLoading = true;
    body.innerHTML = `<div class="thinking" role="status" style="margin-top:16px"><div class="radar"><svg viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="20" stroke="var(--line)" stroke-width="2"/><path d="M22 2 a20 20 0 0 1 20 20" stroke="var(--blue-bright)" stroke-width="2.5" stroke-linecap="round"/></svg></div><div><b>Loading messages…</b></div></div>`;
    _admContact = await _svc.getContactMessages({ limit: 200 });
    _admContactLoaded = true;
    _admContactLoading = false;
  }
  if (state.ADMIN.section !== 'contact') return;
  renderAdminContact();
}

/**
 * Draw the admin contact-messages UI from cached data.
 */
let _admContactQ = "";
function renderAdminContact() {
  const body = $("#adm_body"); if (!body) return;
  const q = _admContactQ.trim().toLowerCase();
  let list = _admContactStatusFilter ? _admContact.filter(c => c.status === _admContactStatusFilter) : _admContact;
  if (q) list = list.filter(c => JSON.stringify([c.name, c.email, c.subject, c.message]).toLowerCase().includes(q));
  const counts = {};
  CONTACT_STATUSES.forEach(s => counts[s] = _admContact.filter(c => c.status === s).length);
  const pill = (key, label, n, dot) => `<button class="ov-pill" aria-pressed="${_admContactStatusFilter === key}" onclick="admContactFilter('${key}')">${dot ? `<i class="ov-dot" style="background:${dot}"></i>` : ""}${label}<b>${n}</b></button>`;

  body.innerHTML = `
    <div class="ov-card">
      <div class="ov-head">
        <div><h2>Contact messages</h2><p class="muted">Messages sent through the Contact page. Reply here and the email goes out under your name.</p></div>
        <div class="ov-tools"><span class="ov-total"><b>${list.length}</b> of ${_admContact.length}</span><button class="icon-btn" onclick="admContactRefresh()" aria-label="Refresh" title="Refresh">${ico("refresh")}</button></div>
      </div>
      <div class="ov-bar">
        <div class="ov-pills">${pill("", "All", _admContact.length, "")}${pill("new", "New", counts.new || 0, "#2563eb")}${pill("read", "Read", counts.read || 0, "#94a3b8")}${pill("replied", "Replied", counts.replied || 0, "#16a34a")}</div>
        <div class="ov-find"><span class="si">${ico("search")}</span><input id="adm_contact_q" placeholder="Search name, email, message…" value="${esc(_admContactQ)}" aria-label="Search messages"></div>
      </div>
      ${list.length ? `<div class="atbl-wrap ov-wrap"><table class="atbl ov-tbl"><thead><tr><th>From</th><th>Subject</th><th>Message</th><th>Received</th><th>Status</th><th></th></tr></thead><tbody>
        ${list.map(c => `<tr>
          <td><b>${esc(c.name || "")}</b><div class="muted" style="font-size:12.5px;user-select:all">${esc(c.email || "")}</div></td>
          <td class="muted" style="font-size:13.5px;max-width:200px">${esc(c.subject || "—")}</td>
          <td class="muted" style="font-size:13.5px;max-width:280px"><div style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(c.message || "—")}</div></td>
          <td class="muted" style="font-size:12.5px;white-space:nowrap">${c.createdAt ? esc(fmtDate(c.createdAt)) : "—"}</td>
          <td><span class="tag" style="${CONTACT_STATUS_COLOR[c.status] || ""}">${esc(c.status || "new")}</span></td>
          <td style="text-align:right"><button class="ov-fbtn" onclick="admContactReply('${esc(c._id)}')">${ico("send")}${c.status === "replied" ? "View / reply again" : "Reply"}</button></td>
        </tr>`).join("")}
      </tbody></table></div>` : `<div class="empty" style="margin:16px">${ico("send")} No contact messages ${_admContactStatusFilter || q ? "match" : "yet"}.</div>`}
    </div>`;
  const qi = $("#adm_contact_q");
  if (qi) qi.oninput = e => { _admContactQ = e.target.value; const pos = e.target.selectionStart; renderAdminContact(); const n = $("#adm_contact_q"); n.focus(); n.setSelectionRange(pos, pos); };
}

/**
 * Reload the messages in the background and redraw without a loading screen.
 */
export async function admContactRefresh() {
  const btn = $(".ov-tools .icon-btn"); if (btn) btn.classList.add("ov-spin");
  _admContact = (await _svc.getContactMessages({ limit: 200 })) || [];
  _admContactLoaded = true;
  if (state.ADMIN.section === 'contact') renderAdminContact();
}

/**
 * Open the reply popup for one contact message. The mail is sent from the server under the signed-in admin's name.
 * @param {string} id message id
 */
export function admContactReply(id) {
  const c = _admContact.find(x => x._id === id); if (!c) return;
  const me = (LocalStorage.userDetails && LocalStorage.userDetails.email) || (state.USER && state.USER.email) || "your admin account";
  const old = $("#rpOv"); if (old) old.remove();
  const ov = document.createElement("div"); ov.className = "fe-ov"; ov.id = "rpOv";
  ov.innerHTML = `<div class="fe-card rp-card" role="dialog" aria-modal="true" aria-label="Reply to message">
    <div class="fe-head"><div><h2>Reply to ${esc(c.name || "message")}</h2><p class="muted" style="margin:2px 0 0;font-size:13.5px">To ${esc(c.email || "")}${c.subject ? " · " + esc(c.subject) : ""}</p></div><button type="button" class="fe-x" aria-label="Close">×</button></div>
    <div class="rp-orig"><span class="muted" style="font-size:12px;text-transform:uppercase;letter-spacing:.04em">Their message · ${c.createdAt ? esc(fmtDate(c.createdAt)) : ""}</span><div style="margin-top:4px;white-space:pre-wrap">${esc(c.message || "")}</div></div>
    ${c.reply_message ? `<div class="rp-orig" style="background:var(--green-soft,#e7f6ec)"><span class="muted" style="font-size:12px;text-transform:uppercase;letter-spacing:.04em">Last reply${c.replied_by ? " by " + esc(c.replied_by) : ""}${c.replied_at ? " · " + esc(fmtDate(c.replied_at)) : ""}</span><div style="margin-top:4px;white-space:pre-wrap">${esc(c.reply_message)}</div></div>` : ""}
    <p class="muted rp-from">Sent from your account: <b>${esc(me)}</b>. Replies from ${esc(c.name || "them")} come back to this address.</p>
    <div class="field"><label for="rp_msg">Your reply <span class="req">*</span></label><textarea id="rp_msg" maxlength="3000" placeholder="Write your reply…"></textarea><div class="err-msg">Write a reply first</div></div>
    <div class="fe-foot"><button type="button" class="btn btn-ghost" id="rp_cancel">Cancel</button><button type="button" class="btn btn-primary" id="rp_send">${ico("send")} Send reply</button></div>
  </div>`;
  document.body.appendChild(ov); document.body.style.overflow = "hidden";
  const key = e => { if (e.key === "Escape") close(); };
  const close = () => { ov.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", key); };
  document.addEventListener("keydown", key);
  ov.onclick = e => { if (e.target === ov) close(); };
  ov.querySelector(".fe-x").onclick = close;
  ov.querySelector("#rp_cancel").onclick = close;
  const ta = ov.querySelector("#rp_msg"); ta.focus();
  ov.querySelector("#rp_send").onclick = async () => {
    const msg = ta.value.trim();
    const err = ov.querySelector(".err-msg");
    if (msg.length < 2) { err.style.display = "block"; ta.focus(); return; }
    err.style.display = "none";
    const btn = ov.querySelector("#rp_send"); btn.disabled = true; btn.textContent = "Sending…";
    const r = await _svc.replyContact(id, msg);
    if (r) {
      Object.assign(c, r.record || { status: "replied", reply_message: msg });
      close();
      toast("Reply sent", `Emailed to ${c.email}.`);
      renderAdminContact();
    } else { btn.disabled = false; btn.innerHTML = `${ico("send")} Send reply`; }
  };
}

/**
 * Filter the contact list by the chosen value and redraw.
 * @param {string} s value
 */
export function admContactFilter(s) { _admContactStatusFilter = s; renderAdminContact(); }

/* inline handlers in the markup call these by name */

