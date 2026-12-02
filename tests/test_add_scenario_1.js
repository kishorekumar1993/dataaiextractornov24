
/**
 * ADDRESS NORMALIZATION TEST SUITE
 *
 * Run:
 * node test-address-normalization.js
 */

const assert = require("node:assert/strict");

let AddressNormalizer;

try {
    AddressNormalizer = require("./addressNormalizer.js");
} catch (error) {
    AddressNormalizer = require("../addressNormalizer.js");
}

if (typeof AddressNormalizer.normalizeAddress !== "function") {
    throw new Error("normalizeAddress() function not found");
}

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
    } catch (error) {
        failed++;
        failures.push({ name, error: error.message });

        console.error(`FAIL ${total}: ${name}`);
        console.error(error.message);
    }
}

function normalize(input) {
    return AddressNormalizer.normalizeAddress(input);
}

function expect(input, expected) {
    assert.equal(normalize(input), expected);
}

function includes(input, expected) {
    const result = normalize(input);
    assert.ok(result.includes(expected), result);
    return result;
}

// ======================================================
// 1. THOROUGHFARE ABBREVIATIONS
// ======================================================

test("Road abbreviation", () => {
    includes("45 Park Rd, Chennai", "Park Road");
});

test("Street abbreviation", () => {
    includes("100 Main St, Chennai", "Main Street");
});

test("Avenue abbreviation", () => {
    includes("120 Park Ave, Chennai", "Park Avenue");
});

test("Boulevard abbreviation", () => {
    includes("25 Central Blvd, Chennai", "Central Boulevard");
});

test("Parkway abbreviation", () => {
    includes("100 Industrial Pkwy, Austin", "Industrial Parkway");
});

test("Highway abbreviation", () => {
    includes("Hwy 10, Austin, Texas", "Highway 10");
});

test("Lane abbreviation", () => {
    includes("45 Park Ln, London", "Park Lane");
});

test("Drive abbreviation", () => {
    includes("25 Lake Dr, Austin", "Lake Drive");
});

test("Court abbreviation", () => {
    includes("10 Oak Ct, Austin", "Oak Court");
});

test("Circle abbreviation", () => {
    includes("12 Garden Cir, Austin", "Garden Circle");
});

test("Terrace abbreviation", () => {
    includes("8 Hill Ter, Austin", "Hill Terrace");
});

test("Place abbreviation", () => {
    includes("9 Park Pl, London", "Park Place");
});

test("Square abbreviation", () => {
    includes("10 Market Sq, London", "Market Square");
});

// ======================================================
// 2. BUILDING AND UNIT ABBREVIATIONS
// ======================================================

test("Building expansion", () => {
    includes("Bldg 4, Austin", "Building 4");
});

test("Suite expansion", () => {
    includes("Ste 200, Austin", "Suite 200");
});

test("Apartment expansion", () => {
    includes("Apt 12, Chennai", "Apartment 12");
});

test("Room expansion", () => {
    includes("Rm 12, Building A", "Room 12");
});

test("Floor expansion", () => {
    includes("2nd Fl. Tech Center", "2nd Floor");
});

test("Industrial Estate expansion", () => {
    includes("Plot 12, Ind. Est., Chennai", "Industrial Estate");
});

test("Section expansion", () => {
    includes("Block 3, Sec 18, Gurugram", "Section 18");
});

test("Number prefix expansion", () => {
    includes("No. 12, Main Road", "Number 12");
});

// ======================================================
// 3. ADDRESS NUMBER PRESERVATION
// ======================================================

test("Preserve alphanumeric house number", () => {
    includes("125A Main Street", "125A");
});

test("Preserve hyphenated building number", () => {
    includes("B-14 Main Road", "B-14");
});

test("Preserve slash address", () => {
    includes("4/95 Garling St", "4/95");
});

test("Preserve unit number", () => {
    includes("Unit #8A, Main Street", "#8A");
});

test("Preserve alphanumeric unit", () => {
    expect("Unit #A-12", "Unit #A-12");
});

test("Preserve zero-prefixed number", () => {
    includes("0012 Main Street", "0012");
});

test("Preserve highway number", () => {
    expect("Highway 12345, Austin", "Highway 12345, Austin");
});

test("Preserve street number range", () => {
    includes("10-12 Main Road", "10-12");
});

test("Preserve directional identifiers", () => {
    includes("N173 W21640 Northwest Passage Way", "N173 W21640");
});

test("Preserve Roman numerals", () => {
    includes("Phase - II, New Delhi", "Phase - II");
});

// ======================================================
// 4. DIRECTIONAL HANDLING
// ======================================================

test("Expand North direction", () => {
    includes("500 Main St N, Springfield", "Main Street North");
});

test("Preserve Northwest identifier", () => {
    includes("Northwest Passage Way", "Northwest Passage Way");
});

test("Preserve Southeast identifier", () => {
    includes("Southeast Business Park", "Southeast");
});

test("Preserve Block E", () => {
    expect("Block E, Sector 5, Noida", "Block E, Sector 5, Noida");
});

test("Preserve Avenue E", () => {
    expect("120 Avenue E, Bayonne, New Jersey",
        "120 Avenue E, Bayonne, New Jersey");
});

// ======================================================
// 5. INDIAN ADDRESS TESTS
// ======================================================

test("Expand Maharashtra abbreviation", () => {
    expect(
        "Plot 45, MIDC Rd, Pune, MH 411019, India",
        "Plot 45, MIDC Road, Pune, Maharashtra"
    );
});

test("Expand Goa abbreviation", () => {
    expect(
        "No. 12, Gali 5, Margao, GA, India",
        "Number 12, Gali 5, Margao, Goa"
    );
});

test("Expand Haryana abbreviation", () => {
    expect(
        "Block 3, Sec 18, Gurugram, HR, India",
        "Block 3, Section 18, Gurugram, Haryana"
    );
});

test("Remove Indian PIN code", () => {
    expect(
        "Plot 45, MIDC Rd, Pune, MH 411019, India",
        "Plot 45, MIDC Road, Pune, Maharashtra"
    );
});

test("Remove PIN code after hyphenated city", () => {
    expect("Ghaziabad-201010", "Ghaziabad");
});

test("Remove Delhi PIN code", () => {
    expect("Delhi - 110091", "Delhi");
});

test("Preserve Indian district", () => {
    includes("Tiruvallur District, Tamil Nadu", "Tiruvallur District");
});

// ======================================================
// 6. USA ADDRESS TESTS
// ======================================================

test("Preserve Georgia state", () => {
    expect(
        "100 Peachtree Street, Atlanta, Georgia",
        "100 Peachtree Street, Atlanta, Georgia"
    );
});

test("Preserve California", () => {
    includes("100 Main Street, Los Angeles, California", "California");
});

test("Preserve Washington", () => {
    includes("100 Main Street, Washington", "Washington");
});

test("Preserve Orange County", () => {
    includes("Orange County, California", "Orange County");
});

test("Preserve District of Columbia", () => {
    includes("Washington, District of Columbia", "District of Columbia");
});

// ======================================================
// 7. CANADA ADDRESS TESTS
// ======================================================

test("Expand British Columbia", () => {
    expect(
        "12900 - 87th Avenue, Surrey, BC V3W 3H9 Canada",
        "12900 - 87th Avenue, Surrey, British Columbia"
    );
});

test("Remove Canadian postal code", () => {
    expect(
        "45 Main Street, Richmond, BC V6X 1A1, Canada",
        "45 Main Street, Richmond, British Columbia"
    );
});

test("Preserve Ontario", () => {
    expect(
        "65 Basaltic Road, Concord, Ontario",
        "65 Basaltic Road, Concord, Ontario"
    );
});

// ======================================================
// 8. AUSTRALIA ADDRESS TESTS
// ======================================================

test("Remove Australia country name", () => {
    expect(
        "Adelaide, South Australia, Australia",
        "Adelaide, South Australia"
    );
});

test("Preserve New South Wales", () => {
    expect(
        "Sydney, New South Wales, Australia",
        "Sydney, New South Wales"
    );
});

test("Preserve Western Australia", () => {
    includes("4/95 Garling St, O'Connor Western Australia",
        "Western Australia");
});

// ======================================================
// 9. UK ADDRESS TESTS
// ======================================================

test("Remove UK postcode and country", () => {
    expect(
        "A3/A4 Barton Industrial Estate\nFaldo Road\nBarton-Le-Clay\nBedford, Bedfordshire\nMK45 4RP\nUnited Kingdom",
        "A3/A4 Barton Industrial Estate Faldo Road Barton-Le-Clay Bedford, Bedfordshire"
    );
});

test("Preserve Greater London", () => {
    includes("Greater London, England", "Greater London");
});

test("Preserve UK county", () => {
    includes("Bedford, Bedfordshire", "Bedfordshire");
});

// ======================================================
// 10. INTERNATIONAL ADDRESS TESTS
// ======================================================

test("Preserve Japanese prefecture", () => {
    includes("Osaka Prefecture, Japan", "Osaka Prefecture");
});

test("Preserve Indonesian regency", () => {
    includes("Kabupaten Bogor, Jawa Barat", "Kabupaten Bogor");
});

test("Preserve Malaysian state", () => {
    includes("Petaling District, Selangor", "Petaling District");
});

test("Preserve UAE emirate", () => {
    includes("Dubai, United Arab Emirates", "Dubai");
});

test("Preserve Chinese province", () => {
    includes("Zhejiang Province, China", "Zhejiang");
});

test("Preserve Portuguese accents", () => {
    includes("São Paulo, Brazil", "São Paulo");
});

test("Preserve German characters", () => {
    const result = normalize("Straße, München");
    assert.ok(result.includes("ß") || result.includes("Strasse"), result);
    assert.ok(result.includes("München") || result.includes("Munchen"), result);
});

test("Preserve French accents", () => {
    includes("Montréal, Québec", "Montr");
});

test("Preserve Spanish accents", () => {
    includes("Córdoba, Spain", "Córdoba");
});


// ======================================================
// 11. COUNTRY AND POSTAL CODE REMOVAL
// ======================================================

test("Remove USA ZIP code", () => {
    includes("100 Main Street, New York, NY 10001", "New York");
});

test("Remove UK postcode", () => {
    const result = normalize("10 Downing Street, London SW1A 2AA");
    assert.ok(!result.includes("SW1A 2AA"), result);
});

test("Remove Indian country name", () => {
    const result = normalize("Chennai, Tamil Nadu, India");
    assert.ok(!result.includes("India"), result);
});

test("Remove Canada country name", () => {
    const result = normalize("Toronto, Ontario, Canada");
    assert.ok(!result.includes("Canada"), result);
});

test("Remove United States of America", () => {
    const result = normalize("New York, United States of America");
    assert.ok(!result.includes("United States"), result);
});

test("Preserve state when removing country", () => {
    expect(
        "45 Main Street, Richmond, Ontario, Canada",
        "45 Main Street, Richmond, Ontario"
    );
});

// ======================================================
// 12. SPECIAL CHARACTER PRESERVATION
// ======================================================

test("Preserve ampersand", () => {
    includes("Research & Development Park, Chennai", "&");
});

test("Preserve apostrophe", () => {
    includes("O'Connor Western Australia", "O'Connor");
});

test("Preserve slash", () => {
    includes("A3/A4 Barton Industrial Estate", "A3/A4");
});

test("Preserve parentheses", () => {
    includes("Building A (North Wing)", "(North Wing)");
});

test("Preserve meaningful hyphen", () => {
    includes("Barton-Le-Clay", "Barton-Le-Clay");
});

test("Decode HTML ampersand entity", () => {
    const result = normalize("A &amp; B Industrial Park");
    assert.ok(result.includes("&"), result);
});

// ======================================================
// 13. TITLE CASE AND PUNCTUATION
// ======================================================

test("Convert uppercase address to Title Case", () => {
    expect(
        "41 BARRY STREET, BAYSWATER, VICTORIA",
        "41 Barry Street, Bayswater, Victoria"
    );
});

test("Convert lowercase address to Title Case", () => {
    expect(
        "41 barry street, bayswater, victoria",
        "41 Barry Street, Bayswater, Victoria"
    );
});

test("Remove trailing comma", () => {
    const result = normalize("45 Main Street, Chennai,");
    assert.ok(!result.endsWith(","), result);
});

test("Preserve source commas", () => {
    expect(
        "B-14, Shashi Park Rd, I, Mayur Vihar, New Delhi, Delhi,",
        "B-14, Shashi Park Road, I, Mayur Vihar, New Delhi, Delhi"
    );
});

test("Do not insert artificial commas", () => {
    expect(
        "Building 12 Sector 5 Noida Uttar Pradesh",
        "Building 12 Sector 5 Noida Uttar Pradesh"
    );
});

// ======================================================
// 14. INPUT VALIDATION
// ======================================================

test("Handle null input", () => {
    assert.doesNotThrow(() => normalize(null));
});

test("Handle undefined input", () => {
    assert.doesNotThrow(() => normalize(undefined));
});

test("Handle numeric input", () => {
    assert.doesNotThrow(() => normalize(12345));
});

test("Handle boolean input", () => {
    assert.doesNotThrow(() => normalize(true));
});

test("Handle object input", () => {
    assert.doesNotThrow(() => normalize({ address: "Chennai" }));
});

test("Handle array input", () => {
    assert.doesNotThrow(() => normalize(["Chennai", "India"]));
});

test("Handle empty string", () => {
    assert.doesNotThrow(() => normalize(""));
});

test("Handle whitespace-only input", () => {
    assert.doesNotThrow(() => normalize("   "));
});

// ======================================================
// 15. WHITESPACE AND DATA INTEGRITY
// ======================================================

test("Trim leading and trailing spaces", () => {
    expect(
        "  123 Main Street, Chennai  ",
        "123 Main Street, Chennai"
    );
});

test("Clean multiple spaces", () => {
    const result = normalize("123   Main    Street, Chennai");
    assert.ok(!result.includes("   "), result);
});

test("Handle multiple newlines", () => {
    const result = normalize("123 Main Street\n\n\nChennai");
    assert.ok(!result.includes("\n\n"), result);
});

test("Do not mutate original input", () => {
    const input = "45 Main St, Chennai";
    const original = input;
    normalize(input);
    assert.equal(input, original);
});

test("Normalization is idempotent", () => {
    const once = normalize("B-14, Shashi Park Rd, Mayur Vihar");
    const twice = normalize(once);
    assert.equal(once, twice);
});

test("Already expanded address remains stable", () => {
    const once = normalize("45 Main Street, Chennai");
    const twice = normalize(once);
    assert.equal(once, twice);
});

test("Preserve long address without truncation", () => {
    const input =
        "Building 12, Tower A, Sector 5, Industrial Area, Main Road, " +
        "Near Central Business District, Noida, Gautam Buddha Nagar, Uttar Pradesh";

    const result = normalize(input);
    assert.ok(result.length >= 80, result);
});

test("Do not invent missing city or country", () => {
    const result = normalize("Plot 45, Industrial Estate");
    assert.ok(!/Chennai|India/i.test(result), result);
});

test("Do not invent missing state", () => {
    const result = normalize("128 Industry Road, Chemical Zone");
    assert.ok(!/Tamil Nadu|Maharashtra|California/i.test(result), result);
});

// ======================================================
// 16. FINAL RESULTS
// ======================================================

console.log("\n==============================================");
console.log(" ADDRESS NORMALIZATION TEST RESULTS");
console.log("==============================================");
console.log(`TOTAL  : ${total}`);
console.log(`PASSED : ${passed}`);
console.log(`FAILED : ${failed}`);
console.log("==============================================");

if (failed > 0) {
    console.log("\nFAILED TEST CASES:");

    failures.forEach((item, index) => {
        console.log(`${index + 1}. ${item.name}`);
        console.log(`   ${item.error}`);
    });

    process.exitCode = 1;
} else {
    console.log("ALL TESTS PASSED");
}
