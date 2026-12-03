import { loadProperties, auth, db, getUserRole } from "./firebase.js";
import { collection, addDoc, doc, getDoc, setDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { showLocation } from "./location.js";

const params = new URLSearchParams(window.location.search);
const id = params.get("id");

const detailsDiv = document.getElementById("details");
detailsDiv.innerHTML = "<p style='padding:20px'>Loading...</p>";

const allProperties = await loadProperties();
const p = allProperties.find(function (item) {
  return String(item.id) === id;
});

if (!p) {
  detailsDiv.innerHTML = "<p style='padding:20px'>Property not found.</p>";
} else {
  let advance = "";
  if (p.deposit) {
    advance = "<p>💰 Advance: " + p.deposit + "</p>";
  }

  let amenitiesHtml = "";
  (p.amenities || []).forEach(function (a) {
    amenitiesHtml += "<span class='amenity'>✔️ " + a + "</span>";
  });

  detailsDiv.innerHTML = `
    <div class="details-img">${p.icon}</div>
    <div class="details-body">
      <span class="tag">${p.type}</span>
      <h2>${p.title}</h2>
      <div id="wish-box"></div>
      <p>📍 ${p.area}, ${p.city}</p>
      <p class="price">${p.price}</p>
      ${advance}
      <p>📐 Size: ${p.size || "Not specified"}</p>

      <h3>About this property</h3>
      <p>${p.description || ""}</p>

      <h3>Amenities</h3>
      <div class="amenities">${amenitiesHtml}</div>

      <h3>Location</h3>
      <div id="location-box"></div>

      <h3>Interested?</h3>
      <div id="enquiry-box"></div>
    </div>
  `;

  showLocation(p, document.getElementById("location-box"));

  const wishBox = document.getElementById("wish-box");
  const box = document.getElementById("enquiry-box");

  function showText(text) {
    box.innerHTML = "";
    const para = document.createElement("p");
    para.textContent = text;
    box.appendChild(para);
  }

  // ---------- wishlist (users only) ----------
  onAuthStateChanged(auth, async function (user) {
    wishBox.innerHTML = "";
    if (!user) return;
    if (p.ownerId && user.uid === p.ownerId) return;

    const role = await getUserRole(user.uid);
    if (role === "owner") return;

    const wishRef = doc(db, "wishlist", user.uid + "_" + String(p.id));
    let saved = false;

    try {
      saved = (await getDoc(wishRef)).exists();
    } catch (error) {
      console.error(error);
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "wish-btn";

    function paint() {
      btn.textContent = saved ? "❤️ Saved to wishlist" : "🤍 Add to wishlist";
    }
    paint();

    btn.addEventListener("click", async function () {
      btn.disabled = true;
      try {
        if (saved) {
          await deleteDoc(wishRef);
          saved = false;
        } else {
          await setDoc(wishRef, {
            userId: user.uid,
            propertyId: String(p.id),
            title: p.title,
            type: p.type,
            area: p.area,
            city: p.city,
            price: p.price,
            icon: p.icon,
            createdAt: Date.now()
          });
          saved = true;
        }
        paint();
      } catch (error) {
        console.error(error);
        alert("Could not update your wishlist. Please try again.");
      }
      btn.disabled = false;
    });

    wishBox.appendChild(btn);
  });

  // ---------- enquiry ----------
  onAuthStateChanged(auth, async function (user) {
    // sample listings have no real owner
    if (!p.ownerId) {
      showText("This is a sample listing, so enquiries are turned off.");
      return;
    }

    if (!user) {
      box.innerHTML = "";
      const para = document.createElement("p");
      para.textContent = "Please ";
      const link = document.createElement("a");
      link.href = "login.html";
      link.textContent = "log in";
      para.appendChild(link);
      para.appendChild(document.createTextNode(" with a user account to send an enquiry."));
      box.appendChild(para);
      return;
    }

    if (user.uid === p.ownerId) {
      showText("This is your own listing.");
      return;
    }

    const role = await getUserRole(user.uid);
    if (role === "owner") {
      showText("Owner accounts can't send enquiries. Log in with a user account.");
      return;
    }

    box.innerHTML = `
      <textarea id="enq-msg" rows="3" class="enq-text"
        placeholder="Write a message to the owner (e.g. when you want to visit)"></textarea>
      <button id="enq-btn" class="call-btn">Send Enquiry</button>
      <p id="enq-status" class="muted"></p>
    `;

    document.getElementById("enq-btn").addEventListener("click", async function () {
      const msgInput = document.getElementById("enq-msg");
      const status = document.getElementById("enq-status");
      const btn = document.getElementById("enq-btn");
      const message = msgInput.value.trim();

      if (message === "") {
        status.textContent = "Please write a short message.";
        return;
      }

      btn.disabled = true;

      try {
        const snap = await getDoc(doc(db, "users", user.uid));
        const profile = snap.exists() ? snap.data() : {};

        await addDoc(collection(db, "enquiries"), {
          propertyId: p.id,
          propertyTitle: p.title,
          ownerId: p.ownerId,
          userId: user.uid,
          userName: profile.name || user.displayName || user.email,
          userPhone: profile.phone || "",
          message: message,
          status: "pending",
          createdAt: Date.now()
        });

        box.innerHTML = "";
        showText("✅ Enquiry sent! The owner will confirm or decline it. You can track it on your Profile page.");
      } catch (error) {
        console.error(error);
        status.textContent = "Could not send. Please try again.";
        btn.disabled = false;
      }
    });
  });
}