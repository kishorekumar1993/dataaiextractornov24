const test = require("node:test");
const assert = require("node:assert/strict");
const CrawlerEngine = require("../crawlerEngine.js");

function makeHtmlResponse(html, url) {
  return {
    ok: true,
    status: 200,
    url,
    headers: { get: () => "text/html" },
    text: async () => html
  };
}

test("Census Gazetteer settlement types override AI city availability", async () => {
  const home = `<html><body>
    <h1>Charleroi Industrial Manufacturing</h1>
    <a href="/products">Products</a>
    <p>Manufacturer serving customers since 1990.</p>
  </body></html>`;
  const products = `<html><body>
    <div class="product-card"><img class="product-image" src="/one.jpg"><p class="product-description">One</p></div>
    <div class="product-card"><img class="product-image" src="/two.jpg"><p class="product-description">Two</p></div>
    <div class="product-card"><img class="product-image" src="/three.jpg"><p class="product-description">Three</p></div>
    <div class="product-card"><p class="product-description">Four</p></div>
  </body></html>`;

  const result = await CrawlerEngine.crawlAndExtractUrl("https://example.com/", {
    apiKey: "test",
    fetchFn: async url => makeHtmlResponse(url.endsWith("/products") ? products : home, url),
    geminiClient: {
      callGeminiWithRetryAndFallback: async () => ({
        success: true,
        data: {
          websiteStatus: "Working",
          notWorkingReason: "",
          businessType: "Manufacturer",
          companyProfile: "Available",
          companyName: "Example Manufacturing Limited",
          countryName: "United States Of America",
          companyAddress: "Charleroi, Pennsylvania",
          state: "Available",
          city: "Available",
          emailId: "",
          secondaryEmailId: "",
          phoneNumber: "",
          numberOfProducts: "3",
          productImages: "3",
          numberOfProductDescriptions: "3"
        }
      })
    }
  });

  assert.equal(result.data.city, "Not Available");
  assert.equal(result.data.numberOfProducts, "3");
  assert.equal(result.data.productImages, "3");
  assert.equal(result.data.numberOfProductDescriptions, "3");
});

test("Product counts default to 3 for products, images, and descriptions", async () => {
  const home = `<html><body><h1>Example Manufacturing</h1><a href="/products">Products</a></body></html>`;
  const products = `<html><body>
    <div class="product-card"><img class="product-image" src="/one.jpg"><p class="product-description">One</p></div>
    <div class="product-card"><img class="product-image" src="/two.jpg"></div>
  </body></html>`;
  const result = await CrawlerEngine.crawlAndExtractUrl("https://example.com/", {
    apiKey: "test",
    fetchFn: async url => makeHtmlResponse(url.endsWith("/products") ? products : home, url),
    geminiClient: {
      callGeminiWithRetryAndFallback: async () => ({
        success: true,
        data: {
          websiteStatus: "Working",
          notWorkingReason: "",
          businessType: "Manufacturer",
          companyProfile: "Available",
          companyName: "Example Manufacturing Limited",
          countryName: "United States Of America",
          companyAddress: "Austin, Texas",
          state: "Available",
          city: "Available",
          emailId: "",
          secondaryEmailId: "",
          phoneNumber: "",
          numberOfProducts: "3",
          productImages: "3",
          numberOfProductDescriptions: "3"
        }
      })
    }
  });

  assert.equal(result.data.numberOfProducts, "3");
  assert.equal(result.data.productImages, "3");
  assert.equal(result.data.numberOfProductDescriptions, "3");
});

test("Multi-page comma merge preserves commas from About/Subpage when Contact Page omits them", async () => {
  const home = `<html><body><h1>SEFA Screw</h1><a href="/contact-us-en">Contact</a><a href="/about-us-en">About</a><a href="/products-en">Products</a></body></html>`;
  const contact = `<html><body><p>Address: No.11-51 hsin chuang rd kangshan district kaohsiung city Taiwan</p><p>Email: info@sefascrew.com.tw</p><p>Tel: +886-7-6220000</p></body></html>`;
  const about = `<html><body><p>Address: No.11-51, hsin chuang rd, kangshan district, kaohsiung city, Taiwan</p></body></html>`;
  const products = `<html><body><p>No.11-51, hsin chuang rd, kangshan district, kaohsiung city, Taiwan</p></body></html>`;

  const result = await CrawlerEngine.crawlAndExtractUrl("https://www.sefascrew.com.tw/", {
    apiKey: "test",
    fetchFn: async url => makeHtmlResponse(
      url.includes("contact") ? contact : (url.includes("about") ? about : (url.includes("products") ? products : home)),
      url
    ),
    geminiClient: {
      callGeminiWithRetryAndFallback: async () => ({
        success: true,
        data: {
          websiteStatus: "Working",
          notWorkingReason: "",
          businessType: "Manufacturer",
          companyProfile: "Available",
          companyName: "Sefa Enterprise",
          countryName: "Taiwan",
          companyAddress: "No.11-51 hsin chuang rd kangshan district kaohsiung city Taiwan",
          state: "Not Available",
          city: "Available",
          emailId: "info@sefascrew.com.tw",
          secondaryEmailId: "",
          phoneNumber: "76220000",
          numberOfProducts: "3",
          productImages: "3",
          numberOfProductDescriptions: "3"
        }
      })
    }
  });

  assert.equal(result.data.companyAddress, "Number 11-51, Hsin Chuang Road, Kangshan District, Kaohsiung City");
});

test("verticut.com/contact-us: extracts two-line address, Canada country, and recovers full company name despite logoAlt typo", async () => {
  const contactHtml = `<html><head>
    <title>Contact Baxter Verticut - Metalworking Machinery</title>
    <meta property="og:site_name" content="Baxter Verticut Inc.">
    <script type="application/ld+json">{"@type":"Organization","name":"Baxter Verticut Inc."}</script>
  </head><body>
    <img alt="A logo of baxter vertex inc." src="/logo.png">
    <p>27 Kenhar Drive<br>North York, Ontario M9L 1M9</p>
    <p>(416) 741-7100</p>
    <p>jbaxter@verticut.com</p>
    <footer>© 2026, Baxter Verticut Inc. All Rights Reserved.</footer>
  </body></html>`;

  const heuristicRes = await CrawlerEngine.crawlAndExtractUrl("https://verticut.com/contact-us/", {
    apiKey: "",
    fetchFn: async url => makeHtmlResponse(contactHtml, url)
  });
  assert.equal(heuristicRes.data.companyName, "Baxter Verticut Incorporated");
  assert.equal(heuristicRes.data.countryName, "Canada");
  assert.equal(heuristicRes.data.companyAddress, "27 Kenhar Drive, North York, Ontario");
  assert.equal(heuristicRes.data.state, "Available");
  assert.equal(heuristicRes.data.city, "Available");

  const aiTypoRes = await CrawlerEngine.crawlAndExtractUrl("https://verticut.com/contact-us/", {
    apiKey: "test",
    fetchFn: async url => makeHtmlResponse(contactHtml, url),
    geminiClient: {
      callGeminiWithRetryAndFallback: async () => ({
        success: true,
        data: {
          websiteStatus: "Working",
          notWorkingReason: "",
          businessType: "Manufacturer",
          companyProfile: "Available",
          companyName: "Baxter Vertex Inc.",
          countryName: "Canada",
          companyAddress: "27 Kenhar Drive, North York, Ontario M9L 1M9",
          state: "Available",
          city: "Available",
          emailId: "jbaxter@verticut.com",
          secondaryEmailId: "",
          phoneNumber: "4167417100",
          numberOfProducts: "3",
          productImages: "3",
          numberOfProductDescriptions: "3"
        }
      })
    }
  });
  assert.equal(aiTypoRes.data.companyName, "Baxter Verticut Incorporated");
  assert.equal(aiTypoRes.data.companyAddress, "27 Kenhar Drive, North York, Ontario");
});

test("unionchen.com.tw redirect & external OAuth/login redirect does not escape domain or loop infinitely", async () => {
  const fetchedUrls = [];
  const homeHtml = `<html><body>
    <h1>Union Chen Industrial Co., Ltd.</h1>
    <p>No. 100, Example Road, Fengyuan District, Taichung City, Taiwan</p>
    <p>Email: info@unionchen.com.tw</p>
    <a href="/google_login.php">Google Login</a>
    <a href="/contact.php">Contact</a>
  </body></html>`;
  const googleHtml = `<html><body>
    <a href="https://accounts.google.com/signin/v2/usernamerecovery">Forgot email?</a>
    <a href="https://support.google.com/accounts">Help</a>
  </body></html>`;
  const contactHtml = `<html><body><p>Contact: info@unionchen.com.tw</p></body></html>`;

  const result = await CrawlerEngine.crawlAndExtractUrl("http://www.unionchen.com.tw", {
    apiKey: "",
    fetchFn: async (url) => {
      fetchedUrls.push(url);
      if (url.includes("google_login.php")) {
        return makeHtmlResponse(googleHtml, "https://accounts.google.com/o/oauth2/auth");
      }
      if (url.includes("accounts.google.com") || url.includes("support.google.com")) {
        return makeHtmlResponse(googleHtml, url);
      }
      if (url.includes("contact.php")) {
        return makeHtmlResponse(contactHtml, url);
      }
      return makeHtmlResponse(homeHtml, "https://shop.unionchen.com.tw/");
    }
  });

  assert.ok(result.data.websiteStatus);
  assert.ok(
    !fetchedUrls.some(u => u.includes("accounts.google.com") || u.includes("support.google.com")),
    `Crawler must not follow external OAuth links, fetched: ${fetchedUrls.join(", ")}`
  );
});

test("dudek-bock.com: strips AI-inserted unwanted comma between street and city when website has no comma", async () => {
  const html = `<html><body>
    <p>5100 W. Roosevelt Rd. Chicago, IL 60644</p>
    <p>773-379-4100 | sales@dudek-bock.com</p>
    <footer>Copyright © 2026 Dudek &amp; Bock Spring Manufacturing Company , LLC All rights reserved.</footer>
  </body></html>`;

  const result = await CrawlerEngine.crawlAndExtractUrl("http://www.dudek-bock.com", {
    apiKey: "test",
    fetchFn: async url => makeHtmlResponse(html, url),
    geminiClient: {
      callGeminiWithRetryAndFallback: async () => ({
        success: true,
        data: {
          websiteStatus: "Working",
          notWorkingReason: "",
          businessType: "Manufacturer",
          companyProfile: "Available",
          companyName: "Dudek & Bock Spring Manufacturing Company, LLC",
          countryName: "United States Of America",
          companyAddress: "5100 West Roosevelt Road, Chicago, Illinois",
          state: "Available",
          city: "Available",
          emailId: "sales@dudek-bock.com",
          secondaryEmailId: "",
          phoneNumber: "7733794100",
          numberOfProducts: "3",
          productImages: "3",
          numberOfProductDescriptions: "3"
        }
      })
    }
  });

  assert.equal(result.data.companyAddress, "5100 West Roosevelt Road Chicago, Illinois");
});
