/* eslint-disable */
import APIRequest from './APIRequest.js';
import ConfigAPIURL from '../config/ConfigAPIURL.js';
import LocalStorage from '../config/LocalStorage.js';
import { state } from './state.js';
import { go } from './router.js';
import { toast } from '../components/Toasts/toast.js';
import { $, esc, ico, toMs } from './helpers.js';

let items = [];
let unread = 0;
let panelOpen = false;
let timer = null;
let loaded = false;
const seen = new Set();

const POLL_MS = 45000;

const TONE_ICON = { success: "check", danger: "x", warn: "bell", info: "bell" };

function signedIn() { return !!(LocalStorage.isLoggedIn() || state.USER); }

function ago(ts) {
  const t = toMs(ts);
  if (!t || isNaN(t)) return "";
  const s = Math.max(1, Math.round((Date.now() - t) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.round(s / 86400)} d ago`;
  return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Markup for the header bell. Redrawn with the header; paintBell() keeps its count current. */
export function bellHTML() {
  const n = unread > 9 ? "9+" : String(unread);
  return `<button class="icon-btn bell${unread ? " has-new" : ""}" id="bell" onclick="toggleNotifs(event)" aria-label="${unread ? `Notifications, ${unread} unread` : "Notifications"}" aria-haspopup="true" aria-expanded="${panelOpen}" title="Notifications">${ico("bell")}<span class="bell-n" id="bellN"${unread ? "" : " hidden"}>${n}</span></button>`;
}

/** Update the bell's count and blinking state in place. */
export function paintBell() {
  const b = $("#bell"); if (!b) return;
  b.classList.toggle("has-new", unread > 0);
  b.setAttribute("aria-label", unread ? `Notifications, ${unread} unread` : "Notifications");
  const n = $("#bellN");
  if (n) { n.hidden = !unread; n.textContent = unread > 9 ? "9+" : String(unread); }
}

function panelHTML() {
  const rows = items.length
    ? items.map(n => `<button class="notif${n.read ? "" : " unread"} ${esc(n.tone || "info")}" onclick="openNotif('${esc(n._id)}','${esc(n.link || "")}')"><span class="nic">${ico(TONE_ICON[n.tone] || "bell")}</span><span class="nb"><b>${esc(n.title)}</b>${n.message ? `<span>${esc(n.message)}</span>` : ""}<small>${ago(n.createdAt)}</small></span></button>`).join("")
    : `<div class="notif-empty">${ico("bell")}<p>You're all caught up.</p></div>`;
  return `<div class="notif-h"><b>Notifications</b>${unread ? `<button class="linkish" onclick="markAllNotifs()">Mark all as read</button>` : ""}</div><div class="notif-list">${rows}</div>`;
}

function place(pop) {
  const b = $("#bell"); if (!b) return;
  const r = b.getBoundingClientRect();
  const w = Math.min(380, window.innerWidth - 24);
  pop.style.width = w + "px";
  pop.style.top = Math.round(r.bottom + 10) + "px";
  pop.style.left = Math.max(12, Math.min(window.innerWidth - w - 12, r.right - w)) + "px";
}

function paintPanel() {
  const pop = $("#notifPop"); if (!pop) return;
  pop.innerHTML = panelHTML();
  place(pop);
}

function onDocClick(e) {
  if (e.target.closest("#notifPop") || e.target.closest("#bell")) return;
  closeNotifs();
}
function onKey(e) { if (e.key === "Escape") closeNotifs(); }

export function closeNotifs() {
  panelOpen = false;
  $("#notifPop")?.remove();
  $("#bell")?.setAttribute("aria-expanded", "false");
  document.removeEventListener("click", onDocClick, true);
  document.removeEventListener("keydown", onKey);
  window.removeEventListener("resize", closeNotifs);
}

/** Open or close the notification panel under the bell. */
export function toggleNotifs(e) {
  e?.stopPropagation?.();
  if (panelOpen) { closeNotifs(); return; }
  panelOpen = true;
  const pop = document.createElement("div");
  pop.id = "notifPop"; pop.className = "notif-pop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Notifications");
  document.body.appendChild(pop);
  paintPanel();
  $("#bell")?.setAttribute("aria-expanded", "true");
  document.addEventListener("click", onDocClick, true);
  document.addEventListener("keydown", onKey);
  window.addEventListener("resize", closeNotifs);
  refreshNotifs();
}

async function markRead(ids) {
  try {
    const r = await APIRequest.request("POST", ConfigAPIURL.myNotificationsRead, JSON.stringify(ids ? { ids } : {}));
    const d = r?.data;
    if (d?.responseCode === 100) { unread = d.unread ?? 0; return true; }
  } catch {}
  return false;
}

/** Click on one notification: mark it read and go where it points. */
export async function openNotif(id, link) {
  const n = items.find(x => x._id === id);
  if (n && !n.read) { n.read = true; unread = Math.max(0, unread - 1); paintBell(); markRead([id]); }
  closeNotifs();
  if (link) go(link);
}

/** "Mark all as read" in the panel. */
export async function markAllNotifs() {
  items.forEach(n => { n.read = true; });
  unread = 0; paintBell(); paintPanel();
  await markRead();
}

/** Fetch the latest notifications; toast anything new that arrived while the page was open. */
export async function refreshNotifs() {
  if (!signedIn()) { items = []; unread = 0; loaded = false; seen.clear(); paintBell(); return; }
  try {
    const r = await APIRequest.request("GET", ConfigAPIURL.myNotifications, "");
    const d = r?.data;
    if (d?.responseCode !== 100) return;
    const list = Array.isArray(d.notifications) ? d.notifications : [];
    const fresh = list.filter(n => !n.read && !seen.has(n._id));
    list.forEach(n => seen.add(n._id));
    items = list; unread = d.unread ?? list.filter(n => !n.read).length;
    paintBell();
    if (panelOpen) paintPanel();
    if (loaded && fresh.length && !document.querySelector("#toasts .toast")) {
      const n = fresh[0];
      toast(n.title, n.message || "", n.tone !== "danger");
    }
    loaded = true;
  } catch {}
}

/** Begin polling (once). Called from the header whenever someone is signed in. */
export function startNotifs() {
  if (timer) return;
  refreshNotifs();
  timer = setInterval(() => { if (!document.hidden) refreshNotifs(); }, POLL_MS);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && timer) refreshNotifs(); });
}

/** Stop polling and clear the list (sign-out). */
export function stopNotifs() {
  if (timer) { clearInterval(timer); timer = null; }
  items = []; unread = 0; loaded = false; seen.clear();
  closeNotifs();
}
