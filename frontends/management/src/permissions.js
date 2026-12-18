/*
 * Presentation permission map.
 *
 * This map decides only which navigation links and controls are rendered and
 * which choices appear in forms. It is presentation only: the API remains the
 * authority for every request and refusal.
 */

const ALL_ROLES = ["ADMIN", "REGIONAL_MANAGER", "MANAGER", "SUPERVISOR", "BARISTA"];

const ACCOUNT_WRITERS = ["ADMIN", "REGIONAL_MANAGER", "MANAGER"];
const SHIFT_WRITERS = ["ADMIN", "REGIONAL_MANAGER", "MANAGER", "SUPERVISOR"];
const STORE_WRITERS = ["ADMIN", "REGIONAL_MANAGER"];
const ORDER_READERS = ["ADMIN", "REGIONAL_MANAGER"];

/**
 * Build one role capability record from its allowed roles.
 *
 * @param {string[]} allowed roles that hold the capability
 * @returns {Record<string, boolean>} role to capability map
 */
function rolesMap(allowed) {
  /** @type {Record<string, boolean>} */
  const result = {};
  for (const role of ALL_ROLES) {
    result[role] = allowed.includes(role);
  }
  return result;
}

/** @type {string[]} */
export const ROLES = ALL_ROLES;

/** @type {Record<string, Record<string, boolean>>} */
export const ROLE_CAPABILITIES = {
  "profile.read": rolesMap(ALL_ROLES),
  "profile.change": rolesMap(ALL_ROLES),
  "store.read": rolesMap(ALL_ROLES),
  "store.create": rolesMap(STORE_WRITERS),
  "store.change": rolesMap(STORE_WRITERS),
  "store.delete": rolesMap(["ADMIN"]),
  "account.read": rolesMap(ACCOUNT_WRITERS),
  "account.create": rolesMap(ACCOUNT_WRITERS),
  "account.change": rolesMap(ACCOUNT_WRITERS),
  "account.deactivate": rolesMap(ACCOUNT_WRITERS),
  "account.delete": rolesMap(["ADMIN"]),
  "employee.read": rolesMap(ALL_ROLES),
  "employee.create": rolesMap(ACCOUNT_WRITERS),
  "employee.change": rolesMap(ACCOUNT_WRITERS),
  "shift.read": rolesMap(ALL_ROLES),
  "shift.create": rolesMap(SHIFT_WRITERS),
  "shift.change": rolesMap(SHIFT_WRITERS),
  "shift.delete": rolesMap(SHIFT_WRITERS),
  "stock.read": rolesMap(ALL_ROLES),
  "stock.record": rolesMap(SHIFT_WRITERS),
  "waste.read": rolesMap(ALL_ROLES),
  "activity.read": rolesMap(ALL_ROLES),
  "orders.read": rolesMap(ORDER_READERS),
};

/** @type {Record<string, string[]>} */
export const GRANTABLE_ROLES = {
  ADMIN: ["ADMIN", "REGIONAL_MANAGER", "MANAGER", "SUPERVISOR", "BARISTA"],
  REGIONAL_MANAGER: ["BARISTA", "SUPERVISOR"],
  MANAGER: ["BARISTA", "SUPERVISOR"],
  SUPERVISOR: [],
  BARISTA: [],
};

/**
 * Check whether one role holds one presentation capability.
 *
 * @param {string | null | undefined} role actor role from the profile
 * @param {string} capability capability name from ROLE_CAPABILITIES
 * @returns {boolean} true when the role may see the related control or link
 */
export function can(role, capability) {
  const table = ROLE_CAPABILITIES[capability];
  if (!table || typeof role !== "string") {
    return false;
  }
  return table[role] === true;
}

/**
 * Return the roles one actor may offer in an account form.
 *
 * @param {string | null | undefined} role actor role from the profile
 * @returns {string[]} grantable role names, empty when the actor may not grant any
 */
export function grantableRoles(role) {
  if (typeof role !== "string") {
    return [];
  }
  return [...(GRANTABLE_ROLES[role] ?? [])];
}

/**
 * Filter navigation candidates to the links one role may see.
 *
 * @param {string | null | undefined} role actor role from the profile
 * @param {Array<{ label: string, href: string, capability: string }>} candidates navigation candidates
 * @returns {Array<{ label: string, href: string, capability: string }>} allowed navigation links
 */
export function allowedNavLinks(role, candidates) {
  return (candidates ?? []).filter((candidate) => can(role, candidate.capability));
}

/**
 * Build one write control only when the role holds the capability.
 *
 * @param {string | null | undefined} role actor role from the profile
 * @param {string} capability capability guarding the control
 * @param {() => HTMLElement} buildControl builder for the control
 * @returns {HTMLElement | null} built control, or null when the role may not see it
 */
export function writeControl(role, capability, buildControl) {
  if (!can(role, capability)) {
    return null;
  }
  return buildControl();
}

/**
 * Limit store choices to the stores the API returned for this actor.
 *
 * @param {Array<Record<string, unknown>>} stores store rows from the API
 * @returns {Array<Record<string, unknown>>} usable store choices
 */
export function allowedStoreChoices(stores) {
  if (!Array.isArray(stores)) {
    return [];
  }
  return stores.filter(
    (store) => store && typeof store.id === "string" && typeof store.name === "string",
  );
}

/**
 * Limit employee choices to rows the API returned for the selected store.
 *
 * @param {Array<Record<string, unknown>>} employees employee rows from the API
 * @returns {Array<Record<string, unknown>>} usable employee choices
 */
export function allowedEmployeeChoices(employees) {
  if (!Array.isArray(employees)) {
    return [];
  }
  return employees.filter(
    (employee) => employee && typeof employee.id === "string" && typeof employee.user_name === "string",
  );
}

/**
 * Limit account choices for an employee profile to accounts without a profile yet.
 *
 * @param {Array<Record<string, unknown>>} accounts account rows from the API
 * @param {Array<Record<string, unknown>>} employees loaded employee rows
 * @returns {Array<Record<string, unknown>>} account choices not already linked
 */
export function availableAccountChoices(accounts, employees) {
  const linked = new Set(
    (Array.isArray(employees) ? employees : []).map((employee) => String(employee.user_id)),
  );
  return (Array.isArray(accounts) ? accounts : []).filter(
    (account) => account && typeof account.id === "string" && !linked.has(String(account.id)),
  );
}

/**
 * Return the pool choices allowed for one role in a movement or count form.
 *
 * @param {string | null | undefined} role actor role from the profile
 * @returns {string[]} allowed pool values
 */
export function allowedPools(role) {
  if (!can(role, "stock.record")) {
    return [];
  }
  if (role === "ADMIN" || role === "REGIONAL_MANAGER") {
    return ["BRANCH", "ONLINE"];
  }
  return ["BRANCH"];
}

/**
 * Return the movement type choices allowed for one role and pool.
 *
 * @param {string | null | undefined} role actor role from the profile
 * @param {string} pool selected pool value
 * @returns {string[]} allowed movement type values
 */
export function allowedMovementTypes(role, pool) {
  if (!can(role, "stock.record")) {
    return [];
  }
  if (pool === "ONLINE") {
    return ["RECEIVED", "SOLD", "WASTE"];
  }
  if (pool === "BRANCH") {
    return ["RECEIVED", "WASTE"];
  }
  return [];
}
