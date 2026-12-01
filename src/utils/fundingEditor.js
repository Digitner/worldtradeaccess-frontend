/* eslint-disable */
import { PILLARS } from '../constant/pillars.js';
import { toast } from '../components/Toasts/toast.js';
import { esc, ico } from './helpers.js';
import { fundingApi } from './fundingApi.js';
import fundingServices from '../pages/Funding/hooks/useServices.js';

/**
 * Split a stored amount such as "USD 2.5M" into its form parts.
 * @param {string} a stored amount
 * @returns {{cur:string,num:string,unit:string}}
 */
export function splitAmount(a) {
  const m = String(a || "").match(/^([A-Z]{3}) (\d+(?:\.\d+)?)([KMB])?$/);
  return m ? { cur: m[1], num: m[2], unit: m[3] || "" } : { cur: "USD", num: "", unit: "M" };
}

/**
 * Open the "Edit listing" window for one of my funding listings.
 * Type and company stay fixed. Calls onSaved(updatedListing) after a successful save.
 * @param {object} f funding listing
 * @param {(listing:object)=>void} onSaved
 */
export function openFundingEditor(f, onSaved) {
  closeFundingEditor();
  let imageUrl = f.image_url || null, uploading = false;
  const ov = document.createElement("div");
  ov.className = "fe-ov";
  ov.id = "feOv";
  ov.innerHTML = `<div class="fe-card" role="dialog" aria-modal="true" aria-label="Edit listing">
    <div class="fe-head"><h2>Edit listing</h2><button type="button" class="fe-x" aria-label="Close">×</button></div>
    <p class="muted" style="margin:0 0 14px;font-size:13.5px"><b>${esc(f.company)}</b> · ${esc(f.type)}. Type, company and amount can't be changed. Members who showed interest are told when you save.</p>
    <div class="field" style="margin-bottom:12px"><label>${ico("coins")}Amount</label>
      <div class="fe-fixed"><b>${esc(f.amount || "Undisclosed")}</b><span class="muted"> · can't be changed after publishing. If it is wrong, delete this listing and create a new one.</span></div></div>
    <div class="field" style="margin-bottom:12px"><label for="fe_sector">${ico("grid")}Sector</label><select id="fe_sector">${PILLARS.map((p) => `<option ${p === f.sector ? "selected" : ""}>${p}</option>`).join("")}</select></div>
    <div class="field" style="margin-bottom:12px"><label for="fe_desc">${ico("file")}Description <span class="req">*</span></label><textarea id="fe_desc" maxlength="400" rows="4">${esc(f.description || "")}</textarea><div class="err-msg" id="fe_desc_err">Add a short description</div></div>
    <div class="field" style="margin-bottom:6px"><label>${ico("image")}Listing image <span class="opt">(optional)</span></label>
      <div class="fe-img" id="fe_img_box"></div>
      <input id="fe_file" type="file" accept="image/*" style="display:none">
      <p class="hint" style="margin:8px 0 0;font-size:12.5px;line-height:1.5">Best size: <b>1200 × 675 px</b> (16:9), JPG, PNG or WEBP, up to 5 MB.</p>
    </div>
    <div class="fe-foot"><button type="button" class="btn btn-ghost" id="fe_cancel">Cancel</button><button type="button" class="btn btn-primary" id="fe_save">Save changes</button></div>
  </div>`;
  document.body.appendChild(ov);
  document.body.style.overflow = "hidden";
  const $ = (id) => ov.querySelector("#" + id);

  const paintImg = () => {
    const box = $("fe_img_box");
    box.innerHTML = imageUrl
      ? `<div class="fe-prev"><img src="${esc(imageUrl)}" alt=""><button type="button" class="fe-rm" aria-label="Remove image">×</button></div>`
      : `<label for="fe_file" class="fe-drop">${ico("image")}<span>Click to upload, or drag an image here</span></label>`;
    const rm = box.querySelector(".fe-rm");
    if (rm) rm.onclick = () => { imageUrl = null; paintImg(); };
  };
  paintImg();
  const pick = async (file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast("File too large", "Maximum image size is 5 MB.", false); return; }
    uploading = true; $("fe_save").disabled = true; $("fe_img_box").innerHTML = `<div class="muted">Uploading image…</div>`;
    const url = await fundingServices().uploadImage(file);
    uploading = false; $("fe_save").disabled = false;
    if (url) imageUrl = url;
    paintImg();
  };
  $("fe_file").onchange = (e) => { pick(e.target.files[0]); e.target.value = ""; };
  const box = $("fe_img_box");
  box.addEventListener("dragover", (e) => { e.preventDefault(); box.classList.add("over"); });
  box.addEventListener("dragleave", () => box.classList.remove("over"));
  box.addEventListener("drop", (e) => { e.preventDefault(); box.classList.remove("over"); pick(e.dataTransfer.files[0]); });
  $("fe_desc").addEventListener("input", () => { $("fe_desc_err").classList.remove("show"); $("fe_desc").classList.remove("err"); });

  const close = () => closeFundingEditor();
  ov.querySelector(".fe-x").onclick = close;
  $("fe_cancel").onclick = close;
  ov.addEventListener("mousedown", (e) => { if (e.target === ov) close(); });
  ov.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  $("fe_desc").focus();

  $("fe_save").onclick = async () => {
    if (uploading) return;
    const desc = $("fe_desc").value.trim();
    $("fe_desc_err").classList.toggle("show", !desc); $("fe_desc").classList.toggle("err", !desc);
    if (!desc) return;
    const btn = $("fe_save"); btn.disabled = true; btn.textContent = "Saving…";
    const out = await fundingApi.update(f._id, {
      sector: $("fe_sector").value,
      description: desc,
      image_url: imageUrl,
    });
    if (!out.ok) { btn.disabled = false; btn.textContent = "Save changes"; return toast("Could not save", out.message || "Please try again.", false); }
    closeFundingEditor();
    toast("Listing updated", "Your changes are live.", true);
    if (onSaved) onSaved({ ...f, ...out.listing });
  };
}

/** Close the edit window if it is open. */
export function closeFundingEditor() {
  const ov = document.getElementById("feOv");
  if (ov) { ov.remove(); document.body.style.overflow = ""; }
}
