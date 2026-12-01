/* eslint-disable */
/* "My activity": optional click tracking, used to improve match recommendations.
   - A member opts in (or out) from the login/register form, the dashboard or My activity.
   - What is recorded: pages opened, links/buttons selected and member pages viewed. Never what is typed.
   - Events are kept in this browser and, while logged in, sent to POST /api/me/activity (GET reads them back,
     DELETE removes them). If that endpoint is not available yet, the browser copy keeps working on its own. */
import { toast } from '../components/Toasts/toast.js';
import { FOR_T } from '../constant/content.js';
import LocalStorage from '../config/LocalStorage.js';
import ConfigAPIURL from '../config/ConfigAPIURL.js';
import APIRequest from './APIRequest.js';
import { $, esc, fmtShort, load, save, toMs } from './helpers.js';
import { curBase, route } from './router.js';
import { state } from './state.js';
import { curHash } from './nav.js';

export const NOTICE_VERSION = "2026-11b";
export const ACTIVITY_DAYS = 365;
const KEY_ACTIVITY = "wta_activity_v1";
const KEY_CONSENT = "wta_consent_v1";
let SERVER_FAILS = 0, LAST_PULL = 0;
const srvOff = () => { try { return sessionStorage.getItem("wta_act_srv") === "off"; } catch (e) { return false; } };
/**
 * Stop syncing activity to the server after a failure (local only).
 */
function markServerOff() { try { sessionStorage.setItem("wta_act_srv", "off"); } catch (e) {} }
const canSync = () => !srvOff() && !!currentUser() && !!(typeof localStorage !== "undefined" && localStorage.getItem("wta_token"));

export const PAGE_NAME = { "": "Home", search: "Find matches", directory: "Directory", funding: "Funding", news: "News", about: "About", contact: "Contact", register: "Membership", login: "Log in", dashboard: "Dashboard", privacy: "Privacy", member: "Member", deal: "Opportunity", edit: "Your listing", admin: "Admin", how: "How it works", for: "Who it's for", sectors: "Sectors", network: "Network", membership: "Membership", faq: "Questions", activity: "My activity" };

let ACTIVITY = load(KEY_ACTIVITY, []).filter(e => Date.now() - e.at < ACTIVITY_DAYS * 864e5);
let TRACK_QUEUE = [];

/**
 * Current logged-in user from state.
 */
export function currentUser() { return state.USER || LocalStorage.userDetails || null; }
/**
 * Stable account id string for a user.
 * @param {object} u user record (defaults to the current user)
 */
export function acctId(u) { u = u || currentUser(); return String((u && (u.email || u._id || u.id)) || "").trim().toLowerCase(); }
/**
 * Display name for a user.
 * @param {object} u user record (defaults to the current user)
 */
export function userLabel(u) { u = u || currentUser() || {}; return u.contact_person || u.person || u.company_name || u.name || ""; }
/**
 * Company name for a user.
 * @param {object} u user record (defaults to the current user)
 */
export function userCompany(u) { u = u || currentUser() || {}; return u.company_name || u.name || ""; }

/* ---------- consent ---------- */
function consents() { return load(KEY_CONSENT, {}); }
/**
 * Stored activity-consent record for a user.
 * @param {object} u user record (defaults to the current user)
 */
export function consentOf(u) { const id = acctId(u); return id ? consents()[id] || null : null; }
/**
 * "granted", "declined", "withdrawn" or "none" for a user.
 * @param {object} u user record (defaults to the current user)
 */
export function consentState(u) { const c = consentOf(u); if (!c || c.version !== NOTICE_VERSION) return "unset"; return c.status; }
/**
 * True only when the current user has granted activity tracking.
 */
export function trackingOn() { return !!currentUser() && consentState() === "granted"; }

/**
 * Record a consent decision and sync it.
 * @param {string} status status value
 * @param {string} method how consent was given
 * @param {object} u user record (defaults to the current user)
 */
export function setConsent(status, method, u) {
  const id = acctId(u); if (!id) return;
  if (status !== "granted") flushActivity(true);
  const all = consents(); all[id] = { status, at: Date.now(), version: NOTICE_VERSION, method }; save(KEY_CONSENT, all);
  if (canSync()) APIRequest.request("POST", ConfigAPIURL.myActivityConsent, JSON.stringify({ status, version: NOTICE_VERSION, method })).catch(() => {});
}
/**
 * Load this account's saved activity choice from the server into this browser (a new browser or private window
 * starts empty). Call once the person is signed in. Resolves to the consent state afterwards.
 * @returns {Promise<string>} "granted", "declined", "withdrawn" or "unset"
 */
export async function syncConsent() {
  try { sessionStorage.removeItem("wta_act_srv"); } catch (e) {}
  if (!canSync()) return consentState();
  try {
    const r = await APIRequest.request("GET", ConfigAPIURL.myActivity, "");
    const c = r && r.data && r.data.responseCode === 100 ? r.data.consent : null;
    const id = acctId();
    if (c && c.status && id) {
      const all = consents();
      all[id] = { status: c.status, at: typeof c.at === "number" ? c.at : toMs(c.at) || Date.now(), version: c.version || NOTICE_VERSION, method: "server" };
      save(KEY_CONSENT, all);
      try { localStorage.setItem(KEY_ASKED, "1"); } catch {}
    } else if (id) {
      const mine = consents()[id];
      if (mine && mine.status && mine.version === NOTICE_VERSION) {
        APIRequest.request("POST", ConfigAPIURL.myActivityConsent, JSON.stringify({ status: mine.status, version: mine.version, method: "resync" })).catch(() => {});
      }
    }
  } catch {}
  return consentState();
}

/**
 * Ask the one-time activity question in a window. Resolves after the person picks Agree or No thanks.
 * @returns {Promise<void>}
 */
export function askConsent() {
  return new Promise((resolve) => {
    const ov = document.createElement("div");
    ov.className = "fe-ov";
    ov.innerHTML = `<div class="fe-card" role="dialog" aria-modal="true" aria-label="Your activity on this site">
      <h2 style="font-size:20px;margin:0 0 8px">Your activity on this site</h2>
      <p style="margin:0 0 10px;font-size:14.5px;line-height:1.55">May WorldTradeAccess record what you click while you're logged in, to suggest better matches for you? This is optional, and you can change it any time in your dashboard.</p>
      <details><summary>What this means</summary>${noticeHTML()}</details>
      <div class="fe-foot"><button type="button" class="btn btn-ghost" data-v="declined">No thanks</button><button type="button" class="btn btn-primary" data-v="granted">I agree</button></div></div>`;
    document.body.appendChild(ov);
    ov.querySelector(".btn-primary").focus();
    ov.addEventListener("click", (e) => {
      const b = e.target.closest("[data-v]"); if (!b) return;
      try { localStorage.setItem(KEY_ASKED, "1"); } catch {}
      setConsent(b.dataset.v, "Login prompt");
      ov.remove();
      resolve();
    });
  });
}

/* Reads the checkbox from the login/register consent block, once the person is signed in. */
export function applyConsentFromForm(checkboxId, method) {
  const box = $("#" + checkboxId); if (!box) return;
  try { localStorage.setItem(KEY_ASKED, "1"); } catch {}
  const was = consentState(), agreed = box.checked;
  if (was !== "granted" && (agreed || was === "unset")) setConsent(agreed ? "granted" : "declined", method);
}
/**
 * Consent toggle from the dashboard.
 * @param {string} status status value
 */
export function dashConsent(status) {
  setConsent(status, "Dashboard");
  toast(status === "granted" ? "Click tracking on" : "Click tracking off", status === "granted" ? "You can stop it at any time." : "Nothing more will be recorded.");
  route(true);
}

/**
 * HTML of the activity-tracking notice.
 * @returns {string}
 */
export function noticeHTML() {
  return `<dl class="notice">
  <dt>What we record</dt><dd>The pages you open, and the links and buttons you select, with the time and your account. Tracking runs only while you are logged in.</dd>
  <dt>What we don't record</dt><dd>What you type. Passwords, messages and other form entries are never part of click tracking. Forms you choose to submit are stored separately so the chamber can act on them.</dd>
  <dt>Why</dt><dd>To suggest better matches and opportunities for you, and to understand how members use the platform so it can be improved.</dd>
  <dt>Who can see it</dt><dd>You, in My activity. It is saved with your account, so administrators of the BRICS-ASEAN Chamber of Commerce and Digitner Tech Solutions, the platform's technical partner, can also see it.</dd>
  <dt>How long we keep it</dt><dd>Up to ${Math.round(ACTIVITY_DAYS / 30.4)} months, unless you delete it sooner.</dd>
  <dt>Your choices</dt><dd>Tracking is optional, and saying no doesn't limit your account. You can view your activity, stop tracking or delete your activity at any time from your dashboard. For anything else, <a class="linkish" href="#/contact">contact the chamber</a>.</dd>
</dl>`;
}
/**
 * Consent checkbox block HTML for forms.
 * @param {string} id record id
 * @param {string} note note text
 */
const KEY_ASKED = "wta_consent_asked";
/**
 * True once this browser has been shown the activity question and answered it (register or login form).
 * The question is never shown again; people change their choice later in the dashboard.
 */
export function consentAsked() { try { return localStorage.getItem(KEY_ASKED) === "1"; } catch { return false; } }
export function consentBlock(id, note) {
  if (consentAsked()) return "";
  return `<div class="consent" id="${id}_box">
  <h3>Your activity on this site</h3>
  <div id="${id}_ask"><label class="consent-check" for="${id}"><input type="checkbox" id="${id}"><span>I agree that WorldTradeAccess may record what I click while I'm logged in, to suggest better matches for me.</span></label>
  <p>This is optional. ${note} You can change your choice at any time in your dashboard.</p></div>
  <details><summary>What this means</summary>${noticeHTML()}</details>
</div>`;
}

/* ---------- recording ---------- */
export function logActivity(type, label, extra) {
  const u = currentUser();
  if (!u || !trackingOn() || curBase() === "admin") return;
  const ev = { at: Date.now(), type, label: String(label || "").replace(/\s+/g, " ").trim().slice(0, 90), page: curHash(), acct: acctId(u), email: u.email, name: userLabel(u), company: userCompany(u), ...extra };
  ACTIVITY.unshift(ev); ACTIVITY = ACTIVITY.slice(0, 3000); save(KEY_ACTIVITY, ACTIVITY); TRACK_QUEUE.push(ev);
}
/**
 * The current user's tracked activity entries.
 */
export function myActivity() { const id = acctId(); return id ? ACTIVITY.filter(e => e.acct === id).sort((x, y) => y.at - x.at) : []; }
/**
 * Send queued activity events to the server.
 * @param {boolean} leaving true when the page is closing (use sendBeacon)
 */
export function flushActivity(leaving) {
  if (!TRACK_QUEUE.length) return;
  const batch = TRACK_QUEUE; TRACK_QUEUE = [];
  if (!canSync() || !trackingOn()) return;
  const c = consentOf();
  const body = JSON.stringify({ notice: NOTICE_VERSION, consent: c ? { status: c.status, at: c.at, version: c.version } : null, events: batch });
  if (leaving) {
    try { fetch(ConfigAPIURL.myActivity, { method: "POST", keepalive: true, credentials: "include", headers: { "Content-Type": "application/json", authtoken: localStorage.getItem("wta_token") || "" }, body }); } catch (e) {}
    return;
  }
  return APIRequest.request("POST", ConfigAPIURL.myActivity, body).then(r => {
    if (r && r.data && r.data.responseCode === 100) { SERVER_FAILS = 0; return; }
    TRACK_QUEUE = batch.concat(TRACK_QUEUE).slice(0, 500);
    if (++SERVER_FAILS >= 3) markServerOff();
  }).catch(() => {});
}
/* Reads this account's saved activity from the server and merges it with the browser copy. */
export async function pullActivity(force) {
  if (!canSync() || !trackingOn()) return;
  if (!force && Date.now() - LAST_PULL < 60000) return;
  LAST_PULL = Date.now();
  try {
    const r = await APIRequest.request("GET", ConfigAPIURL.myActivity, "");
    const d = r && r.data;
    if (!d || d.responseCode !== 100) { if (++SERVER_FAILS >= 3) markServerOff(); return; }
    SERVER_FAILS = 0;
    const rows = d.events || d.result || d.activity || [];
    const seen = new Set(ACTIVITY.map(e => e.at + "|" + e.type + "|" + e.label));
    const id = acctId();
    rows.forEach(x => {
      const at = typeof x.at === "number" ? x.at : toMs(x.at || x.createdAt);
      if (!at || seen.has(at + "|" + x.type + "|" + x.label)) return;
      ACTIVITY.push({ ...x, at, acct: x.acct || id });
    });
    ACTIVITY.sort((p, q) => q.at - p.at); ACTIVITY = ACTIVITY.slice(0, 3000); save(KEY_ACTIVITY, ACTIVITY);
    backfillActivity(rows.length);
  } catch (e) {}
}
/* Activity recorded in this browser before the server could store it is sent once, so the admin console can see it. */
async function backfillActivity(serverCount) {
  const id = acctId(); if (!id || !canSync() || !trackingOn()) return;
  const flag = "wta_act_bf2_" + id;
  try { if (localStorage.getItem(flag)) return; } catch (e) { return; }
  const mine = ACTIVITY.filter(e => e.acct === id && e.type && e.at);
  if (serverCount >= mine.length) { try { localStorage.setItem(flag, "1"); } catch (e) {} return; }
  const c = consentOf();
  const slice = mine.sort((a, b) => a.at - b.at);
  for (let i = 0; i < slice.length; i += 100) {
    const events = slice.slice(i, i + 100).map(e => ({ at: e.at, type: e.type, label: e.label, page: e.page, member_id: e.member_id, sector: e.sector, country: e.country, goal: e.goal }));
    const body = JSON.stringify({ notice: NOTICE_VERSION, consent: c ? { status: c.status, at: c.at, version: c.version } : null, events });
    try {
      const r = await APIRequest.request("POST", ConfigAPIURL.myActivity, body);
      if (!r || !r.data || r.data.responseCode !== 100 || !(r.data.saved > 0)) return;
    } catch (e) { return; }
  }
  try { localStorage.setItem(flag, "1"); } catch (e) {}
}
/* What this member looks at: sectors, countries and goals of the member pages they opened. */
export function interests() {
  const sec = new Map(), cty = new Map(), goal = new Map();
  myActivity().filter(e => e.type === "View").forEach(e => {
    if (e.sector) sec.set(e.sector, (sec.get(e.sector) || 0) + 1);
    if (e.country) cty.set(e.country, (cty.get(e.country) || 0) + 1);
    if (e.goal) goal.set(e.goal, (goal.get(e.goal) || 0) + 1);
  });
  const top = m => [...m.entries()].sort((a, b) => b[1] - a[1]);
  return { sectors: top(sec), countries: top(cty), goals: top(goal), sec, cty, goal, total: [...sec.values()].reduce((a, b) => a + b, 0) };
}
/**
 * Delete the current user's stored activity.
 */
export function deleteMyActivity() {
  const mine = acctId();
  TRACK_QUEUE = TRACK_QUEUE.filter(e => e.acct !== mine);
  ACTIVITY = ACTIVITY.filter(e => e.acct !== mine); save(KEY_ACTIVITY, ACTIVITY);
  if (canSync()) APIRequest.request("DELETE", ConfigAPIURL.myActivity, "").catch(() => {});
  toast("Activity deleted", "Your recorded clicks have been removed."); route(true);
}
/**
 * Start click/page tracking (only records when consent is granted).
 */
export function initTracking() {
  setInterval(flushActivity, 15000);
  addEventListener("pagehide", () => flushActivity(true));
  setTimeout(() => syncConsent().then(() => pullActivity(true)), 1500);
  document.addEventListener("click", e => {
    if (!trackingOn()) return;
    const t = e.target.closest && e.target.closest("a,button,summary,[role=tab],[role=button],tr[tabindex]"); if (!t || t.closest("[data-no-track]")) return;
    const named = t.querySelector("b,h3,.mkt-name"); const label = t.getAttribute("aria-label") || (named && named.textContent) || t.textContent;
    logActivity(t.tagName === "A" ? "Link" : "Button", label);
  }, true);
}

/* ---------- display helpers ---------- */
export function pageTitle(hash) {
  const [b, a] = String(hash || "").slice(2).split("/");
  if (b === "member") return "Member";
  if (b === "deal") return "Opportunity";
  if (b === "for" && FOR_T[a]) return FOR_T[a];
  return PAGE_NAME[b || ""] || b || "Home";
}
/**
 * One-line consent summary for a user.
 * @param {object} u user record (defaults to the current user)
 */
export function consentLine(u) {
  const c = consentOf(u); return c && c.status === "granted" ? `Click tracking is on, since ${fmtShort(c.at)}` : "Click tracking is off";
}
