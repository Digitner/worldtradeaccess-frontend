/* eslint-disable */
/* My activity (browser only). Pages opened and clicks are kept in this browser (utils/activity.js);
   "recently viewed", introductions and deals come from the existing member APIs. */
import { NOTICE_VERSION, flushActivity, consentOf, consentState, currentUser, interests, myActivity, pageTitle, pullActivity, userCompany } from '../../utils/activity.js';
import { esc, fmtDate, fmtShort, ico } from '../../utils/helpers.js';
import { pageHead } from '../../components/Page/Page.js';
import { route } from '../../utils/router.js';
import useServices from '../Dashboard/hooks/useServices.js';
import APIRequest from '../../utils/APIRequest.js';
import ConfigAPIURL from '../../config/ConfigAPIURL.js';

const _svc = useServices();
let ACT_FILTER="all";
/**
 * Horizontal bar list HTML for activity counts.
 * @param {Array} rows rows
 */
export function barList(rows){const max=Math.max(1,...rows.map(r=>r[1]));return rows.length?`<div class="barl">${rows.map(([l,n])=>`<div class="barr" title="${esc(l)}: ${n}"><span class="bl">${esc(l)}</span><span class="bt"><i style="--w:${(n/max*100).toFixed(1)}%"></i></span><span class="bn">${n}</span></div>`).join("")}</div>`:`<p class="muted" style="margin:0">Nothing recorded yet.</p>`;}
/**
 * Count items by a key function, sorted high to low.
 * @param {Array} list items
 * @param {string} fn global handler name to call
 */
export function countBy(list,fn){const m=new Map();list.forEach(e=>{const k=fn(e);if(k)m.set(k,(m.get(k)||0)+1);});return [...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,7);}
/**
 * Download the member's own activity as CSV.
 */
export function downloadActivity(){const rows=[["Time","Type","What","Page"],...myActivity().map(e=>[new Date(e.at).toISOString(),e.type,e.label,pageTitle(e.page)])];const csv=rows.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(",")).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="my-worldtradeaccess-activity.csv";a.setAttribute("data-no-track","");document.body.appendChild(a);a.click();a.remove();}
let ACT_PAGE=1;const ACT_SIZE=15;
/**
 * Pager HTML (prev/next and counts).
 * @param {number} page current page
 * @param {number} pages page count
 * @param {number} total total items
 * @param {number} size page size
 * @param {string} fn global handler name to call
 * @returns {string}
 */
export function pagerHTML(page,pages,total,size,fn){
  if(pages<=1)return `<div class="pager"><span>${total} item${total===1?"":"s"}</span></div>`;
  const nums=[];for(let i=1;i<=pages;i++){if(i===1||i===pages||Math.abs(i-page)<=1)nums.push(i);else if(nums[nums.length-1]!=="…")nums.push("…");}
  return `<nav class="pager" data-no-track aria-label="Pages"><span>Showing ${(page-1)*size+1}-${Math.min(page*size,total)} of ${total}</span><span class="pg"><button class="pgb" ${page<=1?"disabled":""} onclick="${fn}(${page-1})" aria-label="Previous page">&larr;</button>${nums.map(n=>n==="…"?`<span class="gap">…</span>`:`<button class="pgb" ${n===page?'aria-current="page"':""} onclick="${fn}(${n})">${n}</button>`).join("")}<button class="pgb" ${page>=pages?"disabled":""} onclick="${fn}(${page+1})" aria-label="Next page">&rarr;</button></span></nav>`;
}
/**
 * Activity card HTML for the current filter and page.
 * @returns {string}
 */
function actCardHTML(){
  const act=myActivity(),pages=act.filter(e=>e.type==="Page"),clicks=act.filter(e=>e.type==="Link"||e.type==="Button");
  const list=ACT_FILTER==="pages"?pages:ACT_FILTER==="clicks"?clicks:act;
  const np=Math.max(1,Math.ceil(list.length/ACT_SIZE));if(ACT_PAGE>np)ACT_PAGE=np;if(ACT_PAGE<1)ACT_PAGE=1;
  const rows=list.slice((ACT_PAGE-1)*ACT_SIZE,ACT_PAGE*ACT_SIZE);
  return `<div class="dh"><h2>Recent activity</h2><div class="roles" data-no-track>${[["all","All",act.length],["pages","Pages",pages.length],["clicks","Clicks",clicks.length]].map(([k,l,n])=>`<button class="fbtn" aria-pressed="${ACT_FILTER===k}" onclick="setActFilter('${k}')">${l}<span class="n">${n}</span></button>`).join("")}</div></div>
      <div class="atbl-wrap" style="border:none"><table class="atbl" style="min-width:0"><thead><tr><th>When</th><th>What</th><th>Page</th></tr></thead><tbody>${rows.map(e=>`<tr style="cursor:default"><td class="when">${fmtDate(e.at)}</td><td>${esc(e.label||e.type)}</td><td>${esc(pageTitle(e.page))}</td></tr>`).join("")||`<tr><td colspan="3" class="muted">Nothing here yet.</td></tr>`}</tbody></table></div>
      ${pagerHTML(ACT_PAGE,np,list.length,ACT_SIZE,"setActPage")}`;
}
/**
 * Redraw the activity card.
 */
function paintActCard(){const c=document.getElementById("act_card");if(c)c.innerHTML=actCardHTML();}
/**
 * Filter activity by type and redraw.
 * @param {string} k key
 */
export function setActFilter(k){ACT_FILTER=k;ACT_PAGE=1;paintActCard();}
/**
 * Go to an activity page and redraw.
 * @param {number} n number/index
 */
export function setActPage(n){ACT_PAGE=n;paintActCard();const c=document.getElementById("act_card");if(c)c.scrollIntoView({block:"nearest",behavior:"smooth"});}
/**
 * Short "2 h ago" style time.
 * @param {number} t timestamp (ms)
 * @returns {string}
 */
export function ago(t){
  if(!t)return "";
  const m=Math.max(0,Math.round((Date.now()-t)/60000));
  if(m<1)return "just now";if(m<60)return m+" min ago";
  const h=Math.round(m/60);if(h<24)return h+" h ago";
  const d=Math.round(h/24);if(d<7)return d+" d ago";
  return fmtShort(t);
}
let ACT_SUM={members:[],funding:[],searches:[]};
const ACT_PG={members:0,funding:0,searches:0};
const ACT_N=5;
/**
 * HTML of one card (directory, funding or searches) at its current page.
 * @param {string} key members | funding | searches
 * @returns {string}
 */
function actBoxHTML(key){
  const ini=n=>String(n||"?").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
  const titles={members:"Directory",funding:"Funding",searches:"Searches"};
  const empty={members:["building","#/directory","Browse directory","No directory listings viewed yet."],funding:["coins","#/funding","Browse funding","No funding listings viewed yet."],searches:["search","#/search","Try the AI matcher","No searches yet."]}[key];
  const all=ACT_SUM[key]||[];
  const pages=Math.max(1,Math.ceil(all.length/ACT_N));
  if(ACT_PG[key]>=pages)ACT_PG[key]=pages-1;
  const cur=ACT_PG[key],list=all.slice(cur*ACT_N,cur*ACT_N+ACT_N);
  const li=key==="searches"
    ?list.map(x=>`<li><span class="ac-ic">${ico("search")}</span><div class="ac-tx"><b>${esc(x.intent||"(empty search)")}</b><span>${x.goal?"Looking to "+esc(x.goal):"—"}</span></div><time>${esc(ago(x.at))}</time></li>`)
    :list.map(m=>`<li><span class="ac-av">${esc(ini(m.name))}</span><div class="ac-tx"><b>${esc(m.name)}</b><span>${esc([m.kind,m.sector,m.country].filter(Boolean).join(" · ")||"—")}</span></div><time>${esc(ago(m.at))}</time></li>`);
  const body=all.length?`<ul class="ac-ul">${li.join("")}</ul>`:`<div class="ac-empty">${ico(empty[0])}<p>${empty[3]}</p><button class="btn btn-sm" onclick="go('${empty[1]}')">${empty[2]}</button></div>`;
  const pager=all.length>ACT_N?`<div class="ac-pg" data-no-track><span>${cur*ACT_N+1}–${Math.min(all.length,cur*ACT_N+ACT_N)} of ${all.length}</span><span><button class="pgb" ${cur<=0?"disabled":""} onclick="actCardPage('${key}',-1)" aria-label="Previous">${ico("back")}</button><button class="pgb" ${cur>=pages-1?"disabled":""} onclick="actCardPage('${key}',1)" aria-label="Next">${ico("arrow")}</button></span></div>`:"";
  return `<header><h2>${titles[key]}</h2>${all.length?`<span class="ac-n">${all.length}</span>`:""}</header>${body}${pager}`;
}
/**
 * Move one card to the previous or next page.
 * @param {string} key members | funding | searches
 * @param {number} d -1 or 1
 */
export function actCardPage(key,d){ACT_PG[key]=Math.max(0,ACT_PG[key]+d);const el=document.getElementById("acb_"+key);if(el)el.innerHTML=actBoxHTML(key);}
/**
 * The member's own view: three cards (directory, funding, searches) with their own pages.
 * @param {{members:object[],funding:object[],searches:object[]}} sum summary data
 * @returns {string}
 */
export function activitySummaryHTML(sum){
  ACT_SUM={members:sum.members||[],funding:sum.funding||[],searches:sum.searches||[]};
  ACT_PG.members=ACT_PG.funding=ACT_PG.searches=0;
  return `<div class="ac-grid">${["members","funding","searches"].map(k=>`<section class="ac-card" id="acb_${k}">${actBoxHTML(k)}</section>`).join("")}</div>`;
}
/**
 * Merge the server summary with what this browser saw, newest first, without repeats.
 * @param {object} srv server summary
 * @returns {object}
 */
function mergedSummary(srv){
  const act=myActivity().filter(e=>e.type==="View");
  const local=(re)=>act.filter(e=>re.test(e.page||"")).map(e=>({name:e.label,sector:e.sector||"",country:e.country||"",kind:e.goal||"",at:e.at,page:e.page}));
  const merge=(a,b)=>{const seen=new Set(),out=[];[...(a||[]),...b].sort((x,y)=>y.at-x.at).forEach(v=>{const k=String(v.name||"").toLowerCase();if(!k||seen.has(k))return;seen.add(k);out.push(v);});return out.slice(0,60);};
  return {members:merge(srv.members,local(/^#\/member/)),funding:merge(srv.funding,local(/^#\/deal/)),searches:srv.searches||[]};
}
/**
 * Render the activity page into the app container.
 * @param {HTMLElement} app mount node (#app)
 */
export async function viewActivity(app){
  app.innerHTML=`<section><div class="wrap"><div class="loading-shimmer" style="height:260px;border-radius:12px;margin-top:24px"></div></div></section>`;
  await pullActivity(true);
  try{await flushActivity();}catch(e){}
  let srv={};
  try{const r=await APIRequest.request("GET",ConfigAPIURL.myActivitySummary,"");if(r&&r.data&&r.data.responseCode===100)srv=r.data;}catch(e){}
  const USER=currentUser()||{};
  const cs=consentState(USER);
  app.innerHTML=`${pageHead(esc(userCompany(USER)),"My activity.","The companies, funding and searches you looked at. We use them to improve the matches we suggest for you.")}
  <section><div class="wrap">
    <div class="act-state ${cs==="granted"?"on":""}" data-no-track><span class="pstate ${cs==="granted"?"on":""}"><i></i>${cs==="granted"?`Tracking is on, since ${fmtShort(consentOf(USER).at)}`:"Tracking is off"}</span>
      <span class="act-btns">${cs==="granted"?`<button class="btn btn-sm" onclick="dashConsent('withdrawn')">Stop tracking</button>`:`<button class="btn btn-sm btn-primary" onclick="dashConsent('granted')">Agree to tracking</button>`}<button class="btn btn-sm" onclick="downloadActivity()">Download</button><button class="btn btn-sm" onclick="deleteMyActivity()">Delete my activity</button><button class="linkish" onclick="go('#/privacy')">Read the notice</button></span></div>
    ${cs==="granted"?activitySummaryHTML(mergedSummary(srv)):`<div class="empty">Agree to tracking to see the companies, funding and searches you looked at here.</div>`}
  </div></section>`;
}
