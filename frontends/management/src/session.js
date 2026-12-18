/*
 * Browser session state primitives and lifecycle.
 *
 * Local storage keeps only the refresh token and the session epoch. The access
 * token, expiry, profile, route, and screen state live in module memory only.
 */

import { apiRequest, errorMessage, SESSION_ENDED_MESSAGE } from "./api.js";

/** @type {string} */
export const SESSION_STORAGE_KEY = "management.session.v1";

/** @type {string} */
export const SESSION_CHANNEL_NAME = "management.session.v1";

/** @type {string} */
export const REFRESH_LOCK_NAME = "management.refresh.v1";

const sessionState = {
  accessToken: null,
  expiresIn: null,
  profile: null,
  epoch: 0,
  route: "",
  screenState: {},
  signInNotice: "",
};

/**
 * Read the stored session record and validate its exact shape.
 *
 * @returns {{ refreshToken: string, epoch: number } | null} stored session, or null when missing or corrupt
 */
export function readStoredSession() {
  let raw;
  try {
    raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
  if (raw === null || raw === "") {
    return null;
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }
  const keys = Object.keys(parsed);
  if (keys.length !== 2 || !keys.includes("refreshToken") || !keys.includes("epoch")) {
    return null;
  }
  const { refreshToken, epoch } = parsed;
  if (typeof refreshToken !== "string" || refreshToken === "") {
    return null;
  }
  if (!Number.isInteger(epoch) || epoch < 1) {
    return null;
  }
  return { refreshToken, epoch };
}

/**
 * Write the stored session record with exactly the two allowed properties.
 *
 * @param {string} refreshToken refresh token text
 * @param {number} epoch positive session epoch
 * @returns {void}
 */
export function writeStoredSession(refreshToken, epoch) {
  window.localStorage.setItem(
    SESSION_STORAGE_KEY,
    JSON.stringify({ refreshToken, epoch }),
  );
}

/**
 * Remove the stored session record.
 *
 * @returns {void}
 */
export function removeStoredSession() {
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // A blocked storage write leaves nothing to remove.
  }
}

/**
 * Return a snapshot of the in-memory session state.
 *
 * @returns {{ accessToken: string | null, expiresIn: number | null, profile: Record<string, unknown> | null, epoch: number, route: string }} in-memory session snapshot
 */
export function getSessionState() {
  return {
    accessToken: sessionState.accessToken,
    expiresIn: sessionState.expiresIn,
    profile: sessionState.profile,
    epoch: sessionState.epoch,
    route: sessionState.route,
  };
}

/**
 * Return the current in-memory profile.
 *
 * @returns {Record<string, unknown> | null} current profile
 */
export function getSessionProfile() {
  return sessionState.profile;
}

/**
 * Return the current in-memory access token.
 *
 * @returns {string | null} current access token
 */
export function getAccessToken() {
  return sessionState.accessToken;
}

/**
 * Replace the in-memory profile.
 *
 * @param {Record<string, unknown> | null} profile token-free profile object
 * @returns {void}
 */
export function setSessionProfile(profile) {
  sessionState.profile = stripTokenFields(profile);
}

/**
 * Replace the in-memory credentials and profile from one session write.
 *
 * @param {{ accessToken: string | null, expiresIn: number | null, profile?: Record<string, unknown> | null, epoch: number }} next next session values
 * @returns {void}
 */
export function setSessionCredentials(next) {
  sessionState.accessToken = next.accessToken;
  sessionState.expiresIn = next.expiresIn === undefined ? null : next.expiresIn;
  sessionState.epoch = next.epoch;
  if (next.profile !== undefined) {
    sessionState.profile = stripTokenFields(next.profile);
  }
}

/**
 * Store the current hash route in memory.
 *
 * @param {string} route current hash route
 * @returns {void}
 */
export function setSessionRoute(route) {
  sessionState.route = route;
}

/**
 * Return the cached per-screen state object.
 *
 * @returns {Record<string, unknown>} cached screen state
 */
export function getScreenState() {
  return sessionState.screenState;
}

/**
 * Replace the cached per-screen state object.
 *
 * @param {Record<string, unknown>} next next screen state
 * @returns {void}
 */
export function setScreenState(next) {
  sessionState.screenState = next;
}

/**
 * Clear every in-memory session field and the cached screen state.
 *
 * @returns {void}
 */
export function clearSessionMemory() {
  sessionState.accessToken = null;
  sessionState.expiresIn = null;
  sessionState.profile = null;
  sessionState.epoch = 0;
  sessionState.screenState = {};
}

/**
 * Store the sign-in notice text shown on the sign-in screen.
 *
 * @param {string} notice notice text
 * @returns {void}
 */
export function setSignInNotice(notice) {
  sessionState.signInNotice = notice;
}

/**
 * Return the current sign-in notice text.
 *
 * @returns {string} notice text
 */
export function getSignInNotice() {
  return sessionState.signInNotice;
}

/**
 * Clear the sign-in notice text.
 *
 * @returns {void}
 */
export function clearSignInNotice() {
  sessionState.signInNotice = "";
}

/**
 * Remove token fields from a profile object.
 *
 * @param {Record<string, unknown> | null | undefined} profile API profile object
 * @returns {Record<string, unknown> | null} profile copy without token fields, or null
 */
export function stripTokenFields(profile) {
  if (!profile || typeof profile !== "object") {
    return null;
  }
  const copy = { ...profile };
  delete copy.access_token;
  delete copy.refresh_token;
  delete copy.token_type;
  delete copy.expires_in;
  return copy;
}

/**
 * Open the session BroadcastChannel and subscribe to session messages.
 *
 * @param {(message: Record<string, unknown>) => void} onMessage handler for session and signed-out messages
 * @returns {{ post: (message: Record<string, unknown>) => void, close: () => void }} channel wrapper
 */
export function openSessionBroadcast(onMessage) {
  const channel = new BroadcastChannel(SESSION_CHANNEL_NAME);
  const listener = (event) => {
    const message = event.data;
    if (!message || typeof message !== "object") {
      return;
    }
    if (message.type !== "session" && message.type !== "signed-out") {
      return;
    }
    onMessage(message);
  };
  channel.addEventListener("message", listener);
  return {
    post(message) {
      channel.postMessage(message);
    },
    close() {
      channel.removeEventListener("message", listener);
      channel.close();
    },
  };
}

/**
 * Run one task under the shared renewal Web Lock.
 *
 * @param {() => Promise<unknown>} task work to run while holding the lock
 * @returns {Promise<unknown>} task result
 */
export function withRefreshLock(task) {
  if (typeof navigator !== "undefined" && navigator.locks) {
    return navigator.locks.request(REFRESH_LOCK_NAME, task);
  }
  return task();
}

let latestBroadcastSession = null;
let broadcastChannel = null;
let broadcastHandlers = {};
let sessionError = null;
let broadcastWaiters = [];

/**
 * Resolve waiting renewal callers when a newer broadcast session arrives.
 *
 * @param {{ epoch: number, accessToken?: string | null }} message adopted session message
 * @returns {void}
 */
function resolveBroadcastWaiters(message) {
  const remaining = [];
  for (const waiter of broadcastWaiters) {
    if (
      message.epoch >= waiter.minEpoch &&
      typeof message.accessToken === "string" &&
      message.accessToken !== ""
    ) {
      waiter.resolve(message);
    } else {
      remaining.push(waiter);
    }
  }
  broadcastWaiters = remaining;
}

/**
 * Wait briefly for a broadcast session message with at least one epoch.
 *
 * @param {number} minEpoch minimum epoch to accept
 * @param {number} timeoutMs wait limit in milliseconds
 * @returns {Promise<Record<string, unknown> | null>} adopted message, or null on timeout
 */
function waitForBroadcastSession(minEpoch, timeoutMs) {
  if (
    latestBroadcastSession !== null &&
    latestBroadcastSession.epoch >= minEpoch &&
    typeof latestBroadcastSession.accessToken === "string"
  ) {
    return Promise.resolve(latestBroadcastSession);
  }
  return new Promise((resolve) => {
    let settled = false;
    const waiter = {
      minEpoch,
      resolve: (message) => {
        if (settled) {
          return;
        }
        settled = true;
        resolve(message);
      },
    };
    broadcastWaiters.push(waiter);
    window.setTimeout(() => {
      broadcastWaiters = broadcastWaiters.filter((item) => item !== waiter);
      if (settled) {
        return;
      }
      settled = true;
      if (
        latestBroadcastSession !== null &&
        latestBroadcastSession.epoch >= minEpoch &&
        typeof latestBroadcastSession.accessToken === "string"
      ) {
        resolve(latestBroadcastSession);
      } else {
        resolve(null);
      }
    }, timeoutMs);
  });
}

/**
 * Adopt one incoming BroadcastChannel message.
 *
 * @param {Record<string, unknown>} message incoming session protocol message
 * @returns {void}
 */
function adoptBroadcastMessage(message) {
  if (message.type === "session") {
    const epoch = Number(message.epoch);
    if (!Number.isInteger(epoch) || epoch < 1) {
      return;
    }
    const refreshToken =
      typeof message.refreshToken === "string" ? message.refreshToken : "";
    if (refreshToken !== "") {
      try {
        writeStoredSession(refreshToken, epoch);
      } catch {
        // A failed storage write still adopts the in-memory session.
      }
    }
    latestBroadcastSession = {
      epoch,
      accessToken:
        typeof message.accessToken === "string" ? message.accessToken : null,
      expiresIn:
        typeof message.expiresIn === "number" ? message.expiresIn : null,
      refreshToken,
      profile:
        message.profile && typeof message.profile === "object"
          ? stripTokenFields(message.profile)
          : null,
    };
    setSessionCredentials({
      accessToken: latestBroadcastSession.accessToken,
      expiresIn: latestBroadcastSession.expiresIn,
      epoch,
    });
    if (latestBroadcastSession.profile !== null) {
      setSessionProfile(latestBroadcastSession.profile);
    }
    clearSessionError();
    resolveBroadcastWaiters(latestBroadcastSession);
    if (typeof broadcastHandlers.onSession === "function") {
      broadcastHandlers.onSession();
    }
    return;
  }
  if (message.type === "signed-out") {
    removeStoredSession();
    clearSessionMemory();
    clearSessionError();
    setSignInNotice("");
    latestBroadcastSession = null;
    if (typeof broadcastHandlers.onSignedOut === "function") {
      broadcastHandlers.onSignedOut();
    }
  }
}

/**
 * Open the session broadcast channel and install the routing callbacks.
 *
 * @param {{ onSession?: () => void, onSignedOut?: () => void }} [handlers] routing callbacks
 * @returns {void}
 */
export function startSessionBroadcast(handlers = {}) {
  broadcastHandlers = handlers;
  if (broadcastChannel === null) {
    broadcastChannel = openSessionBroadcast((message) => {
      adoptBroadcastMessage(message);
    });
  }
}

/**
 * Post one session protocol message to other tabs.
 *
 * @param {Record<string, unknown>} message message to broadcast
 * @returns {void}
 */
function postBroadcast(message) {
  if (broadcastChannel !== null) {
    broadcastChannel.post(message);
  }
}

/**
 * Broadcast the current in-memory session to other tabs.
 *
 * @param {string} refreshToken stored refresh token to share
 * @returns {void}
 */
function postSession(refreshToken) {
  const state = getSessionState();
  postBroadcast({
    type: "session",
    epoch: state.epoch,
    accessToken: state.accessToken,
    expiresIn: state.expiresIn,
    refreshToken,
    profile: state.profile,
  });
}

/**
 * Record the visible session error state for the sign-in screen.
 *
 * @param {{ message: string, retry: (() => Promise<boolean>) | null } | null} next next error state
 * @returns {void}
 */
function setSessionError(next) {
  sessionError = next;
}

/**
 * Return the current session error state for the sign-in screen.
 *
 * @returns {{ message: string, retry: (() => Promise<boolean>) | null } | null} error state, or null
 */
export function getSessionError() {
  return sessionError;
}

/**
 * Clear the current session error state.
 *
 * @returns {void}
 */
export function clearSessionError() {
  sessionError = null;
}

/**
 * Clear storage, memory, and screen data, broadcast sign out, and show the session-ended notice.
 *
 * @returns {void}
 */
export function expireSession() {
  removeStoredSession();
  clearSessionMemory();
  clearSessionError();
  setSignInNotice(SESSION_ENDED_MESSAGE);
  latestBroadcastSession = null;
  postBroadcast({ type: "signed-out", epoch: 0 });
  if (typeof broadcastHandlers.onSignedOut === "function") {
    broadcastHandlers.onSignedOut();
  }
}

/**
 * Sign in with email and password and start the session.
 *
 * @param {string} email account email
 * @param {string} password account password
 * @returns {Promise<Record<string, unknown> | null>} token-free profile
 */
export async function signIn(email, password) {
  const data = await apiRequest("/api/auth/login/", {
    method: "POST",
    body: { email, password },
    auth: false,
    retryOnUnauthorized: false,
  });
  const profile = stripTokenFields(data);
  const refreshToken =
    data && typeof data.refresh_token === "string" ? data.refresh_token : "";
  if (refreshToken === "") {
    throw new Error("The sign in response carried no refresh token.");
  }
  const epoch = 1;
  writeStoredSession(refreshToken, epoch);
  setSessionCredentials({
    accessToken:
      data && typeof data.access_token === "string" ? data.access_token : null,
    expiresIn:
      data && typeof data.expires_in === "number" ? data.expires_in : null,
    profile,
    epoch,
  });
  clearSessionError();
  latestBroadcastSession = null;
  postSession(refreshToken);
  return profile;
}

/**
 * Handle one restore or renewal failure and record its screen error state.
 *
 * @param {unknown} error thrown request error
 * @returns {false} always false, meaning no session was restored
 */
function handleRestoreFailure(error) {
  const status =
    error && typeof error === "object"
      ? /** @type {{ status?: number }} */ (error).status
      : undefined;
  if (status === 400 || status === 401) {
    expireSession();
    return false;
  }
  const kind =
    error && typeof error === "object"
      ? /** @type {{ kind?: string }} */ (error).kind
      : undefined;
  const retryable = kind === "server" || kind === "network";
  setSessionError({
    message: errorMessage(error),
    retry: retryable ? restoreSession : null,
  });
  return false;
}

/**
 * Restore the session from stored credentials on reload or in a new tab.
 *
 * @returns {Promise<boolean>} true when a signed-in session is now in memory
 */
export async function restoreSession() {
  let raw = null;
  try {
    raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    raw = null;
  }
  const storedInitial = readStoredSession();
  if (storedInitial === null) {
    if (raw !== null && raw !== "") {
      removeStoredSession();
      setSignInNotice(SESSION_ENDED_MESSAGE);
    }
    return false;
  }
  clearSessionError();
  return /** @type {Promise<boolean>} */ (
    withRefreshLock(async () => {
      const stored = readStoredSession();
      if (stored === null) {
        return false;
      }
      if (
        latestBroadcastSession !== null &&
        latestBroadcastSession.epoch >= stored.epoch &&
        typeof latestBroadcastSession.accessToken === "string"
      ) {
        setSessionCredentials({
          accessToken: latestBroadcastSession.accessToken,
          expiresIn: latestBroadcastSession.expiresIn,
          epoch: latestBroadcastSession.epoch,
        });
        if (latestBroadcastSession.profile !== null) {
          setSessionProfile(latestBroadcastSession.profile);
        }
        return true;
      }
      let renewed;
      try {
        renewed = await apiRequest("/api/auth/refresh/", {
          method: "POST",
          body: { refresh_token: stored.refreshToken },
          auth: false,
          retryOnUnauthorized: false,
        });
      } catch (error) {
        return handleRestoreFailure(error);
      }
      const epoch = stored.epoch + 1;
      const refreshToken =
        renewed && typeof renewed.refresh_token === "string"
          ? renewed.refresh_token
          : "";
      writeStoredSession(refreshToken, epoch);
      setSessionCredentials({
        accessToken:
          renewed && typeof renewed.access_token === "string"
            ? renewed.access_token
            : null,
        expiresIn:
          renewed && typeof renewed.expires_in === "number"
            ? renewed.expires_in
            : null,
        epoch,
      });
      postSession(refreshToken);
      try {
        const me = await apiRequest("/api/auth/me/", {});
        setSessionProfile(me);
      } catch (error) {
        return handleRestoreFailure(error);
      }
      postSession(refreshToken);
      return true;
    })
  );
}

/**
 * Renew the access token under the shared Web Lock and adopt the new pair.
 *
 * @param {string | null} usedToken the access token the failed request sent
 * @returns {Promise<string | null>} new access token, or null when the session ended
 */
export async function renewSession(usedToken) {
  return /** @type {Promise<string | null>} */ (
    withRefreshLock(async () => {
      const state = getSessionState();
      if (state.accessToken !== null && state.accessToken !== usedToken) {
        return state.accessToken;
      }
      const storedBefore = readStoredSession();
      if (storedBefore === null) {
        expireSession();
        return null;
      }
      if (storedBefore.epoch > state.epoch) {
        const adopted = await waitForBroadcastSession(storedBefore.epoch, 1000);
        if (adopted && adopted.accessToken !== usedToken) {
          return adopted.accessToken;
        }
      }
      let renewed;
      try {
        renewed = await apiRequest("/api/auth/refresh/", {
          method: "POST",
          body: { refresh_token: storedBefore.refreshToken },
          auth: false,
          retryOnUnauthorized: false,
        });
      } catch (error) {
        const status =
          error && typeof error === "object"
            ? /** @type {{ status?: number }} */ (error).status
            : undefined;
        if (status === 400 || status === 401) {
          expireSession();
          return null;
        }
        throw error;
      }
      const epoch = Math.max(storedBefore.epoch, state.epoch) + 1;
      const refreshToken =
        renewed && typeof renewed.refresh_token === "string"
          ? renewed.refresh_token
          : "";
      writeStoredSession(refreshToken, epoch);
      setSessionCredentials({
        accessToken:
          renewed && typeof renewed.access_token === "string"
            ? renewed.access_token
            : null,
        expiresIn:
          renewed && typeof renewed.expires_in === "number"
            ? renewed.expires_in
            : null,
        epoch,
      });
      clearSessionError();
      postSession(refreshToken);
      return renewed && typeof renewed.access_token === "string"
        ? renewed.access_token
        : null;
    })
  );
}

/**
 * Sign out, revoke the refresh token when reachable, and clear all local state.
 *
 * @returns {Promise<boolean>} true when the server revocation was confirmed
 */
export async function signOut() {
  const stored = readStoredSession();
  const refreshToken = stored ? stored.refreshToken : "";
  let revocationConfirmed = true;
  if (refreshToken !== "") {
    try {
      await apiRequest("/api/auth/logout/", {
        method: "POST",
        body: { refresh_token: refreshToken },
        auth: false,
        retryOnUnauthorized: false,
      });
    } catch {
      revocationConfirmed = false;
    }
  }
  const epoch = getSessionState().epoch;
  removeStoredSession();
  clearSessionMemory();
  clearSessionError();
  latestBroadcastSession = null;
  setSignInNotice(
    revocationConfirmed
      ? ""
      : "Signed out locally. Server revocation could not be confirmed.",
  );
  postBroadcast({ type: "signed-out", epoch });
  if (typeof broadcastHandlers.onSignedOut === "function") {
    broadcastHandlers.onSignedOut();
  }
  return revocationConfirmed;
}

/**
 * Adopt a fresh token pair returned by a self-service password change.
 *
 * @param {Record<string, unknown>} response password change response carrying a token pair
 * @returns {void}
 */
export function adoptPasswordPair(response) {
  if (!response || typeof response !== "object") {
    return;
  }
  const accessToken =
    typeof response.access_token === "string" ? response.access_token : "";
  const refreshToken =
    typeof response.refresh_token === "string" ? response.refresh_token : "";
  if (accessToken === "" || refreshToken === "") {
    return;
  }
  const stored = readStoredSession();
  const state = getSessionState();
  const epoch = Math.max(stored ? stored.epoch : 0, state.epoch) + 1;
  writeStoredSession(refreshToken, epoch);
  setSessionCredentials({
    accessToken,
    expiresIn:
      typeof response.expires_in === "number" ? response.expires_in : null,
    profile: stripTokenFields(response),
    epoch,
  });
  clearSessionError();
  postSession(refreshToken);
}
