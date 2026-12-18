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

const HISTORY_HEADINGS = [
  "Kind",
  "Type",
  "Quantity",
  "Counted",
  "By",
  "At (UTC)",
  "Note",
];

/**
 * Mount the stock history screen.
 *
 * @param {{ root: HTMLElement, params?: Record<string, string> }} context screen context
 * @returns {() => void} cleanup callback
 */
export function mount(context) {
  const stockId =
    context.params && typeof context.params.stockId === "string"
      ? context.params.stockId
      : "";
  const section = el("section", { className: "stock-history-screen" });
  const heading = el("h2", { text: "Stock history" });
  const backLink = el("a", { href: "#/stock", text: "Back to stock" });
  const toolbar = el("div", { className: "toolbar" }, [backLink]);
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
   * Render the event table from the current rows.
   *
   * @returns {void}
   */
  function renderTable() {
    clear(tableHost);
    const tableRows = rows.map((event) => {
      const isCount = event.kind === "COUNT";
      return [
        exactText(event.kind),
        isCount ? "" : exactText(event.type),
        isCount ? "" : exactText(event.quantity),
        exactText(event.counted),
        exactText(event.by_name),
        formatUtcInstant(event.at),
        exactText(event.note),
      ];
    });
    tableHost.appendChild(table(HISTORY_HEADINGS, tableRows));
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
            void loadEvents();
          },
        }),
      );
      return;
    }
    if (result.retryable) {
      retryHost.appendChild(
        retryButton(() => {
          void loadEvents();
        }),
      );
    }
  }

  /**
   * Load one page of events for this stock record.
   *
   * @returns {Promise<void>} resolves after the response is rendered
   */
  async function loadEvents() {
    const sequence = (requestSequence += 1);
    clearAlert(alertRegion);
    clear(retryHost);
    clear(pagerHost);
    clear(tableHost);
    setEmpty(empty, false);
    setLoading(loading, true);
    try {
      const data = await apiRequest(
        `/api/stock/${encodeURIComponent(stockId)}/events/`,
        { query: { page } },
      );
      if (sequence !== requestSequence) {
        return;
      }
      rows = Array.isArray(data.results) ? data.results : [];
      const total = Number(data.count ?? 0);
      if (rows.length === 0 && page > 1 && total > 0) {
        page -= 1;
        void loadEvents();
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
                void loadEvents();
              }
            },
            onNext: () => {
              if (page < totalPages) {
                page += 1;
                void loadEvents();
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
    toolbar,
    alertRegion,
    retryHost,
    loading,
    empty,
    tableHost,
    pagerHost,
  );
  context.root.appendChild(section);

  void loadEvents();
  return () => {
    requestSequence += 1;
    clear(context.root);
  };
}
