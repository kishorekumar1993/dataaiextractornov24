/**
 * PhoneNormalizer Module
 * Deterministic phone number normalization, classification, and extraction.
 */

var PhoneNormalizer = (typeof globalThis !== "undefined" && globalThis.PhoneNormalizer) || (() => {
  const COUNTRY_CALLING_CODES = {
    IN: "91", INDIA: "91",
    US: "1", USA: "1", "UNITED STATES": "1",
    CA: "1", CANADA: "1",
    GB: "44", UK: "44", "UNITED KINGDOM": "44",
    AU: "61", AUSTRALIA: "61",
    SG: "65", SINGAPORE: "65",
    MY: "60", MALAYSIA: "60",
    AE: "971", UAE: "971", "UNITED ARAB EMIRATES": "971",
    DE: "49", GERMANY: "49",
    FR: "33", FRANCE: "33"
  };

  function resolveCountryIso(country = "") {
    const c = String(country || "").trim().toUpperCase();
    if (!c) return "";
    if (c === "INDIA") return "IN";
    if (c === "USA" || c === "UNITED STATES" || c === "UNITED STATES OF AMERICA") return "US";
    if (c === "CANADA") return "CA";
    if (c === "UK" || c === "UNITED KINGDOM") return "GB";
    if (c === "AUSTRALIA") return "AU";
    if (c === "SINGAPORE") return "SG";
    if (c === "MALAYSIA") return "MY";
    if (c === "UAE" || c === "UNITED ARAB EMIRATES") return "AE";
    if (c === "GERMANY") return "DE";
    if (c === "FRANCE") return "FR";
    return c;
  }

  function extractExtension(rawPhone) {
    const str = String(rawPhone || "");
    const match = str.match(/(?:\s*(?:ext\.?|extension|x)\s*(\d+))\s*$/i);
    if (!match) {
      return { base: str.trim(), extension: "" };
    }
    return {
      base: str.slice(0, match.index).trim(),
      extension: match[1]
    };
  }

  function stripCountryCode(digits, iso) {
    if (!digits) return "";
    const code = COUNTRY_CALLING_CODES[iso] || "";
    if (code && digits.startsWith(code) && digits.length > code.length + 6) {
      return digits.slice(code.length);
    }
    // Auto-detect common country calling codes when no explicit country is given
    if (!code) {
      if (digits.startsWith("91") && digits.length === 12) return digits.slice(2);
      if (digits.startsWith("1") && digits.length === 11) return digits.slice(1);
      if (digits.startsWith("44") && digits.length >= 11) return digits.slice(2);
      if (digits.startsWith("61") && digits.length >= 11) return digits.slice(2);
      if (digits.startsWith("49") && digits.length >= 10) return digits.slice(2);
      if (digits.startsWith("33") && digits.length === 11) return digits.slice(2);
      if (digits.startsWith("971") && digits.length >= 10) return digits.slice(3);
    }
    return digits;
  }

  /**
   * Normalizes a phone number string while preserving extensions.
   */
  function normalizePhoneNumber(rawPhone, country = "") {
    if (!rawPhone || typeof rawPhone !== "string") return "";

    const { base, extension } = extractExtension(rawPhone);
    const hasPlus = /^\s*(?:\+|00(?!0))/.test(base);
    let digits = base.replace(/^\s*00(?=\d)/, "").replace(/\D/g, "");
    if (!digits || digits.length < 4) return "";

    const iso = resolveCountryIso(country);
    const callingCode = COUNTRY_CALLING_CODES[iso] || "";

    if (!hasPlus && callingCode && !digits.startsWith(callingCode)) {
      const national = digits.replace(/^0+/, "");
      digits = callingCode + national;
    }

    const formatted = (hasPlus || callingCode ? "+" : "") + digits;
    return extension ? `${formatted} ext. ${extension}` : formatted;
  }

  /**
   * Classifies a phone number as mobile, landline, toll_free, fax, whatsapp, or unknown.
   */
  function classifyPhoneNumber(rawPhone, country = "") {
    if (!rawPhone || typeof rawPhone !== "string") return "unknown";

    const lowerRaw = rawPhone.toLowerCase();
    if (/\bfax\b/.test(lowerRaw)) return "fax";
    if (/\bwhatsapp\b|wa\.me\//i.test(lowerRaw)) return "whatsapp";

    const { base } = extractExtension(rawPhone);
    const digits = base.replace(/\D/g, "");
    if (!digits) return "unknown";

    const iso = resolveCountryIso(country);
    const national = stripCountryCode(digits, iso);
    const noLeadingZero = national.replace(/^0+/, "");

    // Toll-free rules by country
    if (iso === "IN" || (!iso && digits.startsWith("91"))) {
      if (/^1800\d{6,7}$/.test(noLeadingZero)) return "toll_free";
      if (/^1860\d{6,7}$/.test(noLeadingZero)) return "landline";
      if (/^[6-9]\d{9}$/.test(noLeadingZero)) return "mobile";
      if (/^\d{8,11}$/.test(noLeadingZero)) return "landline";
      return "unknown";
    }

    if (iso === "US" || iso === "CA" || (!iso && digits.startsWith("1") && digits.length === 11)) {
      if (/^(?:800|888|877|866|855|844|833)\d{7}$/.test(noLeadingZero)) return "toll_free";
      if (/^\d{10}$/.test(noLeadingZero)) return "landline";
      return "unknown";
    }

    if (iso === "GB") {
      if (/^(?:0?800|0?808)\d{6,7}$/.test(national)) return "toll_free";
      if (/^0?7\d{9}$/.test(national)) return "mobile";
      if (/^\d{9,11}$/.test(noLeadingZero)) return "landline";
      return "unknown";
    }

    if (iso === "AU") {
      if (/^1800\d{6}$/.test(noLeadingZero)) return "toll_free";
      if (/^1300\d{6}$/.test(noLeadingZero)) return "landline";
      if (/^4\d{8}$/.test(noLeadingZero)) return "mobile";
      if (/^\d{8,10}$/.test(noLeadingZero)) return "landline";
      return "unknown";
    }

    if (iso === "SG") {
      if (/^1800\d{6,7}$/.test(noLeadingZero)) return "toll_free";
      if (/^[89]\d{7}$/.test(noLeadingZero)) return "mobile";
      if (/^6\d{7}$/.test(noLeadingZero)) return "landline";
      return "unknown";
    }

    if (iso === "MY") {
      if (/^1800\d{6,7}$/.test(noLeadingZero)) return "toll_free";
      if (/^1\d{8,9}$/.test(noLeadingZero)) return "mobile";
      if (/^\d{8,10}$/.test(noLeadingZero)) return "landline";
      return "unknown";
    }

    if (iso === "AE") {
      if (/^800\d{4,7}$/.test(noLeadingZero)) return "toll_free";
      if (/^5\d{8}$/.test(noLeadingZero)) return "mobile";
      if (/^\d{7,9}$/.test(noLeadingZero)) return "landline";
      return "unknown";
    }

    if (iso === "DE" || iso === "FR") {
      if (/^\d{7,12}$/.test(noLeadingZero)) return "landline";
      return "unknown";
    }

    if (/^\d{7,15}$/.test(noLeadingZero)) return "landline";
    return "unknown";
  }

  /**
   * Extracts and deduplicates phone numbers from unstructured text/HTML.
   */
  function extractPhoneNumbers(text, country = "") {
    if (!text || typeof text !== "string") return [];

    const results = [];
    const seen = new Set();
    const iso = resolveCountryIso(country);

    const addCandidate = (rawNum, explicitType = "") => {
      const normalized = normalizePhoneNumber(rawNum, iso);
      if (!normalized) return;

      const digitsOnly = normalized.replace(/\D/g, "");
      if (digitsOnly.length < 7 || digitsOnly.length > 15) return;
      const nationalDigits = stripCountryCode(digitsOnly, iso);
      const isDummy = (d) => /^(\d)\1+$/.test(d) || /^(?:1234567890?|0123456789)$/.test(d);
      if (isDummy(digitsOnly) || isDummy(nationalDigits)) return;

      const dedupKey = stripCountryCode(digitsOnly, iso).replace(/^0+/, "") || digitsOnly;
      if (seen.has(dedupKey)) return;
      seen.add(dedupKey);

      const type = explicitType || classifyPhoneNumber(rawNum, iso);
      results.push({
        number: normalized,
        normalized,
        type
      });
    };

    // 1. WhatsApp wa.me links
    const waRegex = /https?:\/\/(?:api\.whatsapp\.com\/send\?phone=|wa\.me\/)(\+?\d{7,15})/gi;
    let m;
    while ((m = waRegex.exec(text)) !== null) {
      addCandidate(m[1], "whatsapp");
    }

    // 2. tel: links
    const telRegex = /tel:([+\d][\d\s().-]{5,20}\d)/gi;
    while ((m = telRegex.exec(text)) !== null) {
      addCandidate(m[1]);
    }

    // 3. General phone patterns in text (with optional label context)
    const phoneRegex = /(?:^|[\s:;,(>])(\+?\d[\d\s().-]{6,18}\d)(?=$|[\s;,)<])/g;
    while ((m = phoneRegex.exec(text)) !== null) {
      const candidate = m[1].trim();
      const idx = m.index;

      // Reject IP addresses, dates, and alphanumeric tokens
      const before = text.slice(Math.max(0, idx - 25), idx + 1);
      const after = text.slice(idx + m[0].length, idx + m[0].length + 10);
      if (/\b(?:ip|order|model|pin|gstin|established|copyright)\b/i.test(before)) continue;
      if (/^(?:19|20)\d{2}\s*[-–—\/]\s*(?:19|20)\d{2}$/.test(candidate)) continue;
      if (/\d\.\d+\.\d+/.test(candidate)) continue;
      if (/[A-Za-z]/.test(before.slice(-1)) && !/[:\s(]/.test(before.slice(-1))) continue;
      if (/\d\/\d/.test(candidate) || /\/\d{4}/.test(after)) continue;

      const digits = candidate.replace(/\D/g, "");
      if (digits.length < 7 || digits.length > 15) continue;
      // Plain unformatted 12+ digit numbers without '+' or separators are usually IDs
      if (!candidate.startsWith("+") && !/[\s()-]/.test(candidate) && digits.length >= 11) continue;

      let explicitType = "";
      if (/\bfax\s*[:\-]?\s*$/i.test(before)) explicitType = "fax";
      else if (/\bwhatsapp\s*[:\-]?\s*$/i.test(before)) explicitType = "whatsapp";

      addCandidate(candidate, explicitType);
    }

    return results;
  }

  return {
    normalizePhoneNumber,
    classifyPhoneNumber,
    extractPhoneNumbers
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = PhoneNormalizer;
}
if (typeof self !== "undefined") {
  self.PhoneNormalizer = PhoneNormalizer;
}
if (typeof globalThis !== "undefined") {
  globalThis.PhoneNormalizer = PhoneNormalizer;
}
