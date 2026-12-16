const CONFIG = {
  SCRIPT_URL: "https://script.google.com/macros/s/AKfycby4zsA04kKRbN7UbVZ_6sIFcsoWRVaRdN9vMFjBp8vlpfqcaP9YUn4gk6GuxZlgH5nGTg/exec",
  CLOUDINARY_CLOUD_NAME: "cdmgqtjq",
  CLOUDINARY_UPLOAD_PRESET: "fkcusk2z",
  PAYSTACK_PUBLIC_KEY: "pk_test_5b72d867a858bb28b0915cbed0877fafc942b5fe",
  VERIFICATION_FEE_NGN: 3000,
  OPAY_ACCOUNT_NUMBER: "9137239611",
  OPAY_ACCOUNT_NAME: "Ferdicop Global Enterprise",
  OPAY_BANK_NAME: "OPay"
};

const FALLBACK_HOUSE_IMAGE = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=70";

const PROPERTY_TYPE_OPTIONS = [
  "House",
  "Flat (1, 2, 3+ Bedroom)",
  "Self-Con Apartment",
  "Duplex",
  "Bungalow",
  "Shop",
  "Warehouse",
  "Land / Plot"
];

/* ---------------- SESSION & HELPER UTILITIES ---------------- */
function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("fmh_user") || "null");
  } catch (e) {
    return null;
  }
}

function setCurrentUser(user) {
  if (user) {
    localStorage.setItem("fmh_user", JSON.stringify(user));
  } else {
    localStorage.removeItem("fmh_user");
  }
  updateHeaderState();
}

function getSavedIds() {
  try {
    return JSON.parse(localStorage.getItem("fmh_saved") || "[]");
  } catch (e) {
    return [];
  }
}

function toggleSavedId(id) {
  let saved = getSavedIds();
  const key = String(id);
  if (saved.includes(key)) {
    saved = saved.filter(item => item !== key);
  } else {
    saved.push(key);
  }
  localStorage.setItem("fmh_saved", JSON.stringify(saved));
  updateHeaderState();
  return saved.includes(key);
}

function updateHeaderState() {
  const user = getCurrentUser();
  const savedCount = getSavedIds().length;
  document.querySelectorAll(".js-saved-count").forEach(el => {
    el.textContent = savedCount;
  });
  document.querySelectorAll(".js-account-label").forEach(el => {
    const firstName = user && user.fullName ? String(user.fullName).trim().split(" ")[0] : "Account";
    el.textContent = firstName || "Account";
  });
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizePropertyTypeOption(label) {
  const clean = String(label || "").trim();
  if (!clean) return "House";
  if (/main-?street\s*shop/i.test(clean) || /^shop\s*\/\s*commercial$/i.test(clean)) {
    return "Shop";
  }
  return clean;
}

function populatePropertyTypeSelects() {
  document.querySelectorAll("select").forEach(selectEl => {
    const idOrName = `${selectEl.id || ""} ${selectEl.name || ""}`.toLowerCase();
    const hasPropertyOptions = Array.from(selectEl.options || []).some(opt =>
      /duplex|bungalow|flat|self-con|shop|warehouse|land|property/i.test(`${opt.value} ${opt.textContent}`)
    );
    if (!hasPropertyOptions && !idOrName.includes("type")) return;

    const currentVal = normalizePropertyTypeOption(selectEl.value);
    const hasAllOption = Array.from(selectEl.options || []).some(opt =>
      /all\s*(property\s*)?types/i.test(`${opt.value} ${opt.textContent}`)
    );

    const rebuilt = [];
    if (hasAllOption) {
      rebuilt.push(`<option value="">All Property Types</option>`);
    }
    PROPERTY_TYPE_OPTIONS.forEach(typeName => {
      rebuilt.push(`<option value="${escapeHtml(typeName)}">${escapeHtml(typeName)}</option>`);
    });

    selectEl.innerHTML = rebuilt.join("");
    if (currentVal && Array.from(selectEl.options).some(o => o.value === currentVal)) {
      selectEl.value = currentVal;
    } else if (hasAllOption) {
      selectEl.value = "";
    } else {
      selectEl.value = "House";
    }
  });
}

function applyHouseTerminologyCopy() {
  const headingSelectors = [
    "#availableHousesHeading",
    ".js-available-heading",
    "h1",
    "h2",
    "h3",
    "p",
    "span",
    "label",
    "option"
  ];

  document.querySelectorAll(headingSelectors.join(",")).forEach(el => {
    if (el.children.length > 0 && !["OPTION", "LABEL"].includes(el.tagName)) return;
    const text = el.textContent;
    if (!text) return;

    if (/available\s+flats\s*&\s*properties/i.test(text)) {
      el.textContent = text.replace(/available\s+flats\s*&\s*properties/gi, "Available Houses & Properties");
    } else if (/available\s+flats\b/i.test(text)) {
      el.textContent = text.replace(/available\s+flats\b/gi, "Available Houses");
    } else if (/find\s+or\s+list\s+flats/i.test(text)) {
      el.textContent = text.replace(/find\s+or\s+list\s+flats/gi, "Find or List Houses");
    } else if (/no\s+approved\s+flats\s+or\s+properties/i.test(text)) {
      el.textContent = text.replace(/no\s+approved\s+flats\s+or\s+properties/gi, "No approved houses or properties");
    }
  });
}

async function apiCall(action, payload = {}) {
  if (!CONFIG.SCRIPT_URL || CONFIG.SCRIPT_URL.includes("PASTE_YOUR")) {
    return { status: "error", message: "Backend URL not configured in app.js yet." };
  }
  try {
    const response = await fetch(CONFIG.SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, ...payload })
    });
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch (parseErr) {
      return { status: "error", message: "Invalid response from server." };
    }
  } catch (netErr) {
    return { status: "error", message: "Network error while contacting server." };
  }
}

function showAlert(containerId, message, type = "success") {
  const box = document.getElementById(containerId);
  if (!box) return;
  box.className = `alert-banner ${type === "error" ? "alert-error" : "alert-success"}`;
  box.textContent = message;
  box.classList.remove("hidden");
}

function formatNaira(amount) {
  const num = Number(String(amount ?? "0").replace(/[^0-9.]/g, "")) || 0;
  return "₦" + num.toLocaleString("en-NG");
}

/* ---------------- CLOUDINARY CLIENT COMPRESSION & UPLOAD ---------------- */
function compressImageFile(file, maxWidth = 1280, quality = 0.78) {
  return new Promise((resolve) => {
    if (!file || !file.type || !file.type.startsWith("image/")) {
      return resolve(file);
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / (img.width || maxWidth));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round((img.width || maxWidth) * scale));
        canvas.height = Math.max(1, Math.round((img.height || maxWidth) * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => resolve(blob || file),
          "image/jpeg",
          quality
        );
      };
      img.onerror = () => resolve(file);
      img.src = event.target.result;
    };
    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}

async function uploadToCloudinary(file, resourceType = "image") {
  if (!CONFIG.CLOUDINARY_CLOUD_NAME || !CONFIG.CLOUDINARY_UPLOAD_PRESET) {
    throw new Error("Cloudinary credentials not set in app.js");
  }
  const uploadFile = resourceType === "image" ? await compressImageFile(file) : file;
  const formData = new FormData();
  formData.append("file", uploadFile);
  formData.append("upload_preset", CONFIG.CLOUDINARY_UPLOAD_PRESET);

  const endpoint = `https://api.cloudinary.com/v1_1/${CONFIG.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`;
  const res = await fetch(endpoint, { method: "POST", body: formData });
  const data = await res.json();
  if (!data || !data.secure_url) {
    throw new Error(data?.error?.message || "Media upload failed");
  }
  return data.secure_url;
}

/* ---------------- PAGE 1: EXPLORE / HOME (index.html) ---------------- */
let allListingsCache = [];
let activeCategoryTab = "All";

async function initExplorePage() {
  const listContainer = document.getElementById("listingsFeed");
  if (!listContainer) return;

  listContainer.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);">Loading available houses...</div>`;

  document.querySelectorAll(".js-purpose-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".js-purpose-tab").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      activeCategoryTab = btn.dataset.purpose || "All";
      renderListings();
    });
  });

  const searchBtn = document.getElementById("searchListingsBtn");
  if (searchBtn) searchBtn.addEventListener("click", renderListings);

  const typeSelect = document.getElementById("filterType");
  if (typeSelect) typeSelect.addEventListener("change", renderListings);

  const res = await apiCall("getListings");
  if (res.status === "success" && Array.isArray(res.listings)) {
    allListingsCache = res.listings;
  } else {
    allListingsCache = [];
  }
  renderListings();
}

function isPubliclyVisibleListing(item) {
  const st = String(item.status || "").trim().toLowerCase();
  if (!st || st === "approved" || st === "active" || st === "available" || st === "published") {
    return true;
  }
  if (st === "rejected" || st === "archived" || st === "sold" || st === "rented" || st === "closed") {
    return false;
  }
  // Treat rows with a valid title/location and non-rejected status as visible when feed is set to All
  return Boolean(String(item.title || "").trim() || String(item.location || "").trim());
}

function renderListings() {
  const container = document.getElementById("listingsFeed");
  if (!container) return;

  const locFilter = (document.getElementById("filterLocation")?.value || "").toLowerCase().trim();
  const keyFilter = (document.getElementById("filterKeyword")?.value || "").toLowerCase().trim();
  const rawTypeFilter = (document.getElementById("filterType")?.value || "").trim();
  const typeFilter = normalizePropertyTypeOption(rawTypeFilter).toLowerCase();
  const isAllType = !rawTypeFilter || /^all/i.test(rawTypeFilter);
  const isAllPurpose = !activeCategoryTab || /^all$/i.test(activeCategoryTab);
  const hasAnyFilter = !isAllPurpose || Boolean(locFilter) || Boolean(keyFilter) || !isAllType;

  const visibleBase = allListingsCache.filter(isPubliclyVisibleListing);

  const filtered = visibleBase.filter(item => {
    const purposeOk = isAllPurpose || String(item.purpose || "").toLowerCase().includes(activeCategoryTab.toLowerCase());
    const locOk = !locFilter || String(item.location || "").toLowerCase().includes(locFilter);
    const keyOk = !keyFilter ||
      String(item.title || "").toLowerCase().includes(keyFilter) ||
      String(item.description || "").toLowerCase().includes(keyFilter) ||
      String(item.propertyType || "").toLowerCase().includes(keyFilter);

    const itemTypeNorm = normalizePropertyTypeOption(item.propertyType || "House").toLowerCase();
    const typeOk = isAllType || itemTypeNorm === typeFilter || itemTypeNorm.includes(typeFilter);

    return purposeOk && locOk && keyOk && typeOk;
