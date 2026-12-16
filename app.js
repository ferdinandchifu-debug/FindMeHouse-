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
  });

  if (filtered.length === 0) {
    if (!hasAnyFilter && allListingsCache.length > 0) {
      container.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);">Houses are in review before going live on the public feed. Check back shortly or view your listings in the Lister tab.</div>`;
    } else if (!hasAnyFilter) {
      container.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);">No houses or properties are listed yet. Tap <strong>Post</strong> to add the first house.</div>`;
    } else {
      container.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);">No approved houses or properties match your current filter yet.</div>`;
    }
    return;
  }

  const savedIds = getSavedIds();
  container.innerHTML = filtered.map(item => {
    const photos = String(item.imageUrls || "")
      .split(",")
      .map(s => s.trim())
      .filter(url => url.startsWith("http"));
    const cover = photos[0] || FALLBACK_HOUSE_IMAGE;
    const isSaved = savedIds.includes(String(item.id));
    const isVerified = item.listerVerified === true ||
      ["true", "verified", "yes"].includes(String(item.listerVerified || "").toLowerCase());
    const displayType = normalizePropertyTypeOption(item.propertyType || "House");

    const verifiedTag = isVerified
      ? `<span class="tag-pill tag-success">✓ Verified Lister</span>`
      : `<span class="tag-pill tag-navy">${escapeHtml(displayType)}</span>`;

    const periodLabel = String(item.purpose || "").toLowerCase().includes("sale") ? "Sale" : "yr";
    const safeVideoUrl = String(item.videoUrl || "").trim().startsWith("http") ? String(item.videoUrl).trim() : "";

    return `
      <div class="listing-card">
        <div class="listing-media">
          <img src="${escapeHtml(cover)}" alt="${escapeHtml(item.title)}" onerror="this.onerror=null;this.src='${FALLBACK_HOUSE_IMAGE}';">
          <div class="listing-badges">
            <span class="price-pill">${formatNaira(item.price)} / ${periodLabel}</span>
            <button type="button" class="save-heart-btn" onclick="handleToggleSave('${escapeHtml(item.id)}', this)">${isSaved ? "❤️" : "🤍"}</button>
          </div>
        </div>
        <div class="listing-body">
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
            ${verifiedTag}
            <span class="tag-pill tag-peach">${escapeHtml(item.purpose || "For Rent")}</span>
            ${safeVideoUrl ? `<span class="tag-pill tag-teal">🎥 Video Tour</span>` : ""}
          </div>
          <div class="listing-title">${escapeHtml(item.title)}</div>
          <div class="listing-meta">📍 ${escapeHtml(item.location)} • Posted by ${escapeHtml(item.listerName || "Direct Lister")}</div>
          <p style="font-size:0.84rem;color:var(--text-muted);margin-bottom:10px;">${escapeHtml(item.description || "")}</p>
          ${safeVideoUrl ? `<video src="${escapeHtml(safeVideoUrl)}" controls preload="metadata" style="width:100%;max-height:190px;border-radius:10px;margin-bottom:10px;background:#000;"></video>` : ""}
          <div class="listing-footer">
            <span style="font-size:0.78rem;font-weight:700;color:var(--navy-dark);">Direct Connection</span>
            <a class="btn btn-teal" href="messages.html?to=${encodeURIComponent(item.listerPhone || "")}&name=${encodeURIComponent(item.listerName || "Lister")}&listing=${encodeURIComponent(item.title || "")}">Message Lister →</a>
          </div>
        </div>
      </div>
    `;
  }).join("");
}

function handleToggleSave(id, btn) {
  const nowSaved = toggleSavedId(id);
  if (btn) btn.textContent = nowSaved ? "❤️" : "🤍";
}

/* ---------------- PAGE 2: LISTER PORTAL (lister.html) ---------------- */
let uploadedPhotoUrls = [];
let uploadedVideoUrl = "";
let isMediaUploading = false;

async function initListerPage() {
  const form = document.getElementById("listingForm");
  if (!form) return;

  const user = getCurrentUser();
  const guardBanner = document.getElementById("listerAuthNotice");
  if (!user && guardBanner) {
    guardBanner.classList.remove("hidden");
  }

  const photoInput = document.getElementById("photoFileInput");
  if (photoInput) {
    photoInput.addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []).slice(0, 5);
      const statusEl = document.getElementById("mediaUploadStatus");
      const previewEl = document.getElementById("photoPreviewStrip");
      if (!files.length) return;

      isMediaUploading = true;
      if (statusEl) statusEl.textContent = `Compressing & uploading ${files.length} photo(s)...`;
      uploadedPhotoUrls = [];
      if (previewEl) previewEl.innerHTML = "";

      try {
        for (const file of files) {
          if (file.size > 10 * 1024 * 1024) {
            throw new Error(`"${file.name}" exceeds 10MB raw limit.`);
          }
          const url = await uploadToCloudinary(file, "image");
          uploadedPhotoUrls.push(url);
          if (previewEl) {
            const img = document.createElement("img");
            img.src = url;
            img.className = "preview-thumb";
            previewEl.appendChild(img);
          }
        }
        if (statusEl) statusEl.textContent = `✓ ${uploadedPhotoUrls.length} photo(s) uploaded & ready.`;
      } catch (err) {
        if (statusEl) statusEl.textContent = `Upload error: ${err.message}`;
      } finally {
        isMediaUploading = false;
      }
    });
  }

  const videoInput = document.getElementById("videoFileInput");
  if (videoInput) {
    videoInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      const statusEl = document.getElementById("mediaUploadStatus");
      if (!file) return;

      if (file.size > 20 * 1024 * 1024) {
        if (statusEl) statusEl.textContent = "Video must be 20MB or smaller (approx. 20–30 seconds).";
        videoInput.value = "";
        return;
      }

      isMediaUploading = true;
      if (statusEl) statusEl.textContent = "Uploading walkthrough video...";
      try {
        uploadedVideoUrl = await uploadToCloudinary(file, "video");
        if (statusEl) statusEl.textContent = "✓ Walkthrough video uploaded & ready.";
      } catch (err) {
        if (statusEl) statusEl.textContent = `Video upload error: ${err.message}`;
      } finally {
        isMediaUploading = false;
      }
    });
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isMediaUploading) {
      showAlert("listerAlert", "Please wait for your photo/video upload to finish before submitting.", "error");
      return;
    }

    const activeUser = getCurrentUser();
    if (!activeUser) {
      showAlert("listerAlert", "Please sign in or create a Landlord/Lister account on the Profile tab first.", "error");
      return;
    }

    const payload = {
      listerId: activeUser.userId || "",
      listerName: activeUser.fullName,
      listerPhone: activeUser.phone,
      listerRole: activeUser.role,
      listerVerified: activeUser.verificationStatus || "Unverified",
      title: document.getElementById("propTitle")?.value.trim() || "",
      propertyType: normalizePropertyTypeOption(document.getElementById("propType")?.value || "House"),
      purpose: document.getElementById("propPurpose")?.value || "For Rent",
      price: document.getElementById("propPrice")?.value.trim() || "0",
      location: document.getElementById("propLocation")?.value.trim() || "",
      amenities: document.getElementById("propAmenities")?.value.trim() || "",
      description: document.getElementById("propDesc")?.value.trim() || "",
      imageUrls: uploadedPhotoUrls.join(", "),
      videoUrl: uploadedVideoUrl
    };

    const btn = document.getElementById("submitListingBtn");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Submitting House...";
    }

    const res = await apiCall("createListing", payload);

    if (btn) {
      btn.disabled = false;
      btn.textContent = "Submit Listing for Review →";
    }

    if (res.status === "success") {
      showAlert("listerAlert", "House submitted! It is now saved in Sheets under Pending Review.", "success");
      form.reset();
      populatePropertyTypeSelects();
      uploadedPhotoUrls = [];
      uploadedVideoUrl = "";
      const previewEl = document.getElementById("photoPreviewStrip");
      if (previewEl) previewEl.innerHTML = "";
      const statusEl = document.getElementById("mediaUploadStatus");
      if (statusEl) statusEl.textContent = "";
      loadListerStats();
    } else {
      showAlert("listerAlert", res.message || "Could not submit listing.", "error");
    }
  });

  loadListerStats();
}

async function loadListerStats() {
  const user = getCurrentUser();
  const listEl = document.getElementById("myListingsContainer");
  if (!user || !listEl) return;

  const res = await apiCall("getListings");
  if (res.status !== "success") return;

  const normalizeDigits = p => String(p || "").replace(/\D/g, "").slice(-10);
  const myDigits = normalizeDigits(user.phone);

  const mine = (res.listings || []).filter(item => {
    const itemDigits = normalizeDigits(item.listerPhone);
    return (myDigits && itemDigits === myDigits) ||
      String(item.listerName || "").toLowerCase() === String(user.fullName || "").toLowerCase();
  });

  const approved = mine.filter(i => ["approved", "active", "available", "published"].includes(String(i.status || "").toLowerCase())).length;
  const pending = mine.length - approved;

  if (document.getElementById("statTotal")) document.getElementById("statTotal").textContent = mine.length;
  if (document.getElementById("statApproved")) document.getElementById("statApproved").textContent = approved;
  if (document.getElementById("statPending")) document.getElementById("statPending").textContent = pending;

  if (mine.length === 0) {
    listEl.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);">You haven't posted any houses or properties yet.</div>`;
    return;
  }

  listEl.innerHTML = mine.map(item => {
    const isOk = ["approved", "active", "available", "published"].includes(String(item.status || "").toLowerCase());
    return `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span class="tag-pill ${isOk ? "tag-success" : "tag-warning"}">${escapeHtml(item.status || "Pending Review")}</span>
          <strong style="color:var(--navy-dark);">${formatNaira(item.price)}</strong>
        </div>
        <div style="font-weight:800;font-size:1rem;">${escapeHtml(item.title)}</div>
        <div style="font-size:0.82rem;color:var(--text-muted);">📍 ${escapeHtml(item.location)} • ${escapeHtml(normalizePropertyTypeOption(item.propertyType || "House"))}</div>
      </div>
    `;
  }).join("");
}
/* ---------------- PAGE 3: SOURCING REQUESTS (requests.html) ---------------- */
async function initRequestsPage() {
  const form = document.getElementById("requestForm");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const user = getCurrentUser();
    const payload = {
      requesterName: document.getElementById("reqName")?.value.trim() || user?.fullName || "Prospective Tenant",
      requesterPhone: document.getElementById("reqPhone")?.value.trim() || user?.phone || "",
      propertyType: normalizePropertyTypeOption(document.getElementById("reqType")?.value || "House"),
      purpose: document.getElementById("reqPurpose")?.value || "For Rent",
      location: document.getElementById("reqLocation")?.value.trim() || "",
      budget: document.getElementById("reqBudget")?.value.trim() || "0",
      details: document.getElementById("reqDetails")?.value.trim() || ""
    };

    const res = await apiCall("createRequest", payload);
    if (res.status === "success") {
      showAlert("requestAlert", "Sourcing request posted! Direct landlords and agents can now reach out to you.", "success");
      form.reset();
      populatePropertyTypeSelects();
      loadRequestsFeed();
    } else {
      showAlert("requestAlert", res.message || "Failed to submit request.", "error");
    }
  });

  loadRequestsFeed();
}

async function loadRequestsFeed() {
  const feed = document.getElementById("requestsFeed");
  if (!feed) return;
  const res = await apiCall("getRequests");
  if (res.status !== "success" || !res.requests?.length) {
    feed.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);">No active house sourcing requests yet.</div>`;
    return;
  }

  feed.innerHTML = res.requests.map(req => {
    const reqType = normalizePropertyTypeOption(req.propertyType || "House");
    return `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <span class="tag-pill tag-peach">Requesting: ${escapeHtml(reqType)}</span>
          <span class="tag-pill tag-teal">Budget: ${formatNaira(req.budget)}</span>
        </div>
        <div style="font-weight:800;font-size:1rem;margin-bottom:4px;">${escapeHtml(req.purpose)} in ${escapeHtml(req.location)}</div>
        <p style="font-size:0.84rem;color:var(--text-muted);margin-bottom:10px;">${escapeHtml(req.details || "Looking for direct connection.")}</p>
        <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--border-light);padding-top:10px;">
          <span style="font-size:0.78rem;color:var(--text-muted);">By ${escapeHtml(req.requesterName)}</span>
          <a class="btn btn-navy" href="messages.html?to=${encodeURIComponent(req.requesterPhone)}&name=${encodeURIComponent(req.requesterName)}&listing=${encodeURIComponent("Request: " + reqType + " in " + req.location)}">Offer House →</a>
        </div>
      </div>
    `;
  }).join("");
}

/* ---------------- PAGE 4: NEAR-LIVE MESSAGING (messages.html) ---------------- */
let activeChatPartner = null;
let chatPollTimer = null;
let lastTypingSentAt = 0;
const threadRegistry = new Map();

function initMessagesPage() {
  const threadList = document.getElementById("threadsList");
  if (!threadList) return;

  const user = getCurrentUser();
  const guardEl = document.getElementById("messagesAuthGuard");
  if (!user) {
    if (guardEl) guardEl.classList.remove("hidden");
    threadList.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);">Please sign in on the <a href="account.html">Profile</a> tab to view your messages.</div>`;
    return;
  }
  if (guardEl) guardEl.classList.add("hidden");

  const backBtn = document.getElementById("backToThreadsBtn");
  if (backBtn) {
    backBtn.addEventListener("click", closeChatThread);
  }

  const params = new URLSearchParams(window.location.search);
  const targetPhone = params.get("to");
  const targetName = params.get("name");
  const contextTitle = params.get("listing");

  const msgInput = document.getElementById("chatInput");
  if (msgInput) {
    msgInput.addEventListener("input", () => {
      if (!activeChatPartner) return;
      const now = Date.now();
      if (now - lastTypingSentAt > 3000) {
        lastTypingSentAt = now;
        apiCall("sendTyping", {
          senderPhone: user.phone,
          receiverPhone: activeChatPartner.phone
        });
      }
    });
  }

  const sendForm = document.getElementById("chatSendForm");
  if (sendForm) {
    sendForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!activeChatPartner || !msgInput) return;
      const text = msgInput.value.trim();
      if (!text) return;

      msgInput.value = "";
      appendOptimisticBubble(text);

      await apiCall("sendMessage", {
        senderPhone: user.phone,
        senderName: user.fullName,
        receiverPhone: activeChatPartner.phone,
        receiverName: activeChatPartner.name,
        subject: activeChatPartner.subject || "House Inquiry",
        message: text
      });

      refreshActiveChat();
    });
  }

  if (targetPhone) {
    openChatThread(targetPhone, targetName || targetPhone, contextTitle || "");
  } else {
    loadAllThreads();
  }

  if (chatPollTimer) clearInterval(chatPollTimer);
  chatPollTimer = setInterval(() => {
    if (document.hidden) return;
    if (activeChatPartner) {
      refreshActiveChat();
    } else {
      loadAllThreads();
    }
  }, 4000);
}

function appendOptimisticBubble(text) {
  const box = document.getElementById("chatMessagesBox");
  if (!box) return;
  const div = document.createElement("div");
  div.className = "msg-bubble msg-sent";
  div.innerHTML = `
    <div>${escapeHtml(text)}</div>
    <div class="msg-meta"><span>Sending</span> <span class="tick-sent">✓</span></div>
  `;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

async function loadAllThreads() {
  const user = getCurrentUser();
  const container = document.getElementById("threadsList");
  if (!user || !container) return;

  const res = await apiCall("getMessages", { userPhone: user.phone });
  if (res.status !== "success") {
    container.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);">Could not load message threads. Pull or tap to retry.</div>`;
    return;
  }

  const msgs = Array.isArray(res.messages) ? res.messages : [];
  threadRegistry.clear();

  const norm = p => String(p || "").replace(/\D/g, "").slice(-10) || String(p || "").trim();
  const myKey = norm(user.phone);

  msgs.forEach(m => {
    const isMe = norm(m.senderPhone) === myKey;
    const rawPartnerPhone = isMe ? m.receiverPhone : m.senderPhone;
    const partnerKey = norm(rawPartnerPhone);
    if (!partnerKey) return;

    const partnerName = isMe
      ? (m.receiverName || rawPartnerPhone || "Contact")
      : (m.senderName || rawPartnerPhone || "Contact");

    threadRegistry.set(partnerKey, {
      phone: String(rawPartnerPhone || partnerKey).trim(),
      name: String(partnerName).trim(),
      lastMessage: String(m.message || "").trim(),
      subject: String(m.subject || "Direct Chat").trim(),
      unread: !isMe && String(m.status || "").toLowerCase() !== "read"
    });
  });

  if (threadRegistry.size === 0) {
    container.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);">No conversations yet. Tap "Message Lister" on any house or property to start chatting directly.</div>`;
    return;
  }

  const threadsArr = Array.from(threadRegistry.entries());
  container.innerHTML = threadsArr.map(([key, t]) => {
    const initial = (t.name || "?").charAt(0).toUpperCase();
    return `
      <div class="thread-item js-thread-row" data-thread-key="${escapeHtml(key)}" role="button" tabindex="0" style="cursor:pointer;">
        <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
          <div class="avatar-circle">${escapeHtml(initial)}</div>
          <div style="min-width:0;flex:1;">
            <div style="font-weight:800;font-size:0.95rem;">${escapeHtml(t.name)}</div>
            <div style="font-size:0.8rem;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.lastMessage)}</div>
          </div>
        </div>
        ${t.unread ? `<span class="tag-pill tag-teal">New</span>` : `<span style="color:var(--text-muted);font-size:0.8rem;">Open →</span>`}
      </div>
    `;
  }).join("");

  container.querySelectorAll(".js-thread-row").forEach(row => {
    const activate = () => {
      const k = row.getAttribute("data-thread-key");
      const threadObj = threadRegistry.get(k);
      if (threadObj) {
        openChatThread(threadObj.phone, threadObj.name, threadObj.subject);
      }
    };
    row.addEventListener("click", activate);
    row.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        activate();
      }
    });
  });
}

async function openChatThread(partnerPhone, partnerName, subject = "") {
  activeChatPartner = {
    phone: String(partnerPhone || "").trim(),
    name: String(partnerName || partnerPhone || "Contact").trim(),
    subject: String(subject || "Direct Chat").trim()
  };

  document.getElementById("threadsListCard")?.classList.add("hidden");
  document.getElementById("activeChatCard")?.classList.remove("hidden");

  const titleEl = document.getElementById("chatPartnerTitle");
  const subEl = document.getElementById("chatSubjectSub");
  if (titleEl) titleEl.textContent = activeChatPartner.name;
  if (subEl) subEl.textContent = activeChatPartner.subject || "Direct Chat";

  const box = document.getElementById("chatMessagesBox");
  if (box) box.innerHTML = `<div style="text-align:center;color:var(--text-muted);font-size:0.82rem;padding:12px;">Loading messages...</div>`;

  await refreshActiveChat();
}

function closeChatThread() {
  activeChatPartner = null;
  document.getElementById("activeChatCard")?.classList.add("hidden");
  document.getElementById("threadsListCard")?.classList.remove("hidden");
  loadAllThreads();
}

async function refreshActiveChat() {
  const user = getCurrentUser();
  if (!user || !activeChatPartner) return;

  const res = await apiCall("getConversation", {
    userPhone: user.phone,
    partnerPhone: activeChatPartner.phone
  });
  if (res.status !== "success") return;

  const typingEl = document.getElementById("typingIndicator");
  if (typingEl) {
    typingEl.textContent = res.partnerTyping ? `${activeChatPartner.name} is typing...` : "";
  }

  const box = document.getElementById("chatMessagesBox");
  if (!box) return;

  const msgs = Array.isArray(res.messages) ? res.messages : [];
  if (msgs.length === 0) {
    box.innerHTML = `<div style="text-align:center;color:var(--text-muted);font-size:0.82rem;padding:12px;">No messages yet. Send a message below to start the conversation.</div>`;
    return;
  }

  const norm = p => String(p || "").replace(/\D/g, "").slice(-10) || String(p || "").trim();
  const myKey = norm(user.phone);

  box.innerHTML = msgs.map(m => {
    const isMe = norm(m.senderPhone) === myKey;
    const isRead = String(m.status || "").toLowerCase() === "read";
    const tickHtml = isMe
      ? (isRead ? `<span class="tick-read" title="Viewed">✓✓</span>` : `<span class="tick-sent" title="Delivered">✓</span>`)
      : "";

    return `
      <div class="msg-bubble ${isMe ? "msg-sent" : "msg-received"}">
        <div>${escapeHtml(m.message)}</div>
        <div class="msg-meta">
          <span>${escapeHtml(m.time || "")}</span>
          ${tickHtml}
        </div>
      </div>
    `;
  }).join("");

  box.scrollTop = box.scrollHeight;
}
/* ---------------- PAGE 5: ACCOUNT, AUTH ROUTING & VERIFICATION (account.html) ---------------- */
function ensurePaystackScriptLoaded() {
  if (typeof window.PaystackPop !== "undefined") return;
  const existing = document.querySelector('script[src*="js.paystack.co"]');
  if (existing) return;
  const script = document.createElement("script");
  script.src = "https://js.paystack.co/v1/inline.js";
  script.async = true;
  document.head.appendChild(script);
}

function initAccountPage() {
  const authContainer = document.getElementById("authFormsSection");
  const profileContainer = document.getElementById("loggedInProfileSection");
  if (!authContainer || !profileContainer) return;

  ensurePaystackScriptLoaded();
  renderAccountView();

  document.getElementById("showLoginTabBtn")?.addEventListener("click", () => {
    document.getElementById("loginFormBox")?.classList.remove("hidden");
    document.getElementById("signupFormBox")?.classList.add("hidden");
    document.getElementById("showLoginTabBtn")?.classList.add("active");
    document.getElementById("showSignupTabBtn")?.classList.remove("active");
  });

  document.getElementById("showSignupTabBtn")?.addEventListener("click", () => {
    document.getElementById("signupFormBox")?.classList.remove("hidden");
    document.getElementById("loginFormBox")?.classList.add("hidden");
    document.getElementById("showSignupTabBtn")?.classList.add("active");
    document.getElementById("showLoginTabBtn")?.classList.remove("active");
  });

  const paystackBtn = document.getElementById("paystackVerifyBtn") || document.getElementById("launchPaystackBtn");
  if (paystackBtn) {
    paystackBtn.addEventListener("click", (e) => {
      e.preventDefault();
      launchPaystackVerification();
    });
  }

  document.getElementById("signupForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const rawContact = document.getElementById("regPhone")?.value.trim() || "";
    const rawEmail = document.getElementById("regEmail")?.value.trim() || (rawContact.includes("@") ? rawContact : "");

    const payload = {
      fullName: document.getElementById("regFullName")?.value.trim() || "",
      phone: rawContact,
      email: rawEmail,
      role: document.getElementById("regRole")?.value || "Tenant / Buyer",
      password: document.getElementById("regPassword")?.value || ""
    };

    const res = await apiCall("registerUser", payload);
    if (res.status === "success" && res.user) {
      setCurrentUser(res.user);
      renderAccountView();
      showAlert("profileAlert", "Account created and logged in!", "success");
    } else {
      showAlert("authAlert", res.message || "Registration failed.", "error");
    }
  });

  document.getElementById("loginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const loginField = document.getElementById("loginIdentifier") || document.getElementById("loginPhone");
    const identifier = loginField ? loginField.value.trim() : "";

    const payload = {
      identifier,
      phone: identifier,
      email: identifier.includes("@") ? identifier : "",
      role: document.getElementById("loginRole")?.value || "",
      password: document.getElementById("loginPassword")?.value || ""
    };

    const res = await apiCall("loginUser", payload);
    if (res.status === "success" && res.user) {
      setCurrentUser(res.user);
      renderAccountView();
      showAlert("profileAlert", `Welcome back, ${res.user.fullName}!`, "success");
    } else {
      showAlert("authAlert", res.message || "Invalid login details.", "error");
    }
  });

  document.getElementById("manualVerifyForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const user = getCurrentUser();
    if (!user) return;

    const senderName = document.getElementById("opaySenderName")?.value.trim() || "";
    const txRef = document.getElementById("opayTxRef")?.value.trim() || "";
    const receiptFile = document.getElementById("opayReceiptFile")?.files?.[0];

    let receiptUrl = "";
    if (receiptFile) {
      showAlert("verifyAlert", "Uploading payment receipt...", "success");
      try {
        receiptUrl = await uploadToCloudinary(receiptFile, "image");
      } catch (err) {
        showAlert("verifyAlert", "Receipt upload failed: " + err.message, "error");
        return;
      }
    }

    const res = await apiCall("submitManualVerification", {
      phone: user.phone,
      fullName: user.fullName,
      role: user.role,
      senderName,
      txRef,
      receiptUrl,
      amount: CONFIG.VERIFICATION_FEE_NGN
    });

    if (res.status === "success") {
      user.verificationStatus = "Pending Verification";
      setCurrentUser(user);
      renderAccountView();
      showAlert("verifyAlert", "Payment proof submitted! Your status is now Pending Verification and admin has been notified.", "success");
    } else {
      showAlert("verifyAlert", res.message || "Could not submit verification.", "error");
    }
  });
}

function renderAccountView() {
  const user = getCurrentUser();
  const authSection = document.getElementById("authFormsSection");
  const profileSection = document.getElementById("loggedInProfileSection");
  if (!authSection || !profileSection) return;

  if (!user) {
    authSection.classList.remove("hidden");
    profileSection.classList.add("hidden");
    return;
  }

  authSection.classList.add("hidden");
  profileSection.classList.remove("hidden");

  if (document.getElementById("profName")) document.getElementById("profName").textContent = user.fullName || "Member";
  if (document.getElementById("profPhone")) document.getElementById("profPhone").textContent = user.phone || user.email || "";
  if (document.getElementById("profRoleBadge")) document.getElementById("profRoleBadge").textContent = user.role || "Member";

  const vStatus = user.verificationStatus || "Unverified";
  const vBadge = document.getElementById("profVerifyBadge");
  if (vBadge) {
    vBadge.textContent = vStatus;
    vBadge.className = `tag-pill ${vStatus === "Verified" ? "tag-success" : vStatus === "Pending Verification" ? "tag-warning" : "tag-peach"}`;
  }
}

function logoutUser() {
  setCurrentUser(null);
  renderAccountView();
}

function copyOpayAccount() {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(CONFIG.OPAY_ACCOUNT_NUMBER).catch(() => {});
  }
  showAlert("verifyAlert", `OPay Account: ${CONFIG.OPAY_ACCOUNT_NUMBER} (${CONFIG.OPAY_ACCOUNT_NAME})`, "success");
}

function launchPaystackVerification() {
  const user = getCurrentUser();
  if (!user) {
    showAlert("verifyAlert", "Please log in first before starting verification.", "error");
    return;
  }

  ensurePaystackScriptLoaded();

  if (typeof window.PaystackPop === "undefined" || typeof window.PaystackPop.setup !== "function") {
    showAlert("verifyAlert", "Paystack checkout is still loading. Please tap again in a second or check your connection.", "error");
    return;
  }

  const cleanDigits = String(user.phone || "").replace(/\D/g, "") || "2348000000000";
  const payerEmail = (user.email && String(user.email).includes("@"))
    ? String(user.email).trim()
    : `${cleanDigits}@findmehouse.ng`;

  try {
    const handler = window.PaystackPop.setup({
      key: CONFIG.PAYSTACK_PUBLIC_KEY,
      email: payerEmail,
      amount: CONFIG.VERIFICATION_FEE_NGN * 100,
      currency: "NGN",
      ref: "FMH_VER_" + Date.now(),
      metadata: {
        custom_fields: [
          { display_name: "Applicant Name", variable_name: "full_name", value: user.fullName },
          { display_name: "Phone Number", variable_name: "phone", value: user.phone },
          { display_name: "Account Role", variable_name: "role", value: user.role }
        ]
      },
      callback: function (response) {
        (async () => {
          const verifyRes = await apiCall("verifyPaystackPayment", {
            reference: response.reference,
            phone: user.phone,
            fullName: user.fullName,
            role: user.role
          });

          if (verifyRes.status === "success") {
            user.verificationStatus = verifyRes.verificationStatus || "Verified";
            setCurrentUser(user);
            renderAccountView();
            showAlert("verifyAlert", "Payment confirmed via Paystack! Your verification status has been updated.", "success");
          } else {
            showAlert("verifyAlert", verifyRes.message || "Payment recorded, awaiting confirmation.", "error");
          }
        })();
      },
      onClose: function () {
        showAlert("verifyAlert", "Online payment window closed. You can also pay directly via OPay transfer below.", "error");
      }
    });

    handler.openIframe();
  } catch (err) {
    showAlert("verifyAlert", "Unable to open Paystack popup: " + (err.message || err), "error");
  }
}

/* ---------------- BOOTSTRAP ALL PAGES ---------------- */
document.addEventListener("DOMContentLoaded", () => {
  updateHeaderState();
  populatePropertyTypeSelects();
  applyHouseTerminologyCopy();
  initExplorePage();
  initListerPage();
  initRequestsPage();
  initMessagesPage();
  initAccountPage();
