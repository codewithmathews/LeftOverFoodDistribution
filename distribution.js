import { auth, db } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js";
import {
  collection,
  addDoc,
  serverTimestamp,
  query,
  where,
  orderBy,
  onSnapshot,
  deleteDoc,
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";

(function () {
  const getEl = (id) => document.getElementById(id);
  const setText = (id, text) => { const el = getEl(id); if (el) el.textContent = text || ""; };

  function showToast(message, type = "info") {
    const n = document.createElement("div");
    n.className = "toast";
    n.style.background = type === "success" ? "var(--fc-success)" : type === "error" ? "var(--fc-danger)" : "var(--fc-primary)";
    n.textContent = message;
    document.body.appendChild(n);
    setTimeout(() => { n.style.opacity = "0"; setTimeout(() => n.remove(), 300); }, 2800);
  }

  // normalize phones to digits (helps later for WhatsApp links)
  function digitsOnly(s = "") { return String(s).replace(/\D+/g, ""); }

  function validate({ contributorName, contactNumber, mealName, mealCategory, quantity, preparedAt, location }) {
    const errors = {};
    if (!contributorName || contributorName.trim().length < 2) errors.contributorName = 'Enter your full name';
    if (!contactNumber || digitsOnly(contactNumber).length < 8) errors.contactNumber = 'Enter a valid contact number';
    if (!mealName || mealName.trim().length < 2) errors.mealName = 'Enter the meal name';
    if (!mealCategory) errors.mealCategory = 'Select a meal category';
    const qty = Number(quantity);
    if (!qty || qty < 1) errors.quantity = 'Enter a valid quantity (1 or more)';
    if (!preparedAt) errors.preparedAt = 'Select prepared time';
    if (!location || location.trim().length < 2) errors.location = 'Enter a location';
    return errors;
  }

  // Render your contributions
  function renderEntriesFromDocs(docs) {
    const container = getEl("entries");
    if (!container) return;
    if (!docs.length) {
      container.innerHTML = '<p class="muted">No entries yet. Add one above.</p>';
      return;
    }

    container.innerHTML = docs.map(d => {
      const e = d.data();
      const when = e.preparedAt ? new Date(e.preparedAt) : null;
      const timeStr = when && !isNaN(when.getTime()) ? when.toLocaleString() : (e.preparedAt || '');
      return `
        <article class="card" data-id="${d.id}">
          <div class="card-header">
            <span class="badge">${e.mealCategory || e.mealType || "Other"}</span>
            <button class="card-delete" aria-label="Delete entry">✕</button>
          </div>
          <div class="card-body">
            <div class="card-row"><strong>Contributor:</strong> ${e.contributorName || 'Anonymous'}</div>
            <div class="card-row"><strong>Contact:</strong> ${e.contributorContact || 'Not provided'}</div>
            <div class="card-row"><strong>Meal:</strong> ${e.mealName || 'Not specified'}</div>
            <div class="card-row"><strong>Serves:</strong> ${e.quantity} people</div>
            <div class="card-row"><strong>Prepared:</strong> ${timeStr}</div>
            <div class="card-row"><strong>Location:</strong> ${e.location}</div>
            ${e.notes ? `<div class="card-row"><strong>Notes:</strong> ${e.notes}</div>` : ''}
          </div>
        </article>
      `;
    }).join("");

    // Delete handlers
    container.querySelectorAll(".card-delete").forEach(btn => {
      btn.addEventListener("click", async (ev) => {
        const card = ev.currentTarget.closest(".card");
        const id = card?.getAttribute("data-id");
        if (!id) return;
        try {
          await deleteDoc(doc(db, "foods", id));
          showToast("Contribution removed.", "success");
        } catch (err) {
          console.error(err);
          showToast("Failed to delete contribution.", "error");
        }
      });
    });
  }

  async function prefillUserProfile(uid) {
    try {
      const snap = await getDoc(doc(db, "users", uid));
      if (snap.exists()) {
        const u = snap.data();
        if (u.name) getEl("contributorName").value = u.name;
        if (u.phone) getEl("contactNumber").value = u.phone;
      }
    } catch (_) {}
  }

  async function handleSubmit(uid, ev) {
    ev.preventDefault();
    const contributorName = getEl('contributorName').value.trim();
    const contactNumber = getEl('contactNumber').value.trim();
    const mealName = getEl('mealName').value.trim();
    const mealCategory = getEl('mealCategory').value;
    const quantity = getEl('quantity').value;
    const preparedAt = getEl('preparedAt').value;
    const location = getEl('location').value.trim();
    const notes = getEl('notes').value.trim();

    const errors = validate({ contributorName, contactNumber, mealName, mealCategory, quantity, preparedAt, location });
    setText('contributorName-error', errors.contributorName);
    setText('contactNumber-error', errors.contactNumber);
    setText('mealName-error', errors.mealName);
    setText('mealCategory-error', errors.mealCategory);
    setText('quantity-error', errors.quantity);
    setText('preparedAt-error', errors.preparedAt);
    setText('location-error', errors.location);
    if (Object.keys(errors).length) return;

    const saveBtn = getEl("save-btn");
    const prev = saveBtn.textContent;
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving…";

    try {
      await addDoc(collection(db, "foods"), {
        // core fields (kept compatible with Available page)
        mealName,
        mealCategory,
        quantity: Number(quantity),
        preparedAt, // string from input; Available uses formatTime wrapper
        location,
        notes,
        status: "available",
        claimedAt: null,

        // contributor identity
        contributorId: uid,
        contributorName,
        contributorContact: digitsOnly(contactNumber), // ✅ normalized

        // metadata
        createdAt: serverTimestamp()
      });

      showToast("Contribution saved!", "success");

      // Clear cart after successful contribution (keeping your behavior)
      localStorage.removeItem("fc_food_basket_v1");

      // reset form but keep contributor details
      getEl('quantity').value = '';
      getEl('preparedAt').value = '';
      getEl('location').value = '';
      getEl('notes').value = '';
      getEl('mealCategory').focus();

    } catch (err) {
      console.error(err);
      showToast("Failed to save. Please try again.", "error");
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = prev;
    }
  }

  function prefillFromCart() {
    const basket = JSON.parse(localStorage.getItem('fc_food_basket_v1') || '[]');
    if (basket.length === 0) return;

    const categoryGroups = basket.reduce((acc, item) => {
      const category = item.category || 'General';
      if (!acc[category]) acc[category] = [];
      acc[category].push(item.name);
      return acc;
    }, {});

    const allItems = basket.map(item => item.name).join(', ');
    const mealName = allItems.length > 50 ? allItems.substring(0, 47) + '...' : allItems;

    const categories = Object.keys(categoryGroups);
    let mealCategory = 'Other';
    const categoryMapping = {
      'Grains & Staples': 'Rice & Grains',
      'Protein Sources': 'Protein',
      'Vegetables': 'Vegetables',
      'Fruits': 'Fruits',
      'Dairy & Eggs': 'Dairy Products',
      'Cooking Essentials': 'Other',
      'General': 'Other'
    };
    if (categories.length > 0) {
      const firstCategory = categories[0];
      mealCategory = categoryMapping[firstCategory] || 'Other';
    }

    const mealNameField = getEl('mealName');
    const mealCategoryField = getEl('mealCategory');
    if (mealNameField) mealNameField.value = mealName;
    if (mealCategoryField) mealCategoryField.value = mealCategory;
  }

  function wireLogout() {
    const link = getEl("logout-link");
    if (!link) return;
    link.addEventListener("click", async (e) => {
      e.preventDefault();
      try {
        await signOut(auth);
        window.location.href = "./index.html";
      } catch (_) {}
    });
  }

  function listenToMyContributions(uid) {
    const q = query(
      collection(db, "foods"),
      where("contributorId", "==", uid),
      orderBy("createdAt", "desc")
    );
    onSnapshot(q, (snap) => {
      renderEntriesFromDocs(snap.docs);
    });
  }

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      window.location.href = "./index.html";
      return;
    }
    await prefillUserProfile(user.uid);
    prefillFromCart();

    const form = getEl("dist-form");
    if (form) form.addEventListener("submit", handleSubmit.bind(null, user.uid));

    listenToMyContributions(user.uid);
    wireLogout();
  });
})();
