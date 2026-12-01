/* eslint-disable */
import { esc, ico } from './helpers.js';

/**
 * Show a confirmation popup in the middle of the page (used instead of the browser's confirm box).
 * @param {{title?:string, message?:string, confirmText?:string, cancelText?:string, danger?:boolean}} o texts and style
 * @returns {Promise<boolean>} true when the person confirms, false when they cancel, press Esc or click outside
 */
export function confirmBox(o = {}) {
  return new Promise((resolve) => {
    const old = document.getElementById("cfOv"); if (old) old.remove();
    const ov = document.createElement("div");
    ov.className = "fe-ov"; ov.id = "cfOv";
    ov.innerHTML = `<div class="fe-card cf-card" role="alertdialog" aria-modal="true" aria-label="${esc(o.title || "Please confirm")}">
      <div class="cf-ic ${o.danger === false ? "" : "danger"}">${ico(o.danger === false ? "check" : "x")}</div>
      <h2>${esc(o.title || "Are you sure?")}</h2>
      ${o.message ? `<p class="muted">${esc(o.message)}</p>` : ""}
      <div class="cf-foot"><button type="button" class="btn btn-ghost" id="cfNo">${esc(o.cancelText || "Cancel")}</button><button type="button" class="btn ${o.danger === false ? "btn-primary" : "btn-danger"}" id="cfYes">${esc(o.confirmText || "Confirm")}</button></div>
    </div>`;
    document.body.appendChild(ov);
    document.body.style.overflow = "hidden";
    const done = (v) => { document.removeEventListener("keydown", key); ov.remove(); document.body.style.overflow = ""; resolve(v); };
    const key = (e) => { if (e.key === "Escape") done(false); if (e.key === "Enter") done(true); };
    document.addEventListener("keydown", key);
    ov.onclick = (e) => { if (e.target === ov) done(false); };
    ov.querySelector("#cfNo").onclick = () => done(false);
    ov.querySelector("#cfYes").onclick = () => done(true);
    ov.querySelector("#cfYes").focus();
  });
}
