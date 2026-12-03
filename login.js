import { auth, getUserRole } from "./firebase.js";
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const authBtn = document.getElementById("auth-btn");
const errorMsg = document.getElementById("error-msg");
const pwInput = document.getElementById("password");
const toggleBtn = document.getElementById("toggle-pw");

// where to go after login (only simple page names like list.html)
const params = new URLSearchParams(window.location.search);
let next = params.get("next");
if (next && !/^[a-z]+\.html$/.test(next)) {
  next = null;
}

// keep the "next" page when moving to the signup page
if (next) {
  document.getElementById("switch-link").href = "signup.html?next=" + next;
}

function friendlyError(code) {
  const messages = {
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/invalid-credential": "Wrong email or password.",
    "auth/user-not-found": "No account found with this email.",
    "auth/wrong-password": "Wrong email or password.",
    "auth/too-many-requests": "Too many attempts. Please wait a bit and try again."
  };
  return messages[code] || "Something went wrong. Please try again.";
}

async function loginUser() {
  const email = document.getElementById("email").value.trim();
  const password = pwInput.value;

  errorMsg.textContent = "";

  if (email === "" || password === "") {
    errorMsg.textContent = "Please enter your email and password.";
    return;
  }

  authBtn.disabled = true;

  try {
    const result = await signInWithEmailAndPassword(auth, email, password);
    const role = await getUserRole(result.user.uid);

    if (next) {
      window.location.href = next;
    } else if (role === "owner") {
      window.location.href = "dashboard.html";
    } else {
      window.location.href = "index.html";
    }
  } catch (error) {
    console.error(error);
    errorMsg.textContent = friendlyError(error.code);
    authBtn.disabled = false;
  }
}

authBtn.addEventListener("click", loginUser);

pwInput.addEventListener("keydown", function (e) {
  if (e.key === "Enter") loginUser();
});

// show / hide password
toggleBtn.addEventListener("click", function () {
  if (pwInput.type === "password") {
    pwInput.type = "text";
    toggleBtn.textContent = "🙈";
  } else {
    pwInput.type = "password";
    toggleBtn.textContent = "👁️";
  }
});

// forgot password
document.getElementById("forgot-link").addEventListener("click", async function (e) {
  e.preventDefault();
  errorMsg.textContent = "";

  const email = document.getElementById("email").value.trim();
  if (email === "") {
    errorMsg.textContent = "Type your email above first, then click Forgot password.";
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    alert("If an account exists for this email, a reset link has been sent. Check your inbox and also your spam folder.");
  } catch (error) {
    console.error(error);
    errorMsg.textContent = friendlyError(error.code);
  }
});