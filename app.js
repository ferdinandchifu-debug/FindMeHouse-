const CONFIG = {
  SCRIPT_URL: "PASTE_YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE",
  CLOUDINARY_CLOUD_NAME: "PASTE_YOUR_CLOUDINARY_CLOUD_NAME",
  CLOUDINARY_UPLOAD_PRESET: "PASTE_YOUR_UNSIGNED_UPLOAD_PRESET",
  PAYSTACK_PUBLIC_KEY: "pk_test_PASTE_YOUR_PAYSTACK_PUBLIC_KEY",
  VERIFICATION_FEE_NGN: 3000,
  OPAY_ACCOUNT_NUMBER: "9137239611",
  OPAY_ACCOUNT_NAME: "Ferdicop Global Enterprise",
  OPAY_BANK_NAME: "OPay"
};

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
  if (saved.includes(id)) {
    saved = saved.filter(item => item !== id);
  } else {
    saved.push(id);
  }
  localStorage.setItem("fmh_saved", JSON.stringify(saved));
  updateHeaderState();
  return saved.includes(id);
}

function updateHeaderState() {
  const user = getCurrentUser();
  const savedCount = getSavedIds().length;
  document.querySelectorAll(".js-saved-count").forEach(el => {
    el.textContent = savedCount;
  });
  document.querySelectorAll(".js-account-label").forEach(el => {
    el.textContent = user ? user.fullName.split(" ")[0] : "Account";
  });
}

async function apiCall(action, payload = {}) {
  if (!CONFIG.SCRIPT_URL || CONFIG.SCRIPT_URL.includes("PASTE_YOUR")) {
    console.warn("Apps Script URL not configured yet.");
    return { status: "error", message: "Backend URL not configured in app.js yet." };
  }
  const response = await fetch(CONFIG.SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, ...payload })
  });
  return await response.json();
}

function showAlert(containerId, message, type = "success") {
  const box = document.getElementById(containerId);
  if (!box) return;
  box.className = `alert-banner ${type === "error" ? "alert-error" : "alert-success"}`;
  box.textContent = message;
  box.classList.remove("hidden");
}

function formatNaira(amount) {
  const num = Number(String(amount).replace(/[^0-9.]/g, "")) || 0;
  return "₦" + num.toLocaleString("en-NG");
}

/* ---------------- CLOUDINARY CLIENT COMPRESSION & UPLOAD ---------------- */
function compressImageFile(file, maxWidth = 1280, quality = 0.78) {
  return new Promise((resolve) => {
    if (!file.type.startsWith("image/")) return resolve(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => resolve(blob || file),
          "image/jpeg",
          quality
        );
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function uploadToCloudinary(file, resourceType = "image") {
  if (!CONFIG.CLOUDINARY_CLOUD_NAME || CONFIG.CLOUDINARY_CLOUD_NAME.includes("PASTE_YOUR")) {
    throw new Error("Cloudinary credentials not set in app.js");
  }
  const uploadFile = resourceType === "image" ? await compressImageFile(file) : file;
  const formData = new FormData();
  formData.append("file", uploadFile);
  formData.append("upload_preset", CONFIG.CLOUDINARY_UPLOAD_PRESET);

  const endpoint = `https://api.cloudinary.com/v1_1/${CONFIG.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`;
  const res = await fetch(endpoint, { method: "POST", body: formData });
  const data = await res.json();
  if (!data.secure_url) {
    throw new Error(data.error?.message || "Media upload failed");
  }
  return data.secure_url;
}

/* ---------------- PAGE 1: EXPLORE / HOME (index.html) ---------------- */
let allListingsCache = [];
let activeCategoryTab = "All";

async function initExplorePage() {
  const listContainer = document.getElementById("listingsFeed");
  if (!listContainer) return;

  document.querySelectorAll(".js-purpose-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".js-purpose-tab").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      activeCategoryTab = btn.dataset.purpose;
      renderListings();
    });
  });

  const searchBtn = document.getElementById("searchListingsBtn");
  if (searchBtn) searchBtn.addEventListener("click", renderListings);

  const res = await apiCall("getListings");
  if (res.status === "success" && Array.isArray(res.listings)) {
    allListingsCache = res.listings;
  } else {
    allListingsCache = [];
  }
  renderListings();
}

function renderListings() {
  const container = document.getElementById("listingsFeed");
  if (!container) return;

  const locFilter = (document.getElementById("filterLocation")?.value || "").toLowerCase().trim();
  const keyFilter = (document.getElementById("filterKeyword")?.value || "").toLowerCase().trim();
  const typeFilter = (document.getElementById("filterType")?.value || "").toLowerCase().trim();

  const filtered = allListingsCache.filter(item => {
    const statusOk = String(item.status || "Approved").toLowerCase() === "approved";
    const purposeOk = activeCategoryTab === "All" || String(item.purpose || "").toLowerCase() === activeCategoryTab.toLowerCase();
    const locOk = !locFilter || String(item.location || "").toLowerCase().includes(locFilter);
    const keyOk = !keyFilter || String(item.title || "").toLowerCase().includes(keyFilter) || String(item.description || "").toLowerCase().includes(keyFilter);
    const typeOk = !typeFilter || String(item.propertyType || "").toLowerCase().includes(typeFilter);
    return statusOk && purposeOk && locOk && keyOk && typeOk;
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);">No approved flats or properties match your current filter yet.</div>`;
    return;
  }

  const savedIds = getSavedIds();
  container.innerHTML = filtered.map(item => {
    const photos = String(item.imageUrls || "").split(",").map(s => s.trim()).filter(Boolean);
    const cover = photos[0] || "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=70";
    const isSaved = savedIds.includes(item.id);
    const verifiedTag = String(item.listerVerified).toLowerCase() === "true" || String(item.listerVerified).toLowerCase() === "verified"
      ? `<span class="tag-pill tag-success">✓ Verified Lister</span>`
      : `<span class="tag-pill tag-navy">${item.propertyType || "Flat"}</span>`;

    return `
      <div class="listing-card">
        <div class="listing-media">
          <img src="${cover}" alt="${item.title}">
          <div class="listing-badges">
            <span class="price-pill">${formatNaira(item.price)} / ${item.purpose === "For Sale" ? "Sale" : "yr"}</span>
            <button class="save-heart-btn" onclick="handleToggleSave('${item.id}', this)">${isSaved ? "❤️" : "🤍"}</button>
          </div>
        </div>
        <div class="listing-body">
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
            ${verifiedTag}
            <span class="tag-pill tag-peach">${item.purpose || "For Rent"}</span>
            ${item.videoUrl ? `<span class="tag-pill tag-teal">🎥 Video Tour</span>` : ""}
          </div>
          <div class="listing-title">${item.title}</div>
          <div class="listing-meta">📍 ${item.location} • Posted by ${item.listerName || "Direct Lister"}</div>
          <p style="font-size:0.84rem;color:var(--text-muted);margin-bottom:10px;">${item.description || ""}</p>
          ${item.videoUrl ? `<video src="${item.videoUrl}" controls preload="metadata" style="width:100%;max-height:190px;border-radius:10px;margin-bottom:10px;background:#000;"></video>` : ""}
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

async function initListerPage() {
  const form = document.getElementById("listingForm");
  if (!form) return;

  const user = getCurrentUser();
  const guardBanner = document.getElementById("listerAuthNotice");
  if (!user && guardBanner) {
    guardBanner.classList.remove("hidden");
  }

  // Photo multi-upload handler (max 5 photos, auto-compressed)
  const photoInput = document.getElementById("photoFileInput");
  if (photoInput) {
    photoInput.addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []).slice(0, 5);
      const statusEl = document.getElementById("mediaUploadStatus");
      const previewEl = document.getElementById("photoPreviewStrip");
      if (!files.length) return;

      statusEl.textContent = `Compressing & uploading ${files.length} photo(s)...`;
      uploadedPhotoUrls = [];
      previewEl.innerHTML = "";

      try {
        for (const file of files) {
          if (file.size > 10 * 1024 * 1024) {
            throw new Error(`"${file.name}" exceeds 10MB raw limit.`);
          }
          const url = await uploadToCloudinary(file, "image");
          uploadedPhotoUrls.push(url);
          const img = document.createElement("img");
          img.src = url;
          img.className = "preview-thumb";
          previewEl.appendChild(img);
        }
        statusEl.textContent = `✓ ${uploadedPhotoUrls.length} photo(s) uploaded & converted to URLs.`;
      } catch (err) {
        statusEl.textContent = `Upload error: ${err.message}`;
      }
    });
  }

  // Video single upload handler (max 20MB)
  const videoInput = document.getElementById("videoFileInput");
  if (videoInput) {
    videoInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      const statusEl = document.getElementById("mediaUploadStatus");
      if (!file) return;

      if (file.size > 20 * 1024 * 1024) {
        statusEl.textContent = "Video must be 20MB or smaller (approx. 20–30 seconds).";
        videoInput.value = "";
        return;
      }

      statusEl.textContent = "Uploading walkthrough video...";
      try {
        uploadedVideoUrl = await uploadToCloudinary(file, "video");
        statusEl.textContent = "✓ Walkthrough video uploaded successfully.";
      } catch (err) {
        statusEl.textContent = `Video upload error: ${err.message}`;
      }
    });
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const activeUser = getCurrentUser();
    if (!activeUser) {
      showAlert("listerAlert", "Please sign in or create a Landlord/Lister account on the Profile tab first.", "error");
      return;
    }

    const payload = {
      listerName: activeUser.fullName,
      listerPhone: activeUser.phone,
      listerRole: activeUser.role,
      listerVerified: activeUser.verificationStatus || "Unverified",
      title: document.getElementById("propTitle").value.trim(),
      propertyType: document.getElementById("propType").value,
      purpose: document.getElementById("propPurpose").value,
      price: document.getElementById("propPrice").value.trim(),
      location: document.getElementById("propLocation").value.trim(),
      description: document.getElementById("propDesc").value.trim(),
      imageUrls: uploadedPhotoUrls.join(", "),
      videoUrl: uploadedVideoUrl
    };

    const btn = document.getElementById("submitListingBtn");
    btn.disabled = true;
    btn.textContent = "Submitting Property...";

    const res = await apiCall("createListing", payload);
    btn.disabled = false;
    btn.textContent = "Submit Listing for Review →";

    if (res.status === "success") {
      showAlert("listerAlert", "Property submitted! It is now in Pending Review and will go live once approved.", "success");
      form.reset();
      uploadedPhotoUrls = [];
      uploadedVideoUrl = "";
      document.getElementById("photoPreviewStrip").innerHTML = "";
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

  const mine = (res.listings || []).filter(item => String(item.listerPhone) === String(user.phone));
  const approved = mine.filter(i => String(i.status).toLowerCase() === "approved").length;
  const pending = mine.filter(i => String(i.status).toLowerCase() !== "approved").length;

  if (document.getElementById("statTotal")) document.getElementById("statTotal").textContent = mine.length;
  if (document.getElementById("statApproved")) document.getElementById("statApproved").textContent = approved;
  if (document.getElementById("statPending")) document.getElementById("statPending").textContent = pending;

  if (mine.length === 0) {
    listEl.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);">You haven't posted any flats or properties yet.</div>`;
    return;
  }

  listEl.innerHTML = mine.map(item => `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span class="tag-pill ${String(item.status).toLowerCase() === "approved" ? "tag-success" : "tag-warning"}">${item.status || "Pending Review"}</span>
        <strong style="color:var(--navy-dark);">${formatNaira(item.price)}</strong>
      </div>
      <div style="font-weight:800;font-size:1rem;">${item.title}</div>
      <div style="font-size:0.82rem;color:var(--text-muted);">📍 ${item.location} • ${item.propertyType}</div>
    </div>
  `).join("");
}

/* ---------------- PAGE 3: SOURCING REQUESTS (requests.html) ---------------- */
async function initRequestsPage() {
  const form = document.getElementById("requestForm");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const user = getCurrentUser();
    const payload = {
      requesterName: document.getElementById("reqName").value.trim() || user?.fullName || "Prospective Tenant",
      requesterPhone: document.getElementById("reqPhone").value.trim() || user?.phone || "",
      propertyType: document.getElementById("reqType").value,
      purpose: document.getElementById("reqPurpose").value,
      location: document.getElementById("reqLocation").value.trim(),
      budget: document.getElementById("reqBudget").value.trim(),
      details: document.getElementById("reqDetails").value.trim()
    };

    const res = await apiCall("createRequest", payload);
    if (res.status === "success") {
      showAlert("requestAlert", "Sourcing request posted! Direct landlords and agents can now reach out to you.", "success");
      form.reset();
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
    feed.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);">No active tenant sourcing requests yet.</div>`;
    return;
  }

  feed.innerHTML = res.requests.map(req => `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
        <span class="tag-pill tag-peach">Requesting: ${req.propertyType}</span>
        <span class="tag-pill tag-teal">Budget: ${formatNaira(req.budget)}</span>
      </div>
      <div style="font-weight:800;font-size:1rem;margin-bottom:4px;">${req.purpose} in ${req.location}</div>
      <p style="font-size:0.84rem;color:var(--text-muted);margin-bottom:10px;">${req.details || "Looking for direct connection."}</p>
      <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--border-light);padding-top:10px;">
        <span style="font-size:0.78rem;color:var(--text-muted);">By ${req.requesterName}</span>
        <a class="btn btn-navy" href="messages.html?to=${encodeURIComponent(req.requesterPhone)}&name=${encodeURIComponent(req.requesterName)}&listing=${encodeURIComponent("Request: " + req.propertyType + " in " + req.location)}">Offer Property →</a>
      </div>
    </div>
  `).join("");
}

/* ---------------- PAGE 4: NEAR-LIVE MESSAGING (messages.html) ---------------- */
let activeChatPartner = null;
let chatPollTimer = null;
let lastTypingSentAt = 0;

function initMessagesPage() {
  const threadList = document.getElementById("threadsList");
  if (!threadList) return;

  const user = getCurrentUser();
  if (!user) {
    document.getElementById("messagesAuthGuard")?.classList.remove("hidden");
    return;
  }

  // Check URL params if launched from a listing or request card
  const params = new URLSearchParams(window.location.search);
  const targetPhone = params.get("to");
  const targetName = params.get("name");
  const contextTitle = params.get("listing");

  if (targetPhone) {
    openChatThread(targetPhone, targetName || targetPhone, contextTitle || "");
  }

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
      if (!activeChatPartner) return;
      const text = msgInput.value.trim();
      if (!text) return;

      msgInput.value = "";
      // Optimistic instant drop on screen
      appendOptimisticBubble(text);

      await apiCall("sendMessage", {
        senderPhone: user.phone,
        senderName: user.fullName,
        receiverPhone: activeChatPartner.phone,
        receiverName: activeChatPartner.name,
        subject: activeChatPartner.subject || "Property Inquiry",
        message: text
      });

      refreshActiveChat();
    });
  }

  loadAllThreads();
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
    <div>${text}</div>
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
  if (res.status !== "success") return;

  const msgs = res.messages || [];
  const map = new Map();

  msgs.forEach(m => {
    const isMe = String(m.senderPhone) === String(user.phone);
    const partnerPhone = isMe ? m.receiverPhone : m.senderPhone;
    const partnerName = isMe ? (m.receiverName || partnerPhone) : (m.senderName || partnerPhone);
    map.set(partnerPhone, {
      phone: partnerPhone,
      name: partnerName,
      lastMessage: m.message,
      subject: m.subject || "",
      unread: !isMe && String(m.status).toLowerCase() !== "read"
    });
  });

  if (map.size === 0) {
    container.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);">No conversations yet. Tap "Message Lister" on any flat or property to start chatting directly.</div>`;
    return;
  }

  container.innerHTML = Array.from(map.values()).map(t => `
    <div class="thread-item" onclick="openChatThread('${t.phone}', '${t.name.replace(/'/g, "")}', '${t.subject.replace(/'/g, "")}')">
      <div style="display:flex;align-items:center;gap:12px;">
        <div class="avatar-circle">${t.name.charAt(0).toUpperCase()}</div>
        <div>
          <div style="font-weight:800;font-size:0.95rem;">${t.name}</div>
          <div style="font-size:0.8rem;color:var(--text-muted);">${t.lastMessage}</div>
        </div>
      </div>
      ${t.unread ? `<span class="tag-pill tag-teal">New</span>` : `<span style="color:var(--text-muted);font-size:0.8rem;">Open →</span>`}
    </div>
  `).join("");
}

async function openChatThread(partnerPhone, partnerName, subject = "") {
  activeChatPartner = { phone: partnerPhone, name: partnerName, subject };
  document.getElementById("threadsListCard")?.classList.add("hidden");
  document.getElementById("activeChatCard")?.classList.remove("hidden");
  document.getElementById("chatPartnerTitle").textContent = partnerName;
  document.getElementById("chatSubjectSub").textContent = subject || "Direct Chat";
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

  // Typing indicator check
  const typingEl = document.getElementById("typingIndicator");
  if (typingEl) {
    typingEl.textContent = res.partnerTyping ? `${activeChatPartner.name} is typing...` : "";
  }

  const box = document.getElementById("chatMessagesBox");
  if (!box) return;

  box.innerHTML = (res.messages || []).map(m => {
    const isMe = String(m.senderPhone) === String(user.phone);
    const isRead = String(m.status).toLowerCase() === "read";
    const tickHtml = isMe
      ? (isRead ? `<span class="tick-read" title="Viewed">✓✓</span>` : `<span class="tick-sent" title="Delivered">✓</span>`)
      : "";

    return `
      <div class="msg-bubble ${isMe ? "msg-sent" : "msg-received"}">
        <div>${m.message}</div>
        <div class="msg-meta">
          <span>${m.time || ""}</span>
          ${tickHtml}
        </div>
      </div>
    `;
  }).join("");

  box.scrollTop = box.scrollHeight;
}

/* ---------------- PAGE 5: ACCOUNT, AUTH ROUTING & VERIFICATION (account.html) ---------------- */
function initAccountPage() {
  const authContainer = document.getElementById("authFormsSection");
  const profileContainer = document.getElementById("loggedInProfileSection");
  if (!authContainer || !profileContainer) return;

  renderAccountView();

  // Switch between Login & Sign Up tabs
  document.getElementById("showLoginTabBtn")?.addEventListener("click", () => {
    document.getElementById("loginFormBox").classList.remove("hidden");
    document.getElementById("signupFormBox").classList.add("hidden");
    document.getElementById("showLoginTabBtn").classList.add("active");
    document.getElementById("showSignupTabBtn").classList.remove("active");
  });

  document.getElementById("showSignupTabBtn")?.addEventListener("click", () => {
    document.getElementById("signupFormBox").classList.remove("hidden");
    document.getElementById("loginFormBox").classList.add("hidden");
    document.getElementById("showSignupTabBtn").classList.add("active");
    document.getElementById("showLoginTabBtn").classList.remove("active");
  });

  // Sign Up Submit (Blocks duplicate phone for SAME role, allows 1 Tenant + 1 Lister)
  document.getElementById("signupForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      fullName: document.getElementById("regFullName").value.trim(),
      phone: document.getElementById("regPhone").value.trim(),
      role: document.getElementById("regRole").value,
      password: document.getElementById("regPassword").value
    };

    const res = await apiCall("registerUser", payload);
    if (res.status === "success") {
      // Immediately log user in and hide sign-up form
      setCurrentUser(res.user);
      renderAccountView();
      showAlert("profileAlert", "Account created and logged in!", "success");
    } else {
      showAlert("authAlert", res.message || "Registration failed.", "error");
    }
  });

  // Log In Submit (Immediately hides login form and switches to Profile Dashboard)
  document.getElementById("loginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      phone: document.getElementById("loginPhone").value.trim(),
      role: document.getElementById("loginRole").value,
      password: document.getElementById("loginPassword").value
    };

    const res = await apiCall("loginUser", payload);
    if (res.status === "success") {
      setCurrentUser(res.user);
      renderAccountView();
      showAlert("profileAlert", `Welcome back, ${res.user.fullName}!`, "success");
    } else {
      showAlert("authAlert", res.message || "Invalid login details.", "error");
    }
  });

  // Manual OPay Transfer Verification Form
  document.getElementById("manualVerifyForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const user = getCurrentUser();
    if (!user) return;

    const senderName = document.getElementById("opaySenderName").value.trim();
    const txRef = document.getElementById("opayTxRef").value.trim();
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

  if (!user) {
    authSection.classList.remove("hidden");
    profileSection.classList.add("hidden");
    return;
  }

  // Logged in: completely hide Sign Up / Log In forms
  authSection.classList.add("hidden");
  profileSection.classList.remove("hidden");

  document.getElementById("profName").textContent = user.fullName;
  document.getElementById("profPhone").textContent = user.phone;
  document.getElementById("profRoleBadge").textContent = user.role;

  const vStatus = user.verificationStatus || "Unverified";
  const vBadge = document.getElementById("profVerifyBadge");
  vBadge.textContent = vStatus;
  vBadge.className = `tag-pill ${vStatus === "Verified" ? "tag-success" : vStatus === "Pending Verification" ? "tag-warning" : "tag-peach"}`;
}

function logoutUser() {
  setCurrentUser(null);
  renderAccountView();
}

function copyOpayAccount() {
  navigator.clipboard?.writeText(CONFIG.OPAY_ACCOUNT_NUMBER);
  showAlert("verifyAlert", `Copied OPay Account: ${CONFIG.OPAY_ACCOUNT_NUMBER} (${CONFIG.OPAY_ACCOUNT_NAME})`, "success");
}

function launchPaystackVerification() {
  const user = getCurrentUser();
  if (!user) return;

  if (typeof PaystackPop === "undefined") {
    showAlert("verifyAlert", "Paystack checkout script is still loading. Check your internet connection.", "error");
    return;
  }

  const handler = PaystackPop.setup({
    key: CONFIG.PAYSTACK_PUBLIC_KEY,
    email: `${user.phone.replace(/\D/g, "")}@findmehouse.ng`,
    amount: CONFIG.VERIFICATION_FEE_NGN * 100, // in kobo
    currency: "NGN",
    ref: "FMH_VER_" + Date.now(),
    metadata: {
      custom_fields: [
        { display_name: "Applicant Name", variable_name: "full_name", value: user.fullName },
        { display_name: "Phone Number", variable_name: "phone", value: user.phone },
        { display_name: "Account Role", variable_name: "role", value: user.role }
      ]
    },
    callback: async function (response) {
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
    },
    onClose: function () {
      showAlert("verifyAlert", "Online payment window closed. You can also pay directly via OPay transfer below.", "error");
    }
  });

  handler.openIframe();
}

/* ---------------- BOOTSTRAP ALL PAGES ---------------- */
document.addEventListener("DOMContentLoaded", () => {
  updateHeaderState();
  initExplorePage();
  initListerPage();
  initRequestsPage();
  initMessagesPage();
  initAccountPage();
});
