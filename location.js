// ---------- helpers ----------
function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = function (x) { return x * Math.PI / 180; };
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.sqrt(a));
}

function formatDistance(m) {
  if (m < 1000) return (Math.round(m / 10) * 10) + " m";
  return (m / 1000).toFixed(1) + " km";
}

// ---------- nearby place types ----------
const categories = [
  { key: "restaurant", label: "🍽️ Restaurants & cafes" },
  { key: "park", label: "🌳 Parks" },
  { key: "school", label: "🏫 Schools" },
  { key: "college", label: "🎓 Colleges" },
  { key: "hospital", label: "🏥 Hospitals, clinics & pharmacies" },
  { key: "shop", label: "🛒 Supermarkets & malls" },
  { key: "office", label: "🏢 Offices & companies" },
  { key: "bus", label: "🚌 Bus stops" },
  { key: "railway", label: "🚆 Railway stations" },
  { key: "metro", label: "🚇 Metro stations" }
];

function classify(t) {
  if (["restaurant", "cafe", "fast_food"].includes(t.amenity)) return "restaurant";
  if (["park", "garden"].includes(t.leisure)) return "park";
  if (["school", "kindergarten"].includes(t.amenity)) return "school";
  if (["college", "university"].includes(t.amenity)) return "college";
  if (["hospital", "clinic", "pharmacy"].includes(t.amenity)) return "hospital";
  if (["supermarket", "mall", "convenience"].includes(t.shop)) return "shop";
  if (t.office) return "office";
  if (t.highway === "bus_stop") return "bus";
  if (t.railway === "station" && (t.station === "subway" || t.subway === "yes")) return "metro";
  if (t.railway === "station" || t.railway === "halt") return "railway";
  return null;
}

const servers = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter"
];

async function runQuery(query) {
  let lastError = null;

  for (const url of servers) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "data=" + encodeURIComponent(query)
      });
      if (!response.ok) throw new Error("Server said " + response.status);
      const json = await response.json();
      return json.elements || [];
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

function fetchNearby(lat, lng) {
  const a = "(around:1000," + lat + "," + lng + ")";
  const query =
    "[out:json][timeout:25];(" +
    "nwr" + a + '["amenity"~"^(restaurant|cafe|fast_food|school|kindergarten|college|university|hospital|clinic|pharmacy)$"];' +
    "nwr" + a + '["leisure"~"^(park|garden)$"];' +
    "nwr" + a + '["shop"~"^(supermarket|mall|convenience)$"];' +
    "nwr" + a + '["office"];' +
    "nwr" + a + '["highway"="bus_stop"];' +
    "nwr" + a + '["railway"~"^(station|halt)$"];' +
    ");out center 300;";
  return runQuery(query);
}

function fetchAirports(lat, lng) {
  const query =
    "[out:json][timeout:25];nwr(around:80000," + lat + "," + lng + ')["aeroway"="aerodrome"]["iata"];out center 20;';
  return runQuery(query);
}

// ---------- main ----------
export function showLocation(p, container) {
  if (typeof p.lat !== "number" || typeof p.lng !== "number") {
    container.textContent = "The owner hasn't added a map location for this listing.";
    return;
  }

  container.innerHTML = `
    <div id="detail-map" class="detail-map"></div>
    <div class="loc-buttons">
      <button type="button" id="my-dist-btn" class="call-btn">📍 Distance from my location</button>
      <a class="call-btn" id="directions-link" target="_blank" rel="noopener">🧭 Get directions</a>
    </div>
    <p id="dist-status" class="muted"></p>
    <h4>Within 1 km of this property</h4>
    <div id="nearby"></div>
    <h4>Airport</h4>
    <div id="airport-box"></div>
    <p class="muted">Place data comes from OpenStreetMap, so some small shops may be missing.</p>
  `;

  document.getElementById("directions-link").href =
    "https://www.google.com/maps/dir/?api=1&destination=" + p.lat + "," + p.lng;

  // map
  const map = L.map("detail-map").setView([p.lat, p.lng], 15);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(map);

  L.marker([p.lat, p.lng]).addTo(map).bindPopup("📍 " + p.title);
  const circle = L.circle([p.lat, p.lng], { radius: 1000, color: "#1e6f5c", weight: 1, fillOpacity: 0.05 }).addTo(map);
  map.fitBounds(circle.getBounds());

  const placeLayer = L.layerGroup().addTo(map);
  let userMarker = null;

  // distance from the user's current location
  const distStatus = document.getElementById("dist-status");

  document.getElementById("my-dist-btn").addEventListener("click", function () {
    if (!navigator.geolocation) {
      distStatus.textContent = "Your browser doesn't support location.";
      return;
    }
    distStatus.textContent = "Getting your location...";

    navigator.geolocation.getCurrentPosition(
      function (pos) {
        const uLat = pos.coords.latitude;
        const uLng = pos.coords.longitude;
        const meters = distanceMeters(uLat, uLng, p.lat, p.lng);

        distStatus.textContent =
          "You are about " + formatDistance(meters) + " from this property (straight line). Use Get directions for the road distance.";

        if (userMarker) map.removeLayer(userMarker);
        userMarker = L.circleMarker([uLat, uLng], { radius: 8, color: "#1565c0", fillOpacity: 0.9 })
          .addTo(map).bindPopup("You are here");

        map.fitBounds(L.latLngBounds([[uLat, uLng], [p.lat, p.lng]]).pad(0.3));
      },
      function () {
        distStatus.textContent = "Could not get your location. Allow location access in the browser and try again.";
      }
    );
  });

  // nearby places
  const nearbyDiv = document.getElementById("nearby");

  function renderNearby(elements) {
    nearbyDiv.innerHTML = "";
    placeLayer.clearLayers();

    const groups = {};
    categories.forEach(function (c) { groups[c.key] = []; });

    elements.forEach(function (el) {
      const tags = el.tags || {};
      const key = classify(tags);
      if (!key) return;

      const eLat = el.lat !== undefined ? el.lat : (el.center ? el.center.lat : null);
      const eLng = el.lon !== undefined ? el.lon : (el.center ? el.center.lon : null);
      if (eLat === null || eLng === null) return;

      groups[key].push({
        name: tags.name || "Unnamed",
        lat: eLat,
        lng: eLng,
        dist: distanceMeters(p.lat, p.lng, eLat, eLng)
      });
    });

    categories.forEach(function (c) {
      const list = groups[c.key].sort(function (a, b) { return a.dist - b.dist; });

      const row = document.createElement("div");
      row.className = "nearby-row";

      const head = document.createElement("strong");
      head.textContent = c.label + ": " + (list.length === 0 ? "none found" : list.length);
      row.appendChild(head);

      list.slice(0, 3).forEach(function (place) {
        const line = document.createElement("div");
        line.className = "nearby-item";
        line.textContent = place.name + " · " + formatDistance(place.dist);
        row.appendChild(line);
      });

      list.forEach(function (place) {
        const popup = document.createElement("div");
        popup.textContent = place.name + " (" + c.label + ")";
        L.circleMarker([place.lat, place.lng], { radius: 5, color: "#f4a300", fillOpacity: 0.9 })
          .addTo(placeLayer).bindPopup(popup);
      });

      nearbyDiv.appendChild(row);
    });
  }

  async function loadNearby() {
    nearbyDiv.textContent = "Looking for places nearby...";
    try {
      const elements = await fetchNearby(p.lat, p.lng);
      renderNearby(elements);
    } catch (error) {
      console.error(error);
      nearbyDiv.innerHTML = "";
      const msg = document.createElement("p");
      msg.textContent = "Couldn't load nearby places right now. ";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "call-btn";
      retry.textContent = "Try again";
      retry.addEventListener("click", loadNearby);
      nearbyDiv.appendChild(msg);
      nearbyDiv.appendChild(retry);
    }
  }

  // nearest airports (straight line, searched up to 80 km)
  const airportDiv = document.getElementById("airport-box");

  async function loadAirports() {
    airportDiv.textContent = "Looking for airports...";
    try {
      const elements = await fetchAirports(p.lat, p.lng);

      const list = [];
      const seen = {};
      elements.forEach(function (el) {
        const tags = el.tags || {};
        const eLat = el.lat !== undefined ? el.lat : (el.center ? el.center.lat : null);
        const eLng = el.lon !== undefined ? el.lon : (el.center ? el.center.lon : null);
        if (eLat === null || eLng === null) return;

        const name = tags.name || tags.iata || "Airport";
        if (seen[name]) return;
        seen[name] = true;

        list.push({ name: name, dist: distanceMeters(p.lat, p.lng, eLat, eLng) });
      });
      list.sort(function (a, b) { return a.dist - b.dist; });

      airportDiv.innerHTML = "";
      const row = document.createElement("div");
      row.className = "nearby-row";

      const head = document.createElement("strong");
      head.textContent = "✈️ Nearest airports: " + (list.length === 0 ? "none found within 80 km" : "");
      row.appendChild(head);

      list.slice(0, 2).forEach(function (a) {
        const line = document.createElement("div");
        line.className = "nearby-item";
        line.textContent = a.name + " · " + formatDistance(a.dist) + " (straight line)";
        row.appendChild(line);
      });

      airportDiv.appendChild(row);
    } catch (error) {
      console.error(error);
      airportDiv.textContent = "Couldn't load airport info right now.";
    }
  }

  loadNearby();
  loadAirports();
}