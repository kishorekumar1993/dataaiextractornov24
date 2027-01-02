const assert = require("assert");
const CompanyNormalizer = require("../companyNormalizer.js");

console.log("==========================================================");
console.log("   COMPANY NAME NORMALIZATION MODULE TEST SUITE           ");
console.log("==========================================================");

let total = 0;
let passed = 0;

function test(name, fn) {
  total++;
  try {
    fn();
    console.log(`• Test: ${name} ... PASSED`);
    passed++;
  } catch (err) {
    console.error(`• Test: ${name} ... FAILED`);
    console.error(err);
  }
}

// 1. Legal Entity Expansions
test("Expand Co., Ltd. / Co.,Ltd / Co. Ltd. -> Company, Limited", () => {
  const norm1 = CompanyNormalizer.normalizeCompanyName("Zhejiang Jiangnan Steel Structure Co., Ltd.");
  assert.strictEqual(norm1, "Zhejiang Jiangnan Steel Structure Company, Limited");

  const norm2 = CompanyNormalizer.normalizeCompanyName("ANSON Hydraulics Industrial Co.,Ltd.");
  assert.strictEqual(norm2, "Anson Hydraulics Industrial Company, Limited");

  const norm3 = CompanyNormalizer.normalizeCompanyName("Oriental Chem Co. Ltd.");
  assert.strictEqual(norm3, "Oriental Chem Company Limited");
});

test("Expand Ltd. / Ltd -> Limited with apostrophes and symbols", () => {
  const norm1 = CompanyNormalizer.normalizeCompanyName("Lamb's Signs Ltd");
  assert.strictEqual(norm1, "Lamb's Signs Limited");

  const norm2 = CompanyNormalizer.normalizeCompanyName("Apex Signs & Engraving Ltd.");
  assert.strictEqual(norm2, "Apex Signs & Engraving Limited");
  assert(norm2.includes("&"), "Ampersand '&' must be preserved, never replaced by 'and'");
});

test("Expand Pvt. Ltd. / Pte. Ltd. / Pty. Ltd. / Sdn. Bhd.", () => {
  const norm1 = CompanyNormalizer.normalizeCompanyName("Tata Consultancy Services Pvt. Ltd.");
  assert.strictEqual(norm1, "Tata Consultancy Services Private Limited");

  const norm2 = CompanyNormalizer.normalizeCompanyName("Singapore Trading Pte. Ltd.");
  assert.strictEqual(norm2, "Singapore Trading Private Limited");

  const norm3 = CompanyNormalizer.normalizeCompanyName("Sime Darby Plantation Sdn. Bhd.");
  assert.strictEqual(norm3, "Sime Darby Plantation Sendirian Berhad");
});

test("Expand Inc. / Corp. / LLC / LLP / PLC", () => {
  const norm1 = CompanyNormalizer.normalizeCompanyName("Reinke & Schomann Inc.");
  assert.strictEqual(norm1, "Reinke & Schomann Incorporated");

  const norm2 = CompanyNormalizer.normalizeCompanyName("Apex Dynamics Corp.");
  assert.strictEqual(norm2, "Apex Dynamics Corporation");

  const norm3 = CompanyNormalizer.normalizeCompanyName("Midwest Manufacturing LLC");
  assert.strictEqual(norm3, "Midwest Manufacturing Limited Liability Company");
});

// 2. Industry & Descriptive abbreviation expansions
test("Expand Mfg. -> Manufacturing, Ind. -> Industrial, Tech. -> Technology", () => {
  const norm1 = CompanyNormalizer.normalizeCompanyName("General Mfg. Co.");
  assert.strictEqual(norm1, "General Manufacturing Company");

  const norm2 = CompanyNormalizer.normalizeCompanyName("Anson Ind. Equip. Ltd.");
  assert.strictEqual(norm2, "Anson Industrial Equipment Limited");

  const norm3 = CompanyNormalizer.normalizeCompanyName("Precision Tech. Sol. Ltd.");
  assert.strictEqual(norm3, "Precision Technology Solutions Limited");
});

// 3. Remove parentheses and bracketed secondary names
test("Clean secondary bracketed terms (e.g. Four C Plus (Internet) Company Limited)", () => {
  const norm = CompanyNormalizer.normalizeCompanyName("Four C Plus (Internet) Company Limited");
  assert.strictEqual(norm, "Four C Plus Internet Company Limited");
});

// 4. Strip copyright and website title clutter
test("Strip copyright headers and slogan/title clutter", () => {
  const norm1 = CompanyNormalizer.normalizeCompanyName("© 2026 Lamb's Signs Limited. All Rights Reserved.");
  assert.strictEqual(norm1, "Lamb's Signs Limited");

  const norm2 = CompanyNormalizer.normalizeCompanyName("Lamb's Signs Ltd - Premier Sign Makers in Norwich");
  assert.strictEqual(norm2, "Lamb's Signs Limited");
});

// 5. Acronym and Title Case preservation
test("Preserve acronyms and proper casing (IBM, BMW, 4CPlus)", () => {
  const norm1 = CompanyNormalizer.normalizeCompanyName("IBM Global Services");
  assert.strictEqual(norm1, "IBM Global Services");

  const norm2 = CompanyNormalizer.normalizeCompanyName("4CPlus Internet Co.");
  assert.strictEqual(norm2, "4CPlus Internet Company");
});

// 6. Expanded industry & business descriptors (Bros., Assoc., Mach., Mgmt., Natl., Elec., Fab., Prec., comma-followed)
test("Expand extended industry/business abbreviations (Bros., Assoc., Mach., Mgmt., Natl., Elec., Fab., Prec.)", () => {
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Smith Bros. Mach. & Equip. Co., Ltd."),
    "Smith Brothers Machinery & Equipment Company, Limited"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Natl. Prec. Fab. & Elec. Assoc. Inc."),
    "National Precision Fabrication & Electrical Associates Incorporated"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Apex Mfg., Inc."),
    "Apex Manufacturing, Incorporated"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("ABC MFG. & ENGG. CO., LTD."),
    "ABC Manufacturing & Engineering Company, Limited"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("KPT PRECISION TOOLS CO., LTD."),
    "KPT Precision Tools Company, Limited"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("FlexiPack Mfg. Co., Ltd."),
    "FlexiPack Manufacturing Company, Limited"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("iTech Solutions Inc."),
    "iTech Solutions Incorporated"
  );
});

// 8. Legal-form /i flags, trailing dots, CO, LTD, dotted acronyms, apostrophes, stopwords, and bare industry abbreviations
test("Handle AG/SA/SL case-insensitively, trailing-dot legal forms, CO, LTD, dotted acronyms, apostrophes, and stopwords", () => {
  // Issue 1 & 4: AG, SA, SL case-insensitive + trailing-dot legal forms
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("SIEMENS AG"), "Siemens Aktiengesellschaft");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("ACME AG."), "Acme Aktiengesellschaft");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("ACME S.A."), "Acme Société Anonyme");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("ACME SA"), "Acme Société Anonyme");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("IBERIA S.L."), "Iberia Sociedad Limitada");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("ACME LLC."), "Acme Limited Liability Company");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("ACME GMBH."), "Acme Gesellschaft Mit Beschränkter Haftung");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("ACME PLC."), "Acme Public Limited Company");

  // Issue 2: Dotted acronyms
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("ACME U.S.A."), "Acme U.S.A");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("ACME U.S.A. INC"), "Acme U.S.A. Incorporated");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("XYZ I.B.M."), "XYZ I.B.M");

  // Issue 3: Apostrophe names in all-caps source
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("JOHN O'CONNOR"), "John O'Connor");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("D'ANGELO INDUSTRIES"), "D'Angelo Industries");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("O'REILLY AUTO PARTS"), "O'Reilly Automotive Parts");

  // Issue 5: CO, LTD (comma, no dot)
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("ACME CO, LTD"), "Acme Company, Limited");

  // Issue 6: Stopwords & 2-4 letter uppercase words in mixed-case source
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("John's AUTO Repair"), "John's Automotive Repair");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("Smith AND Sons"), "Smith And Sons");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("Best HOME Deals"), "Best Home Deals");

  // Issue 7: Bare industry abbreviations without dot
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("XYZ FIN SERVICES"), "XYZ Financial Services");

  // Issue 8 & 9: &nbsp; trim and entity decode before isAllCapsSource
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("&nbsp;ACME &amp; CORP&nbsp;"), "Acme & Corporation");

  // Issue 10: Unpronounceable mixed-case acronyms with comma preserved (e.g. ICSN, Inc. -> ICSN, Incorporated)
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("ICSN, Inc."), "ICSN, Incorporated");
});

// 9. Preserve full names with hyphenated descriptors/regions and expand no-space Co.Ltd.
test("Preserve hyphenated descriptors/regions and expand no-space Co.Ltd.", () => {
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Apex - Precision Products Inc."),
    "Apex - Precision Products Incorporated"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("ABC Steel Company - USA"),
    "ABC Steel Company - USA"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Acme Co.Ltd."),
    "Acme Company Limited"
  );
});

// 10. Strip unwanted HTML, copyright years, trademarks, logos, contact/URLs, nav noise, and standalone placeholders
test("Strip unwanted items: copyright ranges, trademarks, logos, HTML tags, URLs/emails/phones, nav noise", () => {
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("&copy; 2020-2026 by Acme Precision Ltd."),
    "Acme Precision Limited"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Copyright © 2024 Acme Mfg. Inc. All Rights Reserved. Powered by WordPress"),
    "Acme Manufacturing Incorporated"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Home | © 2026 Acme Precision Ltd. - Official Website"),
    "Acme Precision Limited"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Acme Precision® (TM) Inc. Logo"),
    "Acme Precision Incorporated"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Acme Precision Ltd. | sales@acme.com | Tel: +1 555-123-4567 | https://acme.com"),
    "Acme Precision Limited"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Company Name: <b>Acme Tech. Co., Ltd.</b>"),
    "Acme Technology Company, Limited"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("New Wealth Industry Company, Limited. HST Hand Tool 鑫復工業股份有限公司"),
    "New Wealth Industry Company, Limited"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("New Wealth Industry Co., Ltd. HST Hand Tool 鑫復工業"),
    "New Wealth Industry Company, Limited"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("HST Hand Tool 鑫復工業股份有限公司"),
    "HST Hand Tool"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Met-Tech Inc - Research Triangle, NC"),
    "Met-Tech Incorporated"
  );
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("Logo"), "");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("Privacy Policy"), "");
  assert.strictEqual(CompanyNormalizer.normalizeCompanyName("404 Not Found"), "");
});

// 11. End-to-end full company name recovery in CrawlerEngine
(async () => {
  const CrawlerEngine = require("../crawlerEngine.js");
  const makeHtml = (body, url) => ({
    ok: true,
    status: 200,
    url,
    headers: { get: () => "text/html" },
    text: async () => body.replace("</body>", `<p>We are an established industrial manufacturer providing high quality precision components and machinery worldwide.</p></body>`)
  });

  // 10a. AI returns short name without country/legal suffix; footer has full "(China) Co., Ltd."
  const res1 = await CrawlerEngine.crawlAndExtractUrl("https://www.acme-precision.com/", {
    apiKey: "test",
    fetchFn: async (u) => makeHtml(`<html><head><title>Acme Precision</title></head><body><h1>Acme Precision</h1><p>We manufacture CNC parts.</p><footer>© 2026 Acme Precision (China) Co., Ltd. All Rights Reserved.</footer></body></html>`, u),
    geminiClient: {
      callGeminiWithRetryAndFallback: async () => ({
        data: {
          websiteStatus: "Working",
          notWorkingReason: "",
          businessType: "Manufacturer",
          companyProfile: "Available",
          companyName: "Acme Precision",
          countryName: "China",
          companyAddress: "100 Industrial Road, Suzhou",
          state: "Not Available",
          city: "Available",
          emailId: "sales@acme-precision.com",
          secondaryEmailId: "",
          phoneNumber: "5125550100",
          numberOfProducts: "3",
          productImages: "3",
          numberOfProductDescriptions: "3"
        }
      })
    }
  });
  assert.strictEqual(res1.data.companyName, "Acme Precision China Company, Limited");

  // 10b. AI returns partial "Apex Co." when source has "Apex Co., Ltd."
  const res2 = await CrawlerEngine.crawlAndExtractUrl("https://www.apex-co.com/", {
    apiKey: "test",
    fetchFn: async (u) => makeHtml(`<html><body><h1>Apex Co.</h1><p>We manufacture industrial valves.</p><footer>Copyright 2026 Apex Co., Ltd.</footer></body></html>`, u),
    geminiClient: {
      callGeminiWithRetryAndFallback: async () => ({
        data: {
          websiteStatus: "Working",
          notWorkingReason: "",
          businessType: "Manufacturer",
          companyProfile: "Available",
          companyName: "Apex Co.",
          countryName: "Taiwan",
          companyAddress: "100 Zhongshan Road, Taichung",
          state: "Not Available",
          city: "Available",
          emailId: "info@apex-co.com",
          secondaryEmailId: "",
          phoneNumber: "423550100",
          numberOfProducts: "3",
          productImages: "3",
          numberOfProductDescriptions: "3"
        }
      })
    }
  });
  assert.strictEqual(res2.data.companyName, "Apex Company, Limited");

  // 10c. AI returns short brand "Titan" when JSON-LD legalName has full "Titan Industrial Equipment Pvt. Ltd."
  const res3 = await CrawlerEngine.crawlAndExtractUrl("https://www.titan-equip.com/", {
    apiKey: "test",
    fetchFn: async (u) => makeHtml(`<html><head><script type="application/ld+json">{"@type":"Organization","legalName":"Titan Industrial Equipment Pvt. Ltd."}</script></head><body><h1>Titan</h1><p>We manufacture industrial pumps in our own factory.</p></body></html>`, u),
    geminiClient: {
      callGeminiWithRetryAndFallback: async () => ({
        data: {
          websiteStatus: "Working",
          notWorkingReason: "",
          businessType: "Manufacturer",
          companyProfile: "Available",
          companyName: "Titan",
          countryName: "India",
          companyAddress: "12 MIDC Road, Pune, Maharashtra",
          state: "Available",
          city: "Available",
          emailId: "info@titan-equip.com",
          secondaryEmailId: "",
          phoneNumber: "2025550100",
          numberOfProducts: "3",
          productImages: "3",
          numberOfProductDescriptions: "3"
        }
      })
    }
  });
  assert.strictEqual(res3.data.companyName, "Titan Industrial Equipment Private Limited");

  // 10d. Heuristic fallback (no API key) recovers full legal name from JSON-LD / footer copyright
  const res4 = await CrawlerEngine.crawlAndExtractUrl("https://www.kpt-tools.com/", {
    apiKey: "",
    fetchFn: async (u) => makeHtml(`<html><head><title>KPT | Home</title></head><body><h1>KPT Precision</h1><p>We manufacture precision tools in our factory. Address: 55 Industrial Park, Pune, Maharashtra.</p><footer>© 2026 KPT Precision Tools Pvt. Ltd. All Rights Reserved.</footer></body></html>`, u)
  });
  assert.strictEqual(res4.data.companyName, "KPT Precision Tools Private Limited");

  // 10e. Upgrades legal-suffixed title/footer name when body/About Us has fuller middle industry word (e.g. Equipment Co.Ltd)
  const res5 = await CrawlerEngine.crawlAndExtractUrl("http://st-heater.com/index-en.html", {
    apiKey: "test",
    fetchFn: async (u) => makeHtml(`<html><head><title>Changshu Sitong Electric Heating Co. Ltd</title><script type="application/ld+json">{"@type":"Organization","name":"Changshu Sitong Electric Heating Alternate Co. Ltd"}</script></head><body><p>Changshu Sitong Electric Heating Equipment Co.Ltd was founded in 1997, focusing on the R &amp; D and the production of heating elements.</p><footer>Copyright 2026 Changshu Sitong Electric Heating Equipment Co.Ltd</footer></body></html>`, u),
    geminiClient: {
      callGeminiWithRetryAndFallback: async () => ({
        data: {
          websiteStatus: "Working",
          notWorkingReason: "",
          businessType: "Manufacturer",
          companyProfile: "Available",
          companyName: "Changshu Sitong Electric Heating Company, Limited",
          countryName: "China",
          companyAddress: "Zhongguan Road, Zhouhang Town, Changshu City, Jiangsu Province",
          state: "Available",
          city: "Available",
          emailId: "wen@stheater.com",
          secondaryEmailId: "",
          phoneNumber: "51252591485",
          numberOfProducts: "3",
          productImages: "3",
          numberOfProductDescriptions: "3"
        }
      })
    }
  });
  assert.strictEqual(res5.data.companyName, "Changshu Sitong Electric Heating Equipment Company Limited");

  // 10f. Heuristic fallback skips leading "Home" title segment and strips copyright/powered-by clutter
  const res6 = await CrawlerEngine.crawlAndExtractUrl("https://www.nova-valves.com/", {
    apiKey: "",
    fetchFn: async (u) => makeHtml(`<html><head><title>Home | Nova Valves Inc.</title></head><body><h1>Nova Valves</h1><p>We manufacture industrial valves in our factory. Address: 200 Oak Street, Chicago, IL 60601.</p><footer>Copyright © 2020-2026 by Nova Valves Inc. Powered by WebStudio</footer></body></html>`, u)
  });
  assert.strictEqual(res6.data.companyName, "Nova Valves Incorporated");

  // 10g. Preserves hyphenated brand (Met-Tech) and strips hallucinated comma when source has "Met-Tech Inc"
  const res7 = await CrawlerEngine.crawlAndExtractUrl("http://www.met-techbilliards.com/", {
    apiKey: "test",
    fetchFn: async (u) => makeHtml(`<html><head><title>Met-Tech Inc - Research Triangle, NC - Billiard Equipment/Supplies</title></head><body><h1>Met-Tech</h1><p>105 S. Wilmington Street, Raleigh, NC 27601</p></body></html>`, u),
    geminiClient: {
      callGeminiWithRetryAndFallback: async () => ({
        data: {
          websiteStatus: "Working",
          notWorkingReason: "",
          businessType: "Manufacturer",
          companyProfile: "Available",
          companyName: "Met-Tech, Incorporated",
          countryName: "United States Of America",
          companyAddress: "105 South Wilmington Street, Raleigh, North Carolina",
          state: "Available",
          city: "Available",
          emailId: "mettech919@yahoo.com",
          secondaryEmailId: "",
          phoneNumber: "9198339460",
          numberOfProducts: "3",
          productImages: "3",
          numberOfProductDescriptions: "3"
        }
      })
    }
  });
  assert.strictEqual(res7.data.companyName, "Met-Tech Incorporated");

  // 10h. Fix stray dot after Co., Ltd. / Pvt. Ltd. when followed by comma/country/brackets, and preserve leading SA/AG/SL brand initials
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Acme (Taiwan) Co., Ltd."),
    "Acme Taiwan Company, Limited"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Apex Pvt. Ltd., India"),
    "Apex Private Limited, India"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("SA Precision Tools"),
    "SA Precision Tools"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("AG Industries Inc."),
    "AG Industries Incorporated"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Acme Precision | Manufacturers of Industrial Valves"),
    "Acme Precision"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Acme Ltd Privacy Policy"),
    "Acme Limited"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Acme &amp;amp; Sons Ltd."),
    "Acme & Sons Limited"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Salda Uždaroji Akcinė Bendrovė"),
    "Salda Uždaroji Akcinė Bendrovė"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Unidez Spółka Z Ograniczoną Odpowiedzialnością"),
    "Unidez Spółka Z Ograniczoną Odpowiedzialnością"
  );
  assert.strictEqual(
    CompanyNormalizer.normalizeCompanyName("Metalka Majur Društvo Sa Ograničenom Odgovornošću"),
    "Metalka Majur Društvo Sa Ograničenom Odgovornošću"
  );

  // 10i. Heuristic fallback handles "All Rights Reserved" before company name in copyright and uses og:site_name / contact page recovery
  const res8 = await CrawlerEngine.crawlAndExtractUrl("https://www.apex-tools.com/", {
    apiKey: "",
    fetchFn: async (u) => makeHtml(`<html><head><title>Home</title><meta property="og:site_name" content="Apex Tools"></head><body><h1>Apex Tools</h1><p>We manufacture precision cutting tools. Address: 500 Main Street, Detroit, MI 48201.</p><footer>© 2025. All Rights Reserved. Apex Tools Co., Ltd.</footer></body></html>`, u)
  });
  assert.strictEqual(res8.data.companyName, "Apex Tools Company, Limited");

  // 10j. Recovers full prefixed legal name from About/body crawledText when AI returns only short brand name
  const res9 = await CrawlerEngine.crawlAndExtractUrl("https://www.acmevalves.com/", {
    apiKey: "test",
    fetchFn: async (u) => makeHtml(`<html><head><title>Acme Valves</title></head><body><h1>Acme Valves</h1><p>About Us: Zhejiang Acme Precision Valves Co., Ltd. is a leading manufacturer of industrial valves. 100 Industrial Road, Ningbo, Zhejiang.</p></body></html>`, u),
    geminiClient: {
      callGeminiWithRetryAndFallback: async () => ({
        data: {
          websiteStatus: "Working",
          notWorkingReason: "",
          businessType: "Manufacturer",
          companyProfile: "Available",
          companyName: "Acme Valves",
          countryName: "China",
          companyAddress: "100 Industrial Road, Ningbo, Zhejiang",
          state: "Available",
          city: "Available",
          emailId: "sales@acmevalves.com",
          secondaryEmailId: "",
          phoneNumber: "57488889999",
          numberOfProducts: "3",
          productImages: "3",
          numberOfProductDescriptions: "3"
        }
      })
    }
  });
  assert.strictEqual(res9.data.companyName, "Zhejiang Acme Precision Valves Company, Limited");

  // 10k. Always crawls Privacy Policy / Terms & Conditions even when address already has a street number, recovering full legal companyName
  const res10 = await CrawlerEngine.crawlAndExtractUrl("https://www.zenithpumps.com/", {
    apiKey: "test",
    fetchFn: async (u) => {
      if (u.includes("privacy-policy")) {
        return makeHtml(`<html><head><title>Privacy Policy</title></head><body><h1>Privacy Policy</h1><p>This website is operated by Zenith Industrial Pumps Pvt. Ltd., registered in Pune, Maharashtra.</p></body></html>`, u);
      }
      if (u.includes("contact")) {
        return makeHtml(`<html><head><title>Contact Us</title></head><body><h1>Contact Us</h1><p>Zenith Pumps</p><p>123 MIDC Road, Bhosari, Pune, Maharashtra 411026</p><p>Email: info@zenithpumps.com | Tel: +91 20 2712 3456</p></body></html>`, u);
      }
      return makeHtml(`<html><head><title>Zenith Pumps</title></head><body><h1>Zenith Pumps</h1><p>We manufacture industrial centrifugal pumps.</p><nav><a href="/contact">Contact Us</a><a href="/privacy-policy">Privacy Policy</a></nav></body></html>`, u);
    },
    geminiClient: {
      callGeminiWithRetryAndFallback: async () => ({
        data: {
          websiteStatus: "Working",
          notWorkingReason: "",
          businessType: "Manufacturer",
          companyProfile: "Available",
          companyName: "Zenith Pumps",
          countryName: "India",
          companyAddress: "123 MIDC Road, Bhosari, Pune, Maharashtra",
          state: "Available",
          city: "Available",
          emailId: "info@zenithpumps.com",
          secondaryEmailId: "",
          phoneNumber: "2027123456",
          numberOfProducts: "3",
          productImages: "3",
          numberOfProductDescriptions: "3"
        }
      })
    }
  });
  assert.strictEqual(res10.data.companyName, "Zenith Industrial Pumps Private Limited");

  console.log("• Test: End-to-end full company name recovery (AI + JSON-LD + copyright + heuristic fallback) ... PASSED");
  console.log("==========================================================");
  console.log(`  COMPANY NAME RESULTS: ${passed + 1} PASSED, ${total - passed} FAILED (TOTAL ${total + 1})`);
  console.log("==========================================================");

  if (passed !== total) {
    process.exit(1);
  }
})();
