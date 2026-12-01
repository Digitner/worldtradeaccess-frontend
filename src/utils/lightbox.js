/* eslint-disable */
import { esc, ico } from './helpers.js';

let cur = null;

/** Close the image viewer if it is open. */
export function closeLightbox() {
  if (!cur) return;
  const c = cur;
  cur = null;
  document.removeEventListener("keydown", c.onKey, true);
  c.root.remove();
  document.body.style.overflow = c.prevOverflow;
  if (c.returnTo && c.returnTo.focus) try { c.returnTo.focus(); } catch (e) {}
}

/**
 * Open the image viewer: one big picture, previous and next buttons, a counter, and a strip of all the pictures
 * to jump to any of them. Works with arrow keys, Escape and swipe.
 * @param {string[]} images picture URLs
 * @param {number} [start] index to show first
 * @param {string} [title] name shown at the top
 */
export function openLightbox(images, start = 0, title = "") {
  closeLightbox();
  const list = (images || []).filter(Boolean);
  if (!list.length) return;
  const n = list.length;
  let i = Math.max(0, Math.min(n - 1, start | 0));

  const root = document.createElement("div");
  root.className = "glb";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", (title ? title + " " : "") + "gallery");
  root.innerHTML = `
    <div class="glb-top"><span class="glb-title">${esc(title)}</span><span class="glb-count" id="glbCount"></span><button type="button" class="glb-x" id="glbClose" aria-label="Close gallery">${ico("x")}</button></div>
    <div class="glb-stage" id="glbStage">
      ${n > 1 ? `<button type="button" class="glb-nav prev" id="glbPrev" aria-label="Previous image">‹</button>` : ""}
      <img id="glbImg" alt="">
      ${n > 1 ? `<button type="button" class="glb-nav next" id="glbNext" aria-label="Next image">›</button>` : ""}
    </div>
    ${n > 1 ? `<div class="glb-strip" id="glbStrip" role="tablist" aria-label="All images">${list.map((u, k) => `<button type="button" role="tab" class="glb-th" data-k="${k}" aria-label="Show image ${k + 1}"><img src="${esc(u)}" alt=""></button>`).join("")}</div>` : ""}`;
  document.body.appendChild(root);
  const prevOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";

  const $i = (id) => root.querySelector("#" + id);
  const img = $i("glbImg");
  const show = (k) => {
    i = (k + n) % n;
    img.classList.remove("in");
    img.src = list[i];
    img.alt = `${title ? title + ", " : ""}image ${i + 1} of ${n}`;
    void img.offsetWidth;
    img.classList.add("in");
    $i("glbCount").textContent = n > 1 ? `${i + 1} / ${n}` : "";
    root.querySelectorAll(".glb-th").forEach((b, k) => {
      const on = k === i;
      b.classList.toggle("on", on);
      b.setAttribute("aria-selected", String(on));
      if (on) b.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    });
  };

  const onKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); closeLightbox(); }
    else if (e.key === "ArrowRight" && n > 1) { e.preventDefault(); show(i + 1); }
    else if (e.key === "ArrowLeft" && n > 1) { e.preventDefault(); show(i - 1); }
  };
  document.addEventListener("keydown", onKey, true);

  $i("glbClose").onclick = closeLightbox;
  const pv = $i("glbPrev"), nx = $i("glbNext");
  if (pv) pv.onclick = () => show(i - 1);
  if (nx) nx.onclick = () => show(i + 1);
  root.querySelectorAll(".glb-th").forEach((b) => { b.onclick = () => show(Number(b.dataset.k)); });
  // Clicking the dark area around the picture closes it.
  $i("glbStage").addEventListener("click", (e) => { if (e.target === e.currentTarget) closeLightbox(); });
  // Swipe.
  let sx = null;
  const stage = $i("glbStage");
  stage.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener("touchend", (e) => {
    if (sx === null || n < 2) return;
    const dx = e.changedTouches[0].clientX - sx;
    sx = null;
    if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1));
  });

  cur = { root, onKey, prevOverflow, returnTo: document.activeElement };
  show(i);
  $i("glbClose").focus();
}
