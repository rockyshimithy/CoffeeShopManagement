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
  currentUtcDate,
  exactText,
  formatUtcInstant,
  utcDayBounds,
} from "../format.js";
import { allowedStoreChoices } from "../permissions.js";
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

const EVENT_HEADINGS = [
  "At (UTC)",
  "Product",
  "Unit",
  "Store",
  "Pool",
  "Quantity",
  "By",
  "Note",
];

const TOTAL_HEADINGS = ["Product", "Unit", "Total", "Events"];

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
 * Mount the waste report screen.
 *
 * @param {{ root: HTMLElement }} context screen context
 * @returns {() => void} cleanup callback
 */
export function mount(context) {
  const section = el("section", { className: "waste-screen" });
  const heading = el("h2", { text: "Waste report" });
  const alertRegion = createAlert();
  const retryHost = el("div", { className: "actions" });
  const loading = createLoading();
  const empty = createEmpty();
  const eventsHost = el("div", { data: { eventsTable: "" } });
  const totalsHost = el("div", { data: { totalsTable: "" } });
  const grandTotal = el("p", {
    className: "grand-total",
    data: { grandTotal: "" },
  });
  const pagerHost = el("div", { className: "pager-host" });

  const startField = inputField("start", "Start date (UTC)", {
    type: "date",
    value: currentUtcDate(),
    id: "waste-start",
  });
  const endField = inputField("end", "End date (UTC)", {
    type: "date",
    value: currentUtcDate(),
    id: "waste-end",
  });
  const storeField = selectField(
    "store",
    "Store",
    [{ value: "", label: "All stores" }],
    { id: "waste-store" },
  );
  const productField = selectField(
    "product",
    "Product",
    [{ value: "", label: "All products" }],
    { id: "waste-product" },
  );
  const runButton = button("Run report", {
    onClick: () => {
      selectedStore = storeField.control.value;
      selectedProduct = productField.control.value;
      page = 1;
      void loadReport();
    },
  });

  let selectedStore = "";
  let selectedProduct = "";
  let page = 1;
  /** @type {Array<Record<string, unknown>>} */
  let stores = [];
  /** @type {Array<Record<string, unknown>>} */
  let products = [];
  let requestSequence = 0;
  let storesLoaded = false;
  let productsLoaded = false;
  let storesLoad = null;
  let productsLoad = null;

  const fieldMap = {
    start: startField,
    end: endField,
  };

  /**
   * Render the waste events table from the current results.
   *
   * @param {Array<Record<string, unknown>>} results event rows
   * @returns {void}
   */
  function renderEvents(results) {
    clear(eventsHost);
    const rows = results.map((event) => [
      formatUtcInstant(event.at),
      exactText(event.product_name),
      exactText(event.unit),
      event.pool === "ONLINE" ? "" : exactText(event.store_name),
      exactText(event.pool),
      exactText(event.quantity),
      exactText(event.by_name),
      exactText(event.note),
    ]);
    eventsHost.appendChild(table(EVENT_HEADINGS, rows));
  }

  /**
   * Render the per item totals table.
   *
   * @param {Array<Record<string, unknown>>} totals total rows
   * @returns {void}
   */
  function renderTotals(totals) {
    clear(totalsHost);
    const rows = totals.map((item) => [
      exactText(item.product_name),
      exactText(item.unit),
      exactText(item.total),
      exactText(item.events),
    ]);
    totalsHost.appendChild(table(TOTAL_HEADINGS, rows));
  }

  /**
   * Load one page of the waste report for the chosen range and filters.
   *
   * @returns {Promise<void>} resolves after the response is rendered
   */
  async function loadReport() {
    const sequence = (requestSequence += 1);
    clearAlert(alertRegion);
    clear(retryHost);
    setFieldError(startField, "");
    setFieldError(endField, "");
    clear(eventsHost);
    clear(totalsHost);
    clear(pagerHost);
    grandTotal.textContent = "";
    setEmpty(empty, false);
    setLoading(loading, true);
    try {
      const start = utcDayBounds(startField.control.value).start;
      const end = utcDayBounds(endField.control.value).end;
      const query = { start, end, page };
      if (selectedStore !== "") {
        query.store = selectedStore;
      }
      if (selectedProduct !== "") {
        query.product = selectedProduct;
      }
      const data = await apiRequest("/api/stock/waste/", { query });
      if (sequence !== requestSequence) {
        return;
      }
      const results = Array.isArray(data.results) ? data.results : [];
      const totals = Array.isArray(data.totals) ? data.totals : [];
      const total = Number(data.count ?? 0);
      if (results.length === 0 && page > 1 && total > 0) {
        page -= 1;
        void loadReport();
        return;
      }
      renderEvents(results);
      renderTotals(totals);
      grandTotal.textContent = `Grand total: ${exactText(data.grand_total)}`;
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
                void loadReport();
              }
            },
            onNext: () => {
              if (page < totalPages) {
                page += 1;
                void loadReport();
              }
            },
          }),
        );
      }
    } catch (error) {
      if (sequence !== requestSequence) {
        return;
      }
      const result = applyFormError(alertRegion, error, fieldMap);
      if (isNotFoundError(error)) {
        clear(pagerHost);
        pagerHost.appendChild(
          button("First page", {
            onClick: () => {
              page = 1;
              void loadReport();
            },
          }),
        );
        return;
      }
      if (result.retryable) {
        retryHost.appendChild(
          retryButton(() => {
            void loadReport();
          }),
        );
      }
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
      startField.container,
      endField.container,
      storeField.container,
      productField.container,
      runButton,
    ]),
    empty,
    eventsHost,
    totalsHost,
    grandTotal,
    pagerHost,
  );
  context.root.appendChild(section);

  /**
   * Load the bounded selector pages and then the default report.
   *
   * @returns {Promise<void>} resolves after all loads finish
   */
  async function initialLoad() {
    await Promise.all([ensureStoresLoaded(), ensureProductsLoaded()]);
    await loadReport();
  }

  void initialLoad();
  return () => {
    requestSequence += 1;
    clear(context.root);
  };
}
