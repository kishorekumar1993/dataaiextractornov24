const test = require("node:test");
const assert = require("node:assert");
const CrawlerEngine = require("../crawlerEngine.js");
const GeminiClient = require("../geminiClient.js");

function makeMockGemini(responseData) {
  let capturedUserPrompt = "";
  const client = {
    ...GeminiClient,
    callGeminiWithRetryAndFallback: async (opts) => {
      capturedUserPrompt = opts.userPrompt || "";
      return GeminiClient.callGeminiWithRetryAndFallback({
        ...opts,
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          statusText: "OK",
          headers: { get: () => null },
          text: async () => JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify({ notWorkingReason: "", ...responseData }) }] }, finishReason: "STOP" }]
          })
        })
      });
    },
    getCapturedPrompt: () => capturedUserPrompt
  };
  return client;
}

function makeHtmlResponse(html, url = "http://example.com") {
  return {
    ok: true,
    status: 200,
    url,
    headers: { get: () => "text/html" },
    text: async () => html
  };
}

test("needsLeadingUnitOrNumberCheck ignores copyright year ranges like 2016-2026", () => {
  const footer = "2016-2026 Website By Sk23design Bingswood Industrial Estate, Whaley Bridge, High Peak";
  assert.strictEqual(CrawlerEngine.needsLeadingUnitOrNumberCheck([footer]), true);

  const numbered = "Unit 11 Bingswood Industrial Estate, Whaley Bridge, High Peak";
  assert.strictEqual(CrawlerEngine.needsLeadingUnitOrNumberCheck([numbered]), false);
});

test("completeLeadingUnitOrNumberFromTexts prepends missing Unit from legal/privacy text with corroboration", () => {
  const base = "Bingswood Industrial Estate, Whaley Bridge, High Peak";
  const privacyText = "Postal address: Unit 11 Bingswood Industrial Estate,Whaley Bridge, High Peak, SK23 7LY";
  assert.strictEqual(
    CrawlerEngine.completeLeadingUnitOrNumberFromTexts(base, [privacyText]),
    "Unit 11 Bingswood Industrial Estate, Whaley Bridge, High Peak"
  );

  const termsText = "Collect goods from Unit 11, Bingswood Industrial Estate, Whaley Bridge High Peak, Cheshire, SK23 7LY";
  assert.strictEqual(
    CrawlerEngine.completeLeadingUnitOrNumberFromTexts(base, [termsText]),
    "Unit 11, Bingswood Industrial Estate, Whaley Bridge, High Peak"
  );

  const unrelatedText = "Unit 99 Bingswood Industrial Estate, Manchester, M1 1AA";
  assert.strictEqual(
    CrawlerEngine.completeLeadingUnitOrNumberFromTexts(base, [unrelatedText]),
    base
  );

  assert.strictEqual(
    CrawlerEngine.completeLeadingUnitOrNumberFromTexts("Unit 11 Bingswood Industrial Estate, Whaley Bridge, High Peak", [privacyText]),
    "Unit 11 Bingswood Industrial Estate, Whaley Bridge, High Peak"
  );

  const greenmechPrivacy = "Address: Entec House, Tomo Industrial Estate, Stowmarket, Suffolk, IP14 5AY";
  assert.strictEqual(
    CrawlerEngine.completeLeadingUnitOrNumberFromTexts("Tomo Industrial Estate, Tomo Road, Stowmarket, Suffolk", [greenmechPrivacy]),
    "Entec House, Tomo Industrial Estate, Tomo Road, Stowmarket, Suffolk"
  );
});

test("crawlAndExtractUrl fetches privacy-policy when contact address lacks Unit/number and completes address", async () => {
  const homeHtml = `<html><body>
    <a href="/contact-us/">Contact Us</a>
    <a href="/about-us/">About Us</a>
    <a href="/company-brochure/">Company Brochure</a>
    <a href="/product-range/">Products</a>
    <a href="/product-range/brakes/">Industrial Brakes</a>
    <a href="/privacy-policy/">Privacy Policy</a>
    <footer>2016-2026 Website By Sk23design Bingswood Industrial Estate, Whaley Bridge, High Peak SK23 7LY</footer>
  </body></html>`;
  const contactHtml = `<html><body>
    <h1>Contact Us</h1>
    <p>Bingswood Industrial Estate, Whaley Bridge, High Peak, SK23 7LY</p>
    <p>Email: website@industrialclutch.com | uk@industrialclutch.com</p>
    <p>Tel: +44 (0) 1663 734627</p>
  </body></html>`;
  const privacyHtml = `<html><body>
    <h1>Privacy Policy</h1>
    <p>Postal address: Unit 11 Bingswood Industrial Estate,Whaley Bridge, High Peak, SK23 7LY</p>
  </body></html>`;

  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    businessType: "Manufacturer",
    countryName: "United Kingdom",
    state: "Not Available",
    city: "Not Available",
    emailId: "website@industrialclutch.com",
    secondaryEmailId: "uk@industrialclutch.com",
    phoneNumber: "1663734627",
    companyAddress: "Bingswood Industrial Estate, Whaley Bridge, High Peak",
    companyName: "Industrial Clutch Parts Limited",
    companyProfile: "Manufacturer of industrial clutches and brakes.",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });

  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.industrialclutch.com/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => {
      if (/privacy-policy/i.test(u)) return makeHtmlResponse(privacyHtml, u);
      if (/contact-us/i.test(u)) return makeHtmlResponse(contactHtml, u);
      return makeHtmlResponse(homeHtml, u);
    }
  });

  assert.ok(res && res.data);
  assert.ok(mockGemini.getCapturedPrompt().includes("LEGAL / PRIVACY / TERMS ADDRESS REFERENCE"));
  assert.ok(mockGemini.getCapturedPrompt().includes("Unit 11"));
  assert.strictEqual(res.data.companyAddress, "Unit 11 Bingswood Industrial Estate, Whaley Bridge, High Peak");
});

test("Chappaqua, New York is State Available and City Not Available", () => {
  const geo = CrawlerEngine.classifyStateAndCityFromAddress("180 Joan Corwin Way, Chappaqua, New York", "United States Of America");
  assert.strictEqual(geo.state, "Available");
  assert.strictEqual(geo.city, "Not Available");
});

test("CompanyNormalizer expands (Pty) Ltd to Proprietary Limited", () => {
  const CompanyNormalizer = require("../companyNormalizer.js");
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Archie Engineering (Pty) Ltd"),
    "Archie Engineering Proprietary Limited"
  );
});
