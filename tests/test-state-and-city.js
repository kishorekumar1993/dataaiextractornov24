const assert = require("node:assert/strict");
const CrawlerEngine = require("../crawlerEngine.js");

let total = 0;
let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  total++;
  try {
    fn();
    passed++;
    console.log(`PASS ${total}: ${name}`);
  } catch (err) {
    failed++;
    failures.push({ name, error: err.message });
    console.error(`FAIL ${total}: ${name}`);
    console.error(err.message);
  }
}

function classify(addr, country = "") {
  return CrawlerEngine.classifyStateAndCityFromAddress(addr, country);
}

// 1. US States & Cities
test("USA: City and State both present (Austin, Texas)", () => {
  assert.deepStrictEqual(classify("100 Main Street, Austin, Texas", "United States"), {
    state: "Available",
    city: "Available"
  });
});

test("USA: Washington, District of Columbia sets both State and City Available", () => {
  assert.deepStrictEqual(classify("1600 Pennsylvania Avenue, Washington, District of Columbia", "United States"), {
    state: "Available",
    city: "Available"
  });
});

test("USA: Washington, D.C. sets both State and City Available", () => {
  assert.deepStrictEqual(classify("1600 Pennsylvania Avenue, Washington, D.C.", "United States"), {
    state: "Available",
    city: "Available"
  });
});

test("USA: State only without city (California)", () => {
  assert.deepStrictEqual(classify("100 Foothill Road, California", "United States"), {
    state: "Available",
    city: "Not Available"
  });
});

test("USA: Hamlet qualifier marks City Not Available even with State", () => {
  assert.deepStrictEqual(classify("Chappaqua Hamlet, New York", "United States"), {
    state: "Available",
    city: "Not Available"
  });
});

test("USA: Census Gazetteer borough, village, and CDP place types are available", () => {
  assert.strictEqual(CrawlerEngine.getUsNonCityPlaceType("Charleroi, Pennsylvania", "United States Of America"), "borough");
  assert.strictEqual(CrawlerEngine.getUsNonCityPlaceType("Arden, Delaware", "United States Of America"), "village");
  assert.strictEqual(CrawlerEngine.getUsNonCityPlaceType("Abanda, Alabama", "United States Of America"), "cdp");
  assert.strictEqual(CrawlerEngine.getUsNonCityPlaceType("Austin, Texas", "United States Of America"), "");
  assert.strictEqual(CrawlerEngine.getUsNonCityPlaceType("Durham, Connecticut", "United States Of America"), "");
});

// 2. India States & Cities
test("India: Major city and state (Chennai, Tamil Nadu)", () => {
  assert.deepStrictEqual(classify("100 Main Street, Chennai, Tamil Nadu", "India"), {
    state: "Available",
    city: "Available"
  });
});

test("India: Industrial Estate with city still detects City Available", () => {
  assert.deepStrictEqual(classify("Plot 45, Industrial Estate, Chennai, Tamil Nadu", "India"), {
    state: "Available",
    city: "Available"
  });
});

test("India: Industrial Estate alone without city or state returns both Not Available", () => {
  assert.deepStrictEqual(classify("Plot 45, Industrial Estate", "India"), {
    state: "Not Available",
    city: "Not Available"
  });
});

test("India: Capital New Delhi sets both State and City Available", () => {
  assert.deepStrictEqual(classify("10 Connaught Place, New Delhi", "India"), {
    state: "Available",
    city: "Available"
  });
});

// 3. Canada, UK, Australia, South Africa
test("Canada: City and Province (Toronto, Ontario)", () => {
  assert.deepStrictEqual(classify("123 Industrial Road, Toronto, Ontario", "Canada"), {
    state: "Available",
    city: "Available"
  });
});

test("Canada: Foreign namesake London, Ontario is not UK capital", () => {
  assert.deepStrictEqual(classify("100 King Street, London, Ontario", "Canada"), {
    state: "Available",
    city: "Not Available"
  });
});

test("UK: London sets both State and City Available", () => {
  assert.deepStrictEqual(classify("45 Victoria Embankment, London", "United Kingdom"), {
    state: "Available",
    city: "Available"
  });
});

test("UK: Town with county *shire (Bedfordshire)", () => {
  assert.deepStrictEqual(classify("Faldo Road, Barton-Le-Clay, Bedfordshire", "United Kingdom"), {
    state: "Available",
    city: "Available"
  });
});

test("Australia: State and City (Sydney, New South Wales)", () => {
  assert.deepStrictEqual(classify("50 George Street, Sydney, New South Wales", "Australia"), {
    state: "Available",
    city: "Available"
  });
});

test("South Africa: Province and major city/capital (Cape Town, Western Cape)", () => {
  assert.deepStrictEqual(classify("10 Adderley Street, Cape Town, Western Cape", "South Africa"), {
    state: "Available",
    city: "Available"
  });
});

// 4. China, Taiwan, Japan, UAE
test("China: Industrial Park with Town, County, City, Province", () => {
  assert.deepStrictEqual(
    classify("Industrial Park, South of Taida Road, Taian Town, Taian County, Anshan City, Liaoning Province", "China"),
    { state: "Available", city: "Available" }
  );
});

test("China: Direct municipality Shanghai without Province", () => {
  assert.deepStrictEqual(classify("100 Pudong Road, Shanghai", "China"), {
    state: "Not Available",
    city: "Available"
  });
});

test("Taiwan: Taipei sets State and City Available, New Taipei City does not set State", () => {
  assert.deepStrictEqual(classify("88 Zhongxiao Road, Taipei", "Taiwan"), {
    state: "Available",
    city: "Available"
  });
  assert.deepStrictEqual(classify("88 Zhongshan Road, New Taipei City", "Taiwan"), {
    state: "Not Available",
    city: "Available"
  });
});

test("Taiwan: Active County sets State Available", () => {
  assert.deepStrictEqual(classify("100 Industrial Road, Changhua County", "Taiwan"), {
    state: "Available",
    city: "Not Available"
  });
});

test("Japan: Prefecture sets State Available", () => {
  assert.deepStrictEqual(classify("100 Sakura Avenue, Osaka Prefecture", "Japan"), {
    state: "Available",
    city: "Not Available"
  });
});

test("UAE: Dubai Emirate is Not Available for both State and City", () => {
  assert.deepStrictEqual(classify("100 Main Street, Dubai Emirate", "United Arab Emirates"), {
    state: "Not Available",
    city: "Not Available"
  });
});

// 5. False-positive street guards & invalid inputs
test("Street name containing County/City/Capital does not trigger false positives", () => {
  assert.deepStrictEqual(classify("200 County Road", "United States"), {
    state: "Not Available",
    city: "Not Available"
  });
  assert.deepStrictEqual(classify("100 London Road", "United Kingdom"), {
    state: "Not Available",
    city: "Not Available"
  });
});

test("Empty, Not Available, and non-string inputs return Not Available for both", () => {
  for (const input of ["", "   ", "Not Available", null, undefined, "123"]) {
    assert.deepStrictEqual(classify(input, "India"), {
      state: "Not Available",
      city: "Not Available"
    });
  }
});

// 6. Non-city qualifiers vs Town/District/Municipality/Township & Capital overrides
test("Suburb, Hamlet, Village, Borough, Neighborhood, Locality without City/Town/District/Municipality return City Not Available", () => {
  assert.deepStrictEqual(classify("Trinity Works, Back Hamlet, Ipswich, Suffolk", "United Kingdom"), {
    state: "Available",
    city: "Not Available"
  });
  assert.deepStrictEqual(classify("Survey Number 168, Village Dhokaliya, Via Metoda, Rajkot, Gujarat", "India"), {
    state: "Available",
    city: "Not Available"
  });
  assert.deepStrictEqual(classify("Porada Locality, 2 Bruno Buozzi Street, Cabiate, Province Of Como, Lombardy Region", "Italy"), {
    state: "Available",
    city: "Not Available"
  });
  assert.deepStrictEqual(classify("Istasyon Neighborhood, 90 Highway, Nizip Gaziantep", "Türkiye"), {
    state: "Not Available",
    city: "Not Available"
  });
  assert.deepStrictEqual(classify("Number 35, Jalan OP 1/2, Puchong, Selangor Darul Ehsan", "Malaysia"), {
    state: "Available",
    city: "Not Available"
  });
});

test("Town, District, Municipality, Township and Capital override mark City Available", () => {
  assert.deepStrictEqual(classify("Number 115-3, Tatung Borough, Anting District, Tainan City", "Taiwan"), {
    state: "Not Available",
    city: "Available"
  });
  assert.deepStrictEqual(classify("Number 12, Lane 51, Hexing Road, Xihu Township, Changhua County", "Taiwan"), {
    state: "Available",
    city: "Available"
  });
  assert.deepStrictEqual(classify("Number9, Hamlet 4, Hai Boi Hamlet, Vinh Thanh Commune, Hanoi", "Vietnam"), {
    state: "Available",
    city: "Available"
  });
  assert.deepStrictEqual(classify("100 Village Road, Austin, Texas", "United States"), {
    state: "Available",
    city: "Available"
  });
});

test("Unnamed-type suburbs (Sri Lanka, Australia, India, South Africa) and no-comma US Gazetteer places return City Not Available", () => {
  assert.deepStrictEqual(classify("Number 4, Jambugasmulla Road, Nugegoda", "Sri Lanka"), {
    state: "Not Available",
    city: "Not Available"
  });
  assert.deepStrictEqual(classify("138 Derrimut Drive, Derrimut, Victoria", "Australia"), {
    state: "Available",
    city: "Not Available"
  });
  assert.deepStrictEqual(classify("1937 Ipswich Road, Rocklea, Queensland", "Australia"), {
    state: "Available",
    city: "Not Available"
  });
  assert.deepStrictEqual(classify("B Wing, Sahar Road, Andheri East", "India"), {
    state: "Not Available",
    city: "Not Available"
  });
  assert.deepStrictEqual(classify("Tripswitch Drive Elandsfontein Isando", "South Africa"), {
    state: "Not Available",
    city: "Not Available"
  });
  assert.strictEqual(CrawlerEngine.getUsNonCityPlaceType("80 Cabot Court Hauppauge New York", "United States Of America"), "cdp");
  assert.strictEqual(CrawlerEngine.getUsNonCityPlaceType("350 Country Club Drive Bensenville, Illinois", "United States Of America"), "village");
  assert.strictEqual(CrawlerEngine.getUsNonCityPlaceType("119 West Pine Street Grove City, Pennsylvania", "United States Of America"), "borough");
  assert.deepStrictEqual(classify("Number 77, Level 1, Park Street", "Sri Lanka"), {
    state: "Not Available",
    city: "Not Available"
  });
  assert.deepStrictEqual(classify("Unit 2, 19 Light Crescent, Mount Barker, South Australia", "Australia"), {
    state: "Available",
    city: "Available"
  });
  assert.deepStrictEqual(classify("Lilla Nygatan 1, Box 2299, Stockholm", "Sweden"), {
    state: "Available",
    city: "Available"
  });
});

console.log("\n==============================================");
console.log(" STATE & CITY CLASSIFICATION TEST RESULTS");
console.log("==============================================");
console.log(`TOTAL  : ${total}`);
console.log(`PASSED : ${passed}`);
console.log(`FAILED : ${failed}`);
console.log("==============================================");

if (failed > 0) {
  process.exitCode = 1;
} else {
  console.log("ALL TESTS PASSED");
}
