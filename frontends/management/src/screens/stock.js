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
import { exactText, formatUtcInstant, parseUtcWallTime } from "../format.js";
import {
  allowedMovementTypes,
  allowedPools,
  allowedStoreChoices,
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

const STOCK_HEADINGS = [
  "Product",
  "Unit",
  "Pool",
  "Store",
  "Current stock",
  "Last count",
  "Last event (UTC)",
  "Low",
  "Actions",
];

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
 * Mount the stock screen.
 *
 * @param {{ root: HTMLElement }} context screen context
 * @returns {() => void} cleanup callback
 */
export function mount(context) {
  const profile = getSessionProfile();
  const role = profile && typeof profile.role === "string" ? profile.role : null;

  const section = el("section", { className: "stock-screen" });
  const heading = el("h2", { text: "Stock" });
  const alertRegion = createAlert();
  const retryHost = el("div", { className: "actions" });
  const statusRegion = el("p", {
    className: "status",
    data: { status: "" },
    hidden: true,
  });
  const loading = createLoading();
  const empty = createEmpty();
  const tableHost = el("div");
  const pagerHost = el("div", { className: "pager-host" });
  const recordHost = el("div", { className: "actions", data: { recordActions: "" } });
  const formHost = el("div", { className: "form-panel", hidden: true });
  const filtersHost = el("div", { className: "filters" });

  const stockListView = button("Stock list", {
    onClick: () => {
      switchView("list");
    },
  });
  const lowStockView = button("Low stock", {
    onClick: () => {
      switchView("low");
    },
  });
  const viewControls = el("div", { className: "view-controls" }, [
    stockListView,
    lowStockView,
  ]);

  const storeFilter = selectField(
    "store",
    "Store",
    [{ value: "", label: "All stores" }],
    { id: "filter-store" },
  );
  const poolFilter = selectField(
    "pool",
    "Pool",
    [
      { value: "", label: "All pools" },
      { value: "BRANCH", label: "BRANCH" },
      { value: "ONLINE", label: "ONLINE" },
    ],
    { id: "filter-pool" },
  );
  const productFilter = selectField(
    "product",
    "Product",
    [{ value: "", label: "All products" }],
    { id: "filter-product" },
  );
  const applyFilters = button("Apply filters", {
    onClick: () => {
      selectedStore = storeFilter.control.value;
      if (view === "list") {
        selectedPool = poolFilter.control.value;
        selectedProduct = productFilter.control.value;
      }
      page = 1;
      closeForm();
      void loadStock();
    },
  });
  filtersHost.append(
    storeFilter.container,
    poolFilter.container,
    productFilter.container,
    applyFilters,
  );

  let view = "list";
  let page = 1;
  let selectedStore = "";
  let selectedPool = "";
  let selectedProduct = "";
  /** @type {Array<Record<string, unknown>>} */
  let stores = [];
  /** @type {Array<Record<string, unknown>>} */
  let products = [];
  /** @type {Array<Record<string, unknown>>} */
  let rows = [];
  let requestSequence = 0;
  let storesLoaded = false;
  let productsLoaded = false;
  let storesLoad = null;
  let productsLoad = null;

  /**
   * Show only the filters and button styles for the active view.
   *
   * @returns {void}
   */
  function syncViewControls() {
    const isList = view === "list";
    poolFilter.container.hidden = !isList;
    productFilter.container.hidden = !isList;
    stockListView.className = isList ? "btn btn-secondary" : "btn";
    lowStockView.className = isList ? "btn" : "btn btn-secondary";
  }

  /**
   * Switch between the stock list and low stock views.
   *
   * @param {string} next view name, either list or low
   * @returns {void}
   */
  function switchView(next) {
    view = next;
    page = 1;
    closeForm();
    syncViewControls();
    void loadStock();
  }

  /**
   * Close the open movement or count form.
   *
   * @returns {void}
   */
  function closeForm() {
    clear(formHost);
    formHost.hidden = true;
  }

  /**
   * Render the stock table from the current rows.
   *
   * @returns {void}
   */
  function renderTable() {
    clear(tableHost);
    const tableRows = rows.map((row) => {
      const actions = el("div", { className: "actions", data: { rowActions: "" } });
      actions.appendChild(
        el("a", {
          href: `#/stock/${encodeURIComponent(String(row.id))}/history`,
          text: "History",
        }),
      );
      const movementControl = writeControl(role, "stock.record", () =>
        button("Record movement", {
          onClick: () => {
            void openMovementForm(row);
          },
        }),
      );
      if (movementControl) {
        actions.appendChild(movementControl);
      }
      const countControl = writeControl(role, "stock.record", () =>
        button("Record count", {
          onClick: () => {
            void openCountForm(row);
          },
        }),
      );
      if (countControl) {
        actions.appendChild(countControl);
      }
      const storeText =
        row.pool === "ONLINE" ? "" : exactText(row.store_name);
      return [
        exactText(row.product_name),
        exactText(row.unit),
        exactText(row.pool),
        storeText,
        exactText(row.current_stock),
        exactText(row.last_count),
        formatUtcInstant(row.last_event_at),
        row.is_low === true ? "Low" : "",
        actions,
      ];
    });
    tableHost.appendChild(table(STOCK_HEADINGS, tableRows));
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
            void loadStock();
          },
        }),
      );
      return;
    }
    if (result.retryable) {
      retryHost.appendChild(
        retryButton(() => {
          void loadStock();
        }),
      );
    }
  }

  /**
   * Load one page of the active view with the selected filters.
   *
   * @returns {Promise<void>} resolves after the response is rendered
   */
  async function loadStock() {
    const sequence = (requestSequence += 1);
    const isLow = view === "low";
    clearAlert(alertRegion);
    clear(retryHost);
    clear(pagerHost);
    clear(tableHost);
    setEmpty(empty, false);
    statusRegion.hidden = true;
    setLoading(loading, true);
    try {
      const query = { page };
      if (selectedStore !== "") {
        query.store = selectedStore;
      }
      let data;
      if (isLow) {
        data = await apiRequest("/api/stock/low/", { query });
      } else {
        if (selectedPool !== "") {
          query.pool = selectedPool;
        }
        if (selectedProduct !== "") {
          query.product = selectedProduct;
        }
        data = await apiRequest("/api/stock/", { query });
      }
      if (sequence !== requestSequence) {
        return;
      }
      rows = Array.isArray(data.results) ? data.results : [];
      const total = Number(data.count ?? 0);
      if (rows.length === 0 && page > 1 && total > 0) {
        page -= 1;
        void loadStock();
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
                void loadStock();
              }
            },
            onNext: () => {
              if (page < totalPages) {
                page += 1;
                void loadStock();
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
   * Load the bounded store selector page once and fill the store filter.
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
   * Load the bounded product selector page once and fill the product filter.
   *
   * @returns {Promise<void>} resolves after the product page is loaded
   */
  async function loadProducts() {
    try {
      const data = await apiRequest("/api/products/", {
        query: { page_size: 100 },
      });
      products = (Array.isArray(data.results) ? data.results : []).filter(
        (product) =>
          product &&
          typeof product.id === "string" &&
          typeof product.name === "string",
      );
    } catch {
      products = [];
    }
    const choices = [{ value: "", label: "All products" }];
    for (const product of products) {
      choices.push({ value: String(product.id), label: String(product.name) });
    }
    setSelectOptions(productFilter.control, choices);
    productFilter.control.value = selectedProduct;
    productsLoaded = true;
  }

  /**
   * Ensure the bounded store selector page has loaded.
   *
   * @returns {Promise<void>} resolves after the store page is loaded
   */
  function ensureStoresLoaded() {
    if (storesLoaded) {
      return Promise.resolve();
    }
    if (storesLoad === null) {
      storesLoad = loadStores();
    }
    return storesLoad;
  }

  /**
   * Ensure the bounded product selector page has loaded.
   *
   * @returns {Promise<void>} resolves after the product page is loaded
   */
  function ensureProductsLoaded() {
    if (productsLoaded) {
      return Promise.resolve();
    }
    if (productsLoad === null) {
      productsLoad = loadProducts();
    }
    return productsLoad;
  }

  /**
   * Build the product select choices from the loaded bounded page.
   *
   * @returns {Array<{ value: string, label: string }>} product choices
   */
  function productChoices() {
    if (products.length === 0) {
      return [{ value: "", label: "No products available" }];
    }
    return products.map((product) => ({
      value: String(product.id),
      label: String(product.name),
    }));
  }

  /**
   * Build the store select choices from the loaded bounded page.
   *
   * @returns {Array<{ value: string, label: string }>} store choices
   */
  function storeChoices() {
    if (stores.length === 0) {
      return [{ value: "", label: "No stores available" }];
    }
    return stores.map((store) => ({
      value: String(store.id),
      label: String(store.name),
    }));
  }

  /**
   * Build the pool select choices for the actor role.
   *
   * @returns {Array<{ value: string, label: string }>} pool choices
   */
  function poolChoices() {
    const pools = allowedPools(role);
    if (pools.length === 0) {
      return [{ value: "", label: "No pools" }];
    }
    return pools.map((pool) => ({ value: pool, label: pool }));
  }

  /**
   * Build the movement type select choices for one pool and role.
   *
   * @param {string} pool selected pool value
   * @returns {Array<{ value: string, label: string }>} movement type choices
   */
  function typeChoices(pool) {
    const types = allowedMovementTypes(role, pool);
    if (types.length === 0) {
      return [{ value: "", label: "No types" }];
    }
    return types.map((type) => ({ value: type, label: type }));
  }

  /**
   * Apply one successful write response to the displayed view and show status.
   *
   * @param {unknown} data response body with a stock row
   * @param {string} message status text to show
   * @returns {Promise<void>} resolves after the view is updated
   */
  async function handleWriteSuccess(data, message) {
    closeForm();
    const stock =
      data && typeof data === "object" && !Array.isArray(data)
        ? /** @type {Record<string, unknown>} */ (data).stock
        : null;
    if (
      view !== "low" &&
      stock &&
      typeof stock === "object" &&
      typeof /** @type {Record<string, unknown>} */ (stock).id === "string"
    ) {
      const stockId = String(/** @type {Record<string, unknown>} */ (stock).id);
      const index = rows.findIndex((row) => String(row.id) === stockId);
      if (index !== -1) {
        rows[index] = /** @type {Record<string, unknown>} */ (stock);
        renderTable();
        statusRegion.textContent = message;
        statusRegion.hidden = false;
        return;
      }
    }
    await loadStock();
    statusRegion.textContent = message;
    statusRegion.hidden = false;
  }

  /**
   * Open the movement form, optionally prefilled from one stock row.
   *
   * @param {Record<string, unknown> | null} row stock row to prefill, or null
   * @returns {Promise<void>} resolves after the form opens
   */
  async function openMovementForm(row) {
    clear(formHost);
    clearAlert(alertRegion);
    clear(retryHost);
    statusRegion.hidden = true;
    await Promise.all([ensureStoresLoaded(), ensureProductsLoaded()]);
    const pools = allowedPools(role);
    const poolOptions = poolChoices();
    const selectedPoolValue =
      row && pools.includes(String(row.pool))
        ? String(row.pool)
        : (pools[0] ?? "");
    const productField = selectField("product", "Product", productChoices(), {
      value: row ? String(row.product_id) : "",
    });
    const poolField = selectField("pool", "Pool", poolOptions, {
      value: selectedPoolValue,
    });
    const storeField = selectField("store", "Store", storeChoices(), {
      value:
        row && row.store_id
          ? String(row.store_id)
          : selectedStore,
    });
    const typeField = selectField("type", "Type", typeChoices(selectedPoolValue));
    const quantityField = inputField("quantity", "Quantity");
    const noteField = inputField("note", "Note");
    const atField = inputField("at", "At (UTC)", { type: "datetime-local" });
    const fieldMap = {
      product: productField,
      pool: poolField,
      store: storeField,
      type: typeField,
      quantity: quantityField,
      note: noteField,
      at: atField,
    };

    /**
     * Sync the store visibility and type choices after a pool change.
     *
     * @returns {void}
     */
    function syncPool() {
      const pool = poolField.control.value;
      storeField.container.hidden = pool !== "BRANCH";
      setSelectOptions(typeField.control, typeChoices(pool));
    }
    storeField.container.hidden = poolField.control.value !== "BRANCH";
    poolField.control.addEventListener("change", syncPool);

    const submit = el("button", {
      type: "submit",
      text: "Record movement",
      className: "btn",
    });
    const cancel = button("Cancel", {
      onClick: () => {
        closeForm();
      },
    });

    /**
     * Submit the movement form against the movements route.
     *
     * @returns {Promise<void>} resolves after the response is handled
     */
    async function submitMovement() {
      clearAlert(alertRegion);
      clear(retryHost);
      statusRegion.hidden = true;
      for (const field of Object.values(fieldMap)) {
        setFieldError(field, "");
      }
      submit.disabled = true;
      try {
        const pool = poolField.control.value;
        const body = {
          product: productField.control.value,
          pool,
          type: typeField.control.value,
          quantity: quantityField.control.value,
          note: noteField.control.value,
        };
        if (pool === "BRANCH") {
          body.store = storeField.control.value;
        }
        const atText = atField.control.value;
        if (atText !== "") {
          const instant = parseUtcWallTime(atText);
          if (instant !== null) {
            body.at = instant;
          }
        }
        const data = await apiRequest("/api/stock/movements/", {
          method: "POST",
          body,
        });
        await handleWriteSuccess(data, "Movement recorded.");
      } catch (error) {
        const result = applyFormError(alertRegion, error, fieldMap);
        if (result.retryable) {
          retryHost.appendChild(
            retryButton(() => {
              void submitMovement();
            }),
          );
        }
      } finally {
        submit.disabled = false;
      }
    }

    const form = el("form", {}, [
      el("h3", { text: "Record movement" }),
      productField.container,
      poolField.container,
      storeField.container,
      typeField.container,
      quantityField.container,
      noteField.container,
      atField.container,
      el("div", { className: "actions" }, [submit, cancel]),
    ]);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void submitMovement();
    });
    formHost.appendChild(form);
    formHost.hidden = false;
  }

  /**
   * Open the count form, optionally prefilled from one stock row.
   *
   * @param {Record<string, unknown> | null} row stock row to prefill, or null
   * @returns {Promise<void>} resolves after the form opens
   */
  async function openCountForm(row) {
    clear(formHost);
    clearAlert(alertRegion);
    clear(retryHost);
    statusRegion.hidden = true;
    await Promise.all([ensureStoresLoaded(), ensureProductsLoaded()]);
    const pools = allowedPools(role);
    const poolOptions = poolChoices();
    const selectedPoolValue =
      row && pools.includes(String(row.pool))
        ? String(row.pool)
        : (pools[0] ?? "");
    const productField = selectField("product", "Product", productChoices(), {
      value: row ? String(row.product_id) : "",
    });
    const poolField = selectField("pool", "Pool", poolOptions, {
      value: selectedPoolValue,
    });
    const storeField = selectField("store", "Store", storeChoices(), {
      value:
        row && row.store_id
          ? String(row.store_id)
          : selectedStore,
    });
    const countedField = inputField("counted", "Counted");
    const noteField = inputField("note", "Note");
    const atField = inputField("at", "At (UTC)", { type: "datetime-local" });
    const fieldMap = {
      product: productField,
      pool: poolField,
      store: storeField,
      counted: countedField,
      note: noteField,
      at: atField,
    };

    /**
     * Sync the store visibility after a pool change.
     *
     * @returns {void}
     */
    function syncPool() {
      storeField.container.hidden = poolField.control.value !== "BRANCH";
    }
    storeField.container.hidden = poolField.control.value !== "BRANCH";
    poolField.control.addEventListener("change", syncPool);

    const submit = el("button", {
      type: "submit",
      text: "Record count",
      className: "btn",
    });
    const cancel = button("Cancel", {
      onClick: () => {
        closeForm();
      },
    });

    /**
     * Submit the count form against the counts route.
     *
     * @returns {Promise<void>} resolves after the response is handled
     */
    async function submitCount() {
      clearAlert(alertRegion);
      clear(retryHost);
      statusRegion.hidden = true;
      for (const field of Object.values(fieldMap)) {
        setFieldError(field, "");
      }
      submit.disabled = true;
      try {
        const pool = poolField.control.value;
        const body = {
          product: productField.control.value,
          pool,
          counted: countedField.control.value,
          note: noteField.control.value,
        };
        if (pool === "BRANCH") {
          body.store = storeField.control.value;
        }
        const atText = atField.control.value;
        if (atText !== "") {
          const instant = parseUtcWallTime(atText);
          if (instant !== null) {
            body.at = instant;
          }
        }
        const data = await apiRequest("/api/stock/counts/", {
          method: "POST",
          body,
        });
        await handleWriteSuccess(data, "Count recorded.");
      } catch (error) {
        const result = applyFormError(alertRegion, error, fieldMap);
        if (result.retryable) {
          retryHost.appendChild(
            retryButton(() => {
              void submitCount();
            }),
          );
        }
      } finally {
        submit.disabled = false;
      }
    }

    const form = el("form", {}, [
      el("h3", { text: "Record count" }),
      productField.container,
      poolField.container,
      storeField.container,
      countedField.container,
      noteField.container,
      atField.container,
      el("div", { className: "actions" }, [submit, cancel]),
    ]);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void submitCount();
    });
    formHost.appendChild(form);
    formHost.hidden = false;
  }

  const movementOpener = writeControl(role, "stock.record", () =>
    button("Record movement", {
      onClick: () => {
        void openMovementForm(null);
      },
    }),
  );
  if (movementOpener) {
    recordHost.appendChild(movementOpener);
  }
  const countOpener = writeControl(role, "stock.record", () =>
    button("Record count", {
      onClick: () => {
        void openCountForm(null);
      },
    }),
  );
  if (countOpener) {
    recordHost.appendChild(countOpener);
  }

  syncViewControls();
  section.append(
    heading,
    alertRegion,
    retryHost,
    statusRegion,
    loading,
    viewControls,
    filtersHost,
    recordHost,
    empty,
    tableHost,
    pagerHost,
    formHost,
  );
  context.root.appendChild(section);

  /**
   * Load the bounded selector pages and then the first stock page.
   *
   * @returns {Promise<void>} resolves after all loads finish
   */
  async function initialLoad() {
    await Promise.all([ensureStoresLoaded(), ensureProductsLoaded()]);
    await loadStock();
  }

  void initialLoad();
  return () => {
    requestSequence += 1;
    clear(context.root);
  };
}
