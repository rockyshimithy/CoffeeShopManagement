import { apiRequest, isNotFoundError, pageCount } from "../api.js";
import {
  button,
  clear,
  el,
  inputField,
  selectField,
  setFieldError,
  table,
} from "../dom.js";
import { exactText } from "../format.js";
import {
  allowedStoreChoices,
  availableAccountChoices,
  writeControl,
} from "../permissions.js";
import {
  applyFormError,
  applyRequestError,
  clearAlert,
  createAlert,
  createEmpty,
  createLoading,
  createPager,
  retryButton,
  setEmpty,
  setLoading,
} from "../ui.js";
import { getSessionProfile } from "../session.js";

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
 * Mount the employees screen.
 *
 * @param {{ root: HTMLElement }} context screen context
 * @returns {() => void} cleanup callback
 */
export function mount(context) {
  const profile = getSessionProfile();
  const role = profile && typeof profile.role === "string" ? profile.role : null;

  const section = el("section", { className: "employees-screen" });
  const heading = el("h2", { text: "Employees" });
  const alertRegion = createAlert();
  const retryHost = el("div", { className: "actions" });
  const loading = createLoading();
  const empty = createEmpty();
  const tableHost = el("div");
  const pagerHost = el("div", { className: "pager-host" });
  const newEmployeeHost = el("div", { className: "actions" });
  const formHost = el("div", { className: "form-panel", hidden: true });

  const storeFilter = selectField(
    "store",
    "Store",
    [{ value: "", label: "All stores" }],
    { id: "filter-store" },
  );
  const applyFilters = button("Apply filters", {
    onClick: () => {
      selectedStore = storeFilter.control.value;
      page = 1;
      closeForm();
      void loadEmployees();
    },
  });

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
            void loadEmployees();
          },
        }),
      );
      return;
    }
    if (result.retryable) {
      retryHost.appendChild(
        retryButton(() => {
          void loadEmployees();
        }),
      );
    }
  }

  /**
   * Render the employees table from the current rows.
   *
   * @returns {void}
   */
  function renderTable() {
    clear(tableHost);
    const hasEmail = rows.some((row) => typeof row.user_email === "string");
    const headings = hasEmail
      ? ["Name", "Email", "Hire date", "Actions"]
      : ["Name", "Hire date", "Actions"];
    const tableRows = rows.map((employee) => {
      const actions = el("div", { className: "actions" });
      const editControl = writeControl(role, "employee.change", () =>
        button("Edit", {
          onClick: () => {
            openEditForm(employee);
          },
        }),
      );
      if (editControl) {
        actions.appendChild(editControl);
      }
      const cells = [
        exactText(employee.user_name),
        ...(hasEmail ? [exactText(employee.user_email)] : []),
        exactText(employee.hire_date),
        actions.childNodes.length > 0 ? actions : "",
      ];
      return cells;
    });
    tableHost.appendChild(table(headings, tableRows));
  }

  /**
   * Load one page of employees for the selected store.
   *
   * @returns {Promise<void>} resolves after the response is rendered
   */
  async function loadEmployees() {
    const sequence = (requestSequence += 1);
    clearAlert(alertRegion);
    clear(retryHost);
    clear(pagerHost);
    clear(tableHost);
    setEmpty(empty, false);
    setLoading(loading, true);
    try {
      const query = { page };
      if (selectedStore !== "") {
        query.store = selectedStore;
      }
      const data = await apiRequest("/api/employees/", { query });
      if (sequence !== requestSequence) {
        return;
      }
      rows = Array.isArray(data.results) ? data.results : [];
      const total = Number(data.count ?? 0);
      if (rows.length === 0 && page > 1 && total > 0) {
        page -= 1;
        void loadEmployees();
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
                void loadEmployees();
              }
            },
            onNext: () => {
              if (page < totalPages) {
                page += 1;
                void loadEmployees();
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
   * Open the add employee form with unlinked account choices.
   *
   * @returns {Promise<void>} resolves after the account page loads and the form opens
   */
  async function openCreateForm() {
    clear(formHost);
    clearAlert(alertRegion);
    clear(retryHost);
    let accounts = [];
    try {
      const data = await apiRequest("/api/accounts/", {
        query: { page_size: 100 },
      });
      accounts = availableAccountChoices(
        Array.isArray(data.results) ? data.results : [],
        rows,
      );
    } catch (error) {
      applyRequestError(alertRegion, error);
      return;
    }
    const accountField = selectField(
      "user_id",
      "Account",
      accounts.length === 0
        ? [{ value: "", label: "No unlinked accounts" }]
        : accounts.map((account) => ({
            value: String(account.id),
            label: String(account.email),
          })),
    );
    const hireField = inputField("hire_date", "Hire date", { type: "date" });
    const submit = el("button", {
      type: "submit",
      text: "Add employee",
      className: "btn",
    });
    const cancel = button("Cancel", {
      onClick: () => {
        closeForm();
      },
    });
    const fieldMap = {
      user_id: accountField,
      hire_date: hireField,
    };

    /**
     * Submit the add employee form against the employees route.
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
        await apiRequest("/api/employees/", {
          method: "POST",
          body: {
            user_id: accountField.control.value,
            hire_date: hireField.control.value,
          },
        });
        closeForm();
        await loadEmployees();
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
      el("h3", { text: "Add employee" }),
      accountField.container,
      hireField.container,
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
   * Open the edit hire date form for one employee row.
   *
   * @param {Record<string, unknown>} employee employee row being edited
   * @returns {void}
   */
  function openEditForm(employee) {
    clear(formHost);
    clearAlert(alertRegion);
    clear(retryHost);
    const hireField = inputField("hire_date", "Hire date", {
      type: "date",
      value: exactText(employee.hire_date),
    });
    const submit = el("button", {
      type: "submit",
      text: "Save employee",
      className: "btn",
    });
    const cancel = button("Cancel", {
      onClick: () => {
        closeForm();
      },
    });
    const fieldMap = { hire_date: hireField };

    /**
     * Submit the edit employee form against the employee detail route.
     *
     * @returns {Promise<void>} resolves after the response is handled
     */
    async function submitEdit() {
      clearAlert(alertRegion);
      clear(retryHost);
      setFieldError(hireField, "");
      submit.disabled = true;
      try {
        await apiRequest(`/api/employees/${employee.id}/`, {
          method: "PATCH",
          body: { hire_date: hireField.control.value },
        });
        closeForm();
        await loadEmployees();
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
      el("h3", { text: "Edit employee" }),
      el("p", { text: exactText(employee.user_name) }),
      hireField.container,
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
   * Ensure stores are loaded before opening the add employee form.
   *
   * @returns {Promise<void>} resolves after the form opens
   */
  async function handleAddEmployee() {
    if (!storesLoaded) {
      await loadStores();
    }
    await openCreateForm();
  }

  const addButton = writeControl(role, "employee.create", () =>
    button("Add employee", {
      onClick: () => {
        void handleAddEmployee();
      },
    }),
  );
  if (addButton) {
    newEmployeeHost.appendChild(addButton);
  }
  section.append(
    heading,
    alertRegion,
    retryHost,
    loading,
    el("div", { className: "filters" }, [
      storeFilter.container,
      applyFilters,
    ]),
    newEmployeeHost,
    empty,
    tableHost,
    pagerHost,
    formHost,
  );
  context.root.appendChild(section);

  /**
   * Load stores first, then the first employees page.
   *
   * @returns {Promise<void>} resolves after both loads finish
   */
  async function initialLoad() {
    await loadStores();
    await loadEmployees();
  }

  void initialLoad();
  return () => {
    requestSequence += 1;
    clear(context.root);
  };
}
