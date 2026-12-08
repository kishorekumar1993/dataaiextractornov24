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

test("Product counts use observed product-page values rather than defaulting to three", async () => {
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

  assert.equal(result.data.numberOfProducts, "2");
  assert.equal(result.data.productImages, "2");
  assert.equal(result.data.numberOfProductDescriptions, "1");
});
