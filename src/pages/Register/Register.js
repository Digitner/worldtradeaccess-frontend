/* eslint-disable */
import { toast } from '../../components/Toasts/toast.js';
import useServices from './hooks/useServices.js';
import { COUNTRIES } from '../../constant/countries.js';
import { PILLARS, PILLAR_HINTS } from '../../constant/pillars.js';
import { ROLE_META, TIERS } from '../../constant/roles.js';
import { decorateForm, validators, validateField, setAutoValue, FIELD_KIND } from '../../utils/fields.js';
import { registerSendOtp, registerVerifyOtp, registerComplete, resendOtp } from '../../utils/authApi.js';
import { rememberReturnTo, takeReturnTo } from '../../utils/session.js';
import { $, $$, esc, ico, wc } from '../../utils/helpers.js';
import { go } from '../../utils/router.js';
import { state } from '../../utils/state.js';
import { applyConsentFromForm, consentBlock } from '../../utils/activity.js';

/**
 * Render the sign-up page: email -> emailed code -> profile + password.
 * No account exists in the database until the code is verified AND the profile step is submitted; afterwards
 * the person lands on the page they came from (or the dashboard).
 * @param {HTMLElement} app mount node
 * @returns {void}
 */
export function viewRegister(app) {
  const params = new URLSearchParams(location.search);
  const preEmail = params.get("email") || "";
  rememberReturnTo(params.get("next") || ""); // optional ?next=#/page

  let tier = "open", goal = "sell", _imageFile = null, _imageUrl = null, _coverFile = null, _galFiles = [];
  let step = "email"; // "email" | "otp" | "profile"

  app.innerHTML = `
  <section><div class="wrap narrow auth">
    <span class="kicker">Membership</span>
    <h1 class="page-h">Create your account.</h1>
    <p class="page-sub">Join the WorldTradeAccess network. Fields marked <span class="req">*</span> are required.</p>
    <form class="card" style="margin-top:20px" id="regForm" novalidate>

      <!-- Step 1: email -->
      <div id="step_email_wrap">
        <div class="field">
          <label for="r_email">${ico("mail")}Email</label>
          <input id="r_email" type="email" placeholder="you@company.com" autocomplete="email" value="${preEmail}">
          <div class="err-msg">Enter a valid email, like name@company.com</div>
          <div class="err-msg" id="r_emailTaken" role="alert">This email is already registered. <button type="button" class="linkish" onclick="go('#/login')">Log in</button> instead.</div>
        </div>
        <div class="field" style="margin-top:14px">
          <label for="r_site">${ico("globe")}Company website</label>
          <input id="r_site" placeholder="company.com" autocomplete="url">
          <div class="err-msg">Enter a valid website, like company.com</div>
          <div class="hint" style="margin-top:5px">Optional. If you add it, we read your site and fill in the rest of this form for you &mdash; and list your products and prices so buyers searching for what you sell can find you.</div>
        </div>
        <div class="field" style="margin-top:14px">
          <label for="r_password">${ico("lock")}Password</label>
          <input id="r_password" type="password" autocomplete="new-password" placeholder="8+ characters, a letter and a number">
          <div class="err-msg">Use 8+ characters with at least one letter and one number</div>
        </div>
        <div class="field" style="margin-top:14px">
          <label for="r_password2">${ico("lock")}Confirm password</label>
          <input id="r_password2" type="password" autocomplete="new-password" placeholder="Repeat password">
          <div class="err-msg">Passwords do not match</div>
        </div>
      </div>

      <!-- Step 2: OTP -->
      <div id="step_otp_wrap" style="display:none;margin-top:14px">
        <div class="field" style="margin-bottom:8px">
          <label for="r_otp">${ico("lock")}One-time code</label>
          <input id="r_otp" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="6-digit code" autocomplete="one-time-code">
          <div class="err-msg">Enter the 6-digit code sent to your email</div>
        </div>
        <p style="font-size:13px;color:var(--text-soft);margin:0 0 8px">
          We emailed a 6-digit code to <b id="otpTo"></b>. Valid for 5 minutes.
          <button type="button" class="linkish" id="resendOtpBtn" style="font-size:13px">Resend</button> &middot;
          <button type="button" class="linkish" id="editDetailsBtn" style="font-size:13px">Change details</button>
        </p>
      </div>

      <!-- Step 3: profile -->
      <div id="step_profile_wrap" style="display:none">
        <div class="field full" style="margin-bottom:20px">
          <span class="flabel">${ico("user")}Profile image </span>
          <div style="display:flex;gap:16px;align-items:center;margin-top:8px">
            <div id="reg_img_preview" style="width:64px;height:64px;border-radius:50%;background:var(--surface-2);border:2px solid var(--line);overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center;color:var(--text-soft)">${ico("user")}</div>
            <div>
              <label for="reg_img_file" class="btn btn-sm btn-ghost" style="cursor:pointer;display:inline-flex;gap:6px;align-items:center">${ico("file")} Choose image</label>
              <input id="reg_img_file" type="file" accept="image/*" style="display:none">
              <div id="reg_img_status" class="muted" style="margin-top:5px;font-size:13px">JPG, PNG or WebP · max 5 MB</div>
            </div>
          </div>
        </div>
        <div class="field full" style="margin-bottom:20px">
          <span class="flabel">${ico("image")}Cover / banner image <span class="muted" style="font-weight:400">(optional)</span></span>
          <div class="rm-wrap cover">
            <div id="reg_cover_preview" class="cover-banner cover-edit" style="border-radius:10px;background:var(--surface-2);border:2px dashed var(--line);overflow:hidden;margin-top:8px;display:flex;align-items:center;justify-content:center;color:var(--text-soft)"><div style="text-align:center">${ico("image")}<div style="font-size:13px;margin-top:4px">No cover image</div></div></div>
            <button type="button" class="rm-x" id="reg_cover_rm" aria-label="Remove cover image" title="Remove cover" hidden>×</button>
          </div>
          <div style="display:flex;gap:10px;align-items:center;margin-top:10px">
            <label for="reg_cover_file" class="btn btn-sm btn-ghost" style="cursor:pointer;display:inline-flex;gap:6px;align-items:center">${ico("file")} Choose cover</label>
            <input id="reg_cover_file" type="file" accept="image/*" style="display:none">
            <span id="reg_cover_status" class="muted" style="font-size:13px">Landscape · JPG, PNG or WebP · max 5 MB</span>
          </div>
          <p class="hint cover-tip">Best size: <b>1500 × 500 px</b> (3 wide to 1 high), JPG, PNG or WebP, up to 5 MB. Keep your logo and text near the middle so nothing is cut off on phones.</p>
        </div>
        <div class="field full" style="margin-bottom:20px">
          <span class="flabel">${ico("grid")}Gallery images <span class="muted" style="font-weight:400">(up to 6, optional)</span></span>
          <div id="reg_gal_thumbs" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;align-items:center"></div>
          <div style="display:flex;gap:10px;align-items:center;margin-top:10px">
            <label for="reg_gal_file" class="btn btn-sm btn-ghost" style="cursor:pointer;display:inline-flex;gap:6px;align-items:center">${ico("file")} Add image</label>
            <input id="reg_gal_file" type="file" accept="image/*" multiple style="display:none">
            <span id="reg_gal_status" class="muted" style="font-size:13px">JPG, PNG or WebP · max 5 MB each · pick several at once</span>
          </div>
        </div>
        <div class="site-prefill" id="sitePrefill" style="display:none"></div>
        <div class="flabel" style="margin-bottom:10px">${ico("shield")}Membership type</div>
        <div class="choice-cards" id="tiers">${Object.entries(TIERS).map(([k, v]) => `<button type="button" class="choice" data-tier="${k}" aria-pressed="${k === tier}"><span class="t">${ico(v.ic)}${v.t}</span><span class="d" style="display:block">${v.d}</span></button>`).join("")}</div>
        <p class="tier-note" id="tierNote" role="status">${ico("shield")} BACC and BAICT&amp;E memberships are checked by the chamber. Your account is created now and listed as Open until an admin approves it. You will see the status on your dashboard.</p>
        <div class="form-grid" style="margin-top:22px">
          <div class="field"><label for="f_email">${ico("mail")}Verified email</label><input id="f_email" type="email" tabindex="-1"></div>
          <div class="field"><label for="f_name">${ico("building")}Company name</label><input id="f_name" placeholder="e.g. Malabar Spice Exports"><div class="err-msg">Enter your company name</div><div class="err-msg" id="f_name_dup" role="alert">This company name is already registered.</div></div>
          <div class="field"><label for="f_site">${ico("globe")}Website</label><input id="f_site" placeholder="company.com"><div class="err-msg">Enter a valid website, like company.com</div><div class="err-msg" id="f_site_dup" role="alert">This website is already registered.</div><div class="hint" style="margin-top:5px">Optional. If you add it, we read your site to fill in your &ldquo;About the business&rdquo; section and list your products and prices, so buyers searching for what you sell can find you.</div></div>
          <div class="field"><label for="f_person">${ico("user")}Contact person</label><input id="f_person" placeholder="Full name"><div class="err-msg">Enter a contact name</div></div>
          <div class="field"><label for="f_role">${ico("briefcase")}Designation</label><input id="f_role" placeholder="e.g. Export Director"></div>
          <div class="field"><label for="f_phone">${ico("phone")}Phone</label><input id="f_phone" placeholder="+60 12 345 6789"><div class="err-msg">Enter a valid phone number, like +60 12 345 6789</div><div class="err-msg" id="f_phone_dup" role="alert">This phone number is already registered.</div></div>
          <div class="field"><label for="f_country">${ico("pin")}Country</label><select id="f_country">${COUNTRIES.map(([c]) => `<option value="${c}">${c}</option>`).join("")}</select></div>
          <div class="field"><label for="f_pillar">${ico("grid")}Sector</label><select id="f_pillar">${PILLARS.map(p => `<option data-hint="${esc(PILLAR_HINTS[p] || "")}">${p}</option>`).join("")}</select></div>
        </div>
        <div class="field full" style="margin-top:20px">
          <span class="flabel">${ico("compass")}Primary goal</span>
          <div class="roles" id="goals" style="margin-top:4px">${Object.entries(ROLE_META).map(([k, v]) => `<button type="button" class="role" data-goal="${k}" aria-pressed="${k === goal}">${ico(v.ic)}${v.label}</button>`).join("")}</div>
        </div>
        <div class="field full" style="margin-top:16px">
          <label for="f_seek">${ico("search")}What you seek, in 25 words</label>
          <textarea id="f_seek" maxlength="320" placeholder="e.g. Mid-size food-processing SME in Kerala seeking a halal-certified snacks distributor in Malaysia and Indonesia for long-term supply."></textarea>
          <div style="display:flex;justify-content:space-between;gap:10px"><span class="hint">The matcher reads this intent line.</span><span class="wordcount" id="seekwc">0 words</span></div>
          <div class="err-msg">Describe what you're looking for</div>
        </div>
        <div class="err-msg" id="dupCompanyAlert" role="alert" style="margin-top:14px;font-size:13.5px"><span id="dupAlertText">Already registered.</span> <button type="button" class="linkish" style="font-size:13.5px" onclick="go('#/login')">Log in</button> if this is your business.</div>
      </div>

      <div id="consentWrap" style="display:none">${consentBlock("r_consent", "If you leave it unticked your membership is unaffected.")}</div>
      <button class="btn btn-primary btn-block" id="regBtn" type="submit" style="margin-top:20px">${ico("mail")} Send code</button>
      <p class="muted" style="text-align:center;margin-top:12px">Already a member? <button type="button" class="linkish" onclick="go('#/login')">Log in</button></p>
    </form>
  </div></section>`;

  const { uploadImage, checkDuplicate, draftFromWebsite } = useServices();

  // Colour-coding + validation spec (SOP). Red = required, green = optional (validated only if filled),
  // blue = auto-filled from the verified email and locked.
  const spec = {
    r_email:     { kind: FIELD_KIND.MANDATORY, rule: validators.email, msg: "Enter a valid email, like name@company.com" },
    r_otp:       { kind: FIELD_KIND.MANDATORY, rule: validators.otp, msg: "Enter the 6-digit code sent to your email" },
    f_email:     { kind: FIELD_KIND.AUTO, autoValue: preEmail },
    r_site:      { kind: FIELD_KIND.OPTIONAL, rule: validators.url, msg: "Enter a valid website, like company.com" },
    r_password:  { kind: FIELD_KIND.MANDATORY, rule: validators.password, msg: "Use 8+ characters with at least one letter and one number" },
    r_password2: { kind: FIELD_KIND.MANDATORY, rule: (v) => v === $("#r_password").value, msg: "Passwords do not match" },
    f_name:      { kind: FIELD_KIND.MANDATORY, msg: "Enter your company name" },
    f_person:    { kind: FIELD_KIND.MANDATORY, msg: "Enter a contact name" },
    f_country:   { kind: FIELD_KIND.MANDATORY },
    f_pillar:    { kind: FIELD_KIND.MANDATORY },
    f_seek:      { kind: FIELD_KIND.MANDATORY, msg: "Describe what you're looking for" },
    f_site:      { kind: FIELD_KIND.OPTIONAL, rule: validators.url, msg: "Enter a valid website, like company.com" },
    f_role:      { kind: FIELD_KIND.OPTIONAL },
    f_phone:     { kind: FIELD_KIND.OPTIONAL, rule: validators.phone, msg: "Enter a valid phone number, like +60 12 345 6789" },
  };
  decorateForm(spec);
  /** Validate a list of field ids against the spec. @param {string[]} ids @returns {boolean} */
  const check = (ids) => ids.map((id) => validateField(id, spec[id].kind, spec[id].rule, spec[id].msg)).every(Boolean);
  let retrying = false;
  let pendingEmail = preEmail;
  let pendingPassword = ""; // held in memory only until the account is created after the OTP
  let pendingSite = "";     // the website typed on step 1, used to pre-fill step 3 and saved with the listing

  const setStep = (s) => {
    step = s;
    // The code box opens on the same screen, under the details already typed (those lock while the code is pending).
    $("#step_email_wrap").style.display   = s === "profile" ? "none" : "";
    $("#step_otp_wrap").style.display     = s === "otp"     ? "" : "none";
    $("#step_profile_wrap").style.display = s === "profile" ? "" : "none";
    $("#consentWrap").style.display       = s === "profile" ? "" : "none";
    ["r_email", "r_site", "r_password", "r_password2"].forEach((id) => { const el = $("#" + id); if (el) el.readOnly = s === "otp"; });
    if (s === "otp") $("#otpTo").textContent = pendingEmail;
    const btn = $("#regBtn");
    if (s === "email")   btn.innerHTML = `${ico("mail")} Send code`;
    if (s === "otp")     btn.innerHTML = `${ico("arrow-right")} Continue`;
    if (s === "profile") btn.innerHTML = `${ico("check")} Create account &amp; publish listing`;
  };

  // Wire tier + goal pickers
  $("#tiers").onclick = e => {
    const c = e.target.closest(".choice");
    if (!c) return;
    tier = c.dataset.tier;
    $$("#tiers .choice").forEach(x => x.setAttribute("aria-pressed", String(x === c)));
    $("#tierNote").classList.toggle("show", tier !== "open");
  };

  // goals wired after profile step shows
  const wireGoals = () => {
    const goalsEl = $("#goals");
    if (goalsEl) {
      goalsEl.onclick = e => {
        const b = e.target.closest(".role");
        if (!b) return;
        goal = b.dataset.goal;
        $$("#goals .role").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      };
    }
    const seek = $("#f_seek");
    if (seek) {
      seek.oninput = () => {
        const n = wc(seek.value);
        const el = $("#seekwc");
        el.textContent = n + " word" + (n === 1 ? "" : "s");
        el.classList.toggle("warn", n > 25);
      };
    }
    const imgFile = $("#reg_img_file");
    if (imgFile) {
      imgFile.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) { toast("File too large", "Maximum image size is 5 MB.", false); e.target.value = ""; return; }
        _imageFile = file;
        const url = URL.createObjectURL(file);
        $("#reg_img_preview").innerHTML = `<img src="${url}" style="width:100%;height:100%;object-fit:cover">`;
        $("#reg_img_status").textContent = file.name;
      };
    }
    const covFile = $("#reg_cover_file");
    if (covFile) {
      const clearCover = () => {
        _coverFile = null; covFile.value = "";
        $("#reg_cover_preview").innerHTML = `<div style="text-align:center">${ico("image")}<div style="font-size:13px;margin-top:4px">No cover image</div></div>`;
        $("#reg_cover_status").textContent = "Landscape · JPG, PNG or WebP · max 5 MB";
        $("#reg_cover_rm").hidden = true;
      };
      covFile.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (!/^image\//.test(file.type)) { toast("Not an image", "Please choose a JPG, PNG or WebP image.", false); e.target.value = ""; return; }
        if (file.size > 5 * 1024 * 1024) { toast("File too large", "Maximum image size is 5 MB.", false); e.target.value = ""; return; }
        _coverFile = file;
        $("#reg_cover_preview").innerHTML = `<img src="${URL.createObjectURL(file)}" alt="">`;
        $("#reg_cover_status").textContent = file.name;
        $("#reg_cover_rm").hidden = false;
      };
      $("#reg_cover_rm").onclick = clearCover;
    }
    const galFile = $("#reg_gal_file");
    if (galFile) {
      const paintGal = () => {
        $("#reg_gal_thumbs").innerHTML = _galFiles.map((g, i) => `<div class="gal-th"><img src="${g.url}" alt=""><button type="button" data-gi="${i}" class="gal-rm rm-x" style="top:3px;right:3px;width:20px;height:20px" aria-label="Remove image">×</button></div>`).join("");
        $$("#reg_gal_thumbs .gal-rm").forEach((b) => { b.onclick = () => { _galFiles.splice(Number(b.dataset.gi), 1); paintGal(); }; });
        $("#reg_gal_status").textContent = _galFiles.length ? `${_galFiles.length} / 6 images` : "JPG, PNG or WebP · max 5 MB each · pick several at once";
      };
      galFile.onchange = (e) => {
        const picked = Array.from(e.target.files || []);
        e.target.value = "";
        const room = 6 - _galFiles.length;
        if (!picked.length) return;
        if (room <= 0) { toast("Gallery full", "Maximum 6 images allowed.", false); return; }
        let files = picked.filter((f) => /^image\//.test(f.type));
        if (files.length < picked.length) toast("Some files skipped", "Only image files can be added.", false);
        if (files.some((f) => f.size > 5 * 1024 * 1024)) { toast("File too large", "Images over 5 MB were skipped.", false); files = files.filter((f) => f.size <= 5 * 1024 * 1024); }
        if (files.length > room) { toast("Gallery limit", `Only ${room} more image${room === 1 ? "" : "s"} fit. The first ${room} will be added.`, false); files = files.slice(0, room); }
        files.forEach((f) => _galFiles.push({ file: f, url: URL.createObjectURL(f) }));
        paintGal();
      };
    }
  };

  // "Already registered" flags (any membership type). Company name, website and phone are checked live on the
  // profile step, each on its own; email is checked at step 1, before any code is sent. Every taken field gets
  // a red border and its own message, plus a summary line below the intent hint. Stale replies are dropped.
  const DUP_FIELDS = { company: ["f_name", "Company name"], website: ["f_site", "Website"], phone: ["f_phone", "Phone"] };
  let dupSeq = 0, dupTimer = null;
  const setDupAlert = (taken) => {
    const list = Object.keys(DUP_FIELDS).filter((k) => taken.includes(k));
    for (const [k, [id]] of Object.entries(DUP_FIELDS)) {
      const on = list.includes(k);
      $("#" + id)?.classList.toggle("err", on);
      $("#" + id + "_dup")?.classList.toggle("show", on);
    }
    const labels = list.map((k) => DUP_FIELDS[k][1]);
    $("#dupAlertText").textContent = labels.length
      ? labels.join(", ") + (labels.length > 1 ? " are" : " is") + " already registered by another member."
      : "";
    $("#dupCompanyAlert")?.classList.toggle("show", labels.length > 0);
  };
  const dupMessage = (taken) => taken.map((k) => (DUP_FIELDS[k] || [0, "Email"])[1]).join(", ") + " already registered.";
  const setEmailTaken = (on) => {
    $("#r_emailTaken")?.classList.toggle("show", !!on);
    $("#r_email")?.classList.toggle("err", !!on);
  };
  const runDupCheck = async () => {
    const seq = ++dupSeq;
    const r = await checkDuplicate({ name: $("#f_name").value, website: $("#f_site").value, phone: $("#f_phone").value });
    const taken = Object.keys(DUP_FIELDS).filter((k) => r[k]);
    if (seq === dupSeq) setDupAlert(taken);
    return taken;
  };
  const wireDupCheck = () => {
    Object.values(DUP_FIELDS).forEach(([id]) => {
      const el = $("#" + id);
      if (!el) return;
      el.oninput = () => {
        clearTimeout(dupTimer);
        el.classList.remove("err");
        $("#" + id + "_dup")?.classList.remove("show");
        dupTimer = setTimeout(runDupCheck, 450);
      };
      el.onblur = () => { clearTimeout(dupTimer); runDupCheck(); };
    });
  };
  $("#r_email").oninput = () => setEmailTaken(false);

  $("#editDetailsBtn").onclick = () => { $("#r_otp").value = ""; setStep("email"); $("#r_email").focus(); };

  $("#resendOtpBtn").onclick = async () => {
    const btn = $("#resendOtpBtn");
    btn.disabled = true;
    btn.textContent = "Sending…";
    const r = await resendOtp(pendingEmail, "register");
    toast(r.ok ? "Code sent" : "Please wait", r.ok ? "A new code has been sent to your email." : (r.message || "Could not resend."), r.ok);
    btn.disabled = false;
    btn.textContent = "Resend";
  };

  /**
   * Read the website given on step 1 and fill in what it says, so the member edits a draft instead of
   * typing their own published facts again.
   *
   * Only ever fills fields the member has left EMPTY - anything they have already typed wins, because a
   * form that overwrites what someone just entered is worse than one that asks for everything. Nothing is
   * submitted here: this is a draft on screen, and the member reviews and corrects it before creating the
   * account. A site that can't be read simply leaves the form blank, with no error - they were going to
   * fill it in by hand anyway.
   *
   * @param {string} url the website from step 1
   * @returns {Promise<void>}
   */
  async function prefillFromWebsite(url) {
    const note = $("#sitePrefill");
    if (note) {
      note.style.display = "";
      note.innerHTML = `<span class="live"></span> Reading <b>${url.replace(/^https?:\/\//, "")}</b> to fill this in…`;
    }

    const draft = await draftFromWebsite(url);
    if (!draft) {
      if (note) note.style.display = "none";
      return;
    }

    const filled = [];
    const setIfEmpty = (id, value, label) => {
      const el = $("#" + id);
      if (!el || !value || el.value.trim()) return;
      el.value = value;
      filled.push(label);
    };

    setIfEmpty("f_name", draft.name, "company name");
    // The seeking line is what the matcher reads, so prefer their own stated one over the description.
    setIfEmpty("f_seek", draft.seeking_summary || draft.description, "what you seek");

    // Selects: only move them to a value the list actually offers.
    const selectIfOffered = (id, value, label) => {
      const el = $("#" + id);
      if (!el || !value) return;
      const match = [...el.options].find((o) => o.value.toLowerCase() === String(value).toLowerCase()
        || o.textContent.trim().toLowerCase() === String(value).toLowerCase());
      if (match && el.selectedIndex === 0) { el.value = match.value; filled.push(label); }
    };
    selectIfOffered("f_country", draft.country, "country");
    selectIfOffered("f_pillar", draft.pillar, "sector");

    // Primary goal is a button group, not a select.
    if (draft.type && ROLE_META[draft.type]) {
      goal = draft.type;
      $$("#goals .role").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.goal === goal)));
      filled.push("primary goal");
    }

    $("#f_seek") && $("#f_seek").dispatchEvent(new Event("input"));

    if (note) {
      if (!filled.length) {
        note.style.display = "none";
        return;
      }
      note.innerHTML = `${ico("check")} Read from <b>${url.replace(/^https?:\/\//, "")}</b> &mdash; we filled in your ` +
        `${filled.join(", ")}. Please check it and correct anything that is wrong.`;
      note.classList.add("done");
    }
  }

  $("#regForm").onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("#regBtn");

    // Step 1: email -> the server emails a code. NO account is created here.
    if (step === "email") {
      if (!check(["r_email", "r_site", "r_password", "r_password2"])) return;
      pendingEmail = $("#r_email").value.trim().toLowerCase();
      pendingPassword = $("#r_password").value;
      pendingSite = $("#r_site").value.trim();
      btn.disabled = true;
      btn.textContent = "Sending code…";
      const res = await registerSendOtp(pendingEmail);
      btn.disabled = false;
      if (res.duplicate) { setEmailTaken(true); btn.innerHTML = `${ico("mail")} Send code`; return; }
      if (!res.ok) { toast("Failed", res.message || "Could not send the code.", false); btn.innerHTML = `${ico("mail")} Send code`; return; }
      setStep("otp");
      setTimeout(() => $("#r_otp")?.focus(), 50);
      return;
    }

    // Step 2: code -> email is proven; still no account.
    if (step === "otp") {
      if (!check(["r_otp"])) return;
      btn.disabled = true;
      btn.textContent = "Verifying…";
      const res = await registerVerifyOtp(pendingEmail, $("#r_otp").value.trim());
      btn.disabled = false;
      if (!res.ok) { toast("Invalid code", res.message || "Wrong or expired code.", false); btn.innerHTML = `${ico("arrow-right")} Continue`; return; }
      setAutoValue("f_email", pendingEmail); // system-filled, locked
      setStep("profile");
      wireGoals();
      wireDupCheck();
      if (pendingSite) {
        $("#f_site").value = pendingSite;
        prefillFromWebsite(pendingSite);
      }
      return;
    }

    // Step 3: profile + password -> account is created now.
    if (!check(["f_name", "f_person", "f_country", "f_pillar", "f_seek", "f_site", "f_role", "f_phone"])) {
      toast("Check the form", "A few fields need attention.", false);
      return;
    }
    btn.disabled = true;
    btn.textContent = "Checking details…";
    clearTimeout(dupTimer);
    // After a failed attempt the account may already exist (the reply can be lost after it is created), so the
    // pre-check would wrongly say "already registered". The server recognises a retry by email + password.
    const takenNow = retrying ? [] : await runDupCheck();
    if (takenNow.length) {
      btn.disabled = false;
      btn.innerHTML = `${ico("check")} Create account &amp; publish listing`;
      $("#" + DUP_FIELDS[takenNow[0]][0]).focus();
      toast("Already registered", dupMessage(takenNow), false);
      return;
    }
    btn.textContent = "Creating account…";

    const result = await registerComplete({
      tier,
      email: pendingEmail,
      password: pendingPassword,
      company_name: $("#f_name").value.trim(),
      website: $("#f_site").value.trim() || pendingSite,
      contact_person: $("#f_person").value.trim(),
      designation: $("#f_role").value.trim(),
      phone: $("#f_phone").value.trim(),
      country: $("#f_country").value,
      sector: $("#f_pillar").value,
      goal,
      seek: $("#f_seek").value.trim(),
    });
    if (result.ok) {
      state.USER = result.user;
      if (_imageFile || _coverFile || _galFiles.length) {
        btn.textContent = "Uploading images…";
        const patch = {};
        if (_imageFile) { _imageUrl = await uploadImage(_imageFile); if (_imageUrl) patch.image_url = _imageUrl; }
        if (_coverFile) { const u = await uploadImage(_coverFile); if (u) patch.cover_url = u; }
        if (_galFiles.length) {
          const urls = [];
          for (const g of _galFiles) { const u = await uploadImage(g.file); if (u) urls.push(u); }
          if (urls.length) patch.gallery = urls;
        }
        if (Object.keys(patch).length) {
          try {
            const { default: APIRequest } = await import('../../utils/APIRequest.js');
            const { default: ConfigAPIURL } = await import('../../config/ConfigAPIURL.js');
            await APIRequest.request("PUT", ConfigAPIURL.myListing, JSON.stringify(patch));
            if (state.USER) Object.assign(state.USER, patch);
          } catch {}
        }
      }
      applyConsentFromForm("r_consent", "Registration form");
      if (result.membership?.status === "pending") toast("Account created", result.message || "Your membership request is pending admin approval.");
      else toast("Welcome to WorldTradeAccess", "Your listing is live in the network.");
      go(takeReturnTo("#/dashboard")); // straight back to the page they were on
      return;
    }
    btn.disabled = false;
    btn.innerHTML = `${ico("check")} Create account &amp; publish listing`;
    if (result.duplicate) {
      const taken = result.duplicate.filter((k) => DUP_FIELDS[k]);
      setDupAlert(taken);
      if (taken.length) $("#" + DUP_FIELDS[taken[0]][0]).focus();
      toast("Already registered", dupMessage(result.duplicate), false);
    } else {
      retrying = true;
      toast("Could not finish", (result.message ? result.message + ". " : "") + "Press the button again. Your details are kept and nothing is duplicated.", false);
    }
  };
}
