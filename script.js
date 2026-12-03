/* منطق صفحه — Open-Meteo + کش localStorage */

/* آدرس API و تنظیمات کش */
const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const CACHE_TTL_MS = 30 * 60 * 1000;
const CACHE_PREFIX = "weather-cache:";
const UNIT_STORAGE_KEY = "weather-unit";
const RECENT_STORAGE_KEY = "weather-recent-cities";
const RECENT_LIMIT = 5;

/* المان‌های اصلی صفحه */
const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchButton = document.getElementById("search-button");
const statusEl = document.getElementById("status");
const cityResultsEl = document.getElementById("city-results");
const currentWeatherEl = document.getElementById("current-weather");
const forecastEl = document.getElementById("forecast");
const forecastListEl = document.getElementById("forecast-list");
const recentCitiesEl = document.getElementById("recent-cities");
const unitToggleBtn = document.getElementById("unit-toggle");
const appTitleEl = document.getElementById("app-title");
const earthStageEl = document.getElementById("earth-stage");
const earthCaptionEl = document.getElementById("earth-caption");

/* المان‌های کارت هوای فعلی */
const currentCardEl = currentWeatherEl.querySelector(".current-weather__card");
const currentCityEl = document.getElementById("current-city");
const currentCountryEl = document.getElementById("current-country");
const currentIconEl = document.getElementById("current-icon");
const currentDescriptionEl = document.getElementById("current-description");
const currentTempEl = document.getElementById("current-temp");
const currentFeelsEl = document.getElementById("current-feels");
const currentHumidityEl = document.getElementById("current-humidity");
const currentWindEl = document.getElementById("current-wind");
const humidityFillEl = document.getElementById("humidity-fill");
const humidityHintEl = document.getElementById("humidity-hint");
const windHintEl = document.getElementById("wind-hint");
const windFillEl = document.getElementById("wind-fill");

/** شهر و هوایی که الان نشان داده می‌شود */
let activePlace = null;
let activeForecast = null;

/** واحد دما (در localStorage نگه داشته می‌شود) */
let temperatureUnit = loadTemperatureUnit();

/** جدول کدهای هوا — برای کارت اصلی و پیش‌بینی یکی است */
const WEATHER_CODE_MAP = {
  0: { label: "صاف", kind: "clear" },
  1: { label: "کمی ابری", kind: "partly" },
  2: { label: "کمی ابری", kind: "partly" },
  3: { label: "ابری", kind: "cloud" },
  45: { label: "مه", kind: "fog" },
  48: { label: "مه", kind: "fog" },
  51: { label: "نم‌نم باران", kind: "drizzle" },
  53: { label: "نم‌نم باران", kind: "drizzle" },
  55: { label: "نم‌نم باران", kind: "drizzle" },
  56: { label: "نم‌نم باران", kind: "drizzle" },
  57: { label: "نم‌نم باران", kind: "drizzle" },
  61: { label: "باران", kind: "rain" },
  63: { label: "باران", kind: "rain" },
  65: { label: "باران", kind: "rain" },
  66: { label: "باران", kind: "rain" },
  67: { label: "باران", kind: "rain" },
  71: { label: "برف", kind: "snow" },
  73: { label: "برف", kind: "snow" },
  75: { label: "برف", kind: "snow" },
  77: { label: "برف", kind: "snow" },
  80: { label: "رگبار باران", kind: "rain" },
  81: { label: "رگبار باران", kind: "rain" },
  82: { label: "رگبار باران", kind: "rain" },
  85: { label: "رگبار برف", kind: "snow" },
  86: { label: "رگبار برف", kind: "snow" },
  95: { label: "رعد و برق", kind: "thunder" },
  96: { label: "رعد و برق", kind: "thunder" },
  99: { label: "رعد و برق", kind: "thunder" },
};

/** برچسب و نوع آیکن از روی weather_code */
function getWeatherInfo(code) {
  return WEATHER_CODE_MAP[code] || { label: "نامشخص", kind: "unknown" };
}

/** آیکن SVG وضعیت هوا */
function getWeatherSvg(kind) {
  const icons = {
    clear: `
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="12" fill="#F5B942"/>
        <g stroke="#F5B942" stroke-width="3" stroke-linecap="round">
          <line x1="32" y1="8" x2="32" y2="14"/>
          <line x1="32" y1="50" x2="32" y2="56"/>
          <line x1="8" y1="32" x2="14" y2="32"/>
          <line x1="50" y1="32" x2="56" y2="32"/>
          <line x1="14" y1="14" x2="18" y2="18"/>
          <line x1="46" y1="46" x2="50" y2="50"/>
          <line x1="14" y1="50" x2="18" y2="46"/>
          <line x1="46" y1="18" x2="50" y2="14"/>
        </g>
      </svg>`,
    partly: `
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="22" cy="22" r="9" fill="#F5B942"/>
        <path d="M20 44h24a10 10 0 0 0 1-20 13 13 0 0 0-25 4A9 9 0 0 0 20 44z" fill="#D7E3F4"/>
        <path d="M20 44h24a10 10 0 0 0 1-20 13 13 0 0 0-25 4A9 9 0 0 0 20 44z" fill="#B9CEE8" opacity=".55"/>
      </svg>`,
    cloud: `
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M18 46h30a12 12 0 0 0 1.2-23.9A16 16 0 0 0 18.5 28 11 11 0 0 0 18 46z" fill="#C5D5EA"/>
        <path d="M18 46h30a12 12 0 0 0 1.2-23.9A16 16 0 0 0 18.5 28 11 11 0 0 0 18 46z" fill="#9EB6D4" opacity=".45"/>
      </svg>`,
    fog: `
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M18 28h28a10 10 0 0 0 1-20 13 13 0 0 0-25 3A9 9 0 0 0 18 28z" fill="#C9D3DF"/>
        <g stroke="#A7B4C4" stroke-width="3" stroke-linecap="round">
          <line x1="14" y1="36" x2="50" y2="36"/>
          <line x1="18" y1="44" x2="46" y2="44"/>
          <line x1="16" y1="52" x2="48" y2="52"/>
        </g>
      </svg>`,
    drizzle: `
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M18 30h28a10 10 0 0 0 1-20 13 13 0 0 0-25 3A9 9 0 0 0 18 30z" fill="#C5D5EA"/>
        <g stroke="#5B8FDB" stroke-width="2.5" stroke-linecap="round">
          <line x1="24" y1="38" x2="22" y2="46"/>
          <line x1="34" y1="40" x2="32" y2="50"/>
          <line x1="44" y1="38" x2="42" y2="46"/>
        </g>
      </svg>`,
    rain: `
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M18 30h28a10 10 0 0 0 1-20 13 13 0 0 0-25 3A9 9 0 0 0 18 30z" fill="#AFC2DC"/>
        <g stroke="#3F78C9" stroke-width="3" stroke-linecap="round">
          <line x1="22" y1="38" x2="18" y2="52"/>
          <line x1="32" y1="40" x2="28" y2="56"/>
          <line x1="42" y1="38" x2="38" y2="52"/>
        </g>
      </svg>`,
    snow: `
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M18 28h28a10 10 0 0 0 1-20 13 13 0 0 0-25 3A9 9 0 0 0 18 28z" fill="#D5E2F2"/>
        <g stroke="#9BB8D8" stroke-width="1.8" stroke-linecap="round">
          <line x1="22" y1="36" x2="22" y2="54"/>
          <line x1="16" y1="41" x2="28" y2="49"/>
          <line x1="28" y1="41" x2="16" y2="49"/>
          <line x1="42" y1="36" x2="42" y2="54"/>
          <line x1="36" y1="41" x2="48" y2="49"/>
          <line x1="48" y1="41" x2="36" y2="49"/>
        </g>
        <circle cx="22" cy="45" r="1.6" fill="#C9DBEF"/>
        <circle cx="42" cy="45" r="1.6" fill="#C9DBEF"/>
        <circle cx="32" cy="50" r="1.3" fill="#C9DBEF"/>
      </svg>`,
    thunder: `
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M18 28h28a10 10 0 0 0 1-20 13 13 0 0 0-25 3A9 9 0 0 0 18 28z" fill="#8FA3BE"/>
        <polygon points="30,30 22,44 30,44 26,56 42,38 33,38 38,30" fill="#F5C542"/>
      </svg>`,
    unknown: `
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="18" fill="#D5DEE8"/>
        <text x="32" y="39" text-anchor="middle" font-size="22" fill="#5B6B7C" font-family="Vazirmatn, sans-serif">؟</text>
      </svg>`,
  };

  return icons[kind] || icons.unknown;
}

/** وضعیت آسمان صفحه از روی کد هوا و روز/شب */
function getSkyState(weatherCode, isDay) {
  let kind = "cloud";

  if (weatherCode === 0) {
    kind = "clear";
  } else if (weatherCode === 1 || weatherCode === 2) {
    kind = "partly";
  } else if (weatherCode === 3) {
    kind = "cloud";
  } else if (weatherCode === 45 || weatherCode === 48) {
    kind = "fog";
  } else if (
    [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(weatherCode)
  ) {
    kind = "rain";
  } else if ([71, 73, 75, 77, 85, 86].includes(weatherCode) ) {
    kind = "snow";
  } else if ([95, 96, 99].includes(weatherCode)) {
    kind = "thunder";
  }

  if (isDay === 1) {
    return kind;
  }

  if (kind === "clear" || kind === "partly") {
    return "night";
  }

  return `night-${kind}`;
}

/** چک می‌کند اسم لاتین باشد */
function isLatinCityName(name) {
  return /^[A-Za-zÀ-öø-ÿĀ-ž\s.'’-]+$/.test(String(name || "").trim());
}

/** اسم انگلیسی شهر برای title تب مرورگر */
async function resolveEnglishCityName(place) {
  if (!place) {
    return "";
  }
  if (place.englishName) {
    return place.englishName;
  }
  if (isLatinCityName(place.name)) {
    return place.name;
  }
  if (place.id == null) {
    return place.name || "";
  }

  try {
    const response = await fetch(
      `${GEOCODING_URL.replace(/\/search$/, "/get")}?id=${place.id}&language=en`
    );
    if (!response.ok) {
      return place.name || "";
    }
    const data = await response.json();
    return data.name || place.name || "";
  } catch (error) {
    console.error(error);
    return place.name || "";
  }
}

/** عنوان فارسی روی صفحه؛ انگلیسی فقط در تب */
function updateAppTitle(cityName, englishCityName = "") {
  appTitleEl.classList.add("is-updating");

  window.setTimeout(() => {
    if (!cityName) {
      appTitleEl.textContent = "آب و هوا";
      document.title = "آب و هوا | weather";
    } else {
      const english = englishCityName || cityName;
      appTitleEl.textContent = `آب و هوای ${cityName}`;
      document.title = `آب و هوای ${cityName} | weather of ${english}`;
    }
    appTitleEl.classList.remove("is-updating");
  }, 160);
}

/** عوض کردن کلاس آسمان صفحه */
function updateHeaderSky(weatherCode, isDay) {
  const sky = getSkyState(weatherCode, isDay);
  document.body.dataset.sky = sky;
  currentCardEl.dataset.sky = sky;
}

/** خواندن واحد دما از حافظه */
function loadTemperatureUnit() {
  const saved = localStorage.getItem(UNIT_STORAGE_KEY);
  return saved === "fahrenheit" ? "fahrenheit" : "celsius";
}

/** ذخیره واحد دما */
function saveTemperatureUnit(unit) {
  localStorage.setItem(UNIT_STORAGE_KEY, unit);
}

/** تبدیل C به F */
function celsiusToFahrenheit(celsius) {
  return (celsius * 9) / 5 + 32;
}

/** فرمت دما؛ منفی را در RTL درست نشان می‌دهد */
function formatTemperature(celsiusValue, withUnit = true) {
  const value =
    temperatureUnit === "fahrenheit"
      ? celsiusToFahrenheit(celsiusValue)
      : celsiusValue;
  const rounded = Math.round(value * 10) / 10;
  const unitLabel = temperatureUnit === "fahrenheit" ? "°F" : "°C";
  // U+2066/U+2069 = isolate LTR تا در متن فارسی علامت منفی جابه‌جا نشود
  const numberText = `\u2066${rounded}\u2069`;
  return withUnit ? `${numberText} ${unitLabel}` : `${numberText}°`;
}

/** توضیح کوتاه رطوبت */
function getHumidityHint(percent) {
  if (percent < 30) return "کم";
  if (percent < 50) return "متوسط";
  if (percent < 70) return "زیاد";
  return "خیلی زیاد";
}

/** توضیح کوتاه باد */
function getWindHint(speedKmh) {
  if (speedKmh < 5) return "آرام";
  if (speedKmh < 12) return "نسیم";
  if (speedKmh < 25) return "متوسط";
  if (speedKmh < 40) return "شدید";
  if (speedKmh < 60) return "خیلی شدید";
  return "طوفانی";
}

/** پر شدن نوار باد (تا ۶۰) */
function getWindMeterPercent(speedKmh) {
  return Math.max(0, Math.min(100, (Number(speedKmh) / 60) * 100));
}

/** متن دکمه دایره‌ای واحد */
function updateUnitToggleLabel() {
  unitToggleBtn.hidden = !activeForecast;
  const target = temperatureUnit === "celsius" ? "°F" : "°C";
  const label =
    temperatureUnit === "celsius" ? "تبدیل به فارنهایت" : "تبدیل به سلسیوس";
  unitToggleBtn.setAttribute("aria-label", label);
  unitToggleBtn.title = label;
  unitToggleBtn.innerHTML = `<span dir="ltr">${target}</span>`;
}

/** کلید کش از lat/lon */
function getCacheKey(latitude, longitude) {
  const lat = Number(latitude).toFixed(4);
  const lon = Number(longitude).toFixed(4);
  return `${CACHE_PREFIX}${lat},${lon}`;
}

/** خواندن کش هوا */
function readCache(latitude, longitude) {
  try {
    const raw = localStorage.getItem(getCacheKey(latitude, longitude));
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.forecast || !parsed.fetchedAt) {
      return null;
    }

    return parsed;
  } catch (error) {
    console.error(error);
    return null;
  }
}

/** نوشتن کش هوا */
function writeCache(latitude, longitude, forecast) {
  const payload = {
    fetchedAt: Date.now(),
    forecast,
  };

  localStorage.setItem(
    getCacheKey(latitude, longitude),
    JSON.stringify(payload)
  );
}

/** سن کش به دقیقه */
function getCacheAgeMinutes(fetchedAt) {
  const minutes = Math.floor((Date.now() - fetchedAt) / 60000);
  return Math.max(minutes, 0);
}

/** تازه بودن کش (۳۰ دقیقه) */
function isCacheFresh(fetchedAt) {
  return Date.now() - fetchedAt < CACHE_TTL_MS;
}

/** شهرهای اخیر */
function readRecentCities() {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error(error);
    return [];
  }
}

/** ذخیره شهرهای اخیر */
function writeRecentCities(cities) {
  localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(cities));
}

/** اضافه کردن به ۵ شهر اخیر */
function addRecentCity(place) {
  const compact = {
    id: place.id ?? null,
    name: place.name || "",
    englishName: place.englishName || "",
    country: place.country || "",
    admin1: place.admin1 || "",
    latitude: place.latitude,
    longitude: place.longitude,
  };

  const key = `${Number(compact.latitude).toFixed(4)},${Number(
    compact.longitude
  ).toFixed(4)}`;

  const filtered = readRecentCities().filter((item) => {
    const itemKey = `${Number(item.latitude).toFixed(4)},${Number(
      item.longitude
    ).toFixed(4)}`;
    return itemKey !== key;
  });

  filtered.unshift(compact);
  writeRecentCities(filtered.slice(0, RECENT_LIMIT));
  renderRecentCities();
}

/** رندر دکمه‌های شهر اخیر */
function renderRecentCities() {
  const cities = readRecentCities();
  recentCitiesEl.innerHTML = "";

  if (cities.length === 0) {
    recentCitiesEl.hidden = true;
    return;
  }

  cities.forEach((place) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = place.name || formatPlaceLabel(place);
    button.title = formatPlaceLabel(place);
    button.addEventListener("click", () => {
      // بدون جستجوی دوباره در رابط geocoding
      loadWeatherForPlace(place);
    });
    recentCitiesEl.appendChild(button);
  });

  recentCitiesEl.hidden = false;
}

/** پیام وضعیت زیر فرم */
function setStatus(message, type = "info") {
  if (!message) {
    statusEl.hidden = true;
    statusEl.textContent = "";
    statusEl.className = "status";
    return;
  }

  statusEl.hidden = false;
  statusEl.textContent = message;
  statusEl.className = `status status--${type}`;
}

/** غیرفعال کردن دکمه موقع لود */
function setLoading(isLoading) {
  searchButton.disabled = isLoading;
  searchButton.textContent = isLoading ? "در حال جستجو…" : "جستجو";
}

/** نشان دادن/پنهان کردن زمین */
function setEarthVisible(isVisible) {
  earthStageEl.hidden = !isVisible;
  if (earthCaptionEl) {
    earthCaptionEl.hidden = !isVisible;
  }
  document.body.classList.toggle("has-earth", isVisible);
}

/** پاک کردن نتایج و کارت‌ها */
function clearResults() {
  cityResultsEl.hidden = true;
  cityResultsEl.innerHTML = "";
  currentWeatherEl.hidden = true;
  forecastEl.hidden = true;
  forecastListEl.innerHTML = "";
  currentCardEl.classList.remove("is-day", "is-night");
  activePlace = null;
  activeForecast = null;
  updateUnitToggleLabel();
  updateAppTitle("");
  document.body.dataset.sky = "idle";
  currentCardEl.dataset.sky = "idle";
  setEarthVisible(true);
}

/** برچسب نتیجه جستجو */
function formatPlaceLabel(place) {
  const parts = [place.name];
  if (place.admin1) {
    parts.push(place.admin1);
  }
  if (place.country) {
    parts.push(place.country);
  }
  return parts.filter(Boolean).join("، ");
}

/** اسم روز؛ اولی «امروز» */
function getDayLabel(dateString, index) {
  if (index === 0) {
    return "امروز";
  }

  return new Date(dateString).toLocaleDateString("fa-IR", {
    weekday: "long",
  });
}

/** جستجوی شهر */
async function searchCity(cityName) {
  const response = await fetch(
    `${GEOCODING_URL}?name=${encodeURIComponent(cityName)}` +
      `&count=5&language=fa`
  );

  if (!response.ok) {
    throw new Error("درخواست جستجوی شهر ناموفق بود.");
  }

  const data = await response.json();
  return Array.isArray(data.results) ? data.results : [];
}

/** گرفتن هوا و پیش‌بینی ۷ روز */
async function fetchForecast(latitude, longitude) {
  /* آدرس forecast در یک خط */
  const url = `${FORECAST_URL}?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=7`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("درخواست وضعیت هوا ناموفق بود.");
  }

  return response.json();
}

/** لیست نتایج شهر */
function renderCityResults(places) {
  cityResultsEl.innerHTML = "";

  places.forEach((place) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "city-results__item";
    button.textContent = formatPlaceLabel(place);
    button.addEventListener("click", () => {
      loadWeatherForPlace(place);
    });
    cityResultsEl.appendChild(button);
  });

  cityResultsEl.hidden = false;
}

/** پر کردن کارت فعلی */
function renderCurrentWeather(place, forecast) {
  const current = forecast.current;
  const units = forecast.current_units;
  const weather = getWeatherInfo(current.weather_code);

  currentCityEl.textContent = place.name || "";
  currentCountryEl.textContent = place.country || "";
  currentIconEl.innerHTML = getWeatherSvg(weather.kind);
  currentDescriptionEl.textContent = weather.label;
  currentTempEl.textContent = formatTemperature(current.temperature_2m);
  currentFeelsEl.innerHTML =
    `دمای احساسی: <span dir="ltr">${formatTemperature(current.apparent_temperature)}</span>`;
  const humidity = Number(current.relative_humidity_2m);
  const windSpeed = Number(current.wind_speed_10m);
  currentHumidityEl.textContent = `${humidity}\u00A0%`;
  humidityHintEl.textContent = getHumidityHint(humidity);
  humidityFillEl.style.width = `${Math.max(0, Math.min(100, humidity))}%`;
  currentWindEl.textContent = `${windSpeed}\u00A0${units.wind_speed_10m}`;
  windHintEl.textContent = getWindHint(windSpeed);
  windFillEl.style.width = `${getWindMeterPercent(windSpeed)}%`;

  // ظاهر روز/شب فقط با کلاس CSS تنظیم می‌شود
  currentCardEl.classList.remove("is-day", "is-night");
  currentCardEl.classList.add(current.is_day === 1 ? "is-day" : "is-night");

  updateAppTitle(place.name || "", place.englishName || "");
  updateHeaderSky(current.weather_code, current.is_day);
  setEarthVisible(false);

  currentWeatherEl.hidden = false;
  updateUnitToggleLabel();
}

/** کارت‌های ۷ روز */
function renderForecast(forecast) {
  const daily = forecast.daily;
  const titleEl = forecastEl.querySelector(".forecast__title");
  forecastListEl.innerHTML = "";

  if (titleEl) {
    titleEl.textContent = "پیش‌بینی هفت روز";
  }

  daily.time.forEach((dateString, index) => {
    const weather = getWeatherInfo(daily.weather_code[index]);
    const card = document.createElement("article");
    card.className = "forecast__card";
    const maxTemp = formatTemperature(daily.temperature_2m_max[index], false);
    const minTemp = formatTemperature(daily.temperature_2m_min[index], false);

    card.innerHTML = `
      <h3 class="forecast__day">${getDayLabel(dateString, index)}</h3>
      <span class="forecast__icon" aria-hidden="true">${getWeatherSvg(weather.kind)}</span>
      <p class="forecast__condition">${weather.label}</p>
      <div class="forecast__temps">
        <div class="forecast__temp forecast__temp--max">
          <span class="forecast__temp-label">بیشینه</span>
          <span class="forecast__temp-value" dir="ltr">${maxTemp}</span>
        </div>
        <div class="forecast__temp forecast__temp--min">
          <span class="forecast__temp-label">کمینه</span>
          <span class="forecast__temp-value" dir="ltr">${minTemp}</span>
        </div>
      </div>
      <p class="forecast__rain">
        احتمال بارش ${daily.precipitation_probability_max[index]}٪
      </p>
    `;

    forecastListEl.appendChild(card);
  });

  forecastEl.hidden = false;
}

/** نشان دادن هوا + پیام */
async function showWeather(place, forecast, statusMessage, statusType = "info") {
  const englishName = await resolveEnglishCityName(place);
  const placeWithEnglish = { ...place, englishName };
  activePlace = placeWithEnglish;
  activeForecast = forecast;
  renderCurrentWeather(placeWithEnglish, forecast);
  renderForecast(forecast);
  addRecentCity(placeWithEnglish);
  setStatus(statusMessage, statusType);
}

/** بارگذاری هوا (اول کش، بعد API) */
async function loadWeatherForPlace(place) {
  cityResultsEl.hidden = true;
  cityResultsEl.innerHTML = "";
  currentWeatherEl.hidden = true;
  forecastEl.hidden = true;
  forecastListEl.innerHTML = "";
  /* تا آماده شدن هوا، زمین می‌ماند */
  setEarthVisible(true);
  setLoading(true);

  const cached = readCache(place.latitude, place.longitude);

  // اگر داده کمتر از ۳۰ دقیقه عمر دارد، بدون درخواست جدید نشان بده
  if (cached && isCacheFresh(cached.fetchedAt)) {
    const age = getCacheAgeMinutes(cached.fetchedAt);
    await showWeather(
      place,
      cached.forecast,
      `داده از حافظهٔ موقت آمده و ${age} دقیقه پیش گرفته شده است.`,
      "info"
    );
    setLoading(false);
    return;
  }

  setStatus("در حال دریافت وضعیت هوا…", "info");

  try {
    const forecast = await fetchForecast(place.latitude, place.longitude);
    writeCache(place.latitude, place.longitude, forecast);
    await showWeather(place, forecast, "", "info");
  } catch (error) {
    console.error(error);

    // امتیاز: اگر دادهٔ قدیمی‌تر موجود بود، با برچسب نشان بده
    if (cached) {
      const age = getCacheAgeMinutes(cached.fetchedAt);
      await showWeather(
        place,
        cached.forecast,
        `دادهٔ قدیمی · اتصال برقرار نشد · ${age} دقیقه پیش`,
        "error"
      );
    } else {
      setStatus(
        "اتصال به سرویس برقرار نشد. لطفاً اتصال اینترنت را بررسی کنید.",
        "error"
      );
    }
  } finally {
    setLoading(false);
  }
}

/** ارسال فرم جستجو */
async function handleSearchSubmit(event) {
  event.preventDefault();

  const cityName = cityInput.value.trim();
  if (!cityName) {
    setStatus("نام شهر را وارد کنید.", "error");
    return;
  }

  clearResults();
  setStatus("");
  setLoading(true);

  try {
    const places = await searchCity(cityName);

    if (places.length === 0) {
      setStatus("شهری با این نام پیدا نشد", "error");
      setLoading(false);
      return;
    }

    if (places.length === 1) {
      await loadWeatherForPlace(places[0]);
      return;
    }

    setStatus("چند نتیجه پیدا شد؛ یکی را انتخاب کنید.", "info");
    renderCityResults(places);
    setLoading(false);
  } catch (error) {
    console.error(error);
    setStatus(
      "اتصال به سرویس برقرار نشد. لطفاً اتصال اینترنت را بررسی کنید.",
      "error"
    );
    setLoading(false);
  }
}

/** تغییر C/F بدون درخواست دوباره */
function handleUnitToggle() {
  temperatureUnit =
    temperatureUnit === "celsius" ? "fahrenheit" : "celsius";
  saveTemperatureUnit(temperatureUnit);

  if (activePlace && activeForecast) {
    renderCurrentWeather(activePlace, activeForecast);
    renderForecast(activeForecast);
  } else {
    updateUnitToggleLabel();
  }
}

/* شروع */
unitToggleBtn.addEventListener("click", handleUnitToggle);
searchForm.addEventListener("submit", handleSearchSubmit);
renderRecentCities();
updateUnitToggleLabel();
setEarthVisible(true);
