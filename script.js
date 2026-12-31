const $ = id => document.getElementById(id);
let books = [];
try { books = JSON.parse(localStorage.getItem("books")) || []; } catch (e) {}

// HTML injection தடுக்க
const safe = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function render() {
  const q = $("search").value.toLowerCase();
  $("list").innerHTML = books
    .filter(b => (b.title + " " + b.author + " " + b.member).toLowerCase().includes(q))
    .map(b => {
      const late = b.member && Date.now() > b.due;
      const status = b.member
        ? `${safe(b.member)}, due ${new Date(b.due).toLocaleDateString()}${late ? " (overdue)" : ""}`
        : "Available";
      return `<tr><td>${safe(b.title)}</td><td>${safe(b.author)}</td>
        <td class="${late ? "late" : ""}">${status}</td>
        <td><button data-act="toggle" data-id="${b.id}">${b.member ? "Return" : "Issue"}</button>
        <button data-act="delete" data-id="${b.id}">Delete</button></td></tr>`;
    }).join("") || `<tr><td colspan="4">No books found. Add a book above.</td></tr>`;
  const issued = books.filter(b => b.member).length;
  $("stats").textContent = `Total: ${books.length} | Issued: ${issued} | Available: ${books.length - issued}`;
}

function save() {
  localStorage.setItem("books", JSON.stringify(books));
  render();
}

$("addForm").addEventListener("submit", e => {
  e.preventDefault();
  const title = $("title").value.trim(), author = $("author").value.trim();
  if (!title || !author) return;
  books.push({ id: Date.now(), title, author, member: "", due: 0 });
  e.target.reset();
  save();
});

$("list").addEventListener("click", e => {
  const { act, id } = e.target.dataset;
  const book = books.find(b => b.id == id);
  if (!book) return;
  if (act === "delete") {
    if (!confirm("Delete this book?")) return;
    books = books.filter(b => b !== book);
  } else if (book.member) {
    book.member = "";
  } else {
    const name = (prompt("Member name:") || "").trim();
    if (!name) return;
    book.member = name;
    book.due = Date.now() + 14 * 24 * 60 * 60 * 1000; // 14 நாட்கள்
  }
  save();
});

$("search").addEventListener("input", render);
render();
