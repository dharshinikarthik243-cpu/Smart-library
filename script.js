import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, collection, doc, onSnapshot, addDoc, setDoc, writeBatch } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

const app = initializeApp({
  apiKey: "AIzaSyDTb-MXCqFSA-HLQwy1mRU_v3Gs4DUnNhM",
  authDomain: "smart-library-309bd.firebaseapp.com",
  projectId: "smart-library-309bd",
  storageBucket: "smart-library-309bd.firebasestorage.app",
  messagingSenderId: "1019803482386",
  appId: "1:1019803482386:web:6adc92d37732e1aefe1bcb"
});
const OWNER = "bfHcqCfYkRW7b44PL8nslybWI8w2";
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);

let books = [], members = {}, isOwner = false, stopLoans = null;

const safe = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const showError = e => { $("msg").textContent = "Something went wrong: " + (e.code || e.message); };
const run = p => { $("msg").textContent = ""; return p.catch(showError); };

function render() {
  const q = $("search").value.toLowerCase();
  const rows = books
    .filter(b => (b.title + " " + b.author + " " + (members[b.id] || "")).toLowerCase().includes(q))
    .map(b => {
      const late = b.issued && Date.now() > b.due;
      let status = "Available";
      if (b.issued) {
        const who = isOwner && members[b.id] ? safe(members[b.id]) + ", " : "Issued, ";
        status = `${who}due ${new Date(b.due).toLocaleDateString("en-GB")}${late ? " (overdue)" : ""}`;
      }
      const actions = isOwner
        ? `<td><button data-act="toggle" data-id="${b.id}">${b.issued ? "Return" : "Issue"}</button>
           <button data-act="delete" data-id="${b.id}">Delete</button></td>` : "";
      return `<tr><td>${safe(b.title)}</td><td>${safe(b.author)}</td><td class="${late ? "late" : ""}">${status}</td>${actions}</tr>`;
    });
  $("list").innerHTML = rows.join("") || `<tr><td colspan="4">No books found.</td></tr>`;
  const issued = books.filter(b => b.issued).length;
  $("stats").textContent = `Total: ${books.length} | Issued: ${issued} | Available: ${books.length - issued}`;
}

onSnapshot(collection(db, "books"), snap => {
  books = snap.docs.map(d => ({ ...d.data(), id: d.id }));
  render();
}, showError);

onSnapshot(doc(db, "profile", "main"), snap => {
  const p = snap.data() || {};
  $("pName").textContent = p.name || "Profile not added yet";
  $("pAbout").textContent = p.about || "";
  $("pContact").textContent = p.contact || "";
  $("fName").defaultValue = p.name || "";
  $("fAbout").defaultValue = p.about || "";
  $("fContact").defaultValue = p.contact || "";
}, showError);

function showEdit(open) {
  $("profileForm").hidden = !open;
  $("editProfile").hidden = open || !isOwner;
}
$("editProfile").addEventListener("click", () => showEdit(true));
$("cancelEdit").addEventListener("click", () => { $("profileForm").reset(); showEdit(false); });

onAuthStateChanged(auth, user => {
  isOwner = user?.uid === OWNER;
  document.querySelectorAll(".owner").forEach(el => el.hidden = !isOwner);
  $("openLogin").hidden = isOwner;
  if (isOwner) $("loginBox").close();
  if (stopLoans) { stopLoans(); stopLoans = null; }
  showEdit(false);
  members = {};
  if (isOwner) {
    stopLoans = onSnapshot(collection(db, "loans"), snap => {
      members = Object.fromEntries(snap.docs.map(d => [d.id, d.data().member]));
      render();
    }, showError);
  }
  render();
});

$("openLogin").addEventListener("click", () => { $("loginMsg").textContent = ""; $("loginBox").showModal(); });
$("closeLogin").addEventListener("click", () => $("loginBox").close());
$("loginForm").addEventListener("submit", e => {
  e.preventDefault();
  $("loginMsg").textContent = "";
  signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value)
    .then(() => e.target.reset())
    .catch(err => {
      $("loginMsg").textContent = err.code === "auth/invalid-credential"
        ? "Wrong email or password." : "Could not log in: " + err.code;
    });
});
$("logout").addEventListener("click", () => run(signOut(auth)));

$("profileForm").addEventListener("submit", e => {
  e.preventDefault();
  run(setDoc(doc(db, "profile", "main"), {
    name: $("fName").value.trim(),
    about: $("fAbout").value.trim(),
    contact: $("fContact").value.trim()
  }).then(() => showEdit(false)));
});

$("addForm").addEventListener("submit", e => {
  e.preventDefault();
  const title = $("title").value.trim(), author = $("author").value.trim();
  if (!title || !author) return;
  e.target.reset();
  run(addDoc(collection(db, "books"), { title, author, issued: false, due: 0 }));
});

$("list").addEventListener("click", e => {
  const { act, id } = e.target.dataset;
  const book = books.find(b => b.id === id);
  if (!book || !isOwner) return;
  const batch = writeBatch(db);
  const bookRef = doc(db, "books", id), loanRef = doc(db, "loans", id);
  if (act === "delete") {
    if (!confirm("Delete this book?")) return;
    batch.delete(bookRef);
    batch.delete(loanRef);
  } else if (book.issued) {
    batch.update(bookRef, { issued: false, due: 0 });
    batch.delete(loanRef);
  } else {
    const member = (prompt("Member name:") || "").trim();
    if (!member) return;
    batch.update(bookRef, { issued: true, due: Date.now() + 14 * 24 * 60 * 60 * 1000 });
    batch.set(loanRef, { member });
  }
  run(batch.commit());
});

$("search").addEventListener("input", render);
