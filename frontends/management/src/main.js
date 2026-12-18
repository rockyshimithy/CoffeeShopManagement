import { registerRenewalHook, setApiOrigin } from "./api.js";
import { el } from "./dom.js";
import { isValidApiOrigin } from "./origin.js";
import { refreshHeader, refreshRoute, startRouter } from "./router.js";
import {
  expireSession,
  getSessionProfile,
  getSessionState,
  renewSession,
  restoreSession,
  signOut,
  startSessionBroadcast,
} from "./session.js";

const CONFIG_ERROR_MESSAGE =
  "Invalid MANAGEMENT_CONFIG.apiOrigin: expected one exact origin (http or https, one host, optional port, no path, trailing slash, query, fragment, user info, or wildcard).";

/**
 * Report whether a signed-in session is present in memory.
 *
 * @returns {boolean} true when the session has an access token and a profile
 */
function isSignedIn() {
  const state = getSessionState();
  return state.accessToken !== null && state.profile !== null;
}

/**
 * Sign out and refresh the view.
 *
 * @returns {Promise<void>} resolves after sign out completes
 */
async function handleSignOut() {
  await signOut();
  refreshRoute();
}

/**
 * Boot the management application in the page root.
 *
 * @returns {Promise<void>} resolves after the session restore and router start
 */
export async function boot() {
  const app = document.getElementById("app");
  if (!app) {
    return;
  }
  const config = globalThis.MANAGEMENT_CONFIG;
  const apiOrigin =
    config && typeof config === "object" ? config.apiOrigin : undefined;
  if (!isValidApiOrigin(apiOrigin)) {
    app.replaceChildren(
      el("div", {
        className: "alert",
        role: "alert",
        data: { error: "" },
        text: CONFIG_ERROR_MESSAGE,
      }),
    );
    return;
  }
  setApiOrigin(apiOrigin);
  registerRenewalHook({
    getAccessToken: () => getSessionState().accessToken,
    renew: renewSession,
    expire: expireSession,
  });
  startSessionBroadcast({
    onSession: () => {
      if (isSignedIn() && window.location.hash === "#/sign-in") {
        refreshRoute();
      } else {
        refreshHeader();
      }
    },
    onSignedOut: () => {
      refreshRoute();
    },
  });
  await restoreSession();
  startRouter({
    app,
    isSignedIn,
    getProfile: () => getSessionProfile(),
    onSignOut: () => {
      void handleSignOut();
    },
  });
}

void boot();
