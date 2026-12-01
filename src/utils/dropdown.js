/* eslint-disable */
/* Styled dropdown for every <select> on the site. The native select stays in the page (hidden) and keeps the
   value, so the existing forms, validation and change handlers work as before. */

const NATIVE_VALUE = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
const NATIVE_INDEX = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "selectedIndex");
const CHEV = '<svg class="dd-chev" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const TICK = '<svg class="dd-tick" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

let OPEN = null;

/**
 * Close the open dropdown list, if any.
 * @param {boolean} [focusBtn] give focus back to the button
 */
export function closeDropdown(focusBtn) {
  if (!OPEN) return;
  const o = OPEN;
  OPEN = null;
  o.pop.remove();
  o.btn.setAttribute("aria-expanded", "false");
  o.btn.classList.remove("open");
  window.removeEventListener("resize", o.place);
  window.removeEventListener("scroll", o.place, true);
  if (focusBtn) o.btn.focus();
}

/**
 * Set a select's value from the dropdown and tell the page about it.
 * @param {HTMLSelectElement} sel select
 * @param {string} value option value
 */
function choose(sel, value) {
  if (sel.value === value) return;
  sel.value = value;
  sel.dispatchEvent(new Event("input", { bubbles: true }));
  sel.dispatchEvent(new Event("change", { bubbles: true }));
}

/**
 * Open the list under a dropdown button.
 * @param {HTMLSelectElement} sel select
 * @param {HTMLButtonElement} btn dropdown button
 */
function openList(sel, btn) {
  closeDropdown();
  if (sel.disabled) return;
  const items = [];
  const walk = (parent, group) => {
    [...parent.children].forEach((n) => {
      if (n.tagName === "OPTGROUP") { items.push({ group: n.label }); walk(n, n.label); }
      else if (n.tagName === "OPTION") items.push({ opt: n, label: n.textContent.trim(), hint: n.getAttribute("data-hint") || "", keys: n.getAttribute("data-keys") || "", value: n.value, disabled: n.disabled });
    });
  };
  walk(sel);
  const real = items.filter((i) => i.opt);
  const searchable = real.length > 10 || sel.hasAttribute("data-search-ph");
  const pop = document.createElement("div");
  pop.className = "dd-pop";
  pop.setAttribute("role", "listbox");
  pop.tabIndex = -1;
  pop.innerHTML = (searchable ? '<div class="dd-search"><input type="text" placeholder="" aria-label="Search options" autocomplete="off"></div>' : "") + '<div class="dd-list"></div>';
  const list = pop.querySelector(".dd-list");
  if (searchable) pop.querySelector("input").placeholder = sel.getAttribute("data-search-ph") || "Search";
  const search = pop.querySelector("input");
  const cur = sel.value;
  items.forEach((it) => {
    const d = document.createElement("div");
    if (it.group !== undefined) { d.className = "dd-grp"; d.textContent = it.group; }
    else {
      d.className = "dd-opt" + (it.value === cur ? " sel" : "") + (it.disabled ? " dis" : "");
      d.setAttribute("role", "option");
      d.setAttribute("aria-selected", String(it.value === cur));
      d.innerHTML = `<span class="dd-txt"><span class="dd-l"></span><small class="dd-hint"></small></span>${TICK}`;
      d.querySelector(".dd-l").textContent = it.label;
      const hn = d.querySelector(".dd-hint");
      if (it.hint) hn.textContent = it.hint; else hn.remove();
      it.el = d;
      d.addEventListener("mousemove", () => setActive(it));
      d.addEventListener("click", () => { if (!it.disabled) { choose(sel, it.value); closeDropdown(true); } });
    }
    list.appendChild(d);
  });
  let act = real.find((i) => i.value === cur) || real.find((i) => !i.disabled) || null;
  const visible = () => real.filter((i) => !i.disabled && i.el.style.display !== "none");
  function setActive(it) {
    if (act && act.el) act.el.classList.remove("act");
    act = it;
    if (act && act.el) {
      act.el.classList.add("act");
      const top = act.el.offsetTop, bottom = top + act.el.offsetHeight;
      if (top < list.scrollTop) list.scrollTop = top - 4;
      else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight + 4;
    }
  }
  const move = (dir) => {
    const v = visible();
    if (!v.length) return;
    const i = v.indexOf(act);
    setActive(v[i < 0 ? (dir > 0 ? 0 : v.length - 1) : Math.max(0, Math.min(v.length - 1, i + dir))]);
  };
  let buf = "", bufT = 0;
  pop.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); closeDropdown(true); }
    else if (e.key === "Tab") closeDropdown(false);
    else if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Home") { e.preventDefault(); const v = visible(); if (v.length) setActive(v[0]); }
    else if (e.key === "End") { e.preventDefault(); const v = visible(); if (v.length) setActive(v[v.length - 1]); }
    else if (e.key === "Enter") { e.preventDefault(); if (act && !act.disabled) { choose(sel, act.value); closeDropdown(true); } }
    else if (!search && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      clearTimeout(bufT); buf += e.key.toLowerCase(); bufT = setTimeout(() => { buf = ""; }, 600);
      const hit = visible().find((i) => i.label.toLowerCase().startsWith(buf));
      if (hit) setActive(hit);
    }
  });
  if (search) {
    search.addEventListener("input", () => {
      const q = search.value.trim().toLowerCase();
      real.forEach((i) => { i.el.style.display = !q || (i.label + " " + i.hint + " " + i.keys).toLowerCase().includes(q) ? "" : "none"; });
      list.querySelectorAll(".dd-grp").forEach((g) => { g.style.display = q ? "none" : ""; });
      const v = visible();
      setActive(v.includes(act) ? act : v[0] || null);
      empty.style.display = v.length ? "none" : "";
    });
  }
  const empty = document.createElement("div");
  empty.className = "dd-empty";
  empty.textContent = "No match";
  empty.style.display = "none";
  list.appendChild(empty);

  const place = () => {
    const r = btn.getBoundingClientRect();
    const w = Math.max(r.width, Number(sel.getAttribute("data-pop-w")) || 190);
    const left = Math.max(8, Math.min(r.left, innerWidth - w - 8));
    const below = innerHeight - r.bottom - 12, above = r.top - 12;
    const up = below < 220 && above > below;
    const max = Math.max(140, Math.min(320, up ? above : below));
    pop.style.cssText = `left:${left}px;width:${w}px;max-height:${max}px;` + (up ? `bottom:${innerHeight - r.top + 6}px;top:auto` : `top:${r.bottom + 6}px;bottom:auto`);
    list.style.maxHeight = max - (searchable ? 54 : 0) + "px";
  };
  document.body.appendChild(pop);
  place();
  btn.setAttribute("aria-expanded", "true");
  btn.classList.add("open");
  OPEN = { sel, btn, pop, place };
  window.addEventListener("resize", place);
  window.addEventListener("scroll", place, true);
  if (act) setActive(act);
  (search || pop).focus({ preventScroll: true });
}

/**
 * Replace one select with the styled dropdown.
 * @param {HTMLSelectElement} sel select
 */
function enhance(sel) {
  if (sel.dataset.dd || sel.multiple || sel.size > 1 || sel.hasAttribute("data-native") || !sel.parentNode) return;
  sel.dataset.dd = "1";
  const wrap = document.createElement("div");
  wrap.className = "dd";
  if (sel.closest("table") || /font-size:\s*1[0-3]px/.test(sel.getAttribute("style") || "")) wrap.classList.add("sm");
  sel.parentNode.insertBefore(wrap, sel);
  wrap.appendChild(sel);
  sel.classList.add("dd-native");
  sel.tabIndex = -1;
  sel.setAttribute("aria-hidden", "true");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "dd-btn";
  btn.setAttribute("aria-haspopup", "listbox");
  btn.setAttribute("aria-expanded", "false");
  btn.innerHTML = '<span class="dd-lab"></span>' + CHEV;
  wrap.appendChild(btn);
  const lab = btn.querySelector(".dd-lab");
  const label = sel.id ? document.querySelector(`label[for="${sel.id}"]`) : null;
  const name = sel.getAttribute("aria-label") || (label && label.textContent.trim());
  if (name) btn.setAttribute("aria-label", name);

  const refresh = () => {
    const o = sel.options[NATIVE_INDEX.get.call(sel)];
    lab.textContent = o ? (o.getAttribute("data-short") || o.textContent.trim()) : "";
    lab.classList.toggle("ph", !!o && o.value === "");
    btn.disabled = sel.disabled;
  };
  sel.__ddRefresh = refresh;
  sel.focus = () => btn.focus();
  sel.addEventListener("change", refresh);
  new MutationObserver(refresh).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled"] });
  refresh();

  btn.addEventListener("click", () => { if (OPEN && OPEN.btn === btn) closeDropdown(true); else openList(sel, btn); });
  btn.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") { e.preventDefault(); openList(sel, btn); }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const k = e.key.toLowerCase();
      const opts = [...sel.options].filter((o) => !o.disabled);
      const from = opts.findIndex((o) => o.value === sel.value);
      const hit = opts.slice(from + 1).concat(opts.slice(0, from + 1)).find((o) => o.textContent.trim().toLowerCase().startsWith(k));
      if (hit) choose(sel, hit.value);
    }
  });
}

/**
 * Turn every select on the page, and every select added later, into the styled dropdown.
 */
export function initDropdowns() {
  if (window.__ddInit) return;
  window.__ddInit = true;
  if (!HTMLSelectElement.prototype.__ddPatched) {
    Object.defineProperty(HTMLSelectElement.prototype, "value", { configurable: true, enumerable: true, get() { return NATIVE_VALUE.get.call(this); }, set(v) { NATIVE_VALUE.set.call(this, v); if (this.__ddRefresh) this.__ddRefresh(); } });
    Object.defineProperty(HTMLSelectElement.prototype, "selectedIndex", { configurable: true, enumerable: true, get() { return NATIVE_INDEX.get.call(this); }, set(v) { NATIVE_INDEX.set.call(this, v); if (this.__ddRefresh) this.__ddRefresh(); } });
    Object.defineProperty(HTMLSelectElement.prototype, "__ddPatched", { value: true });
  }
  document.querySelectorAll("select").forEach(enhance);
  new MutationObserver((muts) => {
    for (const m of muts) {
      m.addedNodes.forEach((n) => {
        if (n.nodeType !== 1) return;
        if (n.tagName === "SELECT") enhance(n);
        else if (n.querySelectorAll) n.querySelectorAll("select").forEach(enhance);
      });
    }
    if (OPEN && !OPEN.btn.isConnected) closeDropdown(false);
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener("pointerdown", (e) => {
    if (OPEN && !OPEN.pop.contains(e.target) && !OPEN.btn.contains(e.target)) closeDropdown(false);
  }, true);
  window.addEventListener("hashchange", () => closeDropdown(false));
}
