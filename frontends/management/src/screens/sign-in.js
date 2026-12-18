import { button, clear, el, inputField, setFieldError } from "../dom.js";
import { applyRequestError, clearAlert, createAlert, showAlert } from "../ui.js";
import {
  clearSignInNotice,
  getSessionError,
  getSignInNotice,
  signIn,
} from "../session.js";

/**
 * Mount the sign-in screen.
 *
 * @param {{ root: HTMLElement, navigateTo: (hash: string) => void }} context screen context
 * @returns {() => void} cleanup callback
 */
export function mount(context) {
  const section = el("section", { className: "sign-in" });
  const title = el("h1", { text: "Coffee Shop Management" });
  const noticeText = getSignInNotice();
  const notice = el("p", {
    className: "notice",
    text: noticeText,
    hidden: noticeText === "",
  });
  const alert = createAlert();
  const retryHost = el("div", { className: "actions" });
  const email = inputField("email", "Email", { type: "email" });
  const password = inputField("password", "Password", { type: "password" });
  const submit = el("button", { type: "submit", text: "Sign in", className: "btn" });
  const form = el("form", { className: "sign-in-form" }, [
    email.container,
    password.container,
    submit,
  ]);

  /**
   * Retry a failed session restore after a manual Retry click.
   *
   * @param {() => Promise<boolean>} retry retry callback from the session error
   * @returns {Promise<void>} resolves after the retry finishes
   */
  async function handleRetry(retry) {
    const restored = await retry();
    if (restored) {
      context.navigateTo("#/shifts");
    } else {
      context.navigateTo("#/sign-in");
    }
  }

  /**
   * Render the current session error state on the sign-in screen.
   *
   * @returns {void}
   */
  function renderSessionError() {
    const sessionError = getSessionError();
    if (!sessionError) {
      return;
    }
    if (sessionError.message !== "") {
      showAlert(alert, sessionError.message);
    }
    if (typeof sessionError.retry === "function") {
      retryHost.appendChild(
        button("Retry", {
          onClick: () => {
            void handleRetry(sessionError.retry);
          },
        }),
      );
    }
  }

  /**
   * Submit the sign-in form through the session sign-in path.
   *
   * @returns {Promise<void>} resolves after the response is handled
   */
  async function handleSubmit() {
    clearAlert(alert);
    clear(retryHost);
    setFieldError(email, "");
    setFieldError(password, "");
    clearSignInNotice();
    notice.textContent = "";
    notice.hidden = true;
    try {
      await signIn(email.control.value, password.control.value);
      context.navigateTo("#/shifts");
    } catch (error) {
      const result = applyRequestError(alert, error);
      if (result.fields.email) {
        setFieldError(email, result.fields.email);
      }
      if (result.fields.password) {
        setFieldError(password, result.fields.password);
      }
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void handleSubmit();
  });

  renderSessionError();
  section.append(title, notice, alert, retryHost, form);
  context.root.appendChild(section);
  return () => {
    clear(context.root);
  };
}
