/* eslint-disable */
import APIRequest from './APIRequest.js';
import ConfigAPIURL from '../config/ConfigAPIURL.js';
import LocalStorage from '../config/LocalStorage.js';
import { toast } from '../components/Toasts/toast.js';
import { go } from './router.js';
import { state } from './state.js';

/**
 * Id of the logged-in member's own listing. The user id and the member id are different, and the member page
 * only opens with the member id, so it is read from the stored member, then fetched from the server.
 * @returns {Promise<string|null>}
 */
export async function myListingId() {
  const m = LocalStorage.memberDetails;
  if (m && m._id) return m._id;
  const u = state.USER || LocalStorage.userDetails || {};
  if (u.member_id) return u.member_id;
  if (u.member && u.member._id) return u.member._id;
  for (const url of [ConfigAPIURL.me, ConfigAPIURL.dashboard]) {
    try {
      const r = await APIRequest.request("GET", url, "");
      const d = r && r.data;
      const mem = d && d.responseCode === 100 ? (d.member || (d.result && d.result.member) || null) : null;
      if (mem && mem._id) { LocalStorage.memberDetails = mem; return mem._id; }
    } catch (e) {}
  }
  return null;
}

/**
 * Open the logged-in member's own public listing page.
 */
export async function openMyListing() {
  const id = await myListingId();
  if (id) { go("#/member/" + id); return; }
  toast("Listing not found", "We could not find your listing. Check it from your dashboard.", false);
  go("#/dashboard");
}
