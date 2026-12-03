import { db, auth } from "./firebase.js";
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, collection, query, where, getDocs
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged, updateProfile } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const nameInput = document.getElementById("p-name");
const phoneInput = document.getElementById("p-phone");
const emailInput = document.getElementById("p-email");
const roleInput = document.getElementById("p-role");
const note = document.getElementById("p-note");
const msg = document.getElementById("p-msg");
const saveBtn = document.getElementById("save-btn");
const enqSection = document.getElementById("my-enq-section");
const enqDiv = document.getElementById("my-enquiries");

let currentUser = null;
let docExists = false;

const statusLabels = {
  pending: "Pending",
  confirmed: "Confirmed",
  declined: "Declined"
};

async function loadMyEnquiries() {
  enqSection.style.display = "block";
  enqDiv.innerHTML = "<p>Loading...</p>";

  try {
    const q = query(collection(db, "enquiries"), where("userId", "==", currentUser.uid));
    const snapshot = await getDocs(q);

    enqDiv.innerHTML = "";

    if (snapshot.empty) {
      enqDiv.innerHTML = "<p>You haven't sent any enquiries yet.</p>";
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

      const message = document.createElement("p");
      message.textContent = "💬 " + e.message;

      info.appendChild(tag);
      info.appendChild(title);
      info.appendChild(message);

      const actions = document.createElement("div");
      actions.className = "my-actions";
      const view = document.createElement("a");
      view.href = "details.html?id=" + e.propertyId;
      view.textContent = "View property";
      actions.appendChild(view);

      row.appendChild(info);
      row.appendChild(actions);
      enqDiv.appendChild(row);
    });
  } catch (error) {
    console.error(error);
    enqDiv.innerHTML = "<p>Could not load your enquiries. Check the Console.</p>";
  }
}

const wishSection = document.getElementById("wish-section");
const wishDiv = document.getElementById("my-wishlist");

async function loadWishlist() {
  wishSection.style.display = "block";
  wishDiv.innerHTML = "<p>Loading...</p>";

  try {
    const q = query(collection(db, "wishlist"), where("userId", "==", currentUser.uid));
    const snapshot = await getDocs(q);

    wishDiv.innerHTML = "";

    if (snapshot.empty) {
      wishDiv.innerHTML = "<p>Nothing saved yet. Tap 🤍 on a property to save it here.</p>";
      return;
    }

    const items = [];
    snapshot.forEach(function (d) {
      const item = d.data();
      item.docId = d.id;
      items.push(item);
    });
    items.sort(function (a, b) { return b.createdAt - a.createdAt; });

    items.forEach(function (w) {
      const row = document.createElement("div");
      row.className = "my-property";

      const info = document.createElement("div");

      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = w.type;

      const title = document.createElement("h3");
      title.textContent = w.icon + " " + w.title;

      const where2 = document.createElement("p");
      where2.textContent = "📍 " + w.area + ", " + w.city;

      const price = document.createElement("p");
      price.className = "price";
      price.textContent = w.price;

      info.appendChild(tag);
      info.appendChild(title);
      info.appendChild(where2);
      info.appendChild(price);

      const actions = document.createElement("div");
      actions.className = "my-actions";

      const view = document.createElement("a");
      view.href = "details.html?id=" + w.propertyId;
      view.textContent = "View";

      const removeBtn = document.createElement("button");
      removeBtn.textContent = "Remove";
      removeBtn.addEventListener("click", async function () {
        try {
          await deleteDoc(doc(db, "wishlist", w.docId));
          loadWishlist();
        } catch (error) {
          console.error(error);
          alert("Could not remove. Please try again.");
        }
      });

      actions.appendChild(view);
      actions.appendChild(removeBtn);
      row.appendChild(info);
      row.appendChild(actions);
      wishDiv.appendChild(row);
    });
  } catch (error) {
    console.error(error);
    wishDiv.innerHTML = "<p>Could not load your wishlist. Check the Console.</p>";
  }
}

onAuthStateChanged(auth, async function (user) {
  if (!user) {
    window.location.href = "login.html?next=profile.html";
    return;
  }

  currentUser = user;
  let data = {};

  try {
    const snap = await getDoc(doc(db, "users", user.uid));
    if (snap.exists()) {
      docExists = true;
      data = snap.data();
    }
  } catch (error) {
    console.error(error);
  }

  nameInput.value = data.name || user.displayName || "";
  phoneInput.value = data.phone || "";
  emailInput.value = data.email || user.email;
  roleInput.value = data.role === "owner" ? "Owner" : "User";

  if (data.role === "owner") {
    note.textContent = "Your listed properties and enquiries are on your Dashboard.";
  } else {
    note.textContent = "";
    loadMyEnquiries();
    loadWishlist();
  }
});

saveBtn.addEventListener("click", async function () {
  const name = nameInput.value.trim();
  const phone = phoneInput.value.trim();

  msg.style.color = "#c0392b";
  msg.textContent = "";

  if (name === "") {
    msg.textContent = "Please enter your name.";
    return;
  }
  if (!/^[6-9]\d{9}$/.test(phone)) {
    msg.textContent = "Please enter a valid 10-digit mobile number.";
    return;
  }

  saveBtn.disabled = true;

  try {
    const ref = doc(db, "users", currentUser.uid);

    if (docExists) {
      await updateDoc(ref, { name: name, phone: phone });
    } else {
      await setDoc(ref, {
        name: name,
        email: currentUser.email,
        phone: phone,
        role: "user",
        createdAt: Date.now()
      });
      docExists = true;
    }

    await updateProfile(currentUser, { displayName: name });

    msg.style.color = "#1e6f5c";
    msg.textContent = "Profile updated!";
  } catch (error) {
    console.error(error);
    msg.textContent = "Could not save. Please try again.";
  }

  saveBtn.disabled = false;
});