import { apiRequest, isNotFoundError, pageCount } from "../api.js";
import { button, clear, el, selectField, table } from "../dom.js";
import { exactText, formatUtcInstant } from "../format.js";
import { allowedStoreChoices } from "../permissions.js";
import {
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

const ACTIVITY_HEADINGS = [
  "At (UTC)",
  "Product",
  "Kind",
  "Type",
  "Quantity",
  "Counted",
  "Store",
  "Pool",
  "By",
  "Note",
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
 * Mount the activity feed screen.
 *
 * @param {{ root: HTMLElement }} context screen context
 * @returns {() => void} cleanup callback
 */
export function mount(context) {
  const section = el("section", { className: "activity-screen" });
  const heading = el("h2", { text: "Activity" });
  const alertRegion = createAlert();
  const retryHost = el("div", { className: "actions" });
  const loading = createLoading();
  const empty = createEmpty();
  const tableHost = el("div");
  const pagerHost = el("div", { className: "pager-host" });

  const storeField = selectField(
    "store",
    "Store",
    [{ value: "", label: "All stores" }],
    { id: "filter-store" },
  );
  const productField = selectField(
    "product",
    "Product",
    [{ value: "", label: "All products" }],
    { id: "filter-product" },
  );
  const applyFilters = button("Apply filters", {
    onClick: () => {
      selectedStore = storeField.control.value;
      selectedProduct = productField.control.value;
      page = 1;
      void loadActivity();
    },
  });

  let selectedStore = "";
  let selectedProduct = "";
  let page = 1;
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
   * Render the activity table from the current rows.
   *
   * @returns {void}
   */
  function renderTable() {
    clear(tableHost);
    const tableRows = rows.map((event) => [
      formatUtcInstant(event.at),
      exactText(event.product_name),
      exactText(event.kind),
      exactText(event.type),
      exactText(event.quantity),
      exactText(event.counted),
      event.pool === "ONLINE" ? "" : exactText(event.store_name),
      exactText(event.pool),
      exactText(event.by_name),
      exactText(event.note),
    ]);
    tableHost.appendChild(table(ACTIVITY_HEADINGS, tableRows));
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
            void loadActivity();
          },
        }),
      );
      return;
    }
    if (result.retryable) {
      retryHost.appendChild(
        retryButton(() => {
          void loadActivity();
        }),
      );
    }
  }

  /**
   * Load one page of the activity feed with the active filters.
   *
   * @returns {Promise<void>} resolves after the response is rendered
   */
  async function loadActivity() {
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
      if (selectedProduct !== "") {
        query.product = selectedProduct;
      }
      const data = await apiRequest("/api/stock/activity/", { query });
      if (sequence !== requestSequence) {
        return;
      }
      rows = Array.isArray(data.results) ? data.results : [];
      const total = Number(data.count ?? 0);
      if (rows.length === 0 && page > 1 && total > 0) {
        page -= 1;
        void loadActivity();
        return;
      }
      renderTable();
      setEmpty(empty, total === 0);
      if (total > 0) {
        const totalPages = pageCount(total);
        pagerHost.appendChild(
          createPager({
            page,
            totalPages,
            onPrevious: () => {
              if (page > 1) {
                page -= 1;
                void loadActivity();
              }
            },
            onNext: () => {
              if (page < totalPages) {
                page += 1;
                void loadActivity();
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
    setSelectOptions(storeField.control, choices);
    storeField.control.value = selectedStore;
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
    setSelectOptions(productField.control, choices);
    productField.control.value = selectedProduct;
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

  section.append(
    heading,
    alertRegion,
    retryHost,
    loading,
    el("div", { className: "filters" }, [
      storeField.container,
      productField.container,
      applyFilters,
    ]),
    empty,
    tableHost,
    pagerHost,
  );
  context.root.appendChild(section);

  /**
   * Load the bounded selector pages and then the first activity page.
   *
   * @returns {Promise<void>} resolves after all loads finish
   */
  async function initialLoad() {
    await Promise.all([ensureStoresLoaded(), ensureProductsLoaded()]);
    await loadActivity();
  }

  void initialLoad();
  return () => {
    requestSequence += 1;
    clear(context.root);
  };
}
