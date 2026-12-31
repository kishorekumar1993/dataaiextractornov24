/**
 * CityNormalizer Module
 * Deterministic extraction and normalization of city names from addresses.
 */

var StateNormalizerRef = (typeof require !== "undefined")
  ? (() => { try { return require("./stateNormalizer.js"); } catch { return null; } })()
  : (typeof globalThis !== "undefined" ? globalThis.StateNormalizer : null);

var CityNormalizer = (typeof globalThis !== "undefined" && globalThis.CityNormalizer) || (() => {
  const NON_ADDRESS_RE = /^(?:not available|www\.|https?:\/\/|\S+@\S+|pin\s+\d+|phone:|gstin:|\d+$)/i;
  const COMPANY_SUFFIX_RE = /\b(?:pvt\.?\s*ltd\.?|pte\.?\s*ltd\.?|pty\.?\s*ltd\.?|private\s+limited|limited|ltd\.?|inc\.?|incorporated|corp\.?|llc|llp|gmbh)\b/i;
  const STREET_ONLY_RE = /^\d+[A-Za-z]?(?:-\d+)?\s+[A-Za-z0-9.'’\s-]+\s+(?:Street|St|Road|Rd|Avenue|Ave|Boulevard|Blvd|Drive|Dr|Lane|Ln|Court|Ct|Place|Pl|Parkway|Pkwy|Highway|Hwy|Way)\.?\s*$/i;

  const COUNTRY_NAMES = new Set([
    "india", "usa", "united states", "united states of america", "canada", "australia",
    "uk", "united kingdom", "japan", "china", "france", "germany", "brazil",
    "south africa", "mexico", "uae", "united arab emirates", "saudi arabia", "qatar",
    "turkey", "türkiye", "turkiye", "netherlands", "switzerland", "kenya", "hong kong", "new zealand", "country"
  ]);

  function cleanCityToken(token) {
    return String(token || "")
      .replace(/\s+/g, " ")
      .replace(/\b(?:[A-Z]{1,2}\d[A-Z0-9]?\s*\d[A-Z]{2}|[A-Z]\d[A-Z]\s*\d[A-Z]\d|\d{3,6}(?:-\d{3,4})?)\b/gi, "")
      .trim()
      .replace(/^[,.\-]+|[,.\-]+$/g, "")
      .trim();
  }

  /**
   * Normalizes a standalone city name string.
   */
  function normalizeCity(rawCity) {
    if (!rawCity || typeof rawCity !== "string") return "Not Available";
    const cleaned = cleanCityToken(rawCity);
    if (!cleaned || NON_ADDRESS_RE.test(cleaned) || /@/.test(cleaned)) return "Not Available";
    if (COMPANY_SUFFIX_RE.test(cleaned) || COUNTRY_NAMES.has(cleaned.toLowerCase())) return "Not Available";
    return cleaned;
  }

  /**
   * Extracts and normalizes the city from a full or partial address string.
   */
  function extractCityFromAddress(rawAddress, country = "") {
    if (!rawAddress || typeof rawAddress !== "string") return "Not Available";
    const trimmed = rawAddress.replace(/\s+/g, " ").trim();
    if (!trimmed || NON_ADDRESS_RE.test(trimmed) || /@/.test(trimmed)) return "Not Available";
    if (COMPANY_SUFFIX_RE.test(trimmed)) return "Not Available";
    if (COUNTRY_NAMES.has(trimmed.toLowerCase())) return "Not Available";
    if (STREET_ONLY_RE.test(trimmed)) return "Not Available";

    // Special ambiguous / metropolis cases
    if (/^georgia,\s*(?:usa|country)$/i.test(trimmed)) return "Not Available";
    if (/^victoria,\s*australia$/i.test(trimmed)) return "Victoria";
    if (/^delhi,\s*india$/i.test(trimmed)) return "Delhi";
    if (/\btokyo\b/i.test(trimmed) && /\bjapan\b/i.test(trimmed) && !/\btokyo\s+prefecture\b/i.test(trimmed)) {
      return "Tokyo";
    }

    const parts = trimmed.split(",").map(p => p.trim()).filter(Boolean);
    if (parts.length === 0) return "Not Available";

    let detectedCountry = country;
    if (COUNTRY_NAMES.has(parts[parts.length - 1].toLowerCase())) {
      if (!detectedCountry) detectedCountry = parts[parts.length - 1];
      parts.pop();
    }
    if (parts.length === 0) return "Not Available";

    // If single remaining part and it's a known state (e.g. "Tamil Nadu"), it's a state, not a city
    if (parts.length === 1 && StateNormalizerRef) {
      const singleClean = cleanCityToken(parts[0]);
      const st = StateNormalizerRef.extractStateFromAddress(rawAddress, detectedCountry);
      if (st !== "Not Available" && st.toLowerCase() === singleClean.toLowerCase()) {
        return "Not Available";
      }
      // Also handle "Sydney NSW 2000" or "London SW1A 2AA" or "Brisbane QLD 4000"
      const words = singleClean.split(/\s+/);
      if (words.length >= 2) {
        const lastWord = words[words.length - 1];
        const maybeState = StateNormalizerRef.normalizeState(lastWord, { country: detectedCountry });
        if (maybeState !== "Not Available" && maybeState.toLowerCase() !== lastWord.toLowerCase()) {
          return words.slice(0, -1).join(" ");
        }
      }
      return singleClean || "Not Available";
    }

    // Multiple parts: find state part index (from right) and take the part immediately before it (or last non-state part)
    const extractedState = StateNormalizerRef
      ? StateNormalizerRef.extractStateFromAddress(rawAddress, detectedCountry)
      : "Not Available";

    for (let i = parts.length - 1; i >= 0; i--) {
      let candidate = cleanCityToken(parts[i]);
      if (!candidate) continue;

      // Handle "Sydney NSW 2000" / "Brisbane QLD 4000" in last part
      const words = candidate.split(/\s+/);
      if (words.length >= 2 && StateNormalizerRef) {
        const lastWord = words[words.length - 1];
        const exp = StateNormalizerRef.normalizeState(lastWord, { country: detectedCountry });
        if (exp !== "Not Available" && exp.toLowerCase() !== lastWord.toLowerCase()) {
          return words.slice(0, -1).join(" ");
        }
      }

      if (extractedState !== "Not Available") {
        const normCand = StateNormalizerRef.normalizeState(candidate, { country: detectedCountry });
        const isLastSegment = i === parts.length - 1;
        if (isLastSegment && (candidate.toLowerCase() === extractedState.toLowerCase() ||
            normCand.toLowerCase() === extractedState.toLowerCase())) {
          if (i > 0) continue;
        }
      }

      // Skip street-looking segments if there is a better candidate, unless it's the only non-state part
      if (STREET_ONLY_RE.test(candidate) && i > 0) continue;
      return candidate;
    }

    return "Not Available";
  }

  /**
   * Builds a QC location validation object matching the extension's expected output structure.
   */
  function validateLocationQC({ company_name = "", country = "", address = "", conflictingAddresses = false } = {}) {
    const city = extractCityFromAddress(address, country);
    const state = StateNormalizerRef ? StateNormalizerRef.extractStateFromAddress(address, country) : "Not Available";
    const validation_errors = [];

    if (city === "Not Available") {
      validation_errors.push("City not available in the verified source");
    }
    if (state === "Not Available") {
      validation_errors.push("State not available in the verified source");
    }
    if (StateNormalizerRef && StateNormalizerRef.isCountryStateMismatch(state, country)) {
      validation_errors.push("Country and state mismatch");
    }
    if (conflictingAddresses) {
      validation_errors.push("Conflicting official addresses found");
    }

    return {
      company_name,
      country,
      city,
      state,
      address,
      qc_status: validation_errors.length === 0 ? "Passed" : "Manual Review",
      validation_errors
    };
  }

  return {
    normalizeCity,
    extractCityFromAddress,
    validateLocationQC
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = CityNormalizer;
}
if (typeof self !== "undefined") {
  self.CityNormalizer = CityNormalizer;
}
if (typeof globalThis !== "undefined") {
  globalThis.CityNormalizer = CityNormalizer;
}
