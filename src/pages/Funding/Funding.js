/* eslint-disable */
import { ccChip } from '../../components/Chips/Chips.js';
import { toast } from '../../components/Toasts/toast.js';
import { DEAL_STAGES } from '../../constant/forms.js';
import { CURRENCIES } from '../../constant/currencies.js';
import { PILLARS } from '../../constant/pillars.js';
import { decorateForm, FIELD_KIND, setAutoValue } from '../../utils/fields.js';
import useServices from './hooks/useServices.js';
import { ownsListing } from '../../utils/ownership.js';
import { openFundingEditor } from '../../utils/fundingEditor.js';
import { fundingApi } from '../../utils/fundingApi.js';
import { $, $$, esc, ico, img, imgTag } from '../../utils/helpers.js';
import { go } from '../../utils/router.js';
import { state } from '../../utils/state.js';

const _svc = useServices();
let _listings = [];
let _inboundMap = {}; // listingId → investor count
let _fil = { type: "All", sector: "All", q: "" };
const TYPES = [["All", "grid"], ["Seeking Investment", "wallet"], ["Seeking JV", "handshake"], ["For Sale", "briefcase"]];
const typeIcon = (t) => (TYPES.find((x) => x[0] === t) || [])[1] || "briefcase";

/**
 * Render the funding page into the app container.
 * @param {HTMLElement} app mount node (#app)
 * @param {*} _a unused route argument
 * @param {boolean} soft true on a background refresh: keep focus/scroll
 */
export async function viewFunding(app, _a, soft) {
  if (soft && $("#fund_list")) { paintFund(); return; }
  let ftype = "Seeking Investment";

  app.innerHTML = `
  <section><div class="wrap">
    <span class="kicker">Capital &amp; deals</span>
    <h1 class="page-h">Funding &amp; JV marketplace.</h1>
    <p class="page-sub">Members raising capital, seeking JV partners, or listing a business for sale. Express interest, or list your own.</p>
    <div class="fund-layout" style="margin-top:18px">
      <aside class="fund-col" aria-label="Filter listings"><div class="card fund-sticky fund-filters">
        <h2 style="font-size:16px;margin:0 0 12px">Filters</h2>
        <div class="field" style="margin-bottom:14px"><label for="fil_q">${ico("search")}Search</label><input id="fil_q" type="search" placeholder="Company or keyword" autocomplete="off"></div>
        <div id="fil_body"></div>
      </div></aside>
      <div class="main" id="fund_list"><div class="loading-shimmer" style="height:200px;border-radius:12px"></div></div>
      <div class="side">
        <form class="card fund-sticky" id="fundForm" novalidate>
          <h2 style="font-size:18px;margin:0 0 4px">List your business</h2>
          <p class="muted" style="margin:0 0 14px">Publish a capital, JV or sale opportunity to the network.</p>
          <span class="flabel">${ico("filter")}Listing type</span>
          <div class="roles" id="ftypes" style="margin:6px 0 14px">${[["Seeking Investment", "wallet"], ["Seeking JV", "handshake"], ["For Sale", "briefcase"]].map(([t, i]) => `<button type="button" class="role" data-t="${t}" aria-pressed="${t === ftype}">${ico(i)}${t}</button>`).join("")}</div>
          <div class="field" style="margin-bottom:12px"><label for="ff_company">${ico("building")}Company</label><input id="ff_company" value="${state.USER ? esc(state.USER.company_name || "") : ""}"><div class="err-msg">Enter the company name</div></div>
          <div class="field" style="margin-bottom:12px"><label for="ff_amount">${ico("coins")}Amount</label>
            <div class="amt-row">
              <select id="ff_cur" aria-label="Currency" data-search-ph="Search country or currency code" data-pop-w="300">${CURRENCIES.map(([c, n, k]) => `<option value="${c}" data-short="${c}" data-hint="${esc(k.split(", ")[0])}" data-keys="${esc(k)}">${c} · ${esc(n)}</option>`).join("")}</select>
              <input id="ff_amount" inputmode="decimal" autocomplete="off" placeholder="e.g. 5" aria-label="Amount">
              <select id="ff_unit" aria-label="Unit"><option value="">Exact</option><option value="K">Thousand</option><option value="M" selected>Million</option><option value="B">Billion</option></select>
            </div>
            <div class="err-msg">Enter a number above 0, like 5 or 2.5</div></div>
          <div class="field" style="margin-bottom:0"><label for="ff_sector">${ico("grid")}Sector</label><select id="ff_sector">${PILLARS.map(p => `<option ${state.USER && (state.USER.sector || state.USER.pillar) === p ? "selected" : ""}>${p}</option>`).join("")}</select></div>
          <div class="field full" style="margin-top:12px"><label for="ff_desc">${ico("file")}Description</label><textarea id="ff_desc" maxlength="400" placeholder="What you're offering and why…"></textarea><div class="err-msg">Describe the opportunity</div></div>
          <div class="field full" style="margin-top:12px">
            <label style="display:flex;align-items:center;gap:6px;margin-bottom:8px">${ico("image")}Listing image <span class="muted" style="font-weight:400">(optional)</span></label>
            <div id="ff_img_preview" style="display:none;margin-bottom:8px;position:relative;width:100%;height:120px;border-radius:10px;overflow:hidden;background:var(--surface-2)"><img id="ff_img_thumb" src="" alt="" style="width:100%;height:100%;object-fit:cover"><button type="button" onclick="document.getElementById('ff_img_preview').style.display='none';document.getElementById('ff_img_drop').style.display='flex';document.getElementById('ff_img').value='';window._fundImgUrl=null" style="position:absolute;top:6px;right:6px;background:rgba(0,0,0,.6);border:none;color:#fff;border-radius:50%;width:24px;height:24px;cursor:pointer;font-size:15px;line-height:1.1">×</button></div>
            <label for="ff_img" id="ff_img_drop" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;border:2px dashed var(--line);border-radius:10px;padding:18px 12px;cursor:pointer;transition:border-color .15s;text-align:center" onmouseover="this.style.borderColor='var(--blue-bright)'" onmouseout="this.style.borderColor='var(--line)'">
              <span style="color:var(--blue-text);display:inline-flex;font-size:26px">${ico("image")}</span>
              <span style="font-size:13.5px;font-weight:600">Click to upload, or drag an image here</span>
              <span class="muted" style="font-size:12px">JPG, PNG or WEBP · up to 5 MB</span>
            </label>
            <p class="hint" style="margin:8px 0 0;font-size:12.5px;line-height:1.5">Best size: <b>1200 × 675 px</b> (16:9, landscape). Keep the main subject in the middle so nothing is cut off on phones.</p>
            <input id="ff_img" type="file" accept="image/*" style="display:none">
          </div>
          <button class="btn btn-primary btn-block" id="publishBtn" type="submit" style="margin-top:14px">${ico("rocket")} Publish listing</button>
        </form>
      </div>
    </div>
  </div></section>`;

  window._fundImgUrl = null;
  window._fundImgUploading = false;
  $("#ftypes").onclick = e => { const b = e.target.closest(".role"); if (!b) return; ftype = b.dataset.t; $$("#ftypes .role").forEach(x => x.setAttribute("aria-pressed", String(x === b))); };

  // Image preview + upload handler — disable publish while uploading
  document.getElementById("ff_img").onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast("File too large", "Maximum image size is 5 MB.", false); e.target.value = ""; return; }
    const prev = document.getElementById("ff_img_preview");
    const drop = document.getElementById("ff_img_drop");
    const thumb = document.getElementById("ff_img_thumb");
    const btn = document.getElementById("publishBtn");
    thumb.src = URL.createObjectURL(file);
    prev.style.display = "block";
    if (drop) drop.style.display = "none";
    // Block submit until upload finishes
    window._fundImgUploading = true;
    if (btn) { btn.disabled = true; btn.textContent = "Uploading image…"; }
    const url = await _svc.uploadImage(file);
    window._fundImgUploading = false;
    if (btn) { btn.disabled = false; btn.innerHTML = `${ico("rocket")} Publish listing`; }
    if (url) { window._fundImgUrl = url; }
    else { prev.style.display = "none"; if (drop) drop.style.display = "flex"; e.target.value = ""; window._fundImgUrl = null; }
  };

  // Load listings + inbound deals (for owner investor count)
  const [fetchedListings, inbound] = await Promise.all([
    _svc.getFunding(),
    state.USER ? _svc.getInboundDeals() : Promise.resolve([]),
  ]);
  _listings = fetchedListings;
  _inboundMap = {};
  for (const d of inbound) {
    const lid = d.funding_listing_id?.toString?.() || String(d.funding_listing_id || "");
    _inboundMap[lid] = (_inboundMap[lid] || 0) + 1;
  }
  paintFund();
  $("#fil_q").addEventListener("input", (e) => { _fil.q = e.target.value; paintFund(); });
  $("#fil_body").addEventListener("click", (e) => {
    const b = e.target.closest("[data-fk]"); if (!b) return;
    if (b.dataset.fk === "clear") _fil = { type: "All", sector: "All", q: "" }, $("#fil_q").value = "";
    else _fil[b.dataset.fk] = b.dataset.v;
    paintFund();
  });

  // Colour-coding + validation (SOP): red = required, green = optional.
  const coName = state.USER && state.USER.company_name ? state.USER.company_name : "";
  $("#ff_amount").addEventListener("input", (e) => { e.target.value = e.target.value.replace(/[^\d.,]/g, ""); });
  const fundSpec = decorateForm({
    ff_company: coName ? { kind: FIELD_KIND.AUTO, autoValue: coName } : { kind: FIELD_KIND.MANDATORY, msg: "Enter the company name" },
    ff_desc:    { kind: FIELD_KIND.MANDATORY, msg: "Add a short description" },
    ff_amount:  { kind: FIELD_KIND.OPTIONAL, rule: (v) => /^\d+(\.\d{1,2})?$/.test(v.replace(/,/g, "")) && Number(v.replace(/,/g, "")) > 0, msg: "Enter a number above 0, like 5 or 2.5" },
    ff_sector:  { kind: FIELD_KIND.OPTIONAL },
  });
  $("#fundForm").onsubmit = async (e) => {
    e.preventDefault();
    if (window._fundImgUploading) { toast("Please wait", "Image is still uploading…", false); return; }
    if (!state.USER) { toast("Create an account first", "Log in to publish a listing.", false); go("#/login"); return; }
    if (!fundSpec.validate()) { toast("Check the form", "Please fix the highlighted fields.", false); return; }
    const btn = $("#publishBtn"); btn.disabled = true; btn.textContent = "Publishing…";
    const formData = {
      type: ftype,
      company: $("#ff_company").value.trim(),
      amount: $("#ff_amount").value.trim() ? `${$("#ff_cur").value} ${$("#ff_amount").value.replace(/,/g, "").trim()}${$("#ff_unit").value}` : "Undisclosed",
      sector: $("#ff_sector").value,
      description: $("#ff_desc").value.trim(),
      image_url: window._fundImgUrl || null,
    };
    const result = await _svc.publishListing(formData);
    if (result) {
      toast("Listing published", "It's live in the marketplace.", true, { duration: 10000 });
      window._fundImgUrl = null;
      _listings = await _svc.getFunding();
      paintFund();
      $("#fundForm").reset();
      if (coName) setAutoValue("ff_company", coName);
      document.getElementById("ff_img_preview").style.display = "none";
      document.getElementById("ff_img_drop").style.display = "flex";
    }
    btn.disabled = false; btn.innerHTML = `${ico("rocket")} Publish listing`;
  };
}

/**
 * Redraw the funding list from the current filters.
 */
export function paintFund() {
  const el = $("#fund_list"); if (!el) return;
  const fb = $("#fil_body");
  const q = _fil.q.trim().toLowerCase();
  const textOk = (f) => !q || `${f.company || f.company_name || ""} ${f.description || ""} ${f.sector || ""} ${f.country_name || ""}`.toLowerCase().includes(q);
  const base = _listings.filter(textOk);
  const count = (fn) => base.filter(fn).length;
  if (fb) {
    const sectors = [...new Set(_listings.map((f) => f.sector).filter(Boolean))];
    const row = (k, v, label, n, ic) => `<button type="button" class="fchip" data-fk="${k}" data-v="${esc(v)}" aria-pressed="${_fil[k] === v}">${ic ? ico(ic) : ""}<span class="fl">${esc(label)}</span><span class="cnt">${n}</span></button>`;
    fb.innerHTML = `<span class="flabel">Listing type</span><div class="fchips">${TYPES.map(([t, i]) => row("type", t, t === "All" ? "All types" : t, count((f) => (_fil.sector === "All" || f.sector === _fil.sector) && (t === "All" || f.type === t)), i)).join("")}</div>
      <span class="flabel" style="margin-top:16px">Sector</span><div class="fchips">${row("sector", "All", "All sectors", count((f) => _fil.type === "All" || f.type === _fil.type))}${sectors.map((x) => row("sector", x, x, count((f) => f.sector === x && (_fil.type === "All" || f.type === _fil.type)))).join("")}</div>
      ${(_fil.type !== "All" || _fil.sector !== "All" || q) ? `<button type="button" class="linkish" data-fk="clear" style="margin-top:14px;font-size:13.5px">Clear filters</button>` : ""}`;
  }
  if (!_listings.length) { el.innerHTML = `<div class="empty">No listings yet. Be the first to publish one.</div>`; return; }
  const shown = base.filter((f) => (_fil.type === "All" || f.type === _fil.type) && (_fil.sector === "All" || f.sector === _fil.sector));
  if (!shown.length) { el.innerHTML = `<div class="empty">No listings match these filters. <button class="linkish" data-fk="clear" onclick="document.querySelector('#fil_body [data-fk=clear]')?.click()">Clear filters</button></div>`; return; }
  el.innerHTML = `<p class="muted" style="margin:0 0 10px;font-size:13.5px">${shown.length} listing${shown.length !== 1 ? "s" : ""}</p>` + shown.map(f => {
    const company = f.company || f.company_name;
    const country = f.country || (state.USER && state.USER.country) || "";
    const cls = f.type === "For Sale" ? "gold" : f.type === "Seeking JV" ? "" : "green";
    const fundImg = f.cover_url || f.image_url || "";
    const lid = (f._id || f.id || "").toString();
    const isOwn = ownsListing(f);
    const investorCount = isOwn ? (_inboundMap[lid] || 0) : 0;
    const investorBadge = isOwn ? `<span class="tag ${investorCount > 0 ? "green" : ""}" style="font-size:12px">${ico("users")} ${investorCount} investor${investorCount !== 1 ? "s" : ""} interested</span>` : "";
    return `<article class="fund-item"><div class="ph">${fundImg ? imgTag(fundImg, "") : `<span class="ph-ico">${ico(typeIcon(f.type))}</span>`}</div><div class="b"><div class="top"><div><h3 class="serif" style="font-weight:600;font-size:18px;margin:0">${esc(company)}</h3><div class="muted" style="margin-top:3px;display:flex;gap:6px;align-items:center;flex-wrap:wrap">${ccChip(country)} ${esc(f.country_name || country)} · ${esc(f.sector || "")}</div></div><div style="text-align:right"><span class="tag ${cls}">${esc(f.type)}</span><div class="amt" style="margin-top:6px">${esc(f.amount || "Undisclosed")}</div></div></div><p class="fund-desc">${esc(f.description || f.desc || "")}</p><div style="margin-top:12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn btn-sm btn-primary" onclick="go('#/deal/${esc(f._id || f.id)}')">${ico("eye")} View opportunity</button>${isOwn ? `<button class="btn btn-sm" onclick="fundEditOwn('${esc(lid)}')">${ico("edit")} Edit</button><button class="btn btn-sm btn-ghost" onclick="fundCloseOwn('${esc(lid)}',this)">Close listing</button>` : ""}${investorBadge}</div></div></article>`;
  }).join("");
}


/**
 * Open the edit window for one of my listings shown on the funding page.
 * @param {string} id listing id
 */
export function fundEditOwn(id) {
  const f = _listings.find((x) => String(x._id || x.id) === String(id));
  if (!f) return;
  openFundingEditor(f, (u) => {
    _listings = _listings.map((x) => (String(x._id || x.id) === String(id) ? { ...x, ...u } : x));
    paintFund();
  });
}

/**
 * Close one of my listings from the funding page (first tap asks to confirm).
 * @param {string} id listing id
 * @param {HTMLElement} btn the button
 */
export async function fundCloseOwn(id, btn) {
  if (btn && !btn.dataset.sure) {
    btn.dataset.sure = "1"; btn.textContent = "Tap again to confirm";
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.sure; btn.textContent = "Close listing"; } }, 4000);
    return;
  }
  if (btn) btn.disabled = true;
  const out = await fundingApi.close(id);
  if (!out.ok) { if (btn) btn.disabled = false; return toast("Could not close", out.message || "Please try again.", false); }
  _listings = _listings.filter((x) => String(x._id || x.id) !== String(id));
  paintFund();
  toast("Listing closed", "It is off the marketplace. You can reopen it from your dashboard.", true);
}
