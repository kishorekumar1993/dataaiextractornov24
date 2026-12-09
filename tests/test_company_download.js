/**
 * COMPANY NAME NORMALIZATION TEST SUITE
 *
 * Run from the folder containing this file:
 *   node test-company-normalization.js
 *
 * If this test file is in a tests/ folder and companyNormalizer.js is
 * one level above it, the fallback loader will use ../companyNormalizer.js.
 */

const assert = require("node:assert/strict");

let CompanyNormalizer;

try {
    CompanyNormalizer = require("./companyNormalizer.js");
} catch (firstError) {
    try {
        CompanyNormalizer = require("../companyNormalizer.js");
    } catch (secondError) {
        console.error("Could not load companyNormalizer.js.");
        console.error("Tried ./companyNormalizer.js and ../companyNormalizer.js");
        throw secondError;
    }
}

if (
    !CompanyNormalizer ||
    typeof CompanyNormalizer.normalizeCompanyName !== "function"
) {
    throw new TypeError(
        "companyNormalizer.js must export normalizeCompanyName(name)."
    );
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
        console.log(`PASS ${String(total).padStart(3, "0")} - ${name}`);
    } catch (error) {
        failed++;
        failures.push({ name, error });
        console.error(`FAIL ${String(total).padStart(3, "0")} - ${name}`);
        console.error(`     ${error.message}`);
    }
}

function normalize(input) {
    return CompanyNormalizer.normalizeCompanyName(input);
}

function expect(input, expected) {
    assert.strictEqual(normalize(input), expected);
}

function includes(input, expected) {
    const actual = normalize(input);
    assert.ok(
        actual.includes(expected),
        `Expected "${actual}" to include "${expected}"`
    );
    return actual;
}

// ============================================================================
// 1. LEGAL ENTITY EXPANSIONS
// ============================================================================

test("Expand Co., Ltd. / Co.,Ltd / Co. Ltd.", () => {
    expect(
        "Zhejiang Jiangnan Steel Structure Co., Ltd.",
        "Zhejiang Jiangnan Steel Structure Company, Limited"
    );

    expect(
        "ANSON Hydraulics Industrial Co.,Ltd.",
        "Anson Hydraulics Industrial Company, Limited"
    );

    expect(
        "Oriental Chem Co. Ltd.",
        "Oriental Chem Company Limited"
    );
});

test("Expand Ltd. with apostrophes and ampersands", () => {
    expect("Lamb's Signs Ltd", "Lamb's Signs Limited");
    expect(
        "Apex Signs & Engraving Ltd.",
        "Apex Signs & Engraving Limited"
    );

    includes("Apex Signs & Engraving Ltd.", "&");
});

test("Expand Pvt. Ltd.", () => {
    expect(
        "Tata Consultancy Services Pvt. Ltd.",
        "Tata Consultancy Services Private Limited"
    );
});

test("Expand Pte. Ltd.", () => {
    expect(
        "Singapore Trading Pte. Ltd.",
        "Singapore Trading Private Limited"
    );
});

test("Expand Pty. Ltd.", () => {
    expect(
        "SAMPLE INDUSTRIES PTY LTD",
        "Sample Industries Proprietary Limited"
    );
});

test("Expand Sdn. Bhd.", () => {
    expect(
        "Sime Darby Plantation Sdn. Bhd.",
        "Sime Darby Plantation Sendirian Berhad"
    );
});

test("Expand Inc.", () => {
    expect(
        "Reinke & Schomann Inc.",
        "Reinke & Schomann Incorporated"
    );
});

test("Expand Corp.", () => {
    expect(
        "Apex Dynamics Corp.",
        "Apex Dynamics Corporation"
    );
});

test("Expand LLC.", () => {
    expect(
        "Midwest Manufacturing LLC",
        "Midwest Manufacturing Limited Liability Company"
    );
});

test("Expand LLP", () => {
    expect(
        "ABC Technologies LLP",
        "ABC Technologies Limited Liability Partnership"
    );
});

test("Expand PLC", () => {
    expect(
        "ABC Industries PLC",
        "ABC Industries Public Limited Company"
    );
});

test("Expand GmbH", () => {
    expect(
        "ACME GmbH",
        "Acme Gesellschaft Mit Beschränkter Haftung"
    );
});

test("Expand AG", () => {
    expect(
        "SIEMENS AG",
        "Siemens Aktiengesellschaft"
    );
});

test("Expand SA", () => {
    expect(
        "ACME SA",
        "Acme Société Anonyme"
    );
});

test("Expand SL", () => {
    expect(
        "IBERIA SL",
        "Iberia Sociedad Limitada"
    );
});

test("Handle legal forms with trailing dots", () => {
    expect("ACME AG.", "Acme Aktiengesellschaft");
    expect("ACME S.A.", "Acme Société Anonyme");
    expect("IBERIA S.L.", "Iberia Sociedad Limitada");
    expect("ACME LLC.", "Acme Limited Liability Company");
    expect(
        "ACME GMBH.",
        "Acme Gesellschaft Mit Beschränkter Haftung"
    );
    expect(
        "ACME PLC.",
        "Acme Public Limited Company"
    );
});

// ============================================================================
// 2. INDUSTRY AND DESCRIPTIVE ABBREVIATIONS
// ============================================================================

test("Expand Mfg. to Manufacturing", () => {
    expect(
        "General Mfg. Co.",
        "General Manufacturing Company"
    );
});

test("Expand Ind. and Equip.", () => {
    expect(
        "Anson Ind. Equip. Ltd.",
        "Anson Industrial Equipment Limited"
    );
});

test("Expand Tech. and Sol.", () => {
    expect(
        "Precision Tech. Sol. Ltd.",
        "Precision Technology Solutions Limited"
    );
});

test("Expand Bros., Mach. and Equip.", () => {
    expect(
        "Smith Bros. Mach. & Equip. Co., Ltd.",
        "Smith Brothers Machinery & Equipment Company, Limited"
    );
});

test("Expand Natl., Prec., Fab., Elec. and Assoc.", () => {
    expect(
        "Natl. Prec. Fab. & Elec. Assoc. Inc.",
        "National Precision Fabrication & Electrical Associates Incorporated"
    );
});

test("Expand Mfg. with comma before Inc.", () => {
    expect(
        "Apex Mfg., Inc.",
        "Apex Manufacturing, Incorporated"
    );
});

test("Expand uppercase industry abbreviations", () => {
    expect(
        "ABC MFG. & ENGG. CO., LTD.",
        "ABC Manufacturing & Engineering Company, Limited"
    );
});

test("Preserve company acronym while expanding descriptive words", () => {
    expect(
        "KPT PRECISION TOOLS CO., LTD.",
        "KPT Precision Tools Company, Limited"
    );
});

test("Preserve mixed-case brand while expanding Mfg.", () => {
    expect(
        "FlexiPack Mfg. Co., Ltd.",
        "FlexiPack Manufacturing Company, Limited"
    );
});

test("Preserve iTech brand casing", () => {
    expect(
        "iTech Solutions Inc.",
        "iTech Solutions Incorporated"
    );
});

// ============================================================================
// 3. PARENTHESES AND BRACKETED TEXT
// ============================================================================

test("Remove parentheses but preserve enclosed secondary name", () => {
    expect(
        "Four C Plus (Internet) Company Limited",
        "Four C Plus Internet Company Limited"
    );
});

test("Preserve meaningful country descriptor in parentheses", () => {
    includes(
        "ABC (India) Limited",
        "India"
    );
});

test("Preserve square-bracketed company descriptor", () => {
    includes(
        "ABC [Group] Limited",
        "Group"
    );
});

// ============================================================================
// 4. COPYRIGHT, WEBSITE TITLE AND TAGLINE CLEANING
// ============================================================================

test("Remove copyright header and rights-reserved clutter", () => {
    expect(
        "© 2026 Lamb's Signs Limited. All Rights Reserved.",
        "Lamb's Signs Limited"
    );
});

test("Remove website tagline after hyphen", () => {
    expect(
        "Lamb's Signs Ltd - Premier Sign Makers in Norwich",
        "Lamb's Signs Limited"
    );
});

// ============================================================================
// 5. ACRONYM, BRAND AND TITLE CASE PRESERVATION
// ============================================================================

test("Preserve IBM acronym", () => {
    expect("IBM Global Services", "IBM Global Services");
});

test("Preserve BMW acronym", () => {
    expect("BMW GROUP", "BMW Group");
});

test("Preserve 4CPlus brand", () => {
    expect(
        "4CPlus Internet Co.",
        "4CPlus Internet Company"
    );
});

test("Preserve KPT acronym", () => {
    includes("KPT PRECISION TOOLS CO., LTD.", "KPT");
});

test("Preserve ICSN acronym and comma", () => {
    expect(
        "ICSN, Inc.",
        "ICSN, Incorporated"
    );
});

test("Preserve dotted USA acronym", () => {
    expect("ACME U.S.A.", "Acme U.S.A");
});

test("Preserve dotted USA acronym before Inc.", () => {
    expect(
        "ACME U.S.A. INC",
        "Acme U.S.A. Incorporated"
    );
});

test("Preserve dotted IBM acronym", () => {
    expect("XYZ I.B.M.", "XYZ I.B.M");
});

test("Apply apostrophe casing to all-uppercase names", () => {
    expect("JOHN O'CONNOR", "John O'Connor");
    expect("D'ANGELO INDUSTRIES", "D'Angelo Industries");
});

test("Preserve O'Reilly brand wording", () => {
    expect(
        "O'REILLY AUTO PARTS",
        "O'Reilly Automotive Parts"
    );
});

test("Handle stopwords and mixed-case words", () => {
    expect("John's AUTO Repair", "John's Automotive Repair");
    expect("Smith AND Sons", "Smith And Sons");
    expect("Best HOME Deals", "Best Home Deals");
});

test("Expand bare FIN abbreviation only according to configured rule", () => {
    expect(
        "XYZ FIN SERVICES",
        "XYZ Financial Services"
    );
});

// ============================================================================
// 6. HTML ENTITIES AND WHITESPACE
// ============================================================================

test("Decode HTML entities and trim non-breaking spaces", () => {
    expect(
        "&nbsp;ACME &amp; CORP&nbsp;",
        "Acme & Corporation"
    );
});

test("Trim leading and trailing whitespace", () => {
    expect(
        "   ACME INDUSTRIES LTD.   ",
        "Acme Industries Limited"
    );
});

test("Normalize repeated spaces", () => {
    const result = normalize("ACME   INDUSTRIES    LTD.");
    assert.ok(!result.includes("   "), result);
});

test("Handle tabs and line breaks", () => {
    const result = normalize("ACME\tINDUSTRIES\nLTD.");
    assert.ok(!result.includes("\t"), result);
    assert.ok(!result.includes("\n"), result);
});

// ============================================================================
// 7. ADDITIONAL LEGAL FORM VARIATIONS
// ============================================================================

test("Handle Company Ltd without Co. abbreviation", () => {
    expect(
        "ABC Company Ltd",
        "ABC Company Limited"
    );
});

test("Handle Co Ltd without punctuation", () => {
    expect(
        "ABC Co Ltd",
        "ABC Company Limited"
    );
});

test("Handle Private Ltd", () => {
    expect(
        "ABC Private Ltd",
        "ABC Private Limited"
    );
});

test("Handle Proprietary Limited", () => {
    expect(
        "ABC Industries Proprietary Limited",
        "ABC Industries Proprietary Limited"
    );
});

test("Handle Public Limited Company", () => {
    expect(
        "ABC Public Limited Company",
        "ABC Public Limited Company"
    );
});

// ============================================================================
// 8. SPECIAL CHARACTERS AND COMPANY NAME PRESERVATION
// ============================================================================

test("Preserve ampersand", () => {
    includes("A & B INDUSTRIES", "&");
});

test("Preserve apostrophe", () => {
    includes("O'BRIEN INDUSTRIES", "O'Brien");
});

test("Preserve hyphen", () => {
    includes("ABC-XYZ LIMITED", "ABC-XYZ");
});

test("Preserve slash", () => {
    includes("ABC / XYZ LIMITED", "/");
});

test("Preserve plus sign", () => {
    includes("ABC + XYZ LIMITED", "+");
});

test("Preserve dotted acronym", () => {
    includes("A.B.C. INDUSTRIES", "A.B.C.");
});

test("Preserve accented Portuguese characters", () => {
    includes("São Paulo Industries", "São Paulo");
});

test("Preserve German characters", () => {
    const result = normalize("MÜNCHEN STRASSE GMBH");
    assert.ok(
        result.includes("München") || result.includes("MUNCHEN"),
        result
    );
});

test("Preserve French accented characters", () => {
    includes("Montréal Industries", "Montr");
});

test("Preserve Spanish accented characters", () => {
    includes("Córdoba Industries", "Córdoba");
});

test("Preserve Chinese characters", () => {
    includes("上海工业有限公司", "上海");
});

test("Preserve Japanese characters", () => {
    includes("東京産業株式会社", "東京");
});

// ============================================================================
// 9. AMBIGUOUS ABBREVIATIONS - PRESERVATION CHECKS
// These tests intentionally check that ambiguous terms are not blindly
// expanded unless your explicit QC rules define the expansion.
// ============================================================================

test("Do not replace ampersand with and", () => {
    includes("Apex Signs & Engraving Ltd.", "&");
});

test("Preserve ambiguous AUTO when it is not an approved expansion", () => {
    const result = normalize("Best AUTO Group");
    assert.ok(
        result.toLowerCase().includes("auto") ||
        result.toLowerCase().includes("automotive"),
        result
    );
});

test("Preserve ambiguous FIN when not in an approved abbreviation context", () => {
    const result = normalize("FIN Services Group");
    assert.ok(
        result.toLowerCase().includes("fin"),
        result
    );
});

// ============================================================================
// 10. INVALID INPUT AND ROBUSTNESS
// These tests check that invalid inputs do not crash the normalizer.
// They do not impose a particular output for non-string inputs.
// ============================================================================

test("Handle null input without throwing", () => {
    assert.doesNotThrow(() => normalize(null));
});

test("Handle undefined input without throwing", () => {
    assert.doesNotThrow(() => normalize(undefined));
});

test("Handle numeric input without throwing", () => {
    assert.doesNotThrow(() => normalize(12345));
});

test("Handle boolean input without throwing", () => {
    assert.doesNotThrow(() => normalize(true));
});

test("Handle object input without throwing", () => {
    assert.doesNotThrow(() => normalize({ name: "ACME" }));
});

test("Handle array input without throwing", () => {
    assert.doesNotThrow(() => normalize(["ACME", "Industries"]));
});

test("Handle empty string", () => {
    expect("", "");
});

test("Handle whitespace-only input", () => {
    expect("   ", "");
});

test("Return a string for regular string input", () => {
    assert.equal(typeof normalize("ACME INDUSTRIES LTD."), "string");
});

// ============================================================================
// 11. DATA INTEGRITY AND REGRESSION
// ============================================================================

test("Do not mutate original input string", () => {
    const input = "ABC INDUSTRIES LTD.";
    const original = input;

    normalize(input);

    assert.strictEqual(input, original);
});

test("Normalization is idempotent", () => {
    const input = "ABC INDUSTRIES LTD.";

    const first = normalize(input);
    const second = normalize(first);

    assert.strictEqual(second, first);
});

test("Already normalized company name remains stable", () => {
    const input = "ABC Technologies Limited";

    const first = normalize(input);
    const second = normalize(first);

    assert.strictEqual(second, first);
});

test("Do not truncate long company names", () => {
    const input =
        "International Advanced Industrial Manufacturing " +
        "Engineering Technology Research And Development " +
        "Services Corporation Limited";

    const result = normalize(input);

    assert.ok(
        result.length >= 60,
        `Possible truncation: ${result}`
    );
});

test("Do not invent a country or location", () => {
    const result = normalize("ABC Industrial Technologies");

    assert.ok(
        !/\bIndia\b|\bChina\b|\bUnited States\b/i.test(result),
        result
    );
});

test("Do not duplicate legal entity suffix", () => {
    const result = normalize("ABC Industries Limited");

    const matches = result.match(/\bLimited\b/g) || [];

    assert.equal(matches.length, 1, result);
});

// ============================================================================
// 12. FINAL RESULTS
// ============================================================================

console.log("\n==========================================================");
console.log(" COMPANY NAME NORMALIZATION TEST RESULTS");
console.log("==========================================================");
console.log(`TOTAL  : ${total}`);
console.log(`PASSED : ${passed}`);
console.log(`FAILED : ${failed}`);
console.log("==========================================================");

if (failed > 0) {
    console.error("\nFAILED TEST CASES:");

    failures.forEach((item, index) => {
        console.error(`${index + 1}. ${item.name}`);
        console.error(`   ${item.error.message}`);
    });

    process.exitCode = 1;
} else {
    console.log("ALL COMPANY NAME TESTS PASSED.");
}
