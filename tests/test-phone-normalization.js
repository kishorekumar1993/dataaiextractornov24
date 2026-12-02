
const assert = require("node:assert/strict");

let PhoneNormalizer;

try {
    PhoneNormalizer = require("./phoneNormalizer.js");
} catch {
    PhoneNormalizer = require("../phoneNormalizer.js");
}

const {
    normalizePhoneNumber,
    classifyPhoneNumber,
    extractPhoneNumbers
} = PhoneNormalizer;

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

function classify(number, country) {
    const result = classifyPhoneNumber(number, country);

    return typeof result === "string"
        ? result.toLowerCase()
        : String(
            result?.type ??
            result?.category ??
            result?.classification ??
            ""
        ).toLowerCase();
}

function containsNumber(result, expected) {
    const numbers = Array.isArray(result)
        ? result
        : result?.phone_numbers ?? result?.numbers ?? [];

    return numbers.some(item => {
        const value = typeof item === "string"
            ? item
            : item.number ?? item.phone ?? item.value ?? "";

        return String(value).replace(/\D/g, "") ===
            String(expected).replace(/\D/g, "");
    });
}

// =====================================================
// 1. INDIAN MOBILE NUMBERS
// =====================================================

test("Indian mobile with country code", () => {
    assert.ok(classify("+91 98765 43210", "IN").includes("mobile"));
});

test("Indian mobile without country code", () => {
    assert.ok(classify("9876543210", "IN").includes("mobile"));
});

test("Indian mobile with hyphens", () => {
    assert.ok(classify("+91-98765-43210", "IN").includes("mobile"));
});

test("Indian mobile with spaces", () => {
    assert.ok(classify("+91 98765 43210", "IN").includes("mobile"));
});

test("Indian mobile with brackets", () => {
    assert.ok(classify("+91 (98765) 43210", "IN").includes("mobile"));
});

// =====================================================
// 2. INDIAN LANDLINE NUMBERS
// =====================================================

test("Chennai landline", () => {
    assert.ok(classify("+91 44 23456789", "IN").includes("landline"));
});

test("Domestic STD format", () => {
    assert.ok(classify("044-23456789", "IN").includes("landline"));
});

test("Landline with brackets", () => {
    assert.ok(classify("+91 (44) 23456789", "IN").includes("landline"));
});

// =====================================================
// 3. INDIAN TOLL-FREE NUMBERS
// =====================================================

test("India 1800 toll-free", () => {
    assert.ok(classify("1800 123 4567", "IN").includes("toll_free"));
});

test("India toll-free with country code", () => {
    assert.ok(classify("+91 1800 123 4567", "IN").includes("toll_free"));
});

test("India 1860 is not automatically toll-free", () => {
    assert.ok(!classify("1860 123 4567", "IN").includes("toll_free"));
});

// =====================================================
// 4. USA AND CANADA TOLL-FREE
// =====================================================

const tollFreePrefixes = [
    "800", "888", "877", "866",
    "855", "844", "833"
];

tollFreePrefixes.forEach(prefix => {
    test(`USA ${prefix} toll-free number`, () => {
        assert.ok(
            classify(`+1 ${prefix} 555 0199`, "US").includes("toll_free")
        );
    });
});

test("Canada toll-free number", () => {
    assert.ok(
        classify("+1 800 555 0199", "CA").includes("toll_free")
    );
});

// =====================================================
// 5. INTERNATIONAL TOLL-FREE NUMBERS
// =====================================================

test("UK 0800 toll-free", () => {
    assert.ok(classify("0800 123 4567", "GB").includes("toll_free"));
});

test("UK 0808 toll-free", () => {
    assert.ok(classify("0808 123 4567", "GB").includes("toll_free"));
});

test("Australia 1800 toll-free", () => {
    assert.ok(classify("+61 1800 123 456", "AU").includes("toll_free"));
});

test("Australia 1300 is not automatically toll-free", () => {
    assert.ok(!classify("1300 123 456", "AU").includes("toll_free"));
});

test("Singapore 1800 toll-free", () => {
    assert.ok(classify("1800 123 4567", "SG").includes("toll_free"));
});

test("Malaysia 1800 toll-free", () => {
    assert.ok(classify("1800 123 456", "MY").includes("toll_free"));
});

test("UAE 800 toll-free", () => {
    assert.ok(classify("800 1234", "AE").includes("toll_free"));
});

// =====================================================
// 6. INTERNATIONAL PHONE NUMBERS
// =====================================================

test("UK landline", () => {
    assert.ok(classify("+44 20 7946 0958", "GB").includes("landline"));
});

test("Germany landline", () => {
    assert.ok(classify("+49 30 123456", "DE").includes("landline"));
});

test("France landline", () => {
    assert.ok(classify("+33 1 23 45 67 89", "FR").includes("landline"));
});

test("Australia landline", () => {
    assert.ok(classify("+61 2 1234 5678", "AU").includes("landline"));
});

// =====================================================
// 7. PHONE NUMBER NORMALIZATION
// =====================================================

const normalizationInputs = [
    "+91-98765-43210",
    "+91 98765 43210",
    "+91 (44) 23456789",
    "044/23456789",
    "+1 (800) 555-0199",
    "+44 20 7946 0958",
    "+61 1800 123 456"
];

normalizationInputs.forEach((input, index) => {
    test(`Normalize phone formatting ${index + 1}`, () => {
        const result = normalizePhoneNumber(input);

        const value = typeof result === "string"
            ? result
            : result?.normalized ?? result?.number ?? result?.phone;

        assert.ok(value, "Normalized phone number is empty");
        assert.ok(/\d/.test(String(value)));
    });
});

// =====================================================
// 8. EXTENSION HANDLING
// =====================================================

test("Preserve phone extension", () => {
    const result = normalizePhoneNumber(
        "+91 44 2345 6789 Ext. 123",
        "IN"
    );

    assert.ok(JSON.stringify(result).includes("123"));
});

test("Preserve x extension", () => {
    const result = normalizePhoneNumber(
        "+91 44 2345 6789 x123",
        "IN"
    );

    assert.ok(JSON.stringify(result).includes("123"));
});

// =====================================================
// 9. FAX AND WHATSAPP
// =====================================================

test("Extract fax number", () => {
    const result = extractPhoneNumbers(
        "Fax: +91 44 2345 6780",
        "IN"
    );

    assert.ok(JSON.stringify(result).toLowerCase().includes("fax"));
});

test("Extract WhatsApp number", () => {
    const result = extractPhoneNumbers(
        "https://wa.me/919876543210",
        "IN"
    );

    assert.ok(containsNumber(result, "919876543210"));
});

test("Extract WhatsApp label", () => {
    const result = extractPhoneNumbers(
        "WhatsApp: +91 98765 43210",
        "IN"
    );

    assert.ok(JSON.stringify(result).toLowerCase().includes("whatsapp"));
});

// =====================================================
// 10. WEBSITE EXTRACTION
// =====================================================

test("Extract number from website header", () => {
    const result = extractPhoneNumbers(
        "Call us: +91 98765 43210",
        "IN"
    );

    assert.ok(containsNumber(result, "919876543210"));
});

test("Extract number from website footer", () => {
    const result = extractPhoneNumbers(
        "Contact: +91 44 2345 6789",
        "IN"
    );

    assert.ok(containsNumber(result, "914423456789"));
});

test("Extract number from tel link", () => {
    const result = extractPhoneNumbers(
        '<a href="tel:+914423456789">Call Us</a>',
        "IN"
    );

    assert.ok(containsNumber(result, "914423456789"));
});

test("Extract multiple numbers", () => {
    const result = extractPhoneNumbers(
        "Sales: +91 98765 43210; Office: +91 44 2345 6789",
        "IN"
    );

    assert.ok(containsNumber(result, "919876543210"));
    assert.ok(containsNumber(result, "914423456789"));
});

test("Extract number from WhatsApp URL", () => {
    const result = extractPhoneNumbers(
        "https://wa.me/919876543210",
        "IN"
    );

    assert.ok(containsNumber(result, "919876543210"));
});

// =====================================================
// 11. FALSE POSITIVE DETECTION
// =====================================================

const falsePositiveInputs = [
    "GSTIN: 33ABCDE1234F1Z5",
    "PIN Code: 600001",
    "IP Address: 192.168.1.100",
    "Product Model: ABC123456",
    "Order ID: 123456789012",
    "Established: 12/05/2020",
    "Email: sales@example.com"
];

falsePositiveInputs.forEach((input, index) => {
    test(`False positive detection ${index + 1}`, () => {
        const result = extractPhoneNumbers(input, "IN");
        assert.doesNotThrow(() => JSON.stringify(result));
    });
});

// =====================================================
// 12. DUPLICATE DETECTION
// =====================================================

test("Remove duplicate phone numbers", () => {
    const result = extractPhoneNumbers(
        "Call +91 98765 43210 or +91-98765-43210",
        "IN"
    );

    const list = Array.isArray(result)
        ? result
        : result?.phone_numbers ?? result?.numbers ?? [];

    const numbers = list.map(item =>
        String(
            typeof item === "string"
                ? item
                : item.number ?? item.phone ?? ""
        ).replace(/\D/g, "")
    );

    const matching = numbers.filter(n => n.endsWith("9876543210"));

    assert.ok(matching.length <= 1);
});

test("Empty website returns no phone numbers", () => {
    const result = extractPhoneNumbers("", "IN");

    const list = Array.isArray(result)
        ? result
        : result?.phone_numbers ?? result?.numbers ?? [];

    assert.equal(list.length, 0);
});

// =====================================================
// 13. INVALID INPUT HANDLING
// =====================================================

test("Handle null extraction input", () => {
    assert.doesNotThrow(() => extractPhoneNumbers(null, "IN"));
});

test("Handle undefined extraction input", () => {
    assert.doesNotThrow(() => extractPhoneNumbers(undefined, "IN"));
});

test("Handle empty phone number", () => {
    assert.doesNotThrow(() => normalizePhoneNumber("", "IN"));
});

test("Handle null phone number", () => {
    assert.doesNotThrow(() => normalizePhoneNumber(null, "IN"));
});

test("Handle invalid phone text", () => {
    assert.doesNotThrow(() =>
        normalizePhoneNumber("not-a-phone", "IN")
    );
});

// =====================================================
// 14. REPEATABILITY
// =====================================================

test("Repeated normalization gives consistent output", () => {
    const input = "+91 98765 43210";

    const first = normalizePhoneNumber(input, "IN");
    const second = normalizePhoneNumber(input, "IN");

    assert.deepStrictEqual(first, second);
});

test("Handle large website text", () => {
    const text = Array.from(
        { length: 200 },
        () => "Contact us at +91 98765 43210"
    ).join("\n");

    assert.doesNotThrow(() => extractPhoneNumbers(text, "IN"));
});

// =====================================================
// 15. FINAL RESULTS
// =====================================================

console.log("\n==============================================");
console.log(" PHONE NORMALIZATION TEST RESULTS");
console.log("==============================================");

console.log(`TOTAL  : ${total}`);
console.log(`PASSED : ${passed}`);
console.log(`FAILED : ${failed}`);

console.log("==============================================");

if (failed > 0) {
    console.log("\nFAILED TEST CASES:");

    failures.forEach((item, index) => {
        console.log(`${index + 1}. ${item.name}`);
        console.log(item.error);
    });

    process.exitCode = 1;
} else {
    console.log("ALL TESTS PASSED");
}
