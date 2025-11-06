import { auth, db } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  updateDoc,
  doc
} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";

(function () {
  const $ = (id) => document.getElementById(id);

  /* ---------------- Auto Login Check ---------------- */
  let currentUser = null;
  onAuthStateChanged(auth, (user) => {
    if (!user) {
      window.location.href = "./index.html";
      return;
    }
    currentUser = user;
    init();
  });

  /* ---------------- Utilities ---------------- */
  function toast(message, type = "info") {
    const n = document.createElement("div");
    n.className = "toast";
    n.style.background =
      type === "success" ? "var(--fc-success)" :
      type === "error" ? "var(--fc-danger)" : "var(--fc-primary)";
    n.style.color = "white";
    n.textContent = message;
    document.body.appendChild(n);
    setTimeout(() => { n.style.opacity = "0"; setTimeout(() => n.remove(), 300); }, 2500);
  }

  function formatTime(dateString) {
    if (!dateString) return "";
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffMinutes < 60) return `${diffMinutes} minutes ago`;
    if (diffHours < 24) return `${diffHours} hours ago`;
    return date.toLocaleDateString();
  }

  function digitsOnly(s = "") {
    return String(s || "").replace(/\D+/g, "");
  }

  function sendWhatsApp(phoneRaw, message) {
    let phone = digitsOnly(phoneRaw);

    // If 10 digits → assume India +91
    if (phone.length === 10) phone = "91" + phone;

    if (!phone) {
      toast("Invalid phone number", "error");
      return;
    }
    const url = `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(message || "")}`;
    window.open(url, "_blank");
  }

  /* ---------------- Data State ---------------- */
  let allItems = [];

  function subscribeToFoods() {
    const qFoods = query(collection(db, "foods"), orderBy("createdAt", "desc"));
    onSnapshot(qFoods, (snap) => {
      allItems = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const active = document.querySelector(".filter-btn.active")?.getAttribute("data-filter") || "all";
      renderFiltered(active);
      updateStatistics(allItems);
    });
  }

  /* ---------------- Stats ---------------- */
  function updateStatistics(items) {
    $("total-items-count").textContent = items.length;
    $("available-items-count").textContent = items.filter(i => i.status === "available").length;
    $("claimed-items-count").textContent = items.filter(i => i.status === "claimed").length;
  }

  /* ---------------- Filtering ---------------- */
  function renderFiltered(filter) {
    const items = filter === "all" ? allItems : allItems.filter(i => (i.mealCategory || i.mealType) === filter);
    renderItems(items);
  }

  function setupFilters() {
    const buttons = document.querySelectorAll(".filter-btn");
    buttons.forEach(btn => {
      btn.addEventListener("click", () => {
        buttons.forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        renderFiltered(btn.getAttribute("data-filter"));
      });
    });
  }

  /* ---------------- Claim Modal ---------------- */
  let selectedItemId = null;
  const claimModal = $("claim-modal");
  const nameInput = $("claimer-name");
  const phoneInput = $("claimer-phone");

  window.claimItem = (itemId) => {
    selectedItemId = itemId;
    nameInput.value = "";
    phoneInput.value = "";
    claimModal.style.display = "flex";
  };

  $("cancel-claim-btn").addEventListener("click", () => {
    claimModal.style.display = "none";
  });

  $("send-claim-btn").addEventListener("click", async () => {
    const claimerName = nameInput.value.trim();
    const claimerPhone = phoneInput.value.trim();

    if (!claimerName || !claimerPhone) {
      toast("Enter your name and WhatsApp number.", "error");
      return;
    }

    const item = allItems.find(i => i.id === selectedItemId);
    if (!item) return;
    if (item.status !== "available") {
      toast("Item no longer available.", "error");
      return;
    }

    await updateDoc(doc(db, "foods", item.id), {
      status: "pending",
      claimedAt: new Date().toISOString(),
      claimerId: currentUser.uid,
      claimerName,
      claimerPhone
    });
    

    // WhatsApp notify contributor
if (item.contributorContact) {
  const msg = `
Hello ${item.contributorName},

${claimerName} (${claimerPhone}) wants to claim your food:

🍽️ *${item.mealName}*
👥 Quantity: ${item.quantity}
📍 Location: ${item.location}

Please open *LeftOverFoodDistribution* to Accept or Reject.
  `.trim();

  sendWhatsApp(item.contributorContact, msg);
}


    toast("Request sent ✅", "success");
    claimModal.style.display = "none";
  });

  /* ---------------- Accept / Reject ---------------- */
  function canModerate(item) {
    return currentUser && item.contributorId === currentUser.uid;
  }

  window.acceptClaim = async (id) => {
    const item = allItems.find(i => i.id === id);
    if (!item || !canModerate(item)) return toast("Not allowed", "error");

    await updateDoc(doc(db, "foods", id), {
      status: "claimed",
      claimedAt: new Date().toISOString()
    });

    sendWhatsApp(item.claimerPhone, `✅ Your request for "${item.mealName}" was accepted.\nPickup: ${item.location}\nContributor: ${item.contributorName} (${item.contributorContact})`);
    toast("Marked as claimed ✅", "success");
  };

  window.rejectClaim = async (id) => {
    const item = allItems.find(i => i.id === id);
    if (!item || !canModerate(item)) return toast("Not allowed", "error");

    sendWhatsApp(item.claimerPhone, `❌ Your request for "${item.mealName}" was rejected.`);

    await updateDoc(doc(db, "foods", id), {
      status: "available",
      claimedAt: null,
      claimerId: null,
      claimerName: null,
      claimerPhone: null
    });

    toast("Request rejected ✅", "success");
  };

  /* ---------------- Render UI ---------------- */
  function renderItems(items) {
    const grid = $("items-grid");
    const empty = $("no-items");

    if (!items.length) {
      grid.style.display = "none";
      empty.style.display = "block";
      return;
    }
    grid.style.display = "grid";
    empty.style.display = "none";

    grid.innerHTML = items.map(item => `
      <div class="item-card">
        <div class="item-header">
          <h3 class="item-title">${item.mealName}</h3>
          <div class="item-quantity">${item.quantity} servings</div>
        </div>

        <div class="detail-row"><strong>Contributor:</strong> ${item.contributorName}</div>
        <div class="detail-row"><strong>Location:</strong> ${item.location}</div>
        <div class="detail-row"><strong>Contact:</strong> ${item.contributorContact}</div>

        <div class="item-time"><strong>Prepared:</strong> ${formatTime(item.preparedAt)}</div>

        ${item.notes ? `<div class="item-notes">${item.notes}</div>` : ""}

        ${
          item.status === "claimed" ? `<button class="claim-button" disabled>Claimed ✅</button>` :
          item.status === "pending" ? `<button class="claim-button" disabled>Pending⏳</button>
              ${canModerate(item) ? `
              <div class="inline-actions">
                <button class="inline-btn accept" onclick="acceptClaim('${item.id}')">Accept</button>
                <button class="inline-btn reject" onclick="rejectClaim('${item.id}')">Reject</button>
              </div>` : ""}` :
          `<button class="claim-button" onclick="claimItem('${item.id}')">Claim This Item</button>`
        }
      </div>
    `).join("");
  }

  /* ---------------- Logout ---------------- */
  function wireLogout() {
    $("logout-link").addEventListener("click", async (e) => {
      e.preventDefault();
      await signOut(auth);
      window.location.href = "./index.html";
    });
  }

  /* ---------------- Init ---------------- */
  function init() {
    setupFilters();
    subscribeToFoods();
    wireLogout();
  }

})();
