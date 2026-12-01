/* eslint-disable */
import { toast } from '../../../components/Toasts/toast.js';
import APIRequest from '../../../utils/APIRequest.js';
import ConfigAPIURL from '../../../config/ConfigAPIURL.js';
import { state } from '../../../utils/state.js';

/**
 * Service hook: returns the API wrappers this page uses. Each resolves to data (or null on failure) and shows its own error toast.
 * @returns {Object} API wrapper functions
 */
function useServices() {

  const getFundingDetail = async (id) => {
    try {
      const response = await APIRequest.request("GET", `${ConfigAPIURL.funding}/${id}`, "");
      const d = response?.data;
      if (d?.responseCode === 100) return d.result || d.listing || null;
      return null;
    } catch {
      return null;
    }
  };

  const getDocuments = async (fundingId) => {
    if (!state.USER) return [];
    try {
      const response = await APIRequest.request("GET", `${ConfigAPIURL.funding}/${fundingId}/documents`, "");
      const d = response?.data;
      if (d?.responseCode === 100) return d.result || d.documents || [];
      return [];
    } catch {
      return [];
    }
  };

  const expressInterest = async (fundingId) => {
    if (!state.USER) return "guest";
    try {
      const response = await APIRequest.request("POST", `${ConfigAPIURL.funding}/${fundingId}/interest`, "");
      const d = response?.data;
      if (d?.responseCode === 100) {
        toast("Interest sent", "The company has been notified and will accept or decline.");
        return d.result || true;
      }
      toast("Error", d?.message || "Could not express interest.", false);
      return null;
    } catch {
      toast("Error", "Unable to express interest.", false);
      return null;
    }
  };

  const withdrawInterest = async (fundingId) => {
    try {
      const response = await APIRequest.request("DELETE", `${ConfigAPIURL.funding}/${fundingId}/interest`, "");
      const d = response?.data;
      if (d?.responseCode === 100) {
        toast("Interest withdrawn", "The listing owner has been told.");
        return true;
      }
      toast("Error", d?.message || "Could not withdraw.", false);
      return false;
    } catch {
      toast("Error", "Unable to withdraw.", false);
      return false;
    }
  };

  const addDocument = async (fundingId, body) => {
    try {
      const response = await APIRequest.request("POST", `${ConfigAPIURL.funding}/${fundingId}/documents`, JSON.stringify(body));
      const d = response?.data;
      if (d?.responseCode === 100) return d.document;
      toast("Error", d?.message || "Could not save the document.", false);
      return null;
    } catch {
      toast("Error", "Could not save the document.", false);
      return null;
    }
  };

  const removeDocument = async (fundingId, docId) => {
    try {
      const response = await APIRequest.request("DELETE", `${ConfigAPIURL.funding}/${fundingId}/documents/${docId}`, "");
      return response?.data?.responseCode === 100;
    } catch {
      toast("Error", "Could not remove the document.", false);
      return false;
    }
  };

  const getInboundDealsCount = async (fundingListingId) => {
    try {
      const response = await APIRequest.request("GET", ConfigAPIURL.myInboundDeals, "");
      const d = response?.data;
      if (d?.responseCode === 100) {
        const deals = d.result || d.deals || [];
        return deals.filter(deal => {
          const lid = deal.funding_listing_id?.toString?.() || String(deal.funding_listing_id || "");
          return lid === fundingListingId?.toString?.();
        }).length;
      }
      return 0;
    } catch { return 0; }
  };

  return { getFundingDetail, getDocuments, expressInterest, withdrawInterest, addDocument, removeDocument, getInboundDealsCount };
}

export default useServices;
