const assert = require("node:assert/strict");
const CityNormalizer = require("../cityNormalizer.js");
const StateNormalizer = require("../stateNormalizer.js");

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

// ======================================================
// 1. ADDITIONAL CITY TEST CASES (CITY-021 .. CITY-060)
// ======================================================
const cityCases = [
  ["CITY-021", "New Delhi, Delhi, India", "New Delhi"],
  ["CITY-022", "Gurugram, Haryana, India", "Gurugram"],
  ["CITY-023", "Noida, Uttar Pradesh, India", "Noida"],
  ["CITY-024", "Coimbatore, Tamil Nadu, India", "Coimbatore"],
  ["CITY-025", "Tiruchirappalli, Tamil Nadu, India", "Tiruchirappalli"],
  ["CITY-026", "Thiruvananthapuram, Kerala, India", "Thiruvananthapuram"],
  ["CITY-027", "Visakhapatnam, Andhra Pradesh, India", "Visakhapatnam"],
  ["CITY-028", "Kolkata, West Bengal, India", "Kolkata"],
  ["CITY-029", "Ahmedabad, Gujarat, India", "Ahmedabad"],
  ["CITY-030", "Jaipur, Rajasthan, India", "Jaipur"],
  ["CITY-031", "San Francisco, California, USA", "San Francisco"],
  ["CITY-032", "Washington, District of Columbia, USA", "Washington"],
  ["CITY-033", "Miami, Florida, USA", "Miami"],
  ["CITY-034", "Seattle, Washington, USA", "Seattle"],
  ["CITY-035", "Springfield, Illinois, USA", "Springfield"],
  ["CITY-036", "Springfield, Missouri, USA", "Springfield"],
  ["CITY-037", "Cambridge, Massachusetts, USA", "Cambridge"],
  ["CITY-038", "Cambridge, England, UK", "Cambridge"],
  ["CITY-039", "Ottawa, Ontario, Canada", "Ottawa"],
  ["CITY-040", "Montreal, Quebec, Canada", "Montreal"],
  ["CITY-041", "Calgary, Alberta, Canada", "Calgary"],
  ["CITY-042", "Brisbane, Queensland, Australia", "Brisbane"],
  ["CITY-043", "Perth, Western Australia, Australia", "Perth"],
  ["CITY-044", "Adelaide, South Australia, Australia", "Adelaide"],
  ["CITY-045", "Osaka, Osaka Prefecture, Japan", "Osaka"],
  ["CITY-046", "Kyoto, Kyoto Prefecture, Japan", "Kyoto"],
  ["CITY-047", "Shanghai, China", "Shanghai"],
  ["CITY-048", "Guangzhou, Guangdong, China", "Guangzhou"],
  ["CITY-049", "Shenzhen, Guangdong, China", "Shenzhen"],
  ["CITY-050", "São Paulo, Brazil", "São Paulo"],
  ["CITY-051", "Rio de Janeiro, Brazil", "Rio de Janeiro"],
  ["CITY-052", "Mexico City, Mexico", "Mexico City"],
  ["CITY-053", "Johannesburg, South Africa", "Johannesburg"],
  ["CITY-054", "Cape Town, South Africa", "Cape Town"],
  ["CITY-055", "Riyadh, Saudi Arabia", "Riyadh"],
  ["CITY-056", "Abu Dhabi, UAE", "Abu Dhabi"],
  ["CITY-057", "Doha, Qatar", "Doha"],
  ["CITY-058", "Istanbul, Turkey", "Istanbul"],
  ["CITY-059", "Amsterdam, Netherlands", "Amsterdam"],
  ["CITY-060", "Zurich, Switzerland", "Zurich"]
];

for (const [id, input, expectedCity] of cityCases) {
  test(`${id}: ${input} -> ${expectedCity}`, () => {
    assert.strictEqual(CityNormalizer.extractCityFromAddress(input), expectedCity);
  });
}

// ======================================================
// 2. ADDITIONAL STATE / PROVINCE / ADMIN DIVISION TESTS (STATE-029 .. STATE-064)
// ======================================================
const stateCases = [
  ["STATE-029", "India", "Tamil Nadu", "Tamil Nadu"],
  ["STATE-030", "India", "Uttar Pradesh", "Uttar Pradesh"],
  ["STATE-031", "USA", "California", "California"],
  ["STATE-032", "USA", "New York", "New York"],
  ["STATE-033", "USA", "Florida", "Florida"],
  ["STATE-034", "USA", "Texas", "Texas"],
  ["STATE-035", "USA", "Westchester County", "Westchester County"],
  ["STATE-036", "USA", "Orange County", "Orange County"],
  ["STATE-037", "Canada", "Ontario", "Ontario"],
  ["STATE-038", "Canada", "Quebec", "Quebec"],
  ["STATE-039", "Canada", "British Columbia", "British Columbia"],
  ["STATE-040", "Canada", "Alberta", "Alberta"],
  ["STATE-041", "Australia", "New South Wales", "New South Wales"],
  ["STATE-042", "Australia", "Queensland", "Queensland"],
  ["STATE-043", "Australia", "Victoria", "Victoria"],
  ["STATE-044", "Australia", "Western Australia", "Western Australia"],
  ["STATE-045", "Japan", "Tokyo Prefecture", "Tokyo Prefecture"],
  ["STATE-046", "Japan", "Osaka Prefecture", "Osaka Prefecture"],
  ["STATE-047", "Japan", "Kyoto Prefecture", "Kyoto Prefecture"],
  ["STATE-048", "China", "Guangdong Province", "Guangdong Province"],
  ["STATE-049", "China", "Zhejiang Province", "Zhejiang Province"],
  ["STATE-050", "China", "Jiangsu Province", "Jiangsu Province"],
  ["STATE-051", "France", "Île-de-France", "Île-de-France"],
  ["STATE-052", "Germany", "Bavaria", "Bavaria"],
  ["STATE-053", "Germany", "North Rhine-Westphalia", "North Rhine-Westphalia"],
  ["STATE-054", "Brazil", "São Paulo State", "São Paulo State"],
  ["STATE-055", "South Africa", "Gauteng", "Gauteng"],
  ["STATE-056", "Mexico", "Jalisco", "Jalisco"],
  ["STATE-057", "UAE", "Abu Dhabi Emirate", "Abu Dhabi Emirate"],
  ["STATE-058", "UAE", "Dubai Emirate", "Dubai Emirate"],
  ["STATE-059", "UK", "England", "England"],
  ["STATE-060", "UK", "Scotland", "Scotland"],
  ["STATE-061", "UK", "Wales", "Wales"],
  ["STATE-062", "UK", "Northern Ireland", "Northern Ireland"],
  ["STATE-063", "New Zealand", "Auckland Region", "Auckland Region"],
  ["STATE-064", "New Zealand", "Canterbury Region", "Canterbury Region"]
];

for (const [id, country, inputDiv, expectedState] of stateCases) {
  test(`${id}: (${country}) ${inputDiv} -> ${expectedState}`, () => {
    assert.strictEqual(StateNormalizer.normalizeState(inputDiv, { country }), expectedState);
  });
}

// ======================================================
// 3. ABBREVIATION & CONTEXTUAL EXPANSION TESTS (ABBR-001 .. ABBR-012)
// ======================================================
const abbrCases = [
  ["ABBR-001", "Chennai, TN, India", "Chennai", "Tamil Nadu"],
  ["ABBR-002", "Mumbai, MH, India", "Mumbai", "Maharashtra"],
  ["ABBR-003", "Bengaluru, KA, India", "Bengaluru", "Karnataka"],
  ["ABBR-004", "Hyderabad, TS, India", "Hyderabad", "Telangana"],
  ["ABBR-005", "Los Angeles, CA, USA", "Los Angeles", "California"],
  ["ABBR-006", "Houston, TX, USA", "Houston", "Texas"],
  ["ABBR-007", "Miami, FL, USA", "Miami", "Florida"],
  ["ABBR-008", "Toronto, ON, Canada", "Toronto", "Ontario"],
  ["ABBR-009", "Vancouver, BC, Canada", "Vancouver", "British Columbia"],
  ["ABBR-010", "Sydney, NSW, Australia", "Sydney", "New South Wales"],
  ["ABBR-011", "Melbourne, VIC, Australia", "Melbourne", "Victoria"],
  ["ABBR-012", "New Delhi, DL, India", "New Delhi", "Delhi"]
];

for (const [id, input, expectedCity, expectedState] of abbrCases) {
  test(`${id}: ${input} -> ${expectedCity} / ${expectedState}`, () => {
    assert.strictEqual(CityNormalizer.extractCityFromAddress(input), expectedCity);
    assert.strictEqual(StateNormalizer.extractStateFromAddress(input), expectedState);
  });
}

test("ABBR-CTX: CA in Canada is not expanded to California", () => {
  assert.strictEqual(StateNormalizer.normalizeState("CA", { country: "Canada" }), "CA");
});

// ======================================================
// 4. COMPLEX ADDRESS EXTRACTION TESTS (ADDR-001 .. ADDR-012)
// ======================================================
const addrCases = [
  ["ADDR-001", "123 Anna Salai, Chennai, Tamil Nadu 600002, India", "Chennai", "Tamil Nadu"],
  ["ADDR-002", "45 MG Road, Bengaluru, Karnataka 560001, India", "Bengaluru", "Karnataka"],
  ["ADDR-003", "350 Fifth Avenue, New York, NY 10118, USA", "New York", "New York"],
  ["ADDR-004", "1600 Amphitheatre Parkway, Mountain View, CA 94043, USA", "Mountain View", "California"],
  ["ADDR-005", "100 Queen Street West, Toronto, ON M5H 2N2, Canada", "Toronto", "Ontario"],
  ["ADDR-006", "1 Martin Place, Sydney NSW 2000, Australia", "Sydney", "New South Wales"],
  ["ADDR-007", "10 Downing Street, London SW1A 2AA, UK", "London", "England"],
  ["ADDR-008", "1 Chome-1-2 Oshiage, Sumida City, Tokyo 131-0045, Japan", "Tokyo", "Tokyo Prefecture"],
  ["ADDR-009", "Business Bay, Dubai, UAE", "Dubai", "Not Available"],
  ["ADDR-010", "Westlands, Nairobi, Kenya", "Nairobi", "Not Available"],
  ["ADDR-011", "200 George Street, Brisbane QLD 4000, Australia", "Brisbane", "Queensland"],
  ["ADDR-012", "25 Harbour Road, Wan Chai, Hong Kong", "Wan Chai", "Not Available"]
];

for (const [id, input, expectedCity, expectedState] of addrCases) {
  test(`${id}: ${input}`, () => {
    assert.strictEqual(CityNormalizer.extractCityFromAddress(input), expectedCity);
    assert.strictEqual(StateNormalizer.extractStateFromAddress(input), expectedState);
  });
}

// ======================================================
// 5. AMBIGUOUS CITY & STATE TESTS (AMB-001 .. AMB-012)
// ======================================================
const ambCases = [
  ["AMB-001", "London, Ontario, Canada", "London", "Ontario"],
  ["AMB-002", "London, England, UK", "London", "England"],
  ["AMB-003", "Paris, Texas, USA", "Paris", "Texas"],
  ["AMB-004", "Paris, France", "Paris", "Not Available"],
  ["AMB-005", "New York, New York, USA", "New York", "New York"],
  ["AMB-006", "Washington, Washington, USA", "Washington", "Washington"],
  ["AMB-007", "Victoria, British Columbia, Canada", "Victoria", "British Columbia"],
  ["AMB-008", "Victoria, Australia", "Victoria", "Not Available"],
  ["AMB-009", "Georgia, USA", "Not Available", "Georgia"],
  ["AMB-010", "Georgia, country", "Not Available", "Not Available"],
  ["AMB-011", "Delhi, India", "Delhi", "Not Available"],
  ["AMB-012", "Delhi, Ontario, Canada", "Delhi", "Ontario"]
];

for (const [id, input, expectedCity, expectedState] of ambCases) {
  test(`${id}: ${input}`, () => {
    assert.strictEqual(CityNormalizer.extractCityFromAddress(input), expectedCity);
    assert.strictEqual(StateNormalizer.extractStateFromAddress(input), expectedState);
  });
}

// ======================================================
// 6. MISSING DATA & INVALID INPUT TESTS (INVALID-001 .. INVALID-014)
// ======================================================
const invalidCases = [
  ["INVALID-001", null, "Not Available", "Not Available"],
  ["INVALID-002", undefined, "Not Available", "Not Available"],
  ["INVALID-003", "", "Not Available", "Not Available"],
  ["INVALID-004", "   ", "Not Available", "Not Available"],
  ["INVALID-005", "123456", "Not Available", "Not Available"],
  ["INVALID-006", "ABC Industries Pvt Ltd", "Not Available", "Not Available"],
  ["INVALID-007", "www.example.com", "Not Available", "Not Available"],
  ["INVALID-008", "info@example.com", "Not Available", "Not Available"],
  ["INVALID-009", "India", "Not Available", "Not Available"],
  ["INVALID-010", "Tamil Nadu", "Not Available", "Tamil Nadu"],
  ["INVALID-011", "123 Main Street", "Not Available", "Not Available"],
  ["INVALID-012", "PIN 600001", "Not Available", "Not Available"],
  ["INVALID-013", "Phone: +91 9876543210", "Not Available", "Not Available"],
  ["INVALID-014", "GSTIN: 33ABCDE1234F1Z5", "Not Available", "Not Available"]
];

for (const [id, input, expectedCity, expectedState] of invalidCases) {
  test(`${id}: ${String(input)}`, () => {
    assert.strictEqual(CityNormalizer.extractCityFromAddress(input), expectedCity);
    assert.strictEqual(StateNormalizer.extractStateFromAddress(input), expectedState);
  });
}

// ======================================================
// 7. DATA INTEGRITY, REGRESSION & QC OUTPUT TESTS (REG-001 .. REG-020)
// ======================================================
test("REG-001: Normalize the same city twice -> idempotent", () => {
  const once = CityNormalizer.normalizeCity("San Francisco");
  const twice = CityNormalizer.normalizeCity(once);
  assert.strictEqual(twice, once);
});

test("REG-002: Normalize the same state twice -> idempotent", () => {
  const once = StateNormalizer.normalizeState("TN", { country: "India" });
  const twice = StateNormalizer.normalizeState(once, { country: "India" });
  assert.strictEqual(twice, "Tamil Nadu");
});

test("REG-003..009: Accents, multi-word, hyphen, apostrophe, Unicode, extra spaces", () => {
  assert.strictEqual(CityNormalizer.normalizeCity("São   Paulo"), "São Paulo");
  assert.strictEqual(CityNormalizer.normalizeCity("Barton-Le-Clay"), "Barton-Le-Clay");
  assert.strictEqual(CityNormalizer.normalizeCity("O'Connor"), "O'Connor");
  assert.strictEqual(CityNormalizer.normalizeCity("東京"), "東京");
  assert.strictEqual(StateNormalizer.normalizeState("North   Rhine-Westphalia"), "North Rhine-Westphalia");
});

test("REG-010: City and state identical (New York, New York, USA)", () => {
  assert.strictEqual(CityNormalizer.extractCityFromAddress("New York, New York, USA"), "New York");
  assert.strictEqual(StateNormalizer.extractStateFromAddress("New York, New York, USA"), "New York");
});

test("REG-016: Object and array inputs handled safely", () => {
  assert.strictEqual(CityNormalizer.extractCityFromAddress({ city: "Chennai" }), "Not Available");
  assert.strictEqual(StateNormalizer.extractStateFromAddress(["Tamil Nadu"]), "Not Available");
});

test("REG-018: Country and state mismatch flagged in QC", () => {
  const qc = CityNormalizer.validateLocationQC({
    company_name: "ABC Corp",
    country: "India",
    address: "100 Main Street, Austin, Texas"
  });
  assert.strictEqual(qc.qc_status, "Manual Review");
  assert.ok(qc.validation_errors.includes("Country and state mismatch"));
});

test("REG-019: Postal code after state removed", () => {
  assert.strictEqual(StateNormalizer.extractStateFromAddress("Chennai, Tamil Nadu 600002, India"), "Tamil Nadu");
});

test("QC-PASSED: Complete valid Indian address", () => {
  const qc = CityNormalizer.validateLocationQC({
    company_name: "ABC Technologies Private Limited",
    country: "India",
    address: "123 Anna Salai, Chennai, Tamil Nadu"
  });
  assert.deepStrictEqual(qc, {
    company_name: "ABC Technologies Private Limited",
    country: "India",
    city: "Chennai",
    state: "Tamil Nadu",
    address: "123 Anna Salai, Chennai, Tamil Nadu",
    qc_status: "Passed",
    validation_errors: []
  });
});

test("QC-INCOMPLETE: Missing state triggers Manual Review", () => {
  const qc = CityNormalizer.validateLocationQC({
    company_name: "ABC Technologies Private Limited",
    country: "India",
    address: "123 Anna Salai, Chennai"
  });
  assert.strictEqual(qc.city, "Chennai");
  assert.strictEqual(qc.state, "Not Available");
  assert.strictEqual(qc.qc_status, "Manual Review");
  assert.ok(qc.validation_errors.includes("State not available in the verified source"));
});

console.log("\n==============================================");
console.log(" CITY & STATE NORMALIZATION TEST RESULTS");
console.log("==============================================");
console.log(`TOTAL  : ${total}`);
console.log(`PASSED : ${passed}`);
console.log(`FAILED : ${failed}`);
console.log("==============================================");

if (failed > 0) {
  console.log("\nFAILED TEST CASES:");
  failures.forEach((f, idx) => {
    console.log(`${idx + 1}. ${f.name}\n   ${f.error}`);
  });
  process.exitCode = 1;
} else {
  console.log("ALL TESTS PASSED");
}
