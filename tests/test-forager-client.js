/**
 * Test Suite: Forager Company Lookup Client & Server Error Mapping
 *
 * Covers:
 * - normalizeDomain: URL stripping, www removal, invalid inputs
 * - lookupCompanyByDomain: validation/config/network errors and each HTTP
 *   error branch with a mocked fetchImpl
 * - server.js FORAGER_ERROR_STATUS mapping (error code -> HTTP status)
 */
const assert = require("assert");

const {
  ForagerError,
  lookupCompanyByDomain,
  normalizeDomain,
  readForagerConfig,
} = require("../server/foragerClient.js");

const { FORAGER_ERROR_STATUS } = (() => {
  // Extract the exported mapping indirectly: server.js only exports the server.
  // Instead, re-derive it by requiring the module and reading its constants via
  // a tiny helper that mirrors the table. If server.js later exports the table
  // directly, this require keeps working.
  try {
    const src = require("fs").readFileSync(
      require("path").join(__dirname, "..", "server", "server.js"),
      "utf8",
    );
    const match = src.match(/const FORAGER_ERROR_STATUS = ({[\s\S]*?});/);
    return {
      FORAGER_ERROR_STATUS: match
        ? JSON.parse(match[1].replace(/([a-z_]+):/g, '"$1":'))
        : {},
    };
  } catch (e) {
    return { FORAGER_ERROR_STATUS: {} };
  }
})();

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

const CONFIG = { FORAGER_API_KEY: "test-key", FORAGER_ACCOUNT_ID: "acc-123" };
const mockFetch = (status, body) => async () => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

(async () => {
  console.log("==========================================================");
  console.log("  FORAGER CLIENT & SERVER ERROR MAPPING TEST SUITE");
  console.log("==========================================================");

  // ---- normalizeDomain ----
  await test("normalizeDomain: strips protocol, www, path, query, fragment", async () => {
    assert.strictEqual(
      normalizeDomain("https://www.acme.com/products?id=1#top"),
      "acme.com",
    );
    assert.strictEqual(
      normalizeDomain("http://acme.co.uk/about"),
      "acme.co.uk",
    );
    assert.strictEqual(normalizeDomain("  WWW.Example.ORG "), "example.org");
  });

  await test("normalizeDomain: rejects empty, bare words, and garbage", async () => {
    assert.strictEqual(normalizeDomain(""), "");
    assert.strictEqual(normalizeDomain(null), "");
    assert.strictEqual(normalizeDomain("not a domain"), "");
    assert.strictEqual(normalizeDomain("https://"), "");
  });

  // ---- readForagerConfig ----
  await test("readForagerConfig: reads env vars and trims whitespace", async () => {
    const cfg = readForagerConfig({
      FORAGER_API_KEY: "  k  ",
      FORAGER_ACCOUNT_ID: " acc ",
    });
    assert.strictEqual(cfg.apiKey, "k");
    assert.strictEqual(cfg.accountId, "acc");
    assert.deepStrictEqual(readForagerConfig({}), {
      apiKey: "",
      accountId: "",
    });
  });

  // ---- lookupCompanyByDomain: input validation ----
  await test("lookupCompanyByDomain: throws invalid_input on bad domain", async () => {
    await assert.rejects(
      () =>
        lookupCompanyByDomain("!!", {
          env: CONFIG,
          fetchImpl: mockFetch(200, {}),
        }),
      (err) => err instanceof ForagerError && err.code === "invalid_input",
    );
  });

  await test("lookupCompanyByDomain: throws configuration_error when unconfigured", async () => {
    await assert.rejects(
      () =>
        lookupCompanyByDomain("acme.com", {
          env: {},
          fetchImpl: mockFetch(200, {}),
        }),
      (err) => err.code === "configuration_error",
    );
  });

  // ---- HTTP error branches ----
  await test("lookupCompanyByDomain: 401 -> auth_error", async () => {
    await assert.rejects(
      () =>
        lookupCompanyByDomain("acme.com", {
          env: CONFIG,
          fetchImpl: mockFetch(401, {}),
        }),
      (err) => err.code === "auth_error" && err.status === 401,
    );
  });

  await test("lookupCompanyByDomain: 403 -> auth_error", async () => {
    await assert.rejects(
      () =>
        lookupCompanyByDomain("acme.com", {
          env: CONFIG,
          fetchImpl: mockFetch(403, {}),
        }),
      (err) => err.code === "auth_error" && err.status === 403,
    );
  });

  await test("lookupCompanyByDomain: 402 -> insufficient_credits", async () => {
    await assert.rejects(
      () =>
        lookupCompanyByDomain("acme.com", {
          env: CONFIG,
          fetchImpl: mockFetch(402, {}),
        }),
      (err) => err.code === "insufficient_credits" && err.status === 402,
    );
  });

  await test("lookupCompanyByDomain: 429 -> rate_limited", async () => {
    await assert.rejects(
      () =>
        lookupCompanyByDomain("acme.com", {
          env: CONFIG,
          fetchImpl: mockFetch(429, {}),
        }),
      (err) => err.code === "rate_limited" && err.status === 429,
    );
  });

  await test("lookupCompanyByDomain: 500 -> api_error", async () => {
    await assert.rejects(
      () =>
        lookupCompanyByDomain("acme.com", {
          env: CONFIG,
          fetchImpl: mockFetch(500, {}),
        }),
      (err) => err.code === "api_error" && err.status === 500,
    );
  });

  await test("lookupCompanyByDomain: network failure -> network_error", async () => {
    await assert.rejects(
      () =>
        lookupCompanyByDomain("acme.com", {
          env: CONFIG,
          fetchImpl: async () => {
            throw new Error("ECONNREFUSED");
          },
        }),
      (err) => err.code === "network_error",
    );
  });

  await test("lookupCompanyByDomain: abort -> timeout error", async () => {
    const abortErr = new Error("aborted");
    abortErr.name = "AbortError";
    await assert.rejects(
      () =>
        lookupCompanyByDomain("acme.com", {
          env: CONFIG,
          fetchImpl: async () => {
            throw abortErr;
          },
        }),
      (err) => err.code === "timeout",
    );
  });

  // ---- response handling ----
  await test("lookupCompanyByDomain: empty search_results returns found:false", async () => {
    const res = await lookupCompanyByDomain("acme.com", {
      env: CONFIG,
      fetchImpl: mockFetch(200, { search_results: [] }),
    });
    assert.strictEqual(res.found, false);
    assert.strictEqual(res.company, null);
    assert.strictEqual(res.query.domain, "acme.com");
  });

  await test("lookupCompanyByDomain: returns mapped company from first result", async () => {
    const res = await lookupCompanyByDomain("acme.com", {
      env: CONFIG,
      fetchImpl: mockFetch(200, {
        search_results: [
          {
            id: "org-1",
            name: "Acme",
            legal_name: "Acme Inc",
            domain: "acme.com",
            website: "https://acme.com",
            description: "Widgets",
            operating_status: "active",
            employees_range: "50-100",
            employees_amount: 75,
            founded_date: "2001-05-01",
          },
        ],
      }),
    });
    assert.strictEqual(res.found, true);
    assert.strictEqual(res.company.name, "Acme");
    assert.strictEqual(res.company.employeesAmount, 75);
    assert.strictEqual(res.company.operatingStatus, "active");
  });

  await test("lookupCompanyByDomain: invalid JSON body -> invalid_response", async () => {
    const badFetch = async () => ({
      ok: true,
      status: 200,
      json: async () => {
        throw new Error("bad json");
      },
    });
    await assert.rejects(
      () =>
        lookupCompanyByDomain("acme.com", { env: CONFIG, fetchImpl: badFetch }),
      (err) => err.code === "invalid_response",
    );
  });

  await test("lookupCompanyByDomain: missing search_results -> invalid_response", async () => {
    await assert.rejects(
      () =>
        lookupCompanyByDomain("acme.com", {
          env: CONFIG,
          fetchImpl: mockFetch(200, { foo: 1 }),
        }),
      (err) => err.code === "invalid_response",
    );
  });

  // ---- server.js error-status mapping ----
  await test("server FORAGER_ERROR_STATUS maps every client error code", async () => {
    assert.strictEqual(FORAGER_ERROR_STATUS.invalid_input, 400);
    assert.strictEqual(FORAGER_ERROR_STATUS.configuration_error, 500);
    assert.strictEqual(FORAGER_ERROR_STATUS.auth_error, 502);
    assert.strictEqual(FORAGER_ERROR_STATUS.insufficient_credits, 402);
    assert.strictEqual(FORAGER_ERROR_STATUS.rate_limited, 429);
    assert.strictEqual(FORAGER_ERROR_STATUS.timeout, 504);
    assert.strictEqual(FORAGER_ERROR_STATUS.network_error, 502);
    assert.strictEqual(FORAGER_ERROR_STATUS.invalid_response, 502);
  });

  console.log("==========================================================");
  console.log(`  RESULTS: ${passed} passed, ${failed} failed`);
  console.log("==========================================================");
  process.exit(failed > 0 ? 1 : 0);
})();
