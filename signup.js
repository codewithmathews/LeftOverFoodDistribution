import { auth, db } from "./firebase.js";
import { createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js";
import { setDoc, doc } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";

(function () {

  // ---------- helpers ----------
  function setText(id, msg) {
    const el = document.getElementById(id);
    if (el) el.textContent = msg || '';
  }

  function validateName(v) { return !v ? 'Name is required' : v.trim().length < 2 ? 'Enter full name' : ''; }
  function validatePhone(v) { return (v || '').trim().length < 8 ? 'Enter valid phone number' : ''; }
  function validateEmail(v) { return /.+@.+\..+/.test(v) ? '' : 'Enter valid email'; }
  function validatePassword(v) { return (v || '').length < 6 ? 'Password must be ≥ 6 chars' : ''; }
  function validateConfirm(p, c) { return p !== c ? 'Passwords do not match' : ''; }

  // Show/Hide password toggles
  function setupPasswordToggles(root = document) {
    const buttons = root.querySelectorAll('[data-toggle="password"]');
    buttons.forEach(btn => {
      const targetId = btn.getAttribute('data-target');
      const input = root.getElementById ? root.getElementById(targetId) : document.getElementById(targetId);
      if (!input) return;

      btn.addEventListener('click', () => {
        const isHidden = input.type === 'password';
        input.type = isHidden ? 'text' : 'password';
        btn.textContent = isHidden ? '🙈' : '👁️';
        btn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
      });
    });
  }

  function wire() {
    const form = document.getElementById('signup-form');
    if (!form) return;

    const name = document.getElementById('name');
    const phone = document.getElementById('phone');
    const email = document.getElementById('email');
    const password = document.getElementById('password');
    const confirm = document.getElementById('confirm');
    const terms = document.getElementById('terms');
    const submitBtn = document.getElementById('submit-btn');

    // Enable eye toggle
    setupPasswordToggles(document);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const nameVal = name.value.trim();
      const phoneVal = phone.value.trim();
      const emailVal = email.value.trim();
      const passVal = password.value;
      const confirmVal = confirm.value;

      const nameErr = validateName(nameVal);
      const phoneErr = validatePhone(phoneVal);
      const emailErr = validateEmail(emailVal);
      const passErr = validatePassword(passVal);
      const confirmErr = validateConfirm(passVal, confirmVal);
      const termsErr = terms && terms.checked ? '' : 'Please accept the terms';

      setText('name-error', nameErr);
      setText('phone-error', phoneErr);
      setText('email-error', emailErr);
      setText('password-error', passErr);
      setText('confirm-error', confirmErr);

      if (termsErr) {
        // If you have a <div id="terms-error">, set it there; else alert is fine
        alert(termsErr);
      }

      if (nameErr || phoneErr || emailErr || passErr || confirmErr || termsErr) return;

      submitBtn.disabled = true;
      const prev = submitBtn.textContent;
      submitBtn.textContent = 'Creating…';

      try {
        const cred = await createUserWithEmailAndPassword(auth, emailVal, passVal);
        await setDoc(doc(db, "users", cred.user.uid), {
          name: nameVal,
          phone: phoneVal,
          email: emailVal,
          createdAt: new Date().toISOString()
        });

        alert("Account created successfully!");
        window.location.href = "./index.html";

      } catch (err) {
        alert(err.message || "Sign-up failed");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = prev;
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wire);
  } else {
    wire();
  }

})();
