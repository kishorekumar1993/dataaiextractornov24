/**
 * CompanyNormalizer Module
 * Deterministic normalization and expansion for corporate company names:
 * 1. Resolves abbreviations into complete official legal forms (e.g. Co., Ltd. -> Company, Limited).
 * 2. Expands internal business/industry descriptors (Mfg. -> Manufacturing, Ind. -> Industrial).
 * 3. Removes decorative slogans, website titles, trailing copyright clutter, and brackets.
 * 4. Preserves special characters (&, -, ', /, +) without replacing '&' with 'and'.
 * 5. Applies intelligent Title Case.
 */

const CompanyNormalizer = (() => {
  // Common corporate legal suffixes mapped to their complete expanded form
  const LEGAL_ENTITY_EXPANSIONS = [
    // Multi-part compound types first (preserve comma ONLY if comma existed in source)
    { regex: /\b(?:co\.\s*,\s*ltd\.?|co\s*,\s*ltd\.?)(?=\s|,|$)/gi, replacement: "Company, Limited" },
    { regex: /\b(?:co\.\s*ltd\.?|co\s+ltd\.?)(?=\s|,|$)/gi, replacement: "Company Limited" },
    { regex: /\b(?:pvt\.,?\s*ltd\.?|pvt\s+ltd\.?|private\s+ltd\.?)(?=\s|,|$)/gi, replacement: "Private Limited" },
    { regex: /\b(?:pte\.,?\s*ltd\.?|pte\s+ltd\.?)(?=\s|,|$)/gi, replacement: "Private Limited" },
    { regex: /(?:\(\s*pty\.?\s*\)\s*,?\s*ltd\.?|\b(?:pty\.,?\s*ltd\.?|pty\s+ltd\.?))(?=\s|,|$)/gi, replacement: "Proprietary Limited" },
    { regex: /\b(?:sdn\.,?\s*bhd\.?|sdn\s+bhd\.?)(?=\s|,|$)/gi, replacement: "Sendirian Berhad" },
    { regex: /\b(?:s\.a\.\s+de\s+c\.v\.|sa\s+de\s+cv)\b/gi, replacement: "Sociedad Anónima De Capital Variable" },
    { regex: /\bgmbh\s*&\s*co\.?\s*kg\b/gi, replacement: "Gesellschaft Mit Beschränkter Haftung & Co. KG" },
    
    // Single legal types
    { regex: /\b(?:co\.|co(?=\s+(?:limited|ltd\.?|inc\.?|corp\.?)|$))(?=\s|,|$)/gi, replacement: "Company" },
    { regex: /\b(?:ltd\.|ltd)(?=\s|,|$)/gi, replacement: "Limited" },
    { regex: /\b(?:pty\.|pty)(?=\s|,|$)/gi, replacement: "Proprietary" },
    { regex: /\b(?:pvt\.|pvt|pte\.|pte)(?=\s|,|$)/gi, replacement: "Private" },
    { regex: /\b(?:inc\.|inc)(?=\s|,|$)/gi, replacement: "Incorporated" },
    { regex: /(?<=\s|,)(?:incorporation)(?=\s*$|,)/gi, replacement: "Incorporated" },
    { regex: /\b(?:corp\.|corp)(?=\s|,|$)/gi, replacement: "Corporation" },
    { regex: /\b(?:p\.l\.l\.c\.|pllc\.?)(?=\s|,|$)/gi, replacement: "Professional Limited Liability Company" },
    { regex: /\b(?:l\.l\.c\.|llc\.?)(?=\s|,|$)/gi, replacement: "Limited Liability Company" },
    { regex: /\b(?:l\.l\.p\.|llp\.?)(?=\s|,|$)/gi, replacement: "Limited Liability Partnership" },
    { regex: /\b(?:p\.l\.c\.|plc\.?)(?=\s|,|$)/gi, replacement: "Public Limited Company" },
    { regex: /(?<!\.)\b(?:p\.c\.)(?=\s|,|$)/gi, replacement: "Professional Corporation" },
    { regex: /(?<!\.)\b(?:p\.a\.)(?=\s|,|$)/gi, replacement: "Professional Association" },
    { regex: /(?<!\.)\b(?:l\.p\.)(?=\s|,|$)/gi, replacement: "Limited Partnership" },
    { regex: /\b(?:bhd\.|bhd)(?=\s|,|$)/gi, replacement: "Berhad" },
    { regex: /\b(?:gmbh\.?)(?=\s|,|$)/gi, replacement: "Gesellschaft Mit Beschränkter Haftung" },
    { regex: /(?<=\s|,)(?:ag\.?)(?=\s*$|,)/gi, replacement: "Aktiengesellschaft" },
    { regex: /(?<!\.)\b(?:s\.a\.r\.l\.|sarl\.?)(?=\s|,|$)/gi, replacement: "Société À Responsabilité Limitée" },
    { regex: /(?<!\.)\b(?:s\.a\.s\.|sas\.?)(?=\s|,|$)/gi, replacement: "Société Par Actions Simplifiée" },
    { regex: /(?<!\.)\b(?:s\.a\.c\.|sac\.?)(?=\s|,|$)/gi, replacement: "Sociedad Anónima Cerrada" },
    { regex: /(?<!\.)(?:\bs\.a\.(?=\s|,|$)|(?<=\s|,)sa\.?(?=\s*$|,))/gi, replacement: "Société Anonyme" },
    { regex: /(?<!\.)\b(?:s\.p\.a\.|spa\.?)(?=\s|,|$)/gi, replacement: "Società Per Azioni" },
    { regex: /(?<!\.)\b(?:s\.r\.l\.|srl\.?)(?=\s|,|$)/gi, replacement: "Società A Responsabilità Limitata" },
    { regex: /(?<!\.)\b(?:s\.r\.o\.|sro\.?)(?=\s|,|$)/gi, replacement: "Společnost S Ručením Omezeným" },
    { regex: /\b(?:sp\.\s*z\s*o\.o\.)(?=\s|,|$)/gi, replacement: "Spółka Z Ograniczoną Odpowiedzialnością" },
    { regex: /\b(?:d\.o\.o\.)(?=\s|,|$)/gi, replacement: "Društvo S Ograničenom Odgovornošću" },
    { regex: /\b(?:ltda\.|ltda|lda\.|lda)(?=\s|,|$)/gi, replacement: "Limitada" },
    { regex: /(?<!\.)(?:\bs\.l\.(?=\s|,|$)|(?<=\s|,)sl\.?(?=\s*$|,))/gi, replacement: "Sociedad Limitada" },
    { regex: /(?<!\.)(?:\bb\.v\.(?=\s|,|$)|(?<=\s|,)bv\.?(?=\s*$|,))/gi, replacement: "Besloten Vennootschap" },
    { regex: /(?<!\.)(?:\bn\.v\.(?=\s|,|$)|(?<=\s|,)nv\.?(?=\s*$|,))/gi, replacement: "Naamloze Vennootschap" },
    { regex: /(?<!\.)\b(?:k\.k\.)(?=\s|,|$)/gi, replacement: "Kabushiki Kaisha" },
    { regex: /(?<!\.)\b(?:y\.k\.)(?=\s|,|$)/gi, replacement: "Yūgen Kaisha" }
  ];

  // Industry / descriptive abbreviation expansions (never expand inside hyphenated brand names like Met-Tech)
  const INDUSTRY_EXPANSIONS = [
    { regex: /(?<=^|[\s,(&/])(?:mfg\.|mfg)(?=\s|,|&|\/|$)/gi, replacement: "Manufacturing" },
    { regex: /(?<=^|[\s,(&/])(?:mfr\.|mfr)(?=\s|,|&|\/|$)/gi, replacement: "Manufacturer" },
    { regex: /(?<=^|[\s,(&/])(?:mfrs\.|mfrs)(?=\s|,|&|\/|$)/gi, replacement: "Manufacturers" },
    { regex: /(?<=^|[\s,(&/])(?:ind\.)(?=\s|,|&|\/|$)/gi, replacement: "Industrial" },
    { regex: /(?<=^|[\s,(&/])(?:inds\.|inds)(?=\s|,|&|\/|$)/gi, replacement: "Industries" },
    { regex: /(?<=^|[\s,(&/])(?:tech\.?|technol\.?)(?=\s|,|&|\/|$)/gi, replacement: "Technology" },
    { regex: /(?<=^|[\s,(&/])(?:intl\.|intl|int'l)(?=\s|,|&|\/|$)/gi, replacement: "International" },
    { regex: /(?<=^|[\s,(&/])(?:grp\.|grp)(?=\s|,|&|\/|$)/gi, replacement: "Group" },
    { regex: /(?<=^|[\s,(&/])(?:eng\.|eng|engg\.|engg)(?=\s|,|&|\/|$)/gi, replacement: "Engineering" },
    { regex: /(?<=^|[\s,(&/])(?:ent\.|ents\.|ents)(?=\s|,|&|\/|$)/gi, replacement: "Enterprises" },
    { regex: /(?<=^|[\s,(&/])(?:sol\.|sols\.|sols)(?=\s|,|&|\/|$)/gi, replacement: "Solutions" },
    { regex: /(?<=^|[\s,(&/])(?:sys\.|sys)(?=\s|,|&|\/|$)/gi, replacement: "Systems" },
    { regex: /(?<=^|[\s,(&/])(?:serv\.|svc\.|svcs\.|svcs)(?=\s|,|&|\/|$)/gi, replacement: "Services" },
    { regex: /(?<=^|[\s,(&/])(?:prod\.|prods\.|prods)(?=\s|,|&|\/|$)/gi, replacement: "Products" },
    { regex: /(?<=^|[\s,(&/])(?:dev\.?)(?=\s|,|&|\/|$)/gi, replacement: "Development" },
    { regex: /(?<=^|[\s,(&/])(?:chem\.)(?=\s|,|&|\/|$)/gi, replacement: "Chemical" },
    { regex: /(?<=^|[\s,(&/])(?:equip\.|equip|eqpt\.|eqpt)(?=\s|,|&|\/|$)/gi, replacement: "Equipment" },
    { regex: /(?<=^|[\s,(&/])(?:assoc\.|assoc)(?=\s|,|&|\/|$)/gi, replacement: "Associates" },
    { regex: /(?<=^|[\s,(&/])(?:bros\.|bros)(?=\s|,|&|\/|$)/gi, replacement: "Brothers" },
    { regex: /(?<=^|[\s,(&/])(?:const\.?|constr\.?)(?=\s|,|&|\/|$)/gi, replacement: "Construction" },
    { regex: /(?<=^|[\s,(&/])(?:comm\.|comms\.)(?=\s|,|&|\/|$)/gi, replacement: "Communications" },
    { regex: /(?<=^|[\s,(&/])(?:coml\.|comml\.)(?=\s|,|&|\/|$)/gi, replacement: "Commercial" },
    { regex: /(?<=^|[\s,(&/])(?:dist\.|distr\.?)(?=\s|,|&|\/|$)/gi, replacement: "Distribution" },
    { regex: /(?<=^|[\s,(&/])(?:elec\.?)(?=\s|,|&|\/|$)/gi, replacement: "Electrical" },
    { regex: /(?<=^|[\s,(&/])(?:electr\.?)(?=\s|,|&|\/|$)/gi, replacement: "Electronics" },
    { regex: /(?<=^|[\s,(&/])(?:fab\.?)(?=\s|,|&|\/|$)/gi, replacement: "Fabrication" },
    { regex: /(?<=^|[\s,(&/])(?:instr\.?|instrs\.?)(?=\s|,|&|\/|$)/gi, replacement: "Instruments" },
    { regex: /(?<=^|[\s,(&/])(?:lab\.?)(?=\s|,|&|\/|$)/gi, replacement: "Laboratory" },
    { regex: /(?<=^|[\s,(&/])(?:labs\.?)(?=\s|,|&|\/|$)/gi, replacement: "Laboratories" },
    { regex: /(?<=^|[\s,(&/])(?:mach\.?)(?=\s|,|&|\/|$)/gi, replacement: "Machinery" },
    { regex: /(?<=^|[\s,(&/])(?:mat\.|matl\.?)(?=\s|,|&|\/|$)/gi, replacement: "Material" },
    { regex: /(?<=^|[\s,(&/])(?:matls\.?)(?=\s|,|&|\/|$)/gi, replacement: "Materials" },
    { regex: /(?<=^|[\s,(&/])(?:mech\.?)(?=\s|,|&|\/|$)/gi, replacement: "Mechanical" },
    { regex: /(?<=^|[\s,(&/])(?:mgmt\.|mgmt)(?=\s|,|&|\/|$)/gi, replacement: "Management" },
    { regex: /(?<=^|[\s,(&/])(?:natl\.?|nat'l)(?=\s|,|&|\/|$)/gi, replacement: "National" },
    { regex: /(?<=^|[\s,(&/])(?:pkg\.?)(?=\s|,|&|\/|$)/gi, replacement: "Packaging" },
    { regex: /(?<=^|[\s,(&/])(?:prec\.?)(?=\s|,|&|\/|$)/gi, replacement: "Precision" },
    { regex: /(?<=^|[\s,(&/])(?:sci\.?)(?=\s|,|&|\/|$)/gi, replacement: "Scientific" },
    { regex: /(?<=^|[\s,(&/])(?:std\.?)(?=\s|,|&|\/|$)/gi, replacement: "Standard" },
    { regex: /(?<=^|[\s,(&/])(?:struct\.?)(?=\s|,|&|\/|$)/gi, replacement: "Structural" },
    { regex: /(?<=^|[\s,(&/])(?:telecom\.?|telecomm\.?)(?=\s|,|&|\/|$)/gi, replacement: "Telecommunications" },
    { regex: /(?<=^|[\s,(&/])(?:transp\.?)(?=\s|,|&|\/|$)/gi, replacement: "Transportation" },
    { regex: /(?<=^|[\s,(&/])(?:whsle\.?)(?=\s|,|&|\/|$)/gi, replacement: "Wholesale" },
    { regex: /(?<=^|[\s,(&/])(?:hdwe\.?|hdw\.?)(?=\s|,|&|\/|$)/gi, replacement: "Hardware" },
    { regex: /(?<=^|[\s,(&/])(?:auto\.?)(?=\s|,|&|\/|$)/gi, replacement: "Automotive" },
    { regex: /(?<=^|[\s,(&/])(?:aero\.?)(?=\s|,|&|\/|$)/gi, replacement: "Aerospace" },
    { regex: /(?<=^|[\s,(&/])(?:agri\.?)(?=\s|,|&|\/|$)/gi, replacement: "Agricultural" },
    { regex: /(?<=^|[\s,(&/])(?:env\.?)(?=\s|,|&|\/|$)/gi, replacement: "Environmental" },
    { regex: /(?<=^|[\s,(&/])(?:fin\.?)(?=\s|,|&|\/|$)/gi, replacement: "Financial" },
    { regex: /(?<=^|[\s,(&/])(?:gen\.?)(?=\s|,|&|\/|$)/gi, replacement: "General" },
    { regex: /(?<=^|[\s,(&/])(?:log\.?)(?=\s|,|&|\/|$)/gi, replacement: "Logistics" },
    { regex: /(?<=^|[\s,(&/])(?:med\.?)(?=\s|,|&|\/|$)/gi, replacement: "Medical" },
    { regex: /(?<=^|[\s,(&/])(?:pharm\.?)(?=\s|,|&|\/|$)/gi, replacement: "Pharmaceutical" },
    { regex: /(?<=^|[\s,(&/])(?:mktg\.|mktg)(?=\s|,|&|\/|$)/gi, replacement: "Marketing" },
    { regex: /(?<=^|[\s,(&/])(?:ops\.?)(?=\s|,|&|\/|$)/gi, replacement: "Operations" },
    { regex: /(?<=^|[\s,(&/])(?:dept\.?)(?=\s|,|&|\/|$)/gi, replacement: "Department" },
    { regex: /(?<=^|[\s,(&/])(?:div\.?)(?=\s|,|&|\/|$)/gi, replacement: "Division" },
    { regex: /(?<=^|[\s,(&/])(?:coop\.?)(?=\s|,|&|\/|$)/gi, replacement: "Cooperative" }
  ];

  const KNOWN_ACRONYMS = new Set([
    "USA", "UK", "UAE", "KSA", "PRC", "ROC", "IBM", "BMW", "CNC", "OEM", "ODM",
    "LED", "LCD", "PVC", "ABS", "ISO", "CAD", "CAM", "ERP", "CRM", "B2B", "B2C",
    "ABC", "XYZ", "SMC", "HMT", "EDM", "TIG", "MIG", "PLC", "HVAC",
    "AG", "KG", "SA", "SL", "BV", "NV", "KK", "AB", "AS", "OY", "CV", "PT"
  ]);

  const ENGLISH_STOPWORDS = new Set(["AND", "FOR", "THE", "OF", "ON", "AT", "BY", "TO", "IN", "IS", "OR", "AS"]);

  /**
   * Title cases a single token while preserving acronyms and numbers
   */
  function titleCaseToken(token, isAllCapsSource = false) {
    if (!token) return "";
    // Preserve known acronyms (including dotted acronyms like U.S.A., I.B.M., P.V.T.) and consonant-only 2-4 letter acronyms
    const tokenNoDots = token.replace(/\./g, "");
    if (tokenNoDots && tokenNoDots === tokenNoDots.toUpperCase() && /^[A-Z0-9&+-]+$/.test(tokenNoDots)) {
      if (ENGLISH_STOPWORDS.has(tokenNoDots)) {
        return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
      }
      const isConsonantAcronym = tokenNoDots.length >= 2 && tokenNoDots.length <= 4 && !/[AEIOUY]/.test(tokenNoDots);
      const isUnpronounceableMixedAcronym = !isAllCapsSource && tokenNoDots.length >= 3 && tokenNoDots.length <= 5 &&
        /[BCDFGHJKLMNPQRSTVWXZ]{3,}/.test(tokenNoDots) &&
        !/^(?:WORLD|NORTH|FIRST|WORKS|PARTS|LIGHT|RIGHT|NIGHT|SIGHT|MIGHT|FIGHT|TIGHT|EIGHT|PATCH|WATCH|MATCH|EARTH|WORTH|BIRTH|MONTH|DEPTH|WIDTH|SIXTH|FIFTH|NINTH|TENTH)$/i.test(tokenNoDots);
      const isMixedCaseShortAcronym = !isAllCapsSource && /^[A-Z]{2,4}$/.test(tokenNoDots) &&
        !/^(?:NEW|OLD|RED|TOP|BIG|PRO|ACE|ONE|TWO|SUN|SEA|SKY|AIR|OIL|GAS|ART|WEB|NET|BIO|ECO|MAX|ALL|OUR|YOU|FOR|AND|THE|SON|MAN|MEN|BOX|CAR|BUS|VAN|JET|PET|VET|DOC|LAB|MED|FIT|FUN|HOT|ICE|KEY|LAW|MAP|MIX|MOD|NOW|OPT|OUT|PAY|PEN|PIN|POD|POP|PUB|RAW|RUN|SET|SIX|TEN|TIP|TOY|TRY|USE|WAY|WIN|YES|ZEN|HOME|WEST|EAST|BEST|FAST|GOOD|HIGH|KING|LION|STAR|GOLD|IRON|WOOD|TOOL|PIPE|PUMP|WIRE|AUTO|TECH|CORP|MILL|FARM|PLUS|MINI|MEGA|SAFE|PURE|TRUE|BLUE|GRAY|GREY|HARD|SOFT|FINE|REAL|FULL|MAIN|NEXT|OPEN|DATA|INFO|LIFE|WORK|TEAM|ZONE|LINE|LINK|GEAR|CAST|FORGE|WELD|MOLD|ACME)$/i.test(tokenNoDots);
      if (KNOWN_ACRONYMS.has(tokenNoDots) || isConsonantAcronym || isUnpronounceableMixedAcronym || isMixedCaseShortAcronym || tokenNoDots.length <= 2) {
        return token;
      }
    }
    // Compound tokens joined by & or / without spaces (e.g. "Manufacturing&Engineering", "1a/2b")
    if (token.length > 1 && /[&\/]/.test(token)) {
      return token.split(/([&\/])/).map(part => (part === "&" || part === "/") ? part : titleCaseToken(part, isAllCapsSource)).join("");
    }
    // Hyphenated words (e.g. "Store-rite" -> "Store-Rite", "1a-2b" -> "1A-2B")
    if (token.length > 1 && token.includes("-")) {
      return token.split("-").map(part => part ? titleCaseToken(part, isAllCapsSource) : "").join("-");
    }
    // Alphanumeric with numbers (e.g. 4CPlus, 3D, B2B, a1 -> A1, 1a -> 1A, 3d -> 3D, 1st -> 1St, 2nd -> 2Nd, 4th -> 4Th)
    if (/\d/.test(token)) {
      if (/^\d+(?:st|nd|rd|th)$/i.test(token)) {
        return token.replace(/[a-zA-Z]+$/, s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase());
      }
      return token.replace(/[a-zA-Z]/, c => c.toUpperCase());
    }
    // Preserve intentional mixed-case / camelCase brand names when source is not all-caps (e.g. iTech, FlexiPack, eBay)
    if (!isAllCapsSource && /[a-z]/.test(token) && /[A-Z]/.test(token.slice(1)) && !token.includes("-") && !/[&\/]/.test(token)) {
      return token;
    }
    // Apostrophe names in all-caps/mixed-case (e.g. "O'CONNOR" -> "O'Connor", "D'ANGELO" -> "D'Angelo"), while keeping possessive 's lowercase
    const lowerRest = token.slice(1).toLowerCase();
    return token.charAt(0).toUpperCase() + lowerRest.replace(/(['’])([a-z])(?=[a-z])/g, (_, a, c) => a + c.toUpperCase());
  }

  /**
   * Normalizes a raw company name string
   */
  function normalizeCompanyName(name) {
    if (!name || typeof name !== "string") return "";

    let raw = name.trim();
    if (!raw) return "";
    if (raw.toLowerCase() === "not available") return "Not Available";

    // 1. Decode HTML entities, strip HTML tags/invisible chars, and re-trim before computing isAllCapsSource
    raw = raw.replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "")
             .replace(/&nbsp;/gi, " ")
             .replace(/&amp;/gi, "&")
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
             .replace(/&laquo;/gi, "«")
             .replace(/&raquo;/gi, "»")
             .replace(/&lsaquo;/gi, "‹")
             .replace(/&rsaquo;/gi, "›")
             .replace(/&#(\d+);/g, (m, dec) => String.fromCharCode(dec))
             .replace(/&#x([0-9a-f]+);/gi, (m, hex) => String.fromCharCode(parseInt(hex, 16)))
             .replace(/\\u([0-9a-f]{4})/gi, (m, hex) => {
               const code = parseInt(hex, 16);
               return (code >= 0x20 && code <= 0x7e) || code >= 0xa0 ? String.fromCharCode(code) : " ";
             })
             .replace(/<\/?[a-z][a-z0-9]*(?:\s[^>]*)?>/gi, " ")
             .replace(/[\s\u00A0\u2000-\u200A\u202F\u205F\u3000]+/g, " ")
             .trim();
    if (!raw) return "";
    if (raw.toLowerCase() === "not available") return "Not Available";
    const isAllCapsSource = raw === raw.toUpperCase() && /[A-Z]/.test(raw) && raw.split(/\s+/).length >= 2;

    // 2. Strip copyright headers, trademarks, contact/URL clutter, and trailing website/slogan noise
    // Run 2 passes to handle nested prefixes/suffixes like "Home | © 2024 Acme Ltd. - Official Website"
    for (let pass = 0; pass < 2; pass++) {
      // Remove leading labels & accessibility/nav/page-title noise first so leading copyright headers become exposed
      raw = raw.replace(/^(?:company\s+name|business\s+name|legal\s+name|organization\s+name|organisation\s+name|registered\s+name|trade\s+name|entity\s+name|welcome\s+to|official\s+(?:website|site)\s+of|logo\s+(?:of|for))\s*[:\-–—]?\s*/i, "");
      raw = raw.replace(/^(?:name|website|official\s+website|official\s+site|brand|manufacturer|supplier|logo)\s*[:\-–—]\s*/i, "");
      raw = raw.replace(/^(?:home|home\s+page|homepage|about\s+us|about|our\s+company|company\s+profile|profile|contact\s+us|contact\s+information|contact|products?|our\s+products|services|our\s+services|shop|store|catalog|catalogue|menu|search|login|sign\s+in|register|cart|checkout|faq|support|blog|news|logo|company\s+logo|site\s+logo|header\s+logo)\s*(?:[-|•–—:·»›]\s*)+(?=[A-Za-z0-9©(])/i, "");
      raw = raw.replace(/\b(?:skip\s+to\s+(?:main\s+)?content|skip\s+(?:to\s+)?navigation|skip\s+navigation|toggle\s+navigation|toggle\s+menu|open\s+menu|close\s+menu|main\s+menu)\b/gi, " ");

      raw = raw.replace(/^(?:(?:copyright|copy\.?|\(c\)|©)\s*)+(?:(?:19|20)\d{2}(?:\s*[-–—\/]\s*(?:19|20)?\d{2,4})?\s*)?(?:[,.:-]\s*)?(?:by\s+)?/i, "");
      raw = raw.replace(/\s*(?:[.,;|•·–—-]\s*)?(?:copyright|©|\(c\))(?:\s*(?:19|20)\d{2}(?:\s*[-–—\/]\s*(?:19|20)?\d{2,4})?)?(?:\s*[.,;|•·–—-]?\s*(?:all\s+rights?\s+reserved|all\s+right\s+reserved|rights?\s+reserved))?\s*$/i, "");
      raw = raw.replace(/\s*[.,;|•·–—-]?\s*(?:all\s+rights?\s+reserved|all\s+right\s+reserved|rights?\s+reserved)\b.*$/i, "");
      raw = raw.replace(/\s*(?:[-|•–—·.,;]\s*)?\b(?:powered\s+by|website\s+by|site\s+by|designed\s+by|developed\s+by|created\s+by|built\s+by|hosted\s+by|maintained\s+by)\b.*$/i, "");

      // Strip embedded emails, URLs, and phone/fax segments
      raw = raw.replace(/\s*(?:[-|•–—·,;]\s*)?\b(?:e-?mail|mail)\s*[:.]?\s*[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/gi, " ");
      raw = raw.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, " ");
      raw = raw.replace(/\s*(?:[-|•–—·,;]\s*)?\b(?:website|web|url)\s*[:.]\s*(?:https?:\/\/|www\.)\S+/gi, " ");
      raw = raw.replace(/\b(?:https?:\/\/|www\.)\S+/gi, " ");
      raw = raw.replace(/\s*(?:[-|•–—·,;]\s*)?\b(?:tel(?:ephone)?|phone|ph|fax|mob(?:ile)?|whatsapp|call\s+us)\s*[:.]\s*[+\d(][\d\s().+\/-]{5,}.*$/i, "");

      // Strip trailing slogan, brand duplicate, or non-Latin duplicate following a delimiter or period+space after a terminal corporate entity
      raw = raw.replace(/\b(?:ltd\.?|limited|inc\.?|incorporated|corp\.?|corporation|llc|llp|plc|gmbh(?!\s*&\s*co\b)|ag|s\.a\.|s\.r\.l\.|s\.p\.a\.|b\.v\.|n\.v\.|k\.k\.|pvt\.?\s+ltd\.?|pte\.?\s+ltd\.?|pty\.?\s+ltd\.?|proprietary\s+limited|sdn\.?\s+bhd\.?|bhd\.?)(?:\s*[-|•–—·:»›]\s*.*|\.\s+\S.*|\s+[\u4e00-\u9fff\u3400-\u4dbf\u3040-\u30ff\uac00-\ud7af\u0400-\u04ff\u0600-\u06ff].*)$/i, (match) => {
        return match.replace(/(?:\s*[-|•–—·:»›]\s*.*|\.\s+\S.*|\s+[\u4e00-\u9fff\u3400-\u4dbf\u3040-\u30ff\uac00-\ud7af\u0400-\u04ff\u0600-\u06ff].*)$/, "");
      });
      // Strip trailing CJK/Hangul/Kana duplicate when an English/Latin multi-word company name is already present
      raw = raw.replace(/^([A-Za-z0-9&'.,-]+\s+[A-Za-z0-9&'.,\s-]+?)\s+[\u4e00-\u9fff\u3400-\u4dbf\u3040-\u30ff\uac00-\ud7af]+.*$/, "$1");
      raw = raw.replace(/\s*[-|•–—·:»›]\s*(?:home(?:\s+page)?|homepage|official\s+(?:website|site|page)|welcome(?:\s+to\b.*)?|about(?:\s+us)?|contact(?:\s+us|\s+info(?:rmation)?)?|privacy\s+policy|terms\s+(?:of\s+(?:use|service)|&\s*conditions|and\s+conditions)|cookie\s+policy|sitemap|site\s+map|faq|support|careers|news|blog|shop|store|online\s+store|login|sign\s+in|register|cart|checkout|menu|logo)\b.*$/i, "");
      if (!/\b(?:ltd\.?|limited|inc\.?|incorporated|corp\.?|corporation|llc|llp|plc|gmbh)\b\s*$/i.test(raw)) {
        raw = raw.replace(/\s*[-|•–—·:»›]\s*(?:manufacturers?|suppliers?|exporters?|distributors?|wholesalers?|traders?)\b.*$/i, "");
      }
      raw = raw.replace(/\s+(?:privacy\s+policy|terms\s+(?:of\s+(?:use|service)|&\s*conditions|and\s+conditions)|cookie\s+policy|sitemap|site\s+map)\s*$/i, "");
      // Strip leading product/role SEO tagline before delimiter (e.g. "Voltage Transformer, Variac Transformer Manufacturer--Smile Electric Co., Ltd.")
      raw = raw.replace(/^.*?\b(?:manufacturers?|suppliers?|exporters?|distributors?|wholesalers?|traders?|factories|factory)\s*(?:--|::|\||•|–|—|»|›|\s+-\s+)\s*([A-Za-z0-9].{2,})$/i, "$1");
      raw = raw.replace(/\s+(?:company\s+logo|brand\s+logo|header\s+logo|footer\s+logo|site\s+logo|official\s+logo|logo)\s*$/i, "");
      raw = raw.trim();
    }

    // Strip trademark / registration symbols anywhere (®, ™, ℠, ©, (TM), (R), (C))
    raw = raw.replace(/[®™℠©]/g, " ").replace(/\(\s*(?:tm|r|reg|c)\s*\)/gi, " ");

    // 4. Remove brackets around secondary corporate terms, e.g. "Four C Plus (Internet) Company Limited" -> "Four C Plus Internet Company Limited"
    raw = raw.replace(/\(([^)]+)\)/g, " $1 ");
    raw = raw.replace(/\[([^\]]+)\]/g, " $1 ");

    // 5. Expand internal industry and descriptive abbreviations
    for (const item of INDUSTRY_EXPANSIONS) {
      raw = raw.replace(item.regex, item.replacement);
    }

    // 6. Expand legal corporate entity abbreviations
    for (const item of LEGAL_ENTITY_EXPANSIONS) {
      raw = raw.replace(item.regex, item.replacement);
    }

    // Clean multiple spaces (including tabs and line breaks) and trim
    raw = raw.replace(/\s+/g, " ").trim();

    // Clean duplicate commas if any, without inserting artificial commas
    raw = raw.replace(/\bCompany,\s*,+\s*Limited\b/g, "Company, Limited");

    // 7. Deduplicate repeated company name halves/segments, repeated N-word phrases, and consecutive duplicate words
    const normSeg = (s) => String(s || "").toLowerCase().replace(/[.,]+/g, "").replace(/\s+/g, " ").trim();

    // 7a. Delimiter-separated duplicates or containment (e.g. "Acme Limited | Acme Limited", "Acme Limited - Acme", "Acme - Acme Limited")
    const delimParts = raw.split(/\s*(?:\||•|–|—|\s+-\s+|\s+\/\s+|,\s+)\s*/).map(s => s.trim()).filter(Boolean);
    if (delimParts.length >= 2) {
      const n0 = normSeg(delimParts[0]);
      const n1 = normSeg(delimParts[1]);
      if (n0 && n1) {
        if (n0 === n1) {
          raw = delimParts[0];
        } else if (n1.startsWith(n0 + " ") && /\b(?:limited|incorporated|corporation|company|llc|llp|plc|gmbh|berhad)\b/i.test(delimParts[1])) {
          raw = delimParts[1];
        } else if (n0.startsWith(n1 + " ") && /\b(?:limited|incorporated|corporation|company|llc|llp|plc|gmbh|berhad)\b/i.test(delimParts[0])) {
          raw = delimParts[0];
        }
      }
    }

    // 7b. Repeated legal entity suffixes (including "Private Limited Limited" or "Company, Limited Limited")
    raw = raw.replace(/\b(Company,?\s*Limited)\s*,?\s*(?:\1|Limited)\b/gi, "$1");
    raw = raw.replace(/\b(Private\s+Limited|Proprietary\s+Limited|Sendirian\s+Berhad|Limited\s+Liability\s+Company|Limited\s+Liability\s+Partnership|Public\s+Limited\s+Company)\s*,?\s*(?:\1|Limited)\b/gi, "$1");
    raw = raw.replace(/\b(Limited|Incorporated|Corporation|Company|LLC|LLP|PLC|GmbH)\s*,?\s*\1\b/gi, "$1");

    // 7c. Exact or comma-variant repeated halves (e.g. "Acme Company, Limited Acme Company, Limited")
    const rawWords = raw.split(" ").filter(Boolean);
    if (rawWords.length >= 4 && rawWords.length % 2 === 0) {
      const half = rawWords.length / 2;
      const firstHalf = normSeg(rawWords.slice(0, half).join(" "));
      const secondHalf = normSeg(rawWords.slice(half).join(" "));
      if (firstHalf && firstHalf === secondHalf) {
        raw = rawWords.slice(0, half).join(" ");
      }
    }

    // 7d. Consecutive repeated multi-word phrases (N-grams from half-length down to 1 word)
    const wordsArr = raw.split(" ").filter(Boolean);
    const maxPhraseLen = Math.floor(wordsArr.length / 2);
    for (let n = maxPhraseLen; n >= 1; n--) {
      let i = 0;
      while (i + 2 * n <= wordsArr.length) {
        const segA = normSeg(wordsArr.slice(i, i + n).join(" "));
        const segB = normSeg(wordsArr.slice(i + n, i + 2 * n).join(" "));
        if (segA && segA === segB) {
          wordsArr.splice(i + n, n);
        } else {
          i++;
        }
      }
    }
    // 7e. Non-adjacent identical corporate prefix & suffix (e.g. "Divelbiss Corporation <noise> Divelbiss Corporation")
    if (wordsArr.length >= 5) {
      const maxEdgeLen = Math.floor(wordsArr.length / 2);
      for (let k = maxEdgeLen; k >= 2; k--) {
        const edgeA = normSeg(wordsArr.slice(0, k).join(" "));
        const edgeB = normSeg(wordsArr.slice(wordsArr.length - k).join(" "));
        if (edgeA && edgeA === edgeB && /\b(?:limited|incorporated|corporation|company|llc|llp|plc|gmbh|berhad)\b$/i.test(edgeA)) {
          wordsArr.splice(k);
          break;
        }
      }
    }
    raw = wordsArr.join(" ");

    // 8. Title Case the tokens while preserving special characters
    const words = raw.split(" ");
    const titleCasedWords = words.map(w => {
      // Check if word has attached punctuation
      const m = w.match(/^([("']*)(\S*?)([)"',.]*)$/);
      if (m) {
        const prefix = m[1] || "";
        const core = m[2] || "";
        const suffix = m[3] || "";
        return prefix + titleCaseToken(core, isAllCapsSource) + suffix;
      }
      return titleCaseToken(w, isAllCapsSource);
    });

    let result = titleCasedWords.join(" ");

    // 9. Remove any special characters from the beginning or at the end of the company name (while preserving internal commas, dots, &, -, ')
    result = result
      .replace(/^[^\p{L}\p{N}]+/u, "")
      .replace(/[^\p{L}\p{N}]+$/u, "")
      .trim();

    if (!result || /^(?:home|home\s+page|homepage|about\s+us|about|contact\s+us|contact|contact\s+information|products?|services|privacy\s+policy|terms\s+(?:of\s+(?:use|service)|&\s*conditions|and\s+conditions)|cookie\s+policy|sitemap|site\s+map|login|sign\s+in|register|cart|checkout|menu|search|logo|untitled|index|default|loading|just\s+a\s+moment|access\s+denied|404\s+not\s+found|page\s+not\s+found|n\/a|none|null|undefined|unknown)$/i.test(result)) {
      return "";
    }

    return result;
  }

  return {
    normalizeCompanyName,
    titleCaseToken
  };
})();

// Export for Node.js / module & Service Worker environments
if (typeof module !== "undefined" && module.exports) {
  module.exports = CompanyNormalizer;
}
if (typeof self !== "undefined") {
  self.CompanyNormalizer = CompanyNormalizer;
}
if (typeof globalThis !== "undefined") {
  globalThis.CompanyNormalizer = CompanyNormalizer;
}
