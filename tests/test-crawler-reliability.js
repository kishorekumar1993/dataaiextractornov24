/**
 * Comprehensive Automated Test Suite for Gemini AI Crawler Reliability
 * Tests all 19 scenarios required by the specification.
 */

const assert = require("assert");
const GeminiClient = require("../geminiClient.js");
const { CrawlerQueueManager } = require("../requestQueue.js");

// Dummy context & system instructions for tests
const mockContext = {
  url: "https://example-steel.com",
  domain: "example-steel.com",
  crawledText: "Zhejiang Jiangnan Steel Structure Co., Ltd. Headquarters: Yashan Rd., Zhapu, Jiaxing City, Zhejiang Prov., China. Phone: +86-573-85127888."
};

const mockPrompt = "Analyze website data";
const mockInstruction = "Extract structured intelligence";

const validExtractedResponse = {
  websiteStatus: "Working",
  notWorkingReason: "",
  businessType: "Manufacturer",
  companyProfile: "Available",
  companyName: "Zhejiang Jiangnan Steel Structure Company, Limited",
  countryName: "China",
  companyAddress: "Yashan Road, Zhapu, Jiaxing City, Zhejiang Province",
  state: "Available",
  city: "Available",
  emailId: "jngg@zjcne.com",
  secondaryEmailId: "",
  phoneNumber: "57385127888",
  numberOfProducts: "3",
  productImages: "3",
  numberOfProductDescriptions: "0"
};

function createMockResponse(status, data, headers = {}) {
  const headerMap = new Map(Object.entries(headers));
  return {
    ok: status >= 200 && status < 300,
    status: status,
    statusText: status === 200 ? "OK" : status === 503 ? "Service Unavailable" : status === 429 ? "Too Many Requests" : "Error",
    headers: {
      get: (h) => headerMap.get(h) || null
    },
    text: async () => typeof data === "string" ? data : JSON.stringify(data)
  };
}

function wrapCandidateJson(obj) {
  return JSON.stringify({
    candidates: [
      {
        content: {
          parts: [{ text: JSON.stringify(obj) }]
        },
        finishReason: "STOP"
      }
    ]
  });
}

async function runTestSuite() {
  console.log("==========================================================");
  console.log("  STARTING CRAWLER RELIABILITY TEST SUITE (19 SCENARIOS)  ");
  console.log("==========================================================\n");

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    process.stdout.write(`• Test: ${name} ... `);
    try {
      await fn();
      console.log(" PASSED");
      passed++;
    } catch (err) {
      console.log(` FAILED: ${err.message}`);
      console.error(err);
      failed++;
    }
  }

  // 1. Gemini API returns 200
  await test("Scenario 1: Gemini API returns 200 (Success)", async () => {
    let callCount = 0;
    const mockFetch = async () => {
      callCount++;
      return createMockResponse(200, wrapCandidateJson(validExtractedResponse));
    };

    const res = await GeminiClient.callGeminiWithRetryAndFallback({
      context: mockContext,
      userPrompt: mockPrompt,
      systemInstruction: mockInstruction,
      apiKey: "test_key",
      fetchImpl: mockFetch
    });

    assert.strictEqual(callCount, 1);
    assert.strictEqual(res.data.companyName, "Zhejiang Jiangnan Steel Structure Company, Limited");
    assert.strictEqual(res.data.countryName, "China");
    assert.strictEqual(res.data.companyAddress, "Yashan Road, Zhapu, Jiaxing City, Zhejiang Province");
    assert.strictEqual(res.meta.retriesUsed, 0);
  });

  // 2. Gemini API returns 503 (Temporary High Demand - retry succeeds)
  await test("Scenario 2: Gemini API returns 503 (Automatic Retry & Backoff)", async () => {
    let callCount = 0;
    const mockFetch = async () => {
      callCount++;
      if (callCount < 3) {
        return createMockResponse(503, {
          error: { message: "This model is currently experiencing high demand. Please try again later." }
        });
      }
      return createMockResponse(200, wrapCandidateJson(validExtractedResponse));
    };

    const res = await GeminiClient.callGeminiWithRetryAndFallback({
      context: mockContext,
      userPrompt: mockPrompt,
      systemInstruction: mockInstruction,
      apiKey: "test_key",
      baseDelayMs: 20, // fast test delay
      maxDelayMs: 50,
      jitterMs: 10,
      fetchImpl: mockFetch
    });

    assert.strictEqual(callCount, 3, "Should have retried twice and succeeded on 3rd attempt");
    assert.strictEqual(res.meta.retriesUsed, 2);
  });

  // 3. Gemini API returns 429 (Rate Limit with Retry-After header)
  await test("Scenario 3: Gemini API returns 429 (Respects Retry-After header)", async () => {
    let callCount = 0;
    const mockFetch = async () => {
      callCount++;
      if (callCount === 1) {
        return createMockResponse(429, { error: { message: "Rate limit exceeded" } }, { "Retry-After": "1" });
      }
      return createMockResponse(200, wrapCandidateJson(validExtractedResponse));
    };

    const res = await GeminiClient.callGeminiWithRetryAndFallback({
      context: mockContext,
      userPrompt: mockPrompt,
      systemInstruction: mockInstruction,
      apiKey: "test_key",
      baseDelayMs: 10,
      maxDelayMs: 50,
      jitterMs: 10,
      fetchImpl: mockFetch
    });

    assert.strictEqual(callCount, 2);
    assert.strictEqual(res.meta.retriesUsed, 1);
  });

  // 4. Gemini API returns 500 (Internal Server Error - retry)
  await test("Scenario 4: Gemini API returns 500 (Server Error Retry)", async () => {
    let callCount = 0;
    const mockFetch = async () => {
      callCount++;
      if (callCount === 1) {
        return createMockResponse(500, { error: { message: "Internal server error" } });
      }
      return createMockResponse(200, wrapCandidateJson(validExtractedResponse));
    };

    const res = await GeminiClient.callGeminiWithRetryAndFallback({
      context: mockContext,
      userPrompt: mockPrompt,
      systemInstruction: mockInstruction,
      apiKey: "test_key",
      baseDelayMs: 10,
      maxDelayMs: 50,
      fetchImpl: mockFetch
    });

    assert.strictEqual(callCount, 2);
    assert.strictEqual(res.data.websiteStatus, "Working");
  });

  // 5. Gemini API returns 400 (Bad Request - Permanent Error, No Retry)
  await test("Scenario 5: Gemini API returns 400 (Permanent Error - No Retry)", async () => {
    let callCount = 0;
    const mockFetch = async () => {
      callCount++;
      return createMockResponse(400, { error: { message: "Invalid argument: malformed payload" } });
    };

    let caught = false;
    try {
      await GeminiClient.callGeminiWithRetryAndFallback({
        context: mockContext,
        userPrompt: mockPrompt,
        systemInstruction: mockInstruction,
        apiKey: "test_key",
        maxRetries: 4,
        fetchImpl: mockFetch
      });
    } catch (e) {
      caught = true;
      assert.strictEqual(callCount, 1, "Must NOT retry a 400 Bad Request error");
      assert.ok(e.isPermanent, "Error must be marked as permanent");
    }
    assert.ok(caught, "Expected 400 error to be thrown");
  });

  // 6. Network connection failure (handled & retried)
  await test("Scenario 6: Network connection failure (Transient Retry)", async () => {
    let callCount = 0;
    const mockFetch = async () => {
      callCount++;
      if (callCount === 1) {
        throw new Error("Failed to fetch: NetworkError");
      }
      return createMockResponse(200, wrapCandidateJson(validExtractedResponse));
    };

    const res = await GeminiClient.callGeminiWithRetryAndFallback({
      context: mockContext,
      userPrompt: mockPrompt,
      systemInstruction: mockInstruction,
      apiKey: "test_key",
      baseDelayMs: 10,
      maxDelayMs: 50,
      fetchImpl: mockFetch
    });

    assert.strictEqual(callCount, 2);
    assert.strictEqual(res.meta.retriesUsed, 1);
  });

  // 7. Request timeout (AbortController triggered)
  await test("Scenario 7: Request timeout (Abort handling)", async () => {
    let callCount = 0;
    const mockFetch = async () => {
      callCount++;
      if (callCount === 1) {
        const abortErr = new Error("The operation was aborted");
        abortErr.name = "AbortError";
        throw abortErr;
      }
      return createMockResponse(200, wrapCandidateJson(validExtractedResponse));
    };

    const res = await GeminiClient.callGeminiWithRetryAndFallback({
      context: mockContext,
      userPrompt: mockPrompt,
      systemInstruction: mockInstruction,
      apiKey: "test_key",
      baseDelayMs: 10,
      maxDelayMs: 50,
      timeoutMs: 100,
      fetchImpl: mockFetch
    });

    assert.strictEqual(callCount, 2);
    assert.strictEqual(res.meta.retriesUsed, 1);
  });

  // 8. Empty AI response rejected
  await test("Scenario 8: Empty AI response rejection", async () => {
    const mockFetch = async () => {
      return createMockResponse(200, "");
    };

    let caught = false;
    try {
      await GeminiClient.callGeminiWithRetryAndFallback({
        context: mockContext,
        userPrompt: mockPrompt,
        systemInstruction: mockInstruction,
        apiKey: "test_key",
        maxRetries: 0,
        fetchImpl: mockFetch
      });
    } catch (e) {
      caught = true;
      assert.ok(e.message.includes("Empty response"));
    }
    assert.ok(caught);
  });

  // 9. Invalid JSON response rejected
  await test("Scenario 9: Invalid JSON response rejection", async () => {
    const mockFetch = async () => {
      return createMockResponse(200, JSON.stringify({
        candidates: [{ content: { parts: [{ text: "This is plain text, not JSON." }] }, finishReason: "STOP" }]
      }));
    };

    let caught = false;
    try {
      await GeminiClient.callGeminiWithRetryAndFallback({
        context: mockContext,
        userPrompt: mockPrompt,
        systemInstruction: mockInstruction,
        apiKey: "test_key",
        maxRetries: 0,
        fetchImpl: mockFetch
      });
    } catch (e) {
      caught = true;
      assert.ok(e.message.includes("malformed JSON"));
    }
    assert.ok(caught);
  });

  // 10. Truncated AI response detected
  await test("Scenario 10: Truncated AI response detected", async () => {
    const mockFetch = async () => {
      return createMockResponse(200, JSON.stringify({
        candidates: [{ content: { parts: [{ text: '{"websiteStatus": "Working", "companyName": "Incomplete' }] }, finishReason: "MAX_TOKENS" }]
      }));
    };

    let caught = false;
    try {
      await GeminiClient.callGeminiWithRetryAndFallback({
        context: mockContext,
        userPrompt: mockPrompt,
        systemInstruction: mockInstruction,
        apiKey: "test_key",
        maxRetries: 0,
        fetchImpl: mockFetch
      });
    } catch (e) {
      caught = true;
      assert.ok(e.message.includes("truncated due to output token limit"));
    }
    assert.ok(caught);
  });

  // 11. Primary model failure (503s) -> Secondary model succeeds (Fallback)
  await test("Scenario 11: Primary model 503s -> Secondary Model Fallback Success", async () => {
    let attemptedModels = [];
    const mockFetch = async (url) => {
      const model = url.split("models/")[1].split(":")[0];
      attemptedModels.push(model);
      if (model === "gemini-3.5-flash-lite") {
        return createMockResponse(503, { error: { message: "Primary model overloaded" } });
      }
      return createMockResponse(200, wrapCandidateJson(validExtractedResponse));
    };

    const res = await GeminiClient.callGeminiWithRetryAndFallback({
      context: mockContext,
      userPrompt: mockPrompt,
      systemInstruction: mockInstruction,
      apiKey: "test_key",
      primaryModel: "gemini-3.5-flash-lite",
      fallbackModel: "gemini-3.1-flash-lite",
      maxRetries: 1, // 1 retry on primary, then fallback
      baseDelayMs: 10,
      maxDelayMs: 30,
      fetchImpl: mockFetch
    });

    assert.strictEqual(res.meta.modelUsed, "gemini-3.1-flash-lite");
    assert.strictEqual(res.meta.isFallback, true);
    assert.ok(attemptedModels.includes("gemini-3.5-flash-lite"));
    assert.ok(attemptedModels.includes("gemini-3.1-flash-lite"));
  });

  // 12. Both models fail -> Recorded in Failed Queue (no crash)
  await test("Scenario 12: Both models fail -> Recorded in Failed Queue", async () => {
    const mockFetch = async () => {
      return createMockResponse(503, { error: { message: "Total global outage" } });
    };

    const mockClient = {
      callGeminiWithRetryAndFallback: async () => {
        throw new Error("Both models exhausted retries");
      }
    };

    const queue = new CrawlerQueueManager({ concurrency: 1, geminiClient: mockClient });
    await queue.enqueue({
      url: "https://fail-test.com",
      context: mockContext,
      userPrompt: mockPrompt,
      systemInstruction: mockInstruction
    });

    // Wait for queue processing to settle
    await new Promise(r => setTimeout(r, 50));

    const status = queue.getStatus();
    assert.strictEqual(status.failedCount, 1);
    assert.strictEqual(queue.failedQueue[0].url, "https://fail-test.com");
    assert.strictEqual(status.completedCount, 0);
  });

  // 13. Queue deduplication (no duplicate requests for same URL)
  await test("Scenario 13: Queue deduplication (prevents duplicate requests)", async () => {
    const mockClient = {
      callGeminiWithRetryAndFallback: async () => {
        await new Promise(r => setTimeout(r, 60));
        return { data: validExtractedResponse, meta: { modelUsed: "gemini-3.5-flash-lite" } };
      }
    };

    const queue = new CrawlerQueueManager({ concurrency: 1, geminiClient: mockClient });
    const res1 = await queue.enqueue({ url: "https://unique-site.com", context: mockContext });
    const res2 = await queue.enqueue({ url: "https://unique-site.com", context: mockContext }); // Duplicate!

    assert.strictEqual(res1.enqueued, true);
    assert.strictEqual(res2.enqueued, false);
    assert.ok(res2.reason.includes("already in queue"));
  });

  // 14. Concurrency control and inter-request delay enforcement
  await test("Scenario 14: Concurrency control & inter-request delay", async () => {
    let activeWorkers = 0;
    let maxObservedWorkers = 0;

    const mockClient = {
      callGeminiWithRetryAndFallback: async () => {
        activeWorkers++;
        maxObservedWorkers = Math.max(maxObservedWorkers, activeWorkers);
        await new Promise(r => setTimeout(r, 30));
        activeWorkers--;
        return { data: validExtractedResponse, meta: { modelUsed: "gemini-3.5-flash-lite" } };
      }
    };

    const queue = new CrawlerQueueManager({
      concurrency: 1,
      interRequestDelayMs: 20,
      geminiClient: mockClient
    });

    await queue.enqueue({ url: "https://site-a.com", context: mockContext });
    await queue.enqueue({ url: "https://site-b.com", context: mockContext });
    await queue.enqueue({ url: "https://site-c.com", context: mockContext });

    await new Promise(r => setTimeout(r, 250));

    assert.strictEqual(maxObservedWorkers, 1, "Concurrency must remain strictly at 1");
    assert.strictEqual(queue.getStatus().completedCount, 3);
  });

  // 15. Schema & QC validation preservation
  await test("Scenario 15: Schema & QC validation preservation (State, City, Phone)", async () => {
    const testRawResponse = {
      ...validExtractedResponse,
      state: "available", // lower case
      city: "available", // lower case
      phoneNumber: "+86 573-85127888", // uncleaned international phone
    };

    const validated = GeminiClient.validateExtractedJson(testRawResponse);
    assert.strictEqual(validated.state, "Available");
    assert.strictEqual(validated.city, "Available");
    assert.strictEqual(validated.phoneNumber, "57385127888", "Country code and symbols must be stripped");

    // Test non-available state
    const testNonAvail = { ...validExtractedResponse, state: "California", city: "Los Angeles", phoneNumber: "1800123456" };
    const validated2 = GeminiClient.validateExtractedJson(testNonAvail);
    assert.strictEqual(validated2.state, "Not Available");
    assert.strictEqual(validated2.city, "Not Available");
    assert.strictEqual(validated2.phoneNumber, "", "Toll-free numbers must be rejected to empty string");
  });

  // 16. Secondary Phone Fallback when primary is toll-free or Not Available
  await test("Scenario 16: Secondary Phone Fallback when primary phone is toll-free (ionthis.com)", async () => {
    const testTollFreePrimary = {
      ...validExtractedResponse,
      phoneNumber: "1-800-276-2792", // primary main phone is toll-free
      countryName: "United States Of America"
    };

    const contextWithSecondary = {
      detectedPhones: ["1-800-276-2792", "+1-832-955-1531", "+1 713 983 8528"]
    };

    const validated = GeminiClient.validateExtractedJson(testTollFreePrimary, contextWithSecondary);
    assert.strictEqual(validated.phoneNumber, "8329551531", "Secondary non-toll-free phone must be taken");

    // Also test when primary was 'Not Available'
    const testNotAvailable = {
      ...validExtractedResponse,
      phoneNumber: "Not Available",
      countryName: "United States Of America"
    };
    const validated2 = GeminiClient.validateExtractedJson(testNotAvailable, contextWithSecondary);
    assert.strictEqual(validated2.phoneNumber, "8329551531", "When primary is Not Available, secondary must be taken");
  });

  // 16. Secondary Phone Fallback from detectedPhones when primary is toll-free or Not Available
  await test("Scenario 17: Secondary Phone Fallback from detectedPhones (Toll-Free handling like ionthis.com)", async () => {
    const contextWithSecondary = {
      detectedPhones: [
        "1-800-276-2792", // primary toll-free
        "+1-832-955-1531", // secondary local phone
        "+1 713 983 8528"
      ]
    };

    const aiResponseWithTollFree = {
      ...validExtractedResponse,
      countryName: "United States Of America",
      phoneNumber: "1-800-276-2792"
    };

    const validated = GeminiClient.validateExtractedJson(aiResponseWithTollFree, contextWithSecondary);
    assert.strictEqual(validated.phoneNumber, "8329551531", "Toll-free primary phone must fallback to secondary local phone");

    // Also test when AI returns "Not Available"
    const aiResponseNotAvail = {
      ...validExtractedResponse,
      countryName: "United States Of America",
      phoneNumber: "Not Available"
    };
    const validatedNotAvail = GeminiClient.validateExtractedJson(aiResponseNotAvail, contextWithSecondary);
    assert.strictEqual(validatedNotAvail.phoneNumber, "8329551531", "'Not Available' must trigger secondary fallback");
  });

  // 17. Global multi-country phone sanitization & validation
  await test("Scenario 18: Global multi-country phone validation (India 91xxx, UK, AU, SG, TW, US, dummy rejection)", async () => {
    // India: 10-digit local starting with 91 must NOT strip 91; +91 / 12-digit MUST strip 91
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("91234-56789", "India"), "9123456789");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+91 91234 56789", "India"), "9123456789");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("1800-123-4567", "India"), "");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("1850-123-456", "Ireland"), "");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("1890 123 456", "Ireland"), "");
    // UK / Wales / England: +44 (0) stripped cleanly
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+44 (0) 1422 310800", "United Kingdom"), "1422310800");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("0044 20 7946 0958", "United Kingdom"), "2079460958");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("01873 852742", "Wales"), "1873852742");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("0800 123 4567", "England"), "");
    // Australia: 1300 kept, 1800 toll-free rejected, +61 (0) stripped
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("1300 123 456", "Australia"), "1300123456");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("1800 123 456", "Australia"), "");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+61 8 9410 1234", "Australia"), "894101234");
    // Singapore: 8-digit starting with 65 preserved; +65 stripped
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("6543 2100", "Singapore"), "65432100");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+65 6543 2100", "Singapore"), "65432100");
    // Taiwan & US/Canada
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+886-4-2350-2188", "Taiwan"), "423502188");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+1 (630) 860-4210", "United States Of America"), "6308604210");
    // Remaining ALLOWED_COUNTRIES: South Africa, New Zealand, Ireland, Thailand, Hong Kong, Pakistan, UAE, Kenya, China
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+27 11 555 0123", "South Africa"), "115550123");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+64 9 555 0123", "New Zealand"), "95550123");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+353 1 555 0123", "Ireland"), "15550123");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+66 2 555 0123", "Thailand"), "25550123");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+852 2555 0123", "Hong Kong"), "25550123");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+92 21 3555 0123", "Pakistan"), "2135550123");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+971 4 555 0123", "United Arab Emirates"), "45550123");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+254 20 555 0123", "Kenya"), "205550123");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+86 130 5006 2025", "China"), "13050062025");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("13231570677", "China"), "13231570677");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+86-13231570677", "China"), "13231570677");
    // Dummy / repeated / concatenated (>13 digits) rejected
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("00000000", "United Kingdom"), "");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("1234567890", "United States Of America"), "");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("63086042106308604211", "United States Of America"), "");
    assert.strictEqual(GeminiClient.normalizeCountryName("IND"), "India");
    assert.strictEqual(GeminiClient.normalizeCountryName("BHARAT"), "India");
    assert.strictEqual(GeminiClient.normalizeCountryName("Republic Of India"), "India");
  });

  // Scenario 18: Chinese mobile preservation without country, sequential placeholders, prose-prefixed JSON, empty detectedEmails, and proxy retry
  await test("Scenario 19: Chinese 11-digit mobile, 9-digit placeholder, prose JSON, empty detectedEmails, and proxy retry", async () => {
    // 1. 11-digit Chinese mobile preserved when country is unknown; US 1+10 still strips 1 when country is US
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("13912345678", ""), "13912345678");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("18612345678", ""), "18612345678");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("13125550199", "United States Of America"), "3125550199");

    // 2. 8/9-digit sequential placeholders rejected
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("123456789", ""), "");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("12345678", ""), "");

    // 3. Prose-prefixed JSON & empty detectedEmails array
    const sampleJson = JSON.stringify({
      websiteStatus: "Working",
      notWorkingReason: "",
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Acme Manufacturing",
      countryName: "United States Of America",
      companyAddress: "100 Main Street, Chicago, Illinois",
      state: "Available",
      city: "Available",
      emailId: "info@acme-test.com",
      secondaryEmailId: "",
      phoneNumber: "3125550199",
      numberOfProducts: "3",
      productImages: "3",
      numberOfProductDescriptions: "3"
    });
    const proseRes = await GeminiClient.callGeminiWithRetryAndFallback({
      apiKey: "test",
      context: { url: "https://acme-test.com", detectedEmails: [], crawledText: "" },
      userPrompt: "test",
      systemInstruction: "test",
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        statusText: "OK",
        headers: { get: () => null },
        text: async () => JSON.stringify({
          candidates: [{ content: { parts: [{ text: `Here is the extracted data:\n${sampleJson}` }] }, finishReason: "STOP" }]
        })
      })
    });
    assert.strictEqual(proseRes.data.emailId, "info@acme-test.com");

    // 4. Backend proxy retries on transient 503
    let proxyCalls = 0;
    const proxyRes = await GeminiClient.callGeminiWithRetryAndFallback({
      backendProxyUrl: "https://proxy.example.com/extract",
      maxRetries: 2,
      baseDelayMs: 10,
      maxDelayMs: 20,
      jitterMs: 5,
      context: { url: "https://acme-proxy.com" },
      userPrompt: "test",
      systemInstruction: "test",
      fetchImpl: async () => {
        proxyCalls++;
        if (proxyCalls === 1) {
          return { ok: false, status: 503, statusText: "Service Unavailable", headers: { get: () => null }, text: async () => "Temporarily overloaded" };
        }
        return {
          ok: true,
          status: 200,
          statusText: "OK",
          headers: { get: () => null },
          json: async () => ({ success: true, data: JSON.parse(sampleJson) })
        };
      }
    });
    assert.strictEqual(proxyCalls, 2);
    assert.strictEqual(proxyRes.data.companyName, "Acme Manufacturing");
  });

  console.log("\n==========================================================");
  console.log(`  TEST RESULTS: ${passed} PASSED, ${failed} FAILED (TOTAL ${passed + failed})`);
  console.log("==========================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch(err => {
  console.error("Test runner error:", err);
  process.exit(1);
});
