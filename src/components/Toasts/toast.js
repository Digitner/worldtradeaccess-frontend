/* eslint-disable */
import { $, esc, ico } from '../../utils/helpers.js';

/**
 * Show a transient notification.
 * @param {string} title title
 * @param {string} msg message
 * @param {boolean} [good] success style (true) or error style
 * @param {{duration?: number, onDone?: Function}} [opts] duration in ms shows a progress bar that empties over that time; onDone runs when it ends (not if the toast is closed early with close())
 * @returns {HTMLElement} the toast element (with a close() method)
 */
export function toast(title,msg,good=true,opts){
  const t=document.createElement("div");t.className="toast "+(good?"good":"bad");
  t.innerHTML=`<span class="ti">${good?ico("check"):ico("x")}</span><div><b>${esc(title)}</b>${msg?`<span>${esc(msg)}</span>`:""}</div>`;
  const ms=opts&&opts.duration?opts.duration:(good?4200:6000);
  if(opts&&opts.duration){const bar=document.createElement("i");bar.className="tbar";bar.style.animationDuration=ms+"ms";t.appendChild(bar);}
  $("#toasts").appendChild(t);
  let done=false;
  const hide=()=>{t.style.transition=".3s";t.style.opacity="0";setTimeout(()=>t.remove(),300);};
  const timer=setTimeout(()=>{done=true;hide();if(opts&&opts.onDone)opts.onDone();},ms);
  t.close=()=>{if(done)return;done=true;clearTimeout(timer);hide();};
  return t;
}
