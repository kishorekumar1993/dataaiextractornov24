/**
 * Test Suite: Server-side Forager company lookup (mocked, no live calls)
 */
const assert = require("assert");
const {
  FORAGER_API_BASE,
  ForagerError,
  lookupCompanyByDomain,
  normalizeDomain
} = require("../server/foragerClient.js");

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

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  };
}

const TEST_KEY = "test-forager-key-not-real";

(async () => {
  console.log("==========================================================");
  console.log("  FORAGER SERVER-SIDE LOOKUP TEST SUITE (MOCKED)");
  console.log("==========================================================");

  await test("normalizeDomain accepts bare domains and URLs", async () => {
    assert.strictEqual(normalizeDomain("https://www.Acme.com/about?x=1"), "acme.com");
    assert.strictEqual(normalizeDomain(" acme.com/ "), "acme.com");
    assert.strictEqual(normalizeDomain("not a domain"), "");
  });

  await test("Lookup uses official host, account ID path, X-API-KEY header and domains body", async () => {
    let capturedUrl = "";
    let capturedInit = null;
    const result = await lookupCompanyByDomain("acme.com", {
      env: { FORAGER_API_KEY: TEST_KEY, FORAGER_ACCOUNT_ID: "12345" },
      fetchImpl: async (url, init) => {
        capturedUrl = url;
        capturedInit = init;
        return jsonResponse(200, {
          search_results: [{
            id: 7,
            name: "Acme Corp",
            legal_name: "Acme Corporation",
            domain: "acme.com",
            website: "https://acme.com",
            description: "Example company",
            operating_status: "Active",
            employees_range: "11-50",
            employees_amount: 20,
            founded_date: "2001-01-01"
          }],
          total_search_results: 1
        });
      }
    });

    assert.strictEqual(capturedUrl, `${FORAGER_API_BASE}/api/12345/datastorage/organization_search/`);
    assert(capturedUrl.startsWith("https://api-v2.forager.ai/"));
    assert.strictEqual(capturedInit.method, "POST");
    assert.strictEqual(capturedInit.headers["X-API-KEY"], TEST_KEY);
    assert.deepStrictEqual(JSON.parse(capturedInit.body), { domains: ["acme.com"] });
    assert.strictEqual(result.found, true);
    assert.strictEqual(result.company.name, "Acme Corp");
    assert.strictEqual(result.company.domain, "acme.com");
    assert.strictEqual(result.company.employeesAmount, 20);
  });

  await test("Missing record returns found=false without throwing", async () => {
    const result = await lookupCompanyByDomain("no-such-domain.example", {
      env: { FORAGER_API_KEY: TEST_KEY, FORAGER_ACCOUNT_ID: "12345" },
      fetchImpl: async () => jsonResponse(200, { search_results: [], total_search_results: 0 })
    });
    assert.strictEqual(result.found, false);
    assert.strictEqual(result.company, null);
    assert.strictEqual(result.query.domain, "no-such-domain.example");
  });

  await test("Missing configuration throws configuration_error", async () => {
    await assert.rejects(
      () => lookupCompanyByDomain("acme.com", { env: {}, fetchImpl: async () => jsonResponse(200, { search_results: [] }) }),
      (err) => err instanceof ForagerError && err.code === "configuration_error"
    );
  });

  await test("Auth errors 401 and 403 map to auth_error without leaking the key", async () => {
    for (const status of [401, 403]) {
      let sawAuthError = false;
      try {
        await lookupCompanyByDomain("acme.com", {
          env: { FORAGER_API_KEY: TEST_KEY, FORAGER_ACCOUNT_ID: "12345" },
          fetchImpl: async () => jsonResponse(status, { detail: "auth failed" })
        });
      } catch (err) {
        sawAuthError = err instanceof ForagerError && err.code === "auth_error" && err.status === status;
        assert(!err.message.includes(TEST_KEY), "error message must not include the API key");
      }
      assert(sawAuthError, `expected auth_error for HTTP ${status}`);
    }
  });

  await test("Exhausted credits 402 maps to insufficient_credits", async () => {
    await assert.rejects(
      () => lookupCompanyByDomain("acme.com", {
        env: { FORAGER_API_KEY: TEST_KEY, FORAGER_ACCOUNT_ID: "12345" },
        fetchImpl: async () => jsonResponse(402, { detail: "balance too low" })
      }),
      (err) => err instanceof ForagerError && err.code === "insufficient_credits" && err.status === 402
    );
  });

  await test("Timeout aborts the request and maps to timeout", async () => {
    await assert.rejects(
      () => lookupCompanyByDomain("acme.com", {
        env: { FORAGER_API_KEY: TEST_KEY, FORAGER_ACCOUNT_ID: "12345" },
        timeoutMs: 10,
        fetchImpl: (url, init) => new Promise((resolve, reject) => {
          init.signal.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        })
      }),
      (err) => err instanceof ForagerError && err.code === "timeout"
    );
  });

  await test("Invalid JSON response maps to invalid_response", async () => {
    await assert.rejects(
      () => lookupCompanyByDomain("acme.com", {
        env: { FORAGER_API_KEY: TEST_KEY, FORAGER_ACCOUNT_ID: "12345" },
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          json: async () => { throw new SyntaxError("bad json"); }
        })
      }),
      (err) => err instanceof ForagerError && err.code === "invalid_response"
    );
  });

  console.log("==========================================================");
  console.log(`  Results: ${passed} passed, ${failed} failed`);
  console.log("==========================================================");
  process.exit(failed > 0 ? 1 : 0);
})();
