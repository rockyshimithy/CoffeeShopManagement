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
import {
  exactText,
  formatUtcInstant,
  formatUtcWallTime,
  parseUtcWallTime,
  utcWeekWindow,
} from "../format.js";
import {
  allowedEmployeeChoices,
  allowedStoreChoices,
  writeControl,
} from "../permissions.js";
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
 * Mount the shifts screen.
 *
 * @param {{ root: HTMLElement }} context screen context
 * @returns {() => void} cleanup callback
 */
export function mount(context) {
  const profile = getSessionProfile();
  const role = profile && typeof profile.role === "string" ? profile.role : null;

  const section = el("section", { className: "shifts-screen" });
  const heading = el("h2", { text: "Shifts" });
  const alertRegion = createAlert();
  const retryHost = el("div", { className: "actions" });
  const loading = createLoading();
  const empty = createEmpty();
  const weekRange = el("p", { className: "week-range", data: { weekRange: "" } });
  const tableHost = el("div");
  const pagerHost = el("div", { className: "pager-host" });
  const formHost = el("div", { className: "form-panel", hidden: true });
  const newShiftHost = el("div", { className: "actions" });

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
      void loadShifts();
    },
  });
  const previousWeek = button("Previous week", {
    onClick: () => {
      shiftWeek(-1);
    },
  });
  const thisWeek = button("This week", {
    onClick: () => {
      week = utcWeekWindow();
      updateWeekText();
      page = 1;
      closeForm();
      void loadShifts();
    },
  });
  const nextWeek = button("Next week", {
    onClick: () => {
      shiftWeek(1);
    },
  });

  let week = utcWeekWindow();
  let page = 1;
  let selectedStore = "";
  /** @type {Array<Record<string, unknown>>} */
  let stores = [];
  /** @type {Array<Record<string, unknown>>} */
  let shifts = [];
  let requestSequence = 0;
  let employeeLoadSequence = 0;
  let storesLoaded = false;

  /**
   * Update the visible week range text.
   *
   * @returns {void}
   */
  function updateWeekText() {
    weekRange.textContent = `${week.from} to ${week.to}`;
  }

  /**
   * Move the visible week window by a number of weeks.
   *
   * @param {number} direction -1 for previous week, 1 for next week
   * @returns {void}
   */
  function shiftWeek(direction) {
    const step = 7 * 24 * 60 * 60 * 1000 * direction;
    week = {
      from: new Date(Date.parse(week.from) + step).toISOString(),
      to: new Date(Date.parse(week.to) + step).toISOString(),
    };
    updateWeekText();
    page = 1;
    closeForm();
    void loadShifts();
  }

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
   * Render the schedule table from the current shift rows.
   *
   * @returns {void}
   */
  function renderTable() {
    clear(tableHost);
    const rows = shifts.map((shift) => {
      const actions = el("div", { className: "actions" });
      const editControl = writeControl(role, "shift.change", () =>
        button("Edit", {
          onClick: () => {
            openEditForm(shift);
          },
        }),
      );
      if (editControl) {
        actions.appendChild(editControl);
      }
      const deleteControl = writeControl(role, "shift.delete", () =>
        button("Delete", {
          onClick: () => {
            void requestDelete(shift);
          },
        }),
      );
      if (deleteControl) {
        actions.appendChild(deleteControl);
      }
      return [
        exactText(shift.employee_name),
        exactText(shift.store_name),
        formatUtcInstant(shift.starts_at),
        formatUtcInstant(shift.ends_at),
        actions.childNodes.length > 0 ? actions : "",
      ];
    });
    tableHost.appendChild(
      table(["Employee", "Store", "Start (UTC)", "End (UTC)", "Actions"], rows),
    );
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
            void loadShifts();
          },
        }),
      );
      return;
    }
    if (result.retryable) {
      retryHost.appendChild(
        retryButton(() => {
          void loadShifts();
        }),
      );
    }
  }

  /**
   * Load one page of shifts for the current filters and week window.
   *
   * @returns {Promise<void>} resolves after the response is rendered
   */
  async function loadShifts() {
    const sequence = (requestSequence += 1);
    clearAlert(alertRegion);
    clear(retryHost);
    clear(pagerHost);
    clear(tableHost);
    setEmpty(empty, false);
    setLoading(loading, true);
    try {
      const query = { from: week.from, to: week.to, page };
      if (selectedStore !== "") {
        query.store = selectedStore;
      }
      const data = await apiRequest("/api/shifts/", { query });
      if (sequence !== requestSequence) {
        return;
      }
      shifts = Array.isArray(data.results) ? data.results : [];
      const total = Number(data.count ?? 0);
      if (shifts.length === 0 && page > 1 && total > 0) {
        page -= 1;
        void loadShifts();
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
                void loadShifts();
              }
            },
            onNext: () => {
              if (page < totalPages) {
                page += 1;
                void loadShifts();
              }
            },
          }),
        );
      }
    } catch (error) {
      if (sequence !== requestSequence) {
        return;
      }
      shifts = [];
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
   * Load employee choices for a selected store in the create form.
   *
   * @param {HTMLSelectElement} control employee select control
   * @param {string} storeId selected store id
   * @returns {Promise<void>} resolves after the response is applied
   */
  async function loadEmployees(control, storeId) {
    const sequence = (employeeLoadSequence += 1);
    setSelectOptions(control, [{ value: "", label: "Loading employees..." }]);
    if (storeId === "") {
      setSelectOptions(control, [
        { value: "", label: "Select a store first" },
      ]);
      return;
    }
    try {
      const data = await apiRequest("/api/employees/", {
        query: { store: storeId, page_size: 100 },
      });
      if (sequence !== employeeLoadSequence) {
        return;
      }
      const employees = allowedEmployeeChoices(
        Array.isArray(data.results) ? data.results : [],
      );
      setSelectOptions(
        control,
        employees.length === 0
          ? [{ value: "", label: "No employees in this store" }]
          : employees.map((employee) => ({
              value: String(employee.id),
              label: String(employee.user_name),
            })),
      );
    } catch (error) {
      if (sequence !== employeeLoadSequence) {
        return;
      }
      setSelectOptions(control, [
        { value: "", label: "Could not load employees" },
      ]);
      applyRequestError(alertRegion, error);
    }
  }

  /**
   * Open the create shift form.
   *
   * @returns {void}
   */
  function openCreateForm() {
    clear(formHost);
    clearAlert(alertRegion);
    clear(retryHost);
    const storeField = selectField(
      "store_id",
      "Store",
      stores.length === 0
        ? [{ value: "", label: "No stores available" }]
        : stores.map((store) => ({
            value: String(store.id),
            label: String(store.name),
          })),
    );
    const employeeField = selectField("employee_id", "Employee", [
      { value: "", label: "Select a store first" },
    ]);
    const startField = inputField("starts_at", "Start (UTC)", {
      type: "datetime-local",
    });
    const endField = inputField("ends_at", "End (UTC)", {
      type: "datetime-local",
    });
    const submit = el("button", {
      type: "submit",
      text: "Create shift",
      className: "btn",
    });
    const cancel = button("Cancel", {
      onClick: () => {
        closeForm();
      },
    });
    const fieldMap = {
      store_id: storeField,
      employee_id: employeeField,
      starts_at: startField,
      ends_at: endField,
    };

    /**
     * Submit the create shift form against the shifts route.
     *
     * @returns {Promise<void>} resolves after the response is handled
     */
    async function submitCreate() {
      clearAlert(alertRegion);
      clear(retryHost);
      for (const field of Object.values(fieldMap)) {
        setFieldError(field, "");
      }
      const startsAt = parseUtcWallTime(startField.control.value);
      const endsAt = parseUtcWallTime(endField.control.value);
      let invalid = false;
      if (startsAt === null) {
        setFieldError(startField, "Enter a valid UTC date and time.");
        invalid = true;
      }
      if (endsAt === null) {
        setFieldError(endField, "Enter a valid UTC date and time.");
        invalid = true;
      }
      if (invalid) {
        return;
      }
      submit.disabled = true;
      try {
        await apiRequest("/api/shifts/", {
          method: "POST",
          body: {
            employee_id: employeeField.control.value,
            store_id: storeField.control.value,
            starts_at: startsAt,
            ends_at: endsAt,
          },
        });
        closeForm();
        await loadShifts();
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

    storeField.control.addEventListener("change", () => {
      void loadEmployees(employeeField.control, storeField.control.value);
    });
    if (stores.length > 0) {
      storeField.control.value = String(stores[0].id);
      void loadEmployees(employeeField.control, storeField.control.value);
    }
    const form = el("form", {}, [
      el("h3", { text: "New shift" }),
      storeField.container,
      employeeField.container,
      startField.container,
      endField.container,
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
   * Open the edit shift form for one row with read-only employee and store.
   *
   * @param {Record<string, unknown>} shift shift row being edited
   * @returns {void}
   */
  function openEditForm(shift) {
    clear(formHost);
    clearAlert(alertRegion);
    clear(retryHost);
    const summary = el("p", {
      text: `Employee: ${exactText(shift.employee_name)} | Store: ${exactText(shift.store_name)}`,
      data: { editSummary: "" },
    });
    const startField = inputField("starts_at", "Start (UTC)", {
      type: "datetime-local",
      value: formatUtcWallTime(shift.starts_at),
    });
    const endField = inputField("ends_at", "End (UTC)", {
      type: "datetime-local",
      value: formatUtcWallTime(shift.ends_at),
    });
    const submit = el("button", {
      type: "submit",
      text: "Save shift",
      className: "btn",
    });
    const cancel = button("Cancel", {
      onClick: () => {
        closeForm();
      },
    });
    const fieldMap = {
      starts_at: startField,
      ends_at: endField,
    };

    /**
     * Submit the edit shift form against the shift detail route.
     *
     * @returns {Promise<void>} resolves after the response is handled
     */
    async function submitEdit() {
      clearAlert(alertRegion);
      clear(retryHost);
      for (const field of Object.values(fieldMap)) {
        setFieldError(field, "");
      }
      const startsAt = parseUtcWallTime(startField.control.value);
      const endsAt = parseUtcWallTime(endField.control.value);
      let invalid = false;
      if (startsAt === null) {
        setFieldError(startField, "Enter a valid UTC date and time.");
        invalid = true;
      }
      if (endsAt === null) {
        setFieldError(endField, "Enter a valid UTC date and time.");
        invalid = true;
      }
      if (invalid) {
        return;
      }
      submit.disabled = true;
      try {
        await apiRequest(`/api/shifts/${shift.id}/`, {
          method: "PATCH",
          body: { starts_at: startsAt, ends_at: endsAt },
        });
        closeForm();
        await loadShifts();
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
      el("h3", { text: "Edit shift" }),
      summary,
      startField.container,
      endField.container,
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
   * Send one confirmed delete request and reload the schedule.
   *
   * @param {Record<string, unknown>} shift shift row to delete
   * @returns {Promise<void>} resolves after the response is handled
   */
  async function sendDelete(shift) {
    clearAlert(alertRegion);
    clear(retryHost);
    try {
      await apiRequest(`/api/shifts/${shift.id}/`, { method: "DELETE" });
      if (shifts.length === 1 && page > 1) {
        page -= 1;
      }
      closeForm();
      await loadShifts();
    } catch (error) {
      const result = applyRequestError(alertRegion, error);
      if (result.retryable) {
        retryHost.appendChild(
          retryButton(() => {
            void sendDelete(shift);
          }),
        );
      }
    }
  }

  /**
   * Ask for confirmation naming the record, then delete the shift.
   *
   * @param {Record<string, unknown>} shift shift row to delete
   * @returns {Promise<void>} resolves after the confirmation or delete
   */
  async function requestDelete(shift) {
    const confirmed = confirmAction(
      `Delete shift for ${exactText(shift.employee_name)} at ${formatUtcInstant(shift.starts_at)}?`,
    );
    if (!confirmed) {
      return;
    }
    await sendDelete(shift);
  }

  /**
   * Ensure stores are loaded before opening the create shift form.
   *
   * @returns {Promise<void>} resolves after the form opens
   */
  async function handleNewShift() {
    if (!storesLoaded) {
      await loadStores();
    }
    openCreateForm();
  }

  updateWeekText();
  const newShiftButton = writeControl(role, "shift.create", () =>
    button("New shift", {
      onClick: () => {
        void handleNewShift();
      },
    }),
  );
  if (newShiftButton) {
    newShiftHost.appendChild(newShiftButton);
  }
  section.append(
    heading,
    alertRegion,
    retryHost,
    loading,
    el("div", { className: "week-controls" }, [
      previousWeek,
      thisWeek,
      nextWeek,
      weekRange,
    ]),
    el("div", { className: "filters" }, [
      storeFilter.container,
      applyFilters,
    ]),
    newShiftHost,
    empty,
    tableHost,
    pagerHost,
    formHost,
  );
  context.root.appendChild(section);

  /**
   * Load stores first, then the first shifts page.
   *
   * @returns {Promise<void>} resolves after both loads finish
   */
  async function initialLoad() {
    await loadStores();
    await loadShifts();
  }

  void initialLoad();
  return () => {
    requestSequence += 1;
    employeeLoadSequence += 1;
    clear(context.root);
  };
}
