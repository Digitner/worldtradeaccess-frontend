/* eslint-disable */
import { ICONS } from '../constant/icons.js';
import { IMG } from '../constant/images.js';
import { PILLAR_IMG } from '../constant/pillars.js';

/**
 * Inline SVG icon by name.
 * @param {number} n number/index
 * @param {string} cls extra CSS class
 */
export function ico(n,cls){return `<svg class="ico ${cls||''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]||ICONS.globe}</svg>`;}

/* ================= reference data ================= */

export const $=(s,r=document)=>r.querySelector(s);

export const $$=(s,r=document)=>[...r.querySelectorAll(s)];

/**
 * Escape text for safe use inside HTML.
 * @param {string} s value
 */
export function esc(s){return (s==null?"":String(s)).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

/**
 * Escape text, then turn **x** into <b>x</b>.
 * @param {string} s value
 */
/**
 * Turn company names inside an answer into links to their listing. `list` holds {id, name}; the first mention of
 * each name is linked. Text is escaped first, so a name cannot inject markup.
 * @param {string} text answer text (may contain **bold**)
 * @param {{id: string, name: string}[]} list members that may be named
 * @returns {string} safe HTML
 */
export function linkNames(text,list){
  let html=bold(text);
  const seen=new Set();
  const items=(list||[]).filter(x=>x&&x.id&&x.name&&!seen.has(x.id)&&seen.add(x.id)).sort((a,b)=>b.name.length-a.name.length);
  const stash=[];
  items.forEach(({id,name})=>{
    const e=esc(name).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
    const re=new RegExp("(^|[^\\w>])("+e+")(?![\\w])");
    html=html.replace(re,(m,pre,nm)=>{stash.push(`<a class="alink" href="#/member/${encodeURIComponent(id)}" title="Open ${esc(name)}'s listing">${nm}</a>`);return pre+"\u0000"+(stash.length-1)+"\u0000";});
  });
  return html.replace(/\u0000(\d+)\u0000/g,(m,i)=>stash[Number(i)]);
}

export function bold(s){return esc(s).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>");}

/**
 * Up to two initials of a name.
 * @param {string} s value
 */
export function initialsOf(s){return (s||"?").split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase()||"?";}

/**
 * Word count.
 * @param {string} s value
 */
export function wc(s){return s.trim()?s.trim().split(/\s+/).length:0;}

/**
 * Read JSON from localStorage with a fallback.
 * @param {string} k key
 * @param {*} fb fallback value
 */
export function load(k,fb){try{const v=localStorage.getItem(k);return v?JSON.parse(v):fb;}catch(e){return fb;}}

/**
 * Write JSON to localStorage, ignoring quota/privacy errors.
 * @param {string} k key
 * @param {string} v value
 */
export function save(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}

/**
 * Look up a bundled image by key.
 * @param {string} key key
 */
export function img(key){return IMG[key]||"";}

/**
 * Best available picture URL for a member.
 * @param {object} m member/listing record
 */
export function photo(m){return (m&&m.cover_url)||(m&&m.image_url)||img(m&&m.img)||img(PILLAR_IMG[m&&(m.pillar||m.sector)])||"";}

/**
 * <img> tag, or an empty string when there is no source.
 * @param {string} src media URL
 * @param {string} alt alt text
 * @param {string} cls extra CSS class
 */
export function imgTag(src,alt,cls){return src?`<img ${cls?`class="${cls}"`:""} src="${esc(src)}" alt="${esc(alt||"")}" loading="lazy">`:"";}

/**
 * Milliseconds for a timestamp given in seconds (the API's createdAt), milliseconds or as a date string.
 * @param {number|string} ts timestamp
 * @returns {number} ms since 1970
 */
export function toMs(ts){if(typeof ts==="number"||/^\d+$/.test(String(ts||""))){const n=Number(ts);return n<1e11?n*1000:n;}return new Date(ts).getTime();}

/**
 * Date and time like "20 Nov 2026, 15:42". Accepts seconds (the API's createdAt), milliseconds or an ISO string.
 * @param {number|string} ts timestamp
 */
export function fmtDate(ts){try{return new Date(toMs(ts)).toLocaleString("en-GB",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});}catch(e){return "";}}

/**
 * Short date like "20 Nov".
 * @param {number} ts timestamp (ms)
 */
export function fmtShort(ts){try{return new Date(toMs(ts)).toLocaleDateString("en-GB",{day:"numeric",month:"short"});}catch(e){return "";}}

/** @param {string} v @returns {boolean} true when v looks like name@host.tld */
export function isEmail(v){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);}

