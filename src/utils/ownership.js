/* eslint-disable */
import { state } from './state.js';

/**
 * True when the signed-in person owns this funding listing. Compares every id the app may hold for the person
 * (user id and member id) so it still works after a page has merged the member record into the user.
 * @param {{owner_user_id?:string, member_id?:string}} f funding listing
 * @returns {boolean}
 */
export function ownsListing(f) {
  const u = state.USER;
  if (!u || !f) return false;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem("wta_user") || "null"); } catch {}
  const mine = new Set([u.owner_user_id, u.user_id, u._id, u.id, saved && saved._id, saved && saved.id].filter(Boolean).map(String));
  return (!!f.owner_user_id && mine.has(String(f.owner_user_id))) || (!!f.member_id && mine.has(String(f.member_id)));
}
