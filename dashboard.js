import { db, auth, getUserRole } from "./firebase.js";
import {
  collection, query, where, getDocs, deleteDoc, updateDoc, doc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const myList = document.getElementById("my-properties");
const enqDiv = document.getElementById("enquiries");
const countEl = document.getElementById("count");
let currentUser = null;

async function loadMine() {
  myList.innerHTML = "<p>Loading...</p>";

  try {
    const q = query(collection(db, "properties"), where("ownerId", "==", currentUser.uid));
    const snapshot = await getDocs(q);

    myList.innerHTML = "";
    countEl.textContent = snapshot.size;

    if (snapshot.empty) {
      myList.innerHTML = "<p>You haven't listed any property yet.</p>";
      return;
    }

    snapshot.forEach(function (d) {
      const p = d.data();

      const row = document.createElement("div");
      row.className = "my-property";

      const info = document.createElement("div");
      info.innerHTML =
        "<span class='tag'>" + p.type + "</span>" +
        "<h3>" + p.title + "</h3>" +
        "<p>📍 " + p.area + ", " + p.city + "</p>" +
        "<p class='price'>" + p.price + "</p>";

      const actions = document.createElement("div");
      actions.className = "my-actions";

      const viewLink = document.createElement("a");
      viewLink.href = "details.html?id=" + d.id;
      viewLink.textContent = "View";

      const delBtn = document.createElement("button");
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", async function () {
        if (!confirm("Delete this listing?")) return;
        await deleteDoc(doc(db, "properties", d.id));
        loadMine();
      });

      const editLink = document.createElement("a");
      editLink.href = "list.html?edit=" + d.id;
      editLink.textContent = "Edit";

      actions.appendChild(viewLink);
      actions.appendChild(editLink);
      actions.appendChild(delBtn);
      row.appendChild(info);
      row.appendChild(actions);
      myList.appendChild(row);
    });
  } catch (error) {
    console.error(error);
    myList.innerHTML = "<p>Could not load your properties. Check the Console.</p>";
  }
}

const statusLabels = {
  pending: "Pending",
  confirmed: "Confirmed",
  declined: "Declined"
};

async function setStatus(enquiryId, status) {
  try {
    await updateDoc(doc(db, "enquiries", enquiryId), { status: status });
    loadEnquiries();
  } catch (error) {
    console.error(error);
    alert("Could not update. Please try again.");
  }
}

async function loadEnquiries() {
  enqDiv.innerHTML = "<p>Loading...</p>";

  try {
    const q = query(collection(db, "enquiries"), where("ownerId", "==", currentUser.uid));
    const snapshot = await getDocs(q);

    enqDiv.innerHTML = "";

    if (snapshot.empty) {
      enqDiv.innerHTML = "<p>No enquiries yet.</p>";
      return;
    }

    const items = [];
    snapshot.forEach(function (d) {
      const item = d.data();
      item.id = d.id;
      items.push(item);
    });
    items.sort(function (a, b) { return b.createdAt - a.createdAt; });

    items.forEach(function (e) {
      const row = document.createElement("div");
      row.className = "my-property";

      const info = document.createElement("div");

      const tag = document.createElement("span");
      tag.className = "tag status-" + e.status;
      tag.textContent = statusLabels[e.status] || e.status;

      const title = document.createElement("h3");
      title.textContent = e.propertyTitle;

      const who = document.createElement("p");
      who.textContent = "👤 " + e.userName + (e.userPhone ? "  ·  📞 " + e.userPhone : "");

      const message = document.createElement("p");
      message.textContent = "💬 " + e.message;

      info.appendChild(tag);
      info.appendChild(title);
      info.appendChild(who);
      info.appendChild(message);
      row.appendChild(info);

      if (e.status === "pending") {
        const actions = document.createElement("div");
        actions.className = "my-actions";

        const confirmBtn = document.createElement("button");
        confirmBtn.textContent = "Confirm";
        confirmBtn.className = "confirm-btn";
        confirmBtn.addEventListener("click", function () { setStatus(e.id, "confirmed"); });

        const declineBtn = document.createElement("button");
        declineBtn.textContent = "Decline";
        declineBtn.addEventListener("click", function () { setStatus(e.id, "declined"); });

        actions.appendChild(confirmBtn);
        actions.appendChild(declineBtn);
        row.appendChild(actions);
      }

      enqDiv.appendChild(row);
    });
  } catch (error) {
    console.error(error);
    enqDiv.innerHTML = "<p>Could not load enquiries. Check the Console.</p>";
  }
}

onAuthStateChanged(auth, async function (user) {
  if (!user) {
    window.location.href = "login.html?next=dashboard.html";
    return;
  }

  const role = await getUserRole(user.uid);
  if (role !== "owner") {
    alert("The dashboard is only for owner accounts.");
    window.location.href = "index.html";
    return;
  }

  currentUser = user;
  loadMine();
  loadEnquiries();
});