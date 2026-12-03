/* eslint-disable */
import { carousel } from '../../components/Carousel/Carousel.js';
import { ccChip, pIco } from '../../components/Chips/Chips.js';
import { mktCardHTML } from '../../components/MarketCard/MarketCard.js';
import { DEAL_STAGES } from '../../constant/forms.js';
import { ROLE_META, TIERS } from '../../constant/roles.js';
import useServices from './hooks/useServices.js';
import { logout } from '../Login/Login.js';
import { renderChrome } from '../../components/Navbar/navbar.js';
import { $, esc, fmtShort, ico, initialsOf } from '../../utils/helpers.js';
import { decorateForm, validators, FIELD_KIND } from '../../utils/fields.js';
import { toast } from '../../components/Toasts/toast.js';
import { openFundingEditor } from '../../utils/fundingEditor.js';
import { fundingApi } from '../../utils/fundingApi.js';
import { go } from '../../utils/router.js';
import { consentLine, consentState, pullActivity } from '../../utils/activity.js';
import { getRecommendations } from '../../utils/recommend.js';
import { ringHTML } from '../../components/ScoreRing/ScoreRing.js';
import { state } from '../../utils/state.js';
import { toMs } from '../../utils/helpers.js';
import LocalStorage from '../../config/LocalStorage.js';

let _inbound = [];
let _myDeals = [];
let _myFund = [];

const respOf = (d) => d.response || (d.stage >= 1 ? "accepted" : "pending");

/**
 * One row of "Your funding listings": status, interest count, and Edit / Close or Reopen / Delete.
 * @param {object} f listing from /api/me/funding
 * @returns {string} HTML
 */
function fundRow(f) {
  const id = esc(f._id), n = f.deal_count || 0, closed = f.status === "closed", hidden = f.status === "hidden";
  const tag = hidden ? `<span class="tag">Hidden by chamber</span>` : closed ? `<span class="tag">Closed</span>` : `<span class="tag green">Live</span>`;
  return `<div class="list-row" id="mf_${id}" style="flex-wrap:wrap;align-items:center;gap:8px 12px"><span class="ic">${ico("rocket")}</span><div style="flex:1;min-width:0"><button type="button" class="intro-co" onclick="go('#/deal/${id}')">${esc(f.company || f.type)}</button> ${tag}<div class="muted" style="font-size:12.5px">${esc(f.type)}, ${esc(f.amount || "Undisclosed")}, ${esc(f.sector || "")} · ${n} interested</div></div><div class="intro-actions"><button type="button" class="btn btn-sm" onclick="fundEdit('${id}')">${ico("edit")} Edit</button>${hidden ? "" : closed ? `<button type="button" class="btn btn-sm" onclick="fundToggle('${id}',this)">Reopen</button>` : `<button type="button" class="btn btn-sm btn-ghost" onclick="fundToggle('${id}',this)">Close</button>`}<button type="button" class="btn btn-sm btn-ghost" ${f.delete_locked ? `disabled title="A deal has reached Term sheet, so this listing can't be deleted. You can close it instead."` : ""} onclick="fundDelete('${id}',this)">Delete</button></div></div>`;
}

function repaintFund(f) {
  const el = document.getElementById("mf_" + f._id);
  if (el) el.outerHTML = fundRow(f);
}

/** Open the edit window for one of my listings (dashboard). */
export function fundEdit(id) {
  const f = _myFund.find((x) => String(x._id) === String(id));
  if (f) openFundingEditor(f, (u) => { Object.assign(f, u); repaintFund(f); });
}

/** Close or reopen one of my listings. Closing asks for a second tap. */
export async function fundToggle(id, btn) {
  const f = _myFund.find((x) => String(x._id) === String(id));
  if (!f) return;
  const closing = f.status !== "closed";
  if (closing && btn && !btn.dataset.sure) {
    btn.dataset.sure = "1"; btn.textContent = "Tap again to confirm";
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.sure; btn.textContent = "Close"; } }, 4000);
    return;
  }
  if (btn) btn.disabled = true;
  const out = await (closing ? fundingApi.close(id) : fundingApi.reopen(id));
  if (!out.ok) { if (btn) btn.disabled = false; return toast("Could not update", out.message || "Please try again.", false); }
  f.status = closing ? "closed" : "live";
  repaintFund(f);
  toast(closing ? "Listing closed" : "Listing reopened", closing ? "It is off the marketplace. Interested members were told." : "It is back on the marketplace.", true);
}

/** Delete a listing nobody has shown interest in (second tap confirms). */
export async function fundDelete(id, btn) {
  if (btn && !btn.dataset.sure) {
    const f = _myFund.find((x) => String(x._id) === String(id));
    if (f && f.deal_count) toast("Members have shown interest", `${f.deal_count} member${f.deal_count !== 1 ? "s" : ""} will be told this listing was removed. Tap Delete again to confirm.`, false, { duration: 6000 });
    btn.dataset.sure = "1"; btn.textContent = "Tap again to delete";
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.sure; btn.textContent = "Delete"; } }, 4000);
    return;
  }
  if (btn) btn.disabled = true;
  const out = await fundingApi.remove(id);
  if (!out.ok) { if (btn) btn.disabled = false; return toast("Could not delete", out.message || "Please try again.", false); }
  _myFund = _myFund.filter((x) => String(x._id) !== String(id));
  const row = document.getElementById("mf_" + id);
  if (row) row.remove();
  const box = document.getElementById("myFundList");
  if (box && !_myFund.length) box.innerHTML = `<p class="muted" style="margin:0">None yet. <button class="linkish" onclick="go('#/funding')">Create a listing</button></p>`;
  toast("Listing deleted", "It has been removed.", true);
}

/**
 * One row of "Your active deals": the listing, where the deal stands, and a Withdraw action.
 * @param {object} d deal from /api/me/deals
 * @returns {string} HTML
 */
function myDealRow(d) {
  const r = respOf(d), lid = esc(d.funding_listing_id || "");
  const closedTag = d.listing?.status === "closed" ? `<span class="tag" title="The owner closed this listing to new members. Your deal continues.">Listing closed</span>` : "";
  const tag = closedTag + (r === "declined" ? `<span class="tag">Declined</span>` : r === "pending" ? `<span class="tag blue">Waiting for owner</span>` : `<span class="tag ${d.stage >= 5 ? "green" : ""}">${esc(DEAL_STAGES[d.stage] || "")}</span>`);
  return `<div class="list-row" id="md_${lid}" style="align-items:center;flex-wrap:wrap;gap:8px 12px"><span class="ic">${ico("briefcase")}</span><div style="flex:1;min-width:0"><button type="button" class="intro-co" onclick="go('#/deal/${lid}')">${esc(d.listing?.company || "Listing")}</button><div class="muted" style="font-size:12.5px">${esc(d.listing?.amount || "")}</div></div>${tag}${d.stage < 5 ? `<button type="button" class="linkish" style="font-size:13px" onclick="dealWithdraw('${lid}',this)">Withdraw</button>` : ""}</div>`;
}

/**
 * One row of "Deals on my listings": who is interested, with Accept/Decline (once), contact details after
 * accepting, and the next-stage button.
 * @param {object} d deal from /api/me/inbound-deals
 * @returns {string} HTML
 */
function inboundRow(d) {
  const m = d.interested_member || {}, r = respOf(d), id = esc(d._id);
  let act = "";
  if (r === "pending") act = `<button type="button" class="btn btn-sm btn-primary" onclick="dealRespond('${id}','accept',this)">Accept</button><button type="button" class="btn btn-sm btn-ghost" onclick="dealRespond('${id}','decline',this)">Decline</button>`;
  else if (r === "declined") act = `<span class="tag">Declined</span>`;
  else act = d.stage < 5 ? `<button type="button" class="btn btn-sm btn-primary" onclick="dealAdvance('${id}',this)">${ico("arrow")} Move to ${esc(DEAL_STAGES[d.stage + 1] || "")}</button>` : `<span class="tag green">${ico("check")}Closed</span>`;
  const contact = r === "accepted" ? `<div class="intro-contact" style="flex-basis:100%;margin:2px 0 0 48px;border-top:none;padding-top:0"><div><b>${esc(m.contact_person || "")}</b>${m.designation ? ", " + esc(m.designation) : ""}${m.country_name ? " · " + esc(m.country_name) : ""}</div>${m.email ? `<div>Email: <a class="alink" href="mailto:${esc(m.email)}">${esc(m.email)}</a></div>` : ""}${m.phone ? `<div>Phone: <a class="alink" href="tel:${esc(String(m.phone).replace(/\s+/g, ""))}">${esc(m.phone)}</a></div>` : ""}</div>` : "";
  const stageTag = r === "accepted" ? ` · <span class="tag" style="font-size:11px;padding:1px 6px">${esc(DEAL_STAGES[d.stage] || "")}</span>` : r === "pending" ? ` · <span class="tag blue" style="font-size:11px;padding:1px 6px">New</span>` : "";
  return `<div class="list-row" id="ib_${id}" style="flex-wrap:wrap;align-items:center;gap:8px 12px"><span class="ic">${ico("handshake")}</span><div style="flex:1;min-width:0"><b style="font-size:14px">${esc(m.company_name || m.contact_person || "Member")}</b><div class="muted" style="font-size:12.5px">${esc(d.listing?.company || "")}${stageTag}</div></div><div class="intro-actions">${act}</div>${contact}</div>`;
}

function repaintInbound(d) {
  const el = document.getElementById("ib_" + d._id);
  if (el) el.outerHTML = inboundRow(d);
}

/**
 * Accept or decline interest in one of my listings. Updates the row in place (no page reload).
 */
export async function dealRespond(id, action, btn) {
  const row = btn && btn.closest(".list-row");
  const btns = row ? [...row.querySelectorAll(".intro-actions .btn")] : [];
  btns.forEach((b) => (b.disabled = true));
  const out = await useServices().respondDeal(id, action);
  const d = _inbound.find((x) => String(x._id) === String(id));
  if (!out.ok) {
    if (out.already && d) { d.response = out.already; repaintInbound(d); }
    else btns.forEach((b) => (b.disabled = false));
    return toast("Could not update", out.message || "Please try again in a moment.", false);
  }
  if (d) { d.response = out.response; d.stage = out.stage ?? d.stage; repaintInbound(d); }
  toast(action === "accept" ? "Interest accepted" : "Interest declined", action === "accept" ? "They can now open the data room and see your contact details." : "They have been told politely.", true);
}

/**
 * Owner moves an accepted deal one stage forward, in place.
 */
export async function dealAdvance(id, btn) {
  const d = _inbound.find((x) => String(x._id) === String(id));
  if (!d) return;
  if (btn) btn.disabled = true;
  const out = await useServices().advanceDeal(id, d.stage + 1);
  if (!out.ok) { if (btn) btn.disabled = false; return toast("Could not move the deal", out.message || "Please try again.", false); }
  d.stage += 1;
  repaintInbound(d);
  toast("Deal moved", `Now at ${DEAL_STAGES[d.stage] || ""}.`, true);
}

/**
 * Withdraw my interest in a listing. First tap asks to confirm, second tap does it.
 */
export async function dealWithdraw(listingId, btn) {
  if (btn && !btn.dataset.sure) {
    btn.dataset.sure = "1";
    btn.textContent = "Tap again to confirm";
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.sure; btn.textContent = "Withdraw"; } }, 4000);
    return;
  }
  if (btn) btn.disabled = true;
  const out = await useServices().withdrawInterest(listingId);
  if (!out.ok) { if (btn) btn.disabled = false; return toast("Could not withdraw", out.message || "Please try again.", false); }
  const row = document.getElementById("md_" + listingId);
  if (row) row.remove();
  _myDeals = _myDeals.filter((d) => String(d.funding_listing_id) !== String(listingId));
  toast("Interest withdrawn", "The listing owner has been told.", true);
}

/**
 * Render the dashboard page into the app container.
 * @param {HTMLElement} app mount node (#app)
 */
export async function viewDashboard(app) {
  // Show skeleton while loading
  app.innerHTML = `<section><div class="wrap"><div class="loading-shimmer" style="height:300px;border-radius:12px;margin-top:24px"></div></div></section>`;

  const svc = useServices();
  const [dashboard, intros, received, myFund, deals, inboundDeals, opportunities, recentlyViewed] = await Promise.all([
    svc.getDashboard(),
    svc.getMyIntros(),
    svc.getReceivedIntros(),
    svc.getMyFunding(),
    svc.getMyDeals(),
    svc.getInboundDeals(),
    svc.getOpportunities(),
    svc.getRecentlyViewed(),
  ]);
  _inbound = inboundDeals;
  _myFund = myFund;
  _myDeals = deals;

  // Merge API data into state.USER for downstream use
  if (dashboard) {
    const u = dashboard.user || state.USER || {};
    const m = dashboard.member || {};
    state.USER = { ...state.USER, ...u, ...m };
    renderChrome();
  }

  await pullActivity();
  const user = state.USER || {};
  const hasListing = user.seek && String(user.seek).trim();
  const potential = dashboard?.kpis?.potential_matches ?? dashboard?.potential_matches ?? opportunities.length;
  const complete = [user.company_name || user.name, user.contact_person || user.person, user.email, user.country, user.sector || user.pillar, user.seek, user.website || user.site, user.phone].filter(x => x && String(x).trim()).length;
  const pct = Math.round(complete / 8 * 100);
  const tierKey = user.tier || user.membership_type || "open";

  const cs = consentState(user), cname = user.country_name || user.country || "";
  const fields = [["Company", user.company_name || user.name], ["Contact", user.contact_person || user.person], ["Designation", user.designation], ["Email", user.email], ["Phone", user.phone], ["Website", user.website || user.site], ["Country", cname], ["Sector", user.sector || user.pillar]];
  const tier = TIERS[tierKey] || TIERS.open;
  const mCard = m => ({ id: m._id, name: m.company_name, country: m.country_name || m.country, pillar: m.sector, type: m.goal });
  const adminOnly = LocalStorage.isAdmin() && !hasListing;
  const rec = adminOnly ? { source: "none", list: [] } : await getRecommendations(user, opportunities, 5);
  const best = rec.list;
  const recNote = rec.source === "activity" ? "Ranked using your listing and the pages you view." : rec.source === "server" ? "Ranked for you by the matcher." : cs === "granted" ? "Ranked using your listing. Browse a few members and it will learn what you like." : "Ranked using your listing. Turn on click tracking to improve it with what you view.";
  const mq = user.tier_request || {};
  const mqTier = TIERS[mq.requested_tier] || null;
  const daysSince = ts => (Date.now() - toMs(ts)) / 86400000;
  const mreqHTML = !mqTier ? "" :
    mq.status === "pending" ? `<div class="mreq pending" role="status"><span class="mi">${ico("shield")}</span><div><b>Your ${esc(mqTier.t)} request is pending admin approval</b><p>You are listed as ${esc(tier.t)} until the chamber approves it. You will get a notification here as soon as there is a decision.</p></div></div>`
    : mq.status === "rejected" && mq.decided_at && daysSince(mq.decided_at) < 14 ? `<div class="mreq rejected" role="status"><span class="mi">${ico("x")}</span><div><b>Your ${esc(mqTier.t)} request was not approved</b><p>${mq.reject_reason ? `Reason: ${esc(mq.reject_reason)}. ` : ""}You stay on ${esc(tier.t)}. You can <button class="linkish" onclick="go('#/edit')">request again</button> or <button class="linkish" onclick="go('#/contact')">contact the chamber</button>.</p></div></div>`
    : mq.status === "approved" && mq.decided_at && daysSince(mq.decided_at) < 7 ? `<div class="mreq approved" role="status"><span class="mi">${ico("check")}</span><div><b>You are now a ${esc(mqTier.t)}</b><p>An admin approved your membership. The badge is live on your listing.</p></div></div>` : "";
  let adminSeen = true;
  try { adminSeen = localStorage.getItem("wta_admin_welcome_" + (user._id || user.id || "")) === "1"; } catch {}
  const adminWelcomeHTML = LocalStorage.isAdmin() && !adminSeen
    ? `<div class="mreq approved" role="status"><span class="mi">${ico("shield")}</span><div><b>You are now an admin of the platform</b><p>You can manage members, membership requests, news, listings and messages from the Admin console. <button class="linkish" onclick="localStorage.setItem('wta_admin_welcome_${esc(String(user._id || user.id || ""))}','1');go('#/admin')">Open Admin console</button> &middot; <button class="linkish" onclick="localStorage.setItem('wta_admin_welcome_${esc(String(user._id || user.id || ""))}','1');this.closest('.mreq').remove()">Dismiss</button></p></div></div>`
    : "";
  app.innerHTML = `
  <section><div class="wrap">
    <span class="kicker">${esc(user.company_name || user.name || "Dashboard")}</span>
    <h1 class="page-h">Welcome, ${esc((user.contact_person || user.person || user.company_name || user.name || "there").split(" ")[0])}.</h1>
    <p class="page-sub">${esc(cname)}${cname ? ", " : ""}${esc(tier.t)}${mq.status === "pending" && mqTier ? ` <span class="tag" style="margin-left:6px">${esc(mqTier.t)} pending</span>` : ""}</p>
    ${adminWelcomeHTML}
    ${mreqHTML}
    <div class="kpi-row">
      <div class="kpi"><span class="ki">${ico("sparkle")}</span><div><div class="n">${potential}</div><div class="l">Potential matches</div></div></div>
      <div class="kpi"><span class="ki">${ico("handshake")}</span><div><div class="n">${intros.length}</div><div class="l">Introductions sent</div></div></div>
      <div class="kpi"><span class="ki">${ico("briefcase")}</span><div><div class="n">${deals.filter((d) => d.response !== "declined").length}</div><div class="l">Active deals</div></div></div>
      <div class="kpi"><span class="ki">${ico("user")}</span><div><div class="n">${pct}%</div><div class="l">Profile complete</div></div></div>
    </div>
    <div class="dash">
      <div class="dash-main">
        ${adminOnly ? `<div class="card"><h2 class="dt">Admin account</h2><p class="muted" style="margin:0 0 12px">You are signed in as an admin, so there is no business listing or matches here. Use the admin console to manage members, membership requests and content.</p><button class="btn btn-primary" onclick="go('#/admin')">${ico("shield")} Open admin console</button></div>` : `        <div class="card">
          <div class="dh"><h2>Your listing</h2><button class="btn btn-sm" onclick="go('#/edit')">${ico("edit")} Edit listing</button></div>
          ${hasListing ? `<span class="tag">${ico(ROLE_META[user.goal]?.ic || "compass")} ${esc(ROLE_META[user.goal]?.label || user.goal || "")}</span><p class="seekline">${esc(user.seek)}</p>${user._id ? `<button class="linkish" onclick="openMyListing()">View your public listing</button>` : ""}`
            : `<p class="muted" style="margin:0 0 12px">You haven't said what you seek yet. Add it to start getting matches.</p><button class="btn btn-primary" onclick="go('#/edit')">Add what you seek</button>`}
        </div>
        <div class="card">
          <div class="dh"><h2>Your best matches</h2><button class="btn btn-sm" onclick="go('#/search')">${ico("sparkle")} Run the matcher</button></div>
          ${best.length ? `<p class="muted" style="margin:-4px 0 6px;font-size:13.5px">${esc(recNote)}</p>` + best.map(({ m, score, reasons }) => `<button class="dm" onclick="go('#/member/${esc(m._id)}')">${ringHTML(score)}<span><b>${esc(m.company_name)}</b><small>${esc(m.country_name || m.country || "")}, ${esc((ROLE_META[m.goal]?.label || m.goal || "").toLowerCase())}</small><span class="muted">${reasons.length ? `<b>${esc(reasons.slice(0, 2).join(" · "))}</b> · ` : ""}${esc((m.seek || "").slice(0, 90))}${(m.seek || "").length > 90 ? "…" : ""}</span></span></button>`).join("") : `<p class="muted" style="margin:0">${hasListing ? "No matching members yet. Nobody on the site is offering or looking for what your listing describes. When a related business joins, it will appear here." : "Your matches will appear here once your listing says what you seek."}</p>`}
        </div>`}
        <div class="card">
          <h2 class="dt">Introduction requests received${received.length ? ` <span class="tag blue" style="vertical-align:middle">${received.length}</span>` : ""}</h2>
          ${received.length ? `<div class="intro-list">${received.map((i, n) => { const f = i.from_member || {}; const cid = esc(i.from_member_id || f._id || ""); const name = esc(f.company_name || "Member"); const msg = String(i.message || ""); const short = msg.length > 80 ? msg.slice(0, 80).trimEnd() + "…" : msg; const st = i.status === "accepted" ? `<span class="tag green" style="flex-shrink:0">Accepted</span>` : i.status === "declined" ? `<span class="tag" style="flex-shrink:0">Declined</span>` : `<span class="tag blue" style="flex-shrink:0">New · ${fmtShort(i.createdAt)}</span>`; const contact = [f.contact_person ? `<div><b>${esc(f.contact_person)}</b>${f.designation ? ", " + esc(f.designation) : ""}</div>` : "", f.email ? `<div>Email: <a class="alink" href="mailto:${esc(f.email)}">${esc(f.email)}</a></div>` : "", f.phone ? `<div>Phone: <a class="alink" href="tel:${esc(String(f.phone).replace(/\s+/g, ""))}">${esc(f.phone)}</a></div>` : "", f.country_name ? `<div>Country: ${esc(f.country_name)}</div>` : ""].join(""); const open = i.status === "sent" || i.status === "facilitated"; return `<div class="intro-row"><div class="intro-head"><span class="intro-n" aria-hidden="true">${n + 1}</span><div style="flex:1;min-width:0"><button type="button" class="intro-co" onclick="go('#/member/${cid}')" title="Open ${name}'s listing">${name}</button><div class="muted intro-short">${esc(short)}</div></div>${st}</div><button type="button" class="linkish intro-tog" id="rtog${n}" aria-expanded="false" aria-controls="rmsg${n}" onclick="toggleIntro(${n},'r')">View message</button><div class="intro-full" id="rmsg${n}" hidden><div class="intro-text">${esc(msg)}</div><div class="intro-contact">${contact}</div><div class="intro-actions">${open ? `<button type="button" class="btn btn-sm" onclick="introRespond('${esc(i._id)}','accept',this)">Accept</button><button type="button" class="btn btn-sm btn-ghost" onclick="introRespond('${esc(i._id)}','decline',this)">Decline</button>` : ""}<button type="button" class="linkish" onclick="toggleIntro(${n},'r')">Close message</button></div></div></div>`; }).join("")}</div>` : `<p class="muted" style="margin:0">No requests yet. When another member asks to be introduced to you, it will show here.</p>`}
        </div>
        <div class="card">
          <h2 class="dt">Introductions you've requested</h2>
          ${intros.length ? `<div class="intro-list">${intros.map((i, n) => { const cid = esc(i.to_member_id || i.to_member?._id || ""); const name = esc(i.to_company || i.to_member?.company_name || "Member"); const msg = String(i.message || ""); const short = msg.length > 80 ? msg.slice(0, 80).trimEnd() + "…" : msg; return `<div class="intro-row"><div class="intro-head"><span class="intro-n" aria-hidden="true">${n + 1}</span><div style="flex:1;min-width:0"><button type="button" class="intro-co" onclick="go('#/member/${cid}')" title="Open ${name}'s listing">${name}</button><div class="muted intro-short">${esc(short)}</div></div><span class="tag ${i.status === "declined" ? "" : "green"}" style="flex-shrink:0">${i.status === "accepted" ? "Accepted" : i.status === "declined" ? "Declined" : "Sent " + fmtShort(i.createdAt)}</span></div><button type="button" class="linkish intro-tog" id="itog${n}" aria-expanded="false" aria-controls="imsg${n}" onclick="toggleIntro(${n})">View message</button><div class="intro-full" id="imsg${n}" hidden><div class="intro-text">${esc(msg)}</div><button type="button" class="linkish" onclick="toggleIntro(${n})">Close message</button></div></div>`; }).join("")}</div>` : `<p class="muted" style="margin:0">None yet. Open a match and request an introduction.</p>`}
        </div>
        ${opportunities.length > 5 ? `<div><div class="dh"><h2>More opportunities for you</h2><button class="linkish" onclick="go('#/search')">Ask the AI matcher →</button></div>${carousel(opportunities.slice(5, 15).map(m => mktCardHTML({ ...mCard(m), seek: m.seek, tier: m.tier, image_url: m.image_url || null, cover_url: m.cover_url || null })).join(""), true, "More opportunities for you")}</div>` : ""}
        ${recentlyViewed.length ? `<div><div class="dh"><h2>Recently viewed</h2><button class="linkish" onclick="go('#/directory')">Browse directory →</button></div>${carousel(recentlyViewed.slice(0, 10).map(m => mktCardHTML({ ...mCard(m), seek: m.seek, tier: m.tier, image_url: m.image_url || null, cover_url: m.cover_url || null })).join(""), true, "Recently viewed")}</div>` : ""}
      </div>
      <div class="dash-side">
        <div class="card">
          <div class="dh"><h2>Your details</h2><button class="linkish" onclick="go('#/edit')">Edit</button></div>
          <dl class="kv" style="margin-top:0">${fields.filter(([, v]) => v && String(v).trim()).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}<dt>Membership</dt><dd>${esc(tier.t)}${mq.status === "pending" && mqTier ? `<br><span class="muted" style="font-size:12.5px">${esc(mqTier.t)} request pending</span>` : ""}</dd></dl>
        </div>
        <div class="card" id="pwCard">
          <h2 class="dt">${ico("lock")} Change password</h2>
          <form id="pwForm" novalidate>
            <div class="field" style="margin-bottom:10px"><label for="pw_cur">Current password</label><input id="pw_cur" type="password" autocomplete="new-password" data-lpignore="true" data-1p-ignore="true" placeholder="Your current password"><div class="err-msg">Enter your current password</div></div>
            <div class="field" style="margin-bottom:10px"><label for="pw_new">New password</label><input id="pw_new" type="password" autocomplete="new-password" placeholder="8+ characters, a letter and a number"><div class="err-msg">Use 8+ characters with a letter and a number</div></div>
            <div class="field" style="margin-bottom:12px"><label for="pw_conf">Confirm new password</label><input id="pw_conf" type="password" autocomplete="new-password" placeholder="Repeat new password"><div class="err-msg">Passwords do not match</div></div>
            <button class="btn btn-block" id="pwBtn" type="submit">${ico("check")} Update password</button>
          </form>
        </div>
        <div class="card">
          <h2 class="dt">Your active deals</h2>
          ${deals.length ? deals.map(myDealRow).join("") : `<p class="muted" style="margin:0">None yet. <button class="linkish" onclick="go('#/funding')">See opportunities</button></p>`}
        </div>
        <div class="card">
          <div class="dh"><h2>Deals on my listings</h2><span class="tag">${inboundDeals.length}</span></div>
          ${inboundDeals.length ? inboundDeals.map(inboundRow).join("") : `<p class="muted" style="margin:0">No one has expressed interest in your listings yet.</p>`}
        </div>
        <div class="card">
          <h2 class="dt">Your funding listings</h2>
          <div id="myFundList">${myFund.length ? myFund.map(fundRow).join("") : `<p class="muted" style="margin:0">None yet. <button class="linkish" onclick="go('#/funding')">Create a listing</button></p>`}</div>
        </div>
        <div class="card" id="privacyCard">
          <h2 class="dt">Privacy and activity</h2>
          <p class="pstate ${cs === "granted" ? "on" : ""}"><i></i>${esc(consentLine(user))}</p>
          <p class="muted" style="margin:6px 0 12px">${cs === "granted" ? "We record the pages you open and what you click while logged in. We never record what you type." : "Nothing you click is recorded. You can agree to tracking if you'd like to help improve the platform."}</p>
          ${cs === "granted" ? `<button class="btn btn-sm btn-block" data-no-track onclick="dashConsent('withdrawn')">Stop tracking</button>` : `<button class="btn btn-sm btn-block" data-no-track onclick="dashConsent('granted')">Agree to click tracking</button>`}
          <p style="margin:12px 0 0"><button class="btn btn-sm btn-block" data-no-track onclick="go('#/activity')">${ico("eye")} Open My activity</button></p>
          <p style="margin:12px 0 0"><a class="linkish" href="#/privacy" data-no-track>Read the tracking notice</a></p>
        </div>
        <button class="btn btn-block" onclick="logout()">${ico("logout")} Log out</button>
      </div>
    </div>
  </div></section>`;

  const pwForm = decorateForm({
    pw_cur: { kind: FIELD_KIND.MANDATORY, msg: "Enter your current password" },
    pw_new: { kind: FIELD_KIND.MANDATORY, rule: validators.password, msg: "Use 8+ characters with a letter and a number" },
    pw_conf: { kind: FIELD_KIND.MANDATORY, rule: (v) => v === $("#pw_new").value, msg: "Passwords do not match" },
  });
  $("#pwForm").onsubmit = async (e) => {
    e.preventDefault();
    if (!pwForm.validate()) return;
    const btn = $("#pwBtn");
    btn.disabled = true; btn.textContent = "Updating…";
    const ok = await svc.changePassword({ current_password: $("#pw_cur").value, new_password: $("#pw_new").value });
    if (ok) {
      $("#pw_cur").value = ""; $("#pw_new").value = ""; $("#pw_conf").value = "";
      toast("Password updated", "Your new password is active.");
    }
    btn.disabled = false;
    btn.innerHTML = `${ico("check")} Update password`;
  };

}


/**
 * Show or hide the full text of a sent introduction on the dashboard.
 * @param {number} n row number (0-based)
 * @param {string} [kind] "r" for the received list
 */
export function toggleIntro(n, kind) {
  const p = kind === "r" ? "r" : "i";
  const box = document.getElementById(p + "msg" + n), btn = document.getElementById(p + "tog" + n);
  if (!box || !btn) return;
  const open = box.hidden;
  box.hidden = !open;
  btn.setAttribute("aria-expanded", String(open));
  btn.hidden = open;
}


/**
 * Accept or decline a received introduction, then reload the dashboard.
 * @param {string} id introduction id
 * @param {"accept"|"decline"} action
 */
export async function introRespond(id, action, btn) {
  const row = btn && btn.closest(".intro-row");
  const btns = row ? [...row.querySelectorAll(".intro-actions .btn")] : [];
  btns.forEach((b) => (b.disabled = true));
  const ok = await useServices().respondIntro(id, action);
  if (!ok) {
    btns.forEach((b) => (b.disabled = false));
    return toast("Could not update", "Please try again in a moment.", false);
  }
  toast(action === "accept" ? "Introduction accepted" : "Introduction declined", action === "accept" ? "The sender has been told and can now contact you." : "The sender has been told politely.", true);
  if (row) {
    btns.forEach((b) => b.remove());
    const tag = row.querySelector(".intro-head > .tag");
    if (tag) {
      tag.textContent = action === "accept" ? "Accepted" : "Declined";
      tag.className = "tag" + (action === "accept" ? " green" : "");
    }
  }
}
