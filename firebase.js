import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, collection, getDocs, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyCVEG9cOQjk3CgbDLcPFUZByX8XHBxb1xk",
  authDomain: "khoj-ghar.firebaseapp.com",
  projectId: "khoj-ghar",
  storageBucket: "khoj-ghar.firebasestorage.app",
  messagingSenderId: "312580661342",
  appId: "1:312580661342:web:d5b4657c73cf7b8748d4cf"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

// returns "owner" or "user" (anyone without a saved role counts as a user)
export async function getUserRole(uid) {
  try {
    const snap = await getDoc(doc(db, "users", uid));
    if (snap.exists()) return snap.data().role;
  } catch (error) {
    console.error("Could not read role:", error);
  }
  return "user";
}

// sample properties (from data.js) + everything saved in the database
export async function loadProperties() {
  const all = properties.slice();

  try {
    const snapshot = await getDocs(collection(db, "properties"));
    snapshot.forEach(function (d) {
      const item = d.data();
      item.id = d.id;
      all.push(item);
    });
  } catch (error) {
    console.error("Could not load from database:", error);
  }

  return all;
}