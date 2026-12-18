/**
 * Safe DOM builder and shared element helpers.
 *
 * Every node is created with document.createElement and every string child is
 * added as a text node, so API text renders literally and never as markup.
 */

const PROPERTY_KEYS = new Set([
  "className",
  "id",
  "type",
  "name",
  "value",
  "placeholder",
  "hidden",
  "disabled",
  "checked",
  "required",
  "selected",
  "href",
  "title",
  "autocomplete",
]);

/**
 * Append children of any safe kind to a node.
 *
 * @param {Node} node parent node
 * @param {Array<Node | string | number | null | undefined | boolean> | Node | string} children child list
 * @returns {void}
 */
function appendChildren(node, children) {
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) {
      continue;
    }
    if (Array.isArray(child)) {
      appendChildren(node, child);
    } else if (child instanceof Node) {
      node.appendChild(child);
    } else {
      node.appendChild(document.createTextNode(String(child)));
    }
  }
}

/**
 * Create one element with safe properties and children.
 *
 * @param {string} tag tag name to create
 * @param {Record<string, unknown>} [props] safe properties, data map, ariaLabel, or event map
 * @param {Array<Node | string | number | null | undefined | boolean> | Node | string} [children] child nodes or text
 * @returns {HTMLElement} created element
 */
export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (key === "text") {
      node.textContent = String(value);
    } else if (key === "className") {
      node.className = String(value);
    } else if (key === "htmlFor") {
      node.setAttribute("for", String(value));
    } else if (key === "ariaLabel") {
      node.setAttribute("aria-label", String(value));
    } else if (key === "data") {
      for (const [dataKey, dataValue] of Object.entries(/** @type {Record<string, unknown>} */ (value))) {
        const attributeName = dataKey.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
        node.setAttribute(`data-${attributeName}`, String(dataValue));
      }
    } else if (key === "on") {
      for (const [eventName, handler] of Object.entries(/** @type {Record<string, EventListener>} */ (value))) {
        node.addEventListener(eventName, handler);
      }
    } else if (PROPERTY_KEYS.has(key)) {
      node[key] = value;
    } else {
      node.setAttribute(key, String(value));
    }
  }
  appendChildren(node, children);
  return node;
}

/**
 * Create one text node.
 *
 * @param {unknown} value text value to render literally
 * @returns {Text} text node
 */
export function text(value) {
  if (value === null || value === undefined) {
    return document.createTextNode("");
  }
  return document.createTextNode(String(value));
}

/**
 * Create a button with a safe click handler.
 *
 * @param {string} labelText visible button label
 * @param {{ onClick?: (event: MouseEvent) => void, className?: string, disabled?: boolean, type?: string, title?: string }} [options] button options
 * @returns {HTMLButtonElement} created button
 */
export function button(labelText, options = {}) {
  const {
    onClick,
    className = "",
    disabled = false,
    type = "button",
    title = "",
  } = options;
  const classes = className ? `btn ${className}` : "btn";
  const node = el("button", { type, className: classes, text: labelText, disabled, title });
  if (onClick) {
    node.addEventListener("click", onClick);
  }
  return node;
}

/**
 * Create the field error container for one field name.
 *
 * @param {string} name field name used in the data-field-error attribute
 * @returns {HTMLElement} hidden field error element
 */
export function fieldError(name) {
  return el("div", {
    className: "field-error",
    data: { fieldError: name },
    hidden: true,
  });
}

/**
 * Create a labelled text input field with its error container.
 *
 * @param {string} name field name and input name
 * @param {string} labelText visible label text
 * @param {{ type?: string, value?: string, required?: boolean, placeholder?: string, autocomplete?: string, id?: string }} [options] input options
 * @returns {{ container: HTMLElement, control: HTMLInputElement, error: HTMLElement }} field parts
 */
export function inputField(name, labelText, options = {}) {
  const {
    type = "text",
    value = "",
    required = false,
    placeholder = "",
    autocomplete = "off",
    id = `field-${name}`,
  } = options;
  const control = el("input", {
    id,
    name,
    type,
    value,
    required,
    placeholder,
    autocomplete,
  });
  const error = fieldError(name);
  const container = el("div", { className: "field" }, [
    el("label", { htmlFor: id, text: labelText }),
    control,
    error,
  ]);
  return { container, control, error };
}

/**
 * Create a labelled select field with its error container.
 *
 * @param {string} name field name and select name
 * @param {string} labelText visible label text
 * @param {Array<{ value: string, label: string }>} choices selectable options
 * @param {{ value?: string, id?: string }} [options] select options
 * @returns {{ container: HTMLElement, control: HTMLSelectElement, error: HTMLElement }} field parts
 */
export function selectField(name, labelText, choices, options = {}) {
  const id = options.id ?? `field-${name}`;
  const control = el("select", { id, name });
  const selected = options.value === undefined ? "" : String(options.value);
  for (const choice of choices) {
    const option = el("option", { value: String(choice.value), text: choice.label });
    if (String(choice.value) === selected) {
      option.selected = true;
    }
    control.appendChild(option);
  }
  const error = fieldError(name);
  const container = el("div", { className: "field" }, [
    el("label", { htmlFor: id, text: labelText }),
    control,
    error,
  ]);
  return { container, control, error };
}

/**
 * Set or clear one field error message.
 *
 * @param {{ error?: HTMLElement } | HTMLElement} field field part with an error element, or the error element
 * @param {string} message error text, empty to clear
 * @returns {void}
 */
export function setFieldError(field, message) {
  const element = field instanceof HTMLElement ? field : field.error;
  if (!element) {
    return;
  }
  element.textContent = message;
  element.hidden = message === "";
}

/**
 * Create a table with a header row and body rows of text or nodes.
 *
 * @param {string[]} headings column heading texts
 * @param {Array<Array<Node | string | number | null | undefined>>} rows body rows
 * @returns {HTMLTableElement} created table
 */
export function table(headings, rows) {
  const headerRow = el(
    "tr",
    {},
    headings.map((heading) => el("th", { scope: "col", text: heading })),
  );
  const body = el("tbody");
  for (const row of rows) {
    body.appendChild(
      el(
        "tr",
        {},
        row.map((cell) => el("td", {}, [cell])),
      ),
    );
  }
  return el("table", { className: "data-table" }, [el("thead", {}, [headerRow]), body]);
}

/**
 * Remove every child from a node.
 *
 * @param {HTMLElement | Element | null | undefined} node element to empty
 * @returns {void}
 */
export function clear(node) {
  if (node) {
    node.replaceChildren();
  }
}
