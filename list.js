import { db, auth, getUserRole } from "./firebase.js";
import { collection, addDoc, doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const icons = {
  "Rent": "🏢",
  "Lease": "🔑",
  "Buy": "🏠",
  "PG": "🛏️",
  "Commercial": "🏪",
  "Plot": "🌱",
  "New Project": "🏗️"
};

// edit mode: list.html?edit=PROPERTY_ID
const params = new URLSearchParams(window.location.search);
let editId = params.get("edit");
if (editId && !/^[A-Za-z0-9]+$/.test(editId)) {
  editId = null;
}

let currentUser = null;

// ---------- map ----------
const map = L.map("pick-map").setView([12.9716, 77.5946], 12);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "&copy; OpenStreetMap contributors"
}).addTo(map);

const pinStatus = document.getElementById("pin-status");
let pin = null;

function showPin(lat, lng) {
  pinStatus.style.color = "";
  pinStatus.textContent = "📍 Pin set (" + lat.toFixed(5) + ", " + lng.toFixed(5) + ")";
}

function setPin(lat, lng) {
  if (pin) {
    pin.setLatLng([lat, lng]);
  } else {
    pin = L.marker([lat, lng], { draggable: true }).addTo(map);
    pin.on("dragend", function () {
      const p = pin.getLatLng();
      showPin(p.lat, p.lng);
    });
  }
  showPin(lat, lng);
}

map.on("click", function (e) {
  setPin(e.latlng.lat, e.latlng.lng);
});

document.getElementById("my-loc-btn").addEventListener("click", function () {
  if (!navigator.geolocation) {
    alert("Your browser doesn't support location.");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    function (position) {
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;
      map.setView([lat, lng], 16);
      setPin(lat, lng);
    },
    function () {
      alert("Could not get your location. Allow location access in the browser, or search / click the map instead.");
    }
  );
});

async function searchPlace() {
  const text = document.getElementById("map-search").value.trim();
  if (text === "") return;

  try {
    const url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=" + encodeURIComponent(text);
    const response = await fetch(url);
    const results = await response.json();

    if (results.length === 0) {
      alert("Place not found. Try a different name, or click the map directly.");
      return;
    }

    const lat = parseFloat(results[0].lat);
    const lng = parseFloat(results[0].lon);
    map.setView([lat, lng], 16);
    setPin(lat, lng);
  } catch (error) {
    console.error(error);
    alert("Search failed. Click the map directly instead.");
  }
}

document.getElementById("map-search-btn").addEventListener("click", searchPlace);
document.getElementById("map-search").addEventListener("keydown", function (e) {
  if (e.key === "Enter") {
    e.preventDefault();
    searchPlace();
  }
});

// ---------- deposit is only needed for some types ----------
const typeSelect = document.getElementById("type");
const depositLabel = document.getElementById("deposit-label");
const needsDepositTypes = ["Rent", "Lease", "PG", "Commercial"];

function updateDepositLabel() {
  const needs = needsDepositTypes.includes(typeSelect.value);
  depositLabel.classList.toggle("optional", !needs);
}
typeSelect.addEventListener("change", updateDepositLabel);
updateDepositLabel();

// ---------- fill the form when editing ----------
async function loadForEdit(user) {
  try {
    const snap = await getDoc(doc(db, "properties", editId));

    if (!snap.exists() || snap.data().ownerId !== user.uid) {
      alert("You can only edit your own listings.");
      window.location.href = "dashboard.html";
      return;
    }

    const p = snap.data();
    document.getElementById("title").value = p.title || "";
    typeSelect.value = p.type || "Rent";
    document.getElementById("city").value = p.city || "";
    document.getElementById("area").value = p.area || "";
    document.getElementById("price").value = p.price || "";
    document.getElementById("deposit").value = p.deposit || "";
    document.getElementById("size").value = p.size || "";
    document.getElementById("description").value = p.description || "";
    document.getElementById("amenities").value = (p.amenities || []).join(", ");
    document.getElementById("owner").value = p.owner || "";
    document.getElementById("phone").value = p.phone || "";

    if (typeof p.lat === "number" && typeof p.lng === "number") {
      map.setView([p.lat, p.lng], 16);
      setPin(p.lat, p.lng);
    }

    document.getElementById("page-heading").textContent = "Edit Property";
    document.getElementById("submit-btn").textContent = "Save Changes";
    updateDepositLabel();
  } catch (error) {
    console.error(error);
    alert("Could not load this property for editing.");
    window.location.href = "dashboard.html";
  }
}

// ---------- only logged-in owners can list or edit ----------
onAuthStateChanged(auth, async function (user) {
  if (!user) {
    window.location.href = "login.html?next=list.html";
    return;
  }

  const role = await getUserRole(user.uid);
  if (role !== "owner") {
    alert("Only owner accounts can list properties.");
    window.location.href = "index.html";
    return;
  }

  currentUser = user;

  if (editId) {
    await loadForEdit(user);
  } else {
    const ownerInput = document.getElementById("owner");
    if (ownerInput.value === "" && user.displayName) {
      ownerInput.value = user.displayName;
    }
  }
});

// ---------- required-field checks ----------
function mark(id, bad) {
  document.getElementById(id).style.borderColor = bad ? "#c0392b" : "#ccc";
}

// ---------- submit ----------
document.getElementById("submit-btn").addEventListener("click", async function () {
  if (!currentUser) {
    window.location.href = "login.html?next=list.html";
    return;
  }

  const type = typeSelect.value;
  const needsDeposit = needsDepositTypes.includes(type);

  let missing = false;
  ["title", "city", "area", "price", "size", "owner", "phone"].forEach(function (id) {
    const empty = document.getElementById(id).value.trim() === "";
    mark(id, empty);
    if (empty) missing = true;
  });

  const depositEmpty = needsDeposit && document.getElementById("deposit").value.trim() === "";
  mark("deposit", depositEmpty);
  if (depositEmpty) missing = true;

  if (missing) {
    alert("Please fill in all the fields marked with *.");
    return;
  }

  const title = document.getElementById("title").value.trim();
  const city = document.getElementById("city").value.trim();
  const area = document.getElementById("area").value.trim();
  const price = document.getElementById("price").value.trim();
  const deposit = needsDeposit ? document.getElementById("deposit").value.trim() : "";
  const size = document.getElementById("size").value.trim();
  const description = document.getElementById("description").value.trim();
  const amenities = document.getElementById("amenities").value.split(",").map(function (a) {
    return a.trim();
  }).filter(function (a) { return a !== ""; });
  const owner = document.getElementById("owner").value.trim();
  const phone = document.getElementById("phone").value.replace(/\s/g, "");

  if (!/\d/.test(price)) {
    mark("price", true);
    alert("Price should include a number, like ₹15,000/month or ₹50 Lakh.");
    return;
  }

  if (!/^[6-9]\d{9}$/.test(phone)) {
    mark("phone", true);
    alert("Please enter a valid 10-digit mobile number.");
    return;
  }

  if (!pin) {
    pinStatus.style.color = "#c0392b";
    pinStatus.textContent = "Please drop a pin on the map to show where the property is.";
    document.getElementById("pick-map").scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  const position = pin.getLatLng();

  const fields = {
    title: title,
    type: type,
    city: city,
    area: area,
    price: price,
    deposit: deposit,
    icon: icons[type],
    size: size,
    description: description,
    amenities: amenities,
    owner: owner,
    phone: phone,
    lat: position.lat,
    lng: position.lng
  };

  const btn = document.getElementById("submit-btn");
  btn.disabled = true;

  try {
    if (editId) {
      fields.updatedAt = Date.now();
      await updateDoc(doc(db, "properties", editId), fields);
      alert("Property updated!");
    } else {
      fields.ownerId = currentUser.uid;
      fields.createdAt = Date.now();
      await addDoc(collection(db, "properties"), fields);
      alert("Property saved to the database!");
    }
    window.location.href = "dashboard.html";
  } catch (error) {
    console.error(error);
    alert("Something went wrong. Check the Console for the error.");
    btn.disabled = false;
  }
});