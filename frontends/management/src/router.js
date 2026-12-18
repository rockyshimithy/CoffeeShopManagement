import { el } from "./dom.js";
import { allowedNavLinks } from "./permissions.js";
import { createHeader } from "./ui.js";

const ROUTES = [
  {
    name: "sign-in",
    pattern: /^#\/sign-in$/,
    screen: "./screens/sign-in.js",
    requiresSignIn: false,
    capability: null,
    navLabel: null,
    href: null,
    paramKeys: [],
  },
  {
    name: "profile",
    pattern: /^#\/profile$/,
    screen: "./screens/profile.js",
    requiresSignIn: true,
    capability: "profile.read",
    navLabel: "Profile",
    href: "#/profile",
    paramKeys: [],
  },
  {
    name: "shifts",
    pattern: /^#\/shifts$/,
    screen: "./screens/shifts.js",
    requiresSignIn: true,
    capability: "shift.read",
    navLabel: "Shifts",
    href: "#/shifts",
    paramKeys: [],
  },
  {
    name: "stock",
    pattern: /^#\/stock$/,
    screen: "./screens/stock.js",
    requiresSignIn: true,
    capability: "stock.read",
    navLabel: "Stock",
    href: "#/stock",
    paramKeys: [],
  },
  {
    name: "stock-history",
    pattern: /^#\/stock\/([^/]+)\/history$/,
    screen: "./screens/stock-history.js",
    requiresSignIn: true,
    capability: "stock.read",
    navLabel: null,
    href: null,
    paramKeys: ["stockId"],
  },
  {
    name: "waste",
    pattern: /^#\/waste$/,
    screen: "./screens/waste.js",
    requiresSignIn: true,
    capability: "waste.read",
    navLabel: "Waste report",
    href: "#/waste",
    paramKeys: [],
  },
  {
    name: "activity",
    pattern: /^#\/activity$/,
    screen: "./screens/activity.js",
    requiresSignIn: true,
    capability: "activity.read",
    navLabel: "Activity",
    href: "#/activity",
    paramKeys: [],
  },
  {
    name: "employees",
    pattern: /^#\/employees$/,
    screen: "./screens/employees.js",
    requiresSignIn: true,
    capability: "employee.read",
    navLabel: "Employees",
    href: "#/employees",
    paramKeys: [],
  },
  {
    name: "accounts",
    pattern: /^#\/accounts$/,
    screen: "./screens/accounts.js",
    requiresSignIn: true,
    capability: "account.read",
    navLabel: "Accounts",
    href: "#/accounts",
    paramKeys: [],
  },
  {
    name: "stores",
    pattern: /^#\/stores$/,
    screen: "./screens/stores.js",
    requiresSignIn: true,
    capability: "store.read",
    navLabel: "Stores",
    href: "#/stores",
    paramKeys: [],
  },
  {
    name: "orders",
    pattern: /^#\/orders$/,
    screen: "./screens/orders.js",
    requiresSignIn: true,
    capability: "orders.read",
    navLabel: "Orders",
    href: "#/orders",
    paramKeys: [],
  },
];

let routerOptions = null;
let shellState = null;
let cleanup = null;
let renderSequence = 0;

/**
 * Parse one hash route into its route entry and parameters.
 *
 * @param {string} hash current location hash
 * @returns {{ name: string, screen: string, capability: string | null, navLabel: string | null, href: string | null, requiresSignIn: boolean, params: Record<string, string> } | null} route description, or null when unknown
 */
export function parseRoute(hash) {
  const value = typeof hash === "string" && hash !== "" ? hash : "#/";
  for (const route of ROUTES) {
    const match = route.pattern.exec(value);
    if (!match) {
      continue;
    }
    const params = {};
    route.paramKeys.forEach((key, index) => {
      const raw = match[index + 1] ?? "";
      try {
        params[key] = decodeURIComponent(raw);
      } catch {
        params[key] = raw;
      }
    });
    return {
      name: route.name,
      screen: route.screen,
      capability: route.capability,
      navLabel: route.navLabel,
      href: route.href,
      requiresSignIn: route.requiresSignIn,
      params,
    };
  }
  return null;
}

/**
 * Navigate to one hash route.
 *
 * @param {string} hash target hash route such as "#/shifts"
 * @returns {void}
 */
export function navigateTo(hash) {
  if (window.location.hash === hash) {
    void renderRoute();
    return;
  }
  window.location.hash = hash;
}

/**
 * Return the navigation links allowed for one profile.
 *
 * @param {Record<string, unknown> | null} profile current profile
 * @returns {Array<{ label: string, href: string }>} visible navigation links
 */
function navLinks(profile) {
  const role = profile && typeof profile.role === "string" ? profile.role : null;
  const candidates = [];
  for (const route of ROUTES) {
    if (route.navLabel === null || route.href === null || route.capability === null) {
      continue;
    }
    candidates.push({
      label: route.navLabel,
      href: route.href,
      capability: route.capability,
    });
  }
  return allowedNavLinks(role, candidates).map((link) => ({
    label: link.label,
    href: link.href,
  }));
}

/**
 * Build one header element for a profile and the router callbacks.
 *
 * @param {Record<string, unknown> | null} profile current profile
 * @param {{ onSignOut?: () => void }} options router options
 * @returns {ReturnType<typeof createHeader>} header parts
 */
function buildHeader(profile, options) {
  return createHeader({
    profile,
    links: navLinks(profile),
    onSignOut: options.onSignOut,
  });
}

/**
 * Call the cleanup callback of the current screen when it has one.
 *
 * @returns {void}
 */
function disposeCurrent() {
  if (typeof cleanup === "function") {
    try {
      cleanup();
    } catch {
      // Screen cleanup must not block the next route.
    }
  }
  cleanup = null;
}

/**
 * Load and mount one screen module into a root element.
 *
 * @param {{ screen: string, name: string, params: Record<string, string> }} route parsed route
 * @param {HTMLElement} root mount element
 * @param {number} renderId sequence number of this render
 * @returns {Promise<void>} resolves when the mount call has returned
 */
async function mountScreen(route, root, renderId) {
  let module = null;
  try {
    module = await import(route.screen);
  } catch {
    module = null;
  }
  if (renderId !== renderSequence) {
    return;
  }
  if (!module || typeof module.mount !== "function") {
    root.appendChild(
      el("p", {
        className: "loading",
        data: { loading: "" },
        text: "Loading...",
      }),
    );
    return;
  }
  try {
    const result = module.mount({
      root,
      params: route.params,
      route: route.name,
      navigateTo,
      isSignedIn: Boolean(routerOptions && routerOptions.isSignedIn()),
    });
    if (typeof result === "function") {
      cleanup = result;
    }
  } catch {
    root.appendChild(
      el("div", {
        className: "alert",
        role: "alert",
        data: { error: "" },
        text: "The screen could not be rendered.",
      }),
    );
  }
}

/**
 * Render the view for the current hash route.
 *
 * @returns {Promise<void>} resolves when the route has been mounted
 */
async function renderRoute() {
  if (!routerOptions) {
    return;
  }
  const options = routerOptions;
  const renderId = (renderSequence += 1);
  const signedIn = Boolean(options.isSignedIn());
  const route = parseRoute(window.location.hash);
  if (route === null) {
    navigateTo(signedIn ? "#/shifts" : "#/sign-in");
    return;
  }
  if (route.requiresSignIn && !signedIn) {
    navigateTo("#/sign-in");
    return;
  }
  if (route.name === "sign-in" && signedIn) {
    navigateTo("#/shifts");
    return;
  }
  disposeCurrent();
  if (route.name === "sign-in") {
    shellState = null;
    const root = el("div", { data: { route: "sign-in" } });
    options.app.replaceChildren(root);
    await mountScreen(route, root, renderId);
    return;
  }
  const profile = options.getProfile();
  const header = buildHeader(profile, options);
  const main = el("main");
  shellState = { header, main };
  options.app.replaceChildren(header.element, main);
  const root = el("div", { className: "screen", data: { route: route.name } });
  main.appendChild(root);
  await mountScreen(route, root, renderId);
}

/**
 * Start the hash router on the given app element.
 *
 * @param {{ app: HTMLElement, isSignedIn: () => boolean, getProfile: () => Record<string, unknown> | null, onSignOut?: () => void }} options router options
 * @returns {void}
 */
export function startRouter(options) {
  routerOptions = options;
  window.addEventListener("hashchange", () => {
    void renderRoute();
  });
  void renderRoute();
}

/**
 * Update the header summary and navigation from the current profile.
 *
 * @returns {void}
 */
export function refreshHeader() {
  if (!shellState || !routerOptions) {
    return;
  }
  const profile = routerOptions.getProfile();
  const next = buildHeader(profile, routerOptions);
  if (shellState.header.element.isConnected) {
    shellState.header.element.replaceWith(next.element);
  }
  shellState.header = next;
}

/**
 * Re-render the current route, for example after a session change.
 *
 * @returns {void}
 */
export function refreshRoute() {
  void renderRoute();
}
