import { auth, db } from "./firebase.js";
import {
  createUserWithEmailAndPassword,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const authBtn = document.getElementById("auth-btn");
const errorMsg = document.getElementById("error-msg");
const pwInput = document.getElementById("password");
const toggleBtn = document.getElementById("toggle-pw");

const params = new URLSearchParams(window.location.search);
let next = params.get("next");
if (next && !/^[a-z]+\.html$/.test(next)) {
  next = null;
}

if (next) {
  document.getElementById("switch-link").href = "login.html?next=" + next;
}

function friendlyError(code) {
  const messages = {
    "auth/email-already-in-use": "This email already has an account. Try logging in.",
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Please wait a bit and try again."
  };
  return messages[code] || "Something went wrong. Please try again.";
}

async function signUpUser() {
  const name = document.getElementById("name").value.trim();
  const phone = document.getElementById("phone").value.trim();
  const role = document.getElementById("role").value;
  const email = document.getElementById("email").value.trim();
  const password = pwInput.value;

  errorMsg.textContent = "";

  if (name === "") {
    errorMsg.textContent = "Please enter your name.";
    return;
  }
  if (!/^[6-9]\d{9}$/.test(phone)) {
    errorMsg.textContent = "Please enter a valid 10-digit mobile number.";
    return;
  }
  if (email === "" || password === "") {
    errorMsg.textContent = "Please enter your email and password.";
    return;
  }

  authBtn.disabled = true;

  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(result.user, { displayName: name });
    await setDoc(doc(db, "users", result.user.uid), {
      name: name,
      email: email,
      phone: phone,
      role: role,
      createdAt: Date.now()
    });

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

authBtn.addEventListener("click", signUpUser);

pwInput.addEventListener("keydown", function (e) {
  if (e.key === "Enter") signUpUser();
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