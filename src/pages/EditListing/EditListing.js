/* eslint-disable */
import { toast } from '../../components/Toasts/toast.js';
import { refreshNotifs } from '../../utils/notifications.js';
import { COUNTRIES } from '../../constant/countries.js';
import { PILLARS, PILLAR_HINTS } from '../../constant/pillars.js';
import { ROLE_META, TIERS } from '../../constant/roles.js';
import { decorateForm, validators, FIELD_KIND } from '../../utils/fields.js';
import useServices from './hooks/useServices.js';
import { $, $$, esc, ico, isEmail, wc } from '../../utils/helpers.js';
import { go } from '../../utils/router.js';
import { openLightbox } from '../../utils/lightbox.js';
import { state } from '../../utils/state.js';

const _svc = useServices();

/**
 * Render the edit listing page into the app container.
 * @param {HTMLElement} app mount node (#app)
 */
export async function viewEditListing(app) {
  // Fetch fresh data from API
  const fresh = await _svc.getMe();
  if (fresh) state.USER = { ...state.USER, ...fresh, _id: state.USER && state.USER._id ? state.USER._id : fresh._id };

  const user = state.USER || {};
  let goal = user.goal || user.type || "sell";
  const curTier = user.tier || user.membership_type || "open";
  const pendTier = user.tier_request?.status === "pending" ? user.tier_request.requested_tier : null;
  let tier = pendTier || curTier;
  const tierNoteText = () => {
    if (tier === curTier && !pendTier) return "";
    if (tier === pendTier) return `Your ${TIERS[tier].t} request is waiting for admin approval. You stay on ${TIERS[curTier].t} until then.`;
    if (tier === "open") return pendTier ? "Your pending request will be withdrawn when you save." : "Switching to Open Listing is applied as soon as you save.";
    return `Saving sends a ${TIERS[tier].t} request to the chamber admin. You stay on ${TIERS[curTier].t} until it is approved.`;
  };
  let _imageUrl = user.image_url || null;
  let _coverUrl = user.cover_url || null;
  let _gallery = Array.isArray(user.gallery) ? [...user.gallery] : [];

  const galleryThumbsHTML = () => _gallery.length
    ? _gallery.map((u, i) => `<div class="gal-th" data-open="${i}" title="Click to view"><img src="${esc(u)}" alt=""><button type="button" data-gi="${i}" class="gal-rm rm-x" style="top:3px;right:3px;width:20px;height:20px;font-size:13px" aria-label="Remove image ${i + 1}">×</button></div>`).join("")
    : `<span class="muted" style="font-size:13px">No images yet</span>`;

  app.innerHTML = `
  <section><div class="wrap narrow">
    <button class="backlink" onclick="go('#/dashboard')">${ico("back")} Back to dashboard</button>
    <h1 class="page-h">Edit your listing.</h1>
    <form class="card" style="margin-top:16px" id="editForm" novalidate>

      <div class="field full" style="margin-bottom:18px">
        <span class="flabel">${ico("user")}Profile image</span>
        <div style="display:flex;gap:16px;align-items:center;margin-top:8px">
          <div class="rm-wrap" style="flex-shrink:0">
            <div id="img_preview" style="width:72px;height:72px;border-radius:50%;background:var(--surface-2);border:2px solid var(--line);overflow:hidden;display:flex;align-items:center;justify-content:center;color:var(--text-soft)">
              ${user.image_url ? `<img src="${esc(user.image_url)}" style="width:100%;height:100%;object-fit:cover">` : ico("user")}
            </div>
            <button type="button" class="rm-x" id="img_rm" aria-label="Remove profile image" title="Remove image" ${user.image_url ? "" : "hidden"}>×</button>
          </div>
          <div style="flex:1">
            <label for="img_file" class="btn btn-sm btn-ghost" style="cursor:pointer;display:inline-flex;gap:6px;align-items:center">${ico("file")} Choose image</label>
            <input id="img_file" type="file" accept="image/*" style="display:none">
            <div id="img_status" class="muted" style="margin-top:6px;font-size:13px">${user.image_url ? "Image uploaded" : "JPG, PNG or WebP · max 5 MB"}</div>
          </div>
        </div>
      </div>

      <div class="field full" style="margin-bottom:18px">
        <span class="flabel">${ico("image")}Cover / banner image</span>
        <div class="rm-wrap cover">
        <div id="cover_preview" class="cover-banner cover-edit" style="border-radius:10px;background:var(--surface-2);border:2px dashed var(--line);overflow:hidden;margin-top:8px;display:flex;align-items:center;justify-content:center;color:var(--text-soft);position:relative">
          ${user.cover_url ? `<img src="${esc(user.cover_url)}" alt="">` : `<div style="text-align:center">${ico("image")}<div style="font-size:13px;margin-top:4px">No cover image</div></div>`}
        </div>
          <button type="button" class="rm-x" id="cover_rm" aria-label="Remove cover image" title="Remove cover" ${user.cover_url ? "" : "hidden"}>×</button>
        </div>
        <div style="display:flex;gap:10px;align-items:center;margin-top:8px">
          <label for="cover_file" class="btn btn-sm btn-ghost" style="cursor:pointer;display:inline-flex;gap:6px;align-items:center">${ico("file")} Choose cover</label>
          <input id="cover_file" type="file" accept="image/*" style="display:none">
          <span id="cover_status" class="muted" style="font-size:13px">${user.cover_url ? "Cover uploaded" : "Landscape · JPG, PNG or WebP · max 5 MB"}</span>
        </div>
        <p class="hint cover-tip">Best size: <b>1500 × 500 px</b> (3 wide to 1 high), JPG, PNG or WebP, up to 5 MB. Keep your logo and text near the middle so nothing is cut off on phones.</p>
      </div>

      <div class="field full" style="margin-bottom:18px">
        <span class="flabel">${ico("grid")}Gallery images <span class="muted" style="font-weight:400">(up to 6)</span></span>
        <div id="gal_thumbs" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;align-items:center">${galleryThumbsHTML()}</div>
        <div style="display:flex;gap:10px;align-items:center;margin-top:10px">
          <label for="gal_file" class="btn btn-sm btn-ghost" style="cursor:pointer;display:inline-flex;gap:6px;align-items:center">${ico("file")} Add image</label>
          <input id="gal_file" type="file" accept="image/*" multiple style="display:none">
          <span id="gal_status" class="muted" style="font-size:13px">JPG, PNG or WebP · max 5 MB each · pick or drop several at once</span>
        </div>
      </div>
      <div class="form-grid">
        <div class="field"><label for="e_name">${ico("building")}Company name</label><input id="e_name" value="${esc(user.company_name || user.name || "")}"><div class="err-msg" id="e_name_dup" role="alert">This company name is already registered.</div></div>
        <div class="field"><label for="e_site">${ico("globe")}Website</label><input id="e_site" value="${esc(user.website || user.site || "")}"><div class="err-msg" id="e_site_dup" role="alert">This website is already registered.</div><div class="hint" style="margin-top:5px">Optional. If you add it, we read your site to fill in your &ldquo;About the business&rdquo; section and list your products and prices, so buyers searching for what you sell can find you.</div></div>
        <div class="field"><label for="e_person">${ico("user")}Contact person</label><input id="e_person" value="${esc(user.contact_person || user.person || "")}"></div>
        <div class="field"><label for="e_role">${ico("briefcase")}Designation</label><input id="e_role" value="${esc(user.designation || user.role_t || "")}"></div>
        <div class="field"><label for="e_email">${ico("mail")}Email</label><input id="e_email" type="email" value="${esc(user.email || "")}"><div class="err-msg">Enter a valid email</div><div class="err-msg" id="e_email_dup" role="alert">This email is already registered to another account.</div></div>
        <div class="field"><label for="e_phone">${ico("phone")}Phone</label><input id="e_phone" value="${esc(user.phone || "")}"><div class="err-msg" id="e_phone_dup" role="alert">This phone number is already registered.</div></div>
        <div class="field"><label for="e_country">${ico("pin")}Country</label><select id="e_country">${COUNTRIES.map(([c]) => `<option ${c === (user.country_name || user.country) ? "selected" : ""}>${c}</option>`).join("")}</select></div>
        <div class="field"><label for="e_pillar">${ico("grid")}Sector</label><select id="e_pillar">${PILLARS.map(p => `<option data-hint="${esc(PILLAR_HINTS[p] || "")}" ${p === (user.sector || user.pillar) ? "selected" : ""}>${p}</option>`).join("")}</select></div>
      </div>
      <div class="err-msg" id="e_dupAlert" role="alert" style="margin-top:12px;font-size:13.5px"></div>
      <div class="field full" style="margin-top:18px">
        <span class="flabel">${ico("shield")}Membership type</span>
        <div class="choice-cards" id="e_tiers" style="margin-top:8px">${Object.entries(TIERS).map(([k, v]) => `<button type="button" class="choice" data-tier="${k}" aria-pressed="${k === tier}"><span class="t">${ico(v.ic)}${v.t}</span><span class="d" style="display:block">${v.d}</span>${k === pendTier ? `<span class="pend">Pending approval</span>` : k === curTier ? `<span class="pend" style="background:var(--green-soft);color:var(--green-text)">Current</span>` : ""}</button>`).join("")}</div>
        <p class="tier-note${tierNoteText() ? " show" : ""}" id="e_tierNote" role="status">${esc(tierNoteText())}</p>
      </div>
      <div class="field full" style="margin-top:18px"><span class="flabel">${ico("compass")}Primary goal</span><div class="roles" id="e_goals" style="margin-top:4px">${Object.entries(ROLE_META).map(([k, v]) => `<button type="button" class="role" data-goal="${k}" aria-pressed="${k === goal}">${ico(v.ic)}${v.label}</button>`).join("")}</div></div>
      <div class="field full" style="margin-top:16px"><label for="e_seek">${ico("search")}What you seek</label><textarea id="e_seek" maxlength="320">${esc(user.seek || "")}</textarea><div style="display:flex;justify-content:flex-end"><span class="wordcount" id="e_wc">0 words</span></div></div>
      <button class="btn btn-primary btn-block" id="saveBtn" type="submit" style="margin-top:18px">${ico("check")} Save changes</button>
      <button type="button" class="btn btn-ghost btn-block" style="margin-top:8px" onclick="go('#/dashboard')">Back to dashboard</button>
    </form>

  </div></section>`;

  // Colour-coding + validation spec (SOP): red = required, green = optional (format-checked only when filled).
  const editForm = decorateForm({
    e_name:   { kind: FIELD_KIND.MANDATORY, msg: "Enter your company name" },
    e_person: { kind: FIELD_KIND.MANDATORY, msg: "Enter a contact name" },
    e_country:{ kind: FIELD_KIND.MANDATORY },
    e_pillar: { kind: FIELD_KIND.MANDATORY },
    e_seek:   { kind: FIELD_KIND.MANDATORY, msg: "Describe what you're looking for" },
    e_site:   { kind: FIELD_KIND.OPTIONAL, rule: validators.url, msg: "Enter a valid website, like company.com" },
    e_role:   { kind: FIELD_KIND.OPTIONAL },
    e_email:  { kind: FIELD_KIND.OPTIONAL, rule: validators.email, msg: "Enter a valid email" },
    e_phone:  { kind: FIELD_KIND.OPTIONAL, rule: validators.phone, msg: "Enter a valid phone number" },
  });

  $("#e_tiers").onclick = e => { const c = e.target.closest(".choice"); if (!c) return; tier = c.dataset.tier; $$("#e_tiers .choice").forEach(x => x.setAttribute("aria-pressed", String(x === c))); const n = $("#e_tierNote"); n.textContent = tierNoteText(); n.classList.toggle("show", !!tierNoteText()); };
  $("#e_goals").onclick = e => { const b = e.target.closest(".role"); if (!b) return; goal = b.dataset.goal; $$("#e_goals .role").forEach(x => x.setAttribute("aria-pressed", String(x === b))); };
  const s = $("#e_seek"); const upd = () => { const n = wc(s.value); $("#e_wc").textContent = n + " words"; $("#e_wc").classList.toggle("warn", n > 25); }; s.oninput = upd; upd();

  // "Already registered" checks: company name, website, phone and email, each on its own, against OTHER members.
  // Your own listing and any field you have not changed are never flagged (server-side). Each taken field gets a
  // red border and its own message, plus a summary line under the form. Stale replies are dropped.
  const DUP_FIELDS = { company: ["e_name", "Company name"], website: ["e_site", "Website"], phone: ["e_phone", "Phone"], email: ["e_email", "Email"] };
  let dupSeq = 0, dupTimer = null;
  const setDup = (taken) => {
    for (const [k, [id]] of Object.entries(DUP_FIELDS)) {
      const on = taken.includes(k);
      $("#" + id).classList.toggle("err", on);
      $("#" + id + "_dup").classList.toggle("show", on);
    }
    const labels = taken.filter((k) => DUP_FIELDS[k]).map((k) => DUP_FIELDS[k][1]);
    $("#e_dupAlert").textContent = labels.length
      ? labels.join(", ") + (labels.length > 1 ? " are" : " is") + " already registered by another member."
      : "";
    $("#e_dupAlert").classList.toggle("show", labels.length > 0);
  };
  const dupMessage = (taken) => taken.map((k) => (DUP_FIELDS[k] || [0, k])[1]).join(", ") + " already registered.";
  const runDup = async () => {
    const seq = ++dupSeq;
    const r = await _svc.checkMyDuplicate({
      name: $("#e_name").value, website: $("#e_site").value, phone: $("#e_phone").value, email: $("#e_email").value,
    });
    const taken = Object.keys(DUP_FIELDS).filter((k) => r[k]);
    if (seq === dupSeq) setDup(taken);
    return taken;
  };
  Object.values(DUP_FIELDS).forEach(([id]) => {
    const el = $("#" + id);
    el.oninput = () => {
      clearTimeout(dupTimer);
      el.classList.remove("err");
      $("#" + id + "_dup").classList.remove("show");
      dupTimer = setTimeout(runDup, 450);
    };
    el.onblur = () => { clearTimeout(dupTimer); runDup(); };
  });

  // Cover upload handler
  $("#cover_file").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast("File too large", "Maximum image size is 5 MB.", false); return; }
    $("#cover_status").textContent = "Uploading…";
    const url = await _svc.uploadImage(file);
    if (url) {
      _coverUrl = url;
      $("#cover_preview").innerHTML = `<img src="${esc(url)}" alt="">`;
      $("#cover_rm").hidden = false;
      $("#cover_status").textContent = "Cover uploaded successfully";
    } else {
      $("#cover_status").textContent = "Upload failed. Try again.";
    }
  };

  // Gallery upload handler
  const refreshGalThumbs = () => {
    $("#gal_thumbs").innerHTML = _gallery.length
      ? _gallery.map((u, i) => `<div class="gal-th" data-open="${i}" title="Click to view"><img src="${esc(u)}" alt=""><button type="button" data-gi="${i}" class="gal-rm rm-x" style="top:3px;right:3px;width:20px;height:20px;font-size:13px" aria-label="Remove image ${i + 1}">×</button></div>`).join("")
      : `<span class="muted" style="font-size:13px">No images yet</span>`;
    // re-bind remove buttons
    document.querySelectorAll(".gal-rm").forEach(btn => {
      btn.onclick = (ev) => { ev.stopPropagation(); _gallery.splice(Number(btn.dataset.gi), 1); refreshGalThumbs(); };
    });
    document.querySelectorAll(".gal-th").forEach(t => {
      t.onclick = () => openLightbox(_gallery, Number(t.dataset.open), user.company_name || "");
    });
  };
  refreshGalThumbs();

  $("#gal_file").onchange = async (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    if (!picked.length) return;
    const room = 6 - _gallery.length;
    if (room <= 0) { toast("Gallery full", "Maximum 6 images allowed.", false); return; }
    let files = picked.filter(f => /^image\//.test(f.type));
    if (files.length < picked.length) toast("Some files skipped", "Only image files can be added.", false);
    const big = files.filter(f => f.size > 5 * 1024 * 1024);
    if (big.length) { toast("File too large", `${big.length === 1 ? "One image is" : big.length + " images are"} over 5 MB and was skipped.`, false); files = files.filter(f => f.size <= 5 * 1024 * 1024); }
    if (files.length > room) { toast("Gallery limit", `Only ${room} more image${room === 1 ? "" : "s"} fit. The first ${room} will be added.`, false); files = files.slice(0, room); }
    let failed = 0;
    for (let i = 0; i < files.length; i++) {
      $("#gal_status").textContent = `Uploading ${i + 1} of ${files.length}…`;
      const url = await _svc.uploadImage(files[i]);
      if (url) { _gallery.push(url); refreshGalThumbs(); } else failed++;
    }
    $("#gal_status").textContent = failed ? `${_gallery.length} / 6 images · ${failed} failed, try again` : `${_gallery.length} / 6 images`;
  };

  // Profile image upload handler
  $("#img_file").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast("File too large", "Maximum image size is 5 MB.", false); return; }
    $("#img_status").textContent = "Uploading…";
    const url = await _svc.uploadImage(file);
    if (url) {
      _imageUrl = url;
      $("#img_preview").innerHTML = `<img src="${esc(url)}" style="width:100%;height:100%;object-fit:cover">`;
      $("#img_rm").hidden = false;
      $("#img_status").textContent = "Image uploaded successfully";
    } else {
      $("#img_status").textContent = "Upload failed. Try again.";
    }
  };

  // Remove (x) for the profile and cover images. Nothing is deleted until you press Save changes.
  $("#img_rm").onclick = () => {
    _imageUrl = null;
    $("#img_preview").innerHTML = ico("user");
    $("#img_status").textContent = "Image removed. Press Save changes to keep this.";
    $("#img_rm").hidden = true;
  };
  $("#cover_rm").onclick = () => {
    _coverUrl = null;
    $("#cover_preview").innerHTML = `<div style="text-align:center">${ico("image")}<div style="font-size:13px;margin-top:4px">No cover image</div></div>`;
    $("#cover_status").textContent = "Cover removed. Press Save changes to keep this.";
    $("#cover_rm").hidden = true;
  };

  $("#editForm").onsubmit = async (e) => {
    e.preventDefault();
    if (!editForm.validate()) { editForm.firstInvalid()?.focus(); return; }
    const btn = $("#saveBtn"); btn.disabled = true; btn.textContent = "Checking…";
    const resetBtn = () => { btn.disabled = false; btn.innerHTML = `${ico("check")} Save changes`; };

    clearTimeout(dupTimer);
    const takenNow = await runDup();
    if (takenNow.length) {
      resetBtn();
      $("#" + DUP_FIELDS[takenNow[0]][0]).focus();
      toast("Already registered", dupMessage(takenNow), false);
      return;
    }
    btn.textContent = "Saving…";

    const formData = {
      company_name: $("#e_name").value.trim(),
      website: $("#e_site").value.trim(),
      contact_person: $("#e_person").value.trim(),
      designation: $("#e_role").value.trim(),
      email: $("#e_email").value.trim(),
      phone: $("#e_phone").value.trim(),
      country: $("#e_country").value,
      sector: $("#e_pillar").value,
      goal,
      tier,
      seek: s.value.trim(),
      image_url: _imageUrl,
      cover_url: _coverUrl,
      gallery: _gallery,
    };

    const result = await _svc.saveListing(formData);
    if (result?.duplicate) {
      const taken = result.duplicate.filter((k) => DUP_FIELDS[k]);
      setDup(taken);
      if (taken.length) $("#" + DUP_FIELDS[taken[0]][0]).focus();
      toast("Already registered", dupMessage(result.duplicate), false);
      resetBtn();
      return;
    }
    if (result) {
      let note = null;
      if (typeof result === "object") { const { _membership, ...mem } = result; note = _membership; state.USER = { ...state.USER, ...mem }; }
      if (note?.status === "pending" && note.changed) toast("Request sent", note.message || "Your membership request is pending admin approval.");
      else if (note?.changed && note.message) toast("Listing saved", note.message);
      else toast("Listing saved", "Your profile has been updated.");
      refreshNotifs();
      go("#/dashboard");
    } else {
      btn.disabled = false;
      btn.innerHTML = `${ico("check")} Save changes`;
    }
  };
}
