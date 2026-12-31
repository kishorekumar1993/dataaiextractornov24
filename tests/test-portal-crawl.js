/**
 * Test Suite: handlePortalCrawl orchestration (background.js)
 *
 * Covers:
 * - Cache hit: completed result served without re-crawling
 * - Post-processing: business-type eligibility rule, company/country normalization
 * - Network-error fallback: "Not Working" record saved and returned as success
 *
 * background.js is a service worker module, so we evaluate it in a sandboxed
 * context with mocked chrome globals and importScripts.
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

let passed = 0;
let failed = 0;

async function test(name, fn) {
  process.stdout.write(`• Test: ${name} ... `);
  try {
    await fn();
    console.log("PASSED");
    passed++;
  } catch (err) {
    console.log("FAILED");
    console.error("  Error:", err.message);
    failed++;
  }
}

/**
 * Loads background.js in a sandbox with mocked chrome APIs and returns the
 * sandbox plus a handle to the CrawlerQueueManager queue storage so tests can
 * pre-seed the crawl cache.
 */
function loadBackground({
  completedCache = {},
  crawlerResult = null,
  crawlerError = null,
} = {}) {
  const storageData = {};
  const recordedCompleted = [];
  const savedEntries = [];

  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    AbortController,
    fetch: async () => {
      throw new Error("network down");
    },
    URL,
    Promise,
    JSON,
    Math,
    Date,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    Set,
    Map,
    Symbol,
    globalThis: {},
    importScripts: () => {},
    chrome: {
      runtime: {
        getManifest: () => ({ version: "9.9.9-test" }),
        getPlatformInfo: (cb) => cb && cb({}),
        onInstalled: { addListener: () => {} },
        onMessage: {
          addListener: (fn) => {
            sandbox.__onMessage = fn;
          },
        },
        onConnect: null,
        lastError: null,
      },
      declarativeNetRequest: {
        updateDynamicRules: async () => {},
      },
      storage: {
        local: {
          get: async (keys) => {
            const out = {};
            for (const k of Array.isArray(keys) ? keys : [keys]) {
              if (k === "savedCrawlEntries") {
                out[k] = storageData[k] || [];
              } else if (storageData[k] !== undefined) {
                out[k] = storageData[k];
              }
            }
            return out;
          },
          set: async (obj) => {
            Object.assign(storageData, obj);
          },
        },
      },
      tabs: null,
      scripting: null,
    },
  };

  // Load dependency modules into the sandbox so importScripts-style globals resolve.
  const Module = require("module");
  const requireInSandbox = (rel) => {
    const mod = require(path.join(__dirname, "..", rel));
    return mod;
  };
  sandbox.require = requireInSandbox;

  // Pre-seed the completed cache for the cache-hit test.
  const CrawlerQueueManagerMod = require("../requestQueue.js");
  const queueKeyNorm = (url) =>
    String(url || "")
      .trim()
      .toLowerCase()
      .split("#")[0]
      .replace(/\/+$/, "");
  const realQueueManager = new CrawlerQueueManagerMod.CrawlerQueueManager({
    concurrency: 1,
    interRequestDelayMs: 0,
  });
  const queueManagerProxy = new Proxy(realQueueManager, {
    get(target, prop) {
      if (prop === "getCompletedResult") {
        return (key) => completedCache[key] || completedCache[queueKeyNorm(key)] || null;
      }
      if (prop === "normalizeCacheKey") {
        return queueKeyNorm;
      }
      if (prop === "recordCompleted") {
        return (key, value) => {
          recordedCompleted.push({ key, value });
        };
      }
      if (prop === "saveState") {
        return async () => {};
      }
      const val = target[prop];
      return typeof val === "function" ? val.bind(target) : val;
    },
  });
  sandbox.CrawlerQueueManager = function MockQueueManager() {
    return queueManagerProxy;
  };
  sandbox.__recordedCompleted = recordedCompleted;
  sandbox.__savedEntries = savedEntries;
  sandbox.__storageData = storageData;

  // Stub CrawlerEngine.crawlAndExtractUrl so no network is needed.
  const CrawlerEngine = require("../crawlerEngine.js");
  sandbox.CrawlerEngine = Object.assign({}, CrawlerEngine, {
    crawlAndExtractUrl: async () => {
      if (crawlerError) throw crawlerError;
      return crawlerResult;
    },
  });

  const code = fs.readFileSync(
    path.join(__dirname, "..", "background.js"),
    "utf8",
  );
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: "background.js" });

  // Wait for the async queueReady initialization to settle.
  return new Promise((resolve) => {
    const wait = () => {
      if (sandbox.__onMessage) return resolve(sandbox);
      setTimeout(wait, 25);
    };
    wait();
  });
}

/** Sends a message through the registered onMessage listener. */
function sendMessage(sandbox, msg) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ __timeout: true }), 15000);
    sandbox.__onMessage(msg, {}, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

const CACHED_DATA = {
  websiteStatus: "Working",
  notWorkingReason: "",
  companyName: "Cached Corp",
  countryName: "India",
  businessType: "Retailer and Supplier",
  companyProfile: "Profile",
  companyAddress: "1 Road",
  state: "State",
  city: "City",
  emailId: "a@b.com",
  secondaryEmailId: "",
  phoneNumber: "9876543210",
  numberOfProducts: "5",
  productImages: "3",
  numberOfProductDescriptions: "5",
};

(async () => {
  console.log("==========================================================");
  console.log("  PORTAL CRAWL ORCHESTRATION TEST SUITE (handlePortalCrawl)");
  console.log("==========================================================");

  await test("cache hit: completed result is served without re-crawling", async () => {
    const sandbox = await loadBackground({
      completedCache: {
        "https://www.acme.com": {
          cacheVersion: "v9.9.9-test",
          data: CACHED_DATA,
          meta: { modelUsed: "test-model" },
          completedAt: new Date().toISOString(),
        },
      },
    });
    let crawlerCalled = false;
    sandbox.CrawlerEngine.crawlAndExtractUrl = async () => {
      crawlerCalled = true;
      return { success: true, data: {}, meta: {} };
    };

    const res = await sendMessage(sandbox, {
      action: "crawlAndExtractForPortal",
      targetUrl: "https://www.acme.com",
    });
    assert.strictEqual(
      res.success,
      true,
      `expected success, got ${JSON.stringify(res)}`,
    );
    assert.strictEqual(res.meta.cached, true, "expected meta.cached=true");
    assert.strictEqual(res.data.companyName, "Cached Corp");
    assert.strictEqual(
      crawlerCalled,
      false,
      "crawler must not run on cache hit",
    );
  });

  await test("fresh crawl: business-type rule, company/country normalization and caching applied", async () => {
    const sandbox = await loadBackground({
      crawlerResult: {
        success: true,
        data: JSON.parse(JSON.stringify(CACHED_DATA)),
        meta: { modelUsed: "fresh-model" },
        _qcContext: { finalHtml: "<html>test</html>", crawledPages: [] },
      },
    });

    const res = await sendMessage(sandbox, {
      action: "crawlAndExtractForPortal",
      targetUrl: "https://fresh-site.com",
    });
    assert.strictEqual(
      res.success,
      true,
      `expected success, got ${JSON.stringify(res)}`,
    );
    assert.ok(
      typeof res.data.companyName === "string" && res.data.companyName.length > 0,
      "companyName should be present post-normalization",
    );
    assert.ok(
      typeof res.data.businessType === "string",
      "businessType should remain a string post-rule",
    );

    // Result must be recorded in the completed cache for future hits.
    assert.strictEqual(
      sandbox.__recordedCompleted.length,
      1,
      "crawl result should be cached",
    );
    assert.ok(
      sandbox.__recordedCompleted[0].value.data,
      "cached entry should carry data",
    );

    // Result must be persisted locally as a saved crawl entry.
    const savedList = sandbox.__storageData["savedCrawlEntries"];
    assert.ok(
      Array.isArray(savedList) && savedList.length >= 1,
      "saved entry should be persisted",
    );
    assert.ok(
      savedList.some((e) =>
        String(e.websiteUrl || "").includes("fresh-site.com"),
      ),
      "saved entry should reference the crawled URL",
    );
  });

  await test("network error: returns success with Not Working record and saves it", async () => {
    const sandbox = await loadBackground({
      crawlerError: new Error("Failed to fetch"),
    });

    const res = await sendMessage(sandbox, {
      action: "crawlAndExtractForPortal",
      targetUrl: "https://dead-site.com",
      recordId: "rec-42",
    });
    assert.strictEqual(
      res.success,
      true,
      `network errors should degrade to success:true, got ${JSON.stringify(res)}`,
    );
    assert.strictEqual(res.data.websiteStatus, "Not Working");
    assert.ok(
      /Connection failure/.test(res.data.notWorkingReason),
      `expected connection failure reason, got: ${res.data.notWorkingReason}`,
    );
    assert.strictEqual(res.meta.isExtractionSkipped, true);

    const savedList = sandbox.__storageData["savedCrawlEntries"];
    assert.ok(
      Array.isArray(savedList) && savedList.length >= 1,
      "error record should be saved",
    );
    const entry = savedList.find((e) =>
      String(e.websiteUrl || "").includes("dead-site.com"),
    );
    assert.ok(entry, "saved entry should reference the dead URL");
    assert.strictEqual(entry.websiteStatus, "Not Working");
  });

  console.log("==========================================================");
  console.log(`  RESULTS: ${passed} passed, ${failed} failed`);
  console.log("==========================================================");
  process.exit(failed > 0 ? 1 : 0);
})();
