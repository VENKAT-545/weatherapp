// ===== Centralized config =====
const API_KEY = "214f28f38b8441c9aa923049240605"; // ⚠️ For production, don't expose keys client-side.
const BASE_URL = "https://api.weatherapi.com/v1/forecast.json";
let currentUnit = "C"; // 'C' or 'F'
let lastData = null;   // cache last fetched result for instant unit toggle

// ===== DOM refs =====
const searchButton = document.getElementById("searchBtn");
const locationButton = document.getElementById("locationBtn");
const cityName = document.getElementById("cityName");
const weatherDetails = document.getElementById("weatherDetails");
const loadingIndicator = document.getElementById("loadingIndicator");
const unitToggle = document.getElementById("unitToggle");
const saveFavoriteBtn = document.getElementById("saveFavoriteBtn");
const favoritesList = document.getElementById("favoritesList");
const historyList = document.getElementById("historyList");

// ===== Helpers =====
function setLoadingState() {
  if (loadingIndicator) loadingIndicator.classList.remove("hidden");
  if (weatherDetails) weatherDetails.innerHTML = "";
}
function clearLoadingState() {
  if (loadingIndicator) loadingIndicator.classList.add("hidden");
}
function showError(message) {
  clearLoadingState();
  alert(message);
}

// ===== Format helpers =====
function formatTemp(celsius) {
  if (celsius == null || Number.isNaN(celsius)) return "—";
  if (currentUnit === "C") return `${Number(celsius).toFixed(1)} °C`;
  const f = (Number(celsius) * 9) / 5 + 32;
  return `${f.toFixed(1)} °F`;
}
function formatLocalTime(localtime) {
  // localtime usually "YYYY-MM-DD HH:mm"
  return localtime || "";
}

// ===== Fetchers (use forecast for richer info) =====
async function getDataByCity(q) {
  if (!API_KEY) {
    showError("Missing API key. Please set API_KEY in scripts.js");
    return null;
  }
  try {
    const url = `${BASE_URL}?key=${API_KEY}&q=${encodeURIComponent(q)}&days=1&aqi=yes&alerts=yes`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error("Failed to fetch data:", err);
    showError("Failed to fetch weather. Check your network/API key.");
    return null;
  }
}
async function getDataByCoords(lat, lon) {
  return getDataByCity(`${lat},${lon}`);
}

// ===== Render =====
function updateWeatherDetails(data) {
  if (!data || !weatherDetails) return;

  const loc = data.location || {};
  const cur = data.current || {};
  const condition = cur.condition || { text: "—", icon: "" };
  const forecastDay = data.forecast?.forecastday?.[0] || {};
  const day = forecastDay.day || {};
  const astro = forecastDay.astro || {};
  const aqi = cur.air_quality || null;
  const alertObj = data.alerts?.alert?.[0] || null;

  weatherDetails.innerHTML = `
    <div class="bg-gray-800 p-4 rounded-lg">
      <div class="flex items-center justify-between">
        <div class="text-left">
          <h2 class="text-2xl font-bold">${loc.name || "—"}, ${loc.country || "—"}</h2>
          <p class="text-sm text-gray-300">Local: ${formatLocalTime(loc.localtime)} • Last updated: ${cur.last_updated || "—"}</p>
        </div>
        <div class="text-right">
          ${condition.icon ? `<img src="https:${condition.icon}" alt="${condition.text}" class="inline-block w-16 h-16" />` : ""}
          <div class="text-lg font-semibold">${formatTemp(cur.temp_c)}</div>
          <div class="text-sm text-gray-300">${condition.text || "—"} • ${cur.is_day === 1 ? "Day" : cur.is_day === 0 ? "Night" : "—"}</div>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
        <div class="bg-gray-700 p-3 rounded">
          <h4 class="font-semibold">Temperature</h4>
          <p>Current: ${formatTemp(cur.temp_c)}</p>
          <p>Feels like: ${formatTemp(cur.feelslike_c)}</p>
          <p>Min/Max (today): ${formatTemp(day.mintemp_c ?? cur.temp_c)} / ${formatTemp(day.maxtemp_c ?? cur.temp_c)}</p>
        </div>
        <div class="bg-gray-700 p-3 rounded">
          <h4 class="font-semibold">Wind</h4>
          <p>Speed: ${cur.wind_kph != null ? `${cur.wind_kph} km/h` : "—"} • Gust: ${cur.gust_kph != null ? `${cur.gust_kph} km/h` : "—"}</p>
          <p>Direction: ${cur.wind_dir || "—"}</p>
        </div>
        <div class="bg-gray-700 p-3 rounded">
          <h4 class="font-semibold">Atmosphere</h4>
          <p>Humidity: ${cur.humidity != null ? `${cur.humidity}%` : "—"}</p>
          <p>Pressure: ${cur.pressure_mb != null ? `${cur.pressure_mb} mb` : "—"}</p>
          <p>Visibility: ${cur.vis_km != null ? `${cur.vis_km} km` : "—"}</p>
          <p>Cloud: ${cur.cloud != null ? `${cur.cloud}%` : "—"}</p>
        </div>
        <div class="bg-gray-700 p-3 rounded">
          <h4 class="font-semibold">Extras</h4>
          <p>UV Index: ${cur.uv ?? "—"}</p>
          <p>Chance Rain: ${day.daily_chance_of_rain ?? "—"}%</p>
          <p>Sunrise/Sunset: ${astro.sunrise ?? "—"} / ${astro.sunset ?? "—"}</p>
        </div>
      </div>

      ${aqi ? `<div class="mt-3 text-sm text-gray-300">Air Quality (PM2.5): ${
        (aqi["pm2_5"] ?? "—").toFixed ? Number(aqi["pm2_5"]).toFixed(1) : (aqi["pm2_5"] ?? "—")
      }</div>` : ""}

      ${alertObj ? `<div class="mt-3 p-3 bg-red-700 rounded"><strong>Alert:</strong> ${alertObj.headline || alertObj.msg || "See official source"}</div>` : ""}
    </div>
  `;
}

// ===== Utilities: favorites and history =====
function loadFavorites() {
  const f = JSON.parse(localStorage.getItem("weather_favorites") || "[]");
  renderFavorites(f);
  return f;
}
function saveFavorites(list) {
  localStorage.setItem("weather_favorites", JSON.stringify(list));
  renderFavorites(list);
}
function renderFavorites(list) {
  if (!favoritesList) return;
  favoritesList.innerHTML = "";
  list.forEach(city => {
    const btn = document.createElement("button");
    btn.className = "chip bg-yellow-300 text-black px-3 py-1 rounded mr-2 mb-2";
    btn.textContent = city;
    btn.onclick = () => {
      cityName.value = city;
      doSearch(city);
    };
    favoritesList.appendChild(btn);
  });
}

function loadHistory() {
  const h = JSON.parse(localStorage.getItem("weather_history") || "[]");
  renderHistory(h);
  return h;
}
function pushHistory(q) {
  if (!q) return;
  let h = JSON.parse(localStorage.getItem("weather_history") || "[]");
  h = h.filter(x => x.toLowerCase() !== q.toLowerCase());
  h.unshift(q);
  if (h.length > 6) h.pop();
  localStorage.setItem("weather_history", JSON.stringify(h));
  renderHistory(h);
}
function renderHistory(list) {
  if (!historyList) return;
  historyList.innerHTML = "";
  list.forEach(item => {
    const btn = document.createElement("button");
    btn.className = "chip bg-gray-600 text-white px-2 py-1 rounded mr-2 mb-2";
    btn.textContent = item;
    btn.onclick = () => {
      cityName.value = item;
      doSearch(item);
    };
    historyList.appendChild(btn);
  });
}

// ===== Core search flow =====
async function doSearch(query) {
  if (!query) {
    alert("Please enter a city name or use location.");
    return;
  }
  setLoadingState();
  const data = await getDataByCity(query);
  if (data) {
    lastData = data; // cache for unit re-render
    updateWeatherDetails(data);
    pushHistory(query);
  }
  clearLoadingState();
}

// ===== Event listeners =====
if (searchButton) {
  searchButton.addEventListener("click", async () => {
    const q = cityName.value.trim();
    await doSearch(q);
  });
}

if (cityName) {
  cityName.addEventListener("keydown", async (e) => {
    if (e.key === "Enter") {
      const q = cityName.value.trim();
      await doSearch(q);
    }
  });
}

if (locationButton) {
  locationButton.addEventListener("click", () => {
    if (!navigator.geolocation) {
      alert("Geolocation not supported.");
      return;
    }
    setLoadingState();
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude, longitude } = pos.coords;
      const data = await getDataByCoords(latitude, longitude);
      if (data) {
        lastData = data;
        updateWeatherDetails(data);
        pushHistory(`${data.location?.name || `${latitude},${longitude}`}`);
        if (cityName) cityName.value = data.location?.name || `${latitude},${longitude}`;
      }
      clearLoadingState();
    }, (err) => {
      clearLoadingState();
      console.error(err);
      alert("Unable to get your location.");
    }, { timeout: 10000 });
  });
}

if (unitToggle) {
  unitToggle.addEventListener("click", () => {
    currentUnit = currentUnit === "C" ? "F" : "C";
    unitToggle.textContent = currentUnit === "C" ? "°C" : "°F";
    // aria-pressed should be a string "true"/"false"
    unitToggle.setAttribute("aria-pressed", currentUnit === "F" ? "true" : "false");

    // Re-render instantly from cache (no extra API call)
    if (lastData) {
      updateWeatherDetails(lastData);
    } else {
      const q = cityName.value.trim();
      if (q) doSearch(q);
    }
  });
}

if (saveFavoriteBtn) {
  saveFavoriteBtn.addEventListener("click", () => {
    const q = cityName.value.trim();
    if (!q) { alert("Enter a city first to save."); return; }
    const fav = loadFavorites();
    if (fav.map(x => x.toLowerCase()).includes(q.toLowerCase())) {
      alert("Already in favorites.");
      return;
    }
    fav.unshift(q);
    if (fav.length > 10) fav.pop();
    saveFavorites(fav);
  });
}

// ===== Init =====
function init() {
  const favorites = loadFavorites();
  const history = loadHistory();

  // Auto-load last searched city (prefer history over favorites)
  const last = (history && history[0]) || (favorites && favorites[0]) || "";
  if (last) {
    if (cityName) cityName.value = last;
    // small delay so UI updates (loading indicator etc.) feel smoother
    setTimeout(() => { doSearch(last); }, 100);
  }

  // Initialize unit toggle button display
  if (unitToggle) {
    unitToggle.textContent = currentUnit === "C" ? "°C" : "°F";
    unitToggle.setAttribute("aria-pressed", currentUnit === "F" ? "true" : "false");
  }
}

// Run after DOM is ready (in case this script is in <head>)
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
