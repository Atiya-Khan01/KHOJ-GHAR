import { auth, getUserRole } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const bar = document.createElement("div");
bar.className = "auth-bar";
document.body.prepend(bar);

let page = window.location.pathname.split("/").pop() || "index.html";
if (!/^[a-z]+\.html$/.test(page)) {
  page = "index.html";
}

onAuthStateChanged(auth, async function (user) {
  const listCard = document.querySelector(".list-card");

  if (user) {
    const role = await getUserRole(user.uid);
    bar.innerHTML = "";

    const hello = document.createElement("span");
    hello.textContent = "Hi, " + (user.displayName || user.email) + (role === "owner" ? " (Owner)" : "");
    bar.appendChild(hello);
    const profileLink = document.createElement("a");
    profileLink.href = "profile.html";
    profileLink.textContent = "Profile";
    profileLink.style.marginLeft = "12px";
    bar.appendChild(profileLink);

    if (role === "owner") {
      const dash = document.createElement("a");
      dash.href = "dashboard.html";
      dash.textContent = "Dashboard";
      dash.style.marginLeft = "12px";
      bar.appendChild(dash);
    }

    const logoutBtn = document.createElement("button");
    logoutBtn.textContent = "Logout";
    logoutBtn.addEventListener("click", async function () {
      await signOut(auth);
      window.location.href = "index.html";
    });
    bar.appendChild(logoutBtn);

    if (listCard) {
      if (role === "owner") {
        listCard.href = "dashboard.html";
        listCard.textContent = "📊 Owner Dashboard";
      } else {
        listCard.style.display = "none";
      }
    }
  } else {
    bar.innerHTML = "";
    const loginLink = document.createElement("a");
    loginLink.href = "login.html?next=" + page;
    loginLink.textContent = "Login";

    const divider = document.createElement("span");
    divider.textContent = " / ";
    divider.style.margin = "0 6px";

    const signupLink = document.createElement("a");
    signupLink.href = "signup.html?next=" + page;
    signupLink.textContent = "Sign up";

    bar.appendChild(loginLink);
    bar.appendChild(divider);
    bar.appendChild(signupLink);

    if (listCard) {
      listCard.href = "login.html?next=dashboard.html";
    }
  }
});