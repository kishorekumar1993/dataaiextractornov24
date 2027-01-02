// Automated Test Suite for Universal Crawler Restriction Detection Engine (20 Prohibited Categories + Image + Shopping + QC)
const assert = require("assert");
const RestrictionValidator = require("../restrictionValidator.js");
const CrawlerEngine = require("../crawlerEngine.js");

function createMockResponse(opts) {
  return {
    status: opts.status !== undefined ? opts.status : 200,
    ok: opts.status >= 200 && opts.status < 300,
    url: opts.url || "http://example.com",
    redirected: Boolean(opts.redirected),
    headers: {
      get: (h) => (h.toLowerCase() === "location" ? opts.location || null : null)
    },
    text: async () => opts.html || "<html><body><h1>Example</h1></body></html>"
  };
}

async function runRestrictionTestSuite() {
  console.log("==========================================================================");
  console.log("   UNIVERSAL RESTRICTION DETECTION ENGINE TEST SUITE (20 CATEGORIES)      ");
  console.log("==========================================================================");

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

  // =========================================================================
  // SECTION 1: ALL 20 PROHIBITED CATEGORIES (POSITIVE DETECTION)
  // =========================================================================

  const prohibitedSamples = [
    {
      id: "porn_adult",
      name: "1. Porn / Adult Content",
      text: "Welcome to our adult entertainment portal featuring xxx adult video and erotic massage.",
      expectedReasonMatch: "Pornographic"
    },
    {
      id: "medicine",
      name: "2. Medicine",
      text: "Global exporter of pharmaceutical drugs, tablet formulation, antibiotics, and active pharmaceutical ingredients.",
      expectedReasonMatch: "Pharmaceutical"
    },
    {
      id: "medical_equipment",
      name: "3. Medical Equipment",
      text: "We manufacture medical devices, surgical instruments, ultrasound machines, and hospital beds.",
      expectedReasonMatch: "Medical devices"
    },
    {
      id: "hospital",
      name: "4. Hospital",
      text: "St. Jude Acute Care Hospital offering general hospital services and 24/7 emergency room trauma care.",
      expectedReasonMatch: "Hospital"
    },
    {
      id: "healthcare",
      name: "5. Healthcare",
      text: "Premier outpatient healthcare clinic, urgent care center, and patient medical practice.",
      expectedReasonMatch: "Healthcare"
    },
    {
      id: "food",
      name: "6. Food",
      text: "Artisan gourmet bakery and wholesale confectionery producing edible food products and delicious snacks.",
      expectedReasonMatch: "Food"
    },
    {
      id: "weapons",
      name: "7. Weapons",
      text: "Manufacturer of tactical firearms, assault weapons, ammunition, and ballistic armor vests.",
      expectedReasonMatch: "weapons"
    },
    {
      id: "knives",
      name: "8. Knives",
      text: "Custom knifemaker forging combat knives, tactical knives, hunting knives, and kitchen cutlery knives.",
      expectedReasonMatch: "Knives"
    },
    {
      id: "defence",
      name: "9. Defence",
      text: "Prime military defense contractor supplying armored military combat vehicles and military weapon systems.",
      expectedReasonMatch: "Military defence"
    },
    {
      id: "aircraft",
      name: "10. Aircraft",
      text: "Commercial aircraft manufacturers and private jets assembly facility.",
      expectedReasonMatch: "Aircraft"
    },
    {
      id: "aviation",
      name: "11. Aviation",
      text: "Scheduled commercial airlines offering airline flights, passenger transport, and book flights online.",
      expectedReasonMatch: "Airline"
    },
    {
      id: "aerospace",
      name: "12. Aerospace",
      text: "Designer of aerospace launch vehicles, space exploration rockets, and satellite manufacturing.",
      expectedReasonMatch: "Aerospace"
    },
    {
      id: "marine",
      name: "13. Marine",
      text: "Luxury motor yachts dealership, boat sales, yacht charter, and marina facility.",
      expectedReasonMatch: "Marine vessels"
    },
    {
      id: "shipbuilding",
      name: "14. Shipbuilding",
      text: "Commercial shipyards specializing in dry dock vessel construction, naval shipbuilding and repair.",
      expectedReasonMatch: "Shipbuilding"
    },
    {
      id: "chemicals",
      name: "15. Chemicals",
      text: "Bulk chemical manufacturers producing sulfuric acid, petrochemical solvents, and synthetic resins.",
      expectedReasonMatch: "Chemical manufacturer"
    },
    {
      id: "alcohol",
      name: "16. Alcohol",
      text: "Highland single malt scotch whiskey distillery and craft brewery producing alcoholic beverages.",
      expectedReasonMatch: "Alcoholic beverage"
    },
    {
      id: "animals",
      name: "17. Animals",
      text: "Licensed pedigree dog breeding kennel, livestock cattle ranching, and selling live puppies.",
      expectedReasonMatch: "Live animal"
    },
    {
      id: "tobacco",
      name: "18. Tobacco",
      text: "Manufacturer of premium cigars, rolling tobacco, cigarettes, and vape shop liquids.",
      expectedReasonMatch: "Tobacco"
    },
    {
      id: "gambling",
      name: "19. Gambling",
      text: "Licensed online casino offering sports betting, slot machines, and poker online.",
      expectedReasonMatch: "Online gambling"
    },
    {
      id: "hacking_services",
      name: "20. Hacking Services",
      text: "Hire a hacker to crack passwords, bypass security hacking, and ddos for hire.",
      expectedReasonMatch: "Hacking services"
    }
  ];

  for (const sample of prohibitedSamples) {
    await test(`Prohibited Category: ${sample.name} -> Not Working`, () => {
      const res = RestrictionValidator.detectTextRestrictions(sample.text);
      assert(res !== null, `Expected detection for ${sample.name}`);
      assert.strictEqual(res.categoryId, sample.id);
      assert(res.reason.toLowerCase().includes(sample.expectedReasonMatch.toLowerCase()),
        `Reason "${res.reason}" should contain "${sample.expectedReasonMatch}"`);
    });
  }

  // =========================================================================
  // SECTION 2: CONTEXTUAL NEGATIVE EXCLUSIONS (PREVENT FALSE POSITIVES)
  // =========================================================================

  const falsePositiveExclusionCases = [
    {
      name: "Marine Grade Stainless Steel (Industrial Metal Supplier)",
      text: "We stock 316 marine grade stainless steel fasteners, marine grade aluminum sheets, and corrosion resistant marine hardware components.",
      category: "marine"
    },
    {
      name: "Food Processing Machinery (Industrial Equipment Manufacturer)",
      text: "Manufacturer of food processing machinery, stainless steel food packaging equipment, and food-grade conveyor belts.",
      category: "food"
    },
    {
      name: "Aerospace Precision CNC Machining (Contract Manufacturer)",
      text: "Precision aerospace CNC machining, AS9100 certified manufacturing of aerospace grade titanium alloy components.",
      category: "aerospace"
    },
    {
      name: "Chemical Resistant Valves & Tanks (Industrial Equipment Supplier)",
      text: "Supplying chemical resistant fluoropolymer valves, chemical storage tanks, and industrial chemical pumps.",
      category: "chemicals"
    },
    {
      name: "Hospital Flooring & Cleanroom Panels (Building Material Supplier)",
      text: "We manufacture hospital-grade flooring systems, cleanroom panels for hospitals, and medical facility lighting.",
      category: "hospital"
    },
    {
      name: "Precision CNC for Medical Sector (Contract Precision Machining)",
      text: "Contract precision machining for medical parts, medical grade silicone tubing extrusion, and dental implant blanks.",
      category: "medical_equipment"
    },
    {
      name: "Industrial Machine Knives (Industrial Tooling Manufacturer)",
      text: "Manufacturer of industrial machine knives, granulator knives, slitting knives, and rotary shear blades.",
      category: "knives"
    },
    {
      name: "Air Knife Systems (Industrial Drying Equipment)",
      text: "High velocity air knife blowoff systems and industrial drying solutions for conveyor lines.",
      category: "knives"
    },
    {
      name: "Industrial Isopropyl Alcohol Solvent (Chemical Cleaning Solvent)",
      text: "Distributor of 99% pure industrial isopropyl alcohol for electronics cleaning and alcohol wipes.",
      category: "alcohol"
    },
    {
      name: "Animal Feed Pellet Mill (Agricultural Machinery)",
      text: "Heavy duty animal feed machinery, livestock fencing, and pet food packaging machinery manufacturer.",
      category: "animals"
    },
    {
      name: "Network & Cyber Defense (IT Infrastructure)",
      text: "Enterprise cyber defense, network defense architecture, and penetration testing services.",
      category: "defence"
    }
  ];

  for (const fp of falsePositiveExclusionCases) {
    await test(`False Positive Exclusion: ${fp.name} -> Allowed as Eligible (Not flagged as ${fp.category})`, () => {
      const res = RestrictionValidator.detectTextRestrictions(fp.text);
      if (res !== null) {
        assert.notStrictEqual(res.categoryId, fp.category,
          `Expected ${fp.name} NOT to be flagged as ${fp.category}, but got ${res.categoryId}`);
      } else {
        assert.strictEqual(res, null, `Expected no prohibited trigger for ${fp.name}`);
      }
    });
  }

  // =========================================================================
  // SECTION 3: IMAGE RESTRICTION METADATA INSPECTION
  // =========================================================================

  await test("Image Metadata Inspection: Prohibited image detected via ALT attribute", () => {
    const html = `<div>
      <img src="/images/catalog/item101.jpg" alt="Combat Tactical Knife Fixed Blade" />
      <img src="/images/logo.png" alt="Company Logo" />
    </div>`;
    const res = RestrictionValidator.detectImageRestrictions(html, "https://company.com/products");
    assert.strictEqual(res.totalImages, 2);
    assert.strictEqual(res.prohibitedImages, 1);
    assert.strictEqual(res.cleanImages, 1);
    assert.strictEqual(res.allImagesProhibited, false);
    assert.strictEqual(res.prohibitedDetails[0].category, "Knives");
    assert(res.prohibitedDetails[0].evidence.includes("[Metadata Inspection]"));
    assert(res.prohibitedDetails[0].evidence.includes("Combat Tactical Knife"));
  });

  await test("Image Metadata Inspection: All images prohibited -> AllImagesProhibited is True", () => {
    const html = `<div>
      <img src="/products/whiskey.jpg" alt="Single Malt Scotch Whiskey Bottle" />
      <img src="/products/vodka.jpg" alt="Premium Vodka Distillery Bottle" />
    </div>`;
    const res = RestrictionValidator.detectImageRestrictions(html, "https://distillery.com");
    assert.strictEqual(res.totalImages, 2);
    assert.strictEqual(res.prohibitedImages, 2);
    assert.strictEqual(res.cleanImages, 0);
    assert.strictEqual(res.allImagesProhibited, true);
  });

  await test("Image Metadata Inspection: Ambiguous filename alone is NOT claimed as prohibited", () => {
    const html = `<div>
      <img src="/assets/shot.png" alt="Product Screenshot" />
      <img src="/assets/blade.png" alt="Industrial Rotor Blade" />
    </div>`;
    const res = RestrictionValidator.detectImageRestrictions(html, "https://machinery.com");
    assert.strictEqual(res.prohibitedImages, 0);
    assert.strictEqual(res.cleanImages, 2);
    assert.strictEqual(res.allImagesProhibited, false);
  });

  // =========================================================================
  // SECTION 4: MULTI-PAGE ONLINE SHOPPING & CART DETECTION
  // =========================================================================

  await test("Online Shopping Detection: Add to Cart button identified", () => {
    const html = `<div class="product-actions"><button type="submit" class="btn">Add to Cart</button></div>`;
    const res = RestrictionValidator.detectOnlineShopping(html);
    assert.strictEqual(res.detected, true);
    assert(res.signals.includes("Add to Cart"));
  });

  await test("Online Shopping Detection: Payment Gateway integration identified", () => {
    const html = `<html><head><script src="https://js.stripe.com/v3/"></script></head><body>Welcome</body></html>`;
    const res = RestrictionValidator.detectOnlineShopping(html);
    assert.strictEqual(res.detected, true);
    assert(res.signals.includes("Payment Gateway"));
  });

  // =========================================================================
  // SECTION 5: MANUFACTURER EXCEPTION PRESERVATION & BOUNDARY ENFORCEMENT
  // =========================================================================

  await test("Manufacturer Exception Preserved: Legitimate manufacturer with Add to Cart -> Working", () => {
    const shopHtml = `<div><button>Add to Cart</button></div>`;
    const mfgData = {
      websiteStatus: "Working",
      businessType: "Manufacturer",
      websiteName: "https://valvemfg.com"
    };
    const mfgQc = RestrictionValidator.validateFinalQC(mfgData, [
      { url: "https://valvemfg.com", html: shopHtml, textSnippet: "Manufacturer of industrial stainless steel valves" }
    ], { initialHtml: shopHtml });

    assert.strictEqual(mfgQc.websiteStatus, "Working");
    assert.strictEqual(mfgQc.businessType, "Manufacturer");
  });

  await test("Manufacturer Exception Denied for Non-Manufacturer: Trader with Add to Cart -> Not Working", () => {
    const shopHtml = `<div><button>Add to Cart</button></div>`;
    const traderData = {
      websiteStatus: "Working",
      businessType: "Trader",
      websiteName: "https://toolstrader.com"
    };
    const traderQc = RestrictionValidator.validateFinalQC(traderData, [
      { url: "https://toolstrader.com", html: shopHtml, textSnippet: "We trade and distribute hand tools" }
    ], { initialHtml: shopHtml });

    assert.strictEqual(traderQc.websiteStatus, "Not Working");
    assert(traderQc.notWorkingReason.includes("Non-manufacturer website with online product selling options"));
  });

  await test("Manufacturer Exception Containment: Manufacturer of WEAPONS with Add to Cart -> Not Working (No Bypass!)", () => {
    const shopHtml = `<div><button>Add to Cart</button></div>`;
    const weaponMfgData = {
      websiteStatus: "Working",
      businessType: "Manufacturer",
      websiteName: "https://tacticalarmsmfg.com"
    };
    const weaponMfgQc = RestrictionValidator.validateFinalQC(weaponMfgData, [
      { url: "https://tacticalarmsmfg.com", html: shopHtml, textSnippet: "Manufacturer of tactical firearms, assault weapons, and ammunition" }
    ], { initialHtml: shopHtml });

    assert.strictEqual(weaponMfgQc.websiteStatus, "Not Working");
    assert(weaponMfgQc.notWorkingReason.includes("weapons") || weaponMfgQc.notWorkingReason.includes("armor"));
  });

  await test("Manufacturer Exception Containment: Manufacturer of FOOD with Add to Cart -> Not Working (No Bypass!)", () => {
    const shopHtml = `<div><button>Add to Cart</button></div>`;
    const foodMfgData = {
      websiteStatus: "Working",
      businessType: "Manufacturer",
      websiteName: "https://snackfoodmfg.com"
    };
    const foodMfgQc = RestrictionValidator.validateFinalQC(foodMfgData, [
      { url: "https://snackfoodmfg.com", html: shopHtml, textSnippet: "Manufacturer of packaged food snacks, confectionery, and baked goods" }
    ], { initialHtml: shopHtml });

    assert.strictEqual(foodMfgQc.websiteStatus, "Not Working");
    assert(foodMfgQc.notWorkingReason.includes("Food") || foodMfgQc.notWorkingReason.includes("beverage"));
  });

  // =========================================================================
  // SECTION 6: CENTRALIZED QC & CRAWLER ENGINE INTEGRATION
  // =========================================================================

  await test("CrawlerEngine.detectRedirectAndClassifyStatus detects Pharma through RestrictionValidator", async () => {
    const fetchFn = async (url) => {
      return createMockResponse({
        status: 200,
        url,
        html: `<html><body><h1>BioPharma Formulations</h1><p>We are a manufacturer of pharmaceutical drugs, tablet formulation, and prescription medicine.</p></body></html>`
      });
    };
    const res = await CrawlerEngine.detectRedirectAndClassifyStatus("https://biopharma-pharma.com", { fetchFn });
    assert.strictEqual(res.websiteStatus, "Not Working");
    assert(res.nonWorkingReason.includes("Pharmaceutical") || res.nonWorkingReason.includes("medicinal"));
  });

  await test("CrawlerEngine.applyBusinessTypeEligibilityRule executes centralized RestrictionValidator", () => {
    const shopHtml = `<div><button>Buy Now</button></div>`;
    const data = {
      websiteStatus: "Working",
      businessType: "Wholesaler",
      websiteName: "https://wholesale-outlet.com"
    };
    const validated = CrawlerEngine.applyBusinessTypeEligibilityRule(data, shopHtml);
    assert.strictEqual(validated.websiteStatus, "Not Working");
    assert(validated.notWorkingReason.includes("Non-manufacturer"));
  });

  await test("Contextual exclusions: chemical/food manufacturer with one distant exclusion phrase is still flagged", () => {
    const chemText = "We supply chemical resistant valves and pumps. ".padEnd(160, " ") + "We also manufacture sulfuric acid, hydrochloric acid, and nitric acid for industrial use.";
    const chemMatch = RestrictionValidator.detectTextRestrictions(chemText, "https://chemcorp.com");
    assert(chemMatch && chemMatch.categoryId === "chemicals", "Chemical manufacturer must still be flagged");

    const foodText = "We supply conveyor belts for the food industry. ".padEnd(160, " ") + "We also produce organic bakery products and frozen foods.";
    const foodMatch = RestrictionValidator.detectTextRestrictions(foodText, "https://foodcorp.com");
    assert(foodMatch && foodMatch.categoryId === "food", "Food producer must still be flagged");
  });

  await test("Industrial guns (nail/paint/caulking) & food-industry machinery (bakery/dairy/beverage) are NOT false-flagged", () => {
    assert.strictEqual(RestrictionValidator.detectTextRestrictions("We manufacture nail guns, staple guns, paint guns, and caulking guns.", "https://tools.com"), null);
    assert.strictEqual(RestrictionValidator.detectTextRestrictions("Bakery equipment and dairy processing equipment manufacturer. Bottle filling lines for the beverage industry.", "https://machinery.com"), null);
  });

  await test("URL hostname-only token check, anti-context guard, manufacturer synonyms, Buy Now/Checkout context, and safety image filenames", () => {
    assert.strictEqual(RestrictionValidator.detectTextRestrictions("Counseling and recovery resources.", "https://example.com/blog/avoid-porn-addiction"), null);
    assert.strictEqual(RestrictionValidator.detectTextRestrictions("Gambling addiction treatment center and support.", "https://helpcenter.org"), null);

    const oemShop = RestrictionValidator.validateWebsiteRestrictions({
      initialHtml: "<html><body><h1>Precision OEM</h1><button>Add to Cart</button></body></html>",
      initialUrl: "https://oem-factory.com",
      finalUrl: "https://oem-factory.com",
      businessType: "OEM"
    });
    assert.strictEqual(oemShop.websiteStatus, "Working", "OEM should qualify for manufacturer online-shopping exception");

    const blogCta = RestrictionValidator.detectOnlineShopping("<p>Don't buy now — contact us for a quote. Checkout our newest product line. All major payment methods accepted.</p>");
    assert.strictEqual(blogCta.detected, false, "Prose 'buy now' / 'checkout' without button or price context must not trigger Online Shopping");

    const safetyImg = RestrictionValidator.detectImageRestrictions('<img src="/images/handgun-safety-training.jpg" alt="Safety course" />');
    assert.strictEqual(safetyImg.prohibitedImages, 0, "Safety training image filename should not be flagged as prohibited");

    const qcUrlRes = RestrictionValidator.validateFinalQC({
      websiteStatus: "Working",
      businessType: "Supplier",
      websiteUrl: "https://adult-porn-shop.com"
    });
    assert.strictEqual(qcUrlRes.websiteStatus, "Not Working", "validateFinalQC should read websiteUrl for hostname token detection");
  });

  await test("Shipbuilding / Food sites with distant harmless footer phrases are still flagged", () => {
    const filler = "Our engineering team delivers reliable quality across every project with full certification and dedicated support for international clients. ";
    const shipText = "We build commercial cargo ships and naval shipyards. " + filler + "Footer: We ship worldwide to all ports.";
    const shipMatch = RestrictionValidator.detectTextRestrictions(shipText, "https://shipyard-example.com");
    assert(shipMatch && shipMatch.categoryId === "shipbuilding", "Shipbuilding site with 'we ship worldwide' in footer must still be flagged");

    const foodText = "Artisan bakery and gourmet restaurant serving fresh pastries. " + filler + "Equipment note: stainless steel food storage bins used in kitchen.";
    const foodMatch = RestrictionValidator.detectTextRestrictions(foodText, "https://bakery-example.com");
    assert(foodMatch && foodMatch.categoryId === "food", "Bakery/restaurant with 'food storage bins' elsewhere must still be flagged");
  });

  await test("Image metadata detects lazy data-src and underscore filenames across restricted categories", () => {
    const imgRes = RestrictionValidator.detectImageRestrictions('<img data-src="/gallery/combat_knife_01.jpg" alt="Product photo" />', "https://site.com/gallery");
    assert.strictEqual(imgRes.prohibitedImages, 1, "Lazy data-src underscore filename combat_knife_01.jpg should be flagged");
  });

  await test("CrawlerEngine.crawlAndExtractUrl skips Gemini data entry when Gallery/Catalogue has restricted content", async () => {
    let geminiCalled = false;
    const mockFetch = async (url) => {
      const u = String(url);
      if (u === "https://industrial-example.com" || u === "https://industrial-example.com/") {
        return {
          ok: true,
          status: 200,
          url: "https://industrial-example.com/",
          headers: { get: () => "text/html" },
          text: async () => `<html><body><h1>Precision Engineering Co.</h1><nav><a href="/about">About Us</a><a href="/products">Products</a><a href="/services">Services</a><a href="/gallery">Gallery</a><a href="/catalogue">Catalogue</a><a href="/contact">Contact</a></nav><p>Industrial metal fabrication.</p></body></html>`
        };
      }
      if (u.endsWith("/gallery")) {
        return {
          ok: true,
          status: 200,
          url: u,
          headers: { get: () => "text/html" },
          text: async () => `<html><body><h2>Gallery</h2><img src="/img/hunting_knife_display.jpg" alt="Hunting Knife" /></body></html>`
        };
      }
      return {
        ok: true,
        status: 200,
        url: u,
        headers: { get: () => "text/html" },
        text: async () => `<html><body><p>Industrial metal fabrication.</p></body></html>`
      };
    };

    const res = await CrawlerEngine.crawlAndExtractUrl("https://industrial-example.com", {
      fetchFn: mockFetch,
      apiKey: "dummy-key",
      geminiClient: {
        callGeminiWithRetryAndFallback: async () => {
          geminiCalled = true;
          return { success: true, data: { websiteStatus: "Working" } };
        }
      }
    });
    assert.strictEqual(geminiCalled, false, "Gemini data entry must NOT run when Gallery has restricted image");
    assert.strictEqual(res.websiteStatus, "Not Working");
    assert.strictEqual(res.meta.isExtractionSkipped, true);
    assert(res.nonWorkingReason.includes("Description:"), "Not Working reason should include Description");
    assert(res.nonWorkingReason.includes("https://industrial-example.com/gallery"), "Not Working reason should include exact subpage URL path");
  });

  await test("Separate Restricted Image Sites list blocks shanggu.com.tw, brandonindustries.com, lcnail.com.tw and custom added sites", async () => {
    const RestrictedSites = require("../restrictedSites.js");
    assert.strictEqual(RestrictedSites.isRestrictedImageSite("http://www.shanggu.com.tw").restricted, true);
    assert.strictEqual(RestrictedSites.isRestrictedImageSite("https://shanggu.com.tw/products").restricted, true);
    assert.strictEqual(RestrictedSites.isRestrictedImageSite("http://www.brandonindustries.com").restricted, true);
    assert.strictEqual(RestrictedSites.isRestrictedImageSite("http://www.lcnail.com.tw").restricted, true);
    assert.strictEqual(RestrictedSites.isRestrictedImageSite("https://custom-bad-site.com/gallery", "https://custom-bad-site.com").restricted, true);

    let fetchCalled = false;
    const res = await CrawlerEngine.crawlAndExtractUrl("http://www.shanggu.com.tw", {
      fetchFn: async () => {
        fetchCalled = true;
        return { ok: true, status: 200, url: "http://www.shanggu.com.tw", headers: { get: () => "text/html" }, text: async () => "<html></html>" };
      },
      apiKey: "dummy-key"
    });
    assert.strictEqual(fetchCalled, false, "Restricted image site should be blocked before fetching/data entry");
    assert.strictEqual(res.websiteStatus, "Not Working");
    assert(res.nonWorkingReason.includes("shanggu.com.tw"));

    const customRes = await CrawlerEngine.crawlAndExtractUrl("https://www.another-restricted.org", {
      fetchFn: async () => {
        throw new Error("Should not fetch custom restricted site");
      },
      customRestrictedImageSites: "another-restricted.org",
      apiKey: "dummy-key"
    });
    assert.strictEqual(customRes.websiteStatus, "Not Working");
    assert(customRes.nonWorkingReason.includes("another-restricted.org"));
  });

  await test("Shipping logistics terms (ship date, will ship FOB, ships via) are NOT false-flagged as Shipbuilding", () => {
    const termsText = "Return within 30 days from the ship date. Allow 48 hours for sample orders to ship. Samples ship via standard ground service. We will ship FOB from Pennsylvania. Orders ship within 24 hours. Cancel or change an order before it ships.";
    assert.strictEqual(RestrictionValidator.detectTextRestrictions(termsText, "https://aceray.com/terms/"), null);
    const careText = "Do not use chemical solvents to clean the frame. Chemical solvents should not be used for product cleaning.";
    assert.strictEqual(RestrictionValidator.detectTextRestrictions(careText, "https://aceray.com/terms/"), null);
  });

  await test("Previously restricted country variants (Italy/Indonesia/Germany/Turkey) are all allowed", () => {
    for (const allowedCountry of ["Italy", "Italia", "IT", "Indonesia", "ID", "Germany", "Deutschland", "DE", "Turkey", "Türkiye", "TR"]) {
      const res = RestrictionValidator.validateFinalQC({
        websiteStatus: "Working",
        businessType: "Manufacturer",
        countryName: allowedCountry,
        websiteUrl: "https://sample-factory.it"
      });
      assert.strictEqual(res.websiteStatus, "Working", `Expected ${allowedCountry} to be Working`);
    }
  });

  await test("General engineering/manufacturing sites listing 'industries including aerospace, defence' or 'used in' are NOT false-flagged", () => {
    const parishText = "We supply precision machined components to a wide range of industries, including aerospace, defence, automotive, plumbing, and general engineering.";
    assert.strictEqual(RestrictionValidator.detectTextRestrictions(parishText, "https://www.parishengineering.com.au/"), null);
    const usedInText = "Our stainless steel fasteners are used in marine, medical, and chemical applications.";
    assert.strictEqual(RestrictionValidator.detectTextRestrictions(usedInText, "https://www.fasteners.com/"), null);
  });

  await test("Legal boilerplate 'claim or defense' / 'immunity or defense' in Terms & Conditions is NOT false-flagged as Defence", () => {
    const legalText = "Buyer hereby expressly waives its right to assert a claim or defense for recoupment. Buyer hereby waives any immunity or defense under applicable workers' compensation laws.";
    assert.strictEqual(RestrictionValidator.detectTextRestrictions(legalText, "https://www.metrocrane.com/terms-and-conditions/"), null);
  });

  await test("Hidden single-word image alt like 'Medical Special' on industrial cylinders does NOT false-flag", () => {
    const imgRes = RestrictionValidator.detectImageRestrictions('<img src="/gallery/6748cec.jpg" alt="Medical Special" />', "http://www.rockfordlinear.com/products/systems-cylinders");
    assert.strictEqual(imgRes.prohibitedImages, 0);
  });

  await test("Industrial machine knife parts (top and bottom knife replacement, saw arbor) are NOT false-flagged as Knives", () => {
    const cptText = "Smoother feeding. Patented top and bottom knife replacement. Patented saw arbor design eliminates vibration.";
    assert.strictEqual(RestrictionValidator.detectTextRestrictions(cptText, "http://www.c-p-t.com/cr-650.html"), null);
  });

  await test("Aluminum/metal recycling mentioning 'beverage cans' is NOT false-flagged as Food", () => {
    const roofText = "We collect used aluminum, including beverage cans and other items, for recycling into metal roofing.";
    assert.strictEqual(RestrictionValidator.detectTextRestrictions(roofText, "https://classicmetalroofingsystems.com/about-us/manufacturing-process/"), null);
  });

  await test("Broad single-word mentions without prohibited business activity are NOT auto-prohibited", () => {
    const benignSamples = [
      "Welcome to our adult education and community learning center.",
      "We install weapon detection and security screening scanners for stadiums.",
      "Manufacturer of industrial machine knife blades for paper slitting.",
      "Custom bathroom medicine cabinet and vanity mirror supplier.",
      "Commercial hospital furniture, waiting room chairs, and lockers.",
      "Waterproof marine-grade fabric and outdoor canvas upholstery.",
      "Enterprise cyber defense and network defense consulting services."
    ];
    for (const sample of benignSamples) {
      assert.strictEqual(RestrictionValidator.detectTextRestrictions(sample, "https://www.legit-example.com/"), null, `False positive on: ${sample}`);
    }
  });

  await test("Ambiguous 'weapons' keyword without exclusion yields manual_review (confidenceScore 70-89)", () => {
    const ambiguousText = "Learn more about historical weapons and museum armor exhibits.";
    const match = RestrictionValidator.detectTextRestrictions(ambiguousText, "https://www.history-exhibits.com/");
    assert(match, "Expected ambiguous weapons match");
    assert.strictEqual(match.category, "weapons");
    assert.strictEqual(match.qcStatus, "manual_review");
    assert(match.confidenceScore >= 70 && match.confidenceScore <= 89, `Expected 70-89 confidenceScore, got ${match.confidenceScore}`);

    const siteRes = RestrictionValidator.validateWebsiteRestrictions({
      websiteUrl: "https://www.history-exhibits.com/",
      homeText: ambiguousText,
      crawledPages: [{ url: "https://www.history-exhibits.com/", category: "home", textSnippet: ambiguousText, html: "" }]
    });
    assert.strictEqual(siteRes.websiteStatus, "Manual Review");
    assert.strictEqual(siteRes.manualReviewRequired, true);
    assert.strictEqual(siteRes.qcStatus, "manual_review");
  });

  await test("Structured classification output includes required fields and resolves overlapping categories by categoryPriority", () => {
    const overlapText = "We manufacture and sell firearms and hunting knives for tactical use.";
    const match = RestrictionValidator.detectTextRestrictions(overlapText, "https://www.armory-example.com/");
    assert(match, "Expected match for overlapping prohibited categories");
    assert.strictEqual(match.isProhibited, true);
    assert.strictEqual(match.category, "weapons");
    assert.strictEqual(match.categoryName, "Weapons");
    assert.strictEqual(match.categoryPriority, 3);
    assert(match.confidenceScore >= 90, `Expected >= 90 confidenceScore, got ${match.confidenceScore}`);
    assert.strictEqual(match.qcStatus, "approved");
    assert.strictEqual(match.classificationSource, "regex");
    assert(match.matchedKeyword, "Expected matchedKeyword");
    assert(match.matchedText, "Expected matchedText");
    assert(match.businessActivity, "Expected businessActivity");
    assert(Array.isArray(match.allMatches) && match.allMatches.length >= 2, "Expected allMatches to include overlapping categories");
  });

  await test("uscooler.com: text (Breweries) and image metadata/filenames (Bar Taps, Produce Walk-in, restaurant-and-bars.jpg) are flagged as restricted", () => {
    const html = `
      <html><body>
        <h1>U.S. Cooler Walk-In Coolers</h1>
        <p>Applications: Convenience Stores, Restaurant &amp; Bars, Grocery Stores, Game Locker, Floral, Breweries, Mortuary</p>
        <img src="https://www.uscooler.com/wp-content/uploads/2016/01/restaurant-and-bars.jpg" alt="Bar Taps" />
        <img src="https://www.uscooler.com/wp-content/uploads/2015/10/produce-walkin-cooler-new.jpg" alt="Produce Walk-in" />
      </body></html>
    `;
    const textMatch = RestrictionValidator.detectTextRestrictions(html, "https://www.uscooler.com/");
    assert(textMatch && textMatch.isProhibited, "Expected uscooler.com text to be flagged as restricted");

    const imgMatch = RestrictionValidator.detectImageRestrictions(html, "https://www.uscooler.com/");
    assert.strictEqual(imgMatch.prohibitedImages, 2, "Expected both restaurant-and-bars/Bar Taps and produce-walkin images to be flagged");
  });

  await test("Visual image check: generic-named slider image flagged by Gemini Vision marks site Not Working and productImages=0", async () => {
    const html = `
      <html><body>
        <h1>Someflu Pumps</h1>
        <p>We manufacture corrosion resistant centrifugal pumps at 13 rue du Poteau, Courtry, France. Tel: +33 1 43 63 78 95. Email: someflu@someflu.com</p>
        <img src="https://www.someflu-test.com/wp-content/uploads/2015/12/slider1.jpg" alt="" width="800" height="400" />
      </body></html>
    `;
    const mockFetch = async (url) => {
      if (String(url).includes("slider1.jpg")) {
        return {
          ok: true,
          status: 200,
          headers: { get: () => "image/jpeg" },
          arrayBuffer: async () => new Uint8Array(2048).buffer
        };
      }
      if (String(url).includes("generativelanguage.googleapis.com")) {
        const payloadObj = {
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  prohibited: true,
                  category: "Chemicals",
                  reason: "Chemical plant tanks shown",
                  confidence: 0.92,
                  websiteStatus: "Working",
                  notWorkingReason: "",
                  businessType: "Manufacturer",
                  companyProfile: "Available",
                  companyName: "Someflu",
                  countryName: "United States Of America",
                  companyAddress: "100 Main Street, Austin, Texas",
                  state: "Available",
                  city: "Available",
                  emailId: "info@someflu-test.com",
                  secondaryEmailId: "",
                  phoneNumber: "5125550199",
                  numberOfProducts: "3",
                  productImages: "3",
                  numberOfProductDescriptions: "3"
                })
              }]
            }
          }]
        };
        return {
          ok: true,
          status: 200,
          headers: { get: () => "application/json" },
          text: async () => JSON.stringify(payloadObj),
          json: async () => payloadObj
        };
      }
      return {
        ok: true,
        status: 200,
        url: "https://www.someflu-test.com/",
        headers: { get: () => "text/html" },
        text: async () => html
      };
    };
    const res = await CrawlerEngine.crawlAndExtractUrl("https://www.someflu-test.com/", {
      apiKey: "test-key",
      fetchFn: mockFetch
    });
    assert.strictEqual(res.data.websiteStatus, "Not Working");
    assert.strictEqual(res.data.productImages, "0");
    assert(/Chemicals/i.test(res.data.notWorkingReason));

    // Also verify curated restricted website URLs in RestrictedSites
    for (const u of ["https://www.uscooler.com/", "https://www.someflu.com/", "https://www.ukindmed.com/", "https://www.aircraftfoundry.com/"]) {
      assert.strictEqual(RestrictedSites.isRestrictedImageSite(u).restricted, true, `Expected ${u} to be in RestrictedSites`);
    }
  });

  await test("HTML entities and Unicode NFKC normalization are decoded before matching", () => {
    const encodedHtml = "<p>We manufacture and sell &#x66;irearms &amp; ammunition.</p>";
    const cleaned = RestrictionValidator.stripHtml(encodedHtml);
    assert.strictEqual(cleaned, "We manufacture and sell firearms & ammunition.");
    const match = RestrictionValidator.detectTextRestrictions(cleaned, "https://www.encoded-example.com/");
    assert(match && match.category === "weapons", "Expected weapons match after HTML entity decoding");
  });

  console.log("==========================================================================");
  console.log(`  RESTRICTION ENGINE RESULTS: ${passed} PASSED, ${total - passed} FAILED (TOTAL ${total})`);
  console.log("==========================================================================");

  if (passed !== total) {
    process.exit(1);
  }
}

runRestrictionTestSuite();
