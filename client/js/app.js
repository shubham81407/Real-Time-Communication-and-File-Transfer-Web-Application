// ============================================================
// File: client/js/app.js
// Kaam: UI logic + Auth (fetch) + Real-time chat (Socket.IO client)
// ============================================================

// ------------------------------------------------------------
// SOCKET CONNECTION
// io() function /socket.io/socket.io.js script se aata hai (index.html me load hoti hai).
// Ye same server (jahan se page aaya) se WebSocket connection kholta hai.
// Ye line DOMContentLoaded ke bahar hai taaki socket poore file me sab jagah mile.
// ------------------------------------------------------------
// WebSocket pehla try kare che ane na chale to polling par fallback thai reconnect kare che
const socket = io({
  autoConnect: false,
  transports: ["websocket", "polling"],
  tryAllTransports: true,
  upgrade: true,
  extraHeaders: {
    "bypass-tunnel-reminder": "true",
  },
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  randomizationFactor: 0.3,
  timeout: 20000,
});

document.addEventListener("DOMContentLoaded", () => {
  // ----------------------------------------------------------
  // 1. ELEMENTS SELECT KARNA
  // ----------------------------------------------------------
  const authView = document.getElementById("auth-view");
  const chatView = document.getElementById("chat-view");

  const tabButtons = document.querySelectorAll(".tab-btn");
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");
  const loginError = document.getElementById("login-error");
  const loginSuccess = document.getElementById("login-success");
  const registerError = document.getElementById("register-error");
  const loginBtn = document.getElementById("login-btn");
  const registerBtn = document.getElementById("register-btn");
  const logoutBtn = document.getElementById("logout-btn");

  const myName = document.getElementById("my-name");
  const myAvatar = document.getElementById("my-avatar");
  const connectionStatus = document.getElementById("connection-status");
  const searchInput = document.getElementById("search-input");
  const conversationList = document.getElementById("conversation-list");

  const chatName = document.getElementById("chat-name");
  const e2eeBadge = document.getElementById("e2ee-badge");
  const chatAvatar = document.getElementById("chat-avatar");
  const chatStatus = document.getElementById("chat-status");
  const typingIndicator = document.getElementById("typing-indicator");
  const typingText = document.getElementById("typing-text");
  const backBtn = document.getElementById("back-btn");
  const clearChatBtn = document.getElementById("clear-chat-btn");
  const voiceCallBtn = document.getElementById("voice-call-btn");
  const videoCallBtn = document.getElementById("video-call-btn");
  const removeContactBtn = document.getElementById("remove-contact-btn");
  const leaveGroupBtn = document.getElementById("leave-group-btn");
  const manageGroupBtn = document.getElementById("manage-group-btn");
  const manageGroupDialog = document.getElementById("manage-group-dialog");
  const manageGroupTitle = document.getElementById("manage-group-title");
  const manageGroupSubtitle = document.getElementById("manage-group-subtitle");
  const manageGroupMembersList = document.getElementById("manage-group-members-list");
  const adminAddMemberSection = document.getElementById("admin-add-member-section");
  const groupAddUserList = document.getElementById("group-add-user-list");
  const closeManageGroupBtn = document.getElementById("close-manage-group-btn");
  const addContactBtn = document.getElementById("add-contact-btn");
  const addContactDialog = document.getElementById("add-contact-dialog");
  const contactSearchInput = document.getElementById("contact-search-input");
  const contactSearchResults = document.getElementById("contact-search-results");
  const closeContactDialogBtn = document.getElementById("close-contact-dialog-btn");

  const messageFeed = document.getElementById("message-feed");
  const messageForm = document.getElementById("message-form");
  const messageInput = document.getElementById("message-input");
  const messageSendBtn = messageForm.querySelector(".send-btn");
  const fileInput = document.getElementById("file-input");
  const attachBtn = messageForm.querySelector(".attach-btn");
  const cameraBtn = document.getElementById("camera-btn");
  const micBtn = document.getElementById("mic-btn");
  const voiceRecordingBar = document.getElementById("voice-recording-bar");
  const recordingTimer = document.getElementById("recording-timer");
  const cancelRecordBtn = document.getElementById("cancel-record-btn");
  const sendRecordBtn = document.getElementById("send-record-btn");
  const cameraDialog = document.getElementById("camera-dialog");
  const cameraVideo = document.getElementById("camera-video");
  const cameraPreview = document.getElementById("camera-preview");
  const cameraCanvas = document.getElementById("camera-canvas");
  const switchCameraBtn = document.getElementById("switch-camera-btn");
  const captureSnapBtn = document.getElementById("capture-snap-btn");
  const retakeSnapBtn = document.getElementById("retake-snap-btn");
  const sendSnapBtn = document.getElementById("send-snap-btn");
  const closeCameraBtn = document.getElementById("close-camera-btn");
  const imageLightboxDialog = document.getElementById("image-lightbox-dialog");
  const lightboxImage = document.getElementById("lightbox-image");
  const closeLightboxBtn = document.getElementById("close-lightbox-btn");
  const incomingCallDialog = document.getElementById("incoming-call-dialog");
  const incomingCallerAvatar = document.getElementById("incoming-caller-avatar");
  const incomingCallerName = document.getElementById("incoming-caller-name");
  const incomingCallType = document.getElementById("incoming-call-type");
  const acceptCallBtn = document.getElementById("accept-call-btn");
  const rejectCallBtn = document.getElementById("reject-call-btn");
  const activeCallDialog = document.getElementById("active-call-dialog");
  const callVideoStage = document.getElementById("call-video-stage");
  const remoteAudio = document.getElementById("remoteAudio");
  const remoteVideo = document.getElementById("remoteVideo");
  const localVideo = document.getElementById("localVideo");
  const callVoiceStage = document.getElementById("call-voice-stage");
  const callPeerAvatar = document.getElementById("call-peer-avatar");
  const callPeerName = document.getElementById("call-peer-name");
  const callStatusText = document.getElementById("call-status-text");
  const callDurationTimer = document.getElementById("call-duration-timer");
  const toggleMicBtn = document.getElementById("toggle-mic-btn");
  const toggleCamBtn = document.getElementById("toggle-cam-btn");
  const endCallBtn = document.getElementById("end-call-btn");
  const appNotice = document.getElementById("app-notice");
  const createGroupDialog = document.getElementById("create-group-dialog");
  const createGroupForm = document.getElementById("create-group-form");
  const groupNameInput = document.getElementById("group-name");
  const groupMemberList = document.getElementById("group-member-list");
  const groupMembersEmpty = document.getElementById("group-members-empty");
  const groupError = document.getElementById("group-error");
  const submitGroupBtn = document.getElementById("submit-group-btn");

  // ----------------------------------------------------------
  // 2. APP STATE (jo cheezein app ko yaad rakhni hain)
  // ----------------------------------------------------------
  const STORAGE_KEY = "chatUser"; // localStorage ki key
  const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;
  const AVATAR_COLORS = ["avatar-blue", "avatar-pink", "avatar-green", "avatar-orange", "avatar-purple"];
  const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

  let currentUser = null; // logged-in user: { id, username, email, ... }
  let activeChat = null; // jis user se abhi chat khuli hai: { id, username }
  let activeGroup = null; // Agar group select ho: { id, name }
  let activeChatType = null;
  let userGroups = []; // User ke saare groups
  let allUsers = []; // /api/users se aaye baaki saare users
  let onlineUserIds = []; // server ne jo online users ki id list bheji
  const lastMessages = {}; // { userId: { text, time } } sidebar preview ke liye
  const lastGroupMessages = {}; // { groupId: { text, time } } group preview ke liye
  const unreadCounts = {}; // { userId: number } jin chats ke messages abhi padhe nahi
  const groupUnreadCounts = {}; // { groupId: number } unread group counts
  let noticeTimer = null;
  let hasConnectedOnce = false;
  let typingHideTimer = null;
  let lastTypingEmitAt = 0;
  let isCurrentlyTyping = false;

  // Stage 6: E2EE state
  let myE2eePrivateKey = null;
  let e2eeInitPromise = Promise.resolve();
  const peerSharedKeys = new Map(); // peerUserId -> CryptoKey (AES-GCM 256)
  const peerE2eeReady = new Map(); // peerUserId -> boolean
  const decryptedMessageCache = new Map(); // messageId -> decrypted plaintext

  // ----------------------------------------------------------
  // 3. HELPER FUNCTIONS
  // ----------------------------------------------------------

  // database ni UTC date/time string ne local milliseconds ma badalva mate helper
  function parseTimestamp(value) {
    if (!value) return 0;
    let text = String(value);
    if (!text.includes("T")) text = text.replace(" ", "T");
    if (!/[zZ]$|[+-]\d{2}:?\d{2}$/.test(text)) text += "Z";
    const ms = new Date(text).getTime();
    return Number.isNaN(ms) ? 0 : ms;
  }

  // sidebar ma user nu list sort rahe te mate eno latest message time update kare che
  function updateUserLastMessageTime(userId, createdAt) {
    const target = allUsers.find((u) => Number(u.id) === Number(userId));
    if (target) target.last_message_time = createdAt || null;
  }

  // sidebar ma group nu list sort rahe te mate eno latest message time update kare che
  function updateGroupLastMessageTime(groupId, createdAt) {
    const target = userGroups.find((g) => Number(g.id) === Number(groupId));
    if (target) target.last_message_time = createdAt || null;
  }

  // Database ka time (jaise "2026-11-06 14:30:00", UTC me) ko local "2:30 PM" me badalta hai.
  // Value na mile to abhi ka time dikhata hai.
  function formatTime(value) {
    let date = new Date();
    const ms = parseTimestamp(value);
    if (ms > 0) date = new Date(ms);
    return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }

  // Feed ko sabse neeche scroll karo taaki naya message dikhe.
  function scrollToBottom() {
    messageFeed.scrollTop = messageFeed.scrollHeight;
  }

  // User id se ek fixed avatar color chuno (same user ko hamesha same color).
  function colorFor(userId) {
    return AVATAR_COLORS[Number(userId) % AVATAR_COLORS.length];
  }

  // Kya ye user abhi online hai? (ids number/string kuch bhi aayein, Number() se compare)
  function isOnline(userId) {
    return onlineUserIds.map(Number).includes(Number(userId));
  }

  // ---------- Stage 6: E2EE & XSS Helpers ----------
  // HTML special characters ne safe banave che jethi XSS attack na thaye
  function escapeHTML(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // check kare che ke browser ma HTTPS/localhost par WebCrypto API chalu che ke nahi
  function isWebCryptoAvailable() {
    return Boolean(window.crypto && window.crypto.subtle);
  }

  // encrypted binary data ne server par mokalva mate Base64 text ma convert kare che
  function arrayBufferToBase64(buffer) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.byteLength; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
  }

  // server mathi aavela Base64 encrypted text ne pachu binary bytes ma badle che
  function base64ToUint8Array(base64) {
    const binary = window.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  // user login thay etle browser ma E2EE public/private key pair banavi public key server par mukle che
  async function ensureMyE2eeKeys(user) {
    if (!user || !user.id || !isWebCryptoAvailable()) return;
    const storageKey = `e2ee_keys_${user.id}`;
    try {
      let stored = null;
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        try {
          stored = JSON.parse(raw);
        } catch (e) {
          stored = null;
        }
      }

      if (stored && stored.publicKeyJwk && stored.privateKeyJwk) {
        myE2eePrivateKey = await window.crypto.subtle.importKey(
          "jwk",
          stored.privateKeyJwk,
          { name: "ECDH", namedCurve: "P-256" },
          false,
          ["deriveKey"]
        );
        await apiPost("/api/users/public-key", {
          userId: user.id,
          publicKey: JSON.stringify(stored.publicKeyJwk),
        });
        return;
      }

      const keyPair = await window.crypto.subtle.generateKey(
        { name: "ECDH", namedCurve: "P-256" },
        true,
        ["deriveKey"]
      );
      const publicKeyJwk = await window.crypto.subtle.exportKey("jwk", keyPair.publicKey);
      const privateKeyJwk = await window.crypto.subtle.exportKey("jwk", keyPair.privateKey);

      localStorage.setItem(storageKey, JSON.stringify({ publicKeyJwk, privateKeyJwk }));
      myE2eePrivateKey = keyPair.privateKey;

      await apiPost("/api/users/public-key", {
        userId: user.id,
        publicKey: JSON.stringify(publicKeyJwk),
      });
    } catch (err) {
      console.warn("[E2EE] Key initialization skipped:", err.message);
      myE2eePrivateKey = null;
    }
  }

  // samne vala ni public key ane potani private key milavi ek shared AES key banave che
  async function getOrDeriveSharedKey(peerUserId, forceRefresh = false) {
    const peerId = Number(peerUserId);
    try {
      await e2eeInitPromise;
    } catch (e) {
      // Ignore init error; checked below
    }
    if (!peerId || !myE2eePrivateKey || !isWebCryptoAvailable()) {
      peerE2eeReady.set(peerId, false);
      return null;
    }
    if (!forceRefresh && peerSharedKeys.has(peerId)) {
      return peerSharedKeys.get(peerId);
    }

    try {
      const res = await apiGet(`/api/users/${peerId}/public-key`);
      if (!res.ok || !res.data || !res.data.publicKey) {
        peerE2eeReady.set(peerId, false);
        return null;
      }

      const peerJwk = JSON.parse(res.data.publicKey);
      const peerPublicKey = await window.crypto.subtle.importKey(
        "jwk",
        peerJwk,
        { name: "ECDH", namedCurve: "P-256" },
        false,
        []
      );

      const sharedKey = await window.crypto.subtle.deriveKey(
        { name: "ECDH", public: peerPublicKey },
        myE2eePrivateKey,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"]
      );

      peerSharedKeys.set(peerId, sharedKey);
      peerE2eeReady.set(peerId, true);
      return sharedKey;
    } catch (err) {
      console.warn("[E2EE] Shared key derivation failed:", err.message);
      peerE2eeReady.set(peerId, false);
      return null;
    }
  }

  // message mokalta pehla browser ma encrypt karva mate aa code che
  async function encryptTextForPeer(peerUserId, plaintext) {
    const sharedKey = await getOrDeriveSharedKey(peerUserId);
    if (!sharedKey) return null;

    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(plaintext);
    const cipherBuffer = await window.crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      sharedKey,
      encoded
    );

    return {
      content: arrayBufferToBase64(cipherBuffer),
      iv: arrayBufferToBase64(iv),
      isEncrypted: true,
    };
  }

  // aavela encrypted message ne shared key thi browser ma decrypt kari vachva layak banave che
  async function decryptMessageForDisplay(msg, peerUserId) {
    if (!msg || !msg.is_encrypted || !msg.iv || msg.is_deleted) {
      return msg ? msg.message : "";
    }
    const cacheKey = msg.id ? Number(msg.id) : null;
    if (cacheKey && decryptedMessageCache.has(cacheKey)) {
      return decryptedMessageCache.get(cacheKey);
    }
    const ivBytes = base64ToUint8Array(msg.iv);
    const cipherBytes = base64ToUint8Array(msg.message);

    const tryDecryptWithKey = async (forceRefresh) => {
      const sharedKey = await getOrDeriveSharedKey(peerUserId, forceRefresh);
      if (!sharedKey) return null;
      const plainBuffer = await window.crypto.subtle.decrypt(
        { name: "AES-GCM", iv: ivBytes },
        sharedKey,
        cipherBytes
      );
      return new TextDecoder().decode(plainBuffer);
    };

    try {
      const hadCachedKey = peerSharedKeys.has(Number(peerUserId));
      try {
        const plaintext = await tryDecryptWithKey(false);
        if (plaintext !== null) {
          if (cacheKey) decryptedMessageCache.set(cacheKey, plaintext);
          return plaintext;
        }
      } catch (firstErr) {
        if (hadCachedKey) {
          const refreshedPlaintext = await tryDecryptWithKey(true);
          if (refreshedPlaintext !== null) {
            if (cacheKey) decryptedMessageCache.set(cacheKey, refreshedPlaintext);
            return refreshedPlaintext;
          }
        }
      }
      return "🔒 Encrypted message (from a previous session)";
    } catch (err) {
      return "🔒 Encrypted message (from a previous session)";
    }
  }

  // ---------- localStorage helpers ----------
  // refresh pachi pan user yaad rahe te mate browser na localStorage ma save/clear kare che
  function saveUser(user) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  }
  function clearUser() {
    localStorage.removeItem(STORAGE_KEY);
  }

  // ---------- Auth UI helpers ----------
  // login/register form ma error ke success message dekhade che ane button loading state sambhale che
  function showMessage(element, text, type) {
    element.textContent = text;
    element.style.color = type === "success" ? "#00a884" : "";
  }
  function clearAuthMessages() {
    showMessage(loginError, "", "error");
    showMessage(loginSuccess, "", "error");
    showMessage(registerError, "", "error");
  }
  function setLoading(button, isLoading, loadingText, normalText) {
    button.disabled = isLoading;
    button.textContent = isLoading ? loadingText : normalText;
  }
  // screen par thodi var mate notification toast batave che
  function showNotice(message, type) {
    appNotice.textContent = message;
    appNotice.className = "app-notice " + (type || "");
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => appNotice.classList.add("hidden"), 4000);
  }
  // Login ane Register tab vacche switch karva mate
  function switchTab(tabName) {
    tabButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === tabName));
    loginForm.classList.toggle("active", tabName === "login");
    registerForm.classList.toggle("active", tabName === "register");
    clearAuthMessages();
  }

  // Tunnel-safe HTTP request helpers with AbortController timeout + transient 502-504 retry
  // server ne HTTP request mokalva mate common helper je timeout ane localtunnel 502 retry sambhale che
  async function apiRequest(url, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const timeoutMs = Number(options.timeoutMs) || 15000;
    const maxAttempts = method === "GET" && options.retry !== false ? 2 : 1;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const headers = Object.assign(
          { "bypass-tunnel-reminder": "true" },
          options.headers || {}
        );
        const response = await fetch(url, {
          method,
          headers,
          credentials: "same-origin",
          body: options.body,
          signal: controller.signal,
        });
        clearTimeout(timer);

        const isTransientGatewayError = response.status >= 502 && response.status <= 504;
        if (isTransientGatewayError && attempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 400));
          continue;
        }

        let data = {};
        try {
          data = await response.json();
        } catch (parseError) {
          data = isTransientGatewayError
            ? { error: "Tunnel or server temporarily unavailable. Please try again." }
            : {};
        }
        return { ok: response.ok, status: response.status, data };
      } catch (networkError) {
        clearTimeout(timer);
        if (attempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 400));
          continue;
        }
        const isTimeout = networkError && networkError.name === "AbortError";
        return {
          ok: false,
          status: 0,
          data: {
            error: isTimeout
              ? "Request timed out over the connection. Please try again."
              : "Cannot reach the server. Is it running?",
          },
        };
      }
    }
  }

  // JSON data sathe POST, GET, DELETE ane file upload requests mokalva na shortcut functions
  function apiPost(url, body, timeoutMs = 15000) {
    return apiRequest(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      timeoutMs,
    });
  }

  function apiGet(url, timeoutMs = 15000) {
    return apiRequest(url, { method: "GET", timeoutMs });
  }

  function apiDelete(url, timeoutMs = 15000) {
    return apiRequest(url, { method: "DELETE", timeoutMs });
  }

  function apiUpload(url, formData, timeoutMs = 60000) {
    return apiRequest(url, {
      method: "POST",
      body: formData,
      timeoutMs,
    });
  }

  // ----------------------------------------------------------
  // 4. CHAT UI FUNCTIONS
  // ----------------------------------------------------------

  // Feed me placeholder text dikhane ke liye (jaise "Select a user to start chatting").
  // class "feed-placeholder" isliye lagayi taaki pehla message aate hi ise hata sakein.
  function showFeedPlaceholder(text) {
    messageFeed.textContent = ""; // feed khali karo
    const wrapper = document.createElement("div");
    wrapper.className = "date-divider feed-placeholder";
    const span = document.createElement("span");
    span.textContent = text;
    wrapper.appendChild(span);
    messageFeed.appendChild(wrapper);
  }

  // upload URL sachoch same server no /uploads/ path che ke nahi te check kare che
  function safeUploadUrl(value) {
    if (typeof value !== "string" || !value) return null;
    try {
      const url = new URL(value, window.location.origin);
      if (url.origin !== window.location.origin || !url.pathname.startsWith("/uploads/") || url.search || url.hash) {
        return null;
      }
      return url.pathname;
    } catch (error) {
      return null;
    }
  }

  // message text mathi file/photo/voice attachment ni JSON detail alag kadhe che
  function parseAttachment(messageText) {
    const raw = String(messageText || "");
    const prefix = "chat-attachment:";
    if (raw.startsWith(prefix)) {
      try {
        const attachment = JSON.parse(raw.slice(prefix.length));
        const url = safeUploadUrl(attachment.url);
        if (!url || attachment.type !== "file") return null;
        return {
          url,
          fileName: typeof attachment.fileName === "string" ? attachment.fileName.slice(0, 255) : "Shared file",
          fileSize: Number(attachment.fileSize) || 0,
          fileType: typeof attachment.fileType === "string" ? attachment.fileType : "",
        };
      } catch (error) {
        return null;
      }
    }

    // Older versions stored attachment markup. Extract only its text and a
    // same-origin upload URL; the parsed HTML is never inserted into the page.
    if (raw.startsWith("<") && raw.includes("file-message")) {
      const parsed = new DOMParser().parseFromString(raw, "text/html");
      const container = parsed.querySelector(".file-message");
      const link = container && container.querySelector("a[href]");
      const image = container && container.querySelector("img[src]");
      const url = safeUploadUrl((link && link.getAttribute("href")) || (image && image.getAttribute("src")));
      if (!url) return null;
      const linkText = link ? link.textContent.trim().replace(/^[📁📄]\s*/, "") : "";
      return {
        url,
        fileName: (linkText || (image && image.getAttribute("alt")) || "Shared file").slice(0, 255),
        fileSize: 0,
      };
    }
    return null;
  }

  // attachment audio, photo ke document hoy e pramane chat bubble andar UI banave che
  function createAttachmentElement(attachment) {
    const fileName = attachment.fileName.replace(/[\\/\0]/g, "_");
    const fileType = (attachment.fileType || "").toLowerCase();
    const isAudio = /\.(webm|ogg|mp3|wav|m4a|mp4|aac)$/i.test(attachment.url) ||
                    /\.(webm|ogg|mp3|wav|m4a|mp4|aac)$/i.test(fileName) ||
                    fileType.startsWith("audio/");
    const isImage = /\.(png|jpe?g|gif|webp)$/i.test(attachment.url) || fileType.startsWith("image/");

    if (isAudio) {
      const wrap = document.createElement("div");
      wrap.className = "audio-message";
      const audio = document.createElement("audio");
      audio.controls = true;
      audio.preload = "metadata";
      audio.src = attachment.url;
      wrap.appendChild(audio);
      return wrap;
    }

    const wrap = document.createElement("div");
    wrap.className = "file-message";

    if (isImage) {
      const image = document.createElement("img");
      image.className = "file-preview";
      image.src = attachment.url;
      image.alt = fileName;
      image.loading = "lazy";
      image.addEventListener("click", () => {
        if (lightboxImage && imageLightboxDialog) {
          lightboxImage.src = attachment.url;
          imageLightboxDialog.showModal();
        }
      });
      wrap.appendChild(image);
    }

    const link = document.createElement("a");
    link.href = attachment.url;
    link.download = fileName;
    link.textContent = fileName;
    wrap.appendChild(link);

    if (attachment.fileSize > 0) {
      const size = document.createElement("span");
      size.className = "file-size";
      size.textContent = `${(attachment.fileSize / 1024).toFixed(1)} KB`;
      wrap.appendChild(size);
    }
    return wrap;
  }

  // sidebar ma dekhava mate message ke attachment nu nano summary text banave che
  function messagePreview(msgOrText) {
    if (msgOrText && typeof msgOrText === "object") {
      if (msgOrText.is_deleted) return "This message was deleted";
      return messagePreview(msgOrText.message);
    }
    const attachment = parseAttachment(msgOrText);
    if (attachment) {
      const ft = (attachment.fileType || "").toLowerCase();
      if (/\.(webm|ogg|mp3|wav|m4a|mp4|aac)$/i.test(attachment.url) ||
          /\.(webm|ogg|mp3|wav|m4a|mp4|aac)$/i.test(attachment.fileName || "") ||
          ft.startsWith("audio/")) {
        return "🎤 Voice note";
      }
      if (/\.(png|jpe?g|gif|webp)$/i.test(attachment.url) || ft.startsWith("image/")) {
        return "📷 Photo";
      }
      return `File: ${attachment.fileName}`;
    }
    return String(msgOrText || "").slice(0, 100);
  }

  // message deleted, file, ke normal text hoy e hisab thi bubble content banave che
  function renderMessageContent(messageText, isDeleted = false) {
    if (isDeleted) {
      const deletedEl = document.createElement("p");
      deletedEl.className = "message-text message-deleted";
      deletedEl.textContent = "This message was deleted";
      return deletedEl;
    }

    const raw = String(messageText || "").trim();
    const attachment = parseAttachment(raw);
    if (attachment) return createAttachmentElement(attachment);

    const textEl = document.createElement("p");
    textEl.classList.add("message-text");
    textEl.textContent = raw;
    return textEl;
  }

  // WhatsApp jevo single tick (sent), double grey tick (delivered), ane blue tick (read) banave che
  function createStatusTickElement(status) {
    const tick = document.createElement("span");
    const normalized = status === "read" || status === "delivered" ? status : "sent";
    tick.className = `message-status ${normalized}`;
    tick.textContent = normalized === "sent" ? "✓" : "✓✓";
    tick.title = normalized.charAt(0).toUpperCase() + normalized.slice(1);
    return tick;
  }

  // bubble ni niche (edited) label, time ane status tick jode che
  function createMessageMeta(msg, type, chatType) {
    const meta = document.createElement("div");
    meta.className = "message-meta";

    if (msg.is_edited && !msg.is_deleted) {
      const editedEl = document.createElement("span");
      editedEl.className = "message-edited";
      editedEl.textContent = "(edited)";
      meta.appendChild(editedEl);
    }

    const timeEl = document.createElement("span");
    timeEl.classList.add("message-time");
    timeEl.textContent = formatTime(msg.created_at);
    meta.appendChild(timeEl);

    if (type === "sent" && !msg.is_deleted) {
      meta.appendChild(createStatusTickElement(msg.status));
    }

    return meta;
  }

  // screen par khullela badha message 3-dot menus bandh kare che
  function closeAllMessageMenus() {
    document.querySelectorAll(".message-actions.open").forEach((el) => el.classList.remove("open"));
  }

  // message bubble andar j text edit karvanu form kholi save karta socket par edit mokle che
  function startInlineEdit(bubble, msg, chatType) {
    const existingForm = bubble.querySelector(".message-edit-form");
    if (existingForm) return;

    const textEl = bubble.querySelector(".message-text");
    if (!textEl) return;

    const currentText = textEl.textContent;
    const form = document.createElement("form");
    form.className = "message-edit-form";

    const input = document.createElement("input");
    input.type = "text";
    input.className = "message-edit-input";
    input.value = currentText;
    input.maxLength = 5000;

    const actions = document.createElement("div");
    actions.className = "message-edit-actions";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Cancel";

    const saveBtn = document.createElement("button");
    saveBtn.type = "submit";
    saveBtn.className = "save-edit-btn";
    saveBtn.textContent = "Save";

    actions.appendChild(cancelBtn);
    actions.appendChild(saveBtn);
    form.appendChild(input);
    form.appendChild(actions);

    textEl.replaceWith(form);
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);

    const cancelEdit = () => {
      if (form.parentNode) form.replaceWith(textEl);
    };

    cancelBtn.addEventListener("click", cancelEdit);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") cancelEdit();
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const updated = input.value.trim();
      if (!updated) return;
      if (updated === currentText) {
        cancelEdit();
        return;
      }
      if (chatType === "private" && activeChat) {
        const encrypted = await encryptTextForPeer(activeChat.id, updated);
        if (encrypted) {
          socket.emit("edit_message", {
            chat_type: chatType,
            message_id: msg.id,
            content: encrypted.content,
            iv: encrypted.iv,
            isEncrypted: true,
          });
          cancelEdit();
          return;
        }
      }
      socket.emit("edit_message", {
        chat_type: chatType,
        message_id: msg.id,
        message: updated,
      });
      cancelEdit();
    });
  }

  // potana bhejela message par Edit ane Delete option valo 3-dot menu banave che
  function createMessageActions(bubble, msg, chatType) {
    const wrapper = document.createElement("div");
    wrapper.className = "message-actions";

    const menuBtn = document.createElement("button");
    menuBtn.type = "button";
    menuBtn.className = "message-menu-btn";
    menuBtn.title = "Message options";
    menuBtn.setAttribute("aria-label", "Message options");
    menuBtn.textContent = "⋮";

    const dropdown = document.createElement("div");
    dropdown.className = "message-menu-dropdown";

    const isAttachment = Boolean(parseAttachment(msg.message));
    if (!isAttachment) {
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "message-menu-item";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeAllMessageMenus();
        startInlineEdit(bubble, msg, chatType);
      });
      dropdown.appendChild(editBtn);
    }

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "message-menu-item delete";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeAllMessageMenus();
      if (!window.confirm("Delete this message?")) return;
      socket.emit("delete_message", {
        chat_type: chatType,
        message_id: msg.id,
      });
    });
    dropdown.appendChild(deleteBtn);

    menuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const wasOpen = wrapper.classList.contains("open");
      closeAllMessageMenus();
      if (!wasOpen) wrapper.classList.add("open");
    });

    wrapper.appendChild(menuBtn);
    wrapper.appendChild(dropdown);
    return wrapper;
  }

  // check kare che ke message voice note ke audio attachment che ke nahi
  function isAudioAttachment(messageText) {
    const attachment = parseAttachment(messageText);
    if (!attachment) return false;
    const ft = (attachment.fileType || "").toLowerCase();
    return /\.(webm|ogg|mp3|wav|m4a|mp4|aac)$/i.test(attachment.url) ||
           /\.(webm|ogg|mp3|wav|m4a|mp4|aac)$/i.test(attachment.fileName || "") ||
           ft.startsWith("audio/");
  }

  let cachedSpeechVoices = [];
  let activeSpeechUtterance = null;
  let activeSpeechButton = null;
  let speechDelayTimer = null;
  let speechKeepAliveTimer = null;

  // browser ni speechSynthesis voices list load kari cache ma store kare che
  function loadSpeechVoices() {
    if (!("speechSynthesis" in window)) return [];
    const voices = window.speechSynthesis.getVoices();
    if (Array.isArray(voices) && voices.length > 0) {
      cachedSpeechVoices = voices;
    }
    return cachedSpeechVoices;
  }

  if ("speechSynthesis" in window) {
    loadSpeechVoices();
    if (typeof window.speechSynthesis.addEventListener === "function") {
      window.speechSynthesis.addEventListener("voiceschanged", loadSpeechVoices);
    } else {
      window.speechSynthesis.onvoiceschanged = loadSpeechVoices;
    }
  }

  // target bhasha (en-US, hi-IN, gu-IN) sathe match thato best voice shoddhe che
  function pickSpeechVoice(voices, locale) {
    if (!Array.isArray(voices) || voices.length === 0) return null;
    const normalizedTarget = String(locale || "en-US").replace(/_/g, "-").toLowerCase();
    const baseLang = normalizedTarget.split("-")[0];

    const exact = voices.find((v) => String(v.lang || "").replace(/_/g, "-").toLowerCase() === normalizedTarget);
    if (exact) return exact;

    const prefixMatches = voices.filter((v) => {
      const voiceLang = String(v.lang || "").replace(/_/g, "-").toLowerCase();
      return voiceLang === baseLang || voiceLang.startsWith(`${baseLang}-`);
    });
    if (prefixMatches.length === 0) return null;

    return prefixMatches.find((v) => v.localService) || prefixMatches[0];
  }

  // bolvanu bandh thay ke cancel thay tyare timers ane Listen button reset kare che
  function resetActiveSpeechState() {
    if (speechDelayTimer) {
      clearTimeout(speechDelayTimer);
      speechDelayTimer = null;
    }
    if (speechKeepAliveTimer) {
      clearInterval(speechKeepAliveTimer);
      speechKeepAliveTimer = null;
    }
    if (activeSpeechButton) {
      activeSpeechButton.textContent = "🔊 Listen";
      activeSpeechButton.setAttribute("aria-pressed", "false");
      activeSpeechButton = null;
    }
    activeSpeechUtterance = null;
  }

  // translate karela voice note text ne Listen button dabavta browser ma vachi sambhlave che
  function speakTranslation(text, targetLang, triggerButton = null) {
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined" || !text) {
      showNotice("Speech playback is not supported in this browser.", "error");
      return;
    }

    const isSameActiveButton = Boolean(
      triggerButton &&
      activeSpeechButton === triggerButton &&
      (window.speechSynthesis.speaking || window.speechSynthesis.pending || speechDelayTimer)
    );

    window.speechSynthesis.cancel();
    resetActiveSpeechState();

    if (isSameActiveButton) {
      return;
    }

    const langMap = { en: "en-US", hi: "hi-IN", gu: "gu-IN" };
    const locale = langMap[targetLang] || "en-US";
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale;

    activeSpeechUtterance = utterance;
    if (triggerButton) {
      activeSpeechButton = triggerButton;
      triggerButton.textContent = "⏹ Stop";
      triggerButton.setAttribute("aria-pressed", "true");
    }

    utterance.onend = () => {
      if (activeSpeechUtterance === utterance) {
        resetActiveSpeechState();
      }
    };

    utterance.onerror = (event) => {
      const code = event && event.error ? String(event.error) : "";
      if (activeSpeechUtterance === utterance) {
        resetActiveSpeechState();
      }
      if (code && code !== "canceled" && code !== "interrupted") {
        showNotice(`Speech playback failed (${code}).`, "error");
      }
    };

    // Short delay after cancel() avoids Chromium silently dropping the new utterance
    // and gives getVoices() time to populate when first initialized.
    const delayMs = loadSpeechVoices().length > 0 ? 60 : 180;
    speechDelayTimer = setTimeout(() => {
      speechDelayTimer = null;
      if (activeSpeechUtterance !== utterance) return;
      const voices = loadSpeechVoices();
      const matchedVoice = pickSpeechVoice(voices, locale);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        window.speechSynthesis.speak(utterance);
        speechKeepAliveTimer = setInterval(() => {
          if (!window.speechSynthesis.speaking) {
            clearInterval(speechKeepAliveTimer);
            speechKeepAliveTimer = null;
            return;
          }
          if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
        }, 5000);
      } catch (err) {
        resetActiveSpeechState();
        showNotice("Speech playback failed in this browser.", "error");
      }
    }, delayMs);
  }

  // message bubble niche English, Hindi ane Gujarati translate karvano widget banave che
  function createTranslationWidget({ bubble, isAudio, getSourceText }) {
    const controls = document.createElement("div");
    controls.className = "translate-controls";

    const triggerBtn = document.createElement("button");
    triggerBtn.type = "button";
    triggerBtn.className = "translate-trigger-btn";
    triggerBtn.textContent = isAudio ? "🌐 Translate Audio" : "🌐 Translate";

    const picker = document.createElement("div");
    picker.className = "translate-lang-picker hidden";

    const langs = isAudio
      ? [
          { code: "en", label: "EN" },
          { code: "hi", label: "HI" },
          { code: "gu", label: "GU" },
        ]
      : [
          { code: "en", label: "English" },
          { code: "hi", label: "हिन्दी" },
          { code: "gu", label: "ગુજરાતી" },
        ];

    triggerBtn.addEventListener("click", () => {
      picker.classList.toggle("hidden");
    });

    langs.forEach(({ code, label }) => {
      const langBtn = document.createElement("button");
      langBtn.type = "button";
      langBtn.className = "translate-lang-btn";
      langBtn.textContent = label;

      langBtn.addEventListener("click", async () => {
        const sourceText = String(getSourceText() || "").trim();
        let box = bubble.querySelector(".translation-box");
        if (!box) {
          box = document.createElement("div");
          box.className = "translation-box";
          const meta = bubble.querySelector(".message-meta");
          if (meta) bubble.insertBefore(box, meta);
          else bubble.appendChild(box);
        }

        if (!sourceText) {
          box.textContent = "";
          const emptyNote = document.createElement("div");
          emptyNote.className = "translation-box-empty";
          emptyNote.textContent = "No speech transcript was captured for this voice note";
          const actions = document.createElement("div");
          actions.className = "translation-box-actions";
          const hideBtn = document.createElement("button");
          hideBtn.type = "button";
          hideBtn.className = "translation-action-link";
          hideBtn.textContent = "Hide translation";
          hideBtn.addEventListener("click", () => box.remove());
          actions.appendChild(hideBtn);
          box.appendChild(emptyNote);
          box.appendChild(actions);
          picker.classList.add("hidden");
          return;
        }

        const allButtons = picker.querySelectorAll("button");
        allButtons.forEach((b) => { b.disabled = true; });
        try {
          const res = await apiPost("/api/translate", { text: sourceText, targetLang: code });
          if (!res.ok) throw new Error(res.data.error || "Translation failed.");

          const translated = res.data.translatedText || "";
          box.textContent = "";

          const textDiv = document.createElement("div");
          textDiv.textContent = translated;
          box.appendChild(textDiv);

          const actions = document.createElement("div");
          actions.className = "translation-box-actions";

          if (isAudio) {
            const listenBtn = document.createElement("button");
            listenBtn.type = "button";
            listenBtn.className = "translation-action-link";
            listenBtn.textContent = "🔊 Listen";
            listenBtn.setAttribute("aria-pressed", "false");
            listenBtn.addEventListener("click", () => speakTranslation(translated, code, listenBtn));
            actions.appendChild(listenBtn);
          }

          const hideBtn = document.createElement("button");
          hideBtn.type = "button";
          hideBtn.className = "translation-action-link";
          hideBtn.textContent = "Hide translation";
          hideBtn.addEventListener("click", () => box.remove());
          actions.appendChild(hideBtn);

          box.appendChild(actions);
          picker.classList.add("hidden");
        } catch (err) {
          showNotice(err.message || "Translation failed.", "error");
        } finally {
          allButtons.forEach((b) => { b.disabled = false; });
        }
      });

      picker.appendChild(langBtn);
    });

    controls.appendChild(triggerBtn);
    controls.appendChild(picker);
    return controls;
  }

  // Ek message bubble banakar feed me jodta hai.
  // msg = server ka savedMessage object ({ sender_id, receiver_id, message, created_at ... })
  // type = "sent" ya "received"
  function addMessageBubble(msg, type) {
    if (msg.id && messageFeed.querySelector(`.message[data-message-id="${msg.id}"][data-chat-type="private"]`)) {
      return;
    }
    const placeholder = messageFeed.querySelector(".feed-placeholder");
    if (placeholder) placeholder.remove();

    const bubble = document.createElement("div");
    bubble.classList.add("message", type);
    if (msg.id) {
      bubble.dataset.messageId = String(msg.id);
      bubble.dataset.chatType = "private";
    }

    const contentEl = renderMessageContent(msg.message, Boolean(msg.is_deleted));
    const metaEl = createMessageMeta(msg, type, "private");

    bubble.appendChild(contentEl);

    if (!msg.is_deleted) {
      const isAttachment = Boolean(parseAttachment(msg.message));
      const isAudio = isAudioAttachment(msg.message);
      if (!isAttachment) {
        bubble.appendChild(
          createTranslationWidget({
            bubble,
            isAudio: false,
            getSourceText: () => {
              const p = bubble.querySelector(".message-text");
              return p ? p.textContent : msg.message;
            },
          })
        );
      } else if (isAudio) {
        bubble.appendChild(
          createTranslationWidget({
            bubble,
            isAudio: true,
            getSourceText: () => msg.transcript || "",
          })
        );
      }
    }

    bubble.appendChild(metaEl);

    if (type === "sent" && !msg.is_deleted && msg.id) {
      bubble.appendChild(createMessageActions(bubble, msg, "private"));
    }

    messageFeed.appendChild(bubble);
    scrollToBottom();
  }

  // Sidebar ki "last message" preview update karne ke liye data store karo.
  function setLastMessage(userId, text, createdAt) {
    lastMessages[userId] = { text: text, time: formatTime(createdAt) };
  }

  // group chat nu chellu message ane time sidebar mate save kare che
  function setLastGroupMessage(groupId, text, createdAt) {
    lastGroupMessages[groupId] = { text: text, time: formatTime(createdAt) };
  }

  // chat header mathi typing... lakhelu chhupavi pachu online/offline status batave che
  function hideTypingIndicator() {
    clearTimeout(typingHideTimer);
    typingHideTimer = null;
    if (typingIndicator) typingIndicator.classList.add("hidden");
    if (chatStatus) chatStatus.classList.remove("hidden");
  }

  // samne valo type kare tyare header ma typing indicator dekhade che
  function showTypingIndicator(labelText = "typing") {
    if (!typingIndicator) return;
    if (typingText) typingText.textContent = labelText;
    typingIndicator.classList.remove("hidden");
    if (chatStatus) chatStatus.classList.add("hidden");
    clearTimeout(typingHideTimer);
    typingHideTimer = setTimeout(hideTypingIndicator, 2800);
  }

  // typing bandh kariye tyare server ne typing_stop event mokle che
  function emitTypingStop() {
    if (!isCurrentlyTyping || !socket.connected) {
      isCurrentlyTyping = false;
      return;
    }
    isCurrentlyTyping = false;
    if (activeChatType === "private" && activeChat) {
      socket.emit("typing_stop", { chat_type: "private", receiver_id: activeChat.id });
    } else if (activeChatType === "group" && activeGroup) {
      socket.emit("typing_stop", { chat_type: "group", group_id: activeGroup.id });
    }
  }

  // Chat header ko active chat type ke hisaab se update karo.
  function updateChatHeader() {
    const isPrivate = activeChatType === "private" && Boolean(activeChat);
    const isGroup = activeChatType === "group" && Boolean(activeGroup);

    if (clearChatBtn) clearChatBtn.classList.toggle("hidden", !isPrivate);
    if (voiceCallBtn) voiceCallBtn.classList.toggle("hidden", !isPrivate);
    if (videoCallBtn) videoCallBtn.classList.toggle("hidden", !isPrivate);
    if (removeContactBtn) removeContactBtn.classList.toggle("hidden", !isPrivate);
    if (manageGroupBtn) manageGroupBtn.classList.toggle("hidden", !isGroup);
    if (leaveGroupBtn) leaveGroupBtn.classList.toggle("hidden", !isGroup);
    if (e2eeBadge) {
      const hasE2ee = isPrivate && Boolean(peerE2eeReady.get(Number(activeChat.id)));
      e2eeBadge.classList.toggle("hidden", !hasE2ee);
    }

    if (isGroup) {
      chatName.textContent = "👥 " + activeGroup.name;
      chatAvatar.textContent = "👥";
      chatAvatar.className = "avatar avatar-purple";
      chatStatus.textContent = "Group Chat";
      chatStatus.classList.remove("online");
      return;
    }
    if (activeChatType !== "private" || !activeChat) {
      chatName.textContent = "Select a chat";
      chatAvatar.textContent = "?";
      chatAvatar.className = "avatar avatar-blue";
      chatStatus.textContent = "";
      chatStatus.classList.remove("online");
      return;
    }
    chatName.textContent = activeChat.username;
    chatAvatar.textContent = activeChat.username.charAt(0).toUpperCase();
    chatAvatar.className = "avatar " + colorFor(activeChat.id);

    const online = isOnline(activeChat.id);
    chatStatus.textContent = online ? "online" : "offline";
    chatStatus.classList.toggle("online", online);
  }

  // Message input ko enable/disable karo (chat select hone se pehle type nahi kar sakte).
  function setInputEnabled(enabled) {
    messageInput.disabled = !enabled;
    messageSendBtn.disabled = !enabled;
    fileInput.disabled = !enabled;
    if (cameraBtn) cameraBtn.disabled = !enabled;
    if (micBtn) micBtn.disabled = !enabled;
    attachBtn.classList.toggle("disabled", !enabled);
    attachBtn.setAttribute("aria-disabled", String(!enabled));
  }

  // page reload thaye tyare /api/auth/me call kari check kare che ke user pehla thi login che ke nahi
  async function restoreSession() {
    const response = await apiGet("/api/auth/me");

    if (!response.ok) {
      clearUser();
      authView.classList.remove("hidden");
      chatView.classList.add("hidden");
      return;
    }

    const user = response.data && response.data.user ? response.data.user : null;
    if (!user || !user.id) {
      clearUser();
      authView.classList.remove("hidden");
      chatView.classList.add("hidden");
      return;
    }

    saveUser(user);
    startSession(user);
  }

  // Sidebar me ek user ka item (li) banao.
  function createUserItem(user) {
    const li = document.createElement("li");
    li.className = "conversation-item";
    if (activeChat && Number(activeChat.id) === Number(user.id)) {
      li.classList.add("active");
    }
    li.dataset.name = user.username;
    li.dataset.userId = String(user.id);

    // Avatar: pehla letter + (online ho to) hara badge
    const avatar = document.createElement("div");
    avatar.className = "avatar " + colorFor(user.id);
    avatar.textContent = user.username.charAt(0).toUpperCase();
    if (isOnline(user.id)) {
      const badge = document.createElement("span");
      badge.className = "online-badge";
      avatar.appendChild(badge);
    }

    const info = document.createElement("div");
    info.className = "conversation-info";

    // Upar wali line: naam + time
    const top = document.createElement("div");
    top.className = "conversation-top";
    const nameEl = document.createElement("h3");
    nameEl.textContent = user.username;
    const timeEl = document.createElement("span");
    timeEl.className = "conversation-time";
    timeEl.textContent = lastMessages[user.id] ? lastMessages[user.id].time : "";
    top.appendChild(nameEl);
    top.appendChild(timeEl);

    // Neeche wali line: last message preview + unread count
    const last = document.createElement("p");
    last.className = "conversation-last";
    last.textContent = lastMessages[user.id] ? lastMessages[user.id].text : "Tap to start chatting";

    const unread = unreadCounts[user.id] || 0;
    if (unread > 0) {
      const unreadBadge = document.createElement("span");
      unreadBadge.textContent = unread;
      unreadBadge.className = "unread-badge";
      last.appendChild(unreadBadge);
    }

    info.appendChild(top);
    info.appendChild(last);
    li.appendChild(avatar);
    li.appendChild(info);

    // Is user par click = isse chat open karo
    li.addEventListener("click", () => selectChat(user));
    return li;
  }

  // Sidebar ki poori list dobara banao (users load, online change, naya message, search ke time).
  function renderUserList() {
    conversationList.textContent = "";
    // Render Groups First (sorted by recent message, then creation time)
    if (userGroups && userGroups.length > 0) {
      const groupHeader = document.createElement("li");
      groupHeader.className = "conversation-section-title";
      groupHeader.textContent = "Groups";
      conversationList.appendChild(groupHeader);

      const sortedGroups = [...userGroups].sort((a, b) => {
        const timeA = parseTimestamp(a.last_message_time);
        const timeB = parseTimestamp(b.last_message_time);
        if (timeA !== timeB) return timeB - timeA;
        const createdA = parseTimestamp(a.created_at);
        const createdB = parseTimestamp(b.created_at);
        if (createdA !== createdB) return createdB - createdA;
        return Number(b.id) - Number(a.id);
      });

      sortedGroups.forEach(group => {
        const li = document.createElement("li");
        li.className = "conversation-item";
        if (activeChatType === "group" && activeGroup && Number(activeGroup.id) === Number(group.id)) {
          li.classList.add("active");
        }

        const avatar = document.createElement("div");
        avatar.className = "avatar avatar-purple";
        avatar.textContent = "👥";
        const info = document.createElement("div");
        info.className = "conversation-info";
        const top = document.createElement("div");
        top.className = "conversation-top";
        const name = document.createElement("h3");
        name.textContent = group.name;
        const timeEl = document.createElement("span");
        timeEl.className = "conversation-time";
        timeEl.textContent = lastGroupMessages[group.id] ? lastGroupMessages[group.id].time : "";
        top.appendChild(name);
        top.appendChild(timeEl);

        const last = document.createElement("p");
        last.className = "conversation-last";
        last.textContent = lastGroupMessages[group.id] ? lastGroupMessages[group.id].text : "Tap to open group chat";
        const unread = groupUnreadCounts[group.id] || 0;
        if (unread > 0) {
          const unreadBadge = document.createElement("span");
          unreadBadge.textContent = unread;
          unreadBadge.className = "unread-badge";
          last.appendChild(unreadBadge);
        }

        info.appendChild(top);
        info.appendChild(last);
        li.appendChild(avatar);
        li.appendChild(info);
        li.addEventListener("click", (event) => {
          if (event.target.closest(".conversation-item") === li) selectGroupChat(group);
        });
        conversationList.appendChild(li);
      });

      const userHeader = document.createElement("li");
      userHeader.className = "conversation-section-title";
      userHeader.textContent = "Direct Messages";
      conversationList.appendChild(userHeader);
    }

    const keyword = searchInput.value.toLowerCase().trim();
    const visibleUsers = allUsers
      .filter((user) => user.username.toLowerCase().includes(keyword))
      .sort((a, b) => {
        const timeA = parseTimestamp(a.last_message_time);
        const timeB = parseTimestamp(b.last_message_time);
        if (timeA !== timeB) return timeB - timeA;

        // If neither has messages yet, prioritize online users
        const onlineDiff = Number(isOnline(b.id)) - Number(isOnline(a.id));
        if (onlineDiff !== 0) return onlineDiff;

        return a.username.localeCompare(b.username);
      });

    if (visibleUsers.length === 0) {
      const empty = document.createElement("li");
      empty.className = "conversation-empty";
      empty.textContent = allUsers.length === 0 ? "No contacts yet. Click + Add Contact to start chatting." : "No contacts found.";
      conversationList.appendChild(empty);
      return;
    }

    visibleUsers.forEach((user) => conversationList.appendChild(createUserItem(user)));
  }

  // ----------------------------------------------------------
  // 5. USERS AUR CHAT HISTORY LOAD KARNA (GET requests)
  // ----------------------------------------------------------

  // GET /api/contacts/:userId: sidebar me sirf added contacts laao.
  async function loadUsers() {
    if (!currentUser) return;
    try {
      const res = await apiGet(`/api/contacts/${currentUser.id}`);
      if (!res.ok) throw new Error(res.data.error || "Contacts load failed");
      const data = res.data;

      const users = Array.isArray(data) ? data : data.users || [];

      allUsers = users
        .filter((user) => Number(user.id) !== Number(currentUser.id))
        .map((user) => ({
          id: user.id,
          username: user.username || user.name || user.email || "User " + user.id,
          last_message_time: user.last_message_time || null,
        }));

      renderUserList();
    } catch (error) {
      conversationList.textContent = "";
      const failed = document.createElement("li");
      failed.className = "conversation-empty error";
      failed.textContent = "Could not load contacts.";
      conversationList.appendChild(failed);
    }
  }

  // GET /api/messages/:userId1/:userId2: do users ke beech purane messages laao.
  async function loadHistory(user) {
    const requestedId = user.id; // yaad rakho kis user ki history maangi thi
    try {
      const res = await apiGet("/api/messages/" + currentUser.id + "/" + user.id);
      if (!res.ok) throw new Error(res.data.error || "History load failed");
      const data = res.data;
      const messages = Array.isArray(data) ? data : data.messages || [];

      // Agar history aate-aate user ne dusri chat khol li, to ye purana jawab ignore karo
      // (warna galat chat me messages dikh jaate).
      if (!activeChat || Number(activeChat.id) !== Number(requestedId)) return;

      messageFeed.textContent = "";

      if (messages.length === 0) {
        updateUserLastMessageTime(user.id, null);
        renderUserList();
        showFeedPlaceholder("No messages yet. Say hi!");
        return;
      }

      // Ensure shared key is derived before decrypting history
      await getOrDeriveSharedKey(user.id);
      if (activeChat && Number(activeChat.id) === Number(requestedId)) {
        updateChatHeader();
      }

      // Decrypt any E2EE messages locally in parallel before rendering
      await Promise.all(
        messages.map(async (msg) => {
          if (msg.is_encrypted && !msg.is_deleted) {
            msg.message = await decryptMessageForDisplay(msg, user.id);
          }
        })
      );

      if (!activeChat || Number(activeChat.id) !== Number(requestedId)) return;

      // Har purane message ke liye bubble: mera bheja = sent, baaki = received
      messages.forEach((msg) => {
        const type = Number(msg.sender_id) === Number(currentUser.id) ? "sent" : "received";
        addMessageBubble(msg, type);
      });

      if (socket.connected) {
        socket.emit("mark_messages_read", { sender_id: user.id });
      }

      // Sidebar preview me aakhri message dikhao
      const lastMsg = messages[messages.length - 1];
      const prefix = Number(lastMsg.sender_id) === Number(currentUser.id) ? "You: " : "";
      setLastMessage(user.id, prefix + messagePreview(lastMsg), lastMsg.created_at);
      updateUserLastMessageTime(user.id, lastMsg.created_at);
      renderUserList();
    } catch (error) {
      if (activeChat && Number(activeChat.id) === Number(requestedId)) {
        showFeedPlaceholder(error.message || "Could not load messages.");
      }
    }
  }

  // Sidebar se kisi user par click: use active chat partner banao.
  function selectChat(user) {
    if (typeof cancelActiveRecording === "function") cancelActiveRecording();
    emitTypingStop();
    hideTypingIndicator();
    activeChat = user;
    activeGroup = null;
    activeChatType = "private";
    unreadCounts[user.id] = 0; // is chat ke unread messages ab padh liye

    updateChatHeader();
    setInputEnabled(true);
    showFeedPlaceholder("Loading messages...");
    renderUserList(); // active highlight + unread badge hatane ke liye

    chatView.classList.add("chat-open"); // mobile par chat area dikhao
    getOrDeriveSharedKey(user.id).then(() => {
      if (activeChat && Number(activeChat.id) === Number(user.id)) updateChatHeader();
    });
    loadHistory(user);
    messageInput.focus();
  }

  // ----------------------------------------------------------
  // 6. SESSION START / END (login ke baad aur logout par)
  // ----------------------------------------------------------

  // Login ya server-verified session restoration ke baad ye chalta hai.
  function startSession(user) {
    currentUser = user;
    hasConnectedOnce = false;

    // State reset karo (pichle user ka data bacha na rahe)
    activeChat = null;
    activeGroup = null;
    activeChatType = null;
    allUsers = [];
    onlineUserIds = [];
    userGroups = [];
    myE2eePrivateKey = null;
    peerSharedKeys.clear();
    peerE2eeReady.clear();
    decryptedMessageCache.clear();
    Object.keys(lastMessages).forEach((key) => delete lastMessages[key]);
    Object.keys(lastGroupMessages).forEach((key) => delete lastGroupMessages[key]);
    Object.keys(unreadCounts).forEach((key) => delete unreadCounts[key]);
    Object.keys(groupUnreadCounts).forEach((key) => delete groupUnreadCounts[key]);
    searchInput.value = "";
    hideTypingIndicator();

    // Dashboard dikhao
    myName.textContent = user.username;
    myAvatar.textContent = user.username.charAt(0).toUpperCase();
    authView.classList.add("hidden");
    chatView.classList.remove("hidden");
    chatView.classList.remove("chat-open");

    updateChatHeader();
    setInputEnabled(false);
    showFeedPlaceholder("Select a user to start chatting");

    socket.connect();

    e2eeInitPromise = ensureMyE2eeKeys(user);
    loadUsers(); // sidebar me baaki users laao
    loadUserGroups();
  }

  // Logout par: socket band, state clear, localStorage clear, login screen.
  async function endSession() {
    shouldSendRecording = false;
    emitTypingStop();
    hideTypingIndicator();
    hasConnectedOnce = false;
    if (typeof mediaRecorder !== "undefined" && mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    }
    if (typeof stopMicStream === "function") stopMicStream();
    if (typeof stopCameraStream === "function") stopCameraStream();
    if (cameraDialog && cameraDialog.open) cameraDialog.close();
    if (typeof cleanupCallState === "function") cleanupCallState();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    resetActiveSpeechState();

    socket.disconnect(); // WebSocket connection band; server is user ko offline maan lega

    currentUser = null;
    activeChat = null;
    activeGroup = null;
    activeChatType = null;
    allUsers = [];
    onlineUserIds = [];
    userGroups = [];
    myE2eePrivateKey = null;
    e2eeInitPromise = Promise.resolve();
    peerSharedKeys.clear();
    peerE2eeReady.clear();
    decryptedMessageCache.clear();
    Object.keys(lastMessages).forEach((key) => delete lastMessages[key]);
    Object.keys(lastGroupMessages).forEach((key) => delete lastGroupMessages[key]);
    Object.keys(unreadCounts).forEach((key) => delete unreadCounts[key]);
    Object.keys(groupUnreadCounts).forEach((key) => delete groupUnreadCounts[key]);

    clearUser(); // localStorage se user hatao
    conversationList.textContent = "";
    messageFeed.textContent = "";

    clearAuthMessages();
    switchTab("login");
    chatView.classList.add("hidden");
    chatView.classList.remove("chat-open");
    authView.classList.remove("hidden");
  }

  // ----------------------------------------------------------
  // 7. SOCKET.IO EVENT LISTENERS (server se aane wale events)
  // ----------------------------------------------------------

  // top profile niche socket Connected ke Reconnecting status label update kare che
  function setConnectionStatus(state) {
    if (!connectionStatus) return;
    if (state === "connected") {
      connectionStatus.textContent = "● Connected";
      connectionStatus.className = "profile-status connected";
    } else {
      connectionStatus.textContent = "● Reconnecting...";
      connectionStatus.className = "profile-status reconnecting";
    }
  }

  let hasShownDisconnectNotice = false;

  // "connect": socket server se jud gaya (pehli baar ya network tootne ke baad auto-reconnect par).
  // Reconnect par server purani mapping bhool chuka hota hai, isliye dobara register karna zaroori hai.
  socket.on("connect", () => {
    const isReconnect = hasConnectedOnce;
    hasConnectedOnce = true;
    hasShownDisconnectNotice = false;
    setConnectionStatus("connected");
    if (currentUser) {
      socket.emit("register_user", currentUser.id);
      if (isReconnect) {
        loadUsers();
        loadUserGroups();
        if (activeChatType === "private" && activeChat) {
          loadHistory(activeChat);
        } else if (activeChatType === "group" && activeGroup) {
          selectGroupChat(activeGroup);
        }
      }
    }
  });

  // koi friend potani E2EE key update kare to juno shared key cache clear kari navo key lave che
  socket.on("user_public_key_updated", (data) => {
    const uid = data && Number(data.userId);
    if (!uid) return;
    peerSharedKeys.delete(uid);
    peerE2eeReady.delete(uid);
    if (activeChatType === "private" && activeChat && Number(activeChat.id) === uid) {
      getOrDeriveSharedKey(uid, true).then(() => {
        if (activeChat && Number(activeChat.id) === uid) updateChatHeader();
      });
    }
  });

  // koi chat clear kare to banne users na screen mathi messages turant saf thai jay che
  socket.on("chat_cleared", (data) => {
    const peerId = data && Number(data.peerUserId);
    if (!peerId) return;
    delete lastMessages[peerId];
    updateUserLastMessageTime(peerId, null);
    renderUserList();
    if (activeChatType === "private" && activeChat && Number(activeChat.id) === peerId) {
      showFeedPlaceholder("No messages yet. Say hi!");
    }
  });

  // samne thi typing_status aave to chat header ma typing indicator dekhade che ke chhupave che
  socket.on("typing_status", (data) => {
    if (!data || !currentUser || Number(data.user_id) === Number(currentUser.id)) return;
    if (data.chat_type === "private") {
      if (activeChatType === "private" && activeChat && Number(activeChat.id) === Number(data.user_id)) {
        if (data.is_typing) showTypingIndicator("typing");
        else hideTypingIndicator();
      }
    } else if (data.chat_type === "group") {
      if (activeChatType === "group" && activeGroup && Number(activeGroup.id) === Number(data.group_id)) {
        if (data.is_typing) showTypingIndicator(`${data.username || "Someone"} is typing`);
        else hideTypingIndicator();
      }
    }
  });

  // network ke server disconnect thaye tyare Reconnecting status batave che
  socket.on("disconnect", () => {
    setConnectionStatus("reconnecting");
  });

  // socket connect na thai sake to session check kare che ke internet error batave che
  socket.on("connect_error", (error) => {
    setConnectionStatus("reconnecting");
    if (error.message === "Authentication required.") {
      showNotice("Please log in to connect.", "error");
      if (currentUser) endSession();
      return;
    }
    if (!hasShownDisconnectNotice) {
      hasShownDisconnectNotice = true;
      showNotice("Connection lost. Trying to reconnect...", "error");
    }
  });

  // session expire ke logout thai gayo hoy to user ne login page par pacho mokle che
  socket.on("session_expired", (data) => {
    showNotice(data.message || "Your session expired. Please log in again.", "error");
    endSession();
  });

  // server par message ke group error aave to screen par notice batave che
  socket.on("message_error", (data) => showNotice(data.error || "Message could not be sent.", "error"));
  socket.on("group_error", (data) => showNotice(data.error || "Group action was not allowed.", "error"));

  // "online_users_list": server ne abhi online users ki id array bheji.
  // Isse sidebar ke hare badge aur chat header ka online/offline status update hota hai.
  socket.on("online_users_list", (userIds) => {
    onlineUserIds = Array.isArray(userIds) ? userIds : [];
    const hasUnmessagedUsers = allUsers.some((u) => !u.last_message_time);
    if (hasUnmessagedUsers) {
      renderUserList();
    } else {
      conversationList.querySelectorAll(".conversation-item[data-user-id]").forEach((li) => {
        const uid = li.dataset.userId;
        const avatar = li.querySelector(".avatar");
        if (!avatar) return;
        const existingBadge = avatar.querySelector(".online-badge");
        const online = isOnline(uid);
        if (online && !existingBadge) {
          const badge = document.createElement("span");
          badge.className = "online-badge";
          avatar.appendChild(badge);
        } else if (!online && existingBadge) {
          existingBadge.remove();
        }
      });
    }
    updateChatHeader();
  });

  // "receive_private_message": kisi ne mujhe message bheja.
  socket.on("receive_private_message", async (msg) => {
    const fromId = msg.sender_id;
    if (!allUsers.some((u) => Number(u.id) === Number(fromId))) {
      allUsers.push({
        id: fromId,
        username: msg.sender_name || "User " + fromId,
        last_message_time: msg.created_at,
      });
    }

    if (msg.is_encrypted && !msg.is_deleted) {
      msg.message = await decryptMessageForDisplay(msg, fromId);
    }

    const isOpenChat = activeChatType === "private" && activeChat && Number(activeChat.id) === Number(fromId);

    if (isOpenChat) {
      hideTypingIndicator();
      updateChatHeader();
      // Wahi chat khuli hai to seedha bubble add karo (real-time) aur read mark bhejo
      addMessageBubble(msg, "received");
      if (socket.connected) {
        socket.emit("mark_messages_read", { sender_id: fromId });
      }
    } else {
      // Chat band hai (ya dusri chat khuli hai) to unread count badhao
      unreadCounts[fromId] = (unreadCounts[fromId] || 0) + 1;
    }

    setLastMessage(fromId, messagePreview(msg), msg.created_at);
    updateUserLastMessageTime(fromId, msg.created_at);
    renderUserList();
  });

  // "message_sent_confirm": server ne confirm kiya ki mera message save ho gaya aur bhej diya gaya.
  // Bubble yahin dikhate hain (send par nahi) taaki sirf wahi message dikhe jo sach me save hua.
  socket.on("message_sent_confirm", async (msg) => {
    const toId = msg.receiver_id;
    if (msg.is_encrypted && !msg.is_deleted) {
      msg.message = await decryptMessageForDisplay(msg, toId);
    }
    if (activeChatType === "private" && activeChat && Number(activeChat.id) === Number(toId)) {
      addMessageBubble(msg, "sent");
    }
    setLastMessage(toId, "You: " + messagePreview(msg), msg.created_at);
    updateUserLastMessageTime(toId, msg.created_at);
    renderUserList();
  });

  // samne valo online aavi jay to potana sent message par double grey tick (delivered) lagave che
  socket.on("messages_delivered", (data) => {
    if (activeChatType !== "private" || !activeChat || Number(activeChat.id) !== Number(data.receiver_id)) {
      return;
    }
    messageFeed.querySelectorAll(".message.sent .message-status.sent").forEach((tick) => {
      tick.className = "message-status delivered";
      tick.textContent = "✓✓";
      tick.title = "Delivered";
    });
  });

  // samne valo message vachi le etle potana sent message par blue double tick (read) lagave che
  socket.on("messages_read", (data) => {
    if (activeChatType !== "private" || !activeChat || Number(activeChat.id) !== Number(data.reader_id)) {
      return;
    }
    messageFeed.querySelectorAll(".message.sent .message-status").forEach((tick) => {
      tick.className = "message-status read";
      tick.textContent = "✓✓";
      tick.title = "Read";
    });
  });

  // server thi message_edited aave to bubble nu text update kari (edited) tag jode che
  socket.on("message_edited", async (data) => {
    const bubble = messageFeed.querySelector(
      `.message[data-message-id="${data.message_id}"][data-chat-type="${data.chat_type}"]`
    );
    if (!bubble) return;

    let displayMessage = data.message;
    if (data.chat_type === "private" && data.is_encrypted && currentUser) {
      decryptedMessageCache.delete(Number(data.message_id));
      const peerId = Number(data.sender_id) === Number(currentUser.id) ? data.receiver_id : data.sender_id;
      displayMessage = await decryptMessageForDisplay(
        { id: data.message_id, message: data.message, is_encrypted: 1, iv: data.iv, is_deleted: 0 },
        peerId
      );
    }

    const editForm = bubble.querySelector(".message-edit-form");
    const newTextEl = renderMessageContent(displayMessage, false);
    if (editForm) {
      editForm.replaceWith(newTextEl);
    } else {
      const oldText = bubble.querySelector(".message-text");
      if (oldText) oldText.replaceWith(newTextEl);
    }
    const existingTranslation = bubble.querySelector(".translation-box");
    if (existingTranslation) existingTranslation.remove();

    const meta = bubble.querySelector(".message-meta");
    if (meta && !meta.querySelector(".message-edited")) {
      const editedEl = document.createElement("span");
      editedEl.className = "message-edited";
      editedEl.textContent = "(edited)";
      meta.insertBefore(editedEl, meta.firstChild);
    }

    if (!bubble.nextElementSibling && currentUser) {
      const isSelf = bubble.classList.contains("sent");
      const previewText = messagePreview(displayMessage);
      if (data.chat_type === "group" && data.group_id) {
        const prefix = isSelf ? "You: " : "";
        if (lastGroupMessages[data.group_id]) {
          lastGroupMessages[data.group_id].text = prefix + previewText;
          renderUserList();
        }
      } else if (data.chat_type === "private") {
        const peerId = Number(data.sender_id) === Number(currentUser.id) ? data.receiver_id : data.sender_id;
        const prefix = isSelf ? "You: " : "";
        if (lastMessages[peerId]) {
          lastMessages[peerId].text = prefix + previewText;
          renderUserList();
        }
      }
    }
  });

  // server thi message_deleted aave to message content hatai "This message was deleted" batave che
  socket.on("message_deleted", (data) => {
    const bubble = messageFeed.querySelector(
      `.message[data-message-id="${data.message_id}"][data-chat-type="${data.chat_type}"]`
    );
    if (!bubble) return;

    const deletedEl = renderMessageContent("", true);
    const editForm = bubble.querySelector(".message-edit-form");
    const oldContent = bubble.querySelector(".message-text, .file-message, .audio-message");
    if (editForm) {
      editForm.replaceWith(deletedEl);
    } else if (oldContent) {
      oldContent.replaceWith(deletedEl);
    }

    const actions = bubble.querySelector(".message-actions");
    if (actions) actions.remove();
    const translateControls = bubble.querySelector(".translate-controls");
    if (translateControls) translateControls.remove();
    const translationBox = bubble.querySelector(".translation-box");
    if (translationBox) translationBox.remove();
    const edited = bubble.querySelector(".message-edited");
    if (edited) edited.remove();
    const status = bubble.querySelector(".message-status");
    if (status) status.remove();

    if (!bubble.nextElementSibling && currentUser) {
      const deletedPreview = "This message was deleted";
      if (data.chat_type === "group" && data.group_id && lastGroupMessages[data.group_id]) {
        lastGroupMessages[data.group_id].text = deletedPreview;
        renderUserList();
      } else if (data.chat_type === "private" && activeChat) {
        if (lastMessages[activeChat.id]) {
          lastMessages[activeChat.id].text = deletedPreview;
          renderUserList();
        }
      }
    }
  });

  // ----------------------------------------------------------
  // 8. MESSAGE BHEJNA (send_private_message emit)
  // ----------------------------------------------------------
  // message box ma type karta samne vala ne typing_start ane bandh karta typing_stop mokle che
  let typingStopTimer = null;
  if (messageInput) {
    messageInput.addEventListener("input", () => {
      if (!currentUser || !socket.connected) return;
      const isGroupChat = activeChatType === "group" && activeGroup && !activeChat;
      const isPrivateChat = activeChatType === "private" && activeChat && !activeGroup;
      if (!isGroupChat && !isPrivateChat) return;

      const now = Date.now();
      if (!isCurrentlyTyping || now - lastTypingEmitAt > 1500) {
        isCurrentlyTyping = true;
        lastTypingEmitAt = now;
        if (isPrivateChat) {
          socket.emit("typing_start", { chat_type: "private", receiver_id: activeChat.id });
        } else {
          socket.emit("typing_start", { chat_type: "group", group_id: activeGroup.id });
        }
      }
      clearTimeout(typingStopTimer);
      typingStopTimer = setTimeout(emitTypingStop, 2000);
    });
  }

  // Send button dabavta group ke private chat ma message (encrypted hoy to encrypt kari) mokle che
  messageForm.addEventListener("submit", async (event) => {
    event.preventDefault(); // page reload rokna

    const text = messageInput.value.trim();
    if (text === "" || !currentUser) return;

    const isGroupChat = activeChatType === "group" && activeGroup && !activeChat;
    const isPrivateChat = activeChatType === "private" && activeChat && !activeGroup;
    if (!isGroupChat && !isPrivateChat) return;

    if (!socket.connected) {
      showNotice("Server connection is unavailable. Reconnecting...", "error");
      return;
    }

    clearTimeout(typingStopTimer);
    emitTypingStop();
    messageInput.value = "";
    messageInput.focus();

    const handleAck = (ack) => {
      if (ack && ack.ok === false) {
        showNotice(ack.error || "Message could not be sent.", "error");
      }
    };

    // 1. Agar Group Chat open hai
    if (isGroupChat) {
      socket.emit(
        "send_group_message",
        {
          group_id: activeGroup.id,
          sender_id: currentUser.id,
          message: text,
        },
        handleAck
      );
    }
    // 2. Agar Private One-to-One Chat open hai (encrypt with AES-GCM when peer key exists)
    else if (isPrivateChat) {
      const targetId = activeChat.id;
      const encrypted = await encryptTextForPeer(targetId, text);
      if (!socket.connected) {
        messageInput.value = text;
        showNotice("Connection dropped before sending. Please retry.", "error");
        return;
      }
      if (encrypted) {
        socket.emit(
          "send_private_message",
          {
            sender_id: currentUser.id,
            receiver_id: targetId,
            content: encrypted.content,
            iv: encrypted.iv,
            isEncrypted: true,
          },
          handleAck
        );
      } else {
        socket.emit(
          "send_private_message",
          {
            sender_id: currentUser.id,
            receiver_id: targetId,
            message: text,
          },
          handleAck
        );
      }
    }
  });

  // Group message receive hone par
  socket.on("receive_group_message", (msg) => {
    const isSelf = currentUser && Number(msg.sender_id) === Number(currentUser.id);
    const senderPrefix = isSelf ? "You: " : `${msg.sender_name || "Member"}: `;
    setLastGroupMessage(msg.group_id, senderPrefix + messagePreview(msg), msg.created_at);
    updateGroupLastMessageTime(msg.group_id, msg.created_at);

    const isOpenGroup = activeChatType === "group" && activeGroup && Number(activeGroup.id) === Number(msg.group_id);
    if (isOpenGroup) {
      if (!isSelf) hideTypingIndicator();
      const type = isSelf ? "sent" : "received";
      addGroupMessageBubble(msg, type);
      if (type === "received" && socket.connected) {
        socket.emit("mark_group_messages_read", { group_id: msg.group_id });
      }
    } else if (!isSelf) {
      groupUnreadCounts[msg.group_id] = (groupUnreadCounts[msg.group_id] || 0) + 1;
    }
    renderUserList();
  });

  // group na messages delivered thai gaya hoy to double tick update kare che
  socket.on("group_messages_delivered", (data) => {
    if (activeChatType !== "group" || !activeGroup || Number(activeGroup.id) !== Number(data.group_id)) {
      return;
    }
    messageFeed.querySelectorAll(".message.sent .message-status.sent").forEach((tick) => {
      tick.className = "message-status delivered";
      tick.textContent = "✓✓";
      tick.title = "Delivered";
    });
  });

  // group ma members message vachi le to blue tick update kare che
  socket.on("group_messages_read", (data) => {
    if (activeChatType !== "group" || !activeGroup || Number(activeGroup.id) !== Number(data.group_id)) {
      return;
    }
    messageFeed.querySelectorAll(".message.sent .message-status").forEach((tick) => {
      tick.className = "message-status read";
      tick.textContent = "✓✓";
      tick.title = "Read";
    });
  });

  // koi aapne nava group ma add kare to page refresh vagar sidebar ma group dekhade che
  socket.on("group_added", (data) => {
    if (!data || !data.group) return;
    if (!userGroups.some((g) => Number(g.id) === Number(data.group.id))) {
      userGroups.push(data.group);
      renderUserList();
      showNotice(`You were added to "${data.group.name}".`, "info");
    }
  });

  // admin group mathi remove kare to sidebar mathi group hatavi chat bandh kare che
  socket.on("group_removed", (data) => {
    if (!data || !data.groupId) return;
    userGroups = userGroups.filter((g) => Number(g.id) !== Number(data.groupId));
    if (activeChatType === "group" && activeGroup && Number(activeGroup.id) === Number(data.groupId)) {
      activeGroup = null;
      activeChatType = null;
      updateChatHeader();
      setInputEnabled(false);
      showFeedPlaceholder("Select a user to start chatting");
      chatView.classList.remove("chat-open");
    }
    renderUserList();
    showNotice("You were removed from the group.", "info");
  });

  // ----------------------------------------------------------
  // 9. AUTH FORMS (Register / Login / Logout)
  // ----------------------------------------------------------
  tabButtons.forEach((button) => {
    button.addEventListener("click", () => switchTab(button.dataset.tab));
  });

  // Register: POST /api/auth/register
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const username = document.getElementById("register-username").value.trim();
    const email = document.getElementById("register-email").value.trim();
    const password = document.getElementById("register-password").value;
    const confirm = document.getElementById("register-confirm").value;

    if (!username || !email || !password || !confirm) {
      showMessage(registerError, "Please fill all the fields.", "error");
      return;
    }
    if (!USERNAME_REGEX.test(username)) {
      showMessage(registerError, "Username must be 3-20 characters (letters, numbers, underscore only).", "error");
      return;
    }
    if (password.length < 6) {
      showMessage(registerError, "Password must be at least 6 characters.", "error");
      return;
    }
    if (password !== confirm) {
      showMessage(registerError, "Passwords do not match.", "error");
      return;
    }

    showMessage(registerError, "", "error");
    setLoading(registerBtn, true, "Creating account...", "Create Account");
    const result = await apiPost("/api/auth/register", { username, email, password });
    setLoading(registerBtn, false, "Creating account...", "Create Account");

    if (!result.ok) {
      showMessage(registerError, result.data.error || "Registration failed.", "error");
      return;
    }

    registerForm.reset();
    switchTab("login");
    document.getElementById("login-email").value = email;
    showMessage(loginSuccess, "Account created! Please login.", "success");
    document.getElementById("login-password").focus();
  });

  // Login: POST /api/auth/login
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const identifier = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;

    if (!identifier || !password) {
      showMessage(loginError, "Please enter email/username and password.", "error");
      return;
    }

    showMessage(loginError, "", "error");
    showMessage(loginSuccess, "", "error");
    setLoading(loginBtn, true, "Logging in...", "Login");
    const result = await apiPost("/api/auth/login", { identifier, password });
    setLoading(loginBtn, false, "Logging in...", "Login");

    if (!result.ok) {
      showMessage(loginError, result.data.error || "Login failed.", "error");
      return;
    }

    saveUser(result.data.user); // localStorage me save
    loginForm.reset();
    startSession(result.data.user); // dashboard + socket register + users load
  });

  // Logout button
  logoutBtn.addEventListener("click", async () => {
    await apiPost("/api/auth/logout", {});
    endSession();
  });

  // ----------------------------------------------------------
  // 10. BAAKI UI EVENTS
  // ----------------------------------------------------------

  // Mobile ka back button: wapas users list
  backBtn.addEventListener("click", () => {
    chatView.classList.remove("chat-open");
  });

  // Clear entire 1-to-1 chat
  if (clearChatBtn) {
    clearChatBtn.addEventListener("click", async () => {
      if (!currentUser || activeChatType !== "private" || !activeChat) return;
      const confirmed = window.confirm(
        `Clear all messages with ${activeChat.username}? This cannot be undone.`
      );
      if (!confirmed) return;

      const targetUserId = activeChat.id;
      try {
        clearChatBtn.disabled = true;
        const res = await apiDelete(`/api/messages/${currentUser.id}/${targetUserId}`);
        if (!res.ok) {
          throw new Error(res.data.error || "Could not clear chat.");
        }

        delete lastMessages[targetUserId];
        updateUserLastMessageTime(targetUserId, null);
        renderUserList();

        if (activeChatType === "private" && activeChat && Number(activeChat.id) === Number(targetUserId)) {
          showFeedPlaceholder("No messages yet. Say hi!");
        }
        showNotice("Chat cleared.", "success");
      } catch (err) {
        showNotice(err.message || "Could not clear chat.", "error");
      } finally {
        clearChatBtn.disabled = false;
      }
    });
  }

  // Close open message action menus on outside click
  document.addEventListener("click", () => {
    closeAllMessageMenus();
  });

  // Remove contact from sidebar & close active chat
  if (removeContactBtn) {
    removeContactBtn.addEventListener("click", async () => {
      if (!currentUser || activeChatType !== "private" || !activeChat) return;
      const confirmed = window.confirm(`Remove ${activeChat.username} from your contacts?`);
      if (!confirmed) return;

      const targetUserId = activeChat.id;
      try {
        removeContactBtn.disabled = true;
        const res = await apiDelete(`/api/contacts/${currentUser.id}/${targetUserId}`);
        if (!res.ok) throw new Error(res.data.error || "Could not remove contact.");

        allUsers = allUsers.filter((u) => Number(u.id) !== Number(targetUserId));
        delete lastMessages[targetUserId];
        delete unreadCounts[targetUserId];

        activeChat = null;
        activeChatType = null;
        updateChatHeader();
        setInputEnabled(false);
        showFeedPlaceholder("Select a user to start chatting");
        chatView.classList.remove("chat-open");
        renderUserList();
        showNotice("Contact removed.", "success");
      } catch (err) {
        showNotice(err.message || "Could not remove contact.", "error");
      } finally {
        removeContactBtn.disabled = false;
      }
    });
  }

  // Manage Group Members modal (view members; admin can add/remove)
  // group members dialog ma current members ane admin mate nava members add karvano UI bhare che
  async function loadManageGroupModal() {
    if (!currentUser || activeChatType !== "group" || !activeGroup) return;
    const groupId = activeGroup.id;

    manageGroupMembersList.textContent = "";
    groupAddUserList.textContent = "";
    const loadingMsg = document.createElement("p");
    loadingMsg.className = "group-members-empty";
    loadingMsg.textContent = "Loading members...";
    manageGroupMembersList.appendChild(loadingMsg);

    try {
      const [membersRes, usersRes] = await Promise.all([
        apiGet(`/api/groups/${groupId}/members`),
        apiGet("/api/users"),
      ]);
      if (!membersRes.ok) throw new Error(membersRes.data.error || "Failed to load group members.");
      const membersData = membersRes.data;
      const allRegisteredUsers = usersRes.ok ? usersRes.data : [];

      const group = membersData.group || activeGroup;
      const members = Array.isArray(membersData.members) ? membersData.members : [];
      const isAdmin = Number(group.created_by) === Number(currentUser.id);

      manageGroupTitle.textContent = group.name || "Group Members";
      manageGroupSubtitle.textContent = isAdmin
        ? "You are the admin. You can add or remove members."
        : "Members in this group.";

      manageGroupMembersList.textContent = "";
      members.forEach((member) => {
        const item = document.createElement("div");
        item.className = "contact-result-item";

        const info = document.createElement("div");
        info.className = "contact-result-info";
        const nameEl = document.createElement("div");
        nameEl.className = "contact-result-name";
        const isGroupAdmin = Number(member.id) === Number(group.created_by);
        nameEl.textContent = isGroupAdmin ? `${member.username} (Admin)` : member.username;
        const emailEl = document.createElement("div");
        emailEl.className = "contact-result-email";
        emailEl.textContent = member.email || "";
        info.appendChild(nameEl);
        info.appendChild(emailEl);
        item.appendChild(info);

        if (isAdmin && Number(member.id) !== Number(currentUser.id)) {
          const removeBtn = document.createElement("button");
          removeBtn.type = "button";
          removeBtn.className = "secondary-btn danger-outline-btn";
          removeBtn.textContent = "Remove";
          removeBtn.addEventListener("click", async () => {
            if (!window.confirm(`Remove ${member.username} from "${group.name}"?`)) return;
            removeBtn.disabled = true;
            try {
              const res = await apiDelete(`/api/groups/${groupId}/members/${member.id}`);
              if (!res.ok) throw new Error(res.data.error || "Could not remove member.");
              showNotice(`${member.username} removed from group.`, "success");
              await loadManageGroupModal();
            } catch (err) {
              removeBtn.disabled = false;
              showNotice(err.message || "Could not remove member.", "error");
            }
          });
          item.appendChild(removeBtn);
        }

        manageGroupMembersList.appendChild(item);
      });

      adminAddMemberSection.classList.toggle("hidden", !isAdmin);
      if (isAdmin) {
        const memberIds = new Set(members.map((m) => Number(m.id)));
        const nonMembers = (Array.isArray(allRegisteredUsers) ? allRegisteredUsers : []).filter(
          (u) => !memberIds.has(Number(u.id))
        );

        groupAddUserList.textContent = "";
        if (nonMembers.length === 0) {
          const empty = document.createElement("p");
          empty.className = "group-members-empty";
          empty.textContent = "All registered users are already in this group.";
          groupAddUserList.appendChild(empty);
        } else {
          nonMembers.forEach((user) => {
            const item = document.createElement("div");
            item.className = "contact-result-item";

            const info = document.createElement("div");
            info.className = "contact-result-info";
            const nameEl = document.createElement("div");
            nameEl.className = "contact-result-name";
            nameEl.textContent = user.username;
            const emailEl = document.createElement("div");
            emailEl.className = "contact-result-email";
            emailEl.textContent = user.email || "";
            info.appendChild(nameEl);
            info.appendChild(emailEl);

            const addBtn = document.createElement("button");
            addBtn.type = "button";
            addBtn.className = "contact-add-btn";
            addBtn.textContent = "Add";
            addBtn.addEventListener("click", async () => {
              addBtn.disabled = true;
              addBtn.textContent = "Adding...";
              try {
                const res = await apiPost(`/api/groups/${groupId}/members`, { user_id: user.id });
                if (!res.ok) throw new Error(res.data.error || "Could not add member.");
                showNotice(`${user.username} added to group.`, "success");
                await loadManageGroupModal();
              } catch (err) {
                addBtn.disabled = false;
                addBtn.textContent = "Add";
                showNotice(err.message || "Could not add member.", "error");
              }
            });

            item.appendChild(info);
            item.appendChild(addBtn);
            groupAddUserList.appendChild(item);
          });
        }
      }
    } catch (err) {
      manageGroupMembersList.textContent = "";
      const errMsg = document.createElement("p");
      errMsg.className = "group-members-empty";
      errMsg.textContent = err.message || "Could not load group members.";
      manageGroupMembersList.appendChild(errMsg);
    }
  }

  if (manageGroupBtn && manageGroupDialog) {
    manageGroupBtn.addEventListener("click", async () => {
      if (!currentUser || activeChatType !== "group" || !activeGroup) return;
      manageGroupDialog.showModal();
      await loadManageGroupModal();
    });
  }

  if (closeManageGroupBtn && manageGroupDialog) {
    closeManageGroupBtn.addEventListener("click", () => {
      manageGroupDialog.close();
    });
  }

  // Leave active group
  if (leaveGroupBtn) {
    leaveGroupBtn.addEventListener("click", async () => {
      if (!currentUser || activeChatType !== "group" || !activeGroup) return;
      const confirmed = window.confirm(`Leave group "${activeGroup.name}"?`);
      if (!confirmed) return;

      const targetGroupId = activeGroup.id;
      try {
        leaveGroupBtn.disabled = true;
        const res = await apiDelete(`/api/groups/${targetGroupId}/members/${currentUser.id}`);
        if (!res.ok) throw new Error(res.data.error || "Could not leave group.");

        if (socket.connected) {
          socket.emit("leave_group", targetGroupId);
        }

        userGroups = userGroups.filter((g) => Number(g.id) !== Number(targetGroupId));
        activeGroup = null;
        activeChatType = null;
        updateChatHeader();
        setInputEnabled(false);
        showFeedPlaceholder("Select a user to start chatting");
        chatView.classList.remove("chat-open");
        renderUserList();
        showNotice("You left the group.", "success");
      } catch (err) {
        showNotice(err.message || "Could not leave group.", "error");
      } finally {
        leaveGroupBtn.disabled = false;
      }
    });
  }

  // ==========================================
  // ADD CONTACT MODAL LOGIC
  // ==========================================
  let contactSearchTimer = null;

  // Add Contact popup ma search message ke error text batava mate helper
  function renderContactSearchMessage(text) {
    contactSearchResults.textContent = "";
    const msg = document.createElement("p");
    msg.className = "group-members-empty";
    msg.textContent = text;
    contactSearchResults.appendChild(msg);
  }

  // username ke email thi server par users search kari Add button sathe list batave che
  async function searchContacts(query) {
    if (!currentUser) return;
    const trimmed = query.trim();
    if (!trimmed) {
      renderContactSearchMessage("Start typing to search users.");
      return;
    }

    renderContactSearchMessage("Searching...");
    try {
      const res = await apiGet(
        `/api/users/search?q=${encodeURIComponent(trimmed)}&currentUserId=${encodeURIComponent(currentUser.id)}`
      );
      if (!res.ok) throw new Error(res.data.error || "Search failed.");
      const users = res.data;

      if (!Array.isArray(users) || users.length === 0) {
        renderContactSearchMessage("No matching users found.");
        return;
      }

      contactSearchResults.textContent = "";
      users.forEach((user) => {
        const item = document.createElement("div");
        item.className = "contact-result-item";

        const info = document.createElement("div");
        info.className = "contact-result-info";
        const nameEl = document.createElement("div");
        nameEl.className = "contact-result-name";
        nameEl.textContent = user.username;
        const emailEl = document.createElement("div");
        emailEl.className = "contact-result-email";
        emailEl.textContent = user.email;
        info.appendChild(nameEl);
        info.appendChild(emailEl);

        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "contact-add-btn";
        const alreadyAdded = Boolean(user.is_contact) || allUsers.some((u) => Number(u.id) === Number(user.id));
        addBtn.textContent = alreadyAdded ? "Added" : "Add";
        addBtn.disabled = alreadyAdded;

        addBtn.addEventListener("click", async () => {
          addBtn.disabled = true;
          addBtn.textContent = "Adding...";
          try {
            const res = await apiPost("/api/contacts", {
              userId: currentUser.id,
              contactId: user.id,
            });
            if (!res.ok) throw new Error(res.data.error || "Could not add contact.");

            const newContact = res.data.contact || {
              id: user.id,
              username: user.username,
              email: user.email,
              last_message_time: null,
            };
            if (!allUsers.some((u) => Number(u.id) === Number(newContact.id))) {
              allUsers.push(newContact);
              renderUserList();
            }

            addBtn.textContent = "Added";
            showNotice(`${user.username} added to contacts.`, "success");
          } catch (err) {
            addBtn.disabled = false;
            addBtn.textContent = "Add";
            showNotice(err.message || "Could not add contact.", "error");
          }
        });

        item.appendChild(info);
        item.appendChild(addBtn);
        contactSearchResults.appendChild(item);
      });
    } catch (err) {
      renderContactSearchMessage(err.message || "Could not search users.");
    }
  }

  if (addContactBtn && addContactDialog) {
    addContactBtn.addEventListener("click", () => {
      if (!currentUser) return;
      contactSearchInput.value = "";
      renderContactSearchMessage("Start typing to search users.");
      addContactDialog.showModal();
      contactSearchInput.focus();
    });
  }

  if (closeContactDialogBtn && addContactDialog) {
    closeContactDialogBtn.addEventListener("click", () => {
      addContactDialog.close();
    });
  }

  if (contactSearchInput) {
    contactSearchInput.addEventListener("input", () => {
      clearTimeout(contactSearchTimer);
      contactSearchTimer = setTimeout(() => {
        searchContacts(contactSearchInput.value);
      }, 250);
    });
  }

  // Search bar: type karte hi list filter (renderUserList search text khud padh leta hai)
  searchInput.addEventListener("input", renderUserList);

  // Shared upload helper for files, voice notes, and camera snaps
  // koi pan file, voice note ke camera photo /api/upload par mokli chat ma link share kare che
  async function uploadAndSendFile(
    fileBlob,
    fileName,
    targetGroup,
    targetChat,
    noticeLabel = "File uploaded and shared.",
    transcript = null
  ) {
    if (!socket.connected) {
      throw new Error("Server connection is unavailable. Reconnecting...");
    }
    if (fileBlob && fileBlob.size > MAX_UPLOAD_BYTES) {
      throw new Error("File is too large (max 10 MB).");
    }

    const formData = new FormData();
    formData.append("file", fileBlob, fileName);

    showNotice("Uploading...", "info");

    const res = await apiUpload("/api/upload", formData);
    if (!res.ok) {
      throw new Error(res.data.error || "Upload failed");
    }
    const data = res.data;

    if (!socket.connected) {
      throw new Error("Connection dropped during upload. Please try again.");
    }

    const fileMessage = "chat-attachment:" + JSON.stringify({
      type: "file",
      url: data.fileUrl || "",
      fileName: data.fileName || fileName,
      fileSize: data.fileSize || fileBlob.size || 0,
      fileType: data.fileType || fileBlob.type || "",
    });

    const handleAck = (ack) => {
      if (ack && ack.ok === false) {
        showNotice(ack.error || "Message could not be sent.", "error");
      }
    };

    if (targetGroup) {
      socket.emit(
        "send_group_message",
        {
          group_id: targetGroup.id,
          sender_id: currentUser.id,
          message: fileMessage,
          transcript: transcript || null,
        },
        handleAck
      );
    } else if (targetChat) {
      socket.emit(
        "send_private_message",
        {
          sender_id: currentUser.id,
          receiver_id: targetChat.id,
          message: fileMessage,
          transcript: transcript || null,
        },
        handleAck
      );
    }
    showNotice(noticeLabel, "success");
  }

  // File upload handler: selected file ko server par upload karke message ke roop me bhej do.
  async function handleFileSelection(event) {
    const file = event.target.files && event.target.files[0];
    const isGroupChat = activeChatType === "group" && activeGroup && !activeChat;
    const isPrivateChat = activeChatType === "private" && activeChat && !activeGroup;
    const targetGroup = isGroupChat ? activeGroup : null;
    const targetChat = isPrivateChat ? activeChat : null;
    if (!file || (!isGroupChat && !isPrivateChat) || !currentUser) {
      if (fileInput) fileInput.value = "";
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      showNotice("File is too large. Maximum allowed size is 10 MB.", "error");
      if (fileInput) fileInput.value = "";
      return;
    }

    try {
      await uploadAndSendFile(file, file.name, targetGroup, targetChat);
    } catch (error) {
      showNotice(error.message || "File upload failed.", "error");
    } finally {
      if (fileInput) fileInput.value = "";
    }
  }

  if (fileInput) {
    fileInput.addEventListener("change", handleFileSelection);
  }

  // ==========================================
  // VOICE NOTE RECORDING (MediaRecorder)
  // ==========================================
  let mediaRecorder = null;
  let micStream = null;
  let audioChunks = [];
  let recordingInterval = null;
  let recordingSeconds = 0;
  let shouldSendRecording = false;
  let recordTargetGroup = null;
  let recordTargetChat = null;
  let speechRecognition = null;
  let finalTranscript = "";
  let interimTranscript = "";

  // recording chalu hoy tyare second nu timer 0:05 jeva format ma batave che
  function formatRecordingTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = String(totalSeconds % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  // voice recording bandh thay tyare mic, speech recognition ane timer clean kare che
  function stopMicStream() {
    clearInterval(recordingInterval);
    recordingInterval = null;
    if (speechRecognition) {
      try {
        speechRecognition.stop();
      } catch (e) {
        // Ignore if already stopped
      }
      speechRecognition = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((track) => track.stop());
      micStream = null;
    }
    if (voiceRecordingBar) voiceRecordingBar.classList.add("hidden");
    if (messageForm) messageForm.classList.remove("hidden");
  }

  // mic button dabavta audio record karvanu ane sathe speech-to-text transcript pakadvanu chalu kare che
  if (micBtn) {
    micBtn.addEventListener("click", async () => {
      if (!currentUser) return;
      const isGroupChat = activeChatType === "group" && activeGroup && !activeChat;
      const isPrivateChat = activeChatType === "private" && activeChat && !activeGroup;
      if (!isGroupChat && !isPrivateChat) return;

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
        showNotice("Voice recording is not supported in this browser.", "error");
        return;
      }

      try {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (err) {
        showNotice("Microphone permission denied or no microphone found.", "error");
        return;
      }

      recordTargetGroup = isGroupChat ? activeGroup : null;
      recordTargetChat = isPrivateChat ? activeChat : null;
      audioChunks = [];
      shouldSendRecording = false;
      recordingSeconds = 0;
      finalTranscript = "";
      interimTranscript = "";

      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          speechRecognition = new SpeechRec();
          speechRecognition.continuous = true;
          speechRecognition.interimResults = true;
          speechRecognition.onresult = (event) => {
            const finals = [];
            let interim = "";
            for (let i = 0; i < event.results.length; i += 1) {
              const part = String(event.results[i][0].transcript || "").trim();
              if (!part) continue;
              if (event.results[i].isFinal) {
                finals.push(part);
              } else {
                interim += (interim ? " " : "") + part;
              }
            }
            finalTranscript = finals.join(" ").trim();
            interimTranscript = interim.trim();
          };
          speechRecognition.onerror = () => {};
          speechRecognition.start();
        } catch (e) {
          speechRecognition = null;
        }
      }

      const preferredTypes = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
      const supportedType = preferredTypes.find((type) => MediaRecorder.isTypeSupported(type));

      try {
        mediaRecorder = supportedType ? new MediaRecorder(micStream, { mimeType: supportedType }) : new MediaRecorder(micStream);
      } catch (err) {
        stopMicStream();
        showNotice("Could not start audio recorder.", "error");
        return;
      }

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunks.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        const mimeType = (mediaRecorder && mediaRecorder.mimeType) || "audio/webm";
        const chunksCopy = audioChunks.slice();
        const sendFlag = shouldSendRecording;
        const targetGroup = recordTargetGroup;
        const targetChat = recordTargetChat;
        const hadSpeechRec = Boolean(speechRecognition);
        if (speechRecognition) {
          try {
            speechRecognition.stop();
          } catch (e) {
            // Ignore
          }
        }
        if (sendFlag && hadSpeechRec) {
          await new Promise((resolve) => setTimeout(resolve, 120));
        }
        const capturedTranscript = [finalTranscript, interimTranscript].filter(Boolean).join(" ").trim();
        stopMicStream();

        if (!sendFlag || chunksCopy.length === 0) return;

        let ext = "webm";
        if (mimeType.includes("ogg")) ext = "ogg";
        else if (mimeType.includes("mp4")) ext = "mp4";
        else if (mimeType.includes("wav")) ext = "wav";

        const blob = new Blob(chunksCopy, { type: mimeType });
        try {
          await uploadAndSendFile(
            blob,
            `voice-note-${Date.now()}.${ext}`,
            targetGroup,
            targetChat,
            "Voice note sent.",
            capturedTranscript || null
          );
        } catch (err) {
          showNotice(err.message || "Voice note upload failed.", "error");
        }
      };

      mediaRecorder.start();
      if (recordingTimer) recordingTimer.textContent = "Recording... 0:00";
      if (messageForm) messageForm.classList.add("hidden");
      if (voiceRecordingBar) voiceRecordingBar.classList.remove("hidden");

      recordingInterval = setInterval(() => {
        recordingSeconds += 1;
        if (recordingTimer) recordingTimer.textContent = `Recording... ${formatRecordingTime(recordingSeconds)}`;
      }, 1000);
    });
  }

  // user Cancel dabave ke chat badle to chalu voice recording mokalya vagar bandh kare che
  function cancelActiveRecording() {
    shouldSendRecording = false;
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    } else {
      stopMicStream();
    }
  }

  if (cancelRecordBtn) {
    cancelRecordBtn.addEventListener("click", cancelActiveRecording);
  }

  if (sendRecordBtn) {
    sendRecordBtn.addEventListener("click", () => {
      shouldSendRecording = true;
      if (mediaRecorder && mediaRecorder.state !== "inactive") {
        mediaRecorder.stop();
      } else {
        stopMicStream();
      }
    });
  }

  // ==========================================
  // INSTANT SNAP CAMERA MODAL
  // ==========================================
  let cameraStream = null;
  let cameraFacingMode = "user";
  let capturedSnapBlob = null;
  let capturedPreviewUrl = null;
  let snapTargetGroup = null;
  let snapTargetChat = null;

  // padelo photo preview ane temporary object URL saf karva mate
  function clearSnapPreview() {
    if (capturedPreviewUrl) {
      URL.revokeObjectURL(capturedPreviewUrl);
      capturedPreviewUrl = null;
    }
    capturedSnapBlob = null;
    if (cameraPreview) {
      cameraPreview.removeAttribute("src");
      cameraPreview.classList.add("hidden");
    }
    if (cameraVideo) cameraVideo.classList.remove("hidden");
    if (switchCameraBtn) switchCameraBtn.classList.remove("hidden");
    if (captureSnapBtn) captureSnapBtn.classList.remove("hidden");
    if (retakeSnapBtn) retakeSnapBtn.classList.add("hidden");
    if (sendSnapBtn) sendSnapBtn.classList.add("hidden");
  }

  // camera bandh kare tyare video stream tracks stop kari preview saf kare che
  function stopCameraStream() {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      cameraStream = null;
    }
    if (cameraVideo) cameraVideo.srcObject = null;
    clearSnapPreview();
  }

  // browser mathi camera permission mangi live video modal ma chalu kare che
  async function startCameraStream() {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      cameraStream = null;
    }
    clearSnapPreview();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("Camera is not supported in this browser.");
    }

    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: cameraFacingMode },
      audio: false,
    });
    if (cameraVideo) {
      cameraVideo.srcObject = cameraStream;
      await cameraVideo.play().catch(() => {});
    }
  }

  if (cameraBtn && cameraDialog) {
    cameraBtn.addEventListener("click", async () => {
      if (!currentUser) return;
      const isGroupChat = activeChatType === "group" && activeGroup && !activeChat;
      const isPrivateChat = activeChatType === "private" && activeChat && !activeGroup;
      if (!isGroupChat && !isPrivateChat) return;

      snapTargetGroup = isGroupChat ? activeGroup : null;
      snapTargetChat = isPrivateChat ? activeChat : null;
      cameraFacingMode = "user";

      cameraDialog.showModal();
      try {
        await startCameraStream();
      } catch (err) {
        stopCameraStream();
        cameraDialog.close();
        showNotice("Camera permission denied or no camera available.", "error");
      }
    });
  }

  if (switchCameraBtn) {
    switchCameraBtn.addEventListener("click", async () => {
      cameraFacingMode = cameraFacingMode === "user" ? "environment" : "user";
      try {
        await startCameraStream();
      } catch (err) {
        showNotice("Could not switch camera.", "error");
      }
    });
  }

  // canvas upar live camera frame padine JPEG image blob banave che
  if (captureSnapBtn) {
    captureSnapBtn.addEventListener("click", () => {
      if (!cameraVideo || !cameraCanvas || !cameraVideo.videoWidth) return;
      cameraCanvas.width = cameraVideo.videoWidth;
      cameraCanvas.height = cameraVideo.videoHeight;
      const ctx = cameraCanvas.getContext("2d");
      ctx.drawImage(cameraVideo, 0, 0, cameraCanvas.width, cameraCanvas.height);

      cameraCanvas.toBlob((blob) => {
        if (!blob) {
          showNotice("Could not capture image.", "error");
          return;
        }
        capturedSnapBlob = blob;
        capturedPreviewUrl = URL.createObjectURL(blob);
        if (cameraPreview) {
          cameraPreview.src = capturedPreviewUrl;
          cameraPreview.classList.remove("hidden");
        }
        if (cameraVideo) cameraVideo.classList.add("hidden");
        if (switchCameraBtn) switchCameraBtn.classList.add("hidden");
        if (captureSnapBtn) captureSnapBtn.classList.add("hidden");
        if (retakeSnapBtn) retakeSnapBtn.classList.remove("hidden");
        if (sendSnapBtn) sendSnapBtn.classList.remove("hidden");
      }, "image/jpeg", 0.9);
    });
  }

  if (retakeSnapBtn) {
    retakeSnapBtn.addEventListener("click", () => {
      clearSnapPreview();
    });
  }

  if (sendSnapBtn) {
    sendSnapBtn.addEventListener("click", async () => {
      if (!capturedSnapBlob) return;
      const blobToUpload = capturedSnapBlob;
      const targetGroup = snapTargetGroup;
      const targetChat = snapTargetChat;

      sendSnapBtn.disabled = true;
      try {
        await uploadAndSendFile(blobToUpload, `snap-${Date.now()}.jpg`, targetGroup, targetChat, "Snap sent.");
        stopCameraStream();
        if (cameraDialog) cameraDialog.close();
      } catch (err) {
        showNotice(err.message || "Snap upload failed.", "error");
      } finally {
        sendSnapBtn.disabled = false;
      }
    });
  }

  if (closeCameraBtn && cameraDialog) {
    closeCameraBtn.addEventListener("click", () => {
      stopCameraStream();
      cameraDialog.close();
    });
    cameraDialog.addEventListener("cancel", () => {
      stopCameraStream();
    });
  }

  if (closeLightboxBtn && imageLightboxDialog) {
    closeLightboxBtn.addEventListener("click", () => imageLightboxDialog.close());
    imageLightboxDialog.addEventListener("click", (e) => {
      if (e.target === imageLightboxDialog) imageLightboxDialog.close();
    });
  }

  // ==========================================
  // GROUP CHAT MANAGEMENT LOGIC
  // ==========================================

  // New Group button dabavta users nu list lavi checkbox dialog khole che
  const createGroupBtn = document.getElementById("create-group-btn");
  if (createGroupBtn) {
    createGroupBtn.addEventListener("click", async () => {
      if (!currentUser) return;

      try {
        createGroupBtn.disabled = true;
        const usersRes = await apiGet("/api/users");
        if (!usersRes.ok) throw new Error(usersRes.data.error || "Users could not be loaded.");
        const rawUsers = usersRes.data;
        const availableUsers = (Array.isArray(rawUsers) ? rawUsers : [])
          .filter((user) => Number(user.id) !== Number(currentUser.id));

        groupMemberList.textContent = "";
        groupError.textContent = "";
        groupMembersEmpty.classList.toggle("hidden", availableUsers.length > 0);

        availableUsers.forEach((user) => {
          const label = document.createElement("label");
          label.className = "group-member-option";
          const checkbox = document.createElement("input");
          checkbox.type = "checkbox";
          checkbox.name = "member_ids";
          checkbox.value = String(user.id);
          const username = document.createElement("span");
          username.textContent = user.username;
          label.appendChild(checkbox);
          label.appendChild(username);
          groupMemberList.appendChild(label);
        });

        groupNameInput.value = "";
        createGroupDialog.showModal();
        groupNameInput.focus();
      } catch (err) {
        showNotice(err.message || "Users could not be loaded.", "error");
      } finally {
        createGroupBtn.disabled = false;
      }
    });
  }

  document.getElementById("cancel-group-btn").addEventListener("click", () => {
    createGroupDialog.close();
    createGroupForm.reset();
    groupError.textContent = "";
  });

  // Create Group form submit karta server par group banave che ane sidebar update kare che
  createGroupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = groupNameInput.value.trim();
    if (!name) {
      groupError.textContent = "Enter a group name.";
      groupNameInput.focus();
      return;
    }

    const memberIds = Array.from(groupMemberList.querySelectorAll('input[name="member_ids"]:checked'))
      .map((checkbox) => Number(checkbox.value));

    setLoading(submitGroupBtn, true, "Creating...", "Create Group");
    groupError.textContent = "";
    try {
      const res = await apiPost("/api/groups", { name, member_ids: memberIds });
      if (!res.ok) throw new Error(res.data.error || "Group creation failed.");
      const data = res.data;

      createGroupDialog.close();
      createGroupForm.reset();
      showNotice(`Group "${data.name}" created.`, "success");
      if (data.group && !userGroups.some((g) => Number(g.id) === Number(data.group.id))) {
        userGroups.push(data.group);
        renderUserList();
      } else {
        await loadUserGroups();
      }
    } catch (error) {
      groupError.textContent = error.message || "Group creation failed.";
    } finally {
      setLoading(submitGroupBtn, false, "Creating...", "Create Group");
    }
  });

  // login user na badha groups server mathi lavi sidebar ma batave che
  async function loadUserGroups() {
    if (!currentUser) return;
    try {
      const res = await apiGet(`/api/users/${currentUser.id}/groups`);
      if (!res.ok) throw new Error(res.data.error || "Groups could not be loaded.");
      userGroups = Array.isArray(res.data) ? res.data : [];
      renderUserList();
    } catch (err) {
      showNotice(err.message || "Groups could not be loaded.", "error");
    }
  }

  // sidebar mathi group par click thay etle group room join kari juna messages load kare che
  async function selectGroupChat(group) {
    if (typeof cancelActiveRecording === "function") cancelActiveRecording();
    emitTypingStop();
    hideTypingIndicator();
    activeChat = null;
    activeGroup = group;
    activeChatType = "group";
    groupUnreadCounts[group.id] = 0;

    updateChatHeader();
    setInputEnabled(true);
    showFeedPlaceholder("Group messages load ho rahe hain...");
    renderUserList();
    chatView.classList.add("chat-open");
    messageInput.focus();

    if (socket.connected) {
      socket.emit("join_group", group.id);
    }

    try {
      const res = await apiGet(`/api/groups/${group.id}/messages`);
      if (!res.ok) throw new Error(res.data.error || "Group messages could not be loaded.");
      const messages = Array.isArray(res.data) ? res.data : [];

      if (activeChatType !== "group" || !activeGroup || Number(activeGroup.id) !== Number(group.id)) return;

      messageFeed.textContent = "";
      if (!messages || messages.length === 0) {
        showFeedPlaceholder("Is group me abhi koi message nahi hai. Pehla message bhejein!");
        return;
      }

      messages.forEach((msg) => {
        const type = Number(msg.sender_id) === Number(currentUser.id) ? "sent" : "received";
        addGroupMessageBubble(msg, type);
      });
      const lastMsg = messages[messages.length - 1];
      const prefix = Number(lastMsg.sender_id) === Number(currentUser.id) ? "You: " : `${lastMsg.sender_name || "Member"}: `;
      setLastGroupMessage(group.id, prefix + messagePreview(lastMsg), lastMsg.created_at);
      updateGroupLastMessageTime(group.id, lastMsg.created_at);
      renderUserList();

      if (socket.connected) {
        socket.emit("mark_group_messages_read", { group_id: group.id });
      }
      scrollToBottom();
    } catch (err) {
      if (activeChatType === "group" && activeGroup && Number(activeGroup.id) === Number(group.id)) {
        showFeedPlaceholder(err.message || "Group messages could not be loaded.");
      }
    }
  }

  // group message no bubble sender na naam sathe chat feed ma add kare che
  function addGroupMessageBubble(msg, type) {
    if (msg.id && messageFeed.querySelector(`.message[data-message-id="${msg.id}"][data-chat-type="group"]`)) {
      return;
    }
    const placeholder = messageFeed.querySelector(".feed-placeholder");
    if (placeholder) placeholder.remove();

    const bubble = document.createElement("div");
    bubble.classList.add("message", type);
    if (msg.id) {
      bubble.dataset.messageId = String(msg.id);
      bubble.dataset.chatType = "group";
    }

    if (type === "received") {
      const senderTag = document.createElement("small");
      senderTag.style.cssText = "display:block;font-size:11px;font-weight:bold;color:#00a884;margin-bottom:2px;";
      senderTag.textContent = msg.sender_name || "User " + msg.sender_id;
      bubble.appendChild(senderTag);
    }

    const contentEl = renderMessageContent(msg.message, Boolean(msg.is_deleted));
    const metaEl = createMessageMeta(msg, type, "group");

    bubble.appendChild(contentEl);

    if (!msg.is_deleted) {
      const isAttachment = Boolean(parseAttachment(msg.message));
      const isAudio = isAudioAttachment(msg.message);
      if (!isAttachment) {
        bubble.appendChild(
          createTranslationWidget({
            bubble,
            isAudio: false,
            getSourceText: () => {
              const p = bubble.querySelector(".message-text");
              return p ? p.textContent : msg.message;
            },
          })
        );
      } else if (isAudio) {
        bubble.appendChild(
          createTranslationWidget({
            bubble,
            isAudio: true,
            getSourceText: () => msg.transcript || "",
          })
        );
      }
    }

    bubble.appendChild(metaEl);

    if (type === "sent" && !msg.is_deleted && msg.id) {
      bubble.appendChild(createMessageActions(bubble, msg, "group"));
    }

    messageFeed.appendChild(bubble);
    scrollToBottom();
  }

  // ==========================================
  // 1-TO-1 VOICE & VIDEO CALLING (WebRTC)
  // ==========================================
  // NAT/firewall paar karva WebRTC mate STUN servers nu configuration
  const RTC_CONFIG = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" },
      { urls: "stun:stun.cloudflare.com:3478" },
    ],
  };

  let peerConnection = null;
  let localCallStream = null;
  let remoteCallStream = null;
  let callPeerUserId = null;
  let currentCallType = "audio";
  let pendingIncomingCall = null;
  let pendingIceCandidates = [];
  let callTimerInterval = null;
  let callSeconds = 0;

  // call duration seconds ne MM:SS format ma badle che
  function formatCallDuration(totalSeconds) {
    const mins = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
    const secs = String(totalSeconds % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  // call connect thay etle 1 second no live timer chalu kare che
  function startCallTimer() {
    if (callTimerInterval) return;
    callSeconds = 0;
    if (callDurationTimer) callDurationTimer.textContent = "00:00";
    callTimerInterval = setInterval(() => {
      callSeconds += 1;
      if (callDurationTimer) callDurationTimer.textContent = formatCallDuration(callSeconds);
    }, 1000);
  }

  // call bandh thay tyare duration timer stop kari 00:00 reset kare che
  function stopCallTimer() {
    clearInterval(callTimerInterval);
    callTimerInterval = null;
    callSeconds = 0;
    if (callDurationTimer) callDurationTimer.textContent = "00:00";
  }

  // call kape ke fail thay tyare camera/mic, peer connection ane call dialogs bandh kare che
  function cleanupCallState() {
    stopCallTimer();

    if (localCallStream) {
      localCallStream.getTracks().forEach((track) => track.stop());
      localCallStream = null;
    }
    if (remoteCallStream) {
      remoteCallStream.getTracks().forEach((track) => track.stop());
      remoteCallStream = null;
    }
    if (localVideo) localVideo.srcObject = null;
    if (remoteVideo) remoteVideo.srcObject = null;
    if (remoteAudio) remoteAudio.srcObject = null;

    if (peerConnection) {
      peerConnection.onicecandidate = null;
      peerConnection.ontrack = null;
      peerConnection.onconnectionstatechange = null;
      peerConnection.oniceconnectionstatechange = null;
      peerConnection.close();
      peerConnection = null;
    }

    pendingIceCandidates = [];
    pendingIncomingCall = null;
    callPeerUserId = null;

    if (toggleMicBtn) {
      toggleMicBtn.textContent = "Mute";
      toggleMicBtn.classList.remove("active-off");
    }
    if (toggleCamBtn) {
      toggleCamBtn.textContent = "Camera Off";
      toggleCamBtn.classList.remove("active-off");
      toggleCamBtn.classList.add("hidden");
    }
    if (incomingCallDialog && incomingCallDialog.open) incomingCallDialog.close();
    if (activeCallDialog && activeCallDialog.open) activeCallDialog.close();
  }

  // voice ke video call mate active call screen ane peer nu naam batave che
  function showActiveCallUI(peerUsername, peerId, callType, statusLabel) {
    currentCallType = callType;
    const isVideo = callType === "video";
    if (callVideoStage) callVideoStage.classList.toggle("hidden", !isVideo);
    if (callVoiceStage) callVoiceStage.classList.toggle("hidden", isVideo);
    if (toggleCamBtn) toggleCamBtn.classList.toggle("hidden", !isVideo);

    if (callPeerAvatar) {
      callPeerAvatar.textContent = (peerUsername || "U").charAt(0).toUpperCase();
      callPeerAvatar.className = "avatar call-avatar-xl " + colorFor(peerId || 0);
    }
    if (callPeerName) callPeerName.textContent = peerUsername || "User";
    if (callStatusText) callStatusText.textContent = statusLabel;
    if (callDurationTimer) callDurationTimer.textContent = "00:00";

    if (activeCallDialog && !activeCallDialog.open) activeCallDialog.showModal();
  }

  // remoteDescription set thay pehla aavela ICE network candidates queue mathi add kare che
  async function flushPendingIceCandidates() {
    if (!peerConnection || !peerConnection.remoteDescription) return;
    while (pendingIceCandidates.length > 0) {
      const candidate = pendingIceCandidates.shift();
      try {
        await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.warn("[WebRTC] Failed to add buffered ICE candidate:", err.message);
      }
    }
  }

  // 1-to-1 voice/video call connect karva mate WebRTC peer connection banavyu che
  function createPeerConnection(targetUserId) {
    const pc = new RTCPeerConnection(RTC_CONFIG);

    if (localCallStream) {
      localCallStream.getTracks().forEach((track) => {
        pc.addTrack(track, localCallStream);
      });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && socket.connected) {
        socket.emit("call:ice_candidate", {
          toUserId: targetUserId,
          candidate: event.candidate,
        });
      }
    };

    pc.ontrack = (event) => {
      if (!remoteCallStream) {
        remoteCallStream = new MediaStream();
      }
      if (event.streams && event.streams[0]) {
        event.streams[0].getTracks().forEach((track) => {
          if (!remoteCallStream.getTracks().some((t) => t.id === track.id)) {
            remoteCallStream.addTrack(track);
          }
        });
      } else if (event.track) {
        remoteCallStream.addTrack(event.track);
      }
      if (remoteVideo) {
        remoteVideo.srcObject = remoteCallStream;
        remoteVideo.play().catch(() => {});
      }
      if (remoteAudio) {
        remoteAudio.srcObject = remoteCallStream;
        remoteAudio.play().catch(() => {});
      }
    };

    const handleConnected = () => {
      if (callStatusText) callStatusText.textContent = "Connected";
      startCallTimer();
    };

    const handleFailed = () => {
      showNotice("Call connection failed.", "error");
      if (callPeerUserId && socket.connected) {
        socket.emit("call:end", { toUserId: callPeerUserId });
      }
      cleanupCallState();
    };

    pc.onconnectionstatechange = () => {
      if (!peerConnection) return;
      if (pc.connectionState === "connected") {
        handleConnected();
      } else if (pc.connectionState === "failed") {
        handleFailed();
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (!peerConnection) return;
      if (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") {
        handleConnected();
      } else if (pc.iceConnectionState === "failed") {
        handleFailed();
      }
    };

    peerConnection = pc;
    return pc;
  }

  // caller side thi mic/camera laine WebRTC offer banavi samne vala ne call kare che
  async function startOutgoingCall(callType) {
    if (!currentUser || activeChatType !== "private" || !activeChat) return;
    if (peerConnection || pendingIncomingCall) {
      showNotice("You are already in a call.", "error");
      return;
    }
    if (!socket.connected) {
      showNotice("Server connection is unavailable.", "error");
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showNotice("Calling is not supported in this browser.", "error");
      return;
    }

    const targetUser = activeChat;
    callPeerUserId = targetUser.id;
    currentCallType = callType;

    try {
      localCallStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: callType === "video",
      });
    } catch (err) {
      cleanupCallState();
      showNotice("Camera or microphone permission denied / hardware busy.", "error");
      return;
    }

    if (localVideo && callType === "video") {
      localVideo.srcObject = localCallStream;
    }

    showActiveCallUI(targetUser.username, targetUser.id, callType, "Calling...");

    try {
      const pc = createPeerConnection(targetUser.id);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      socket.emit("call:initiate", {
        toUserId: targetUser.id,
        callType,
        offer,
      });
    } catch (err) {
      cleanupCallState();
      showNotice("Could not start the call.", "error");
    }
  }

  if (voiceCallBtn) {
    voiceCallBtn.addEventListener("click", () => startOutgoingCall("audio"));
  }
  if (videoCallBtn) {
    videoCallBtn.addEventListener("click", () => startOutgoingCall("video"));
  }

  // samne valo Accept dabave tyare local stream laine WebRTC answer caller ne mokle che
  if (acceptCallBtn) {
    acceptCallBtn.addEventListener("click", async () => {
      if (!pendingIncomingCall) return;
      const incoming = pendingIncomingCall;
      pendingIncomingCall = null;
      if (incomingCallDialog && incomingCallDialog.open) incomingCallDialog.close();

      callPeerUserId = incoming.fromUserId;
      currentCallType = incoming.callType === "video" ? "video" : "audio";

      try {
        localCallStream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: currentCallType === "video",
        });
      } catch (err) {
        if (socket.connected) {
          socket.emit("call:reject", { toUserId: incoming.fromUserId });
        }
        cleanupCallState();
        showNotice("Camera or microphone permission denied / hardware busy.", "error");
        return;
      }

      if (localVideo && currentCallType === "video") {
        localVideo.srcObject = localCallStream;
      }

      showActiveCallUI(incoming.fromUsername, incoming.fromUserId, currentCallType, "Connecting...");

      try {
        const pc = createPeerConnection(incoming.fromUserId);
        await pc.setRemoteDescription(new RTCSessionDescription(incoming.offer));
        await flushPendingIceCandidates();

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        socket.emit("call:answer", {
          toUserId: incoming.fromUserId,
          answer,
        });
        if (callStatusText) callStatusText.textContent = "Connecting...";
      } catch (err) {
        if (socket.connected) {
          socket.emit("call:end", { toUserId: incoming.fromUserId });
        }
        cleanupCallState();
        showNotice("Failed to connect call.", "error");
      }
    });
  }

  if (rejectCallBtn) {
    rejectCallBtn.addEventListener("click", () => {
      if (pendingIncomingCall && socket.connected) {
        socket.emit("call:reject", { toUserId: pendingIncomingCall.fromUserId });
      }
      cleanupCallState();
    });
  }

  if (toggleMicBtn) {
    toggleMicBtn.addEventListener("click", () => {
      if (!localCallStream) return;
      const audioTracks = localCallStream.getAudioTracks();
      if (audioTracks.length === 0) return;
      const nextEnabled = !audioTracks[0].enabled;
      audioTracks.forEach((t) => { t.enabled = nextEnabled; });
      toggleMicBtn.textContent = nextEnabled ? "Mute" : "Unmute";
      toggleMicBtn.classList.toggle("active-off", !nextEnabled);
    });
  }

  if (toggleCamBtn) {
    toggleCamBtn.addEventListener("click", () => {
      if (!localCallStream) return;
      const videoTracks = localCallStream.getVideoTracks();
      if (videoTracks.length === 0) return;
      const nextEnabled = !videoTracks[0].enabled;
      videoTracks.forEach((t) => { t.enabled = nextEnabled; });
      toggleCamBtn.textContent = nextEnabled ? "Camera Off" : "Camera On";
      toggleCamBtn.classList.toggle("active-off", !nextEnabled);
    });
  }

  // End Call dabavta samne vala ne call:end mokli potano call cleanup kare che
  function handleEndCallClick() {
    if (callPeerUserId && socket.connected) {
      socket.emit("call:end", { toUserId: callPeerUserId });
    }
    cleanupCallState();
  }

  if (endCallBtn) {
    endCallBtn.addEventListener("click", handleEndCallClick);
  }
  if (activeCallDialog) {
    activeCallDialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      handleEndCallClick();
    });
  }

  // koi call kare tyare ring popup batave che ke pela thi call chalu hoy to busy mokle che
  socket.on("call:incoming", (data) => {
    if (!data || !data.fromUserId || !data.offer) return;
    if (peerConnection || pendingIncomingCall) {
      socket.emit("call:busy", { toUserId: data.fromUserId });
      return;
    }

    pendingIncomingCall = data;
    if (incomingCallerAvatar) {
      incomingCallerAvatar.textContent = (data.fromUsername || "U").charAt(0).toUpperCase();
      incomingCallerAvatar.className = "avatar call-avatar-lg " + colorFor(data.fromUserId);
    }
    if (incomingCallerName) incomingCallerName.textContent = data.fromUsername || "User";
    if (incomingCallType) {
      incomingCallType.textContent = data.callType === "video" ? "Incoming Video Call" : "Incoming Voice Call";
    }
    if (incomingCallDialog && !incomingCallDialog.open) incomingCallDialog.showModal();
  });

  // samne valo call upade tyare enu WebRTC answer set kari connection jode che
  socket.on("call:answered", async (data) => {
    if (!peerConnection || !data || !data.answer) return;
    try {
      await peerConnection.setRemoteDescription(new RTCSessionDescription(data.answer));
      await flushPendingIceCandidates();
      if (callStatusText) callStatusText.textContent = "Connected";
      startCallTimer();
    } catch (err) {
      showNotice("Failed to establish call.", "error");
      handleEndCallClick();
    }
  });

  // samne thi aavela WebRTC ICE candidates peer connection ma add kare che
  socket.on("call:ice_candidate", async (data) => {
    if (!data || !data.candidate) return;
    if (peerConnection && peerConnection.remoteDescription) {
      try {
        await peerConnection.addIceCandidate(new RTCIceCandidate(data.candidate));
      } catch (err) {
        console.warn("[WebRTC] ICE candidate error:", err.message);
      }
    } else {
      pendingIceCandidates.push(data.candidate);
    }
  });

  // peer offline, decline, busy, end ke bija tab par answer thay to call bandh kari notice batave che
  socket.on("call:user_offline", () => {
    showNotice("User is currently offline.", "info");
    cleanupCallState();
  });

  socket.on("call:rejected", () => {
    showNotice("Call was declined.", "info");
    cleanupCallState();
  });

  socket.on("call:busy", () => {
    showNotice("User is busy on another call.", "info");
    cleanupCallState();
  });

  socket.on("call:ended", () => {
    showNotice("Call ended.", "info");
    cleanupCallState();
  });

  socket.on("call:answered_elsewhere", () => {
    cleanupCallState();
  });

  // ----------------------------------------------------------
  // 11. PAGE LOAD: user pehle se logged-in hai?
  // ----------------------------------------------------------
  restoreSession();
});

