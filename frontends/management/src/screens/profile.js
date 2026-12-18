import { apiRequest, errorFields, errorMessage, isRetryableError } from "../api.js";
import { button, clear, el, inputField, setFieldError } from "../dom.js";
import { refreshHeader } from "../router.js";
import {
  clearAlert,
  createAlert,
  createLoading,
  setLoading,
  showAlert,
} from "../ui.js";
import {
  adoptPasswordPair,
  getSessionProfile,
  setSessionProfile,
} from "../session.js";

/**
 * Mount the profile screen.
 *
 * @param {{ root: HTMLElement }} context screen context
 * @returns {() => void} cleanup callback
 */
export function mount(context) {
  const section = el("section", { className: "profile-screen" });
  const heading = el("h2", { text: "Profile" });
  const loading = createLoading();
  const alert = createAlert();
  const retryHost = el("div", { className: "actions" });
  const status = el("p", { className: "status", hidden: true });
  const readonlyHost = el("div");
  const formHost = el("div");
  /** @type {Array<Record<string, unknown>>} */
  let lastStores = [];
  section.append(heading, loading, alert, retryHost, status, readonlyHost, formHost);
  context.root.appendChild(section);

  /**
   * Render the read-only role and store assignment rows.
   *
   * @param {Record<string, unknown>} profile current profile
   * @param {Array<Record<string, unknown>>} stores store choices from the API
   * @returns {void}
   */
  function renderReadonly(profile, stores) {
    clear(readonlyHost);
    const storeIds = Array.isArray(profile.store_ids) ? profile.store_ids : [];
    const nameById = new Map();
    for (const store of stores) {
      if (store && typeof store.id === "string") {
        nameById.set(store.id, typeof store.name === "string" ? store.name : store.id);
      }
    }
    const storeText = storeIds
      .map((id) => nameById.get(String(id)) ?? String(id))
      .join(", ");
    const roleText = typeof profile.role === "string" ? profile.role : "";
    readonlyHost.appendChild(
      el("dl", { className: "summary-list" }, [
        el("dt", { text: "Role" }),
        el("dd", { text: roleText, data: { profileRole: "" } }),
        el("dt", { text: "Stores" }),
        el("dd", { text: storeText, data: { profileStores: "" } }),
      ]),
    );
  }

  /**
   * Render the profile edit form and wire its save action.
   *
   * @param {Record<string, unknown>} profile current profile
   * @returns {void}
   */
  function renderForm(profile) {
    clear(formHost);
    const firstName = inputField("first_name", "First name", {
      value: typeof profile.first_name === "string" ? profile.first_name : "",
    });
    const lastName = inputField("last_name", "Last name", {
      value: typeof profile.last_name === "string" ? profile.last_name : "",
    });
    const email = inputField("email", "Email", {
      type: "email",
      value: typeof profile.email === "string" ? profile.email : "",
    });
    const password = inputField("password", "New password", { type: "password" });
    formHost.appendChild(status);
    const saveButton = el("button", {
      type: "submit",
      text: "Save profile",
      className: "btn",
    });
    const form = el("form", { className: "form-panel" }, [
      firstName.container,
      lastName.container,
      email.container,
      password.container,
      saveButton,
    ]);
    const fieldMap = {
      first_name: firstName,
      last_name: lastName,
      email,
      password,
    };

    /**
     * Clear every field error message on the form.
     *
     * @returns {void}
     */
    function clearFieldErrors() {
      for (const field of Object.values(fieldMap)) {
        setFieldError(field, "");
      }
    }

    /**
     * Save the changed profile fields through PATCH /api/auth/me/.
     *
     * @returns {Promise<void>} resolves after the response is handled
     */
    async function save() {
      clearAlert(alert);
      clear(retryHost);
      clearFieldErrors();
      status.hidden = true;
      saveButton.disabled = true;
      try {
        const body = {
          first_name: firstName.control.value,
          last_name: lastName.control.value,
          email: email.control.value,
        };
        const passwordValue = password.control.value;
        if (passwordValue !== "") {
          body.password = passwordValue;
        }
        const response = await apiRequest("/api/auth/me/", {
          method: "PATCH",
          body,
        });
        const hasPair =
          response !== null &&
          typeof response === "object" &&
          typeof response.access_token === "string" &&
          typeof response.refresh_token === "string";
        if (hasPair) {
          adoptPasswordPair(response);
        } else {
          setSessionProfile(response);
        }
        password.control.value = "";
        status.textContent = "Saved.";
        status.hidden = false;
        refreshHeader();
        renderReadonly(getSessionProfile() ?? profile, lastStores);
      } catch (error) {
        const fields = errorFields(error);
        const claimed = new Set();
        for (const [fieldName, field] of Object.entries(fieldMap)) {
          if (fields[fieldName]) {
            setFieldError(field, fields[fieldName]);
            claimed.add(fieldName);
          }
        }
        const unclaimed = Object.entries(fields)
          .filter(([fieldName]) => !claimed.has(fieldName) && !fieldMap[fieldName])
          .map(([, message]) => message)
          .join(" ");
        const detail = errorMessage(error);
        const message = [detail, unclaimed].filter((part) => part !== "").join(" ");
        if (message !== "") {
          showAlert(alert, message);
        }
        if (isRetryableError(error)) {
          retryHost.appendChild(
            button("Retry", {
              onClick: () => {
                void save();
              },
            }),
          );
        }
      } finally {
        saveButton.disabled = false;
      }
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void save();
    });
    formHost.appendChild(form);
  }

  /**
   * Load the current profile and store names, then render the screen.
   *
   * @returns {Promise<void>} resolves after the reads finish
   */
  async function load() {
    clearAlert(alert);
    clear(retryHost);
    setLoading(loading, true);
    try {
      const [profile, storesPage] = await Promise.all([
        apiRequest("/api/auth/me/", {}),
        apiRequest("/api/stores/", { query: { page_size: 100 } }).catch(() => null),
      ]);
      const stores =
        storesPage && Array.isArray(storesPage.results) ? storesPage.results : [];
      lastStores = stores;
      setSessionProfile(profile);
      renderReadonly(profile, stores);
      renderForm(profile);
    } catch (error) {
      const detail = errorMessage(error);
      if (detail !== "") {
        showAlert(alert, detail);
      }
      if (isRetryableError(error)) {
        retryHost.appendChild(
          button("Retry", {
            onClick: () => {
              void load();
            },
          }),
        );
      }
    } finally {
      setLoading(loading, false);
    }
  }

  void load();
  return () => {
    clear(context.root);
  };
}
