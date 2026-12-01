/* eslint-disable */
import { ccChip, pIco } from '../../components/Chips/Chips.js';
import { toast } from '../../components/Toasts/toast.js';
import { DEAL_STAGES } from '../../constant/forms.js';
import useServices from './hooks/useServices.js';
import { esc, ico, imgTag } from '../../utils/helpers.js';
import { go } from '../../utils/router.js';
import { state } from '../../utils/state.js';
import { logActivity } from '../../utils/activity.js';
import { ownsListing } from '../../utils/ownership.js';
import fundingServices from '../Funding/hooks/useServices.js';

const _svc = useServices();

/**
 * Render the deal page into the app container.
 * @param {HTMLElement} app mount node (#app)
 * @param {string} id record id
 */
export async function viewDeal(app, id) {
  app.innerHTML = `<section><div class="wrap narrow"><div class="loading-shimmer" style="height:300px;border-radius:12px;margin-top:24px"></div></div></section>`;

  const f = await _svc.getFundingDetail(id);
  if (!f) {
    app.innerHTML = `<section><div class="wrap"><div class="empty">This opportunity isn't available. <button class="linkish" onclick="go('#/funding')">Back to funding</button></div></div></section>`;
    return;
  }

  const company = f.company || f.company_name;
  logActivity("View", company || "Funding listing", { sector: f.sector || null, country: f.country || null, goal: f.type || null });
  const country = f.country || "";
  const sector = f.sector || "";
  const amount = f.amount || "Undisclosed";
  const description = f.description || f.desc || "";
  const fid = f._id || f.id;
  const cur = f.my_stage ?? f.my_deal_stage ?? -1;
  const myDealId = f.my_deal_id || null;
  const last = DEAL_STAGES.length - 1;
  const cls = f.type === "For Sale" ? "gold" : f.type === "Seeking JV" ? "" : "green";
  const resp = f.my_response || (cur >= 1 ? "accepted" : cur === 0 ? "pending" : null);
  const roomOpen = cur >= 1 && resp === "accepted";
  const isOwn = f.is_own || ownsListing(f);

  let investorCount = 0;
  if (isOwn && state.USER) {
    try { investorCount = await _svc.getInboundDealsCount(fid); } catch {}
  }

  const withdraw = `<button type="button" class="linkish" id="wdBtn" style="margin-top:10px;font-size:13.5px">Withdraw my interest</button>`;
  const action = isOwn
    ? `<div class="card" style="text-align:center"><p class="muted">This is your listing${f.status === "closed" ? " (closed)" : ""}. <button class="linkish" onclick="go('#/dashboard')">Edit or manage it from your dashboard</button>.</p>${investorCount > 0 ? `<div style="margin-top:8px"><span class="tag green" style="font-size:14px">${ico("users")} ${investorCount} investor${investorCount !== 1 ? "s" : ""} interested</span></div><p class="muted" style="margin:8px 0 0;font-size:13px">Go to your <button class="linkish" onclick="go('#/dashboard')">Dashboard</button> to accept or decline and move deals forward.</p>` : `<p class="muted" style="margin:6px 0 0;font-size:13px">No investors yet. Share the listing to attract interest.</p>`}</div>`
    : f.status === "closed" && cur < 0
      ? `<div style="background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:14px 16px;text-align:center"><div style="font-size:15px;font-weight:600;margin-bottom:4px">This listing is closed</div><div class="muted" style="font-size:13.5px">The company is no longer taking new interest. <button class="linkish" onclick="go('#/funding')">Browse other opportunities</button></div></div>`
    : cur < 0
      ? `<button class="btn btn-primary btn-block" id="actBtn">${ico("star")} Express interest</button>`
      : resp === "declined"
        ? `<div style="background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:14px 16px;text-align:center"><div style="font-size:15px;font-weight:600;margin-bottom:4px">Interest declined</div><div class="muted" style="font-size:13.5px">The company is not able to take your interest forward right now. You can look at other opportunities.</div><button class="linkish" style="margin-top:8px" onclick="go('#/funding')">Browse opportunities</button></div>`
        : cur >= last
          ? `<div class="card" style="text-align:center;background:var(--green-soft)"><b>${ico("check")} Deal closed</b><div class="muted">This opportunity has completed the pipeline.</div></div>`
          : resp === "pending"
            ? `<div style="background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:14px 16px;text-align:center"><div style="font-size:15px;font-weight:600;margin-bottom:4px">${ico("clock")} Waiting for the owner</div><div class="muted" style="font-size:13.5px">Your interest was sent. The company has been notified and will accept or decline it. The data room opens once they accept.</div>${withdraw}</div>`
            : `<div style="background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:14px 16px;text-align:center"><div style="font-size:15px;font-weight:600;margin-bottom:4px">${ico("check")} Interest accepted</div><div class="muted" style="font-size:13.5px">You're at <b>${esc(DEAL_STAGES[cur])}</b>. The company moves the deal to the next stage when ready.</div>${withdraw}</div>`;

  app.innerHTML = `
  <section><div class="wrap deal-top">
    <button class="backlink" onclick="go('#/funding')">${ico("back")} Back to funding</button>
    <div class="deal-layout">
    <div class="deal-left"><div class="card deal-sticky" style="padding:0;overflow:hidden">
      <div class="media-hero deal-hero ${(f.cover_url||f.image_url) ? "" : "noimg"}">${(f.cover_url||f.image_url) ? imgTag(f.cover_url||f.image_url, company) : `<span class="ph-ico">${ico(f.type === "For Sale" ? "briefcase" : f.type === "Seeking JV" ? "handshake" : "wallet")}</span>`}<div class="cap">${ccChip(country, "on-photo")} ${esc(country)}</div></div>
      <div style="padding:20px">
        <div class="top"><div><h1 style="font-size:27px;margin:0">${esc(company)}</h1><div class="muted" style="margin-top:4px">${pIco(sector)} ${esc(sector)}</div></div><div style="text-align:right"><span class="tag ${cls}">${esc(f.type)}</span><div class="amt" style="font-size:24px;margin-top:6px">${esc(amount)}</div></div></div>
        <p style="margin:14px 0 0;font-size:15px;line-height:1.6;color:var(--text-soft)">${esc(description)}</p>
      </div>
    </div></div>
    <div class="deal-right">
    <div class="card">
      <h2 style="font-size:18px;margin:0 0 4px">Deal pipeline</h2>
      <p class="muted" style="margin:0 0 10px">The chamber facilitates each stage after you express interest.</p>
      ${(f.status === "closed" && cur >= 0 && !isOwn) ? `<div style="background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:10px 14px;margin:0 0 12px;font-size:13.5px"><b>This listing is closed to new members.</b> Your deal is still active.</div>` : ""}
      <ol class="stepper">${DEAL_STAGES.map((st, i) => { const done = i < cur || (cur === last); const act = i === cur && cur !== last; return `<li class="stp ${done ? "done" : act ? "active" : ""}"><div class="dot">${done ? ico("check") : i + 1}</div><div class="lbl">${st}</div></li>`; }).join("")}</ol>
      <div style="margin-top:14px">${action}</div>
      ${cur >= 0 && cur < last ? `<p class="muted" style="margin:10px 0 0;text-align:center">Current stage: <b style="color:var(--text)">${esc(DEAL_STAGES[cur])}</b></p>` : ""}
    </div>
    ${(roomOpen && f.owner_contact) ? `<div class="card" style="margin-top:16px"><h2 style="font-size:18px;margin:0 0 4px">Contact ${esc(f.owner_contact.company_name || company)}</h2><p class="muted" style="margin:0 0 10px;font-size:13.5px">They accepted your interest. Reach out to arrange the next step, for example an intro call.</p><div class="intro-contact" style="border-top:none;padding-top:0;margin:0"><div><b>${esc(f.owner_contact.contact_person || "")}</b>${f.owner_contact.designation ? ", " + esc(f.owner_contact.designation) : ""}</div>${f.owner_contact.email ? `<div>Email: <a class="alink" href="mailto:${esc(f.owner_contact.email)}">${esc(f.owner_contact.email)}</a></div>` : ""}${f.owner_contact.phone ? `<div>Phone: <a class="alink" href="tel:${esc(String(f.owner_contact.phone).replace(/\\s+/g, ""))}">${esc(f.owner_contact.phone)}</a></div>` : ""}${f.owner_contact.website ? `<div>Website: <a class="alink" href="${esc(/^https?:/i.test(f.owner_contact.website) ? f.owner_contact.website : "https://" + f.owner_contact.website)}" target="_blank" rel="noopener">${esc(f.owner_contact.website)}</a></div>` : ""}</div></div>` : ""}
    <div class="card" style="margin-top:16px">
      <div class="top" style="align-items:center"><h2 style="font-size:18px;margin:0">Data room</h2>${isOwn ? `<span class="lock-pill">${ico("lock")}Only members you accept can open these</span>` : roomOpen ? `<span class="tag green">${ico("unlock")}Access granted</span>` : `<span class="lock-pill">${ico("lock")}Opens when the owner accepts</span>`}</div>
      <div id="docList" style="margin-top:8px"><div class="loading-shimmer" style="height:60px;border-radius:8px"></div></div>
    </div>
    </div></div>
  </div></section>`;

  // Data room documents
  const SLOTS = ["Investment teaser", "Financials & projections", "Cap table", "Legal & compliance"];
  const docEl = document.getElementById("docList");
  if (isOwn) {
    let mine = await _svc.getDocuments(fid);
    const paintOwner = () => {
      if (!docEl) return;
      docEl.innerHTML = `<p class="muted" style="margin:0 0 6px;font-size:13.5px">Upload your documents here (PDF, Word, Excel or PowerPoint, up to 10 MB each). Only members you accept can open them. Uploading again replaces the file.</p>` + SLOTS.map((t, i) => {
        const d = mine.find((x) => x.title === t), u = d && (d.file_url || d.url);
        return `<div class="doc-row"><span class="di">${ico("file")}</span><div style="flex:1;min-width:0"><b style="font-size:14px">${esc(t)}</b><div class="muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${u ? `${esc(d.file_name || "Uploaded file")} · <a class="alink" href="${esc(u)}" target="_blank" rel="noopener">Open</a>` : "Not uploaded yet"}</div></div><div class="intro-actions"><label class="btn btn-sm" for="dr_f${i}" style="cursor:pointer">${u ? "Replace" : "Upload"}</label><input type="file" id="dr_f${i}" data-title="${esc(t)}" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,application/pdf" style="display:none">${u ? `<button type="button" class="btn btn-sm btn-ghost" data-rm="${esc(d._id)}">Remove</button>` : ""}</div></div>`;
      }).join("");
      docEl.querySelectorAll("input[type=file]").forEach((inp) => inp.onchange = async () => {
        const file = inp.files[0]; if (!file) return;
        if (file.size > 10 * 1024 * 1024) { toast("File too large", "Maximum size is 10 MB.", false); inp.value = ""; return; }
        if (!/\.(pdf|docx?|xlsx?|pptx?)$/i.test(file.name)) { toast("Wrong file type", "Use PDF, Word, Excel or PowerPoint.", false); inp.value = ""; return; }
        const lab = docEl.querySelector(`label[for="${inp.id}"]`); if (lab) lab.textContent = "Uploading…";
        const url = await fundingServices().uploadImage(file);
        const out = url ? await _svc.addDocument(fid, { title: inp.dataset.title, file_url: url, file_name: file.name }) : null;
        if (out) { mine = mine.filter((x) => x.title !== inp.dataset.title).concat(out); toast("Document uploaded", `${inp.dataset.title} is in the data room.`, true); }
        paintOwner();
      });
      docEl.querySelectorAll("[data-rm]").forEach((b) => b.onclick = async () => {
        if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again"; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = "Remove"; } }, 4000); return; }
        b.disabled = true;
        if (await _svc.removeDocument(fid, b.dataset.rm)) { mine = mine.filter((x) => String(x._id) !== b.dataset.rm); toast("Document removed", "It is no longer in the data room.", true); }
        paintOwner();
      });
    };
    paintOwner();
  } else if (roomOpen) {
    const docs = await _svc.getDocuments(fid);
    if (docEl) {
      docEl.innerHTML = docs.length
        ? docs.map(d => { const u = d.file_url || d.url; return `<div class="doc-row"><span class="di">${ico("file")}</span><div style="flex:1;min-width:0"><b style="font-size:14px">${esc(d.title || d.name)}</b><div class="muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(d.file_name || "Available")}</div></div>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener" class="btn btn-sm">${ico("eye")} Open</a>` : ""}</div>`; }).join("")
        : `<p class="muted" style="margin:0">Access granted. The company has not uploaded documents yet. You can contact them directly using the details above.</p>`;
    }
  } else if (docEl) {
    docEl.innerHTML = SLOTS.map(t => `<div class="doc-row"><span class="di">${ico("file")}</span><div style="flex:1"><b style="font-size:14px">${t}</b><div class="muted">Opens when the owner accepts your interest</div></div><span class="lock-pill">${ico("lock")}</span></div>`).join("");
  }

  const actBtn = document.getElementById("actBtn");
  if (actBtn) actBtn.onclick = async () => {
    if (!state.USER) { toast("Create an account first", "Register to express interest.", false); go("#/register"); return; }
    actBtn.disabled = true; actBtn.textContent = "Sending…";
    const result = await _svc.expressInterest(fid);
    if (result) go("#/deal/" + fid);
    else { actBtn.disabled = false; actBtn.innerHTML = `${ico("star")} Express interest`; }
  };

  const wd = document.getElementById("wdBtn");
  if (wd) wd.onclick = async () => {
    if (!wd.dataset.sure) {
      wd.dataset.sure = "1"; wd.textContent = "Tap again to confirm";
      setTimeout(() => { if (wd.isConnected) { delete wd.dataset.sure; wd.textContent = "Withdraw my interest"; } }, 4000);
      return;
    }
    wd.disabled = true;
    if (await _svc.withdrawInterest(fid)) go("#/deal/" + fid);
    else wd.disabled = false;
  };
}
