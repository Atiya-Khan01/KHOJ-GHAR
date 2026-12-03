import { loadProperties } from "./firebase.js";

const params = new URLSearchParams(window.location.search);
const type = params.get("type");
const search = params.get("search");

const titles = {
  "Rent": "Houses for Rent",
  "Lease": "Houses on Lease",
  "Buy": "Properties to Buy",
  "PG": "PGs & Hostels",
  "Commercial": "Commercial Spaces",
  "Plot": "Plots & Land",
  "New Project": "New Projects"
};

const listingsDiv = document.getElementById("listings");
listingsDiv.innerHTML = "<p>Loading properties...</p>";

const allProperties = await loadProperties();
let baseList = allProperties;

if (type) {
  baseList = baseList.filter(function (p) { return p.type === type; });
  document.getElementById("page-title").textContent = titles[type] || "Properties";
}

if (search) {
  const words = search.toLowerCase();
  baseList = baseList.filter(function (p) {
    return (
      p.city.toLowerCase().includes(words) ||
      p.area.toLowerCase().includes(words) ||
      p.title.toLowerCase().includes(words)
    );
  });
  document.getElementById("page-title").textContent = 'Results for "' + search + '"';
}

if (!type && !search) {
  document.getElementById("page-title").textContent = "All Properties";
}

function priceToNumber(text) {
  const t = text.toLowerCase().replace(/,/g, "");
  const match = t.match(/[\d.]+/);
  if (!match) return 0;
  let num = parseFloat(match[0]);
  if (t.includes("cr")) num = num * 10000000;
  else if (t.includes("lakh")) num = num * 100000;
  return num;
}

const textInput = document.getElementById("filter-text");
const priceInput = document.getElementById("filter-price");

function showList(list) {
  listingsDiv.innerHTML = "";

  if (list.length === 0) {
    listingsDiv.innerHTML = "<p>No properties found.</p>";
    return;
  }

  list.forEach(function (p) {
    let advance = "";
    if (p.deposit) {
      advance = "<p>💰 Advance: " + p.deposit + "</p>";
    }

    listingsDiv.innerHTML += `
      <div class="property-card">
        <div class="property-img">${p.icon}</div>
        <div class="property-info">
          <span class="tag">${p.type}</span>
          <h3>${p.title}</h3>
          <p>📍 ${p.area}, ${p.city}</p>
          <p class="price">${p.price}</p>
          ${advance}
          <button onclick="window.location.href='details.html?id=${p.id}'">View Details</button>
        </div>
      </div>
    `;
  });
}

function applyFilters() {
  const text = textInput.value.trim().toLowerCase();
  const maxPrice = Number(priceInput.value);

  const result = baseList.filter(function (p) {
    const textOk =
      text === "" ||
      p.city.toLowerCase().includes(text) ||
      p.area.toLowerCase().includes(text) ||
      p.title.toLowerCase().includes(text);

    const priceOk = !maxPrice || priceToNumber(p.price) <= maxPrice;

    return textOk && priceOk;
  });

  showList(result);
}

textInput.addEventListener("input", applyFilters);
priceInput.addEventListener("input", applyFilters);

document.getElementById("reset-btn").addEventListener("click", function () {
  textInput.value = "";
  priceInput.value = "";
  showList(baseList);
});

showList(baseList);