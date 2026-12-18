import { apiRequest, isNotFoundError, pageCount } from "../api.js";
import { button, clear, el, inputField, setFieldError, table } from "../dom.js";
import { exactText } from "../format.js";
import { writeControl } from "../permissions.js";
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
 * Mount the stores screen.
 *
 * @param {{ root: HTMLElement }} context screen context
 * @returns {() => void} cleanup callback
 */
export function mount(context) {
  const profile = getSessionProfile();
  const role = profile && typeof profile.role === "string" ? profile.role : null;

  const section = el("section", { className: "stores-screen" });
  const heading = el("h2", { text: "Stores" });
  const alertRegion = createAlert();
  const retryHost = el("div", { className: "actions" });
  const loading = createLoading();
  const empty = createEmpty();
  const tableHost = el("div");
  const pagerHost = el("div", { className: "pager-host" });
  const newStoreHost = el("div", { className: "actions" });
  const formHost = el("div", { className: "form-panel", hidden: true });

  const nameFilter = inputField("name", "Name", { id: "filter-name" });
  const applyFilters = button("Apply filters", {
    onClick: () => {
      selectedName = nameFilter.control.value.trim();
      page = 1;
      closeForm();
      void loadStores();
    },
  });

  let selectedName = "";
  let page = 1;
  /** @type {Array<Record<string, unknown>>} */
  let rows = [];
  let requestSequence = 0;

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
            void loadStores();
          },
        }),
      );
      return;
    }
    if (result.retryable) {
      retryHost.appendChild(
        retryButton(() => {
          void loadStores();
        }),
      );
    }
  }

  /**
   * Render the stores table from the current rows.
   *
   * @returns {void}
   */
  function renderTable() {
    clear(tableHost);
    const tableRows = rows.map((store) => {
      const actions = el("div", { className: "actions" });
      const editControl = writeControl(role, "store.change", () =>
        button("Edit", {
          onClick: () => {
            openStoreForm(store);
          },
        }),
      );
      if (editControl) {
        actions.appendChild(editControl);
      }
      const deleteControl = writeControl(role, "store.delete", () =>
        button("Delete", {
          onClick: () => {
            void requestDelete(store);
          },
        }),
      );
      if (deleteControl) {
        actions.appendChild(deleteControl);
      }
      return [
        exactText(store.name),
        exactText(store.address),
        exactText(store.postal_code),
        actions.childNodes.length > 0 ? actions : "",
      ];
    });
    tableHost.appendChild(
      table(["Name", "Address", "Postal code", "Actions"], tableRows),
    );
  }

  /**
   * Load one page of stores with the active name filter.
   *
   * @returns {Promise<void>} resolves after the response is rendered
   */
  async function loadStores() {
    const sequence = (requestSequence += 1);
    clearAlert(alertRegion);
    clear(retryHost);
    clear(pagerHost);
    clear(tableHost);
    setEmpty(empty, false);
    setLoading(loading, true);
    try {
      const query = { page };
      if (selectedName !== "") {
        query.name = selectedName;
      }
      const data = await apiRequest("/api/stores/", { query });
      if (sequence !== requestSequence) {
        return;
      }
      rows = Array.isArray(data.results) ? data.results : [];
      const total = Number(data.count ?? 0);
      if (rows.length === 0 && page > 1 && total > 0) {
        page -= 1;
        void loadStores();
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
                void loadStores();
              }
            },
            onNext: () => {
              if (page < totalPages) {
                page += 1;
                void loadStores();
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
   * Open the create or edit store form.
   *
   * @param {Record<string, unknown> | null} store existing store for edit, or null for create
   * @returns {void}
   */
  function openStoreForm(store) {
    clear(formHost);
    clearAlert(alertRegion);
    clear(retryHost);
    const isEdit = store !== null;
    const nameField = inputField("name", "Name", {
      value: isEdit ? exactText(store.name) : "",
    });
    const addressField = inputField("address", "Address", {
      value: isEdit ? exactText(store.address) : "",
    });
    const postalField = inputField("postal_code", "Postal code", {
      value: isEdit ? exactText(store.postal_code) : "",
    });
    const submit = el("button", {
      type: "submit",
      text: isEdit ? "Save store" : "Create store",
      className: "btn",
    });
    const cancel = button("Cancel", {
      onClick: () => {
        closeForm();
      },
    });
    const fieldMap = {
      name: nameField,
      address: addressField,
      postal_code: postalField,
    };

    /**
     * Submit the create or edit store form against the stores route.
     *
     * @returns {Promise<void>} resolves after the response is handled
     */
    async function submitStore() {
      clearAlert(alertRegion);
      clear(retryHost);
      for (const field of Object.values(fieldMap)) {
        setFieldError(field, "");
      }
      submit.disabled = true;
      try {
        const body = {
          name: nameField.control.value,
          address: addressField.control.value,
          postal_code: postalField.control.value,
        };
        if (isEdit) {
          await apiRequest(`/api/stores/${store.id}/`, {
            method: "PATCH",
            body,
          });
        } else {
          await apiRequest("/api/stores/", { method: "POST", body });
        }
        closeForm();
        await loadStores();
      } catch (error) {
        const result = applyFormError(alertRegion, error, fieldMap);
        if (result.retryable) {
          retryHost.appendChild(
            retryButton(() => {
              void submitStore();
            }),
          );
        }
      } finally {
        submit.disabled = false;
      }
    }

    const form = el("form", {}, [
      el("h3", { text: isEdit ? "Edit store" : "New store" }),
      nameField.container,
      addressField.container,
      postalField.container,
      el("div", { className: "actions" }, [submit, cancel]),
    ]);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void submitStore();
    });
    formHost.appendChild(form);
    formHost.hidden = false;
  }

  /**
   * Send one confirmed delete request and reload the store list.
   *
   * @param {Record<string, unknown>} store store row to delete
   * @returns {Promise<void>} resolves after the response is handled
   */
  async function sendDelete(store) {
    clearAlert(alertRegion);
    clear(retryHost);
    try {
      await apiRequest(`/api/stores/${store.id}/`, { method: "DELETE" });
      if (rows.length === 1 && page > 1) {
        page -= 1;
      }
      closeForm();
      await loadStores();
    } catch (error) {
      const result = applyRequestError(alertRegion, error);
      if (result.retryable) {
        retryHost.appendChild(
          retryButton(() => {
            void sendDelete(store);
          }),
        );
      }
    }
  }

  /**
   * Ask for confirmation naming the store, then delete it.
   *
   * @param {Record<string, unknown>} store store row to delete
   * @returns {Promise<void>} resolves after the confirmation or delete
   */
  async function requestDelete(store) {
    const confirmed = confirmAction(`Delete store ${exactText(store.name)}?`);
    if (!confirmed) {
      return;
    }
    await sendDelete(store);
  }

  const newStoreButton = writeControl(role, "store.create", () =>
    button("New store", {
      onClick: () => {
        openStoreForm(null);
      },
    }),
  );
  if (newStoreButton) {
    newStoreHost.appendChild(newStoreButton);
  }
  section.append(
    heading,
    alertRegion,
    retryHost,
    loading,
    el("div", { className: "filters" }, [
      nameFilter.container,
      applyFilters,
    ]),
    newStoreHost,
    empty,
    tableHost,
    pagerHost,
    formHost,
  );
  context.root.appendChild(section);
  void loadStores();
  return () => {
    requestSequence += 1;
    clear(context.root);
  };
}
