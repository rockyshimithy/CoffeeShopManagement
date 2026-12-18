import { apiRequest, isNotFoundError, pageCount } from "../api.js";
import { button, clear, el, table } from "../dom.js";
import { exactText, formatUtcInstant } from "../format.js";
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

const ORDER_HEADINGS = [
  "Reference",
  "Status",
  "Placed (UTC)",
  "Total",
  "Items",
];

/**
 * Build the nested item list for one order row.
 *
 * @param {unknown} rawItems order items array from the API
 * @returns {HTMLUListElement} nested list with one line per stored item
 */
function orderItemsList(rawItems) {
  const items = Array.isArray(rawItems) ? rawItems : [];
  const list = el("ul", { className: "order-items" });
  for (const item of items) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const record = /** @type {Record<string, unknown>} */ (item);
    const line = [
      exactText(record.name),
      `x${exactText(record.quantity)}`,
      exactText(record.unit),
      "@",
      exactText(record.unit_price),
    ].join(" ");
    list.appendChild(el("li", { text: line }));
  }
  return list;
}

/**
 * Mount the read-only staff order list screen.
 *
 * @param {{ root: HTMLElement }} context screen context
 * @returns {() => void} cleanup callback
 */
export function mount(context) {
  const section = el("section", { className: "orders-screen" });
  const heading = el("h2", { text: "Orders" });
  const alertRegion = createAlert();
  const retryHost = el("div", { className: "actions" });
  const loading = createLoading();
  const empty = createEmpty();
  const tableHost = el("div");
  const pagerHost = el("div", { className: "pager-host" });

  let page = 1;
  /** @type {Array<Record<string, unknown>>} */
  let rows = [];
  let requestSequence = 0;

  /**
   * Render the order table from the current rows.
   *
   * @returns {void}
   */
  function renderTable() {
    clear(tableHost);
    const tableRows = rows.map((order) => [
      exactText(order.reference),
      exactText(order.status),
      formatUtcInstant(order.placed_at),
      exactText(order.total),
      orderItemsList(order.items),
    ]);
    tableHost.appendChild(table(ORDER_HEADINGS, tableRows));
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
            void loadOrders();
          },
        }),
      );
      return;
    }
    if (result.retryable) {
      retryHost.appendChild(
        retryButton(() => {
          void loadOrders();
        }),
      );
    }
  }

  /**
   * Load one page of orders.
   *
   * @returns {Promise<void>} resolves after the response is rendered
   */
  async function loadOrders() {
    const sequence = (requestSequence += 1);
    clearAlert(alertRegion);
    clear(retryHost);
    clear(pagerHost);
    clear(tableHost);
    setEmpty(empty, false);
    setLoading(loading, true);
    try {
      const data = await apiRequest("/api/orders/", { query: { page } });
      if (sequence !== requestSequence) {
        return;
      }
      rows = Array.isArray(data.results) ? data.results : [];
      const total = Number(data.count ?? 0);
      if (rows.length === 0 && page > 1 && total > 0) {
        page -= 1;
        void loadOrders();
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
                void loadOrders();
              }
            },
            onNext: () => {
              if (page < totalPages) {
                page += 1;
                void loadOrders();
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

  section.append(
    heading,
    alertRegion,
    retryHost,
    loading,
    empty,
    tableHost,
    pagerHost,
  );
  context.root.appendChild(section);

  void loadOrders();
  return () => {
    requestSequence += 1;
    clear(context.root);
  };
}
