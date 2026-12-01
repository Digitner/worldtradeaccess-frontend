import APIRequest from "../../../utils/APIRequest.js";
import ConfigAPIURL from "../../../config/ConfigAPIURL.js";
import LocalStorage from "../../../config/LocalStorage.js";
import { toast } from "../../../components/Toasts/toast.js";

/**
 * Service hook: returns the API wrappers this page uses. Each resolves to data (or null on failure) and shows its own error toast.
 * @returns {Object} API wrapper functions
 */
function useServices() {

  const getDashboard = async () => {
    try {
      const response = await APIRequest.request("GET", ConfigAPIURL.dashboard, "");
      const d = response?.data;
      if (d?.responseCode === 100 ) {
        return d.result || d.dashboard || d;
      }
      return null;
    } catch {
      return null;
    }
  };

  const getMe = async () => {
    try {
      const response = await APIRequest.request("GET", ConfigAPIURL.me, "");
      const d = response?.data;
      if (d?.responseCode === 100 ) {
        const user = { ...(d.member || {}), ...(d.user || d.result || {}) };
        LocalStorage.setUser(user);
        return user;
      }
      return null;
    } catch {
      return null;
    }
  };

  const getMyIntros = async () => {
    try {
      const response = await APIRequest.request("GET", ConfigAPIURL.myIntros, "");
      const d = response?.data;
      if (d?.responseCode === 100 ) return d.result || d.intros || [];
      return [];
    } catch {
      return [];
    }
  };

  const getReceivedIntros = async () => {
    try {
      const response = await APIRequest.request("GET", ConfigAPIURL.myIntrosReceived, "");
      const d = response?.data;
      if (d?.responseCode === 100) return d.intros || [];
      return [];
    } catch {
      return [];
    }
  };

  const respondIntro = async (id, action) => {
    try {
      const response = await APIRequest.request("PATCH", `${ConfigAPIURL.myIntros}/${id}/respond`, JSON.stringify({ action }));
      return response?.data?.responseCode === 100;
    } catch {
      return false;
    }
  };

  const dealCall = async (method, url, body) => {
    try {
      const response = await APIRequest.request(method, url, body);
      const d = response?.data;
      if (d?.responseCode === 100) return { ok: true, response: d.response, stage: d.deal?.stage };
      const already = /already (accepted|declined)/.exec(d?.message || "");
      return { ok: false, message: d?.message, already: already ? already[1] : null };
    } catch {
      return { ok: false };
    }
  };

  const respondDeal = (id, action) => dealCall("POST", `${ConfigAPIURL.deals}/${id}/respond`, JSON.stringify({ action }));
  const advanceDeal = (id, toStage) => dealCall("POST", `${ConfigAPIURL.deals}/${id}/advance`, JSON.stringify({ to_stage: toStage }));
  const withdrawInterest = (listingId) => dealCall("DELETE", `${ConfigAPIURL.funding}/${listingId}/interest`, "");

  const getMyFunding = async () => {
    try {
      const response = await APIRequest.request("GET", ConfigAPIURL.myFunding, "");
      const d = response?.data;
      if (d?.responseCode === 100 ) return d.result || d.listings || [];
      return [];
    } catch {
      return [];
    }
  };

  const getMyDeals = async () => {
    try {
      const response = await APIRequest.request("GET", ConfigAPIURL.myDeals, "");
      const d = response?.data;
      if (d?.responseCode === 100 ) return d.result || d.deals || [];
      return [];
    } catch {
      return [];
    }
  };

  const getInboundDeals = async () => {
    try {
      const response = await APIRequest.request("GET", ConfigAPIURL.myInboundDeals, "");
      const d = response?.data;
      if (d?.responseCode === 100) return d.result || d.deals || [];
      return [];
    } catch {
      return [];
    }
  };

  const getOpportunities = async () => {
    try {
      const response = await APIRequest.request("GET", ConfigAPIURL.members + "?limit=10", "");
      const d = response?.data;
      if (d?.responseCode === 100 ) return d.result || d.members || [];
      return [];
    } catch {
      return [];
    }
  };

  // Companies the member has actually opened the profile page for, most recent first - GET /me/recently-viewed
  // (MemberController.recentlyViewed, fed by a ProfileView row written in MemberController.getById). A card
  // seen in a carousel or search result never counts; only clicking through to the profile itself does.
  const getRecentlyViewed = async () => {
    try {
      const response = await APIRequest.request("GET", ConfigAPIURL.recentlyViewed, "");
      const d = response?.data;
      if (d?.responseCode === 100 ) return d.result || d.members || [];
      return [];
    } catch {
      return [];
    }
  };

  const changePassword = async ({ current_password, new_password }) => {
    try {
      const response = await APIRequest.request("PUT", ConfigAPIURL.myPassword, JSON.stringify({ current_password, new_password }));
      const d = response?.data;
      if (d?.responseCode === 100) return true;
      toast("Error", d?.message || "Could not update password.", false);
      return false;
    } catch {
      toast("Error", "Unable to update password. Please try again.", false);
      return false;
    }
  };

  return { changePassword, getDashboard, getMe, getMyIntros, getReceivedIntros, respondIntro, respondDeal, advanceDeal, withdrawInterest, getMyFunding, getMyDeals, getInboundDeals, getOpportunities, getRecentlyViewed };
}

export default useServices;


