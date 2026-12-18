import { SERVICES } from "./services.js";

/**
 * Build the shared DOM layer: the hint, the single label, the dialog wrappers,
 * the keyboard proxies, and the activation router every input path calls.
 * @param {object} ctx The runtime context owned by main.js.
 * @returns {object} The UI API used by every other module.
 */
export function createUi(ctx) {
  const hint = document.querySelector("#hint");
  const label = document.querySelector("#label");
  const panel = document.querySelector("#panel");
  const panelList = document.querySelector("#panel-list");
  const panelClose = document.querySelector("#panel-close");
  const targets = document.querySelector("#targets");
  const targetShop = document.querySelector("#target-shop");
  const targetServices = document.querySelector("#target-services");

  /** @type {Map<string, function(): void>} */
  const actions = new Map();
  /** @type {Array<function(): void>} */
  const closeHandlers = [];
  let hintDismissed = false;
  /** @type {HTMLElement|null} */
  let lastProxy = null;

  for (const name of SERVICES) {
    const row = document.createElement("li");
    row.textContent = name;
    panelList.append(row);
  }

  /**
   * Register the action one interactive object performs.
   * @param {string} id The interaction registry id.
   * @param {function(): void} handler The action.
   * @returns {void}
   */
  function registerAction(id, handler) {
    actions.set(id, handler);
  }

  /**
   * Route one activation to its registered action.
   * @param {string} id The interaction registry id.
   * @returns {void}
   */
  function activate(id) {
    if (panel.open || ctx.isInputBlocked()) return;
    const handler = actions.get(id);
    if (handler) handler();
  }

  /**
   * Activate the plaque, which leaves the scene for the shop.
   * @returns {void}
   */
  function activateShop() {
    activate("shop-plaque");
  }

  /**
   * Activate the Services board, which opens the panel.
   * @returns {void}
   */
  function activateServices() {
    activate("services-board");
  }

  /**
   * Hide the control hint for the rest of the page's life.
   * @returns {void}
   */
  function dismissHint() {
    if (hintDismissed) return;
    hintDismissed = true;
    hint.hidden = true;
  }

  /**
   * Reveal the control hint once the scene is running.
   * @returns {void}
   */
  function showHint() {
    if (hintDismissed) return;
    hint.hidden = false;
  }

  /**
   * Show the single hover or gaze label at a viewport position.
   * @param {string} text The label text.
   * @param {number} x The viewport x in CSS pixels.
   * @param {number} y The viewport y in CSS pixels.
   * @returns {void}
   */
  function setLabel(text, x, y) {
    label.textContent = text;
    label.style.left = `${Math.round(x)}px`;
    label.style.top = `${Math.round(y)}px`;
    label.style.transform = "translate(-50%, -140%)";
  }

  /**
   * Clear the label so it is empty when nothing is targeted.
   * @returns {void}
   */
  function clearLabel() {
    label.textContent = "";
  }

  /**
   * Open the Services dialog and drop any label.
   * @returns {void}
   */
  function openPanel() {
    clearLabel();
    if (document.pointerLockElement) document.exitPointerLock();
    if (!panel.open) panel.showModal();
  }

  /**
   * Close the Services dialog, which fires the close event.
   * @returns {void}
   */
  function closePanel() {
    if (panel.open) panel.close();
  }

  /**
   * Register a handler that runs whenever the dialog closes, by any path.
   * @param {function(): void} handler The close handler.
   * @returns {void}
   */
  function onPanelClose(handler) {
    closeHandlers.push(handler);
  }

  panelClose.addEventListener("click", () => closePanel());

  panel.addEventListener("click", (event) => {
    if (event.target !== panel) return;
    const rect = panel.getBoundingClientRect();
    const outside =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;
    if (outside) closePanel();
  });

  panel.addEventListener("close", () => {
    for (const handler of closeHandlers) handler();
    if (lastProxy && document.contains(lastProxy)) lastProxy.focus();
  });

  targets.addEventListener("focusin", (event) => {
    ctx.state.inputMode = "KEYBOARD";
    if (event.target instanceof HTMLElement) lastProxy = event.target;
    dismissHint();
  });

  targetShop.addEventListener("click", () => activateShop());
  targetServices.addEventListener("click", () => activateServices());

  return {
    activate,
    activateShop,
    activateServices,
    clearLabel,
    closePanel,
    dismissHint,
    onPanelClose,
    openPanel,
    registerAction,
    setLabel,
    showHint,
  };
}
