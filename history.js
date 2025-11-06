import { auth, db } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js";
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";

(function(){
  const $ = (id) => document.getElementById(id);

  let uid = null;

  onAuthStateChanged(auth, (user) => {
    if (!user) {
      window.location.href = "./index.html";
      return;
    }
    uid = user.uid;
    init();
  });

  function toast(m, type="info"){
    const n = document.createElement("div");
    n.className = "toast";
    n.style.background = type==="success" ? "var(--fc-success)" : type==="error" ? "var(--fc-danger)" : "var(--fc-primary)";
    n.style.color = "#fff";
    n.textContent = m;
    document.body.appendChild(n);
    setTimeout(()=>{ n.style.opacity="0"; setTimeout(()=>n.remove(),300);}, 2500);
  }

  function fmt(d) {
    if (!d) return "";
    const date = new Date(d);
    if (isNaN(date.getTime())) return String(d);
    const now = new Date();
    const diffMs = now - date;
    const mins = Math.floor(diffMs/60000);
    const hrs = Math.floor(mins/60);
    if (mins < 60) return `${mins} minutes ago`;
    if (hrs < 24) return `${hrs} hours ago`;
    return date.toLocaleString();
  }

  function renderContrib(list) {
    const host = $("list-contrib");
    if (!host) return;
    if (!list.length) {
      host.classList.add("history-empty");
      host.innerHTML = "No contributions yet.";
      return;
    }
    host.classList.remove("history-empty");
    host.innerHTML = list.map(i => `
      <div class="row-slim">
        <div>
          <div><strong>${i.mealName || i.mealType || "Untitled"}</strong> <span class="pill">${i.quantity || 0} servings</span></div>
          <div class="muted-xs">${i.location || ""}</div>
          <div class="muted-xs">Prepared ${fmt(i.preparedAt)}</div>
        </div>
        <div class="muted-xs">${i.status || "available"}</div>
      </div>
    `).join("");
  }

  function renderClaims(list) {
    const host = $("list-claims");
    if (!host) return;
    if (!list.length) {
      host.classList.add("history-empty");
      host.innerHTML = "No claims yet.";
      return;
    }
    host.classList.remove("history-empty");
    host.innerHTML = list.map(i => `
      <div class="row-slim">
        <div>
          <div><strong>${i.mealName || i.mealType || "Untitled"}</strong> <span class="pill">${i.quantity || 0} servings</span></div>
          <div class="muted-xs">${i.contributorName || ""} • ${i.location || ""}</div>
          <div class="muted-xs">
            ${i.status === "pending" ? "Requested" : i.status === "claimed" ? "Accepted" : (i.status || "")}
            ${i.claimedAt ? `· ${fmt(i.claimedAt)}` : ""}
          </div>
        </div>
        <div class="muted-xs">${i.status || ""}</div>
      </div>
    `).join("");
  }

  function safeSetText(id, val) {
    const el = $(id);
    if (el) el.textContent = String(val ?? 0);
  }

  function init() {
    // Initialize counters as 0 so the UI shows numbers immediately
    safeSetText("stat-contrib", 0);
    safeSetText("stat-claimed", 0);
    safeSetText("stat-pending", 0);

    // logout
    const logoutLink = document.getElementById("logout-link");
    if (logoutLink) {
      logoutLink.addEventListener("click", async(e) => {
        e.preventDefault();
        try { await signOut(auth); } catch(_){}
        window.location.href = "./index.html";
      });
    }

    // ---- Your Contributions (by me) ----
    // If you see an index error in the console,
    // temporarily remove orderBy("createdAt","desc") to test,
    // then create the suggested Firestore index.
    const qContrib = query(
      collection(db, "foods"),
      where("contributorId", "==", uid),
      orderBy("createdAt", "desc")
    );

    onSnapshot(qContrib,
      (snap) => {
        const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        safeSetText("stat-contrib", items.length);
        const pending = items.filter(i => i.status === "pending").length;
        safeSetText("stat-pending", pending);
        renderContrib(items);
      },
      (err) => {
        console.error("Contrib snapshot error:", err);
        toast("Unable to load your contributions (check Firestore rules/index).", "error");
        // Fallback: at least show zeros
        safeSetText("stat-contrib", 0);
        safeSetText("stat-pending", 0);
        renderContrib([]);
      }
    );

    // ---- Claims (made by me) ----
    const qClaims = query(
      collection(db, "foods"),
      where("claimerId", "==", uid),
      orderBy("claimedAt", "desc")
    );

    onSnapshot(qClaims,
      (snap) => {
        const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        const claimedCount = items.filter(i => i.status === "claimed").length;
        safeSetText("stat-claimed", claimedCount);
        renderClaims(items);
      },
      (err) => {
        console.error("Claims snapshot error:", err);
        toast("Unable to load your claims (check Firestore rules/index).", "error");
        safeSetText("stat-claimed", 0);
        renderClaims([]);
      }
    );
  }
})();
