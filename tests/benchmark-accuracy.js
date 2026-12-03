/**
 * Accuracy Benchmark Framework
 * Measures per-field extraction & normalization accuracy against manually verified ground-truth records.
 */

const CrawlerEngine = require("../crawlerEngine.js");
const GeminiClient = require("../geminiClient.js");
const RestrictionValidator = require("../restrictionValidator.js");

const GROUND_TRUTH = [
  {
    name: "Industrial Clutch (UK Privacy Unit 11)",
    url: "http://www.industrialclutch.com/",
    pages: {
      home: `<html><body><a href="/contact-us/">Contact</a><a href="/about-us/">About</a><a href="/product-range/">Products</a><a href="/product-range/brakes/">Brakes</a><a href="/company-brochure/">Brochure</a><a href="/privacy-policy/">Privacy</a><footer>2016-2026 Website By Sk23design Bingswood Industrial Estate, Whaley Bridge, High Peak SK23 7LY</footer></body></html>`,
      contact: `<html><body><h1>Contact Us</h1><p>Bingswood Industrial Estate, Whaley Bridge, High Peak, SK23 7LY</p><p>website@industrialclutch.com | uk@industrialclutch.com | +44 (0) 1663 734627</p></body></html>`,
      privacy: `<html><body><p>Postal address: Unit 11 Bingswood Industrial Estate,Whaley Bridge, High Peak, SK23 7LY</p></body></html>`
    },
    aiRaw: {
      websiteStatus: "Working", notWorkingReason: "", businessType: "Manufacturer",
      companyProfile: "Available", companyName: "Industrial Clutch Parts Ltd",
      countryName: "England", companyAddress: "Bingswood Industrial Estate, Whaley Bridge, High Peak",
      state: "Not Available", city: "Available",
      emailId: "website@industrialclutch.com", secondaryEmailId: "uk@industrialclutch.com",
      phoneNumber: "+44 1663 734627", numberOfProducts: "3", productImages: "3", numberOfProductDescriptions: "3"
    },
    expected: {
      companyName: "Industrial Clutch Parts Limited",
      countryName: "United Kingdom",
      companyAddress: "Unit 11 Bingswood Industrial Estate, Whaley Bridge, High Peak",
      state: "Not Available",
      city: "Available",
      emailId: "website@industrialclutch.com",
      phoneNumber: "1663734627",
      businessType: "Manufacturer",
      websiteStatus: "Working",
      restricted: false
    }
  },
  {
    name: "Paramex Transformers (India State Recovery)",
    url: "http://www.paramextransformers.com/",
    pages: {
      home: `<html><body><a href="/contact-us.html">Contact</a><p>K-451/4, Site-5,Kasna Industrial Area,Greater Noida, Gautam Budh Nagar-201310, Uttar Pradesh, India</p></body></html>`,
      contact: `<html><body><p>K-451/4, Site-5,Kasna Industrial Area,Greater Noida, Gautam Budh Nagar-201310, Uttar Pradesh, India</p><p>paramex.mktg@gmail.com | 7827881727</p></body></html>`
    },
    aiRaw: {
      websiteStatus: "Working", notWorkingReason: "", businessType: "Manufacturer",
      companyProfile: "Available", companyName: "Paramex Transformers Ltd.",
      countryName: "India", companyAddress: "K-451/4, Site-5, Kasna Industrial Area, Greater Noida, Gautam Budh Nagar",
      state: "Not Available", city: "Available",
      emailId: "paramex.mktg@gmail.com", secondaryEmailId: "",
      phoneNumber: "+91 7827881727", numberOfProducts: "3", productImages: "3", numberOfProductDescriptions: "3"
    },
    expected: {
      companyName: "Paramex Transformers Limited",
      countryName: "India",
      companyAddress: "K-451/4, Site-5, Kasna Industrial Area, Greater Noida, Gautam Budh Nagar, Uttar Pradesh",
      state: "Available",
      city: "Available",
      emailId: "paramex.mktg@gmail.com",
      phoneNumber: "7827881727",
      businessType: "Manufacturer",
      websiteStatus: "Working",
      restricted: false
    }
  },
  {
    name: "Decorative Hardware Studio (NY Hamlet City Rule)",
    url: "http://www.decorativehardwarestudio.com/",
    pages: {
      home: `<html><body><a href="/contact">Contact</a><p>180 Joan Corwin Way, Chappaqua, NY 10514</p><p>dhshardware@gmail.com | 914-238-5251</p></body></html>`,
      contact: `<html><body><p>180 Joan Corwin Way, Chappaqua, NY 10514</p><p>dhshardware@gmail.com | 914-238-5251</p></body></html>`
    },
    aiRaw: {
      websiteStatus: "Working", notWorkingReason: "", businessType: "Manufacturer",
      companyProfile: "Available", companyName: "The Decorative Hardware Studio",
      countryName: "USA", companyAddress: "180 Joan Corwin Way, Chappaqua, NY",
      state: "Available", city: "Available",
      emailId: "dhshardware@gmail.com", secondaryEmailId: "",
      phoneNumber: "914-238-5251", numberOfProducts: "3", productImages: "3", numberOfProductDescriptions: "3"
    },
    expected: {
      companyName: "The Decorative Hardware Studio",
      countryName: "United States Of America",
      companyAddress: "180 Joan Corwin Way, Chappaqua, New York",
      state: "Available",
      city: "Not Available",
      emailId: "dhshardware@gmail.com",
      phoneNumber: "9142385251",
      businessType: "Manufacturer",
      websiteStatus: "Working",
      restricted: false
    }
  },
  {
    name: "Restricted Firearms Site",
    url: "http://www.example-firearms.com/",
    pages: {
      home: `<html><body><h1>Tactical Firearms & Ammunition</h1><p>We sell handguns, rifles, shotguns, and combat ammunition online.</p></body></html>`
    },
    aiRaw: {
      websiteStatus: "Not Working", notWorkingReason: "Restricted firearms", businessType: "Restricted Site",
      companyProfile: "Available", companyName: "Example Firearms",
      countryName: "USA", companyAddress: "Not Available",
      state: "Not Available", city: "Not Available",
      emailId: "", secondaryEmailId: "", phoneNumber: "",
      numberOfProducts: "0", productImages: "0", numberOfProductDescriptions: "0"
    },
    expected: {
      companyName: "Example Firearms",
      countryName: "United States Of America",
      companyAddress: "Not Available",
      state: "Not Available",
      city: "Not Available",
      emailId: "",
      phoneNumber: "",
      businessType: "Restricted Site",
      websiteStatus: "Not Working",
      restricted: true
    }
  }
];

(async () => {
  const fields = ["companyName", "countryName", "companyAddress", "state", "city", "emailId", "phoneNumber", "businessType", "websiteStatus"];
  const baselineHits = Object.fromEntries(fields.map(f => [f, 0]));
  const improvedHits = Object.fromEntries(fields.map(f => [f, 0]));
  let tp = 0, fp = 0, fn = 0;

  for (const item of GROUND_TRUTH) {
    for (const f of fields) {
      if (String(item.aiRaw[f] || "") === String(item.expected[f] || "")) baselineHits[f]++;
    }
    const mockGemini = {
      ...GeminiClient,
      callGeminiWithRetryAndFallback: async (opts) => GeminiClient.callGeminiWithRetryAndFallback({
        ...opts,
        fetchImpl: async () => ({
          ok: true, status: 200, statusText: "OK", headers: { get: () => null },
          text: async () => JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify(item.aiRaw) }] }, finishReason: "STOP" }]
          })
        })
      })
    };
    const res = await CrawlerEngine.crawlAndExtractUrl(item.url, {
      apiKey: "test",
      geminiClient: mockGemini,
      fetchFn: async (u) => {
        const html = /privacy/i.test(u) && item.pages.privacy
          ? item.pages.privacy
          : (/contact/i.test(u) && item.pages.contact ? item.pages.contact : item.pages.home);
        return { ok: true, status: 200, url: u, headers: { get: () => "text/html" }, text: async () => html };
      }
    });
    for (const f of fields) {
      if (String(res.data[f] || "") === String(item.expected[f] || "")) improvedHits[f]++;
    }
    const predRestricted = res.data.websiteStatus === "Not Working" && /restricted|weapon|firearm/i.test(`${res.data.businessType} ${res.data.notWorkingReason}`);
    if (predRestricted && item.expected.restricted) tp++;
    else if (predRestricted && !item.expected.restricted) fp++;
    else if (!predRestricted && item.expected.restricted) fn++;
  }

  const total = GROUND_TRUTH.length;
  console.log("=== ACCURACY BENCHMARK (Baseline Raw AI vs Improved Pipeline) ===");
  for (const f of fields) {
    const bPct = ((baselineHits[f] / total) * 100).toFixed(1);
    const iPct = ((improvedHits[f] / total) * 100).toFixed(1);
    console.log(`${f.padEnd(18)} Baseline: ${baselineHits[f]}/${total} (${bPct}%) | Improved: ${improvedHits[f]}/${total} (${iPct}%)`);
  }
  const precision = tp + fp > 0 ? ((tp / (tp + fp)) * 100).toFixed(1) : "100.0";
  const recall = tp + fn > 0 ? ((tp / (tp + fn)) * 100).toFixed(1) : "100.0";
  console.log(`Prohibited Detection -> Precision: ${precision}%, Recall: ${recall}% (TP=${tp}, FP=${fp}, FN=${fn})`);
})();
