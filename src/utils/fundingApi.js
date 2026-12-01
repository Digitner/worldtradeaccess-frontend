/* eslint-disable */
import APIRequest from './APIRequest.js';
import ConfigAPIURL from '../config/ConfigAPIURL.js';

const call = async (method, url, body) => {
  try {
    const response = await APIRequest.request(method, url, body === undefined ? "" : JSON.stringify(body));
    const d = response?.data;
    if (d?.responseCode === 100) return { ok: true, listing: d.listing };
    return { ok: false, message: d?.message };
  } catch {
    return { ok: false };
  }
};

/**
 * Owner actions on a funding listing. Each resolves to `{ok, listing?, message?}` and never throws.
 */
export const fundingApi = {
  update: (id, body) => call("PATCH", `${ConfigAPIURL.funding}/${id}`, body),
  close: (id) => call("POST", `${ConfigAPIURL.funding}/${id}/close`),
  reopen: (id) => call("POST", `${ConfigAPIURL.funding}/${id}/reopen`),
  remove: (id) => call("DELETE", `${ConfigAPIURL.funding}/${id}`),
};
