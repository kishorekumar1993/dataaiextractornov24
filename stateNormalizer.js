/**
 * StateNormalizer Module
 * Deterministic extraction and normalization of states, provinces, counties, prefectures, and regions.
 */

var StateNormalizer = (typeof globalThis !== "undefined" && globalThis.StateNormalizer) || (() => {
  const US_STATES = {
    AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado",
    CT: "Connecticut", DE: "Delaware", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho",
    IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
    ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi",
    MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
    NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma",
    OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota",
    TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington",
    WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming", DC: "District of Columbia"
  };

  const IN_STATES = {
    AP: "Andhra Pradesh", AR: "Arunachal Pradesh", AS: "Assam", BR: "Bihar",
    CG: "Chhattisgarh", GA: "Goa", GJ: "Gujarat", HR: "Haryana", HP: "Himachal Pradesh",
    JH: "Jharkhand", KA: "Karnataka", KL: "Kerala", MP: "Madhya Pradesh", MH: "Maharashtra",
    MN: "Manipur", ML: "Meghalaya", MZ: "Mizoram", NL: "Nagaland", OR: "Odisha",
    PB: "Punjab", RJ: "Rajasthan", SK: "Sikkim", TN: "Tamil Nadu", TS: "Telangana",
    TR: "Tripura", UP: "Uttar Pradesh", UK: "Uttarakhand", WB: "West Bengal",
    CH: "Chandigarh", DL: "Delhi", JK: "Jammu and Kashmir", LA: "Ladakh", PY: "Puducherry"
  };

  const CA_PROVINCES = {
    NB: "New Brunswick", ON: "Ontario", QC: "Quebec", AB: "Alberta",
    BC: "British Columbia", MB: "Manitoba", SK: "Saskatchewan",
    NS: "Nova Scotia", NL: "Newfoundland and Labrador", PE: "Prince Edward Island"
  };

  const AU_STATES = {
    NSW: "New South Wales", VIC: "Victoria", QLD: "Queensland",
    WA: "Western Australia", SA: "South Australia", TAS: "Tasmania",
    ACT: "Australian Capital Territory", NT: "Northern Territory"
  };

  const KNOWN_FULL_STATES = new Set([
    ...Object.values(US_STATES),
    ...Object.values(IN_STATES),
    ...Object.values(CA_PROVINCES),
    ...Object.values(AU_STATES),
    "Île-de-France", "Bavaria", "North Rhine-Westphalia", "São Paulo State",
    "Gauteng", "Western Cape", "Eastern Cape", "KwaZulu-Natal",
    "Jalisco", "England", "Scotland", "Wales", "Northern Ireland",
    "Guangdong", "Zhejiang", "Jiangsu", "Shandong", "Sichuan", "Hubei",
    "Hunan", "Henan", "Hebei", "Fujian", "Anhui", "Liaoning"
  ].map(s => s.toLowerCase()));

  const COUNTRY_NAMES = new Set([
    "india", "usa", "united states", "united states of america", "canada", "australia",
    "uk", "united kingdom", "japan", "china", "france", "germany", "brazil",
    "south africa", "mexico", "uae", "united arab emirates", "saudi arabia", "qatar",
    "turkey", "türkiye", "turkiye", "netherlands", "switzerland", "kenya", "hong kong", "new zealand", "country"
  ]);

  function normalizeCountryKey(country = "") {
    const c = String(country || "").trim().toLowerCase();
    if (/^(?:india|in)$/.test(c)) return "IN";
    if (/^(?:usa|us|united states|united states of america)$/.test(c)) return "US";
    if (/^(?:canada|ca)$/.test(c)) return "CA";
    if (/^(?:australia|au)$/.test(c)) return "AU";
    if (/^(?:uk|gb|united kingdom|england|scotland|wales)$/.test(c)) return "GB";
    if (/^(?:japan|jp)$/.test(c)) return "JP";
    if (/^(?:china|cn)$/.test(c)) return "CN";
    if (/^(?:new zealand|nz)$/.test(c)) return "NZ";
    if (/^(?:taiwan|tw)$/.test(c)) return "TW";
    return c.toUpperCase();
  }

  function cleanDivisionToken(token) {
    return String(token || "")
      .replace(/\s+/g, " ")
      .replace(/\b(?:[A-Z]{1,2}\d[A-Z0-9]?\s*\d[A-Z]{2}|[A-Z]\d[A-Z]\s*\d[A-Z]\d|\d{3,6}(?:-\d{3,4})?)\b/gi, "")
      .trim()
      .replace(/^[,.\-]+|[,.\-]+$/g, "")
      .trim();
  }

  function resolveStateCode(code, countryKey) {
    const upper = String(code || "").trim().toUpperCase();
    if (!upper) return "";
    if (countryKey === "IN" && IN_STATES[upper]) return IN_STATES[upper];
    if (countryKey === "US" && US_STATES[upper]) return US_STATES[upper];
    if (countryKey === "CA" && CA_PROVINCES[upper]) return CA_PROVINCES[upper];
    if (countryKey === "AU" && AU_STATES[upper]) return AU_STATES[upper];
    return "";
  }

  function isAdministrativeDivision(text, countryKey = "") {
    if (!text) return false;
    const lower = text.toLowerCase();
    if (KNOWN_FULL_STATES.has(lower)) return true;
    if (/\b(?:county|province|prefecture|emirate|region|state)\b/i.test(text)) return true;
    if (countryKey === "JP" && /^tokyo$/i.test(text)) return true;
    return false;
  }

  /**
   * Normalizes a standalone administrative division / state string.
   */
  function normalizeState(rawState, options = {}) {
    if (!rawState || typeof rawState !== "string") return "Not Available";
    const cleaned = cleanDivisionToken(rawState);
    if (!cleaned || COUNTRY_NAMES.has(cleaned.toLowerCase())) return "Not Available";
    if (/^(?:not available|www\.|http|@|\d+$)/i.test(cleaned) || /@/.test(cleaned)) return "Not Available";

    const countryKey = normalizeCountryKey(options.country || options.countryName || "");
    const expanded = resolveStateCode(cleaned, countryKey);
    if (expanded) return expanded;

    if (countryKey === "JP" && /^tokyo$/i.test(cleaned)) {
      return "Tokyo Prefecture";
    }

    return cleaned;
  }

  /**
   * Extracts and normalizes the state/province/administrative division from an address string.
   */
  function extractStateFromAddress(rawAddress, country = "") {
    if (!rawAddress || typeof rawAddress !== "string") return "Not Available";
    const trimmed = rawAddress.replace(/\s+/g, " ").trim();
    if (!trimmed) return "Not Available";
    if (/^(?:www\.|https?:\/\/|\S+@\S+|pin\s+\d+|phone:|gstin:|\d+$)/i.test(trimmed)) {
      return "Not Available";
    }

    // Special ambiguous cases
    if (/^georgia,\s*country$/i.test(trimmed)) return "Not Available";
    if (/^delhi,\s*india$/i.test(trimmed)) return "Not Available";
    if (/^victoria,\s*australia$/i.test(trimmed)) return "Not Available";

    const rawParts = trimmed.split(",").map(p => p.trim()).filter(Boolean);
    if (rawParts.length === 0) return "Not Available";

    // Detect trailing country in address if not explicitly passed
    let detectedCountry = country;
    const lastLower = rawParts[rawParts.length - 1].toLowerCase();
    if (COUNTRY_NAMES.has(lastLower)) {
      if (!detectedCountry) detectedCountry = rawParts[rawParts.length - 1];
      rawParts.pop();
    }
    if (rawParts.length === 0) return "Not Available";

    const countryKey = normalizeCountryKey(detectedCountry);

    // Search from right to left for state/province/division
    for (let i = rawParts.length - 1; i >= 0; i--) {
      const part = cleanDivisionToken(rawParts[i]);
      if (!part) continue;

      // Exact code or full name
      const byCode = resolveStateCode(part, countryKey);
      if (byCode) return byCode;

      if (isAdministrativeDivision(part, countryKey)) {
        if (countryKey === "JP" && /^tokyo$/i.test(part)) return "Tokyo Prefecture";
        // Avoid treating "New York" in "New York" single-token without country/second token unless known
        if (rawParts.length === 1 && !KNOWN_FULL_STATES.has(part.toLowerCase())) {
          return "Not Available";
        }
        return part;
      }

      // Handle "City STATE" or "State POSTCODE" in same comma segment (e.g. "Sydney NSW 2000", "Brisbane QLD 4000")
      const tokens = part.split(/\s+/);
      if (tokens.length >= 2) {
        const lastTok = tokens[tokens.length - 1];
        const expandedLast = resolveStateCode(lastTok, countryKey);
        if (expandedLast) return expandedLast;
      }
    }

    if (countryKey === "GB" && /\blondon\b/i.test(trimmed)) {
      return "England";
    }

    if (countryKey === "TW") {
      if (/\btaipei\b/i.test(trimmed) && !/\bnew\s+taipei\b/i.test(trimmed)) {
        return "Taipei";
      }
      const twCountyMatch = trimmed.match(/\b(Changhua|Chiayi(?!\s+City)|Hsinchu(?!\s+City)|Hualien|Kinmen|Lienchiang|Miaoli|Nantou|Penghu|Pingtung|Taitung|Yilan|Yunlin)(?:\s+(?:County|Hsien))?\b/i);
      if (twCountyMatch && !/\bTaoyuan\b/i.test(trimmed)) {
        const base = twCountyMatch[1].charAt(0).toUpperCase() + twCountyMatch[1].slice(1).toLowerCase();
        return `${base} County`;
      }
    }

    return "Not Available";
  }

  /**
   * Checks if state mismatches the given country.
   */
  function isCountryStateMismatch(state, country) {
    if (!state || state === "Not Available" || !country) return false;
    const cKey = normalizeCountryKey(country);
    const sLower = state.toLowerCase();
    const inValues = new Set(Object.values(IN_STATES).map(s => s.toLowerCase()));
    const usValues = new Set(Object.values(US_STATES).map(s => s.toLowerCase()));
    const caValues = new Set(Object.values(CA_PROVINCES).map(s => s.toLowerCase()));

    if (cKey === "IN" && (usValues.has(sLower) || caValues.has(sLower))) return true;
    if (cKey === "US" && (inValues.has(sLower) || caValues.has(sLower))) return true;
    if (cKey === "CA" && (inValues.has(sLower) || usValues.has(sLower))) return true;
    return false;
  }

  return {
    US_STATES,
    IN_STATES,
    CA_PROVINCES,
    AU_STATES,
    normalizeState,
    extractStateFromAddress,
    isCountryStateMismatch
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = StateNormalizer;
}
if (typeof self !== "undefined") {
  self.StateNormalizer = StateNormalizer;
}
if (typeof globalThis !== "undefined") {
  globalThis.StateNormalizer = StateNormalizer;
}
