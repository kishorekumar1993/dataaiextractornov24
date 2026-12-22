const test = require("node:test");
const assert = require("node:assert");
const CrawlerEngine = require("../crawlerEngine.js");
const CompanyNormalizer = require("../companyNormalizer.js");
const AddressNormalizer = require("../addressNormalizer.js");
const StateNormalizer = require("../stateNormalizer.js");
const CityNormalizer = require("../cityNormalizer.js");
const PhoneNormalizer = require("../phoneNormalizer.js");
const RestrictionValidator = require("../restrictionValidator.js");
const GeminiClient = require("../geminiClient.js");

test("Normalizers: CompanyName preserves acronyms, &, and expands (Pty) Ltd", () => {
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("Archie Engineering (Pty) Ltd"), "Archie Engineering Proprietary Limited");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("Horsburgh & Scott Co."), "Horsburgh & Scott Company");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("IBM Corp."), "IBM Corporation");
});

test("Normalizers: AddressNormalizer handles international addresses, state codes, Ln, and P.O. Box", () => {
  assert.strictEqual(
    AddressNormalizer.normalizeAddress("Unit 1, 153 Wedgewood Rd, Hallam VIC 3803", { countryName: "Australia" }),
    "Unit 1, 153 Wedgewood Road, Hallam Victoria"
  );
  assert.strictEqual(
    AddressNormalizer.normalizeAddress("1670 Kingsway Ave, Port Coquitlam, BC V3C 1A1"),
    "1670 Kingsway Avenue, Port Coquitlam, British Columbia"
  );
  assert.strictEqual(
    AddressNormalizer.normalizeAddress("No.16, LN15, Heli St. Taiping Dist., Taichung City", { countryName: "Taiwan" }),
    "Number 16, Lane15, Heli Street Taiping District, Taichung City"
  );
  assert.strictEqual(
    AddressNormalizer.normalizeAddress("No. 16, LN 15, Heli St. Taiping Dist., Taichung City", { countryName: "Taiwan" }),
    "Number 16, Lane 15, Heli Street Taiping District, Taichung City"
  );
  assert.strictEqual(
    AddressNormalizer.normalizeAddress("No.107-1, Sec. 1, ChangXing Rd., LuZhu Township, Taoyuan County 33860, Taiwan, R.O.C", { countryName: "Taiwan" }),
    "Number 107-1, Section 1, Changxing Road, Luzhu Township, Taoyuan County"
  );
  assert.strictEqual(
    AddressNormalizer.normalizeAddress("19654 Eighth St E, P.O. Box 1608, Sonoma, CA 95476", { countryName: "United States Of America" }),
    "19654 Eighth Street East, Post Office Box 1608, Sonoma, California"
  );
});

test("Normalizers: StateNormalizer and CityNormalizer extract and validate state & city", () => {
  assert.strictEqual(StateNormalizer.extractStateFromAddress("2230 Embassy Drive, Lancaster, PA", "USA"), "Pennsylvania");
  assert.strictEqual(CityNormalizer.extractCityFromAddress("2230 Embassy Drive, Lancaster, PA", "USA"), "Lancaster");
  assert.strictEqual(StateNormalizer.extractStateFromAddress("Suite 1109, Jiading District, Shanghai", "China"), "Not Available");
});

test("Phone: PhoneNormalizer + sanitizePhoneNumber reject toll-free/fax and strip country codes", () => {
  assert.strictEqual(PhoneNormalizer.classifyPhoneNumber("Fax: +44 116 281 6123", "United Kingdom"), "fax");
  assert.strictEqual(PhoneNormalizer.classifyPhoneNumber("1800 555 0199", "USA"), "toll_free");
  assert.strictEqual(PhoneNormalizer.classifyPhoneNumber("1300 511 677", "Australia"), "landline");
  assert.strictEqual(GeminiClient.sanitizePhoneNumber("+61 3 9796 5300", "Australia"), "397965300");
  assert.strictEqual(GeminiClient.sanitizePhoneNumber("+64 9 273 8001", "New Zealand"), "92738001");
  assert.strictEqual(GeminiClient.sanitizePhoneNumber("1300 511 677", "Australia"), "1300511677");
  assert.strictEqual(GeminiClient.sanitizePhoneNumber("1-800-555-1234", "USA"), "");
});

test("Email: rankEmailsByEvidence prefers corporate domain & contact page over webmail/privacy", () => {
  const ranked = CrawlerEngine.rankEmailsByEvidence(
    ["privacy@acme.com", "john.gmail@gmail.com", "sales@acme.com", "info@acme.com"],
    "www.acme.com",
    new Set(["info@acme.com"])
  );
  assert.strictEqual(ranked[0], "info@acme.com");
  assert.strictEqual(ranked[1], "sales@acme.com");
  assert.ok(ranked.indexOf("john.gmail@gmail.com") > ranked.indexOf("sales@acme.com"));
});

test("BusinessType & Restrictions: distinguishes industrial machinery from prohibited goods", () => {
  const safeHtml = "<html><body><h1>Industrial Food Processing Machinery Manufacturer</h1><p>We manufacture stainless steel conveyors and air knife drying systems.</p></body></html>";
  const safeRes = RestrictionValidator.validateWebsiteRestrictions({ initialHtml: safeHtml, url: "https://example-machinery.com" });
  assert.strictEqual(safeRes.isEligible, true);
  assert.strictEqual(safeRes.websiteStatus, "Working");

  const unsafeHtml = "<html><body><h1>Tactical Firearms & Ammunition</h1><p>Buy handguns, rifles, and combat knives online.</p></body></html>";
  const unsafeRes = RestrictionValidator.validateWebsiteRestrictions({ initialHtml: unsafeHtml, url: "https://example-arms.com" });
  assert.strictEqual(unsafeRes.isEligible, false);
  assert.strictEqual(unsafeRes.websiteStatus, "Not Working");
  assert.strictEqual(unsafeRes.category, "Weapons");
});

test("Product & Image counting: excludes decorative logos/icons and deduplicates product images", () => {
  const html = `<html><body>
    <header><img src="/logo.png" alt="company logo product" width="120" height="40"></header>
    <div class="product-card"><img src="/img/pump1.jpg?w=200" alt="product pump 1" width="300" height="300"></div>
    <div class="product-card"><img src="/img/pump1.jpg?w=400" alt="product pump 1" width="300" height="300"></div>
    <div class="product-card"><img src="/img/valve2.jpg" alt="product valve 2" width="300" height="300"></div>
    <img src="/icon-arrow.svg" alt="product arrow" width="16" height="16">
  </body></html>`;
  const res = CrawlerEngine.extractContactsAndProducts("", html);
  assert.strictEqual(res.imgCount, 2);
  assert.strictEqual(res.productCount, 3);
});

test("Evidence-based QC: crawlAndExtractUrl populates meta.verification with Verified/Needs Review/Rejected", async () => {
  const html = `<html><body>
    <h1>Acme Precision Manufacturing Ltd</h1>
    <p>We manufacture CNC machined parts.</p>
    <a href="/contact">Contact</a>
    <p>Address: 1200 Industrial Way, Austin, Texas</p>
    <p>Email: sales@acme-mfg.com | Tel: +1 (512) 555-0192</p>
  </body></html>`;

  const mockGemini = {
    ...GeminiClient,
    callGeminiWithRetryAndFallback: async (opts) => GeminiClient.callGeminiWithRetryAndFallback({
      ...opts,
      fetchImpl: async () => ({
        ok: true, status: 200, statusText: "OK", headers: { get: () => null },
        text: async () => JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify({
            websiteStatus: "Working", notWorkingReason: "", businessType: "Manufacturer",
            companyProfile: "Available", companyName: "Acme Precision Manufacturing Ltd",
            countryName: "USA", companyAddress: "1200 Industrial Way, Austin, TX",
            state: "Available", city: "Available",
            emailId: "sales@acme-mfg.com", secondaryEmailId: "",
            phoneNumber: "+1 (512) 555-0192",
            numberOfProducts: "3", productImages: "3", numberOfProductDescriptions: "3"
          }) }] }, finishReason: "STOP" }]
        })
      })
    })
  };

  const res = await CrawlerEngine.crawlAndExtractUrl("https://www.acme-mfg.com/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => ({ ok: true, status: 200, url: u, headers: { get: () => "text/html" }, text: async () => html })
  });

  assert.strictEqual(res.data.companyName, "Acme Precision Manufacturing Limited");
  assert.strictEqual(res.data.countryName, "United States Of America");
  assert.strictEqual(res.data.companyAddress, "1200 Industrial Way, Austin, Texas");
  assert.strictEqual(res.data.phoneNumber, "5125550192");
  assert.ok(res.meta && res.meta.verification);
  assert.strictEqual(res.meta.verification.companyAddress.validationResult, "Verified");
  assert.strictEqual(res.meta.verification.emailId.validationResult, "Verified");
  assert.ok(res.meta.verification.companyAddress.confidenceScore >= 0.7);
});

test("Gemini error handling: malformed JSON triggers fallback/error without crashing", async () => {
  await assert.rejects(
    () => GeminiClient.callGeminiWithRetryAndFallback({
      apiKey: "test",
      context: { url: "https://example.com" },
      userPrompt: "test",
      systemInstruction: "test",
      maxRetries: 0,
      fetchImpl: async () => ({
        ok: true, status: 200, statusText: "OK", headers: { get: () => null },
        text: async () => JSON.stringify({
          candidates: [{ content: { parts: [{ text: "NOT_VALID_JSON" }] }, finishReason: "STOP" }]
        })
      })
    }),
    /All configured AI models failed|malformed JSON/i
  );
});

test("Inline JS map markers: extracts HQ address, email, and non-fax phone from gMap/InfoWindow scripts without mixing branch markers", async () => {
  const indexHtml = `<html><head><title>Test Crafts Co., Ltd.</title></head><body>
    <nav><a href="/en/showroom.html">Showroom</a><a href="/en/contacts.html">Contacts</a></nav>
    <h1>Welcome</h1></body></html>`;
  const contactHtml = `<html><body>
    <h1>Office &amp; Workshop</h1>
    <script>
      jQuery('#google_map_5').gMap({
        markers: [
          { html: 'TEST CRAFTS CO., LTD.<br>176/1, Moo 10<br>T. Mae Pong, A. Doi Saket<br>Chiang Mai 50220, Thailand<br>Tel.: +66-53-043-688<br>Fax: +66-53-043-689' },
          { html: 'DOWNTOWN SHOWROOM<br>108 O.P. Place, Le Meridien Hotel - Chiang Mai, Chang Klan Road<br>Chiang Mai 50100, Thailand<br>Tel.: +66-53-252-767<br>E-Mail: inquiry@testcrafts.com' }
        ]
      });
    </script>
  </body></html>`;
  const showroomHtml = `<html><body><p>108 O.P. Place, Le Meridien Hotel - Chiang Mai, Chiang Mai 50100, Thailand</p></body></html>`;

  const res = await CrawlerEngine.crawlAndExtractUrl("https://www.testcrafts.com/", {
    crawlMode: "deep",
    fetchFn: async (u) => {
      const body = u.includes("contacts") ? contactHtml : (u.includes("showroom") ? showroomHtml : indexHtml);
      return { ok: true, status: 200, url: u, headers: { get: () => "text/html" }, text: async () => body };
    }
  });

  assert.strictEqual(res.data.countryName, "Thailand");
  assert.strictEqual(res.data.companyAddress, "176/1, Moo 10, T. Mae Pong, A. Doi Saket, Chiang Mai");
  assert.strictEqual(res.data.emailId, "inquiry@testcrafts.com");
  assert.strictEqual(res.data.phoneNumber, "53043688");
});

test("Secondary email check: rejects privacy/noreply/external noise and prefers same-domain corporate secondary email", () => {
  const extracted = CrawlerEngine.extractContactsAndProducts(
    "Sales: sales [at] bpw [dot] co [dot] uk\nSupport: support&commat;bpw&period;co.uk",
    ""
  );
  assert.deepStrictEqual(extracted.emails.sort(), ["sales@bpw.co.uk", "support@bpw.co.uk"]);
  assert.strictEqual(
    CrawlerEngine.selectBestSecondaryEmail(extracted.emails, "sales@bpw.co.uk", "www.bpw.co.uk"),
    "support@bpw.co.uk"
  );

  const contactSet = new Set(["info@bpw.co.uk", "training@bpw.co.uk", "privacy@bpw.co.uk"]);
  const candidates = [
    "info@bpw.co.uk",
    "privacy@bpw.co.uk",
    "noreply@bpw.co.uk",
    "careers@bpw.co.uk",
    "vendor@othercompany.com",
    "training@bpw.co.uk"
  ];
  assert.strictEqual(
    CrawlerEngine.selectBestSecondaryEmail(candidates, "info@bpw.co.uk", "www.bpw.co.uk", contactSet),
    "training@bpw.co.uk"
  );
  // When only compliance/careers/external non-contact emails remain, secondary email is empty
  assert.strictEqual(
    CrawlerEngine.selectBestSecondaryEmail(["info@bpw.co.uk", "privacy@bpw.co.uk", "careers@bpw.co.uk", "vendor@othercompany.com"], "info@bpw.co.uk", "www.bpw.co.uk", new Set(["info@bpw.co.uk"])),
    ""
  );
});
