/* The cart lives in this browser, never on the server (decision 34).
   It holds item identifiers and whole quantities only: prices and availability
   always come from the server, so a tampered cart cannot change what is charged. */

const CART_KEY = "shop.cart.v1";
const MAX_LINES = 20;
const MAX_QUANTITY = 99;
const CART_ENDPOINT = "/api/public/cart/";

function clampQuantity(value) {
  const whole = Math.trunc(Number(value));
  if (!Number.isFinite(whole)) return 1;
  return Math.min(MAX_QUANTITY, Math.max(1, whole));
}

function readCart() {
  try {
    const stored = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    if (!Array.isArray(stored)) return [];
    return stored
      .filter((line) => line && typeof line.id === "string" && line.id)
      .slice(0, MAX_LINES)
      .map((line) => ({ id: line.id, quantity: clampQuantity(line.quantity) }));
  } catch (error) {
    return [];
  }
}

function writeCart(lines) {
  localStorage.setItem(CART_KEY, JSON.stringify(lines.slice(0, MAX_LINES)));
  renderBadge();
}

function addItem(id, quantity) {
  const lines = readCart();
  const existing = lines.find((line) => line.id === id);
  if (existing) {
    existing.quantity = clampQuantity(existing.quantity + Number(quantity));
  } else if (lines.length < MAX_LINES) {
    lines.push({ id: id, quantity: clampQuantity(quantity) });
  } else {
    return false;
  }
  writeCart(lines);
  return true;
}

function setQuantity(id, quantity) {
  writeCart(
    readCart().map((line) =>
      line.id === id
        ? { id: line.id, quantity: clampQuantity(quantity) }
        : line
    )
  );
}

function removeItem(id) {
  writeCart(readCart().filter((line) => line.id !== id));
}

function renderBadge() {
  const count = readCart().reduce((total, line) => total + line.quantity, 0);
  document.querySelectorAll("[data-cart-count]").forEach((node) => {
    node.textContent = String(count);
  });
}

function money(value) {
  return (Number(value) || 0).toFixed(2);
}

async function resolveCart(lines) {
  if (lines.length === 0) return [];
  const ids = lines.map((line) => line.id).join(",");
  const response = await fetch(`${CART_ENDPOINT}?ids=${encodeURIComponent(ids)}`, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error("The cart could not be read. Reload the page.");
  const body = await response.json();
  const products = new Map(body.results.map((row) => [row.id, row]));
  return lines.map((line) => ({
    id: line.id,
    quantity: line.quantity,
    product: products.get(line.id) || null,
  }));
}

/* A line is marked only when it cannot be ordered as it stands. */
function lineStatus(entry) {
  if (!entry.product) return { text: "No longer available", blocked: true };
  if (!entry.product.in_stock) return { text: "Sold out", blocked: true };
  if (entry.quantity > entry.product.available) {
    return { text: `Only ${entry.product.available} left`, blocked: true };
  }
  return {
    text:
      entry.product.available < MAX_QUANTITY
        ? `Only ${entry.product.available} left`
        : "In stock",
    blocked: false,
  };
}

function buildRow(entry, editable) {
  const status = lineStatus(entry);
  const product = entry.product;
  const row = document.createElement("tr");
  row.dataset.line = entry.id;

  const name = document.createElement("td");
  if (product) {
    const link = document.createElement("a");
    link.href = `/shop/${product.id}/`;
    link.textContent = product.name;
    name.append(link);
  } else {
    name.textContent = "This item is gone";
  }

  const price = document.createElement("td");
  if (product) {
    /* FR-018: the unit sits beside the unit price. */
    price.textContent = product.unit
      ? `${money(product.price)} per ${product.unit}`
      : money(product.price);
  } else {
    price.textContent = "-";
  }

  const quantity = document.createElement("td");
  if (editable) {
    const input = document.createElement("input");
    input.type = "number";
    input.min = "1";
    input.max = String(MAX_QUANTITY);
    input.value = String(entry.quantity);
    input.dataset.quantity = entry.id;
    input.setAttribute("aria-label", "Quantity");
    quantity.append(input);
  } else {
    /* The checkout step reads the cart: nothing changes without the cart page. */
    quantity.textContent = String(entry.quantity);
  }

  const availability = document.createElement("td");
  availability.textContent = status.text;
  if (status.blocked) availability.className = "sold-out";

  const lineTotal = document.createElement("td");
  lineTotal.textContent = product
    ? money(Number(product.price) * entry.quantity)
    : "-";

  const remove = document.createElement("td");
  if (editable) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Remove";
    button.dataset.remove = entry.id;
    remove.append(button);
  }

  row.append(name, price, quantity, availability, lineTotal, remove);
  return {
    row: row,
    blocked: status.blocked,
    total: product ? Number(product.price) * entry.quantity : 0,
  };
}

async function fillCartTable() {
  const body = document.querySelector("[data-cart-lines]");
  if (!body) return;
  const table = document.querySelector("[data-cart-table]");
  /* The cart page edits; the checkout step only reads. */
  const editable = !(table && table.hasAttribute("data-cart-readonly"));
  const empty = document.querySelector("[data-cart-empty]");
  const error = document.querySelector("[data-cart-error]");
  const totalNode = document.querySelector("[data-cart-total]");
  const submit = document.querySelector("[data-checkout-submit]");
  const hidden = document.querySelector("[data-cart-items]");
  const link = document.querySelector("[data-checkout-link]");
  /* A stale cart must never offer checkout while it re-resolves. */
  if (link) link.hidden = true;

  const lines = readCart();
  if (lines.length === 0) {
    if (table) table.hidden = true;
    if (empty) empty.hidden = false;
    if (totalNode) totalNode.textContent = money(0);
    if (submit) submit.disabled = true;
    if (link) link.hidden = true;
    if (hidden) hidden.value = "[]";
    return;
  }

  let entries;
  try {
    entries = await resolveCart(lines);
  } catch (failure) {
    if (table) table.hidden = true;
    if (error) {
      error.textContent = failure.message;
      error.hidden = false;
    }
    if (submit) submit.disabled = true;
    return;
  }

  if (table) table.hidden = false;
  if (empty) empty.hidden = true;
  body.replaceChildren();

  let blocked = false;
  let total = 0;
  entries.forEach((entry) => {
    const built = buildRow(entry, editable);
    body.append(built.row);
    blocked = blocked || built.blocked;
    /* A blocked line keeps its own total, but never joins the order total. */
    if (!built.blocked) total += built.total;
  });

  if (totalNode) totalNode.textContent = money(total);
  if (submit) submit.disabled = blocked;
  if (link) link.hidden = blocked;
  if (blocked && error) {
    error.textContent = "Some products cannot be ordered. Change or remove them.";
    error.hidden = false;
  } else if (error) {
    error.hidden = true;
  }
  if (hidden) {
    hidden.value = JSON.stringify(
      entries
        .filter((entry) => entry.product)
        .map((entry) => ({ product_id: entry.id, quantity: entry.quantity }))
    );
  }
}

function wireAddForm() {
  const form = document.querySelector("[data-add-form]");
  if (!form) return;
  const note = document.querySelector("[data-add-note]");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const input = form.querySelector("input[name='quantity']");
    const added = addItem(form.dataset.item, input ? input.value : 1);
    if (note) {
      note.textContent = added
        ? "Added to the cart."
        : `A cart holds at most ${MAX_LINES} items.`;
      note.hidden = false;
    }
  });
}

function wireTable() {
  const body = document.querySelector("[data-cart-lines]");
  if (!body) return;
  body.addEventListener("input", (event) => {
    const input = event.target.closest("[data-quantity]");
    if (!input) return;
    /* A quantity mid edit may already exceed the stock: no checkout yet. */
    const link = document.querySelector("[data-checkout-link]");
    if (link) link.hidden = true;
  });
  body.addEventListener("change", (event) => {
    const input = event.target.closest("[data-quantity]");
    if (!input) return;
    setQuantity(input.dataset.quantity, input.value);
    fillCartTable();
  });
  body.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove]");
    if (!button) return;
    removeItem(button.dataset.remove);
    fillCartTable();
  });
}

/* A second press while the first POST is in flight would place a second order. */
function wireCheckoutForm() {
  const form = document.querySelector("[data-checkout-form]");
  if (!form) return;
  form.addEventListener("submit", () => {
    const submit = form.querySelector("[data-checkout-submit]");
    if (submit) submit.disabled = true;
  });
}

document.addEventListener("DOMContentLoaded", () => {
  renderBadge();
  wireAddForm();
  wireTable();
  wireCheckoutForm();
  fillCartTable();
});
