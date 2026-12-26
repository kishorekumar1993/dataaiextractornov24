// Background Service Worker for Manifest V3
importScripts("companyNormalizer.js", "addressNormalizer.js", "stateNormalizer.js", "cityNormalizer.js", "usPlaceTypes.js", "phoneNormalizer.js", "restrictedSites.js", "knownWorkingSites.js", "restrictionValidator.js", "geminiClient.js", "requestQueue.js", "crawlerEngine.js");

const CRAWL_CACHE_VERSION = (typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.getManifest === "function")
  ? `v${chrome.runtime.getManifest().version}`
  : "v1.0.35";
const CRAWL_CACHE_TTL_MS = 15 * 60 * 1000;

async function setupDeclarativeRules() {
  if (typeof chrome !== "undefined" && chrome.declarativeNetRequest && chrome.declarativeNetRequest.updateDynamicRules) {
    try {
      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: [1001, 1002],
        addRules: [
          {
            id: 1001,
            priority: 1,
            action: {
              type: "modifyHeaders",
              requestHeaders: [
                {
                  header: "User-Agent",
                  operation: "set",
                  value: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
                },
                {
                  header: "Accept-Language",
                  operation: "set",
                  value: "en-US,en;q=0.9"
                }
              ]
            },
            condition: {
              urlFilter: "||facebook.com/",
              resourceTypes: ["main_frame", "sub_frame", "xmlhttprequest", "other"]
            }
          },
          {
            id: 1002,
            priority: 1,
            action: {
              type: "modifyHeaders",
              requestHeaders: [
                {
                  header: "User-Agent",
                  operation: "set",
                  value: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
                },
                {
                  header: "Accept-Language",
                  operation: "set",
                  value: "en-US,en;q=0.9"
                }
              ]
            },
            condition: {
              urlFilter: "||fb.com/",
              resourceTypes: ["main_frame", "sub_frame", "xmlhttprequest", "other"]
            }
          }
        ]
      });
    } catch (err) {
      console.warn("Failed to configure declarativeNetRequest rules for Facebook:", err);
    }
  }
}

const queueManager = new CrawlerQueueManager({
  concurrency: 1,
  interRequestDelayMs: 250
});

chrome.runtime.onInstalled.addListener(async (details) => {
  console.log(`Site Intelligence Crawler Extension ${details?.reason || "installed/updated"} (${CRAWL_CACHE_VERSION}).`);
  await setupDeclarativeRules();

  // Set default settings if not already present
  const res = await chrome.storage.local.get(["geminiModel", "fallbackModel", "crawlDepth", "concurrency", "interRequestDelayMs"]);
  const updates = {};
  if (!res.geminiModel) {
    updates.geminiModel = "gemini-3.5-flash-lite";
  }
  if (!res.fallbackModel) {
    updates.fallbackModel = "gemini-3.1-flash-lite";
  }
  if (!res.crawlDepth) {
    updates.crawlDepth = 5;
  }
  if (!res.concurrency) {
    updates.concurrency = 1;
  }
  if (!res.interRequestDelayMs) {
    updates.interRequestDelayMs = 250;
  }
  if (Object.keys(updates).length > 0) {
    await chrome.storage.local.set(updates);
  }

  await queueReady;
  if (details && details.reason === "update") {
    await queueManager.clearCompleted();
  } else {
    await queueManager.pruneStaleCompleted(CRAWL_CACHE_VERSION, CRAWL_CACHE_TTL_MS);
  }
});

// Initialize queue once when service worker wakes up, applying stored concurrency/delay settings
const queueReady = (async () => {
  await setupDeclarativeRules();
  await queueManager.init();
  await queueManager.pruneStaleCompleted(CRAWL_CACHE_VERSION, CRAWL_CACHE_TTL_MS);
  try {
    const cfg = await chrome.storage.local.get(["concurrency", "interRequestDelayMs"]);
    if (cfg && typeof cfg.concurrency === "number" && cfg.concurrency >= 1) {
      queueManager.concurrency = cfg.concurrency;
    }
    if (cfg && typeof cfg.interRequestDelayMs === "number" && cfg.interRequestDelayMs >= 0) {
      queueManager.interRequestDelayMs = cfg.interRequestDelayMs;
    }
  } catch (_) {}
})().catch(err => console.warn("Queue init error:", err));

// Listener for subpage fetch requests and queue management
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  // 1. Fetch subpage
  if (request.action === "fetchUrl") {
    let parsedUrl;
    try {
      parsedUrl = new URL(request.url);
    } catch (_) {
      sendResponse({ success: false, error: "Invalid URL" });
      return false;
    }
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      sendResponse({ success: false, error: `Unsupported protocol: ${parsedUrl.protocol}` });
      return false;
    }

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 12000) : null;

    fetch(parsedUrl.href, {
      method: "GET",
      headers: {
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
      },
      signal: controller ? controller.signal : undefined
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        const text = await response.text();
        sendResponse({
          success: true,
          text: text,
          status: response.status,
          finalUrl: response.url || request.url,
          redirected: Boolean(response.redirected)
        });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.name === "AbortError" ? "Fetch timed out after 12s" : error.message });
      })
      .finally(() => {
        if (timeoutId) clearTimeout(timeoutId);
      });
    return true; // Keep message channel open
  }

  // 1b. Website Redirect Detection & Status Classification
  if (request.action === "detectRedirectAndClassifyStatus") {
    CrawlerEngine.detectRedirectAndClassifyStatus(request.url, request.options || {})
      .then(res => sendResponse({ success: true, result: res }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  // 2. Queue Enqueue
  if (request.action === "enqueueCrawlerTask") {
    queueReady
      .then(() => queueManager.enqueue(request.task))
      .then(result => sendResponse({ success: true, ...result }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  // 3. Queue Status
  if (request.action === "getQueueStatus") {
    queueReady
      .then(() => sendResponse({ success: true, status: queueManager.getStatus() }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  // 4. Retry Failed
  if (request.action === "retryFailedTasks") {
    queueReady
      .then(() => queueManager.retryAllFailed())
      .then(count => sendResponse({ success: true, retriedCount: count }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  // 4b. Clear Crawl Cache
  if (request.action === "clearCrawlCache") {
    queueReady
      .then(() => queueManager.clearCompleted())
      .then(clearedCount => sendResponse({ success: true, clearedCount }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  // 5. Direct Gemini Call with retry & fallback
  if (request.action === "callGeminiApi") {
    GeminiClient.callGeminiWithRetryAndFallback(request.options)
      .then(result => sendResponse({ success: true, ...result }))
      .catch(err => sendResponse({ success: false, error: err.message, isPermanent: err.isPermanent }));
    return true;
  }

  // 6. Crawl & Extract for Portal Autofill (orchestrated in background)
  if (request.action === "crawlAndExtractForPortal") {
    let responded = false;
    let msgTimeout = null;
    const safeRespond = (payload) => {
      if (responded) return;
      responded = true;
      if (msgTimeout) { clearTimeout(msgTimeout); msgTimeout = null; }
      try { sendResponse(payload); } catch (_) { }
    };
    msgTimeout = setTimeout(() => {
      safeRespond({ success: false, error: "Crawl timed out in background worker. Please try again." });
    }, 26000);
    handlePortalCrawl(request).then(safeRespond).catch((err) => {
      safeRespond({ success: false, error: err && err.message ? err.message : "Crawl failed" });
    });
    return true;
  }
});

const SAVED_ENTRIES_STORAGE_KEY = "savedCrawlEntries";
const MAX_SAVED_ENTRIES = 2000;

function normalizeEntryUrlKey(url) {
  return String(url || "").trim().toLowerCase().replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "");
}

function formatLocalDateTime(dateObj = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  const d = `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`;
  const t = `${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}:${pad(dateObj.getSeconds())}`;
  return { reportDate: d, reportTime: t, reportDateTime: `${d} ${t}` };
}

function buildSavedEntryRecord(data = {}, meta = {}, targetUrl = "", recordId = "") {
  const urlVal = String(targetUrl || data.websiteName || data.websiteUrl || data.url || "").trim();
  const addl = meta && meta.additionalContact && meta.additionalContact.value ? String(meta.additionalContact.value) : "";
  const now = new Date();
  const dt = formatLocalDateTime(now);
  return {
    savedAt: now.toISOString(),
    reportDate: dt.reportDate,
    reportTime: dt.reportTime,
    reportDateTime: dt.reportDateTime,
    recordId: String(recordId || data.recordId || (meta && meta.recordId) || "").trim(),
    websiteUrl: urlVal,
    websiteStatus: String(data.websiteStatus || ""),
    notWorkingReason: String(data.notWorkingReason || data.nonWorkingReason || ""),
    notWorkingUrl: String(data.notWorkingUrl || ""),
    businessType: String(data.businessType || ""),
    companyProfile: String(data.companyProfile || ""),
    companyName: String(data.companyName || ""),
    countryName: String(data.countryName || ""),
    companyAddress: String(data.companyAddress || ""),
    state: String(data.state || ""),
    city: String(data.city || ""),
    emailId: String(data.emailId || ""),
    secondaryEmailId: String(data.secondaryEmailId || ""),
    phoneNumber: String(data.phoneNumber || ""),
    additionalContact: addl,
    numberOfProducts: String(data.numberOfProducts ?? ""),
    productImages: String(data.productImages ?? ""),
    numberOfProductDescriptions: String(data.numberOfProductDescriptions ?? ""),
    modelUsed: String((meta && meta.modelUsed) || "")
  };
}

async function saveCrawlEntryToLocal(data, meta = {}, targetUrl = "", recordId = "") {
  try {
    if (typeof chrome === "undefined" || !chrome.storage || !chrome.storage.local) return;
    const record = buildSavedEntryRecord(data, meta, targetUrl, recordId);
    if (!record.websiteUrl && !record.companyName) return;
    const key = normalizeEntryUrlKey(record.websiteUrl);
    const stored = await chrome.storage.local.get([SAVED_ENTRIES_STORAGE_KEY]);
    const existing = Array.isArray(stored[SAVED_ENTRIES_STORAGE_KEY]) ? stored[SAVED_ENTRIES_STORAGE_KEY] : [];
    const filtered = key
      ? existing.filter(item => normalizeEntryUrlKey(item && item.websiteUrl) !== key)
      : existing;
    const updated = [record, ...filtered].slice(0, MAX_SAVED_ENTRIES);
    await chrome.storage.local.set({ [SAVED_ENTRIES_STORAGE_KEY]: updated });
  } catch (err) {
    console.warn("Failed to save crawl entry locally:", err && err.message ? err.message : err);
  }
}

async function handlePortalCrawl(request) {
  let keepAliveTimer = null;
  if (typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.getPlatformInfo === "function") {
    keepAliveTimer = setInterval(() => {
      try { chrome.runtime.getPlatformInfo(() => {}); } catch (_) { }
    }, 15000);
  }
  try {
    await queueReady;
    const cleanKey = queueManager.normalizeCacheKey(request.targetUrl);
    const cached = !request.forceRefresh
      ? queueManager.getCompletedResult(cleanKey, {
          cacheVersion: CRAWL_CACHE_VERSION,
          maxAgeMs: CRAWL_CACHE_TTL_MS
        })
      : null;
    if (cached && cached.data) {
      return {
        success: true,
        data: cached.data,
        meta: { ...(cached.meta || {}), cached: true }
      };
    }

        const stored = await chrome.storage.local.get([
          "geminiApiKey",
          "geminiModel",
          "fallbackModel",
          "backendProxyUrl",
          "backendProxyToken",
          "crawlDepth",
          "customRestrictedImageSites"
        ]);

        const apiKey = stored.geminiApiKey || "";
        const primaryModel = stored.geminiModel || "gemini-3.5-flash-lite";
        const fallbackModel = stored.fallbackModel || "gemini-3.1-flash-lite";
        const backendProxyUrl = stored.backendProxyUrl || "";
        const backendProxyToken = stored.backendProxyToken || "";
        const crawlDepth = parseInt(stored.crawlDepth, 10) || 5;
        const customRestrictedImageSites = stored.customRestrictedImageSites || "";

        // If API key is not configured, CrawlerEngine runs in resilient offline heuristic extraction mode
        if (!apiKey && !backendProxyUrl) {
          console.warn("Gemini API key not configured. Crawling will run in resilient offline heuristic mode.");
        }

        const renderTabFallback = async (url) => {
          if (!chrome.tabs || !chrome.scripting) return "";
          try {
            const parsed = new URL(url);
            if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
            if (/\.(?:pdf|zip|rar|7z|exe|dmg|docx?|xlsx?|pptx?|png|jpe?g|gif|webp|svg|mp4|mp3)(?:$|\?)/i.test(parsed.pathname)) {
              return "";
            }
          } catch (_) {
            return "";
          }
          let tabId = null;
          try {
            const tab = await chrome.tabs.create({ url, active: false });
            tabId = tab.id;
            const hydrationDelayMs = (/google\.com[^/]*\/maps\/embed/i.test(url) || (/maps\.google\./i.test(url) && /output=embed/i.test(url)))
              ? 700
              : (/(?:facebook\.com|fb\.com|linkedin\.com)/i.test(url) ? 900 : 250);

            if (tab.status !== "complete") {
              await new Promise((resolve) => {
                let settled = false;
                const finish = (delayMs = 0) => {
                  if (settled) return;
                  settled = true;
                  clearTimeout(timer);
                  chrome.tabs.onUpdated.removeListener(onUpdated);
                  chrome.tabs.onRemoved.removeListener(onRemoved);
                  if (delayMs > 0) setTimeout(resolve, delayMs);
                  else resolve();
                };
                const timer = setTimeout(() => finish(0), 6500);
                const onUpdated = (id, info) => {
                  if (id === tabId && info.status === "complete") {
                    finish(hydrationDelayMs);
                  }
                };
                const onRemoved = (id) => {
                  if (id === tabId) finish(0);
                };
                chrome.tabs.onUpdated.addListener(onUpdated);
                chrome.tabs.onRemoved.addListener(onRemoved);
              });
            } else {
              await new Promise((r) => setTimeout(r, hydrationDelayMs));
            }

            const runExtractScript = () => chrome.scripting.executeScript({
              target: { tabId },
              func: async (isMapsUrl, isFbUrl, isLiUrl) => {
                if (isFbUrl) {
                  for (let i = 0; i < 8; i++) {
                    const text = (document.body && document.body.innerText ? document.body.innerText : "");
                    if (/(?:intro|about|united states|\+\d|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b(?:street|st|road|rd|avenue|ave|highway|hwy|drive|dr|court|ct)\b)/i.test(text) && text.length >= 400) {
                      break;
                    }
                    await new Promise(r => setTimeout(r, 150));
                  }
                } else if (isLiUrl) {
                  for (let i = 0; i < 8; i++) {
                    const text = (document.body && document.body.innerText ? document.body.innerText : "");
                    if (/\bLocations\b/i.test(text) && (/\b[A-Z]{1,2}\d[A-Z0-9]?\s*\d[A-Z]{2}\b/i.test(text) || /\b(?:street|st|road|rd|avenue|ave|highway|hwy|drive|dr|way|park|estate)\b/i.test(text))) {
                      break;
                    }
                    await new Promise(r => setTimeout(r, 150));
                  }
                } else if (!isMapsUrl) {
                  // Wait briefly for SPA hydration or JS cookie-reload challenge if body text is still empty/Loading...
                  for (let i = 0; i < 12; i++) {
                    const titleLow = (document.title || "").trim().toLowerCase();
                    const text = (document.body && document.body.innerText ? document.body.innerText.trim() : "");
                    if (text.length >= 200 && titleLow !== "loading...") break;
                    await new Promise(r => setTimeout(r, 250));
                  }
                }
                return document.documentElement ? document.documentElement.outerHTML : "";
              },
              args: [
                /google\.com[^/]*\/maps\/embed/i.test(url) || (/maps\.google\./i.test(url) && /output=embed/i.test(url)),
                /(?:facebook\.com|fb\.com)/i.test(url),
                /linkedin\.com\/company/i.test(url)
              ]
            });
            let res;
            try {
              [res] = await Promise.race([
                runExtractScript(),
                new Promise((_, reject) => setTimeout(() => reject(new Error("Tab script execution timed out")), 4500))
              ]);
            } catch (navErr) {
              // Retry once if a JS cookie challenge triggered location.reload() mid-execution
              await new Promise(r => setTimeout(r, 1200));
              [res] = await Promise.race([
                runExtractScript(),
                new Promise((_, reject) => setTimeout(() => reject(new Error("Tab script execution timed out")), 4500))
              ]);
            }
            return res && res.result ? res.result : "";
          } catch (_) {
            return "";
          } finally {
            if (tabId !== null) {
              try { await chrome.tabs.remove(tabId); } catch (_) {}
            }
          }
        };

        const browserFetch = async (url, fetchOptions = {}) => {
          const safeOptions = { ...fetchOptions };
          if (safeOptions.headers && typeof safeOptions.headers === "object") {
            const headers = { ...safeOptions.headers };
            delete headers["User-Agent"];
            delete headers["user-agent"];
            safeOptions.headers = headers;
          }
          return await fetch(url, safeOptions);
        };

        const result = await CrawlerEngine.crawlAndExtractUrl(request.targetUrl, {
          apiKey,
          primaryModel,
          fallbackModel,
          backendProxyUrl,
          backendProxyToken,
          crawlDepth,
          customRestrictedImageSites,
          subpageTimeoutMs: 5000,
          maxExtraPages: 25,
          extraCrawlBudgetMs: 8000,
          maxPdfFiles: 6,
          pdfCrawlBudgetMs: 8000,
          totalCrawlBudgetMs: 20000,
          geminiMaxRetries: 2,
          geminiTimeoutMs: 25000,
          renderTabFallback,
          fetchFn: browserFetch
        });

        if (result && result.data && CrawlerEngine.applyBusinessTypeEligibilityRule) {
          result.data = CrawlerEngine.applyBusinessTypeEligibilityRule(
            result.data,
            result._qcContext?.finalHtml || "",
            result._qcContext?.crawledPages || []
          );
          if (result._qcContext) delete result._qcContext;
        }
        if (result && result.data) {
          if (typeof CompanyNormalizer !== "undefined" && CompanyNormalizer && CompanyNormalizer.normalizeCompanyName && result.data.companyName) {
            result.data.companyName = CompanyNormalizer.normalizeCompanyName(result.data.companyName);
          }
          if (typeof GeminiClient !== "undefined" && GeminiClient && GeminiClient.normalizeCountryName && result.data.countryName) {
            result.data.countryName = GeminiClient.normalizeCountryName(result.data.countryName);
          }
        }

        // Cache completed result (bounded)
        queueManager.recordCompleted(cleanKey, {
          cacheVersion: CRAWL_CACHE_VERSION,
          data: result.data,
          meta: result.meta,
          completedAt: new Date().toISOString()
        });
        await queueManager.saveState();
        await saveCrawlEntryToLocal(result.data, result.meta, request.targetUrl, request.recordId || "");

        return {
          success: result.success !== false,
          data: result.data,
          meta: { ...(result.meta || {}), qcValidation: result.qcValidation || null }
        };
      } catch (err) {
        const msg = (err && err.message) ? err.message : String(err || "Unknown error");
        const isNetErr = /failed to fetch|networkerror|timed out|aborted|econnrefused|enotfound/i.test(msg);
        if (isNetErr) {
          console.warn("Portal crawl network failure:", msg);
          const errData = {
              websiteStatus: "Not Working",
              notWorkingReason: `Connection failure: ${msg}`,
              notWorkingUrl: request.targetUrl || "",
              websiteName: request.targetUrl || "",
              businessType: "",
              companyProfile: "",
              companyName: "",
              countryName: "",
              companyAddress: "",
              state: "",
              city: "",
              emailId: "",
              secondaryEmailId: "",
              phoneNumber: "",
              numberOfProducts: "",
              productImages: "",
              numberOfProductDescriptions: ""
          };
          const errMeta = { isExtractionSkipped: true, reason: `Connection failure: ${msg}` };
          await saveCrawlEntryToLocal(errData, errMeta, request.targetUrl, request.recordId || "");
          return {
            success: true,
            data: errData,
            meta: errMeta
          };
        }
        console.warn("Portal crawl error in service worker:", err);
        return { success: false, error: msg };
      } finally {
        if (keepAliveTimer) clearInterval(keepAliveTimer);
      }
}

if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onConnect) {
  chrome.runtime.onConnect.addListener((port) => {
    if (!port || port.name !== "portal-crawl") return;
    let disconnected = false;
    let portKeepAlive = null;
    const clearPortKeepAlive = () => {
      if (portKeepAlive) { clearInterval(portKeepAlive); portKeepAlive = null; }
    };
    port.onDisconnect.addListener(() => {
      void chrome.runtime?.lastError;
      disconnected = true;
      clearPortKeepAlive();
    });
    port.onMessage.addListener((msg) => {
      if (!msg || msg.action !== "crawlAndExtractForPortal") return;
      clearPortKeepAlive();
      portKeepAlive = setInterval(() => {
        if (disconnected) { clearPortKeepAlive(); return; }
        try { port.postMessage({ type: "keepalive" }); } catch (_) { clearPortKeepAlive(); }
      }, 10000);
      handlePortalCrawl(msg).then((payload) => {
        clearPortKeepAlive();
        if (!disconnected) {
          try { port.postMessage(payload); } catch (_) { }
        }
      }).catch((err) => {
        clearPortKeepAlive();
        if (!disconnected) {
          try { port.postMessage({ success: false, error: err && err.message ? err.message : "Crawl failed" }); } catch (_) { }
        }
      });
    });
  });
}
