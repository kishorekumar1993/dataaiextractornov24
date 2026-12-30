const test = require("node:test");
const assert = require("node:assert");
const CrawlerEngine = require("../crawlerEngine.js");
const GeminiClient = require("../geminiClient.js");

function makeMockGemini(responseData) {
  return {
    ...GeminiClient,
    callGeminiWithRetryAndFallback: async (opts) => GeminiClient.callGeminiWithRetryAndFallback({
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
    })
  };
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

test("UK & Wales: Address with Wales and UK available -> countryName is 'Wales'", async () => {
  const html = `<html><body>
    <h1>Welsh Manufacturing Ltd</h1>
    <a href="/contact">Contact</a>
    <p>Unit 4, Bridgend Industrial Estate, Bridgend, South Wales, UK CF31 3TY</p>
  </body></html>`;

  const res = await CrawlerEngine.crawlAndExtractUrl("https://www.welshmfg.co.uk/", {
    apiKey: "test",
    fetchFn: async (u) => makeHtmlResponse(html, u),
    geminiClient: makeMockGemini({
      websiteStatus: "Working",
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Welsh Manufacturing Limited",
      countryName: "United Kingdom",
      companyAddress: "Unit 4, Bridgend Industrial Estate, Bridgend, South Wales, UK",
      state: "Not Available",
      city: "Available",
      emailId: "sales@welshmfg.co.uk",
      secondaryEmailId: "",
      phoneNumber: "01656 123456",
      numberOfProducts: "3",
      productImages: "3",
      numberOfProductDescriptions: "3"
    })
  });

  assert.strictEqual(res.data.countryName, "Wales", "When UK and Wales are available in address, must select Wales");
  assert.ok(!res.data.companyAddress.includes("Wales"), "Wales should be stripped from companyAddress");
  assert.ok(!res.data.companyAddress.includes("UK"), "UK should be stripped from companyAddress");
  assert.ok(!res.data.companyAddress.endsWith("South"), "South should not be left trailing in companyAddress");
});

test("UK country: Address locality and postcode identify England", async () => {
  const html = `<html><body>
    <h1>London Engineering Ltd</h1>
    <p>12 High Street, Birmingham, West Midlands, B1 1AA, UK</p>
  </body></html>`;

  const res = await CrawlerEngine.crawlAndExtractUrl("https://www.londoneng.co.uk/", {
    apiKey: "test",
    fetchFn: async (u) => makeHtmlResponse(html, u),
    geminiClient: makeMockGemini({
      websiteStatus: "Working",
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "London Engineering Limited",
      countryName: "England",
      companyAddress: "12 High Street, Birmingham, West Midlands, B1 1AA, UK",
      state: "Available",
      city: "Available",
      emailId: "info@londoneng.co.uk",
      secondaryEmailId: "",
      phoneNumber: "0121 2345678",
      numberOfProducts: "3",
      productImages: "3",
      numberOfProductDescriptions: "3"
    })
  });

  assert.strictEqual(res.data.countryName, "United Kingdom", "When UK is explicitly mentioned in the address, return United Kingdom");
});

test("UK & Wales: Boilerplate 'Registered in England and Wales' does NOT trigger Wales", async () => {
  const html = `<html><body>
    <h1>Leeds Tooling Ltd</h1>
    <p>Unit 2, Leeds Road, Leeds, LS1 2AB, UK</p>
    <footer>Registered in England and Wales No. 1234567</footer>
  </body></html>`;

  const res = await CrawlerEngine.crawlAndExtractUrl("https://www.leedstooling.co.uk/", {
    apiKey: "test",
    fetchFn: async (u) => makeHtmlResponse(html, u),
    geminiClient: makeMockGemini({
      websiteStatus: "Working",
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Leeds Tooling Limited",
      countryName: "United Kingdom",
      companyAddress: "Unit 2, Leeds Road, Leeds, LS1 2AB, UK",
      state: "Available",
      city: "Available",
      emailId: "sales@leedstooling.co.uk",
      secondaryEmailId: "",
      phoneNumber: "0113 1234567",
      numberOfProducts: "3",
      productImages: "3",
      numberOfProductDescriptions: "3"
    })
  });

  assert.strictEqual(res.data.countryName, "England", "The physical address identifies England; unrelated registration text is ignored");
});

test("UK & Wales: Australian 'New South Wales' does NOT trigger Wales", async () => {
  const html = `<html><body>
    <h1>Sydney Fabrications Pty Ltd</h1>
    <p>120 Hume Highway, Lansvale, New South Wales 2166, Australia</p>
  </body></html>`;

  const res = await CrawlerEngine.crawlAndExtractUrl("https://www.sydneyfab.com.au/", {
    apiKey: "test",
    fetchFn: async (u) => makeHtmlResponse(html, u),
    geminiClient: makeMockGemini({
      websiteStatus: "Working",
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Sydney Fabrications Proprietary Limited",
      countryName: "Australia",
      companyAddress: "120 Hume Highway, Lansvale, New South Wales",
      state: "Available",
      city: "Available",
      emailId: "info@sydneyfab.com.au",
      secondaryEmailId: "",
      phoneNumber: "02 9876 5432",
      numberOfProducts: "3",
      productImages: "3",
      numberOfProductDescriptions: "3"
    })
  });

  assert.strictEqual(res.data.countryName, "Australia", "New South Wales in Australia must remain Australia");
});

test("UK constituent country is inferred only from the physical address", () => {
  assert.strictEqual(CrawlerEngine.ukNation("Unit 4, Edinburgh, EH1 1AA"), "Scotland");
  assert.strictEqual(CrawlerEngine.ukNation("Unit 4, Belfast, BT1 1AA"), "Northern Ireland");
  assert.strictEqual(CrawlerEngine.ukNation("Unit 4, Cardiff, CF10 1AA"), "Wales");
  assert.strictEqual(CrawlerEngine.ukNation("Lower Monk Street Abergavenny", "Abergavenny NP7 5LU Wales, UK"), "Wales");
  assert.strictEqual(CrawlerEngine.ukNation("12 Industrial Road, UK"), "United Kingdom");
});

test("Gemini country normalization preserves UK constituent nations", () => {
  assert.strictEqual(GeminiClient.normalizeCountryName("england"), "England");
  assert.strictEqual(GeminiClient.normalizeCountryName("scotland"), "Scotland");
  assert.strictEqual(GeminiClient.normalizeCountryName("northern ireland"), "Northern Ireland");
});
