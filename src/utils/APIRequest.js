import ConfigAPIURL from "../config/ConfigAPIURL";
import { expireSession } from "./session.js";

const APIRequest = {
  request: function (method, url, body) {
    const config = {
      method,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        authtoken: localStorage.getItem("wta_token") || "",
      },
      credentials: "include",
    };

    if (body !== "") {
      config.body = body;
    }

    return fetch(url, config)
      .then((response) => response.json())
      .then((data) => this.returnResponse(data, url, config))
      .catch(() => ({ returncode: 0, errors: [{ errormsg: "Network error." }] }));
  },

  returnResponse: async function (response, url, config) {
    // 118 means "session token expired" only for logged-in requests. The /auth/ endpoints (send-otp,
    // verify-otp, login...) reuse 118 for a wrong or spent OTP; those must reach the caller so it can show
    // the real message, instead of wiping storage and bouncing the person back to the login screen.
    const isAuthCall = String(url).includes("/api/auth/");
    const hadSession = !!(config?.headers?.authtoken);
    if (!isAuthCall && hadSession && (response?.data?.reason === "role_changed" || response?.reason === "role_changed")) {
      await expireSession("role_changed");
      return;
    }
    if (!isAuthCall && hadSession && (response?.data?.responseCode === 118 || response?.responseCode === 118)) {
      const refreshed = await this.refreshToken();
      if (refreshed) {
        // Retry original request once
        config.headers.authtoken = localStorage.getItem("wta_token") || "";
        return fetch(url, config)
          .then((r) => r.json())
          .catch(() => ({ returncode: 0, errors: [{ errormsg: "Network error." }] }));
      } else {
        // Refresh failed: the session is over. Wipe everything and show "session expired".
        await expireSession("expired");
        return;
      }
    }

    // Server says this account still has no password: raise the blocking popup (also covers a stale tab).
    if (response?.data?.password_required) {
      const [{ state }, { enforcePasswordGate }] = await Promise.all([import("./state.js"), import("./passwordGate.js")]);
      if (state.USER) { state.USER.password_set = false; enforcePasswordGate(state.USER); }
      return Promise.resolve(response);
    }

    // Session invalid -- redirect to login
    if (response?.returncode === 2) {
      await expireSession("invalid");
      return;
    }

    return Promise.resolve(response);
  },

  refreshToken: async function () {
    try {
      const response = await fetch(ConfigAPIURL.refreshToken, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      const result = await response.json();
      const token = result?.data?.accessToken || result?.data?.token;
      if (token) {
        localStorage.setItem("wta_token", token);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  },
};

export default APIRequest;
