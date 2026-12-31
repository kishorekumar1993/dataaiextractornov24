// Universal Address Normalizer Module
// Supports contextual abbreviation expansion, Title Case normalization,
// unit/directional/number preservation, and uncertainty preservation without hallucination.

const AddressNormalizer = (() => {
  // Directional abbreviations (contextually expanded when not part of an alphanumeric code)
  const DIRECTIONALS = {
    "n": "North",
    "s": "South",
    "e": "East",
    "w": "West",
    "ne": "Northeast",
    "nw": "Northwest",
    "se": "Southeast",
    "sw": "Southwest"
  };

  // Thoroughfare abbreviations (contextually expanded in street position)
  const THOROUGHFARES = {
    "rd": "Road",
    "st": "Street",
    "ave": "Avenue", "av": "Avenue",
    "blvd": "Boulevard", "bvd": "Boulevard",
    "dr": "Drive",
    "ln": "Lane",
    "marg": "Marg",
    "gali": "Gali",
    "ct": "Court",
    "pl": "Place",
    "cir": "Circle",
    "cct": "Circuit",
    "pkwy": "Parkway", "pky": "Parkway",
    "hwy": "Highway",
    "ter": "Terrace", "terr": "Terrace", "tce": "Terrace",
    "sq": "Square",
    "expy": "Expressway", "exp": "Expressway",
    "cres": "Crescent",
    "cl": "Close",
    "esp": "Esplanade",
    "pde": "Parade",
    "aly": "Alley",
    "brg": "Bridge",
    "rdg": "Ridge",
    "tpke": "Turnpike", "tpk": "Turnpike",
    "fwy": "Freeway",
    "trl": "Trail",
    "ext": "Extension",
    "jct": "Junction",
    "xing": "Crossing",
    "wy": "Way",
    "hts": "Heights",
    "vly": "Valley",
    "gdns": "Gardens",
    "grv": "Grove", "gve": "Grove",
    "mdw": "Meadow", "mdws": "Meadows",
    "byp": "Bypass",
    "cswy": "Causeway",
    "jl": "Jalan", "jln": "Jalan"
  };

  // Unit, Division & Building abbreviations
  const UNITS = {
    "ste": "Suite",
    "apt": "Apartment",
    "rm": "Room",
    "fl": "Floor", "flr": "Floor",
    "bldg": "Building",
    "blk": "Block",
    "sec": "Section",
    "dist": "District",
    "ind": "Industrial",
    "indl": "Industrial",
    "plz": "Plaza",
    "ctr": "Center", "ctre": "Centre",
    "no": "Number",
    "plot": "Plot",
    "vil": "Village",
    "twp": "Township",
    "subdist": "Subdistrict",
    "dept": "Department",
    "div": "Division",
    "opp": "Opposite",
    "nr": "Near",
    "mkt": "Market",
    "stn": "Station",
    "twr": "Tower", "twrs": "Towers",
    "cplx": "Complex",
    "est": "Estate",
    "cnty": "County",
    "prov": "Province",
    "pref": "Prefecture",
    "intl": "International",
    "natl": "National",
    "mfg": "Manufacturing"
  };

  // Roman numerals that should stay uppercase
  const ROMAN_NUMERALS = new Set(["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]);

  // Uncertain / Ambiguous abbreviations that MUST be preserved as-is without guessing
  const UNCERTAIN_PRESERVE = new Set([
    "apo", "fpo", "dpo", "hq", "n/a", "co", "corp", "inc", "ltd", "llc", "llp", "gmbh", "plc",
    "midc", "sez", "gst", "cin"
  ]);

  const INDIAN_STATES = {
    AP: "Andhra Pradesh", AR: "Arunachal Pradesh", AS: "Assam", BR: "Bihar",
    CG: "Chhattisgarh", CT: "Chhattisgarh", GA: "Goa", GJ: "Gujarat",
    HR: "Haryana", HP: "Himachal Pradesh", JH: "Jharkhand", KA: "Karnataka",
    KL: "Kerala", MP: "Madhya Pradesh", MH: "Maharashtra", MN: "Manipur",
    ML: "Meghalaya", MZ: "Mizoram", NL: "Nagaland", OR: "Odisha",
    PB: "Punjab", RJ: "Rajasthan", SK: "Sikkim", TN: "Tamil Nadu",
    TS: "Telangana", TR: "Tripura", UP: "Uttar Pradesh", UK: "Uttarakhand",
    UA: "Uttarakhand", WB: "West Bengal",
    AN: "Andaman and Nicobar Islands", CH: "Chandigarh",
    DH: "Dadra And Nagar Haveli And Daman And Diu", DD: "Daman And Diu",
    DL: "Delhi", JK: "Jammu And Kashmir", LA: "Ladakh",
    LD: "Lakshadweep", PY: "Puducherry"
  };

  /**
   * Applies proper Title Case to an alphanumeric token while respecting
   * building numbers, unit IDs, Roman numerals, and acronyms.
   */
  function titleCaseToken(token, opts = {}) {
    if (!token) return "";

    // If token is a Roman numeral (e.g. "I", "II", "III"), keep uppercase
    if (ROMAN_NUMERALS.has(token.toUpperCase())) {
      return token.toUpperCase();
    }

    // If token is an uncertain/reserved acronym (including dotted forms like M.I.D.C.), preserve standard casing
    const tokenNoDots = token.replace(/\./g, "");
    if (UNCERTAIN_PRESERVE.has(token.toLowerCase()) || UNCERTAIN_PRESERVE.has(tokenNoDots.toLowerCase())) {
      return token.toUpperCase();
    }
    // Preserve uppercase dotted acronyms (e.g. "S.E.Z.", "A.P.M.C.")
    if (/^[A-Z](?:\.[A-Z])+\.?$/.test(token)) {
      return token.toUpperCase();
    }

    // If token is a number directly attached to "Floor" (e.g. "3Floor", "1Floor", "7/Floor")
    const floorMatch = token.match(/^(\d+\/?)(floor)$/i);
    if (floorMatch) {
      return floorMatch[1] + "Floor";
    }

    // If token contains slash (e.g. "A3/A4", "12/14")
    if (token.includes("/")) {
      return token.split("/").map(p => titleCaseToken(p)).join("/");
    }

    // If token contains hyphen (e.g. "B-14", "VC-2", "Sector-3")
    if (token.includes("-")) {
      const parts = token.split("-");
      // Check if it's alphanumeric code like B-14, VC-2, or Phase-I
      return parts.map((p, idx) => {
        if (/^[a-zA-Z]$/.test(p)) return p.toUpperCase();
        if (ROMAN_NUMERALS.has(p.toUpperCase())) return p.toUpperCase();
        if (/^\d+$/.test(p)) return p;
        if (/^\d+(?:st|nd|rd|th)$/i.test(p)) return p.replace(/[a-zA-Z]+$/, s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase());
        if (/^\d+[A-Za-z]+$/.test(p)) return p.toUpperCase();
        if (/^[A-Z0-9]+$/.test(p) && p.length <= 4) return p.toUpperCase();
        return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
      }).join("-");
    }

    // Ordinals (e.g. "1st" -> "1St", "2nd" -> "2Nd", "3rd" -> "3Rd", "4th" -> "4Th", "87th" -> "87Th")
    if (/^\d+(?:st|nd|rd|th)$/i.test(token)) {
      return token.replace(/[a-zA-Z]+$/, s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase());
    }

    // Alphanumeric house/unit numbers starting with digits (e.g. "125A", "12B", "100AB")
    if (/^\d+[A-Za-z]+$/.test(token)) {
      return token.toUpperCase();
    }

    // UK postal code components: outward codes (e.g. "NR6", "SW1A", "EC1A") and inward codes (e.g. "6NN", "1AA"), excluding ordinals (1st, 2nd, 3rd, 4th)
    if ((/^[A-Za-z]{1,2}\d[A-Za-z0-9]?$/i.test(token) || /^\d[A-Za-z]{2}$/i.test(token)) && !/^\d+(?:st|nd|rd|th)$/i.test(token)) {
      return token.toUpperCase();
    }

    // If alphanumeric starting with letter(s) and containing digits (e.g. "N173", "W21640", "unit8" -> "Unit8", "a1b" -> "A1b")
    if (/^[A-Za-z]+\d+[A-Za-z0-9]*$/.test(token)) {
      return token.charAt(0).toUpperCase() + token.slice(1);
    }
    if (/^#[A-Za-z0-9]+$/.test(token)) {
      return token.toUpperCase();
    }

    // Pure numbers
    if (/^\d+$/.test(token)) {
      return token;
    }

    // Apostrophe names (e.g. O'Connor -> O'Connor, D'Angelo -> D'Angelo, while Lamb's -> Lamb's)
    const aposMatch = token.match(/^([A-Za-zÀ-ÖØ-öø-ÿ]+)(['’])([A-Za-zÀ-ÖØ-öø-ÿ]+)$/);
    if (aposMatch) {
      const first = aposMatch[1].charAt(0).toUpperCase() + aposMatch[1].slice(1).toLowerCase();
      const sep = aposMatch[2];
      const rest = aposMatch[3];
      const restCased = rest.length === 1
        ? rest.toLowerCase()
        : rest.charAt(0).toUpperCase() + rest.slice(1).toLowerCase();
      return first + sep + restCased;
    }

    // Preserve 2-4 letter all-uppercase consonant-only acronyms (e.g. "BPW", "KCC", "DHL", "BMW", "CNC")
    if (/^[B-DF-HJ-NP-TV-XZ]{2,4}$/.test(token)) {
      return token;
    }

    // Preserve 2-3 letter uppercase acronyms (e.g. BPW, KCC, IBM) when the source address is mixed-case
    if (opts.preserveAcronym && /^[A-Z]{2,3}$/.test(token) && !/^(?:THE|AND|FOR|OLD|NEW|TOP|BOX|LOT|WAY|ONE|TWO|SIX|TEN|AIR|SEA|BAY|RED|BIG|LOW|SUN|OAK|ELM|ASH|FIR)$/.test(token)) {
      return token;
    }

    // Standard word title casing
    return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
  }

  /**
   * Intelligently normalizes an address string:
   * 1. Preserves street numbers, unit numbers, directional identifiers, and meaning.
   * 2. Contextually expands abbreviations:
   *    - P.O. Box -> Post Office Box, P.O. -> Post Office
   *    - Kb / K.B. -> Kotak Berkunci (or Kota Bharu / Kabupaten contextually)
   *    - Rd -> Road, St -> Street, Ste -> Suite, F/Fl -> Floor
   * 3. Preserves uncertain or ambiguous abbreviations as-is.
   * 4. Applies proper Title Case.
   * 5. Never invents missing address information.
   * 6. Preserves existing commas and punctuation while cleaning trailing clutter.
   */
  function normalizeAddress(rawAddress, options = {}) {
    if (!rawAddress || typeof rawAddress !== "string") {
      return rawAddress || "";
    }

    let addr = rawAddress.trim();
    if (!addr) {
      return "";
    }
    if (addr.toLowerCase() === "not available") {
      return "Not Available";
    }

    // Decode HTML entities
    addr = addr.replace(/&nbsp;/gi, " ")
               .replace(/&amp;/gi, "&")
               .replace(/&lt;/gi, "<")
               .replace(/&gt;/gi, ">")
               .replace(/&quot;/gi, '"')
               .replace(/&apos;|&#39;|&#8217;|&#8216;|&rsquo;|&lsquo;/gi, "'")
               .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/gi, '"')
               .replace(/&#8211;|&ndash;/gi, "-")
               .replace(/&#8212;|&mdash;/gi, "—")
               .replace(/&copy;/gi, "©")
               .replace(/&reg;/gi, "®")
               .replace(/&trade;/gi, "™")
               .replace(/&bull;/gi, "•")
               .replace(/&middot;/gi, "·")
               .replace(/&hellip;/gi, "...")
               .replace(/&#(\d+);/g, (m, dec) => String.fromCharCode(dec))
               .replace(/&#x([0-9a-f]+);/gi, (m, hex) => String.fromCharCode(parseInt(hex, 16)))
               .replace(/\\u([0-9a-f]{4})/gi, (m, hex) => {
                 const code = parseInt(hex, 16);
                 return (code >= 0x20 && code <= 0x7e) || code >= 0xa0 ? String.fromCharCode(code) : " ";
               });

    const hasLowerCase = /[a-z]/.test(addr);
    // Clean multiple spaces and preserve newlines as spaces (NEVER insert artificial commas for newlines)
    addr = addr.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    addr = addr.replace(/,\s*\n/g, ", ").replace(/\n+/g, " ");
    addr = addr.replace(/[ \t]+/g, " ").trim();

    // Strip trailing map/directions UI link noise (e.g. "View On Google Maps", "Get Directions", "View Larger Map")
    addr = addr.replace(/(?:[,|•\-–—\s]+(?:\b(?:get\s+directions|directions|view\s+(?:on\s+|in\s+|ontario\s+)?google\s+maps?|open\s+in\s+google\s+maps?|see\s+on\s+google\s+maps?|find\s+us\s+on\s+google\s+maps?|view\s+larger\s+map|view\s+map|see\s+map|show\s+map|show\s+on\s+map|map\s*&\s*directions|google\s+maps?)|[|•]\s*map)\b.*$)$/i, "").trim();

    // Expand Indian state/union-territory codes only in an Indian address context.
    if (/^india$/i.test(String(options.countryName || "").trim()) || /\b(?:india|republic of india|bharat)\b/i.test(addr)) {
      const codes = Object.keys(INDIAN_STATES).join("|");
      addr = addr.replace(new RegExp(`\\b(${codes})\\b(?=\\s*(?:,|$|\\d{3}\\s?\\d{3}\\b))`, "gi"), (full, code) => {
        return INDIAN_STATES[code.toUpperCase()] || full;
      });
    }

    // 1. Clean Chinese 號 character on building numbers (e.g. "No. 2號" -> "Number 2", "No.2號" -> "Number2", "2號" -> "2")
    addr = addr.replace(/\bNo\.(\s*)(\d+)號/gi, (_, sp, d) => `Number${sp}${d}`);
    addr = addr.replace(/(\d+)號/g, "$1");

    // 2. Expand No: / No. / No preserving exact colon and spacing before digits (e.g. "No:28" -> "Number:28", "No: 18" -> "Number: 18", "No.1" -> "Number1", "No. 1" -> "Number 1", "No.472" -> "Number472")
    addr = addr.replace(/\b(?:no\.?:)(\s*)(\d+)/gi, (_, sp, d) => `Number:${sp ? " " : ""}${d}`);
    addr = addr.replace(/\b(?:no\.|no)(\s*)(\d+)/gi, (_, sp, d) => `Number${sp ? " " : ""}${d}`);
    addr = addr.replace(/\bno\.(?=\s|$)/gi, "Number");

    // 3. Strip leading company name prefix if followed by address elements (e.g. "Lamb's Signs Ltd, Unit B3..."),
    //    never stripping address prefixes like "Plot Number 1716, Gujarat Industrial Development Corporation, ..."
    if (!/^(?:plot|unit|suite|ste\.?|building|bldg\.?|block|blk\.?|floor|fl\.?|number|no\.?|lot|phase|sector|sec\.?|room|rm\.?|p\.?\s*o\.?|post\s+office)\b/i.test(addr) &&
        !/\bindustrial\s+development\s+corporation\b/i.test(addr.split(",")[0] + "," + (addr.split(",")[1] || ""))) {
      addr = addr.replace(/^[a-zA-Z0-9\s.,'’&-]+?\b(?:ltd|limited|inc|incorporated|corp|corporation|llc|llp|gmbh|pvt\s+ltd|pte\s+ltd)\b\s*,\s*/i, "");
    }

    // 4. Remove trailing company registration names and CJK characters
    // (CJK characters are removed by design; the portal accepts English-only addresses)
    addr = addr.replace(/\/[a-zA-Z0-9\s.,&\-]+(?:Co\.|Ltd\.|Inc\.|Corp\.|Limited|Company)[^,]*$/i, "").trim();

    // Expand G.I.D.C. / GIDC in Indian addresses (after leading company-name stripping so "Corporation," is not stripped)
    if (/^india$/i.test(String(options.countryName || "").trim()) || /\b(?:india|republic of india|bharat|gujarat|ahmedabad|surat|vadodara|rajkot|ankleshwar|vapi|bharuch|bhavnagar|jamnagar|gandhinagar)\b/i.test(addr)) {
      addr = addr.replace(/\bG\.?\s*I\.?\s*D\.?\s*C\.?(?=\s*(?:,|$|\b(?:Phase|Estate|Industrial|Area|Zone|Sector|Plot|Road|Rd)\b))/gi, "Gujarat Industrial Development Corporation");
    }
    addr = addr.replace(/[\u4e00-\u9fa5]+/g, " ").replace(/\s+/g, " ").trim();

    // 5. Remove UK postcodes (e.g. NR6 6NN, SW1A 1AA, MK45 4RP)
    addr = addr.replace(/(?:,\s*|\s+)\b[a-zA-Z]{1,2}\d[a-zA-Z0-9]?\s*\d[a-zA-Z]{2}\b/gi, "");
    // Canadian postcodes (e.g. M5V 2T6)
    addr = addr.replace(/(?:,\s*|\s+)\b[A-Z]\d[A-Z]\s*\d[A-Z]\d\b/gi, "");
    // Dutch postcodes (e.g. 1012 JS)
    addr = addr.replace(/(?:,\s*|\s+)\b\d{4}\s*[A-Z]{2}\b/gi, "");
    // Hyphenated postal codes attached to city/locality (e.g. Ghaziabad-201010 or Delhi - 110091)
    // Require a letter before the hyphen so numeric ranges/IDs like 12345-67890 or 1-23456 are preserved
    addr = addr.replace(/([a-z])\s*-\s*\d{5,6}\b/g, "$1");
    // Labeled postal codes (e.g. PIN: 201010, ZIP: 90210)
    addr = addr.replace(/(?:,\s*|\s+)\b(?:postal\s+code|postcode|zip\s*code|zip|pincode|pin)\s*:?\s*\b\d{5,6}\b/gi, "");
    // Expand dotted Australian N.S.W. -> New South Wales and strip 4-digit postcode immediately following Australian state
    addr = addr.replace(/\bn\.\s*s\.\s*w\.?/gi, "New South Wales");
    addr = addr.replace(/\b(New South Wales|Victoria|Queensland|Western Australia|South Australia|Tasmania|Australian Capital Territory|Northern Territory|NSW|VIC|QLD|WA|SA|TAS|ACT|NT)\s+\d{4}\b/gi, "$1");
    // Strip bracketed trailing country (e.g. "– [India]" -> ", India") before country/postal removal
    addr = addr.replace(/(?:,\s*|\s*[-–—]\s*|\s+)\[\s*([A-Za-z\s]+)\s*\]\s*$/i, ", $1");
    // Postal code at end of string or preceding a country name (protecting units/boxes/suites/numbers/roads/blocks)
    const protectedNumPrefix = /^(?:box|suite|ste|number|no|kb|room|rm|apt|unit|building|bldg|sector|section|sec|phase|block|blk|house|fl|floor|lot|plot|pt|ptd|hsd|hsm|highway|hwy|route|rte|km|kilometer|mile|north|south|east|west|northeast|northwest|southeast|southwest|n|s|e|w)$/i;
    if (/^india$/i.test(String(options.countryName || "").trim()) || /\b(?:india|republic of india|bharat)\b/i.test(addr)) {
      addr = addr.replace(/([A-Za-z.]+)(?:\s*[-–—]\s*|\s+)\b(\d{3}\s\d{3}|\d{6})\b(?=\s*(?:,|$|[A-Za-z]))/g, (full, word) => {
        if (word && protectedNumPrefix.test(word)) return full;
        return word;
      });
    }
    addr = addr.replace(/([A-Za-z.]+)?(?:,\s*|\s+)\b(\d{5,6})(?:-\d{4})?\b(?=\s*(?:,|$|\b(?:india|usa|united states|taiwan|malaysia|singapore|china|australia|canada)\b))/gi, (full, word) => {
      if (word && protectedNumPrefix.test(word)) return full;
      return word || "";
    });
    // Leading detached postal code (e.g. "413, Taichung City...") — only strip when followed by a Taiwan/city/district/county name, never a street address like "123, Anna Salai"
    addr = addr.replace(/^\b\d{3,6}\b,\s*(?=(?:taichung|taipei|kaohsiung|tainan|taoyuan|hsinchu|keelung|chiayi|changhua|miaoli|nantou|yunlin|pingtung|yilan|hualien|taitung|penghu|city|district|county)\b)/i, "");
    // Trailing 5-digit US zip with optional 4-digit extension at end of string (or 3-5 digit Taiwan postal code when Taiwan context applies)
    addr = addr.replace(/([A-Za-z.]+)?(?:,\s*|\s+)\b(\d{5})(?:-\d{4})?\s*$/, (full, word) => {
      if (word && protectedNumPrefix.test(word)) return full;
      return word || "";
    });

    // 6. Remove country names at the end of the address (Georgia and Singapore are intentionally preserved; Western/South Australia protected via marker)
    const hadTaiwanCountry = /\btaiwan\b/i.test(String(options.countryName || "")) || /\btaiwan(?:\s*,?\s*\(?\s*r\.?o\.?c\.?\s*\)?)?\s*$/i.test(addr);
    addr = addr.replace(/(?:,\s*|\s+)\bTaiwan\s*,?\s*\(?\s*R\.?O\.?C\.?\s*\)?\s*$/i, "");
    addr = addr.replace(/(?:,\s*|\s+)\(?\s*R\.?O\.?C\.?\s*\)?\s*$/i, "");
    addr = addr.replace(/\b(Western|South)\s+Australia\b/gi, "$1 \u0000Australia\u0000");
    addr = addr.replace(/(?:,\s*|\s+)\b(?:Afghanistan|Albania|Algeria|Andorra|Angola|Argentina|Armenia|Australia|Austria|Azerbaijan|Bahamas|Bahrain|Bangladesh|Barbados|Belarus|Belgium|Belize|Benin|Bhutan|Bolivia|Bosnia|Botswana|Brazil|Brunei|Bulgaria|Burkina Faso|Burundi|Cambodia|Cameroon|Canada|Cape Verde|Central African Republic|Chad|Chile|China|Colombia|Comoros|Congo|Costa Rica|Croatia|Cuba|Cyprus|Czech Republic|Denmark|Djibouti|Dominica|Dominican Republic|East Timor|Ecuador|Egypt|El Salvador|Equatorial Guinea|Eritrea|Estonia|Ethiopia|Fiji|Finland|France|Gabon|Gambia|Germany|Ghana|Greece|Grenada|Guatemala|Guinea|Guyana|Haiti|Honduras|Hungary|Iceland|India|Indonesia|Iran|Iraq|Ireland|Israel|Italy|Ivory Coast|Jamaica|Japan|Jordan|Kazakhstan|Kenya|Kiribati|Kuwait|Kyrgyzstan|Laos|Latvia|Lebanon|Lesotho|Liberia|Libya|Liechtenstein|Lithuania|Luxembourg|Macedonia|Madagascar|Malawi|Malaysia|Maldives|Mali|Malta|Marshall Islands|Mauritania|Mauritius|Mexico|Micronesia|Moldova|Monaco|Mongolia|Montenegro|Morocco|Mozambique|Myanmar|Namibia|Nauru|Nepal|Netherlands|New Zealand|Nicaragua|Niger|Nigeria|North Korea|Norway|Oman|Pakistan|Palau|Panama|Papua New Guinea|Paraguay|Peru|Philippines|Poland|Portugal|Qatar|Romania|Russia|Rwanda|Saint Kitts and Nevis|Saint Lucia|Saint Vincent|Samoa|San Marino|Saudi Arabia|K\.?S\.?A|Senegal|Serbia|Seychelles|Sierra Leone|Slovakia|Slovenia|Solomon Islands|Somalia|South Africa|South Korea|South Sudan|Spain|Sri Lanka|Sudan|Suriname|Swaziland|Sweden|Switzerland|Syria|Taiwan|Tajikistan|Tanzania|Thailand|Togo|Tonga|Trinidad and Tobago|Tunisia|Turkey|Türkiye|Turkiye|Turkmenistan|Tuvalu|Uganda|Ukraine|United Arab Emirates|U\.?\s*A\.?\s*E|United Kingdom|U\.?\s*K|United States|United States of America|U\.?\s*S\.?\s*A|Uruguay|Uzbekistan|Vanuatu|Vatican City|Venezuela|Vietnam|Yemen|Zambia|Zimbabwe)\b[.\s]*$/i, "");
    addr = addr.replace(/\u0000Australia\u0000/g, "Australia");
    if (hadTaiwanCountry) {
      addr = addr.replace(/([A-Za-z.]+)?(?:,\s*|\s+)\b(\d{3,5})\s*$/, (full, word) => {
        if (word && protectedNumPrefix.test(word)) return full;
        return word || "";
      });
    }
    const optCountryLow = String(options.countryName || "").trim().toLowerCase();
    const isUsCtx = /united\s+states|\bu\.?s\.?a?\.?\b/.test(optCountryLow) || (!optCountryLow && (/\b(?:united\s+states|u\.?s\.?a\.?)\b/i.test(rawAddress) || /\b\d{5}(?:-\d{4})?\b/.test(rawAddress)));
    const isCaCtx = /^(?:canada|ca)$/.test(optCountryLow) || (!optCountryLow && (/\bcanada\b/i.test(rawAddress) || /\b[A-Z]\d[A-Z]\s*\d[A-Z]\d\b/i.test(rawAddress)));
    const isAuCtx = /^(?:australia|au)$/.test(optCountryLow) || (!optCountryLow && (/\baustralia\b/i.test(rawAddress) || /\b(?:N\.?S\.?W\.?|VIC\.?|QLD\.?|W\.?A\.?|S\.?A\.?|TAS\.?|A\.?C\.?T\.?|N\.?T\.?)\s+\d{4}\b/i.test(rawAddress)));
    const isUkCtx = /^(?:united\s+kingdom|uk|u\.?k\.?|england|scotland|wales|northern\s+ireland)$/.test(optCountryLow) || (!optCountryLow && (/\b(?:united\s+kingdom|england|scotland|wales|northern\s+ireland)\b/i.test(rawAddress) || /\b[A-Z]{1,2}\d[A-Z0-9]?\s*\d[A-Z]{2}\b/i.test(rawAddress)));
    if (isUsCtx) {
      const usStateExp = {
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
      const usCodePat = Object.keys(usStateExp).map(c => `${c[0]}\\.?${c[1]}\\.?`).join("|");
      addr = addr.replace(new RegExp(`(?:,\\s*|\\s+)\\b(${usCodePat})(?=\\s*(?:,|$|\\d{5}(?:-\\d{4})?\\b))`, "g"), (full, code) => {
        const cleanCode = code.replace(/\./g, "").toUpperCase();
        return (full.startsWith(",") ? ", " : " ") + (usStateExp[cleanCode] || code);
      });
      addr = addr.replace(/([A-Za-z.]+)?(?:,\s*|\s+)\b(\d{5})(?:-\d{4})?\s*$/, (full, word) => {
        if (word && protectedNumPrefix.test(word)) return full;
        return word || "";
      });
    } else if (isCaCtx) {
      const caProvExp = {
        NB: "New Brunswick", ON: "Ontario", QC: "Quebec", AB: "Alberta",
        BC: "British Columbia", MB: "Manitoba", SK: "Saskatchewan",
        NS: "Nova Scotia", NL: "Newfoundland and Labrador", PE: "Prince Edward Island"
      };
      const caCodePat = Object.keys(caProvExp).map(c => `${c[0]}\\.?${c[1]}\\.?`).join("|");
      addr = addr.replace(new RegExp(`(?:,\\s*|\\s+)\\b(${caCodePat})(?=\\s*(?:,|$))`, "g"), (full, code) => {
        const cleanCode = code.replace(/\./g, "").toUpperCase();
        return (full.startsWith(",") ? ", " : " ") + (caProvExp[cleanCode] || code);
      });
    } else if (isAuCtx) {
      const auStateExp = {
        NSW: "New South Wales", VIC: "Victoria", QLD: "Queensland", WA: "Western Australia",
        SA: "South Australia", TAS: "Tasmania", ACT: "Australian Capital Territory", NT: "Northern Territory"
      };
      addr = addr.replace(/(?:,\s*|\s+)\b(N\.?S\.?W\.?|VIC\.?|QLD\.?|W\.?A\.?|S\.?A\.?|TAS\.?|A\.?C\.?T\.?|N\.?T\.?)(?=\s*(?:,|$|\d{4}\b))/gi, (full, code) => {
        const cleanCode = code.replace(/\./g, "").toUpperCase();
        return (full.startsWith(",") ? ", " : " ") + (auStateExp[cleanCode] || code);
      });
    } else if (isUkCtx) {
      const ukCountyExp = {
        WORC: "Worcestershire", WORCS: "Worcestershire", BEDS: "Bedfordshire", BERKS: "Berkshire",
        BUCKS: "Buckinghamshire", CAMBS: "Cambridgeshire", GLOS: "Gloucestershire", HANTS: "Hampshire",
        HERTS: "Hertfordshire", LANCS: "Lancashire", LEICS: "Leicestershire", LINCS: "Lincolnshire",
        MIDDX: "Middlesex", NORTHANTS: "Northamptonshire", NOTTS: "Nottinghamshire", OXON: "Oxfordshire",
        SALOP: "Shropshire", STAFFS: "Staffordshire", WARWICKS: "Warwickshire", WARKS: "Warwickshire",
        WILTS: "Wiltshire", YORKS: "Yorkshire"
      };
      addr = addr.replace(/\b(Worcs?|Beds|Berks|Bucks|Cambs|Glos|Hants|Herts|Lancs|Leics|Lincs|Middx|Northants|Notts|Oxon|Salop|Staffs|Warwicks|Warks|Wilts|Yorks)\.?(?=\s*(?:,|$))/gi,
        (_, code) => ukCountyExp[code.toUpperCase()] || code
      );
    }

    // Remove trailing unwanted punctuation at the end of the entire address
    addr = addr.replace(/,\s*,/g, ",").replace(/[,;.\-:]+$/, "").trim();

    // Expand thoroughfare/unit abbreviations attached to numbers/dots WITHOUT inserting artificial spaces
    // (e.g. "Ln.15" -> "Lane15", "LN15" -> "Lane15", "Ste.5" -> "Suite5", while "Ln. 15" -> "Lane 15")
    const attachedAbbrMap = {
      rd: "Road", st: "Street", ave: "Avenue", blvd: "Boulevard", dr: "Drive",
      ln: "Lane", lane: "Lane", ct: "Court", pl: "Place", aly: "Alley", alley: "Alley",
      ste: "Suite", apt: "Apartment", rm: "Room", bldg: "Building", blk: "Block",
      sec: "Section", section: "Section", dist: "District"
    };
    addr = addr.replace(/\b(rd|st|ave|blvd|dr|ln|ct|pl|ste|apt|rm|bldg|blk|sec|dist)\.(?=\d)/gi, (_, a) => attachedAbbrMap[a.toLowerCase()] || a);
    addr = addr.replace(/\b(lane|ln|alley|aly|sec|section)(\d+)\b/gi, (_, a, d) => `${attachedAbbrMap[a.toLowerCase()] || a}${d}`);
    addr = addr.replace(/\b(number)\.(\s*)(?=\d)/gi, (_, w, sp) => `${w}${sp}`);
    addr = addr.replace(/\b(number\s*\d+)\.(?=\s|,|$)/gi, "$1");
    // Expand "Km" / "Km." -> "Kilometer" only when immediately followed by a number (e.g. "Km 606" -> "Kilometer 606")
    addr = addr.replace(/\bkm\.?(?=\s+\d)/gi, "Kilometer");

    // 1. Contextual Postal expansions: P.O. / PO / Post Office
    // "P.O. Box" / "PO Box" -> "Post Office Box"
    addr = addr.replace(/\b(?:p\.?o\.?|po)\s+box\b/gi, "Post Office Box");
    // "P.O." / "P.O" standalone or before name -> "Post Office"
    addr = addr.replace(/\b(?:p\.o\.|p\.o)(?=\s|$)/gi, "Post Office");

    // 2. Contextual Postal expansions: P.B. / Post Bag
    addr = addr.replace(/\b(?:p\.?b\.?|pb)\s+(?:no\.?|number)\b/gi, "Post Bag Number");
    addr = addr.replace(/\b(?:p\.b\.|p\.b)(?=\s|$)/gi, "Post Bag");

    // 3. Contextual Postal & Regional expansions: KB / K.B. / Kb
    // A. In Locked Bag context: followed by number or No/Number (e.g. "K.B. 123", "KB No. 45", "Kb 500")
    addr = addr.replace(/\b(?:k\.?b\.?|kb)\s+(?:no\.?|number|#)?\s*(\d+)\b/gi, "Kotak Berkunci Number $1");
    // B. In city/state context: "KB, Kelantan" or "KB Kelantan"
    addr = addr.replace(/\b(?:k\.?b\.?|kb)\s*,\s*(kelantan|malaysia)\b/gi, "Kota Bharu, $1");
    addr = addr.replace(/\b(?:k\.?b\.?|kb)\s+(kelantan)\b/gi, "Kota Bharu $1");
    // C. In Indonesian regency context: "Kab." / "Kb." before regency name (e.g. "Kb. Bandung", "Kab. Bogor")
    addr = addr.replace(/\b(?:kab\.|kb\.)\s+([a-zA-Z]+)\b/gi, "Kabupaten $1");

    // 4. Other administrative prefixes
    addr = addr.replace(/\b(?:c\/o)\b/gi, "Care Of");
    addr = addr.replace(/\b(?:g\/f)\b/gi, "Ground Floor");
    addr = addr.replace(/\b(?:m\/f)\b/gi, "Mezzanine Floor");
    addr = addr.replace(/\b(?:b\/f)\b/gi, "Basement Floor");
    addr = addr.replace(/\b(?:h\.?no\.?|h\s+no\.?)\s*([a-zA-Z0-9\/-]+)\b/gi, "House Number $1");

    // 5. Contextual floor expansion on raw string before tokenization (e.g. "7/F." -> "7/Floor", "10F.-4" -> "10Floor - 4", "3F" -> "3Floor", "2nd Fl.", "1st F")
    addr = addr.replace(/\b(\d+(?:st|nd|rd|th)?\s*(?:fl\.?|f|floor))\s*\/\s*(?:fl\.?|f|floor)\b\.?/gi, "$1");
    addr = addr.replace(/\b(\d+)\/(?:fl\.?|f)\b\.?/gi, "$1/Floor");
    addr = addr.replace(/\b(\d+)(?:st|nd|rd|th)?\s*(?:fl\.?|f)\.?\s*[-–—]\s*(\d+[A-Za-z]?)\b/gi, "$1Floor - $2");
    addr = addr.replace(/\b(\d+)(?:st|nd|rd|th)?\s*(?:fl\.|fl|f)\b\.?/gi, (match, num) => {
      if (match.toLowerCase().includes("st") || match.toLowerCase().includes("nd") || 
          match.toLowerCase().includes("rd") || match.toLowerCase().includes("th")) {
        const ordMatch = match.match(/^(\d+(?:st|nd|rd|th))/i);
        return (ordMatch ? ordMatch[1].toLowerCase() : num) + " Floor";
      }
      return num + "Floor";
    });

    // Tokenize into phrases by comma or segment to preserve original punctuation structure
    const segments = addr.split(",");
    const normalizedSegments = segments.map((seg, segIdx) => {
      let trimmedSeg = seg.trim();
      if (!trimmedSeg) return "";

      const tokens = trimmedSeg.split(" ");
      const normalizedTokens = tokens.map((token, tokenIdx) => {
        let prefix = "";
        let suffix = "";

        // Separate leading/trailing punctuation attached to token (e.g. quotes, brackets, dots, colons)
        const match = token.match(/^([(\[{'"#]*)(\S*?)([)\]}'":;.]*)$/);
        let coreToken = token;
        if (match) {
          prefix = match[1] || "";
          coreToken = match[2] || "";
          suffix = match[3] || "";
        }

        if (!coreToken) return token;

        const lower = coreToken.toLowerCase();

        // 1. Check Uncertain / Ambiguous abbreviations -> preserve as-is
        if (UNCERTAIN_PRESERVE.has(lower)) {
          return prefix + titleCaseToken(coreToken) + suffix;
        }

        // 2. Check Roman numerals -> keep uppercase
        if (ROMAN_NUMERALS.has(coreToken.toUpperCase())) {
          return prefix + coreToken.toUpperCase() + suffix;
        }

        // 3. Contextual Unit Expansion (e.g., Ste -> Suite, Apt -> Apartment, Bldg -> Building)
        if (UNITS[lower]) {
          const s = (suffix === ".") ? "" : suffix;
          return prefix + UNITS[lower] + s;
        }

        // 4. Contextual Thoroughfare Expansion (e.g., Rd -> Road, St -> Street vs Saint, Ave -> Avenue)
        if (lower === "st" || lower === "st.") {
          const prevRaw = tokenIdx > 0 ? tokens[tokenIdx - 1] : "";
          const prevCore = prevRaw.replace(/^[(\[{'"#]+|[)\]}'":;.,]+$/g, "").toLowerCase();
          const canPrecedeSaint = tokenIdx === 0 || /^\d+[A-Za-z]?$/i.test(prevCore) || /^(?:old|new|mount|mt|fort|ft)$/i.test(prevCore);
          const nextRaw = tokenIdx < tokens.length - 1 ? tokens[tokenIdx + 1] : "";
          const nextCore = nextRaw.replace(/^[(\[{'"#]+|[)\]}'":;.,]+$/g, "").toLowerCase();
          const isNextSaintName = canPrecedeSaint && Boolean(nextCore) &&
            /^[a-z]/i.test(nextCore) &&
            !DIRECTIONALS[nextCore] &&
            !UNITS[nextCore] &&
            !THOROUGHFARES[nextCore] &&
            !/^(?:suite|unit|apartment|room|floor|building|box|lot|block|section|lower|upper)$/i.test(nextCore);
          const s = (suffix === ".") ? "" : suffix;
          return prefix + (isNextSaintName ? "Saint" : "Street") + s;
        }
        if (THOROUGHFARES[lower]) {
          const s = (suffix === ".") ? "" : suffix;
          return prefix + THOROUGHFARES[lower] + s;
        }

        // 5. Contextual Directional Expansion (e.g., N -> North, SW -> Southwest),
        // but preserve single-letter unit/block/lot/avenue identifiers like "Block E", "Sector N", "Avenue E", "Unit W"
        if (DIRECTIONALS[lower]) {
          const prevRaw = tokenIdx > 0 ? tokens[tokenIdx - 1] : "";
          const prevCore = prevRaw.replace(/^[(\[{'"#]+|[)\]}'":;.,]+$/g, "").toLowerCase();
          const isSingleLetterLabel = /^[nsew]\.?$/i.test(lower) &&
            /^(?:unit|block|blk|sector|sec|phase|lot|plot|gate|wing|zone|ward|building|bldg|room|rm|suite|ste|apt|floor|fl|box|avenue|ave)$/i.test(prevCore);
          if (isSingleLetterLabel) {
            return prefix + coreToken.toUpperCase() + suffix;
          }
          const s = (suffix === ".") ? "" : suffix;
          return prefix + DIRECTIONALS[lower] + s;
        }

        // 6. Preserve uppercase alphanumeric #unit IDs (e.g. "Unit #8A", "Suite #VC2", "Unit #ABC")
        if (prefix === "#" && /^[A-Za-z0-9]+$/.test(coreToken)) {
          return "#" + coreToken.toUpperCase() + suffix;
        }

        // 7. Default to intelligent Title Case preserving alphanumeric IDs and numbers
        return prefix + titleCaseToken(coreToken, { preserveAcronym: hasLowerCase }) + suffix;
      });

      return normalizedTokens.join(" ");
    });

    // Deduplicate adjacent or repeated identical/equivalent address segments (e.g. "1501 South 55th Court, 1501 S 55th Ct" -> "1501 South 55th Court")
    const normKey = (s) => String(s || "")
      .toLowerCase()
      .replace(/\b(street|st\.?)\b/g, "street")
      .replace(/\b(road|rd\.?)\b/g, "road")
      .replace(/\b(avenue|ave\.?)\b/g, "avenue")
      .replace(/\b(drive|dr\.?)\b/g, "drive")
      .replace(/\b(court|ct\.?)\b/g, "court")
      .replace(/\b(boulevard|blvd\.?)\b/g, "boulevard")
      .replace(/\b(lane|ln\.?)\b/g, "lane")
      .replace(/\b(highway|hwy\.?)\b/g, "highway")
      .replace(/\b(south|s\.?)\b/g, "south")
      .replace(/\b(north|n\.?)\b/g, "north")
      .replace(/\b(east|e\.?)\b/g, "east")
      .replace(/\b(west|w\.?)\b/g, "west")
      .replace(/\bpulau\s+pinang\b/g, "penang")
      .replace(/\bmalacca\b/g, "melaka")
      .replace(/[^a-z0-9]/g, "");

    const dedupedSegments = [];
    const seenSegKeys = new Set();
    const stemKey = (s) => String(s || "")
      .toLowerCase()
      .replace(/\b(?:business\s+park|industrial\s+estate|trading\s+estate|technology\s+park|park|estate|road|rd\.?|street|st\.?|avenue|ave\.?|drive|dr\.?|lane|ln\.?|way|court|ct\.?|close|place|pl\.?)\b/gi, "")
      .replace(/[^a-z0-9]/g, "");
    for (const seg of normalizedSegments) {
      if (!seg || !seg.trim()) continue;
      const key = normKey(seg);
      if (key && seenSegKeys.has(key)) continue;
      const prev = dedupedSegments[dedupedSegments.length - 1];
      if (prev && /^(?:unit|suite|ste|apt|apartment|block|blk|lot|plot)\s+\d+/i.test(prev) && /^(?:unit|suite|ste|apt|apartment|block|blk|lot|plot)\s+\d+/i.test(seg)) {
        const prevStem = stemKey(prev);
        const curStem = stemKey(seg);
        if (prevStem.length >= 8 && prevStem === curStem) {
          if (/\b(?:road|street|avenue|drive|lane|way|court|close|place)\b/i.test(seg) && !/\b(?:road|street|avenue|drive|lane|way|court|close|place)\b/i.test(prev)) {
            dedupedSegments[dedupedSegments.length - 1] = seg.trim();
          }
          continue;
        }
      }
      if (key) seenSegKeys.add(key);
      dedupedSegments.push(seg.trim());
    }

    // Rejoin segments with original commas
    let result = dedupedSegments.filter(Boolean).join(", ");

    // Clean up spacing around punctuation while preserving tight hyphens (like Barton-Le-Clay) and spaced hyphens (like Phase - II)
    result = result.replace(/\s*,\s*/g, ", ")
                   .replace(/([a-zA-Z]{2,})(?:\s+-\s*|\s*-\s+)([a-zA-Z0-9]+)/g, "$1 - $2")
                   .replace(/\s+/g, " ")
                   .replace(/^(?![(#A-Za-z0-9])[^A-Za-z0-9À-ÖØ-öø-ÿ\u4e00-\u9fff]+/, "")
                   .replace(/[^A-Za-z0-9À-ÖØ-öø-ÿ\u4e00-\u9fff#)]+$/, "")
                   .trim();

    // Always strip artificial "Number " before slash unit/street numbers (e.g. "Number 6/97" -> "6/97", "Number 4/95" -> "4/95")
    result = result.replace(/\bNumber\s+(\d+\s*\/\s*\d+)/gi, "$1");

    // Strip unwanted leading "Number " before hyphenated street-range numbers (e.g. "Number 12900 - 87th Avenue" -> "12900 - 87th Avenue").
    // Pure "Number <digits> <Street>" is verified against crawledText in crawlerEngine.js so valid "NO.345" -> "Number 345" is never lost.
    const hadExplicitNo = /\bno\.?\s*\d+\b/i.test(rawAddress) || /^Number\s+\d+-\d+(?!\s*(?:st|nd|rd|th))/i.test(rawAddress);
    if (!hadExplicitNo) {
      result = result.replace(/^Number\s+(\d+\s*[-–—]\s*\d+(?:st|nd|rd|th)?)/i, (m, g1) => g1);
    }

    // Expand common Canadian province & Malaysian road/plot abbreviations (without inserting any commas)
    result = result.replace(/\bBC\b/gi, "British Columbia")
                   .replace(/\bPJU\b/gi, "Petaling Jaya Utara")
                   .replace(/\bPJS\b/gi, "Petaling Jaya Selatan")
                   .replace(/\bPT\.?(?=\s+\d)/gi, "Plot")
                   .replace(/\bDistrict Of Columbia\b/g, "District of Columbia");

    return result;
  }

  return {
    DIRECTIONALS,
    THOROUGHFARES,
    UNITS,
    ROMAN_NUMERALS,
    UNCERTAIN_PRESERVE,
    titleCaseToken,
    normalizeAddress
  };
})();

// Export for Node.js / module & Service Worker environments
if (typeof module !== "undefined" && module.exports) {
  module.exports = AddressNormalizer;
}
if (typeof self !== "undefined") {
  self.AddressNormalizer = AddressNormalizer;
}
if (typeof globalThis !== "undefined") {
  globalThis.AddressNormalizer = AddressNormalizer;
}
