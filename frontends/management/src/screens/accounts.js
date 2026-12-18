import { apiRequest, isNotFoundError, pageCount } from "../api.js";
import {
  button,
  clear,
  el,
  fieldError,
  inputField,
  selectField,
  setFieldError,
  table,
} from "../dom.js";
import { exactText } from "../format.js";
import {
  ROLES,
  allowedStoreChoices,
  grantableRoles,
  writeControl,
} from "../permissions.js";
import { refreshHeader } from "../router.js";
import {
  applyFormError,
  applyRequestError,
  clearAlert,
  confirmAction,
  createAlert,
  createEmpty,
  createLoading,
  createPager,
  retryButton,
  setEmpty,
  setLoading,
} from "../ui.js";
import {
  adoptPasswordPair,
  getSessionProfile,
  setSessionProfile,
} from "../session.js";

/**
 * Replace the option list of one select control.
 *
 * @param {HTMLSelectElement} control select control to fill
 * @param {Array<{ value: string, label: string }>} choices option choices
 * @returns {void}
 */
function setSelectOptions(control, choices) {
  clear(control);
  for (const choice of choices) {
    control.appendChild(
      el("option", { value: String(choice.value), text: String(choice.label) }),
    );
  }
}

/**
 * Compare two id lists as unordered sets of strings.
 *
 * @param {unknown[]} left first id list
 * @param {unknown[]} right second id list
 * @returns {boolean} true when both lists hold the same ids
 */
function sameIdSet(left, right) {
  const first = new Set((Array.isArray(left) ? left : []).map(String));
  const second = new Set((Array.isArray(right) ? right : []).map(String));
  if (first.size !== second.size) {
    return false;
  }
  for (const value of first) {
    if (!second.has(value)) {
      return false;
    }
  }
  return true;
}

/**
 * Build the Stores checkbox fieldset labeled by store name.
 *
 * @param {Array<Record<string, unknown>>} stores visible stores
 * @param {Set<string>} selectedIds initially checked store ids
 * @returns {{ fieldset: HTMLElement, entries: Array<{ checkbox: HTMLInputElement, storeId: string }>, error: HTMLElement }} fieldset parts
 */
function buildStoreChecks(stores, selectedIds) {
  const fieldset = el("fieldset");
  fieldset.appendChild(el("legend", { text: "Stores" }));
  const entries = [];
  for (const store of stores) {
    const storeId = String(store.id);
    const checkbox = el("input", {
      type: "checkbox",
      name: "store_ids",
      value: storeId,
    });
    if (selectedIds.has(storeId)) {
      checkbox.checked = true;
    }
    fieldset.appendChild(
      el("label", {}, [checkbox, ` ${exactText(store.name)}`]),
    );
    entries.push({ checkbox, storeId });
  }
  const error = fieldError("store_ids");
  fieldset.appendChild(error);
  return { fieldset, entries, error };
}

/**
 * Read the checked store ids from the checkbox entries.
 *
 * @param {Array<{ checkbox: HTMLInputElement, storeId: string }>} entries checkbox entries
 * @returns {string[]} checked store ids in display order
 */
function checkedStoreIds(entries) {
  return entries.filter((entry) => entry.checkbox.checked).map((entry) => entry.storeId);
}

/**
 * Mount the accounts screen.
 *
 * @param {{ root: HTMLElement }} context screen context
 * @returns {() => void} cleanup callback
 */
export function mount(context) {
  const profile = getSessionProfile();
  const role = profile && typeof profile.role === "string" ? profile.role : null;

  const section = el("section", { className: "accounts-screen" });
  const heading = el("h2", { text: "Accounts" });
  const alertRegion = createAlert();
  const retryHost = el("div", { className: "actions" });
  const loading = createLoading();
  const empty = createEmpty();
  const tableHost = el("div");
  const pagerHost = el("div", { className: "pager-host" });
  const newAccountHost = el("div", { className: "actions" });
  const formHost = el("div", { className: "form-panel", hidden: true });

  const roleFilter = selectField(
    "role",
    "Role",
    [{ value: "", label: "All roles" }, ...ROLES.map((value) => ({ value, label: value }))],
    { id: "filter-role" },
  );
  const activeFilter = selectField(
    "is_active",
    "Active",
    [
      { value: "", label: "All" },
      { value: "true", label: "Active" },
      { value: "false", label: "Inactive" },
    ],
    { id: "filter-active" },
  );
  const storeFilter = selectField(
    "store",
    "Store",
    [{ value: "", label: "All stores" }],
    { id: "filter-store" },
  );
  const applyFilters = button("Apply filters", {
    onClick: () => {
      selectedRole = roleFilter.control.value;
      selectedActive = activeFilter.control.value;
      selectedStore = storeFilter.control.value;
      page = 1;
      closeForm();
      void loadAccounts();
    },
  });

  let selectedRole = "";
  let selectedActive = "";
  let selectedStore = "";
  let page = 1;
  /** @type {Array<Record<string, unknown>>} */
  let stores = [];
  /** @type {Array<Record<string, unknown>>} */
  let rows = [];
  let requestSequence = 0;
  let storesLoaded = false;

  /**
   * Close the open create or edit form.
   *
   * @returns {void}
   */
  function closeForm() {
    clear(formHost);
    formHost.hidden = true;
  }

  /**
   * Resolve one account's store ids to display text.
   *
   * @param {Record<string, unknown>} account account row
   * @returns {string} comma separated store names or id text
   */
  function storeText(account) {
    const nameById = new Map();
    for (const store of stores) {
      nameById.set(String(store.id), String(store.name));
    }
    const ids = Array.isArray(account.store_ids) ? account.store_ids : [];
    return ids.map((id) => nameById.get(String(id)) ?? String(id)).join(", ");
  }

  /**
   * Show one load error and its retry or First page control.
   *
   * @param {unknown} error thrown request error
   * @returns {void}
   */
  function renderLoadError(error) {
    const result = applyRequestError(alertRegion, error);
    if (isNotFoundError(error)) {
      clear(pagerHost);
      pagerHost.appendChild(
        button("First page", {
          onClick: () => {
            page = 1;
            void loadAccounts();
          },
        }),
      );
      return;
    }
    if (result.retryable) {
      retryHost.appendChild(
        retryButton(() => {
          void loadAccounts();
        }),
      );
    }
  }

  /**
   * Send one account state change and reload the list.
   *
   * @param {Record<string, unknown>} account account row
   * @param {boolean} active next active state
   * @returns {Promise<void>} resolves after the response is handled
   */
  async function setActive(account, active) {
    clearAlert(alertRegion);
    clear(retryHost);
    try {
      await apiRequest(`/api/accounts/${account.id}/`, {
        method: "PATCH",
        body: { is_active: active },
      });
      closeForm();
      await loadAccounts();
    } catch (error) {
      const result = applyRequestError(alertRegion, error);
      if (result.retryable) {
        retryHost.appendChild(
          retryButton(() => {
            void setActive(account, active);
          }),
        );
      }
    }
  }

  /**
   * Ask for confirmation naming the account, then deactivate it.
   *
   * @param {Record<string, unknown>} account account row
   * @returns {Promise<void>} resolves after the confirmation or request
   */
  async function requestDeactivate(account) {
    const confirmed = confirmAction(
      `Deactivate account ${exactText(account.email)}?`,
    );
    if (!confirmed) {
      return;
    }
    await setActive(account, false);
  }

  /**
   * Send one confirmed delete request and reload the account list.
   *
   * @param {Record<string, unknown>} account account row
   * @returns {Promise<void>} resolves after the response is handled
   */
  async function sendDelete(account) {
    clearAlert(alertRegion);
    clear(retryHost);
    try {
      await apiRequest(`/api/accounts/${account.id}/`, { method: "DELETE" });
      if (rows.length === 1 && page > 1) {
        page -= 1;
      }
      closeForm();
      await loadAccounts();
    } catch (error) {
      const result = applyRequestError(alertRegion, error);
      if (result.retryable) {
        retryHost.appendChild(
          retryButton(() => {
            void sendDelete(account);
          }),
        );
      }
    }
  }

  /**
   * Ask for confirmation naming the account, then delete it.
   *
   * @param {Record<string, unknown>} account account row
   * @returns {Promise<void>} resolves after the confirmation or delete
   */
  async function requestDelete(account) {
    const confirmed = confirmAction(
      `Delete account ${exactText(account.email)}?`,
    );
    if (!confirmed) {
      return;
    }
    await sendDelete(account);
  }

  /**
   * Render the accounts table from the current rows.
   *
   * @returns {void}
   */
  function renderTable() {
    clear(tableHost);
    const tableRows = rows.map((account) => {
      const actions = el("div", { className: "actions" });
      const editControl = writeControl(role, "account.change", () =>
        button("Edit", {
          onClick: () => {
            openEditForm(account);
          },
        }),
      );
      if (editControl) {
        actions.appendChild(editControl);
      }
      if (account.is_active) {
        const deactivateControl = writeControl(role, "account.deactivate", () =>
          button("Deactivate", {
            onClick: () => {
              void requestDeactivate(account);
            },
          }),
        );
        if (deactivateControl) {
          actions.appendChild(deactivateControl);
        }
      } else {
        const reactivateControl = writeControl(role, "account.change", () =>
          button("Reactivate", {
            onClick: () => {
              void setActive(account, true);
            },
          }),
        );
        if (reactivateControl) {
          actions.appendChild(reactivateControl);
        }
      }
      const deleteControl = writeControl(role, "account.delete", () =>
        button("Delete", {
          onClick: () => {
            void requestDelete(account);
          },
        }),
      );
      if (deleteControl) {
        actions.appendChild(deleteControl);
      }
      const name = `${exactText(account.first_name)} ${exactText(account.last_name)}`.trim();
      return [
        exactText(account.email),
        name,
        exactText(account.role),
        account.is_active ? "Active" : "Inactive",
        storeText(account),
        actions.childNodes.length > 0 ? actions : "",
      ];
    });
    tableHost.appendChild(
      table(
        ["Email", "Name", "Role", "Active", "Stores", "Actions"],
        tableRows,
      ),
    );
  }

  /**
   * Load one page of accounts with the active filters.
   *
   * @returns {Promise<void>} resolves after the response is rendered
   */
  async function loadAccounts() {
    const sequence = (requestSequence += 1);
    clearAlert(alertRegion);
    clear(retryHost);
    clear(pagerHost);
    clear(tableHost);
    setEmpty(empty, false);
    setLoading(loading, true);
    try {
      const query = { page };
      if (selectedRole !== "") {
        query.role = selectedRole;
      }
      if (selectedActive !== "") {
        query.is_active = selectedActive;
      }
      if (selectedStore !== "") {
        query.store = selectedStore;
      }
      const data = await apiRequest("/api/accounts/", { query });
      if (sequence !== requestSequence) {
        return;
      }
      rows = Array.isArray(data.results) ? data.results : [];
      const total = Number(data.count ?? 0);
      if (rows.length === 0 && page > 1 && total > 0) {
        page -= 1;
        void loadAccounts();
        return;
      }
      renderTable();
      setEmpty(empty, total === 0);
      clear(pagerHost);
      if (total > 0) {
        const totalPages = pageCount(total);
        pagerHost.appendChild(
          createPager({
            page,
            totalPages,
            onPrevious: () => {
              if (page > 1) {
                page -= 1;
                void loadAccounts();
              }
            },
            onNext: () => {
              if (page < totalPages) {
                page += 1;
                void loadAccounts();
              }
            },
          }),
        );
      }
    } catch (error) {
      if (sequence !== requestSequence) {
        return;
      }
      rows = [];
      renderTable();
      setEmpty(empty, false);
      renderLoadError(error);
    } finally {
      if (sequence === requestSequence) {
        setLoading(loading, false);
      }
    }
  }

  /**
   * Load the bounded store selector page and fill the store filter.
   *
   * @returns {Promise<void>} resolves after the store page is loaded
   */
  async function loadStores() {
    try {
      const data = await apiRequest("/api/stores/", {
        query: { page_size: 100 },
      });
      stores = allowedStoreChoices(
        Array.isArray(data.results) ? data.results : [],
      );
    } catch {
      stores = [];
    }
    const choices = [{ value: "", label: "All stores" }];
    for (const store of stores) {
      choices.push({ value: String(store.id), label: String(store.name) });
    }
    setSelectOptions(storeFilter.control, choices);
    storeFilter.control.value = selectedStore;
    storesLoaded = true;
  }

  /**
   * Open the create account form with grantable roles and visible stores.
   *
   * @returns {void}
   */
  function openCreateForm() {
    clear(formHost);
    clearAlert(alertRegion);
    clear(retryHost);
    const emailField = inputField("email", "Email", { type: "email" });
    const passwordField = inputField("password", "Password", {
      type: "password",
    });
    const roles = grantableRoles(role);
    const roleField = selectField(
      "role",
      "Role",
      roles.length === 0
        ? [{ value: "", label: "No roles available" }]
        : roles.map((value) => ({ value, label: value })),
    );
    const storeChecks = buildStoreChecks(stores, new Set());
    const firstNameField = inputField("first_name", "First name");
    const lastNameField = inputField("last_name", "Last name");
    const submit = el("button", {
      type: "submit",
      text: "Create account",
      className: "btn",
    });
    const cancel = button("Cancel", {
      onClick: () => {
        closeForm();
      },
    });
    const fieldMap = {
      email: emailField,
      password: passwordField,
      role: roleField,
      store_ids: storeChecks.error,
      first_name: firstNameField,
      last_name: lastNameField,
    };

    /**
     * Submit the create account form against the accounts route.
     *
     * @returns {Promise<void>} resolves after the response is handled
     */
    async function submitCreate() {
      clearAlert(alertRegion);
      clear(retryHost);
      for (const field of Object.values(fieldMap)) {
        setFieldError(field, "");
      }
      submit.disabled = true;
      try {
        await apiRequest("/api/accounts/", {
          method: "POST",
          body: {
            email: emailField.control.value,
            password: passwordField.control.value,
            role: roleField.control.value,
            store_ids: checkedStoreIds(storeChecks.entries),
            first_name: firstNameField.control.value,
            last_name: lastNameField.control.value,
          },
        });
        closeForm();
        await loadAccounts();
      } catch (error) {
        const result = applyFormError(alertRegion, error, fieldMap);
        if (result.retryable) {
          retryHost.appendChild(
            retryButton(() => {
              void submitCreate();
            }),
          );
        }
      } finally {
        submit.disabled = false;
      }
    }

    const form = el("form", {}, [
      el("h3", { text: "New account" }),
      emailField.container,
      passwordField.container,
      roleField.container,
      storeChecks.fieldset,
      firstNameField.container,
      lastNameField.container,
      el("div", { className: "actions" }, [submit, cancel]),
    ]);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void submitCreate();
    });
    formHost.appendChild(form);
    formHost.hidden = false;
  }

  /**
   * Open the edit account form and send only changed fields.
   *
   * @param {Record<string, unknown>} account account row being edited
   * @returns {void}
   */
  function openEditForm(account) {
    clear(formHost);
    clearAlert(alertRegion);
    clear(retryHost);
    const emailField = inputField("email", "Email", {
      type: "email",
      value: exactText(account.email),
    });
    const passwordField = inputField("password", "New password", {
      type: "password",
    });
    const choices = [];
    const currentRole = exactText(account.role);
    if (currentRole !== "") {
      choices.push(currentRole);
    }
    for (const value of grantableRoles(role)) {
      if (!choices.includes(value)) {
        choices.push(value);
      }
    }
    const roleField = selectField(
      "role",
      "Role",
      choices.length === 0
        ? [{ value: "", label: "No roles available" }]
        : choices.map((value) => ({ value, label: value })),
      { value: currentRole },
    );
    const initialIds = new Set(
      (Array.isArray(account.store_ids) ? account.store_ids : []).map(String),
    );
    const storeChecks = buildStoreChecks(stores, initialIds);
    const firstNameField = inputField("first_name", "First name", {
      value: exactText(account.first_name),
    });
    const lastNameField = inputField("last_name", "Last name", {
      value: exactText(account.last_name),
    });
    const activeCheckbox = el("input", {
      type: "checkbox",
      name: "is_active",
    });
    activeCheckbox.checked = Boolean(account.is_active);
    const activeError = fieldError("is_active");
    const activeWrap = el("div", { className: "field" }, [
      el("label", {}, [activeCheckbox, " Active"]),
      activeError,
    ]);
    const submit = el("button", {
      type: "submit",
      text: "Save account",
      className: "btn",
    });
    const cancel = button("Cancel", {
      onClick: () => {
        closeForm();
      },
    });
    const fieldMap = {
      email: emailField,
      password: passwordField,
      role: roleField,
      store_ids: storeChecks.error,
      first_name: firstNameField,
      last_name: lastNameField,
      is_active: activeError,
    };

    /**
     * Submit the edit account form against the account detail route.
     *
     * @returns {Promise<void>} resolves after the response is handled
     */
    async function submitEdit() {
      clearAlert(alertRegion);
      clear(retryHost);
      for (const field of Object.values(fieldMap)) {
        setFieldError(field, "");
      }
      const nextStoreIds = new Set(initialIds);
      for (const entry of storeChecks.entries) {
        if (entry.checkbox.checked) {
          nextStoreIds.add(entry.storeId);
        } else {
          nextStoreIds.delete(entry.storeId);
        }
      }
      const nextStores = [...nextStoreIds];
      const body = {};
      if (emailField.control.value !== exactText(account.email)) {
        body.email = emailField.control.value;
      }
      if (passwordField.control.value !== "") {
        body.password = passwordField.control.value;
      }
      if (roleField.control.value !== currentRole) {
        body.role = roleField.control.value;
      }
      if (!sameIdSet(nextStores, account.store_ids)) {
        body.store_ids = nextStores;
      }
      if (firstNameField.control.value !== exactText(account.first_name)) {
        body.first_name = firstNameField.control.value;
      }
      if (lastNameField.control.value !== exactText(account.last_name)) {
        body.last_name = lastNameField.control.value;
      }
      if (activeCheckbox.checked !== Boolean(account.is_active)) {
        body.is_active = activeCheckbox.checked;
      }
      submit.disabled = true;
      try {
        const response = await apiRequest(`/api/accounts/${account.id}/`, {
          method: "PATCH",
          body,
        });
        const isSelf = String(account.id) === String(profile ? profile.id : "");
        const hasPair =
          response !== null &&
          typeof response === "object" &&
          typeof response.access_token === "string" &&
          typeof response.refresh_token === "string";
        if (isSelf && hasPair) {
          adoptPasswordPair(response);
        } else if (isSelf && response && typeof response === "object") {
          setSessionProfile(response);
          refreshHeader();
        }
        closeForm();
        await loadAccounts();
      } catch (error) {
        const result = applyFormError(alertRegion, error, fieldMap);
        if (result.retryable) {
          retryHost.appendChild(
            retryButton(() => {
              void submitEdit();
            }),
          );
        }
      } finally {
        submit.disabled = false;
      }
    }

    const form = el("form", {}, [
      el("h3", { text: "Edit account" }),
      emailField.container,
      passwordField.container,
      roleField.container,
      storeChecks.fieldset,
      firstNameField.container,
      lastNameField.container,
      activeWrap,
      el("div", { className: "actions" }, [submit, cancel]),
    ]);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void submitEdit();
    });
    formHost.appendChild(form);
    formHost.hidden = false;
  }

  /**
   * Ensure stores are loaded before opening the create account form.
   *
   * @returns {Promise<void>} resolves after the form opens
   */
  async function handleNewAccount() {
    if (!storesLoaded) {
      await loadStores();
    }
    openCreateForm();
  }

  const newAccountButton = writeControl(role, "account.create", () =>
    button("New account", {
      onClick: () => {
        void handleNewAccount();
      },
    }),
  );
  if (newAccountButton) {
    newAccountHost.appendChild(newAccountButton);
  }
  section.append(
    heading,
    alertRegion,
    retryHost,
    loading,
    el("div", { className: "filters" }, [
      roleFilter.container,
      activeFilter.container,
      storeFilter.container,
      applyFilters,
    ]),
    newAccountHost,
    empty,
    tableHost,
    pagerHost,
    formHost,
  );
  context.root.appendChild(section);

  /**
   * Load stores first, then the first accounts page.
   *
   * @returns {Promise<void>} resolves after both loads finish
   */
  async function initialLoad() {
    await loadStores();
    await loadAccounts();
  }

  void initialLoad();
  return () => {
    requestSequence += 1;
    clear(context.root);
  };
}
