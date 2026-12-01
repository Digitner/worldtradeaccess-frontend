/* eslint-disable */
import { toast } from '../components/Toasts/toast.js';

const ZONES = new WeakMap();
let started = false;
let overZone = null;

function accepts(file, accept) {
  if (!accept) return true;
  const list = accept.split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  const name = (file.name || "").toLowerCase();
  const type = (file.type || "").toLowerCase();
  return list.some(a => a.startsWith(".") ? name.endsWith(a) : a.endsWith("/*") ? type.startsWith(a.slice(0, -1)) : type === a);
}

function kindWord(accept) {
  const a = (accept || "").toLowerCase();
  if (a.includes("video") && a.includes("image")) return "photo or video";
  if (a.includes("video")) return "video";
  if (a.includes("image")) return "image";
  return "file";
}

const withArticle = w => (/^[aeiou]/i.test(w) ? "an " : "a ") + w;

function zoneFor(input) {
  return input.closest(".field") || input.closest("label")?.parentElement || input.parentElement;
}

function attach(input) {
  if (input.dataset.dz) return;
  const zone = zoneFor(input);
  if (!zone || ZONES.has(zone)) { input.dataset.dz = "1"; return; }
  input.dataset.dz = "1";
  ZONES.set(zone, input);
  zone.classList.add("dz");
  zone.setAttribute("data-dz-word", kindWord(input.accept));
  if (!zone.querySelector(".dz-hint") && !input.closest("label")) {
    const h = document.createElement("div");
    h.className = "dz-hint";
    h.textContent = `You can also drag and drop ${withArticle(kindWord(input.accept))} here.`;
    zone.appendChild(h);
  }
}

function scan(root) {
  (root.querySelectorAll ? root.querySelectorAll('input[type="file"]') : []).forEach(attach);
}

function hasFiles(e) {
  return !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files");
}

function zoneOf(e) {
  const z = e.target.closest && e.target.closest(".dz");
  return z && ZONES.has(z) ? z : null;
}

function setOver(z) {
  if (overZone === z) return;
  overZone?.classList.remove("dz-over");
  overZone = z;
  overZone?.classList.add("dz-over");
}

/**
 * Let people drop a file onto any file picker. Every `<input type="file">` on the page (now or added later)
 * gets a drop area around it; dropping files fills the input and fires its normal `change` handler, so each
 * page's own validation and upload code runs exactly as if the file had been chosen with the button.
 */
export function initDropzones() {
  if (started) return;
  started = true;
  scan(document);
  new MutationObserver(muts => muts.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && (n.matches?.('input[type="file"]') ? attach(n) : scan(n))))).observe(document.body, { childList: true, subtree: true });

  document.addEventListener("dragenter", e => { if (hasFiles(e)) { e.preventDefault(); setOver(zoneOf(e)); } });
  document.addEventListener("dragover", e => {
    if (!hasFiles(e)) return;
    e.preventDefault(); // also stops the browser opening a file dropped outside a zone
    const z = zoneOf(e);
    setOver(z);
    e.dataTransfer.dropEffect = z ? "copy" : "none";
  });
  document.addEventListener("dragleave", e => { if (!e.relatedTarget || !document.contains(e.relatedTarget)) setOver(null); });
  document.addEventListener("drop", e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    const z = zoneOf(e);
    setOver(null);
    if (!z) return;
    const input = ZONES.get(z);
    if (!input || input.disabled) return;
    let files = Array.from(e.dataTransfer.files || []);
    const ok = files.filter(f => accepts(f, input.accept));
    if (!ok.length) { toast("Wrong file type", `Please drop ${withArticle(kindWord(input.accept))}.`, false); return; }
    if (!input.multiple && ok.length > 1) toast("One file at a time", "Only the first file was used.");
    files = input.multiple ? ok : ok.slice(0, 1);
    const dt = new DataTransfer();
    files.forEach(f => dt.items.add(f));
    input.files = dt.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
