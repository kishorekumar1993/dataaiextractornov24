const assert = require("assert");
const CrawlerEngine = require("../crawlerEngine.js");
const GeminiClient = require("../geminiClient.js");

console.log("==========================================================");
console.log("   REAL-SITE END-TO-END ADDRESS & CRAWL REGRESSION SUITE  ");
console.log("==========================================================");

function makeHtmlResponse(html, finalUrl) {
  return {
    ok: true,
    status: 200,
    url: finalUrl,
    headers: { get: (h) => (h.toLowerCase() === "content-type" ? "text/html; charset=utf-8" : null) },
    text: async () => html
  };
}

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

async function runTests() {
  let passed = 0;
  let total = 0;

  async function test(name, fn) {
    total++;
    try {
      await fn();
      console.log(`• Test: ${name} ... PASSED`);
      passed++;
    } catch (err) {
      console.error(`• Test: ${name} ... FAILED`);
      console.error(err);
    }
  }

  // 1. yog.com.tw — Must NOT truncate "Taichung Industrial District, Taichung City"
  await test("yog.com.tw: Preserves full Taiwan address without truncating industrial district/city", async () => {
    const html = `<html><body>
      <h1>GAU JIING Industrial Co., Ltd.</h1>
      <p>No.46, 23rd Rd., Taichung Industrial District, Taichung City 40850, Taiwan.</p>
      <p>EMAIL: gaujing@gmail.com | TEL: +886-4-23502188</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.yog.com.tw", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Gau Jiing Industrial Co., Ltd.",
        countryName: "Taiwan",
        companyAddress: "No.46, 23rd Rd., Taichung Industrial District, Taichung City 40850, Taiwan.",
        state: "Not Available",
        city: "Available",
        emailId: "gaujing@gmail.com",
        secondaryEmailId: "",
        phoneNumber: "+886-4-23502188",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "Number 46, 23Rd Road, Taichung Industrial District, Taichung City");
    assert.strictEqual(res.data.state, "Not Available");
    assert.strictEqual(res.data.city, "Available");
  });

  // 2. mcmachinery.com — <select> country list stripped & no artificial comma on multi-line <Thoroughfare>\n<City>
  await test("mcmachinery.com: Strips <select> dropdown noise and preserves source-only commas", async () => {
    const optionsHtml = Array.from({ length: 240 }, (_, i) => `<option value="${i}">Country ${i}</option>`).join("");
    const html = `<html><body>
      <form><select name="country">${optionsHtml}</select></form>
      <div>MC Machinery Systems, Inc.</div>
      <div>85 Northwest Point Blvd.\nElk Grove Village, IL 60007</div>
      <div>Main Phone: 630-860-4210 | sales@mcmachinery.com</div>
    </body></html>`;
    const text = CrawlerEngine.cleanHtmlToText(html);
    assert(!text.includes("Country 239"), "<select> options must be stripped");

    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.mcmachinery.com", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "MC Machinery Systems, Inc.",
        countryName: "United States Of America",
        companyAddress: "85 Northwest Point Boulevard Elk Grove Village, Illinois",
        state: "Available",
        city: "Available",
        emailId: "sales@mcmachinery.com",
        secondaryEmailId: "",
        phoneNumber: "630-860-4210",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "85 Northwest Point Boulevard Elk Grove Village, Illinois");
  });

  // 3. anson-hyd.com — CJK company fragments stripped from address
  await test("anson-hyd.com: Strips CJK company name fragments from address", async () => {
    const html = `<html><body>
      <div>ANSON Hydraulics Industrial Co., Ltd.</div>
      <div>No. 2, Wugong 2nd Rd., Wufeng Dist., Taichung City, Taiwan</div>
      <div>sales@anson-hyd.com | 04-23335286</div>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.anson-hyd.com", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Anson Hydraulics Industrial Co., Ltd.",
        countryName: "Taiwan",
        companyAddress: "No. 2, Wugong 2nd Rd., 2號安頌液壓工業股份有限公司/ANSON Hydraulics Industrial Co., Wufeng Dist., Taichung City",
        state: "Not Available",
        city: "Available",
        emailId: "sales@anson-hyd.com",
        secondaryEmailId: "",
        phoneNumber: "423335286",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert(!/[\u4e00-\u9fff]/.test(res.data.companyAddress), `Must not contain CJK: ${res.data.companyAddress}`);
    assert(!/ANSON/i.test(res.data.companyAddress), `Must not contain company fragment: ${res.data.companyAddress}`);
    assert(res.data.companyAddress.includes("Number 2, Wugong 2Nd Road"), `Got: ${res.data.companyAddress}`);
  });

  // 4. store-rite.com — Deduplicates ", ON, Ontario" and title-cases hyphenated company name
  await test("store-rite.com: Deduplicates province code + full name and normalizes Store-Rite", async () => {
    const html = `<html><body>
      <div>Store-rite Systems Inc.</div>
      <div>1090 Meyerside Drive, Mississauga, ON L5T 1J4, Canada</div>
      <div>info@store-rite.com | 905-670-5121</div>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.store-rite.com", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Store-rite Systems Inc.",
        countryName: "Canada",
        companyAddress: "1090 Meyerside Drive, Mississauga, ON, Ontario",
        state: "Available",
        city: "Available",
        emailId: "info@store-rite.com",
        secondaryEmailId: "",
        phoneNumber: "9056705121",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "1090 Meyerside Drive, Mississauga, Ontario");
    assert.strictEqual(res.data.companyName, "Store-Rite Systems Incorporated");
  });

  // 5. wfenergycontrols.com.au — Strips hallucinated Number & expands WA -> Western Australia & Pty Ltd -> Proprietary Limited
  await test("wfenergycontrols.com.au: Strips hallucinated Number, expands WA and Pty Ltd", async () => {
    const html = `<html><body>
      <div>WF Energy Controls Pty Ltd</div>
      <div>38-46 Sparks Road, Henderson WA 6166, Australia</div>
      <div>sales@wfenergycontrols.com.au</div>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("https://www.wfenergycontrols.com.au", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "WF Energy Controls Pty Ltd",
        countryName: "Australia",
        companyAddress: "Number 38 - 46 Sparks Road, Henderson, WA 6166",
        state: "Available",
        city: "Available",
        emailId: "sales@wfenergycontrols.com.au",
        secondaryEmailId: "",
        phoneNumber: "",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "38-46 Sparks Road, Henderson Western Australia");
    assert.strictEqual(res.data.companyName, "WF Energy Controls Proprietary Limited");
  });

  // 6. All countries allowed — South Korea ccTLD (.co.kr) proceeds to AI extraction normally
  await test("All countries allowed (.co.kr): Proceeds to AI extraction as Working", async () => {
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.example.co.kr", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse("<html><body><h1>Seoul Tech Co., Ltd.</h1><p>100 Gangnam-daero, Seoul, South Korea</p></body></html>", u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Seoul Tech Company, Limited",
        countryName: "South Korea",
        companyAddress: "100 Gangnam-daero, Seoul",
        state: "Available",
        city: "Available",
        emailId: "",
        secondaryEmailId: "",
        phoneNumber: "",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.websiteStatus, "Working");
    assert.strictEqual(res.data.countryName, "South Korea");
  });

  // 7. JSON-LD PostalAddress safety net: recovers full address when AI truncates to street only
  await test("JSON-LD PostalAddress safety net: Recovers full address when AI truncates", async () => {
    const html = `<html><head>
      <script type="application/ld+json">{"@context":"https://schema.org","@type":"LocalBusiness","name":"GAU JIING Industrial Co., Ltd.","address":{"@type":"PostalAddress","streetAddress":"No.46, 23rd Rd., Taichung Industrial District, Taichung City 40850, Taiwan.","addressLocality":"Taichung City","addressRegion":"TXQ","postalCode":"40850","addressCountry":"TW"}}</script>
    </head><body><p>No.46, 23rd Rd., Taichung Industrial District, Taichung City 40850, Taiwan.</p></body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.yog-jsonld-test.com.tw", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Gau Jiing Industrial Co., Ltd.",
        countryName: "Taiwan",
        companyAddress: "Number 46, 23rd Road",
        state: "Not Available",
        city: "Available",
        emailId: "",
        secondaryEmailId: "",
        phoneNumber: "",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "Number 46, 23Rd Road, Taichung Industrial District, Taichung City");
  });

  // 8. SPA contact page renderTabFallback when static fetch returns empty shell
  await test("SPA contact page: Uses renderTabFallback when static contact page has no text", async () => {
    const mainHtml = `<html><body><h1>SPA Corp</h1><a href="/contact">Contact Us</a><p>Leading industrial equipment manufacturer since 1995.</p></body></html>`;
    const staticContactShell = `<html><body><div id="root"></div><script src="/app.js"></script></body></html>`;
    const renderedContactHtml = `<html><body><div id="root"><p>100 Innovation Way, Austin, TX 78701</p><p>sales@spacorp.com | 512-555-0199</p></div></body></html>`;
    let tabFallbackCalled = false;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.spacorp-test.com", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(u.includes("/contact") ? staticContactShell : mainHtml, u),
      renderTabFallback: async (u) => {
        if (u.includes("/contact")) {
          tabFallbackCalled = true;
          return renderedContactHtml;
        }
        return "";
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "SPA Corp",
        countryName: "United States Of America",
        companyAddress: "100 Innovation Way, Austin, TX 78701",
        state: "Available",
        city: "Available",
        emailId: "sales@spacorp.com",
        secondaryEmailId: "",
        phoneNumber: "5125550199",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(tabFallbackCalled, true);
    assert.strictEqual(res.data.companyAddress, "100 Innovation Way, Austin, Texas");
  });

  // 9. India address: Strips 6-digit PIN code while preserving Sector & State
  await test("India address: Strips PIN code and preserves Sector & Uttar Pradesh", async () => {
    const html = `<html><body><p>B-14, Sector - 3, Noida - 201301, Uttar Pradesh, India</p><p>info@indiacorp.in</p></body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.indiacorp-test.in", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "India Corp",
        countryName: "India",
        companyAddress: "B-14, Sector - 3, Noida - 201301, Uttar Pradesh, India",
        state: "Available",
        city: "Available",
        emailId: "info@indiacorp.in",
        secondaryEmailId: "",
        phoneNumber: "",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "B-14, Sector - 3, Noida, Uttar Pradesh");
  });

  // 10. UK address: Strips UK postcode and preserves County when explicitly present
  await test("UK address: Strips postcode NR6 6NN and preserves Norfolk", async () => {
    const html = `<html><body><p>Unit 5, Hurricane Way, Norwich, Norfolk, NR6 6NN, United Kingdom</p></body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.ukcorp-test.co.uk", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "UK Corp Ltd",
        countryName: "United Kingdom",
        companyAddress: "Unit 5, Hurricane Way, Norwich, Norfolk, NR6 6NN, United Kingdom",
        state: "Available",
        city: "Available",
        emailId: "",
        secondaryEmailId: "",
        phoneNumber: "",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "Unit 5, Hurricane Way, Norwich, Norfolk");
    assert.strictEqual(res.data.state, "Available");
  });

  // 11. johnbeavan.com (UK) variant A: AI returns "Parsons Hall, Kyre, Tenbury Wells" -> recovers Farm + Worc -> Worcestershire
  await test("johnbeavan.com (UK) variant A: Recovers Farm qualifier and Worc -> Worcestershire", async () => {
    const mainHtml = `<html><body><p>John Beavan Ltd, Parsons Hall, Kyre, Tenbury Wells, Worc WR15 8RW</p><a href="/contact/">Contact</a></body></html>`;
    const contactHtml = `<html><body><p>Address: John Beavan Cabinet Makers, Parsons Hall Farm, Tenbury Wells WR15 8RW</p><p>John Beavan Ltd, Parsons Hall, Kyre, Tenbury Wells, Worc WR15 8RW</p><p>info@johnbeavan.com | 01885 410549</p></body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.johnbeavan.com", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(u.includes("/contact") ? contactHtml : mainHtml, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "John Beavan Limited",
        countryName: "United Kingdom",
        companyAddress: "Parsons Hall, Kyre, Tenbury Wells",
        state: "Not Available",
        city: "Available",
        emailId: "info@johnbeavan.com",
        secondaryEmailId: "",
        phoneNumber: "1885410549",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "Parsons Hall Farm, Kyre, Tenbury Wells, Worcestershire");
    assert.strictEqual(res.data.state, "Not Available");
  });

  // 12. johnbeavan.com (UK) variant B: AI returns Contact Page "Parsons Hall Farm, Tenbury Wells" -> Map merges Kyre + Worc -> Worcestershire
  await test("johnbeavan.com (UK) variant B: Contact Farm + Map Kyre/Worc merges to complete UK address", async () => {
    const mainHtml = `<html><body><p>John Beavan Ltd, Parsons Hall, Kyre, Tenbury Wells, Worc WR15 8RW</p><a href="/contact/">Contact</a></body></html>`;
    const contactHtml = `<html><body><p>Address: John Beavan Cabinet Makers, Parsons Hall Farm, Tenbury Wells WR15 8RW</p><p>John Beavan Ltd, Parsons Hall, Kyre, Tenbury Wells, Worc WR15 8RW</p><iframe src="https://maps.google.com/maps?q=John+Beavan+Ltd,+Parsons+Hall,+Kyre,+Tenbury+Wells,+Worc+WR15+8RW"></iframe></body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.johnbeavan.com", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(u.includes("/contact") ? contactHtml : mainHtml, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "John Beavan Limited",
        countryName: "United Kingdom",
        companyAddress: "Parsons Hall Farm, Tenbury Wells",
        state: "Not Available",
        city: "Available",
        emailId: "info@johnbeavan.com",
        secondaryEmailId: "",
        phoneNumber: "1885410549",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "Parsons Hall Farm, Kyre, Tenbury Wells, Worcestershire");
    assert.strictEqual(res.data.state, "Not Available");
  });

  // 13. fonray.com (Taiwan): Auto-switches from Chinese homepage to en/index.html -> en/contacts.html
  await test("fonray.com (Taiwan): Auto-switches to official English version (en/index.html -> en/contacts.html)", async () => {
    const zhHtml = `<html lang="zh-Hant-TW"><body>
      <a href="en/index.html">English</a>
      <p>台中市大里區瑞城一街 125 巷 12 號</p>
    </body></html>`;
    const enIndexHtml = `<html lang="en"><body>
      <h1>FONRAY Enterprise Co., Ltd.</h1>
      <a href="about.html">About Us</a>
      <a href="contacts.html">Contact Us</a>
    </body></html>`;
    const enContactsHtml = `<html lang="en"><body>
      <p>Address: No. 12, Ln. 125, Ruicheng 1st St., Dali Dist., Taichung City 412, Taiwan</p>
      <p>Email: fonray@fonray.com | Tel: +886 4 2496 3308</p>
    </body></html>`;
    let crawledEnContacts = false;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.fonray.com", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("/en/contacts.html")) { crawledEnContacts = true; return makeHtmlResponse(enContactsHtml, u); }
        if (u.includes("/en/index.html")) return makeHtmlResponse(enIndexHtml, u);
        return makeHtmlResponse(zhHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "FONRAY Enterprise Co., Ltd.",
        countryName: "Taiwan",
        companyAddress: "No. 12, Ln. 125, Ruicheng 1st St., Dali Dist., Taichung City 412, Taiwan",
        state: "Not Available",
        city: "Available",
        emailId: "fonray@fonray.com",
        secondaryEmailId: "",
        phoneNumber: "424963308",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(crawledEnContacts, true, "Must switch to English version and crawl en/contacts.html");
    assert.strictEqual(res.data.companyAddress, "Number 12, Lane 125, Ruicheng 1St Street, Dali District, Taichung City");
    assert.strictEqual(res.data.state, "Not Available");
    assert.strictEqual(res.data.city, "Available");
  });

  // 14. dwyermfg.com (Canada): Recovers Contact Page intermediate municipality "Huron East" dropped by Footer/Map
  await test("dwyermfg.com (Canada): Recovers intermediate municipality Huron East from Contact Page", async () => {
    const mainHtml = `<html><body><a href="/contact">Contact</a><footer>43709 Summerhill Road\nDublin, Ontario N0K 1E0 Canada</footer></body></html>`;
    const contactHtml = `<html><body>
      <p>43709 Summerhill Road\nDublin, Huron East, Ontario, Canada</p>
      <p>info@dwyermfg.com | 519-527-2285</p>
      <iframe src="https://maps.google.com/maps?q=43709+Summerhill+Rd,+Dublin,+ON+N0K+1E0"></iframe>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("https://www.dwyermfg.com/", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(u.includes("/contact") ? contactHtml : mainHtml, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Dwyer Manufacturing Limited",
        countryName: "Canada",
        companyAddress: "43709 Summerhill Road, Dublin, Ontario",
        state: "Available",
        city: "Available",
        emailId: "info@dwyermfg.com",
        secondaryEmailId: "",
        phoneNumber: "5195272285",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "43709 Summerhill Road, Dublin, Huron East, Ontario");
    assert.strictEqual(res.data.state, "Available");
    assert.strictEqual(res.data.city, "Available");
  });

  // 15. mipuk.com (UK): Uses the physical WF postcode to identify England; ignores registration boilerplate
  await test("mipuk.com (UK): Uses the physical address to identify England", async () => {
    const html = `<html><body>
      <p>Morton Industrial Plastics Ltd</p>
      <p>Yorkshire-based and serving customers across the UK. All products designed and manufactured in the UK.</p>
      <p>Unit 1, Heckmondwike, WF16 9JG</p>
      <footer>Registered in England No.4215217 | mail@mipuk.com</footer>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.mipuk.com", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Morton Industrial Plastics Limited",
        countryName: "England",
        companyAddress: "Unit 1, Heckmondwike, WF16 9JG",
        state: "Not Available",
        city: "Available",
        emailId: "mail@mipuk.com",
        secondaryEmailId: "",
        phoneNumber: "",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.countryName, "England");
    assert.strictEqual(res.data.companyAddress, "Unit 1, Heckmondwike");
  });

  // 16. peterjonesilg.co.uk (UK): Address has "Wales, UK" -> keeps countryName = "Wales" even after stripping Wales, UK from companyAddress
  await test("peterjonesilg.co.uk (UK): Preserves countryName = 'Wales' when address block has Wales, UK", async () => {
    const html = `<html><body>
      <p>Peter Jones (ILG) Limited</p>
      <p>Abergavenny\nNP7 5LU\nWales, UK</p>
      <p>sales@peterjonesilg.co.uk</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("https://www.peterjonesilg.co.uk/", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Peter Jones ILG Limited",
        countryName: "England",
        companyAddress: "Lower Monk Street Abergavenny",
        state: "Not Available",
        city: "Available",
        emailId: "sales@peterjonesilg.co.uk",
        secondaryEmailId: "",
        phoneNumber: "",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.countryName, "Wales");
    assert.strictEqual(res.data.companyAddress, "Lower Monk Street Abergavenny");
  });

  // 17. hpclaser.co.uk (UK): Strips company-name segment "HPC Laser", deduplicates Ainley/Ainley's and Ainley Bottom/Ainley Btm
  await test("hpclaser.co.uk (UK): Strips HPC Laser and deduplicates Ainley's & Ainley Btm", async () => {
    const html = `<html><body>
      <p>HPC Laser Ltd</p>
      <p>Unit B, Ainley Industrial Estate, Ainley Bottom, Elland, Halifax, West Yorkshire, HX5 9JP</p>
      <p>sales@hpclaser.co.uk | 01422 310800</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.hpclaser.co.uk", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Hpc Laser Limited",
        countryName: "United Kingdom",
        companyAddress: "Unit B, HPC Laser, Ainley Industrial Estate, Ainley’s Industrial Estate, Ainley Bottom, Elland, Ainley Btm, Halifax, West Yorkshire",
        state: "Available",
        city: "Available",
        emailId: "sales@hpclaser.co.uk",
        secondaryEmailId: "",
        phoneNumber: "1422310800",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "Unit B, Ainley Industrial Estate, Ainley Bottom, Elland, Halifax, West Yorkshire");
    assert.strictEqual(res.data.state, "Available");
    assert.strictEqual(res.data.city, "Available");
  });

  // 18. newfoton.com (China): Detects <select><option value=".../en/index.html">English</option> and crawls en/company/contact.html
  await test("newfoton.com (China): Switches via <select><option> English dropdown to en/company/contact.html", async () => {
    const ruHtml = `<html><body>
      <select name="selLang" onchange="window.location = this.value;">
        <option selected="selected">Languages...</option>
        <option value="http://newfoton.com/en/index.html">English</option>
        <option value="http://newfoton.com/index.html">Russian</option>
      </select>
      <p>Anshan Newfoton Precision Transmission Co., Ltd</p>
      <a href="/company/contact.html">контакты</a>
    </body></html>`;
    const enIndexHtml = `<html><body>
      <p>Newfoton Precision Transmission</p>
      <a href="/en/company/contact.html">Contact us</a>
    </body></html>`;
    const enContactHtml = `<html><body>
      <p>Newfoton Group Limited</p>
      <p>Location: Industrial Park, South of Taida Road, Taian Town, Taian County, Anshan City, Liaoning Province, China.</p>
      <p>E-mail: info@newfoton.com | Tel: +86 13050062025</p>
    </body></html>`;
    let crawledEnContact = false;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://newfoton.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("/en/company/contact.html")) { crawledEnContact = true; return makeHtmlResponse(enContactHtml, u); }
        if (u.includes("/en/index.html")) return makeHtmlResponse(enIndexHtml, u);
        return makeHtmlResponse(ruHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Newfoton Group Limited",
        countryName: "China",
        companyAddress: "Industrial Park, South of Taida Road, Taian Town, Taian County, Anshan City, Liaoning Province, China.",
        state: "Available",
        city: "Available",
        emailId: "info@newfoton.com",
        secondaryEmailId: "",
        phoneNumber: "13050062025",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(crawledEnContact, true, "Must switch via <select> dropdown and crawl en/company/contact.html");
    assert.strictEqual(res.data.companyAddress, "Industrial Park, South Of Taida Road, Taian Town, Taian County, Anshan City, Liaoning Province");
    assert.strictEqual(res.data.state, "Available");
    assert.strictEqual(res.data.city, "Available");
  });

  // 19. cell-cn.com (China): Switches via /enindex.htm and preserves Number 345 from Add:NO.345
  await test("cell-cn.com (China): Switches to /enindex.htm and preserves Number 345", async () => {
    const zhHtml = `<html><body><a href="/enindex.htm">English</a><p>宜兴市晶科光学仪器有限公司</p></body></html>`;
    const enIndexHtml = `<html><body><p>Yixing Jingke Optical Instrument Co., Ltd.</p><a href="/html/enlxwm/">Contact</a></body></html>`;
    const enContactHtml = `<html><body><p>Add:NO.345 EZHOUNAN ROAD HEQIAOTOWN YIXINGCITY JIANGSU PROVINCE CHINA</p><p>Email:jingke@cell-cn.com</p></body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.cell-cn.com", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("/html/enlxwm/")) return makeHtmlResponse(enContactHtml, u);
        if (u.includes("/enindex.htm")) return makeHtmlResponse(enIndexHtml, u);
        return makeHtmlResponse(zhHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Yixing Jingke Optical Instrument Co., Ltd.",
        countryName: "China",
        companyAddress: "Add:NO.345 EZHOUNAN ROAD HEQIAOTOWN YIXINGCITY JIANGSU PROVINCE CHINA",
        state: "Available",
        city: "Available",
        emailId: "jingke@cell-cn.com",
        secondaryEmailId: "",
        phoneNumber: "51087801818",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert(res.data.companyAddress.startsWith("Number 345 "), `Expected Number 345, got: ${res.data.companyAddress}`);
  });

  // 20. szelitefurniture.com (China): Restores missing "City" word ("Suzhou" -> "Suzhou City")
  await test("szelitefurniture.com (China): Restores missing City suffix (Suzhou -> Suzhou City)", async () => {
    const html = `<html><body><p>Add: Wanli Road, Xiangcheng District, Suzhou City, China.</p></body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.szelitefurniture.com", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Suzhou Elite Furniture Co., Ltd.",
        countryName: "China",
        companyAddress: "Wanli Road, Xiangcheng District, Suzhou",
        state: "Not Available",
        city: "Available",
        emailId: "",
        secondaryEmailId: "",
        phoneNumber: "",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "Wanli Road, Xiangcheng District, Suzhou City");
  });

  // 21. chinamappower.com (China): Strips "Add: Factory add. :" label cleanly
  await test("chinamappower.com (China): Strips Add: Factory add. : label cleanly", async () => {
    const html = `<html><body><p>Add: Factory add. :Southwest of Shanshui Road And Zhanbei Street, Zhuliu Industrial Park,Changle,Weifang,China</p></body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.chinamappower.com", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Weifang Map Power Co., Ltd.",
        countryName: "China",
        companyAddress: "Add: Factory add. :Southwest of Shanshui Road And Zhanbei Street, Zhuliu Industrial Park, Changle, Weifang, China",
        state: "Not Available",
        city: "Available",
        emailId: "cindy@chinamappower.com",
        secondaryEmailId: "",
        phoneNumber: "5368502890",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "Southwest Of Shanshui Road And Zhanbei Street, Zhuliu Industrial Park, Changle, Weifang");
  });

  // 22. wicksensor.com (China): Restores missing "City" and "Province" suffixes across all segments
  await test("wicksensor.com (China): Restores Zhongshan City and Guangdong Province", async () => {
    const html = `<html><body><p>No. 6 Jingtou Street, Simen Village, Huoju Developing Area, Zhongshan City, Guangdong Province, China 528437</p></body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.wicksensor.com", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Wick Electronic Company Limited",
        countryName: "China",
        companyAddress: "Number 6 Jingtou Street, Simen Village, Huoju Developing Area, Zhongshan, Guangdong",
        state: "Available",
        city: "Available",
        emailId: "sales@wicksensor.com",
        secondaryEmailId: "",
        phoneNumber: "76085596679",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "Number 6 Jingtou Street, Simen Village, Huoju Developing Area, Zhongshan City, Guangdong Province");
  });

  // 23. tjdj.com (China): Switches via /en/default.asp -> /en/contact.asp, strips "Add：" / "Company address :", and never invents City/Province
  await test("tjdj.com (China): Switches to /en/default.asp -> /en/contact.asp and does not invent City/Province", async () => {
    const zhHtml = `<html><body><a href="/en/default.asp">English</a><a href="/contact.asp">Contact</a></body></html>`;
    const enHome = `<html><body><h1>Tianjin Fu Heng Motor Co., Ltd.</h1><a href="/en/contact.asp">Contact us</a></body></html>`;
    const enContact = `<html><body>
      <p>Tianjin fu heng motor co., LTD</p>
      <p>Company address : Liudong Road, Beichen District, Tianjin</p>
      <p>Add：Liudong Road, Beichen District, Tianjin</p>
      <p>E-mail:tj-fuheng@126.com | TEL:022-26341383</p>
    </body></html>`;
    let crawledEnContact = false;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.tjdj.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("/en/contact.asp")) { crawledEnContact = true; return makeHtmlResponse(enContact, u); }
        if (u.includes("/en/default.asp")) return makeHtmlResponse(enHome, u);
        return makeHtmlResponse(zhHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Tianjin Fu Heng Motor Co., Ltd.",
        countryName: "China",
        companyAddress: "Liudong Road, Beichen District, Tianjin City",
        state: "Not Available",
        city: "Available",
        emailId: "tj-fuheng@126.com",
        secondaryEmailId: "",
        phoneNumber: "2226341383",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(crawledEnContact, true);
    assert.strictEqual(res.data.companyAddress, "Liudong Road, Beichen District, Tianjin");
  });

  // 24. panshengstone.com (China): Preserves/restores "#" in "1901#" when AI drops it
  await test("panshengstone.com (China): Preserves and restores '#' in '1901#'", async () => {
    const homeHtml = `<html><body><h1>China Pansheng Stone Co., Ltd.</h1><a href="/contact-us.html">Contact Us</a></body></html>`;
    const contactHtml = `<html><body>
      <h2>Our Office</h2>
      <p>Phone: 0086-592 5969762</p>
      <p>Email: Sales@panshengstone.com</p>
      <p>Address:1901#, NO.7 Building, Kwan-yin Mountain, Business Center, Siming District, Xiamen, China 361008</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("https://www.panshengstone.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("contact-us.html")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "China Pansheng Stone Co., Ltd.",
        countryName: "China",
        companyAddress: "1901, NO.7 Building, Kwan-yin Mountain, Business Center, Siming District, Xiamen",
        state: "Not Available",
        city: "Available",
        emailId: "Sales@panshengstone.com",
        secondaryEmailId: "",
        phoneNumber: "5925969762",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "1901#, Number 7 Building, Kwan-Yin Mountain, Business Center, Siming District, Xiamen");
  });

  // 25. victorytest.com (China): Restores "Number 2-9" and trailing "Shandong" from Contact Us even if AI drops No. or picks shorter footer
  await test("victorytest.com (China): Restores Number 2-9 and Shandong from Contact Us", async () => {
    const homeHtml = `<html><body>
      <h1>Jinan Victory Instrument Co., Ltd.</h1>
      <a href="/contact-us/">Contact Us</a>
      <footer><p>Address: No. 2-9 Qilihe Road, Licheng District, Jinan, China</p></footer>
    </body></html>`;
    const contactHtml = `<html><body>
      <p>JINAN VICTORY INSTRUMENT CO., LTD</p>
      <p>Add: No. 2-9 Qilihe Road, Licheng District, Jinan, Shandong, China. Post Code: 250100</p>
      <p>Tel: +86-531-68656375</p>
      <p>E-mail: sales@victorytest.com, info@victorytest.com</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("https://www.victorytest.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("contact-us")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Jinan Victory Instrument Co., Ltd.",
        countryName: "China",
        companyAddress: "2-9 Qilihe Road, Licheng District, Jinan",
        state: "Available",
        city: "Available",
        emailId: "sales@victorytest.com",
        secondaryEmailId: "info@victorytest.com",
        phoneNumber: "53168656375",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "Number 2-9 Qilihe Road, Licheng District, Jinan, Shandong");
  });

  // 26. xinyun-stone.com (China): Restores "2nd" when AI spells it out as "Second"
  await test("xinyun-stone.com (China): Keeps '2nd' and restores it if AI outputs 'Second'", async () => {
    const zhHomeHtml = `<html><body>
      <h1>新云石业（云浮）有限公司</h1>
      <a href="https://xinyun.xinyun-stone.com/">EN/英</a>
      <a href="/contact/">联系我们</a>
    </body></html>`;
    const enHomeHtml = `<html><body>
      <h1>Xinyun Stone Industry Yunfu Co., Ltd.</h1>
      <p>We are a leading artificial quartz stone manufacturer and exporter with modern automated production lines.</p>
      <a href="/contact/">Contact Us</a>
      <footer><p>Address：North 2nd Road, Hekou Chucheng Industrial Zone, Yuncheng District, Yunfu City, Guangdong Province, China</p></footer>
    </body></html>`;
    const contactHtml = `<html><body>
      <p>Address：North 2nd Road, Hekou Chucheng Industrial Zone, Yuncheng District, Yunfu City, Guangdong Province, China</p>
      <p>Mailbox：master@xinyun-stone.com</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.xinyun-stone.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("xinyun.xinyun-stone.com") && u.includes("/contact/")) return makeHtmlResponse(contactHtml, u);
        if (u.includes("xinyun.xinyun-stone.com")) return makeHtmlResponse(enHomeHtml, u);
        return makeHtmlResponse(zhHomeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Xinyun Stone Industry Yunfu Co., Ltd.",
        countryName: "China",
        companyAddress: "North Second Road, Hekou Chucheng Industrial Zone, Yuncheng District, Yunfu City, Guangdong Province",
        state: "Available",
        city: "Available",
        emailId: "master@xinyun-stone.com",
        secondaryEmailId: "",
        phoneNumber: "7668557301",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "North 2Nd Road, Hekou Chucheng Industrial Zone, Yuncheng District, Yunfu City, Guangdong Province");
  });

  // 27. craftoy.com (China): Preserves "Dongguan City" across multi-line <br> address blocks on Contact Page
  await test("craftoy.com (China): Preserves Dongguan City across multi-line <br> address block", async () => {
    const homeHtml = `<html><body>
      <h1>Redshift Industries Ltd</h1>
      <p>We are a precision toy and craft manufacturer and exporter.</p>
      <a href="/contact.html">Contact Us</a>
      <footer><p>Dongguan, China</p></footer>
    </body></html>`;
    const contactHtml = `<html><body>
      <h3>China Factory</h3>
      <p>No. 7, Louxia Industrial Area<br>Puxin Village, Shipai Town,<br>Dongguan City, China</p>
      <p>+852 22426116</p>
      <p>sales@rs-in.com</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.craftoy.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("contact.html")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Redshift Industries Ltd",
        countryName: "China",
        companyAddress: "Number 7, Louxia Industrial Area Puxin Village, Shipai Town, Dongguan City",
        state: "Available",
        city: "Available",
        emailId: "sales@rs-in.com",
        secondaryEmailId: "",
        phoneNumber: "85222426116",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "Number 7, Louxia Industrial Area Puxin Village, Shipai Town, Dongguan City");
  });

  // 28. ht-heater.com (China): Skips/removes Chinese pinyin map duplicates (Ting Hu Qu, Yan Cheng Shi, Jiang Su Sheng)
  await test("ht-heater.com (China): Skips pinyin duplicates from embedded map", async () => {
    const homeHtml = `<html><body>
      <h1>Yancheng Hongtai Alloy Electric Apparatus Co., Ltd.</h1>
      <p>We are an industrial electric heater manufacturer and exporter.</p>
      <a href="/contact-us">Contact Us</a>
    </body></html>`;
    const contactHtml = `<html><body>
      <p>Address: Zhongjian Building, Tinghu District, Yancheng City, Jiangsu Province-China</p>
      <p>Phone: +8613305101838 | Email: sales@ht-heater.com</p>
      <iframe src="https://maps.google.com/maps?q=Zhongjian+Building,+Ting+Hu+Qu,+Yan+Cheng+Shi,+Jiang+Su+Sheng,+China"></iframe>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.ht-heater.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("contact-us")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Yancheng Hongtai Alloy Electric Apparatus Co., Ltd.",
        countryName: "China",
        companyAddress: "Zhongjian Building, Tinghu District, Yancheng City, Jiangsu Province",
        state: "Available",
        city: "Available",
        emailId: "sales@ht-heater.com",
        secondaryEmailId: "",
        phoneNumber: "13305101838",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "Zhongjian Building, Tinghu District, Yancheng City, Jiangsu Province");
  });

  // 29. burleighbars.com.au (Australia): Recovers Contact Page City "Gold Coast" between "Burleigh Heads 4220" and "Queensland"
  await test("burleighbars.com.au (Australia): Recovers Gold Coast alongside Burleigh Heads and Queensland", async () => {
    const homeHtml = `<html><body>
      <h1>Burleigh Bars</h1>
      <p>We are an Australian manufacturer of custom motorcycle handlebars and accessories.</p>
      <a href="/contact/">Contact</a>
    </body></html>`;
    const contactHtml = `<html><body>
      <p>Call Us +61 7 5593 7720</p>
      <p>Email us info@burleighbars.com.au</p>
      <p>Find us 2/16 Ern Harley Drive, Burleigh Heads 4220, Gold Coast, Australia</p>
      <iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3519.46!2d153.41!3d-28.10!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x6b9103223740bcfb%3A0x60087f9780a73146!2sGrevillea%20Gardens%20-%20Burleigh%20Heads%2C%20Unit%202%2F16%20Ern%20Harley%20Dr%2C%20Burleigh%20Heads%20QLD%204220%2C%20Australia"></iframe>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.burleighbars.com.au/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("/contact/")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Burleigh Bars",
        countryName: "Australia",
        companyAddress: "2/16 Ern Harley Drive, Burleigh Heads, Gold Coast, Queensland",
        state: "Available",
        city: "Available",
        emailId: "info@burleighbars.com.au",
        secondaryEmailId: "",
        phoneNumber: "755937720",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "Grevillea Gardens - Burleigh Heads, Unit 2/16 Ern Harley Drive, Burleigh Heads, Gold Coast, Queensland");
  });

  // 30. burleighbars.com.au (Australia): Never duplicates "Unit 2/16 Ern Harley Dr" alongside "2/16 Ern Harley Drive"
  await test("burleighbars.com.au (Australia): Upgrades 2/16 Ern Harley Drive to Unit 2/16 Ern Harley Drive without duplicating", async () => {
    const homeHtml = `<html><body>
      <h1>Burleigh Bars</h1>
      <p>We are an Australian manufacturer of custom motorcycle handlebars and accessories.</p>
      <a href="/contact/">Contact</a>
    </body></html>`;
    const contactHtml = `<html><body>
      <p>Find us 2/16 Ern Harley Drive, Burleigh Heads 4220, Gold Coast, Australia</p>
      <iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3519.46!2d153.41!3d-28.10!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x6b9103223740bcfb%3A0x60087f9780a73146!2sGrevillea%20Gardens%20-%20Burleigh%20Heads%2C%20Unit%202%2F16%20Ern%20Harley%20Dr%2C%20Burleigh%20Heads%20QLD%204220%2C%20Australia"></iframe>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.burleighbars.com.au/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("/contact/")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Burleigh Bars",
        countryName: "Australia",
        companyAddress: "Grevillea Gardens - Burleigh Heads, 2/16 Ern Harley Drive, Burleigh Heads, Gold Coast, Queensland",
        state: "Available",
        city: "Available",
        emailId: "info@burleighbars.com.au",
        secondaryEmailId: "",
        phoneNumber: "755937720",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "Grevillea Gardens - Burleigh Heads, Unit 2/16 Ern Harley Drive, Burleigh Heads, Gold Coast, Queensland");
  });

  // 31. humedoors.com.au (Australia): Strips unwanted commas across line-break ("120 Hume Highway\nLansvale NSW 2166")
  await test("humedoors.com.au (Australia): Strips unwanted AI commas when source has no commas", async () => {
    const homeHtml = `<html><body>
      <h1>Hume Doors &amp; Timber</h1>
      <p>Australia's largest timber door manufacturer and supplier.</p>
      <a href="/contact">Contact Us</a>
    </body></html>`;
    const contactHtml = `<html><body>
      <h3>New South Wales (NSW)</h3>
      <p>Sydney Office &amp; Showroom</p><p>120 Hume Highway</p><p>Lansvale</p><p>NSW 2166</p>
      <p>(02) 9794 1111</p>
      <p>info@humedoors.com.au</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.humedoors.com.au/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("/contact")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Hume Doors & Timber",
        countryName: "Australia",
        companyAddress: "120 Hume Highway, Lansvale, New South Wales",
        state: "Available",
        city: "Available",
        emailId: "info@humedoors.com.au",
        secondaryEmailId: "",
        phoneNumber: "297941111",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "120 Hume Highway Lansvale New South Wales");
  });

  // 32. Australian comma-free multi-line address with dotted N.S.W. and trailing Sydney
  await test("Australia (Dural/Sydney): Expands N.S.W., keeps Sydney, and strips AI commas when source has no commas", async () => {
    const homeHtml = `<html><body>
      <h1>Sydney Precision Doors Pty Ltd</h1>
      <p>Australian manufacturer and supplier of timber and steel doors.</p>
      <a href="/contact.html">Contact</a>
    </body></html>`;
    const contactHtml = `<html><body>
      <p>6 Edwards Rd</p><p>Dural</p><p>N.S.W. 2158</p><p>Sydney</p><p>Australia</p>
      <p>Tel: +61 2 9651 1234</p>
      <p>Email: sales@duraldoors.com.au</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.duraldoors.com.au/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("contact.html")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Sydney Precision Doors Pty Ltd",
        countryName: "Australia",
        companyAddress: "6 Edwards Rd, Dural, N.S.W. 2158, Sydney, Australia",
        state: "Available",
        city: "Available",
        emailId: "sales@duraldoors.com.au",
        secondaryEmailId: "",
        phoneNumber: "296511234",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "6 Edwards Road Dural New South Wales Sydney");
  });

  // 33. calair.net.au (Australia): Recovers trailing "Sydney" line when AI omits it from multi-line Contact Page block
  await test("calair.net.au (Australia): Recovers missing trailing Sydney line and keeps comma-free format", async () => {
    const homeHtml = `<html><body>
      <h1>Calalba Pty Ltd</h1>
      <p>Calair Pipe Systems is an Australian manufacturer of industrial piping systems.</p>
      <a href="/contact/">Contact Us</a>
    </body></html>`;
    const contactHtml = `<html><body>
      <p>Head Office:<br>6 Edwards Rd<br>Dural N.S.W. 2158<br>Sydney<br>Australia</p>
      <p>Telephone: (61-2) 9651 4722</p>
      <p>email: calair@calair.net.au</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.calair.net.au/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("/contact/")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Calalba Pty Ltd",
        countryName: "Australia",
        companyAddress: "6 Edwards Rd, Dural, N.S.W. 2158",
        state: "Available",
        city: "Available",
        emailId: "calair@calair.net.au",
        secondaryEmailId: "",
        phoneNumber: "296514722",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "6 Edwards Road Dural New South Wales Sydney");
  });

  // 34. calair.net.au (Australia): Decodes Hiveware Enkoder JS-obfuscated email without eval
  await test("calair.net.au (Australia): Decodes Hiveware Enkoder JS-obfuscated email", async () => {
    const homeHtml = `<html><body>
      <h1>Calalba Pty Ltd</h1>
      <p>Calair Pipe Systems is an Australian manufacturer of industrial piping systems.</p>
      <a href="/contact/">Contact Us</a>
    </body></html>`;
    const contactHtml = `<html><body>
      <p>Head Office:<br>6 Edwards Rd<br>Dural N.S.W. 2158<br>Sydney<br>Australia</p>
      <p>Telephone: (61-2) 9651 4722<br>Fax: (61-2) 9651 4687<br>email: <script type="text/javascript">
//<![CDATA[
function hiveware_enkoder(){var i,j,x,y,x=
"x=\\"783d22793e233438343a34373433343834383438343637333435343834363737343634" +
"373435373734363438343434373437373734353437343333653439385d233e793437343537" +
"37343334333434373634353734343734373436343734333438343934373431343334323437" +
"34343734343334333439343334363437343537373432343734343437343134353433343834" +
"3a34373432343734343737343234373434343734323734343737373435343834343737343a" +
"34373432343734353438343134333433343334343736343634383432343734363733343534" +
"3834363437343637373436373334333438343a343734323437343434373431343334353438" +
"34343437343234373435343834363737343737373434343534333433343437363435373434" +
"3634373434373734353438343a373434333433343437363434343834343438343634373433" +
"34383435343734353437343234373431343334343737343a34373432343734353737343637" +
"373436373334333438343a3437343234373434373734323437343434373431343534333438" +
"343a3437343234373434373734323437343434373436343333333734343134343433373434" +
"3a343334333433343637343432343734373733343437343436343834323437343637333435" +
"3438343634373436383a333334653463333a37633439373538383766373637643766333938" +
"64343a376334313465343a37393333386737373763343833383365343a3863333a33333464" +
"333a3739333338353834383337363834386633393863333833363338333933363731383237" +
"34373438363766373638653463333a38636376742f792c282628296671626474666f763e2c" +
"7a7c2a333e2c6a3c6975686f666d2f793d6a3c313e6a297370673c28283e7a3c5d233a3865" +
"3863343a7a7e3c2a2a332d6a29737574233c7a3e28283c677073296a3e313c6a3d792f6d66" +
"6f6875693c6a2c3e37312a7c677073296b3e4e6275692f6e6a6f29792f6d666f6875692d6a" +
"2c37312a3c2e2e6b3f3e6a3c2a7c7a2c3e792f646962734275296b2a3c7e7e7a3c223b793d" +
"27273b783d756e6573636170652878293b666f7228693d303b693c782e6c656e6774683b69" +
"2b2b297b6a3d782e63686172436f646541742869292d313b6966286a3c3332296a2b3d3934" +
"3b792b3d537472696e672e66726f6d43686172436f6465286a297d79\\";y='';for(i=0;i<" +
"x.length;i+=2){y+=unescape('%'+x.substr(i,2));}y";
while(x=eval(x));}hiveware_enkoder();
//]]>
</script></p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.calair.net.au/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("/contact/")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Calalba Pty Ltd",
        countryName: "Australia",
        companyAddress: "6 Edwards Rd, Dural, N.S.W. 2158, Sydney",
        state: "Available",
        city: "Available",
        emailId: "",
        secondaryEmailId: "",
        phoneNumber: "296514722",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.emailId, "calair@calair.net.au");
    assert.strictEqual(res.data.companyAddress, "6 Edwards Road Dural New South Wales Sydney");
  });

  // 35. ettore.com (USA): Restores comma before State when source has "Alameda, CA" and AI omits it
  await test("ettore.com (USA): Restores comma before California when source has Alameda, CA 94502", async () => {
    const homeHtml = `<html><body>
      <h1>Ettore Products Company</h1>
      <p>Window cleaning tools and equipment.</p>
      <a href="/pages/contact">Contact Us</a>
    </body></html>`;
    const contactHtml = `<html><body>
      <h3>Worldwide Headquarters</h3>
      <p>2100 N Loop Road Alameda, CA 94502</p>
      <p>Email: customerservice@ettore.com</p>
      <p>Phone: (510) 748-4130</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.ettore.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("/pages/contact")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Ettore Products Company",
        countryName: "United States Of America",
        companyAddress: "2100 North Loop Road Alameda California",
        state: "Available",
        city: "Available",
        emailId: "customerservice@ettore.com",
        secondaryEmailId: "",
        phoneNumber: "5107484130",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "2100 North Loop Road Alameda, California");
  });

  // 36. berridge.com (USA): Does NOT insert unwanted comma after Road when visible Contact/Footer has newline only
  await test("berridge.com (USA): No unwanted comma after Road when Contact Page has newline only", async () => {
    const homeHtml = `<html><body>
      <h1>Berridge Manufacturing Company</h1>
      <p>Architectural metal roofing and wall panels.</p>
      <a href="/contact-berridge/">Contact Us</a>
    </body></html>`;
    const contactHtml = `<html><body>
      <a href="https://www.google.com/maps/place/2610+Harry+Wurzbach+Rd,+San+Antonio,+TX+78209">Map</a>
      <div><span>2610 Harry Wurzbach Road</span><br /><span>San Antonio, Texas 78209</span></div>
      <p>info@berridge.com | sales@berridge.com | (210) 650-3050</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.berridge.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("/contact-berridge/")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Berridge Manufacturing Company",
        countryName: "United States Of America",
        companyAddress: "2610 Harry Wurzbach Road, San Antonio, Texas",
        state: "Available",
        city: "Available",
        emailId: "info@berridge.com",
        secondaryEmailId: "sales@berridge.com",
        phoneNumber: "2106503050",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "2610 Harry Wurzbach Road, San Antonio, Texas");
  });

  // 37. kruzinc.com (USA): Preserves comma in "Knox, Indiana" from Contact/Footer ("Knox , IN 46534") despite "Knox Indiana" in page title
  await test("kruzinc.com (USA): Preserves comma before Indiana when Contact/Footer has Knox , IN 46534", async () => {
    const homeHtml = `<html><head><title>Dealership Information | Kruz Inc. | Knox Indiana</title></head><body>
      <h1>Kruz Inc.</h1>
      <a href="/contact-email-trailers-dealership--xcontact">Contact</a>
      <footer>1201 W Culver Rd<br>Knox, IN 46534</footer>
    </body></html>`;
    const contactHtml = `<html><head><title>Contact | Kruz Inc. | Knox Indiana</title></head><body>
      <p>1201 W Culver Rd<br>Knox , IN 46534<br>US</p>
      <p>Phone: 574-772-6673 | Email: acollins@kruzinc.com</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://kruzinc.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("contact")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Kruz Incorporated",
        countryName: "United States Of America",
        companyAddress: "1201 West Culver Road Knox, Indiana",
        state: "Available",
        city: "Available",
        emailId: "acollins@kruzinc.com",
        secondaryEmailId: "",
        phoneNumber: "5747726673",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "1201 West Culver Road Knox, Indiana");
  });

  // 38. Linked Facebook comma corroboration: preserves comma when FB address has "Road, Knox, IN" even if site footer has newline
  await test("Facebook comma comparison: Preserves comma when linked Facebook page has comma", async () => {
    const homeHtml = `<html><body>
      <h1>Kruz Inc.</h1>
      <a href="https://www.facebook.com/kruztrailers/">Facebook</a>
      <footer>1201 W Culver Rd<br>Knox IN 46534</footer>
    </body></html>`;
    const fbHtml = `<html><head><title>Kruz Inc. | Facebook</title>
      <script type="application/ld+json">{"@type":"LocalBusiness","address":{"@type":"PostalAddress","streetAddress":"1201 W Culver Rd","addressLocality":"Knox","addressRegion":"IN"}}</script>
      </head><body><p>Address: 1201 W Culver Rd, Knox, IN</p></body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://kruzinc-fb-test.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("facebook.com")) return makeHtmlResponse(fbHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Kruz Incorporated",
        countryName: "United States Of America",
        companyAddress: "1201 West Culver Road, Knox, Indiana",
        state: "Available",
        city: "Available",
        emailId: "",
        secondaryEmailId: "",
        phoneNumber: "5747726673",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "1201 West Culver Road, Knox, Indiana");
  });

  // 40. Web + FB comma comparison: restores both FB street/city comma and web city/state comma even when AI omits both
  await test("Web + FB comma comparison: Restores commas from FB and web when AI omits them", async () => {
    const homeHtml = `<html><body>
      <h1>Kruz Inc.</h1>
      <a href="https://www.facebook.com/kruztrailers/">Facebook</a>
      <footer>1201 W Culver Rd<br>Knox , IN 46534</footer>
    </body></html>`;
    const fbHtml = `<html><head><title>Kruz Inc. | Facebook</title></head>
      <body><p>Address: 1201 W Culver Rd, Knox, IN</p></body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://kruzinc-web-fb-test.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("facebook.com")) return makeHtmlResponse(fbHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Kruz Incorporated",
        countryName: "United States Of America",
        companyAddress: "1201 West Culver Road Knox Indiana",
        state: "Available",
        city: "Available",
        emailId: "",
        secondaryEmailId: "",
        phoneNumber: "5747726673",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "1201 West Culver Road, Knox, Indiana");
  });

  // 39. circlegear.com (USA): Does NOT duplicate "1501 South 55th Court" alongside "1501 S 55th Ct" from map
  await test("circlegear.com (USA): Does not duplicate 1501 South 55th Court and 1501 S 55th Ct", async () => {
    const homeHtml = `<html><body>
      <h1>Circle &amp; Gear Machine Company, Inc.</h1>
      <a href="/contact.html">Contact Us</a>
      <footer>1501 South 55th Court,<br>Cicero, IL 60804</footer>
    </body></html>`;
    const contactHtml = `<html><body>
      <p>1501 South 55th Court<br>Cicero, Illinois 60804-1842 U.S.A.</p>
      <p>Phone: 708-652-1000 | Email: sales@circlegear.com</p>
      <iframe src="https://maps.google.com/maps?q=1501+South+55th+Court,+1501+S+55th+Ct,+Cicero,+IL+60804"></iframe>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.circlegear.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("contact")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Circle & Gear Machine Company, Incorporated",
        countryName: "United States Of America",
        companyAddress: "1501 S 55th Ct, Cicero, Illinois",
        state: "Available",
        city: "Available",
        emailId: "sales@circlegear.com",
        secondaryEmailId: "",
        phoneNumber: "7086521000",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "1501 South 55Th Court, Cicero, Illinois");
  });

  // 41. reelcraft.com (USA): Corroborates FB address and preserves/restores comma before Columbia City (Highway 30, Columbia City)
  await test("reelcraft.com (USA): Corroborates FB address and restores comma in Highway 30, Columbia City", async () => {
    const homeHtml = `<html><body>
      <h1>Reelcraft Industries, Inc.</h1>
      <a href="/general-contact/">Contact</a>
      <a href="https://www.facebook.com/reelcraft.industries">Facebook</a>
    </body></html>`;
    const contactHtml = `<html><body>
      <p>Global Corporate Headquarters<br>2842 E. Business Hwy. 30<br>Columbia City, IN 46725</p>
      <p>Customer Service: 1-855-634-9109 | feedback@reelcraft.com</p>
    </body></html>`;
    const fbHtml = `<html><head><title>Reelcraft Industries | Facebook</title></head>
      <body><script type="application/json">{"require":[["ProfileCometTileContextListViewItem",{"associated_page_id":"160156204078339","text":"2842 E Business 30, Columbia City, IN, United States, Indiana"}]]}</script></body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.reelcraft.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("facebook.com")) return makeHtmlResponse(fbHtml, u);
        if (u.includes("general-contact")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Reelcraft Industries, Incorporated",
        countryName: "United States Of America",
        companyAddress: "2842 East Business Highway 30 Columbia City, Indiana",
        state: "Available",
        city: "Available",
        emailId: "feedback@reelcraft.com",
        secondaryEmailId: "",
        phoneNumber: "2602488188",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "2842 East Business Highway 30, Columbia City, Indiana");
  });

  // 42. reelcraft.com (USA): Recovers FB address via embedded Google Maps link query in FB HTML
  await test("reelcraft.com (USA): Recovers FB address via embedded Google Maps link query in FB HTML", async () => {
    const homeHtml = `<html><body>
      <h1>Reelcraft Industries, Inc.</h1>
      <a href="/general-contact/">Contact</a>
      <a href="https://www.facebook.com/reelcraft.industries">Facebook</a>
    </body></html>`;
    const contactHtml = `<html><body>
      <p>Global Corporate Headquarters<br>2842 E. Business Hwy. 30<br>Columbia City, IN 46725</p>
      <p>feedback@reelcraft.com</p>
    </body></html>`;
    const fbHtml = `<html><head><title>Reelcraft Industries | Facebook</title></head>
      <body><a href="https://l.facebook.com/l.php?u=https%3A%2F%2Fmaps.google.com%2Fmaps%3Fq%3D41.13901100%2C-85.43640600%282842+E+Business+30%2C+Columbia+City%2C+IN%2C+United+States%2C+Indiana%29&hl=en">Map</a></body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.reelcraft-maplink-test.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("facebook.com")) return makeHtmlResponse(fbHtml, u);
        if (u.includes("general-contact")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Reelcraft Industries, Incorporated",
        countryName: "United States Of America",
        companyAddress: "2842 East Business Highway 30 Columbia City, Indiana",
        state: "Available",
        city: "Available",
        emailId: "feedback@reelcraft.com",
        secondaryEmailId: "",
        phoneNumber: "2602488188",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "2842 East Business Highway 30, Columbia City, Indiana");
  });

  // 43. kruzinc.com (USA): Recovers full comma formatting (Road, Knox, Indiana) from FB Comet JSON
  await test("kruzinc.com (USA): Recovers Road, Knox, Indiana from linked FB Comet JSON", async () => {
    const homeHtml = `<html><body>
      <h1>Kruz Inc.</h1>
      <a href="https://www.facebook.com/kruztrailers/">Facebook</a>
      <a href="/contact">Contact</a>
      <footer>1201 W Culver Rd<br>Knox, IN 46534</footer>
    </body></html>`;
    const contactHtml = `<html><body>
      <p>1201 W Culver Rd<br>Knox , IN 46534<br>US</p>
      <p>acollins@kruzinc.com</p>
    </body></html>`;
    const fbHtml = `<html><head><title>Kruz Inc. | Facebook</title></head>
      <body><script type="application/json">{"require":[["ProfileCometTileContextListViewItem",{"associated_page_id":"499655953419315","text":"1201 W Culver Rd, Knox, IN, United States, Indiana"}]]}</script></body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://kruzinc-comet-test.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("facebook.com")) return makeHtmlResponse(fbHtml, u);
        if (u.includes("contact")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Kruz Incorporated",
        countryName: "United States Of America",
        companyAddress: "1201 West Culver Road Knox Indiana",
        state: "Available",
        city: "Available",
        emailId: "acollins@kruzinc.com",
        secondaryEmailId: "",
        phoneNumber: "5747726673",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "1201 West Culver Road, Knox, Indiana");
  });

  // 44. HQ Priority: Factory vs Corporate Headquarters on Contact Page
  await test("HQ Priority: Strictly selects Corporate Headquarters address over Factory/Plant", async () => {
    const homeHtml = `<html><body>
      <h1>Industrial Equipment Corp</h1>
      <a href="/contact">Contact Us</a>
    </body></html>`;
    const contactHtml = `<html><body>
      <h2>Our Locations</h2>
      <div class="facility">
        <h3>Factory:</h3>
        <p>500 Industrial Parkway<br>Akron, OH 44301</p>
        <p>Tel: 330-555-0100</p>
      </div>
      <div class="facility">
        <h3>Corporate Headquarters:</h3>
        <p>100 Main Street, Suite 500<br>Chicago, IL 60601</p>
        <p>Tel: 312-555-0200</p>
      </div>
      <p>info@industrialequip.com</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.industrial-hq-test.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("contact")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Industrial Equipment Corporation",
        countryName: "United States Of America",
        companyAddress: "500 Industrial Parkway, Akron, Ohio", // AI picked factory first
        state: "Available",
        city: "Available",
        emailId: "info@industrialequip.com",
        secondaryEmailId: "",
        phoneNumber: "3305550100",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "100 Main Street, Suite 500, Chicago, Illinois");
    assert.strictEqual(res.data.phoneNumber, "3125550200");
  });

  // 45. HQ Priority: Branch Office vs Head Office with landline phone
  await test("HQ Priority: Strictly selects Head Office over Branch Office and recovers HQ phone", async () => {
    const homeHtml = `<html><body>
      <h1>Global Automation Ltd</h1>
      <a href="/contact-us">Contact Us</a>
    </body></html>`;
    const contactHtml = `<html><body>
      <div class="location">
        <h3>Branch Office:</h3>
        <p>12 Market Street, Leeds, LS1 6BG</p>
        <p>Tel: 0113 555 0199</p>
      </div>
      <div class="location">
        <h3>Head Office:</h3>
        <p>45 Victoria Embankment, London, EC4Y 0JP</p>
        <p>Tel: 020 7123 4567</p>
      </div>
      <p>sales@globalautomation.co.uk</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.global-automation-hq-test.co.uk/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("contact")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Global Automation Limited",
        countryName: "United Kingdom",
        companyAddress: "12 Market Street, Leeds", // AI picked branch
        state: "Available",
        city: "Available",
        emailId: "sales@globalautomation.co.uk",
        secondaryEmailId: "",
        phoneNumber: "01135550199",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "45 Victoria Embankment, London");
    assert.strictEqual(res.data.phoneNumber, "2071234567");
  });

  // 45. decorativehardwarestudio.com (USA): State and City are taken directly from AI without local override
  await test("decorativehardwarestudio.com (USA): Preserves AI state and city without local override", async () => {
    const html = `<html><body>
      <h1>Decorative Hardware Studio</h1>
      <p>180 Joan Corwin Way, Chappaqua, NY 10514</p>
      <p>Email: dhshardware@gmail.com | Phone: 914-238-5251</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.decorativehardwarestudio.com/", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Decorative Hardware Studio",
        countryName: "United States Of America",
        companyAddress: "180 Joan Corwin Way, Chappaqua, New York",
        state: "Available",
        city: "Not Available",
        cityReason: "Chappaqua (Hamlet in Town of New Castle)",
        emailId: "dhshardware@gmail.com",
        secondaryEmailId: "",
        phoneNumber: "9142385251",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.city, "Not Available");
    assert.strictEqual(res.data.state, "Available");
  });

  // 46. LinkedIn company page comma comparison: restores/preserves comma when LinkedIn has comma-separated address
  await test("LinkedIn comma comparison: Corroborates LinkedIn company address and restores comma after street", async () => {
    const homeHtml = `<html><body>
      <h1>Acme Gear Inc.</h1>
      <a href="/contact">Contact</a>
      <a href="https://www.linkedin.com/company/acme-gear/">LinkedIn</a>
    </body></html>`;
    const contactHtml = `<html><body>
      <p>2842 E. Business Hwy. 30<br>Columbia City, IN 46725</p>
      <p>Email: sales@acmegear.com | Phone: 260-248-8188</p>
    </body></html>`;
    const linkedinHtml = `<html><head><title>Acme Gear Inc. | LinkedIn</title>
      <script type="application/ld+json">{"@type":"Organization","name":"Acme Gear Inc.","address":{"@type":"PostalAddress","streetAddress":"2842 E Business 30","addressLocality":"Columbia City","addressRegion":"IN","postalCode":"46725","addressCountry":"US"}}</script>
      </head><body><p>Headquarters: Columbia City, IN</p></body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.acmegear-test.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("linkedin.com")) return makeHtmlResponse(linkedinHtml, u);
        if (u.includes("contact")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Acme Gear Incorporated",
        countryName: "United States Of America",
        companyAddress: "2842 East Business Highway 30 Columbia City, Indiana",
        state: "Available",
        city: "Available",
        emailId: "sales@acmegear.com",
        secondaryEmailId: "",
        phoneNumber: "2602488188",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "2842 East Business Highway 30, Columbia City, Indiana");
  });

  // 47. CrawlerEngine hardening: normalizeBusinessType consistency, Non-English lang="zh-CN", JSON-LD "CA" state, IP phone filter, map ?q= filter, asset extensions
  await test("CrawlerEngine hardening: businessType, Non-English zh-CN, JSON-LD CA state, IP phone, map ?q=, asset extensions", async () => {
    assert.strictEqual(CrawlerEngine.normalizeBusinessType("Manufacturing Services"), "Manufacturer");
    assert.strictEqual(CrawlerEngine.normalizeBusinessType("Distribution Services"), "Distributer");
    assert.strictEqual(CrawlerEngine.normalizeBusinessType("Export Services"), "Exporter");
    assert.strictEqual(CrawlerEngine.normalizeBusinessType("Engineering Services"), "Industrial Services");

    const zhStatus = CrawlerEngine.classifyWebsiteStatus({
      originalUrl: "http://www.cn-test.com",
      finalUrl: "http://www.cn-test.com",
      httpStatus: 200,
      finalHtml: "<html lang='zh-CN'><head><meta charset=\"UTF-8\"></head><body><h1>精密機械製造有限公司</h1><p>我們是一家專業製造工廠，提供高品質工業設備與零件。</p></body></html>",
      redirectChain: []
    });
    assert.strictEqual(zhStatus.websiteStatus, "Non English");

    const meta = CrawlerEngine.extractStructuredMetadata(`<script type="application/ld+json">{"@type":"Organization","address":{"@type":"PostalAddress","streetAddress":"100 Main St","addressLocality":"Los Angeles","addressRegion":"CA","addressCountry":"US"}}</script>`);
    assert.strictEqual(meta.jsonLd[0].address, "100 Main St, Los Angeles, CA");

    const contacts = CrawlerEngine.extractContactsAndProducts("Server IP 192.168.1.1 | Tel: (312) 555-0199", "");
    assert(!contacts.phones.some(p => p.includes("192.168")), "IPv4 should not be captured as phone");
    assert(contacts.phones.some(p => p.includes("312")), "Real phone should be captured");

    const maps = CrawlerEngine.extractMapAddresses('<a href="https://www.google.com/maps?q=New+York">Map</a><a href="https://www.google.com/maps?q=100+Main+St,+Chicago,+IL">HQ</a>');
    assert(!maps.includes("New York"), "Generic city name ?q=New+York should be filtered");
    assert(maps.includes("100 Main St, Chicago, IL"), "Real street address should be kept");

    assert.strictEqual(CrawlerEngine.isAssetFile("/sitemap.xml"), true);
    assert.strictEqual(CrawlerEngine.isAssetFile("/data.json"), true);
    assert.strictEqual(CrawlerEngine.isAssetFile("/feed.rss"), true);

    // Heuristic State/City classification & country-aware normalization regression cases
    assert.deepStrictEqual(CrawlerEngine.classifyStateAndCityFromAddress("123 Industrial Road", "Canada"), { state: "Not Available", city: "Not Available" });
    assert.deepStrictEqual(CrawlerEngine.classifyStateAndCityFromAddress("123 Industrial Road, Ontario", "Canada"), { state: "Available", city: "Not Available" });
    assert.deepStrictEqual(CrawlerEngine.classifyStateAndCityFromAddress("123 Industrial Road, Toronto, Ontario", "Canada"), { state: "Available", city: "Available" });
    assert.deepStrictEqual(CrawlerEngine.classifyStateAndCityFromAddress("155 Tianjin Road, Rizhao City, Shandong Province", "China"), { state: "Available", city: "Available" });
    assert.deepStrictEqual(CrawlerEngine.classifyStateAndCityFromAddress("65 Basaltic Road Concord Ontario", "Canada"), { state: "Available", city: "Not Available" });
    assert.strictEqual(CrawlerEngine.normalizeAddress("Chennai, TN", { countryName: "India" }), "Chennai, Tamil Nadu");
    assert.strictEqual(CrawlerEngine.normalizeAddress("1300 N. Airport Rd."), "1300 North Airport Road");
    assert.strictEqual(CrawlerEngine.normalizeAddress("N173 W21640 Northwest Passage Way"), "N173 W21640 Northwest Passage Way");
    assert.strictEqual(CrawlerEngine.normalizeAddress("7/F."), "7/Floor");
    assert.strictEqual(CrawlerEngine.normalizeAddress("No.2"), "Number 2");
    assert.strictEqual(CrawlerEngine.normalizeAddress("No. 2"), "Number 2");
    assert.strictEqual(CrawlerEngine.normalizeAddress("Unit #8"), "Unit #8");

    // Chrome fetch opaqueredirect fallback (redirect: "manual" returns type: "opaqueredirect", status: 0)
    const opaqueRes = await CrawlerEngine.detectRedirectAndClassifyStatus("http://www.opaque-test.com", {
      fetchFn: async (u, opts) => {
        if (opts && opts.redirect === "manual") {
          return { ok: false, status: 0, type: "opaqueredirect", url: "", headers: { get: () => null }, text: async () => "" };
        }
        return { ok: true, status: 200, url: "https://www.opaque-test.com/", headers: { get: () => "text/html" }, text: async () => "<html><body><h1>Opaque Test Mfg</h1><p>100 Main Street, Chicago, IL</p></body></html>" };
      }
    });
    assert.strictEqual(opaqueRes.websiteStatus, "Working");
    assert.strictEqual(opaqueRes.finalUrl, "https://www.opaque-test.com/");
  });

  // 49. Non-HTTP(S) URL scheme guard: mailto:/tel:/javascript: must NEVER be passed to fetch()
  await test("Non-HTTP(S) scheme guard: mailto: in meta-refresh, Location, or direct input never hits fetchFn", async () => {
    const fetchedUrls = [];
    const guardingFetch = async (u) => {
      fetchedUrls.push(u);
      if (!/^https?:\/\//i.test(u)) {
        throw new TypeError(`Fetch API cannot load ${u}. URL scheme is not supported.`);
      }
      return makeHtmlResponse(
        `<html><head><meta http-equiv="refresh" content="0;url=mailto:sales@example.com"></head><body><h1>Test Mfg Co</h1><p>100 Main St, Chicago, IL</p><a href="mailto:info@example.com">English</a></body></html>`,
        u
      );
    };

    const res1 = await CrawlerEngine.crawlAndExtractUrl("http://www.mailto-meta-test.com/", {
      apiKey: "test",
      fetchFn: guardingFetch,
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Test Mfg Co",
        countryName: "United States Of America",
        companyAddress: "100 Main Street, Chicago, Illinois",
        state: "Available",
        city: "Available",
        emailId: "info@example.com",
        secondaryEmailId: "",
        phoneNumber: "",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res1.data.websiteStatus, "Working");
    assert(fetchedUrls.every(u => /^https?:\/\//i.test(u)), `Non-HTTP URL was passed to fetchFn: ${fetchedUrls.join(", ")}`);

    // Direct mailto: input should be classified Not Working cleanly without calling fetchFn
    const directRes = await CrawlerEngine.crawlAndExtractUrl("mailto:", {
      apiKey: "test",
      fetchFn: guardingFetch
    });
    assert.strictEqual(directRes.data.websiteStatus, "Not Working");
    assert(fetchedUrls.every(u => /^https?:\/\//i.test(u)), `Direct mailto: was passed to fetchFn: ${fetchedUrls.join(", ")}`);
  });

  // 50. supermicro.com (USA): Mentioning "United Kingdom" or product codes like X13SAE on page must NOT hijack US countryName or strip California
  await test("supermicro.com (USA): Preserves United States Of America, California, and State=Available despite UK region links", async () => {
    const homeHtml = `<html><body>
      <h1>Super Micro Computer, Inc.</h1>
      <p>Global manufacturer of server systems including X13SAE and H12SSL motherboards.</p>
      <div class="region-selector">Regions: United States | United Kingdom | Germany | Japan</div>
      <a href="/en/about/contact">Contact Us</a>
    </body></html>`;
    const contactHtml = `<html><body>
      <h3>Corporate Headquarters</h3>
      <p>980 Rock Avenue<br>San Jose, CA 95131</p>
      <p>Tel: +1-408-503-8000 | Email: sales-usa@supermicro.com</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.supermicro.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("contact")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Super Micro Computer, Incorporated",
        countryName: "United States Of America",
        companyAddress: "980 Rock Avenue, San Jose, CA",
        state: "Available",
        city: "Available",
        emailId: "sales-usa@supermicro.com",
        secondaryEmailId: "",
        phoneNumber: "4085038000",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.countryName, "United States Of America");
    assert.strictEqual(res.data.companyAddress, "980 Rock Avenue, San Jose, California");
    assert.strictEqual(res.data.state, "Available");
    assert.strictEqual(res.data.city, "Available");

    // Also verify recovery if Gemini itself mistakenly returned United Kingdom with US HQ address
    const resAiUk = await CrawlerEngine.crawlAndExtractUrl("http://www.supermicro-uk-mistake-test.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("contact")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Super Micro Computer, Incorporated",
        countryName: "United Kingdom",
        companyAddress: "980 Rock Avenue, San Jose, CA 95131",
        state: "Available",
        city: "Available",
        emailId: "sales-usa@supermicro.com",
        secondaryEmailId: "",
        phoneNumber: "4085038000",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(resAiUk.data.countryName, "United States Of America");
    assert.strictEqual(resAiUk.data.companyAddress, "980 Rock Avenue, San Jose, California");
    assert.strictEqual(resAiUk.data.state, "Available");
    assert.strictEqual(resAiUk.data.city, "Available");
  });

  // 51. QC Rules 7 & 8: State (County/Province/Prefecture), City (Town/District/Municipality), Capital rule
  await test("QC Rules 7 & 8: County/Province/Prefecture -> State=Available, Town/District/Municipality -> City=Available, Capital -> Both Available", async () => {
    assert.deepStrictEqual(CrawlerEngine.classifyStateAndCityFromAddress("100 Sakura Ave, Osaka Prefecture", "Japan"), { state: "Available", city: "Not Available" });
    assert.deepStrictEqual(CrawlerEngine.classifyStateAndCityFromAddress("88 Zhongshan Road, Zhongzheng District", "Taiwan"), { state: "Not Available", city: "Available" });
    assert.deepStrictEqual(CrawlerEngine.classifyStateAndCityFromAddress("45 Victoria Embankment, London", "United Kingdom"), { state: "Available", city: "Available" });
    assert.deepStrictEqual(CrawlerEngine.classifyStateAndCityFromAddress("100 King Street, London, Ontario", "Canada"), { state: "Available", city: "Not Available" });
    assert.deepStrictEqual(CrawlerEngine.classifyStateAndCityFromAddress("200 County Road", "United States Of America"), { state: "Not Available", city: "Not Available" });
    assert.deepStrictEqual(CrawlerEngine.classifyStateAndCityFromAddress("100 Pudong Road, Shanghai", "China"), { state: "Not Available", city: "Available" });
    assert.deepStrictEqual(CrawlerEngine.classifyStateAndCityFromAddress("100 Main Street, Dubai Emirate", "United Arab Emirates"), { state: "Not Available", city: "Not Available" });
    assert.deepStrictEqual(CrawlerEngine.classifyStateAndCityFromAddress("50 Queen Street, Cardiff", "Wales"), { state: "Available", city: "Available" });
    assert.deepStrictEqual(CrawlerEngine.classifyStateAndCityFromAddress("10 Connaught Place, New Delhi", "India"), { state: "Available", city: "Available" });

    // End-to-end: state and city are taken from AI, NOT overridden locally
    const resPref = await CrawlerEngine.crawlAndExtractUrl("http://www.province-district-test.com/", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(`<html><body><h1>Kansai Mfg Co</h1><p>88 Zhongshan Road, Zhongzheng District, Guangdong Province</p></body></html>`, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Kansai Mfg Co",
        countryName: "China",
        companyAddress: "88 Zhongshan Road, Zhongzheng District, Guangdong Province",
        state: "Not Available",
        city: "Not Available",
        emailId: "",
        secondaryEmailId: "",
        phoneNumber: "",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(resPref.data.state, "Not Available");
    assert.strictEqual(resPref.data.city, "Not Available");

    // End-to-end: when AI returns Available for UK county / capital / prefecture, local code does not override it
    const resAiUk = await CrawlerEngine.crawlAndExtractUrl("http://www.uk-county-ai-test.co.uk/", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(`<html><body><h1>Yorkshire Tools Ltd</h1><p>10 High Street, Leeds, West Yorkshire</p></body></html>`, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Yorkshire Tools Limited",
        countryName: "United Kingdom",
        companyAddress: "10 High Street, Leeds, West Yorkshire",
        state: "Available",
        city: "Available",
        emailId: "",
        secondaryEmailId: "",
        phoneNumber: "",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(resAiUk.data.state, "Available");
    assert.strictEqual(resAiUk.data.city, "Available");
  });

  // 52. ksa.co.za/contact-us.php (South Africa): Prefers physical footer street address over Postnet/Private Bag, strips 3629, and marks Kwa-Zulu Natal State=Available
  await test("ksa.co.za/contact-us.php (South Africa): Prefers physical street address over Private Bag and strips 3629", async () => {
    const html = `<html><body>
      <h1>Contact the Kitchen Specialists Association (KSA)</h1>
      <p>Gauteng<br>Postnet Suite #722<br>Private Bag X15<br>Somerset West<br>7129</p>
      <p>E-mail: gauteng@ksa.co.za | Cell: 076 411 9638</p>
      <footer>
        <p>Address: 41 Westville Rd (Saltfleet Rd entrance), Westville, 3629, Kwa-Zulu Natal.</p>
      </footer>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("https://www.ksa.co.za/contact-us.php", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Kitchen Specialists Association",
        countryName: "South Africa",
        companyAddress: "Postnet Suite #722, Private Bag X15, Somerset West",
        state: "Not Available",
        city: "Not Available",
        emailId: "gauteng@ksa.co.za",
        secondaryEmailId: "",
        phoneNumber: "764119638",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.countryName, "South Africa");
    assert.strictEqual(res.data.companyAddress, "41 Westville Road Saltfleet Road Entrance, Westville, Kwa-Zulu Natal");
    assert.strictEqual(res.data.state, "Not Available");
  });

  // 53. icsngroup.com (USA): Preserves ICSN, Incorporated (caps + comma) and stops HQ address before en-dash Tel/Fax & ICSN PRODUCTS
  await test("icsngroup.com (USA): Preserves ICSN, Incorporated and clean HQ address without ICSN PRODUCTS noise", async () => {
    const homeHtml = `<html><body>
      <h1>ICSN Group</h1>
      <a href="/contact-us">Contact Us</a>
    </body></html>`;
    const contactHtml = `<html><body>
      <p>US HEADQUARTERS</p>
      <p>ICSN, Inc.</p>
      <p>Corporate Headquarters<br>521 Princeland Ct,<br>Corona, CA 92879<br>Tel: (951) 687 \u2013 2305<br>Fax: (951) 346 \u2013 3355</p>
      <h3>ICSN PRODUCTS</h3>
      <p>Mechanical Hardware<br>Electronics<br>Gas &amp; Plastic Springs</p>
      <h3>ICSN EXPERTISE</h3>
      <p>Logistics<br>Engineering</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.icsngroup.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("contact")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Icsn Incorporated",
        countryName: "United States Of America",
        companyAddress: "521 Princeland Court, Corona, CA",
        state: "Available",
        city: "Available",
        emailId: "support@icsngroup.com",
        secondaryEmailId: "",
        phoneNumber: "9516872305",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyName, "ICSN, Incorporated");
    assert.strictEqual(res.data.companyAddress, "521 Princeland Court, Corona, California");
    assert.strictEqual(res.data.countryName, "United States Of America");
    assert.strictEqual(res.data.state, "Available");
    assert.strictEqual(res.data.city, "Available");
  });

  // 54. hickenlighting.com (Ireland): Deduplicates concatenated duplicate street addresses globally
  await test("hickenlighting.com (Ireland): Truncates concatenated duplicate street address and keeps Bridge Street Lower", async () => {
    const html = `<html><body>
      <h1>Hicken Lighting</h1>
      <p>17 Lower Bridge Street, Merchants Quay, Dublin</p>
      <p>Email: sales@hickenlighting.com | Tel: +353 1 677 7882</p>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.hickenlighting.com/", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Hicken Lighting",
        countryName: "Ireland",
        companyAddress: "17 Lower Bridge Street, Merchants Quay, Dublin, 17 Bridge St. Lower, Usher's Quay, Dublin 8",
        state: "Available",
        city: "Available",
        emailId: "sales@hickenlighting.com",
        secondaryEmailId: "",
        phoneNumber: "16777882",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "17 Lower Bridge Street, Merchants Quay, Dublin");
    assert.strictEqual(CrawlerEngine.normalizeAddress("17 Bridge St. Lower, Dublin", { countryName: "Ireland" }), "17 Bridge Street Lower, Dublin");

    // Also verify when AI drops second street number and returns "Dublin, Usher's Quay, Dublin 8"
    const resTail = await CrawlerEngine.crawlAndExtractUrl("http://www.hickenlighting-tail.com/", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Hicken Lighting",
        countryName: "Ireland",
        companyAddress: "17 Lower Bridge Street, Merchants Quay, Dublin, Usher's Quay, Dublin 8",
        state: "Available",
        city: "Available",
        emailId: "sales@hickenlighting.com",
        secondaryEmailId: "",
        phoneNumber: "16777882",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(resTail.data.companyAddress, "17 Lower Bridge Street, Merchants Quay, Dublin");
  });

  // 55. Business Type preservation: Trust Gemini's specific B2B/Service classification without keyword-override to Manufacturer
  await test("Business Type: Preserves Distributer, Wholesaler, and Service Provider despite factory/manufacturers text on page", async () => {
    const distRes = CrawlerEngine.applyBusinessTypeEligibilityRule(
      { websiteStatus: "Working", businessType: "Distributer", countryName: "United States Of America" },
      "<html><body><p>We are an authorized distributor of factory equipment from leading manufacturers.</p></body></html>",
      []
    );
    assert.strictEqual(distRes.businessType, "Distributer");
    assert.strictEqual(distRes.websiteStatus, "Working");

    const svcRes = CrawlerEngine.applyBusinessTypeEligibilityRule(
      { websiteStatus: "Working", businessType: "Service Provider", countryName: "United States Of America" },
      "<html><body><p>We provide IT consulting services and support supply chain software.</p></body></html>",
      []
    );
    assert.strictEqual(svcRes.businessType, "Service Provider");
    assert.strictEqual(svcRes.websiteStatus, "Not Working");
  });

  // 56. Phone sanitization: Country code removal (even without +) and strict toll-free rejection
  await test("Phone sanitization: Strips country codes (UAE/UK/US/IE) and rejects all toll-free numbers", async () => {
    const GeminiClient = require("../geminiClient.js");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("97145547137", "United Arab Emirates"), "45547137");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("97145547137", ""), "45547137");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+44 (0) 20 7123 4567", "United Kingdom"), "2071234567");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+44 800 123 456", "United Kingdom"), "");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+44 0808 123 4567", "United Kingdom"), "");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+1 (800) 555-1234", "United States Of America"), "");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("86 400-888-1234", "China"), "");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+61 1800 123 456", "Australia"), "");
    assert.strictEqual(GeminiClient.sanitizePhoneNumber("+61 1300 123 456", "Australia"), "1300123456");

    // End-to-end: AI returns toll-free +1-800 and HQ/detectedPhones has local landline with +1 country code
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.phone-tollfree-test.com/", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(`<html><body><h1>Apex Mfg Inc.</h1><p>100 Main St, Chicago, IL</p><p>Toll Free: +1 800 555 0199 | Office: +1 (312) 555-0142</p></body></html>`, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Apex Mfg Inc.",
        countryName: "United States Of America",
        companyAddress: "100 Main Street, Chicago, Illinois",
        state: "Available",
        city: "Available",
        emailId: "",
        secondaryEmailId: "",
        phoneNumber: "+1 800 555 0199",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.phoneNumber, "3125550142");
  });

  // 57. tckw.com.tw (Taiwan): Ignores OpenCart template footer "Head Office: 12345 Street name, California, USA" and classifies route=information%2Fcontact
  await test("tckw.com.tw (Taiwan): Ignores theme demo placeholder Head Office and keeps Taiwan address", async () => {
    const links = CrawlerEngine.extractLinks(
      `<a href="http://www.tckw.com.tw/index.php?route=information%2Fcontact">聯絡我們</a>`,
      "http://www.tckw.com.tw/"
    );
    assert.strictEqual(links[0].category, "contact");

    const html = `<html><body>
      <h1>鐵金鋼金屬工業有限公司</h1>
      <p>No. 37, Minseng 6th St., Kuei Jen Dist., Tainan City 711, Taiwan(R.O.C.)</p>
      <p>服務電話: 06-3309000 | Email: sales5@tckw.com.tw</p>
      <footer>
        <p>Head Office: 12345 Street name, California, USA</p>
        <p>Phone: (+084) 0123 456 789 | Email: pavo_shop@gmail.com</p>
      </footer>
    </body></html>`;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.tckw.com.tw/", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(html, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "TCKW Metal Industrial Co., Ltd.",
        countryName: "Taiwan",
        companyAddress: "No. 37, Minseng 6th St., Kuei Jen Dist., Tainan City 711, Taiwan(R.O.C.)",
        state: "Not Available",
        city: "Available",
        emailId: "sales5@tckw.com.tw",
        secondaryEmailId: "",
        phoneNumber: "06-3309000",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.countryName, "Taiwan");
    assert.strictEqual(res.data.companyAddress, "Number 37, Minseng 6Th Street, Kuei Jen District, Tainan City");
    assert.strictEqual(res.data.state, "Not Available");
    assert.strictEqual(res.data.city, "Available");
  });

  // 58. eye-ellis.com (USA): Do NOT put comma from <title> when Footer/Body/Contact have no comma; put comma when Footer/Body has comma
  await test("eye-ellis.com (USA): Syncs company suffix comma strictly with visible Footer/Contact/Body (no comma when absent there)", async () => {
    const htmlNoCommaInFooter = `<html>
      <head><title>Ellis Ophthalmic Technologies, Inc.</title></head>
      <body>
        <p><strong>Ellis Ophthalmic Technologies Inc.</strong> is a leading manufacturer of Intraocular Lenses.</p>
        <footer>
          <ul><li><strong>Ellis Ophthalmic Technologies Inc.</strong></li><li>147-39, 175 Street, Suite # 128, Jamaica, NY 11434</li></ul>
          <div class="copyright">Copyright 2018 &copy; <strong>Ellis Ophthalmic Technologies Inc.</strong> | All Rights Reservedd</div>
        </footer>
      </body>
    </html>`;

    const resA = await CrawlerEngine.crawlAndExtractUrl("https://www.eye-ellis.com/", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(htmlNoCommaInFooter, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Ellis Ophthalmic Technologies, Incorporated",
        countryName: "United States Of America",
        companyAddress: "147-39, 175 Street, Suite #128, Jamaica, New York",
        state: "Available",
        city: "Available",
        emailId: "info@eye-ellis.com",
        secondaryEmailId: "",
        phoneNumber: "7186567390",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(resA.data.companyName, "Ellis Ophthalmic Technologies Incorporated");

    const resB = await CrawlerEngine.crawlAndExtractUrl("https://www.eye-ellis.com/", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(htmlNoCommaInFooter, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Ellis Ophthalmic Technologies Incorporated",
        countryName: "United States Of America",
        companyAddress: "147-39, 175 Street, Suite #128, Jamaica, New York",
        state: "Available",
        city: "Available",
        emailId: "info@eye-ellis.com",
        secondaryEmailId: "",
        phoneNumber: "7186567390",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(resB.data.companyName, "Ellis Ophthalmic Technologies Incorporated");

    const htmlCommaInFooter = `<html>
      <head><title>Acme Precision Inc.</title></head>
      <body>
        <footer><div class="copyright">Copyright 2024 Acme Precision, Inc. All rights reserved.</div></footer>
      </body>
    </html>`;
    const resC = await CrawlerEngine.crawlAndExtractUrl("https://www.acmeprecision-test.com/", {
      apiKey: "test",
      fetchFn: async (u) => makeHtmlResponse(htmlCommaInFooter, u),
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Acme Precision Incorporated",
        countryName: "United States Of America",
        companyAddress: "100 Main Street, Austin, Texas",
        state: "Available",
        city: "Available",
        emailId: "info@acmeprecision-test.com",
        secondaryEmailId: "",
        phoneNumber: "5125550100",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(resC.data.companyName, "Acme Precision, Incorporated");
  });

  // 59. metalliform.co.uk (UK): Recovers full Head Office address starting with digitless street ("Chambers Road") and strips UK O/0 postcode typo ("S74 OEZ")
  await test("metalliform.co.uk (UK): Recovers full Head Office address without collapsing to S74 Oez", async () => {
    const homeHtml = `<html><body>
      <a href="/contact-us/index.html">Contact</a>
      <div class="footer">
        <p>Chambers Road</p><p>Hoyland</p><p>Barnsley</p><p>South Yorkshire</p><p>S74 OEZ</p>
      </div>
    </body></html>`;
    const contactHtml = `<html><body>
      <h2 class="h2-red">Head Office</h2>
      <p><strong>Metalliform Holdings Ltd<br>
      Chambers Road<br>
      Hoyland<br>
      Barnsley<br>
      South Yorkshire<br>
      S74 OEZ</strong></p>
      <p>T: 01226 350555<br>E: sales@metalliform.co.uk</p>
      <a href="https://www.google.co.uk/maps/place/Hoyland,+Barnsley,+South+Yorkshire+S74+0EZ/@53.5063925,-1.4467464,18z">Get directions</a>
      <a href="https://www.linkedin.com/company/metalliform-holdings-ltd">LinkedIn</a>
    </body></html>`;
    const linkedinHtml = `<html><head><title>Metalliform Holdings Ltd | LinkedIn</title></head><body>
      <script type="application/ld+json">{"@type":"Organization","address":{"streetAddress":"Chambers Road","addressLocality":"Barnsley","addressRegion":"South Yorkshire","postalCode":"S74 0EZ"}}</script>
    </body></html>`;

    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.metalliform.co.uk/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.includes("linkedin.com")) return makeHtmlResponse(linkedinHtml, u);
        if (u.includes("contact-us")) return makeHtmlResponse(contactHtml, u);
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Metalliform Holdings Limited",
        countryName: "United Kingdom",
        companyAddress: "Chambers Road, Hoyland, Barnsley, South Yorkshire, S74 OEZ",
        state: "Available",
        city: "Available",
        emailId: "sales@metalliform.co.uk",
        secondaryEmailId: "",
        phoneNumber: "01226350555",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(res.data.companyAddress, "Chambers Road, Hoyland, Barnsley, South Yorkshire");
    assert.strictEqual(res.data.countryName, "United Kingdom");
    assert.strictEqual(res.data.state, "Available");
  });

  // 60. Complete recursive website + PDF email sweep
  await test("Secondary email: Recursively sweeps internal pages and every discovered PDF", async () => {
    const zlib = require("zlib");
    const homeHtml = `<html><body>
      <a href="/contact">Contact</a>
      <a href="/about">About</a>
      <a href="/products">Products</a>
      <a href="/quality">Quality</a>
      <a href="/news">News</a>
      <a href="/downloads">Downloads</a>
      <a href="/support">Support</a>
      <p>Email: info@pdfemailtest.com | Privacy: privacy@pdfemailtest.com</p>
    </body></html>`;
    const contactHtml = `<html><body><p>Contact us at info@pdfemailtest.com</p></body></html>`;
    const supportHtml = `<html><body><p>Technical support: support@pdfemailtest.com</p></body></html>`;
    const downloadsHtml = `<html><body><a href="/docs/brochure.pdf">Company Brochure PDF</a></body></html>`;

    let pdfFetchedWhenTwoFound = false;
    const resA = await CrawlerEngine.crawlAndExtractUrl("https://www.pdfemailtest.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.endsWith("/contact")) return makeHtmlResponse(contactHtml, u);
        if (u.endsWith("/support")) return makeHtmlResponse(supportHtml, u);
        if (u.endsWith("/downloads")) return makeHtmlResponse(downloadsHtml, u);
        if (u.endsWith(".pdf")) {
          pdfFetchedWhenTwoFound = true;
          return makeHtmlResponse("", u);
        }
        return makeHtmlResponse(homeHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Pdf Email Test Limited",
        countryName: "United Kingdom",
        companyAddress: "London",
        state: "Available",
        city: "Available",
        emailId: "info@pdfemailtest.com",
        secondaryEmailId: "",
        phoneNumber: "02079460000",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(resA.data.emailId, "info@pdfemailtest.com");
    assert.strictEqual(resA.data.secondaryEmailId, "support@pdfemailtest.com");
    assert.strictEqual(pdfFetchedWhenTwoFound, true, "PDFs must still be scanned when >= 2 contact emails are already found");

    // A PDF is scanned even when the website has only one valid email.
    const homePdfOnlyHtml = `<html><body>
      <a href="/brochure.pdf">Brochure</a>
      <p>Email: info@onlypdfsec.com</p>
    </body></html>`;
    const resB = await CrawlerEngine.crawlAndExtractUrl("https://www.onlypdfsec.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        if (u.endsWith("/brochure.pdf")) {
          const cs = zlib.deflateSync(Buffer.from("Sales Inquiries: sales@onlypdfsec.com", "latin1"));
          const pb = Buffer.concat([
            Buffer.from("%PDF-1.4\n1 0 obj << /Length " + cs.length + " /Filter /FlateDecode >> stream\n", "latin1"),
            cs,
            Buffer.from("\nendstream\nendobj\n%%EOF", "latin1")
          ]);
          return {
            ok: true,
            status: 200,
            url: u,
            headers: { get: () => "application/pdf" },
            arrayBuffer: async () => pb.buffer.slice(pb.byteOffset, pb.byteOffset + pb.byteLength),
            text: async () => pb.toString("latin1")
          };
        }
        return makeHtmlResponse(homePdfOnlyHtml, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Only Pdf Sec Limited",
        countryName: "United Kingdom",
        companyAddress: "London",
        state: "Available",
        city: "Available",
        emailId: "info@onlypdfsec.com",
        secondaryEmailId: "",
        phoneNumber: "02079460001",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.strictEqual(resB.data.emailId, "info@onlypdfsec.com");
    assert.strictEqual(resB.data.secondaryEmailId, "sales@onlypdfsec.com");

    const pdfResponse = (email, url) => {
      const cs = zlib.deflateSync(Buffer.from(`Sales Inquiries: ${email}`, "latin1"));
      const pb = Buffer.concat([
        Buffer.from("%PDF-1.4\n1 0 obj << /Length " + cs.length + " /Filter /FlateDecode >> stream\n", "latin1"),
        cs,
        Buffer.from("\nendstream\nendobj\n%%EOF", "latin1")
      ]);
      return {
        ok: true,
        status: 200,
        url,
        headers: { get: () => "application/pdf" },
        arrayBuffer: async () => pb.buffer.slice(pb.byteOffset, pb.byteOffset + pb.byteLength),
        text: async () => pb.toString("latin1")
      };
    };
    const pageLinks = Array.from({ length: 30 }, (_, i) =>
      `<a href="/area/page-${String(i + 1).padStart(2, "0")}">Page ${i + 1}</a>`
    ).join("");
    const pdfLinks = Array.from({ length: 4 }, (_, i) =>
      `<a href="/docs/file-${i + 1}.pdf">File ${i + 1}</a>`
    ).join("");
    const recursiveHome = `<html><body><p>Primary: info@deepcrawltest.com</p>${pageLinks}</body></html>`;
    const deepFetched = new Set();
    const pdfFetched = new Set();
    const resC = await CrawlerEngine.crawlAndExtractUrl("https://www.deepcrawltest.com/", {
      apiKey: "test",
      fetchFn: async (u) => {
        const parsed = new URL(u);
        if (/\.pdf$/i.test(parsed.pathname)) {
          pdfFetched.add(parsed.pathname);
          const pdfEmail = parsed.pathname.endsWith("file-4.pdf")
            ? "sales [at] deepcrawltest [dot] com"
            : "No email in this document";
          return pdfResponse(pdfEmail, u);
        }
        if (parsed.pathname === "/") return makeHtmlResponse(recursiveHome, u);
        deepFetched.add(parsed.pathname);
        if (parsed.pathname === "/area/page-02") {
          return makeHtmlResponse(`<html><body>${pdfLinks}</body></html>`, u);
        }
        if (parsed.pathname === "/area/page-30") {
          return makeHtmlResponse('<html><body><a href="/deep/contact-info">Contact details</a></body></html>', u);
        }
        return makeHtmlResponse(`<html><body>Company information for ${parsed.pathname}</body></html>`, u);
      },
      geminiClient: makeMockGemini({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        companyProfile: "Available",
        companyName: "Deep Crawl Test Limited",
        countryName: "United Kingdom",
        companyAddress: "London",
        state: "Available",
        city: "Available",
        emailId: "info@deepcrawltest.com",
        secondaryEmailId: "",
        phoneNumber: "02079460002",
        numberOfProducts: "3",
        productImages: "3",
        numberOfProductDescriptions: "3"
      })
    });
    assert.ok(deepFetched.has("/area/page-30"), "Pages beyond the old 25-page cap must be fetched");
    assert.ok(deepFetched.has("/deep/contact-info"), "Links discovered on fetched pages must be followed recursively");
    assert.strictEqual(pdfFetched.size, 4, "Every linked PDF, including those after the old three-PDF cap, must be scanned");
    assert.strictEqual(resC.data.emailId, "info@deepcrawltest.com");
    assert.strictEqual(resC.data.secondaryEmailId, "sales@deepcrawltest.com");
  });

  console.log("==========================================================");
  console.log(`  REAL-SITE RESULTS: ${passed} PASSED, ${total - passed} FAILED (TOTAL ${total})`);
  console.log("==========================================================");
  if (passed !== total) process.exit(1);
}

runTests();
