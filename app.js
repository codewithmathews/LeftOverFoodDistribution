import { auth } from "./firebase.js";
import { signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js";

(function () {
  const CURRENT_USER_KEY = "fc_current_user_v1";
  const app = document.getElementById("app");

  // ✅ Add password toggle support
  function setupPasswordToggles(root = document) {
    const buttons = root.querySelectorAll('[data-toggle="password"]');
    buttons.forEach(btn => {
      const targetId = btn.getAttribute('data-target');
      const input = root.getElementById(targetId);

      if (!input) return;

      btn.addEventListener('click', () => {
        const isHidden = input.type === "password";
        input.type = isHidden ? "text" : "password";
        btn.textContent = isHidden ? "🙈" : "👁️";
        btn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
      });
    });
  }

  function renderLogin() {
    app.innerHTML = `
      <section class="login-card" role="region" aria-labelledby="login-title">
        <div class="brand" aria-hidden="true">
          <div class="brand-logo" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M7 21c-1.1 0-2-.9-2-2V9.83c0-.53.21-1.04.59-1.41l4.83-4.83a2 2 0 0 1 2.83 0l4.83 4.83c.38.37.59.88.59 1.41V19c0 1.1-.9 2-2 2H7zM12 7a4 4 0 0 0-4 4h2a2 2 0 1 1 2 2 1 1 0 0 0-1 1v2h2v-1.17A3.001 3.001 0 0 0 12 7z"/>
            </svg>
          </div>
          <div class="brand-name">LeftOverFoodDistribution</div>
        </div>

        <h1 id="login-title" class="headline">Welcome back</h1>
        <p class="muted">Sign in to help fight hunger by connecting surplus food with people in need.</p>

        <form id="login-form" class="form" novalidate>
          <div class="field">
            <label for="email" class="label">Email</label>
            <input id="email" class="input" type="email" required placeholder="you@example.com" />
            <div id="email-error" class="error-text" role="alert"></div>
          </div>

          <div class="field field--with-toggle">
            <div class="row">
              <label for="password" class="label">Password</label>
              <a class="link" href="#" id="forgot-link">Forgot?</a>
            </div>
            <input id="password" class="input" type="password" autocomplete="current-password" required placeholder="••••••••" minlength="6" />
            <button type="button" class="pw-toggle" aria-label="Show password" data-toggle="password" data-target="password">👁️</button>
            <div id="password-error" class="error-text" role="alert" aria-live="polite"></div>
          </div>

          <div class="row">
            <label class="checkbox">
              <input id="remember" type="checkbox" /> Remember me
            </label>
          </div>

          <div class="actions">
            <button type="submit" id="submit-btn" class="btn">Sign in</button>
          </div>

          <div class="divider">or continue with</div>
          <div class="oauth">
            <button type="button" class="oauth-btn">
              <span>🔍</span> Google
            </button>
            <button type="button" class="oauth-btn">
              <span>🍎</span> Apple
            </button>
          </div>

          <p class="footer-note">
            Don't have an account? <a class="link" href="./signup.html">Sign up</a>
          </p>
        </form>
      </section>
    `;

    setupLogin();
    setupPasswordToggles(document); // ✅ Activate password toggle after rendering
  }

  function setupLogin() {
    const form = document.getElementById("login-form");
    const email = document.getElementById("email");
    const password = document.getElementById("password");
    const submitBtn = document.getElementById("submit-btn");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      const emailVal = email.value.trim();
      const passwordVal = password.value;

      submitBtn.disabled = true;
      submitBtn.textContent = "Signing in...";

      try {
        const userCred = await signInWithEmailAndPassword(auth, emailVal, passwordVal);

        localStorage.setItem(CURRENT_USER_KEY, JSON.stringify({
          uid: userCred.user.uid,
          email: userCred.user.email
        }));

        showNotification("Welcome back!", "success");
        setTimeout(() => (window.location.href = "./home.html"), 1200);

      } catch (err) {
        showNotification("Invalid email or password", "error");
        submitBtn.disabled = false;
        submitBtn.textContent = "Sign in";
      }
    });
  }

  function showNotification(message, type = "info") {
    const note = document.createElement("div");
    note.className = "toast";
    note.style.background =
      type === "success" ? "var(--fc-success)" : type === "error" ? "var(--fc-danger)" : "var(--fc-primary)";
    note.textContent = message;

    document.body.appendChild(note);
    setTimeout(() => {
      note.style.opacity = "0";
      setTimeout(() => note.remove(), 300);
    }, 2500);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderLogin);
  } else {
    renderLogin();
  }
})();
