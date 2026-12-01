/* Clean URLs. Pages are addressed as "#/x" inside the code; the browser shows "/x". */

/**
 * Current route in the "#/path?query" form the rest of the code uses.
 * @returns {string}
 */
export function curHash() {
  const p = (location.pathname || "/").replace(/\/+$/, "") || "/";
  return "#" + p + location.search;
}

/**
 * Convert "#/x?y" (or "/x") to a URL path.
 * @param {string} h route
 * @returns {string}
 */
export function toPath(h) {
  let s = String(h || "#/");
  if (s[0] === "#") s = s.slice(1);
  if (s[0] !== "/") s = "/" + s;
  return s;
}

/**
 * Move to a route without a page reload.
 * @param {string} h route, e.g. "#/login"
 * @param {boolean} [replace] replace the current history entry
 */
export function navTo(h, replace) {
  const path = toPath(h);
  if (path === location.pathname + location.search) return;
  history[replace ? "replaceState" : "pushState"]({}, "", path);
  window.dispatchEvent(new Event("hashchange"));
}

/**
 * Start clean-URL handling: old "/#/x" links are rewritten to "/x", the back button re-renders, and
 * links written as href="#/x" navigate without a reload.
 */
export function initNav() {
  if (location.hash.startsWith("#/")) {
    history.replaceState({}, "", toPath(location.hash));
  }
  window.addEventListener("popstate", () => window.dispatchEvent(new Event("hashchange")));
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest("a[href^='#/']");
    if (!a || a.target === "_blank") return;
    e.preventDefault();
    const h = a.getAttribute("href");
    if (typeof window.go === "function") window.go(h); else navTo(h);
  });
}
