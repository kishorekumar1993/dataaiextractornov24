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

  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.industrialclutch-test.com/", {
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

test("AddressNormalizer deduplicates repeated Tainan City segment", () => {
  assert.strictEqual(
    CrawlerEngine.normalizeAddress("Number 37, Minseng 6th Street, Tainan City, Guiren District, Nanxing Village, Tainan City", { countryName: "Taiwan" }),
    "Number 37, Minseng 6Th Street, Tainan City, Guiren District, Nanxing Village"
  );
});

test("crawlAndExtractUrl propagates lang query param from English switcher to contact/about subpages", async () => {
  const zhHome = `<html lang="zh-TW"><body>
    <h1>大一自動化夾具股份有限公司</h1>
    <p>ACV Pneumatic Vise Increment Stability Excellence Progression.</p>
    <a href="/index.php?lang=2">EN</a>
    <a href="/index.php?action=contact">聯絡我們</a>
    <a href="/index.php?action=about">公司簡介</a>
  </body></html>`;
  const enHome = `<html><body>
    <a href="/index.php?action=contact">CONTACT</a>
    <a href="/index.php?action=about">ABOUT US</a>
    <footer>© FAMOUS CORPORATION . All rights reserved. No.88, Lane 205, Kung Fu Road, Hsi-Tun Dist., Taichung, Taiwan</footer>
  </body></html>`;
  const enContact = `<html><body>
    <p>ADDRESS : No.88, Lane 205, Kung Fu Road, Hsi-Tun Dist., Taichung, Taiwan</p>
    <p>TEL : 04 2702 6510</p>
    <p>E-mail : famous85@ms47.hinet.net , info@fam.com.tw</p>
  </body></html>`;
  const zhContact = `<html><body><p>地址 : 40760 台中市西屯區廣福路 205 巷 88 號</p></body></html>`;

  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    businessType: "Manufacturer",
    countryName: "Taiwan",
    state: "Not Available",
    city: "Available",
    emailId: "famous85@ms47.hinet.net",
    secondaryEmailId: "info@fam.com.tw",
    phoneNumber: "427026510",
    companyAddress: "Number 88, Lane 205, Kung Fu Road, Hsi-Tun District, Taichung",
    companyName: "Famous Corporation",
    companyProfile: "Manufacturer of pneumatic and hydraulic vises.",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });

  const res = await CrawlerEngine.crawlAndExtractUrl("https://www.fam.com.tw/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => {
      if (/action=contact&lang=2/i.test(u)) return makeHtmlResponse(enContact, u);
      if (/action=contact/i.test(u)) return makeHtmlResponse(zhContact, u);
      if (/lang=2/i.test(u)) return makeHtmlResponse(enHome, u);
      return makeHtmlResponse(zhHome, u);
    }
  });

  assert.ok(mockGemini.getCapturedPrompt().includes("action=contact&lang=2"));
  assert.ok(mockGemini.getCapturedPrompt().includes("Kung Fu Road"));
  assert.strictEqual(res.data.companyAddress, "Number 88, Lane 205, Kung Fu Road, Hsi-Tun District, Taichung");
  assert.strictEqual(res.data.companyName, "Famous Corporation");
});

test("AddressNormalizer expands Ln.15, LN15, Lane15, Old Ln, and Heli St. Taiping Dist. properly", () => {
  assert.strictEqual(
    CrawlerEngine.normalizeAddress("No.16, Ln.15, Heli St. Taiping Dist., Taichung City", { countryName: "Taiwan" }),
    "Number16, Lane15, Heli Street Taiping District, Taichung City"
  );
  assert.strictEqual(
    CrawlerEngine.normalizeAddress("No.16, LN15, Heli St.", { countryName: "Taiwan" }),
    "Number16, Lane15, Heli Street"
  );
  assert.strictEqual(
    CrawlerEngine.normalizeAddress("Holbrook Ind. Est., Old Ln, Halfway, Sheffield", { countryName: "United Kingdom" }),
    "Holbrook Industrial Estate, Old Lane, Halfway, Sheffield"
  );
});

test("crawlAndExtractUrl uses renderTabFallback on LinkedIn /about/ and recovers Leicestershire for BPW", async () => {
  const bpwContact = `<html><body>
    <a href="https://www.linkedin.com/company/bpw-limited/">LinkedIn</a>
    <p>BPW House, Centurion Way, Meridian Business Park, Leicester, LE19 1WH</p>
    <p>Email: info@bpw.co.uk | Tel: 0116 281 6100</p>
  </body></html>`;
  const liAboutHtml = `<html><head><title>BPW Limited | LinkedIn</title></head><body>
    <section class="org-about-module">
      <h2>Overview</h2>
      <p>BPW has embodied progress and change in the transport industry for over 125 years, marked by ground-breaking technical developments, quality standards, and proven reliability. Specialties: Axle and Suspension Systems, Braking Technology, Trailer Telematics.</p>
      <h2>Locations</h2>
      <p>United Kingdom</p>
      <p>Primary Centurion Way</p>
      <p>BPW House, Centurion Way, Meridian Business Park, Leicester, Leicestershire LE19 1WH</p>
    </section>
  </body></html>`;

  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    businessType: "Manufacturer",
    countryName: "United Kingdom",
    state: "Not Available",
    city: "Available",
    emailId: "info@bpw.co.uk",
    secondaryEmailId: "",
    phoneNumber: "1162816100",
    companyAddress: "BPW House, Centurion Way, Meridian Business Park, Leicester",
    companyName: "BPW Limited",
    companyProfile: "Axle and suspension manufacturer.",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });

  const res = await CrawlerEngine.crawlAndExtractUrl("https://www.bpw-test.co.uk/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => {
      if (/linkedin\.com/i.test(u)) return makeHtmlResponse("<html><body>Sign in to LinkedIn</body></html>", u);
      return makeHtmlResponse(bpwContact, u);
    },
    renderTabFallback: async (u) => {
      if (/linkedin\.com\/company\/bpw-limited\/about\/?$/i.test(u)) return liAboutHtml;
      return "";
    }
  });

  assert.ok(mockGemini.getCapturedPrompt().includes("Leicestershire"));
  assert.strictEqual(res.data.companyAddress, "BPW House, Centurion Way, Meridian Business Park, Leicester, Leicestershire");
  assert.strictEqual(res.data.state, "Available");
});

test("crawlAndExtractUrl recovers Indian state (Uttar Pradesh) after pincode for Paramex Transformers", async () => {
  const html = `<html><body>
    <a href="/contact-us.html">Contact</a>
    <p>K-451/4, Site-5,Kasna Industrial Area,Greater Noida, Gautam Budh Nagar-201310, Uttar Pradesh, India</p>
    <p>Email: paramex.mktg@gmail.com</p>
  </body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    businessType: "Manufacturer",
    countryName: "India",
    state: "Not Available",
    city: "Available",
    emailId: "paramex.mktg@gmail.com",
    secondaryEmailId: "",
    phoneNumber: "7827881727",
    companyAddress: "K-451/4, Site-5, Kasna Industrial Area, Greater Noida, Gautam Budh Nagar",
    companyName: "Paramex Transformers Limited",
    companyProfile: "Transformer manufacturer.",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.paramextransformers.com/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.companyAddress, "K-451/4, Site-5, Kasna Industrial Area, Greater Noida, Gautam Budh Nagar, Uttar Pradesh");
  assert.strictEqual(res.data.state, "Available");
});

test("g-chen-tw.com: preserves Number12 and marks Hukou Township, Hsinchu County as State Available and City Available", async () => {
  const html = `<html><body><p>We manufacture industrial parts.</p><p>No.12, Alley 29, Lane 335, Chenggong Road, Hukou Township, Hsinchu County, Taiwan</p></body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "G-Chen Enterprise Co., Ltd.",
    countryName: "Taiwan",
    companyAddress: "Number12, Alley 29, Lane 335, Chenggong Road, Hukou Township, Hsinchu County",
    state: "Available",
    city: "Not Available",
    emailId: "kittylai0708@hotmail.com",
    secondaryEmailId: "",
    phoneNumber: "35908178",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.g-chen-tw.com/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.companyAddress, "Number12, Alley 29, Lane 335, Chenggong Road, Hukou Township, Hsinchu County");
  assert.strictEqual(res.data.state, "Available");
  assert.strictEqual(res.data.city, "Available");
});

test("trmi.com: preserves Highway 209 in US address and rejects phone-concatenated secondary email", async () => {
  const html = `<html><body><p>We manufacture equipment.</p><p>5120 US Highway 209, Accord, NY 12404</p><p>845.626.8655 inquiry@trmi.com</p></body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "The Revenue Markets, Inc.",
    countryName: "United States Of America",
    companyAddress: "5120 US Highway 209, Accord, NY 12404",
    state: "Available",
    city: "Not Available",
    emailId: "inquiry@trmi.com",
    secondaryEmailId: "12404845.626.8655inquiry@trmi.com",
    phoneNumber: "8456268655",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.trmi.com/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.companyAddress, "5120 US Highway 209, Accord, New York");
  assert.strictEqual(res.data.secondaryEmailId, "");
});

test("globaltransformers: rejects 7oroof theme demo address/email and recovers UAE PO Box/Plot address", async () => {
  const html = `<html><body><p>Global Transformers &amp; Switchgear FZE (GTS) is a UAE based transformer manufacturer.</p><p>PO Box 17963, Plot No. MO-07106, Jebel Ali, Free Zone, Dubai, U.A.E</p><p>Email: info@gts-uae.com | promina@7oroof.com</p><p>2307 Beverley Road Brooklyn, NY</p></body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "Global Transformers & Switchgear FZE",
    countryName: "United Arab Emirates",
    companyAddress: "2307 Beverley Road Brooklyn, NY",
    state: "Not Available",
    city: "Available",
    emailId: "info@gts-uae.com",
    secondaryEmailId: "promina@7oroof.com",
    phoneNumber: "48833951",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.gts-uae.com/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.companyAddress, "Post Office Box 17963, Plot Number MO-07106, Jebel Ali, Free Zone, Dubai");
  assert.strictEqual(res.data.secondaryEmailId, "");
});

test("yli-ind.com.my: preserves PT lot number ranges (PT 14503 to 14505 & PT 14486 to PT 14488) while stripping 31550 postal code", async () => {
  const html = `<html><body><p>We manufacture ductile iron pipes and fittings.</p><p>PT 14503 to 14505 &amp; PT 14486 to PT 14488, Persiaran Batu Gajah Perdana 6, Taman Batu Gajah Perdana, 31550 Pusing, Perak, Malaysia</p></body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "YLI Industry Sdn. Bhd.",
    countryName: "Malaysia",
    companyAddress: "PT 14503 to 14505 & PT 14486 to PT 14488, Persiaran Batu Gajah Perdana 6, Taman Batu Gajah Perdana, 31550 Pusing, Perak, Malaysia",
    state: "Available",
    city: "Not Available",
    emailId: "info@yli-ind.com.my",
    secondaryEmailId: "",
    phoneNumber: "53665227",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.yli-ind-test.com.my/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.companyAddress, "Plot 14503 To 14505 & Plot 14486 To Plot 14488, Persiaran Batu Gajah Perdana 6, Taman Batu Gajah Perdana, Pusing, Perak");
});

test("chin-hung.com.tw: recovers full company name from body and preserves Number383-1", async () => {
  const html = `<html><head><title></title></head><body><p>CHIN HUNG FOUNDRY EQUIPMENT &amp; MACHINERY FACTORY</p><p>We manufacture melting furnaces.</p><p>Address: No.383-1 Tong-Ying Road, District East, Taichung 40153, Taiwan R.O.C. Tel: 886-4-22115276</p></body></html>`;
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.chin-hung.com.tw/", {
    apiKey: "",
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.companyName, "Chin Hung Foundry Equipment & Machinery Factory");
  assert.strictEqual(res.data.companyAddress, "Number383-1 Tong-Ying Road, District East, Taichung");
});

test("zhengshing.com: extracts ADD: address without digits, sets Country=China, State=Available, City=Available", async () => {
  const html = `<html><head><title>TAIZHOU ZHENGSHING VALVE CO.,LTD.- Faucets</title></head><body><p>TAIZHOU ZHENGSHING VALVE CO.,LTD. manufactures faucets and valves.</p><a href="/contact.asp">Contact Us</a></body></html>`;
  const contactHtml = `<html><head><title>TAIZHOU ZHENGSHING VALVE CO.,LTD.- Contact Us</title></head><body><p>LOCATION: HOME &gt; CONTACT US</p><p>TAIZHOU ZHENGSHING VALVE CO.,LTD<br>ADD: Zhongjia Fengjiang Luqiao Taizhou Zhejiang China<br>TEL: 0086-576-89205126<br>E-mail: linda@tiema85.com / Andy@tiema85.com</p></body></html>`;
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.zhengshing-test.com/", {
    apiKey: "",
    fetchFn: async (u) => makeHtmlResponse(/contact\.asp/i.test(u) ? contactHtml : html, u)
  });
  assert.strictEqual(res.data.companyName, "Taizhou Zhengshing Valve Company, Limited");
  assert.strictEqual(res.data.countryName, "China");
  assert.strictEqual(res.data.companyAddress, "Zhongjia Fengjiang Luqiao Taizhou Zhejiang");
  assert.strictEqual(res.data.state, "Available");
  assert.strictEqual(res.data.city, "Available");
});

test("pinnacle-mc.com: extracts full 5-group phone number (+886 4 252-529-95 -> 425252995) without truncating -95", async () => {
  const html = `<html><head><title>Pinnacle Machine Tool Co., Ltd.</title></head><body><p>Pinnacle Machine Tool Co., Ltd. is a CNC machining center manufacturer.</p><p>Add: No. 149, Sec. 1, Guofeng Rd., Shengang Dist., Taichung City 429, Taiwan (R.O.C.)</p><p>Tel: +886 4 252-529-95</p><p>Fax: +886 4 252-529-91</p><p>Email: info@pinnacle-mc.com</p></body></html>`;
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.pinnacle-test.com/", {
    apiKey: "",
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.phoneNumber, "425252995");
  assert.strictEqual(res.data.countryName, "Taiwan");
  assert.strictEqual(res.data.state, "Not Available");
  assert.strictEqual(res.data.city, "Available");
});

test("Province suffix: strips AI-inserted unwanted 'Province' when source only has state/province name", async () => {
  const html = `<html><body>
    <h1>Suzhou Precision Machinery Co., Ltd.</h1>
    <p>We manufacture CNC machinery.</p>
    <p>No. 88, Jinshan Road, Suzhou, Jiangsu, China</p>
    <p>Email: sales@suzhouprec.com | Tel: +86-512-66668888</p>
  </body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "Suzhou Precision Machinery Company, Limited",
    countryName: "China",
    companyAddress: "Number 88, Jinshan Road, Suzhou, Jiangsu Province",
    state: "Available",
    city: "Available",
    emailId: "sales@suzhouprec.com",
    secondaryEmailId: "",
    phoneNumber: "51266668888",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.suzhouprec-test.com/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.companyAddress, "Number 88, Jinshan Road, Suzhou, Jiangsu");
  assert.strictEqual(res.data.state, "Available");
});

test("bowenwindows.com: rejects malformed prose email (cookies.@www.bowenwindows.com) globally", async () => {
  const html = `<html><head><title>Bowen Windows Incorporated</title></head><body><p>1050 Baxter Road, Unit 10, Ottawa, Ontario, Canada</p><p>Tel: 613-822-6291 Email: office@bowenwindows.com</p><p>We use cookies. @www.bowenwindows.com</p></body></html>`;
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.bowenwindows-test.com/", {
    apiKey: "",
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.emailId, "office@bowenwindows.com");
  assert.strictEqual(res.data.secondaryEmailId, "");
});

test("bowenwindows.com: recovers missing inline Unit 10 when extracted address omits it", async () => {
  const html = `<html><head><title>Bowen Windows Incorporated</title></head><body><p>We manufacture windows and doors.</p><p>1050 Baxter Road, Unit 10<br>Ottawa, ON K2C 3P1, Canada</p><p>Tel: 613-822-6291 Email: office@bowenwindows.com</p></body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "Bowen Windows Incorporated",
    countryName: "Canada",
    companyAddress: "1050 Baxter Road, Ottawa, Ontario",
    state: "Available",
    city: "Available",
    emailId: "office@bowenwindows.com",
    secondaryEmailId: "",
    phoneNumber: "6138226291",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.bowenwindows-unit-test.com/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.companyAddress, "1050 Baxter Road, Unit 10, Ottawa, Ontario");
});

test("ssilocators.com: does not concatenate US 5-digit ZIP (WI 54115) with toll-free phone and picks local 9203471788", async () => {
  const html = `<html><head><title>SubSurface Instruments, Inc.</title></head><body><p>1230 Flightway Dr. De Pere, WI 54115</p><p>855-422-6346</p><p>Phones: +1 (920) 347-1788 | 855.422.6346</p><p>Email: info@ssilocators.com | orders@ssilocators.com</p></body></html>`;
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.ssilocators-test.com/", {
    apiKey: "",
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.phoneNumber, "9203471788");
  assert.strictEqual(res.data.countryName, "United States Of America");
  assert.strictEqual(res.data.state, "Available");
});

test("trendpak.com: extracts address, email, and phone from <img alt> and strips <wbr> from phone", async () => {
  const html = `<html><head><title>Trendpak- Paper Tubes, Mailing Tubes</title></head><body><p>416-<wbr>510-<wbr>3129</p><p>Manufacturer Of Paper Tubes, Mailing Tubes, and Label Cores.</p><a href="/trendpak_contact_us.html">Contact Us</a></body></html>`;
  const contactHtml = `<html><head><title>trendpak.com - Contact Us</title></head><body><img alt="Trend-Pak Of Canada 71 Railside Rd. North York, Ontario. M3A 1B2  Phone : 416-510-3129     Fax : 416-510-8371  E-mail : sales@trendpak.com" src="wpimages/contact.png"></body></html>`;
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.trendpak-test.com/", {
    apiKey: "",
    fetchFn: async (u) => makeHtmlResponse(/contact_us/i.test(u) ? contactHtml : html, u)
  });
  assert.strictEqual(res.data.websiteStatus, "Working");
  assert.strictEqual(res.data.countryName, "Canada");
  assert.strictEqual(res.data.companyAddress, "71 Railside Road North York, Ontario");
  assert.strictEqual(res.data.state, "Available");
  assert.strictEqual(res.data.city, "Available");
  assert.strictEqual(res.data.emailId, "sales@trendpak.com");
  assert.strictEqual(res.data.phoneNumber, "4165103129");
});

test("yk.com.tw: keeps City=Available for Taiwan Township even when AI cityReason mentions Township, and Village+District/City stays Available", async () => {
  const html = `<html><head><title>Yuan Kai Machinery Co., Ltd.</title></head><body><p>No. 2, Qing'An Rd., Yuanshan Township, Yilan County, Taiwan</p><p>Tel: +886-3-9228175 Email: ok@yk.com.tw</p></body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "Yuan Kai Machinery Co., Ltd.",
    countryName: "Taiwan",
    companyAddress: "No. 2, Qing'An Rd., Yuanshan Township, Yilan County",
    state: "Available",
    city: "Available",
    cityReason: "Yuanshan Township",
    emailId: "ok@yk.com.tw",
    secondaryEmailId: "",
    phoneNumber: "39228175",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.yk-test.com.tw/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.state, "Available");
  assert.strictEqual(res.data.city, "Available");
  const taichungVillage = CrawlerEngine.classifyStateAndCityFromAddress(
    "Number 149, Section 1, Guofeng Road, Fengzhou Village, Shengang District, Taichung City",
    "Taiwan"
  );
  assert.strictEqual(taichungVillage.state, "Not Available");
  assert.strictEqual(taichungVillage.city, "Available");
});

test("goodscour.co.th: extracts Addresses: footer address (30/1 Moo 3 Nongeirun Banbung, Chonburi) instead of company history prose, sets State=Available", async () => {
  const html = `<html><head><title>Thailand Goodscour Industrial Co., Ltd.</title></head><body><p>Mr. Hui-Chung Chang renamed the company name to "Goodscour Industrial CO., LTD." and began to broaden the company's reach into scouring pad production.</p><footer>Household Cleaning Products Addresses: 30/1 Moo 3 Nongeirun Banbung, Chonburi 20220 Thailand. Tel: +66 38 192853 Fax: +66 38 192857 Email: goodscour@goodscour.com</footer></body></html>`;
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.goodscour-test.co.th/", {
    apiKey: "",
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.countryName, "Thailand");
  assert.strictEqual(res.data.companyAddress, "30/1 Moo 3 Nongeirun Banbung, Chonburi");
  assert.strictEqual(res.data.state, "Available");
  assert.strictEqual(res.data.emailId, "goodscour@goodscour.com");
  assert.strictEqual(res.data.phoneNumber, "38192853");
});

test("accushim.com: rejects non-contact policy@ email from Secondary Email Id", async () => {
  const html = `<html><head><title>Accushim, Incorporated</title></head><body><p>4601 Lawndale Avenue, Lyons, Illinois</p><p>Tel: 708-442-6448 Email: sales@accushim.com</p><p>Privacy inquiries: policy@accushim.com</p><p>sales@accushim.com.adminedit</p></body></html>`;
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.accushim-test.com/", {
    apiKey: "",
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.emailId, "sales@accushim.com");
  assert.strictEqual(res.data.secondaryEmailId, "");
});

test("handtruck.com.tw: deduplicates Taiwan romanization variants (Zihli/Zili, Wuchi/Wuqi) in address", async () => {
  const html = `<html><head><title>Great Taiwan Material Handling Co.</title></head><body><p>We manufacture hand trucks and carts.</p><p>Add: No.133, Zihli 2nd St., Wuchi Dist., Taichung City 43546, Taiwan (R.O.C.) Tel: +886-4-26397890 E-mail: info@yeweyih.com.tw</p></body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "Great Taiwan Material Handling Company, Limited",
    countryName: "Taiwan",
    companyAddress: "Number 133, Zihli 2Nd Street, Zili 2Nd Street, Caonan Village, Wuqi District, Wuchi District, Taichung City",
    state: "Not Available",
    city: "Available",
    emailId: "info@yeweyih.com.tw",
    secondaryEmailId: "gtm@yeweyih.com.tw",
    phoneNumber: "426397890",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.handtruck-test.com.tw/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.companyAddress, "Number 133, Zihli 2Nd Street, Caonan Village, Wuqi District, Taichung City");
  assert.strictEqual(res.data.state, "Not Available");
  assert.strictEqual(res.data.city, "Available");
});

test("Province suffix: strips AI-inserted unwanted 'Province' when source only has state/province name", async () => {
  const html = `<html><body>
    <h1>Suzhou Precision Machinery Co., Ltd.</h1>
    <p>We manufacture CNC machinery.</p>
    <p>No. 88, Jinshan Road, Suzhou, Jiangsu, China</p>
    <p>Email: sales@suzhouprec.com | Tel: +86-512-66668888</p>
  </body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "Suzhou Precision Machinery Company, Limited",
    countryName: "China",
    companyAddress: "Number 88, Jinshan Road, Suzhou, Jiangsu Province",
    state: "Available",
    city: "Available",
    emailId: "sales@suzhouprec.com",
    secondaryEmailId: "",
    phoneNumber: "51266668888",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.suzhouprec-test.com/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.companyAddress, "Number 88, Jinshan Road, Suzhou, Jiangsu");
  assert.strictEqual(res.data.state, "Available");
});

test("eflexsmt.com: rejects glued CSS class email (.com.p-3at4242.pagelayer), skips ESD Rack-9805301A part number phone, and maps Hong Kong to China", async () => {
  const html = `<html><head><title>E-Flex SMT Microsystems, Co., Ltd.</title></head><body><p>We manufacture SMT equipment and ESD Rack-9805301A.</p><p>33 Lockhart Road, Wan Chai District, Hong Kong Island, Hong Kong</p><p><span class="pagelayer-phone">+852 2117 0297</span></p><p><span>info@eflexsmt.com</span><style>.p-3at4242.pagelayer{color:#000}</style></p></body></html>`;
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.eflexsmt-test.com/", {
    apiKey: "",
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.countryName, "China");
  assert.strictEqual(res.data.emailId, "info@eflexsmt.com");
  assert.strictEqual(res.data.secondaryEmailId, "");
  assert.strictEqual(res.data.phoneNumber, "21170297");
});

test("rieter.com / global country inference: infers China from Shijiazhuang and other major cities/states globally", async () => {
  const html = `<html><head><title>Rieter Limited</title></head><body><p>We manufacture spinning machinery.</p><p>East Heping Road 183, Shijiazhuang</p><p>Tel: 522088622 Email: aktienregister@rieter.com</p></body></html>`;
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.rieter-test.com/", {
    apiKey: "",
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.countryName, "China");
  assert.strictEqual(res.data.city, "Available");
});

test("hevilite.com: does not insert artificial comma after thoroughfare on <br> line break when source omits comma", async () => {
  const html = `<html><head><title>Hevi Lite Inc.</title></head><body><p>We manufacture architectural outdoor lighting.</p><footer><p>9714 Variel Ave. <br>\n &nbsp; &nbsp;Chatsworth, CA 91311</p><p>Tel: 818-341-8091 Email: info@hevilite.com</p></footer></body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "Hevi Lite, Incorporated",
    countryName: "United States Of America",
    companyAddress: "9714 Variel Avenue, Chatsworth, California",
    state: "Available",
    city: "Not Available",
    emailId: "info@hevilite.com",
    secondaryEmailId: "sales@hevilite.com",
    phoneNumber: "8183418091",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.hevilite-test.com/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.companyAddress, "9714 Variel Avenue Chatsworth, California");
});

test("innovel.com.my: rejects copyright line as address and recovers map-embed address", async () => {
  const html = `<html><head><title>AR Furniture Manufacturing (M) Sdn Bhd</title></head><body><p>We manufacture sofas and chairs.</p><iframe src="https://maps.google.com/maps?q=AR+Furniture+Marketing+(M)+Sdn.+Bhd.,+Lot+943,+Jalan+Harmoni+3,+Simpang+Tiga+Ijok,+45600,+Batang+Berjuntai,+Selangor&output=embed"></iframe><footer><address>© Copyright 2019 AR Furniture Manufacturing (M) Sdn Bhd.</address><p>Tel: +603-3279 3481 Email: enquiry@innovel.com.my</p></footer></body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "AR Furniture Manufacturing M Sendirian Berhad",
    countryName: "Malaysia",
    companyAddress: "2019 AR Furniture Manufacturing M Sdn. Bhd",
    state: "Available",
    city: "Not Available",
    emailId: "enquiry@innovel.com.my",
    secondaryEmailId: "export@innovel.com.my",
    phoneNumber: "332793481",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.innovel-test.com.my/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.ok(!/2019\s+AR\s+Furniture/i.test(res.data.companyAddress));
  assert.ok(res.data.companyAddress.includes("Lot 943"));
  assert.ok(res.data.companyAddress.includes("Selangor"));
});

test("vothtruckbodies.com: strips trailing View On Google Maps and does not expand On to Ontario", async () => {
  const html = `<html><head><title>Voth Truck Bodies</title></head><body><p>We manufacture truck bodies.</p><p>66 Norfolk County Road 13 Courtland, ON <a href="https://maps.google.com">View On Google Maps</a></p><p>Tel: 519-842-7200 Email: frank@vothsales.com</p></body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "Voth Truck Bodies",
    countryName: "Canada",
    companyAddress: "66 Norfolk County Road 13 Courtland, Ontario View Ontario Google Maps",
    state: "Available",
    city: "Not Available",
    emailId: "frank@vothsales.com",
    secondaryEmailId: "steve@vothsales.com",
    phoneNumber: "5198427200",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.vothtruckbodies-test.com/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.companyAddress, "66 Norfolk County Road 13 Courtland, Ontario");
});

test("eonrack.com.my: decodes \\u0026, deduplicates Penang/Pulau Pinang, and recovers legal company name from SEO tagline", async () => {
  const html = `<html><head><title>Racking System Malaysia, Warehouse Racks Manufacturer</title></head><body><p>We manufacture warehouse racking systems.</p><p>Lot 1258 \\u0026 1259, MK. 12, Jalan Seruling Kawasan Perusahaan Valdor, Sungai Bakap, Penang, Pulau Pinang</p><p>Tel: 45828323 Email: info@eonmetall.com</p><footer>© 2026 Eonmetall Systems Sdn. Bhd. All Rights Reserved.</footer></body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "Racking System Malaysia, Warehouse Racks Manufacturer",
    countryName: "Malaysia",
    companyAddress: "Lot 1258 \\u0026 1259, MK. 12, Jalan Seruling Kawasan Perusahaan Valdor, Sungai Bakap, Penang, Pulau Pinang",
    state: "Available",
    city: "Not Available",
    emailId: "info@eonmetall.com",
    secondaryEmailId: "",
    phoneNumber: "45828323",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.eonrack-test.com.my/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.companyName, "Eonmetall Systems Sendirian Berhad");
  assert.strictEqual(res.data.companyAddress, "Lot 1258 & 1259, MK. 12, Jalan Seruling Kawasan Perusahaan Valdor, Sungai Bakap, Penang");
});

test("LinkedIn headquarter JSON & country subdomain: aligns commas and completes missing trailing province/state", async () => {
  const homeHtml = `<html><body>
    <h1>Apex Precision Tooling Inc.</h1>
    <p>Precision CNC tooling manufacturer.</p>
    <a href="https://ca.linkedin.com/company/apex-precision-tooling">LinkedIn</a>
    <footer><p>550 Oakdale Road<br>North York</p><p>Tel: 416-555-0199 Email: sales@apextooling.ca</p></footer>
  </body></html>`;
  const liHtml = `<html><head><title>Apex Precision Tooling Inc. | LinkedIn</title></head><body>
    <script type="application/json">{"headquarter":{"country":"CA","geographicArea":"ON","city":"North York","line1":"550 Oakdale Road"}}</script>
  </body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "Apex Precision Tooling Inc.",
    countryName: "Canada",
    companyAddress: "550 Oakdale Road North York",
    state: "Available",
    city: "Available",
    emailId: "sales@apextooling.ca",
    secondaryEmailId: "",
    phoneNumber: "4165550199",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("https://www.apextooling.ca/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(u.includes("linkedin.com") ? liHtml : homeHtml, u)
  });
  assert.strictEqual(res.data.companyAddress, "550 Oakdale Road, North York, Ontario");
});

test("Facebook comma comparison: preserves FB comma across website <br> line break", async () => {
  const homeHtml = `<html><body>
    <h1>Kruz Inc.</h1>
    <p>Industrial trailer manufacturer.</p>
    <a href="https://www.facebook.com/kruztrailers/">Facebook</a>
    <footer>1201 W Culver Rd<br>Knox IN 46534</footer>
  </body></html>`;
  const fbHtml = `<html><head><title>Kruz Inc. | Facebook</title>
    <script type="application/ld+json">{"@type":"LocalBusiness","address":{"@type":"PostalAddress","streetAddress":"1201 W Culver Rd","addressLocality":"Knox","addressRegion":"IN"}}</script>
    </head><body><p>Address: 1201 W Culver Rd, Knox, IN</p></body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "Kruz Incorporated",
    countryName: "United States Of America",
    companyAddress: "1201 West Culver Road Knox Indiana",
    state: "Available",
    city: "Available",
    emailId: "sales@kruzinc-fb.com",
    secondaryEmailId: "",
    phoneNumber: "5747726673",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.kruzinc-fb-unit.com/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(u.includes("facebook.com") ? fbHtml : homeHtml, u)
  });
  assert.strictEqual(res.data.companyAddress, "1201 West Culver Road, Knox, Indiana");
});

test("LinkedIn fallback: uses linked LinkedIn HQ address when website has no address", async () => {
  const homeHtml = `<html><body>
    <h1>Midwest Valve Manufacturing</h1>
    <p>We manufacture industrial valves.</p>
    <a href="https://www.linkedin.com/company/midwest-valve">LinkedIn</a>
    <footer><p>Email: info@midwestvalve.com | Tel: 312-555-0144</p></footer>
  </body></html>`;
  const liHtml = `<html><head><title>Midwest Valve Manufacturing | LinkedIn</title>
    <script type="application/ld+json">{"@type":"Organization","address":{"@type":"PostalAddress","streetAddress":"400 Industrial Pkwy","addressLocality":"Aurora","addressRegion":"IL"}}</script>
    </head><body></body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "Midwest Valve Manufacturing",
    countryName: "United States Of America",
    companyAddress: "Not Available",
    state: "Not Available",
    city: "Not Available",
    emailId: "info@midwestvalve.com",
    secondaryEmailId: "",
    phoneNumber: "3125550144",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.midwestvalve-test.com/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(u.includes("linkedin.com") ? liHtml : homeHtml, u)
  });
  assert.strictEqual(res.data.companyAddress, "400 Industrial Parkway, Aurora, Illinois");
});

test("BusinessType: overrides false Manufacturer to Distributer when site distributes for manufacturers", () => {
  const html = `<html><body>
    <h1>Pacific Valve Supply</h1>
    <p>We are an authorized distributor and stocking distributor serving the manufacturing industry.</p>
    <p>We supply valves from leading manufacturers with full distribution network and distribution services.</p>
  </body></html>`;
  const checked = CrawlerEngine.applyBusinessTypeEligibilityRule({
    websiteStatus: "Working",
    businessType: "Manufacturer"
  }, html);
  assert.strictEqual(checked.businessType, "Distributer");
});

test("Address fetching: skips nav Headquarters heading, ignores Get Directions, and captures multi-line Address:", async () => {
  const homeHtml = `<html><body>
    <nav><a href="/contact">Headquarters</a></nav>
    <h1>Summit Precision Inc.</h1>
    <p>We manufacture precision gears.</p>
    <a href="/contact">Contact Us</a>
  </body></html>`;
  const contactHtml = `<html><body>
    <h2>Corporate Headquarters</h2>
    <p>500 Oak Ridge Drive<br>Madison, WI 53703</p>
    <p>Get Directions</p>
    <p>Tel: 608-555-0190 | Email: info@summitprecision.com</p>
  </body></html>`;
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.summitprecision-test.com/", {
    apiKey: "",
    fetchFn: async (u) => makeHtmlResponse(u.includes("contact") ? contactHtml : homeHtml, u)
  });
  assert.strictEqual(res.data.companyAddress, "500 Oak Ridge Drive Madison, Wisconsin");
});

test("jute.com.tw: ignores CJK-only Map Location/Address line, extracts full English Contact address, and classifies Manufacturer", async () => {
  const homeHtml = `<html><body>
    <h1>JUTE INDUSTRIAL CO., LTD.</h1>
    <p>Founded in 1975, JUTE Industrial Co., Ltd. specializes in vehicle lamp manufacturing and mass production with in-house design and production lines, serving as a qualified lighting supplier.</p>
    <a href="/contactus?lang=en">Contact</a>
    <a href="/about?lang=en">About</a>
  </body></html>`;
  const contactHtml = `<html><body>
    <p>No.621, Shenzhou Rd., Shengang Dist., Taichung City 42942, Taiwan</p>
    <p>886-4-25278105 | oversea@jute.com.tw</p>
    <iframe src="https://maps.google.com/maps?q=429%E8%87%BA%E4%B8%AD%E5%B8%82%E7%A5%9E%E5%B2%A1%E5%8D%80%E7%A5%9E%E6%B4%B2%E9%87%8C%E7%A5%9E%E6%B4%B2%E8%B7%AF621%E8%99%9F%E4%B9%85%E9%90%B5%E5%B7%A5%E6%A5%AD%E8%82%A1%E4%BB%BD%E6%9C%89%E9%99%90%E5%85%AC%E5%8F%B8&output=embed"></iframe>
  </body></html>`;
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.jute-test.com.tw/", {
    apiKey: "",
    fetchFn: async (u) => makeHtmlResponse(u.includes("contactus") ? contactHtml : homeHtml, u)
  });
  assert.strictEqual(res.data.businessType, "Manufacturer");
  assert.strictEqual(res.data.companyAddress, "Number621, Shenzhou Road, Shengang District, Taichung City");
  assert.strictEqual(res.data.state, "Not Available");
  assert.strictEqual(res.data.city, "Available");
});

test("Province suffix: strips AI-inserted unwanted 'Province' when source only has state/province name", async () => {
  const html = `<html><body>
    <h1>Suzhou Precision Machinery Co., Ltd.</h1>
    <p>We manufacture CNC machinery.</p>
    <p>No. 88, Jinshan Road, Suzhou, Jiangsu, China</p>
    <p>Email: sales@suzhouprec.com | Tel: +86-512-66668888</p>
  </body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "Suzhou Precision Machinery Company, Limited",
    countryName: "China",
    companyAddress: "Number 88, Jinshan Road, Suzhou, Jiangsu Province",
    state: "Available",
    city: "Available",
    emailId: "sales@suzhouprec.com",
    secondaryEmailId: "",
    phoneNumber: "51266668888",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.suzhouprec-test.com/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(html, u)
  });
  assert.strictEqual(res.data.companyAddress, "Number 88, Jinshan Road, Suzhou, Jiangsu");
  assert.strictEqual(res.data.state, "Available");
});

test("Mixed No.1 and No. 1 on the same website prefers spaced Number 1", async () => {
  const homeHtml = `<html><body>
    <h1>Apex Precision Machinery Co., Ltd.</h1>
    <p>Apex Precision Machinery Co., Ltd. is a leading CNC manufacturer.</p>
    <a href="/contact.html">Contact Us</a>
    <footer>Address: No.1, Sec.1, Gongye Rd., Taichung City, Taiwan</footer>
  </body></html>`;
  const contactHtml = `<html><body>
    <h1>Contact Us</h1>
    <p>Address: No. 1, Sec. 1, Gongye Rd., Taichung City, Taiwan</p>
    <p>Tel: +886-4-23501111 | Email: sales@apexprec-test.com</p>
  </body></html>`;
  const mockGemini = makeMockGemini({
    websiteStatus: "Working",
    notWorkingReason: "",
    businessType: "Manufacturer",
    companyProfile: "Available",
    companyName: "Apex Precision Machinery Company, Limited",
    countryName: "Taiwan",
    companyAddress: "Number1, Section1, Gongye Road, Taichung City",
    state: "Not Available",
    city: "Available",
    emailId: "sales@apexprec-test.com",
    secondaryEmailId: "",
    phoneNumber: "423501111",
    numberOfProducts: "3",
    productImages: "3",
    numberOfProductDescriptions: "3"
  });
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.apexprec-test.com/", {
    apiKey: "test",
    geminiClient: mockGemini,
    fetchFn: async (u) => makeHtmlResponse(u.includes("contact.html") ? contactHtml : homeHtml, u)
  });
  assert.strictEqual(res.data.companyAddress, "Number 1, Section 1, Gongye Road, Taichung City");
});

test("extractEmailsFromPdfBuffer joins split TJ text fragments inside FlateDecode streams", async () => {
  const zlib = require("zlib");
  const streamContent = "BT [(Email: ) (gfer) (guson@) (safeconveyor.com)] TJ ET";
  const compressed = zlib.deflateSync(Buffer.from(streamContent, "latin1"));
  const pdfBuf = Buffer.concat([
    Buffer.from("%PDF-1.4\n1 0 obj << /Filter /FlateDecode /Length " + compressed.length + " >>\nstream\n", "latin1"),
    compressed,
    Buffer.from("\nendstream\nendobj\n%%EOF", "latin1")
  ]);
  const parsed = await CrawlerEngine.extractEmailsFromPdfBuffer(pdfBuf);
  assert(parsed.emails.includes("gferguson@safeconveyor.com"), `Expected gferguson@safeconveyor.com, got: ${JSON.stringify(parsed.emails)}`);
});
