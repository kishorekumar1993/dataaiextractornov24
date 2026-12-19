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
    { regex: /\b(?:co\.\s*,\s*ltd\.?|co\s*,\s*ltd\.?)\b/gi, replacement: "Company, Limited" },
    { regex: /\b(?:co\.\s*ltd\.?|co\s+ltd\.?)\b/gi, replacement: "Company Limited" },
    { regex: /\b(?:pvt\.,?\s*ltd\.?|pvt\s+ltd\.?|private\s+ltd\.?)\b/gi, replacement: "Private Limited" },
    { regex: /\b(?:pte\.,?\s*ltd\.?|pte\s+ltd\.?)\b/gi, replacement: "Private Limited" },
    { regex: /(?:\(\s*pty\.?\s*\)\s*,?\s*ltd\.?|\b(?:pty\.,?\s*ltd\.?|pty\s+ltd\.?))\b/gi, replacement: "Proprietary Limited" },
    { regex: /\b(?:sdn\.,?\s*bhd\.?|sdn\s+bhd\.?)\b/gi, replacement: "Sendirian Berhad" },
    { regex: /\b(?:s\.a\.\s+de\s+c\.v\.|sa\s+de\s+cv)\b/gi, replacement: "Sociedad Anónima De Capital Variable" },
    { regex: /\bgmbh\s*&\s*co\.?\s*kg\b/gi, replacement: "Gesellschaft Mit Beschränkter Haftung & Co. KG" },
    
    // Single legal types
    { regex: /\b(?:co\.|co(?=\s+(?:limited|ltd\.?|inc\.?|corp\.?)|$))(?=\s|,|$)/gi, replacement: "Company" },
    { regex: /\b(?:ltd\.|ltd)(?=\s|,|$)/gi, replacement: "Limited" },
    { regex: /\b(?:pty\.|pty)(?=\s|,|$)/gi, replacement: "Proprietary" },
    { regex: /\b(?:pvt\.|pvt|pte\.|pte)(?=\s|,|$)/gi, replacement: "Private" },
    { regex: /\b(?:inc\.|inc)(?=\s|,|$)/gi, replacement: "Incorporated" },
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
    { regex: /\b(?:ag\.?)(?=\s|,|$)/gi, replacement: "Aktiengesellschaft" },
    { regex: /(?<!\.)\b(?:s\.a\.r\.l\.|sarl\.?)(?=\s|,|$)/gi, replacement: "Société À Responsabilité Limitée" },
    { regex: /(?<!\.)\b(?:s\.a\.s\.|sas\.?)(?=\s|,|$)/gi, replacement: "Société Par Actions Simplifiée" },
    { regex: /(?<!\.)\b(?:s\.a\.c\.|sac\.?)(?=\s|,|$)/gi, replacement: "Sociedad Anónima Cerrada" },
    { regex: /(?<!\.)\b(?:s\.a\.|sa\.?)(?=\s|,|$)/gi, replacement: "Société Anonyme" },
    { regex: /(?<!\.)\b(?:s\.p\.a\.|spa\.?)(?=\s|,|$)/gi, replacement: "Società Per Azioni" },
    { regex: /(?<!\.)\b(?:s\.r\.l\.|srl\.?)(?=\s|,|$)/gi, replacement: "Società A Responsabilità Limitata" },
    { regex: /(?<!\.)\b(?:s\.r\.o\.|sro\.?)(?=\s|,|$)/gi, replacement: "Společnost S Ručením Omezeným" },
    { regex: /\b(?:sp\.\s*z\s*o\.o\.)(?=\s|,|$)/gi, replacement: "Spółka Z Ograniczoną Odpowiedzialnością" },
    { regex: /\b(?:d\.o\.o\.)(?=\s|,|$)/gi, replacement: "Društvo S Ograničenom Odgovornošću" },
    { regex: /\b(?:ltda\.|ltda|lda\.|lda)(?=\s|,|$)/gi, replacement: "Limitada" },
    { regex: /(?<!\.)\b(?:s\.l\.|sl\.?)(?=\s|,|$)/gi, replacement: "Sociedad Limitada" },
    { regex: /(?<!\.)\b(?:b\.v\.|bv\.?)(?=\s|,|$)/gi, replacement: "Besloten Vennootschap" },
    { regex: /(?<!\.)\b(?:n\.v\.|nv\.?)(?=\s|,|$)/gi, replacement: "Naamloze Vennootschap" },
    { regex: /(?<!\.)\b(?:k\.k\.)(?=\s|,|$)/gi, replacement: "Kabushiki Kaisha" },
    { regex: /(?<!\.)\b(?:y\.k\.)(?=\s|,|$)/gi, replacement: "Yūgen Kaisha" }
  ];

  // Industry / descriptive abbreviation expansions
  const INDUSTRY_EXPANSIONS = [
    { regex: /\b(?:mfg\.|mfg)(?=\s|,|&|\/|$)/gi, replacement: "Manufacturing" },
    { regex: /\b(?:mfr\.|mfr)(?=\s|,|&|\/|$)/gi, replacement: "Manufacturer" },
    { regex: /\b(?:mfrs\.|mfrs)(?=\s|,|&|\/|$)/gi, replacement: "Manufacturers" },
    { regex: /\b(?:ind\.)(?=\s|,|&|\/|$)/gi, replacement: "Industrial" },
    { regex: /\b(?:inds\.|inds)(?=\s|,|&|\/|$)/gi, replacement: "Industries" },
    { regex: /\b(?:tech\.?|technol\.?)(?=\s|,|&|\/|$)/gi, replacement: "Technology" },
    { regex: /\b(?:intl\.|intl|int'l)(?=\s|,|&|\/|$)/gi, replacement: "International" },
    { regex: /\b(?:grp\.|grp)(?=\s|,|&|\/|$)/gi, replacement: "Group" },
    { regex: /\b(?:eng\.|eng|engg\.|engg)(?=\s|,|&|\/|$)/gi, replacement: "Engineering" },
    { regex: /\b(?:ent\.|ents\.|ents)(?=\s|,|&|\/|$)/gi, replacement: "Enterprises" },
    { regex: /\b(?:sol\.|sols\.|sols)(?=\s|,|&|\/|$)/gi, replacement: "Solutions" },
    { regex: /\b(?:sys\.|sys)(?=\s|,|&|\/|$)/gi, replacement: "Systems" },
    { regex: /\b(?:serv\.|svc\.|svcs\.|svcs)(?=\s|,|&|\/|$)/gi, replacement: "Services" },
    { regex: /\b(?:prod\.|prods\.|prods)(?=\s|,|&|\/|$)/gi, replacement: "Products" },
    { regex: /\b(?:dev\.?)(?=\s|,|&|\/|$)/gi, replacement: "Development" },
    { regex: /\b(?:chem\.)(?=\s|,|&|\/|$)/gi, replacement: "Chemical" },
    { regex: /\b(?:equip\.|equip|eqpt\.|eqpt)(?=\s|,|&|\/|$)/gi, replacement: "Equipment" },
    { regex: /\b(?:assoc\.|assoc)(?=\s|,|&|\/|$)/gi, replacement: "Associates" },
    { regex: /\b(?:bros\.|bros)(?=\s|,|&|\/|$)/gi, replacement: "Brothers" },
    { regex: /\b(?:const\.?|constr\.?)(?=\s|,|&|\/|$)/gi, replacement: "Construction" },
    { regex: /\b(?:comm\.|comms\.)(?=\s|,|&|\/|$)/gi, replacement: "Communications" },
    { regex: /\b(?:coml\.|comml\.)(?=\s|,|&|\/|$)/gi, replacement: "Commercial" },
    { regex: /\b(?:dist\.|distr\.?)(?=\s|,|&|\/|$)/gi, replacement: "Distribution" },
    { regex: /\b(?:elec\.?)(?=\s|,|&|\/|$)/gi, replacement: "Electrical" },
    { regex: /\b(?:electr\.?)(?=\s|,|&|\/|$)/gi, replacement: "Electronics" },
    { regex: /\b(?:fab\.?)(?=\s|,|&|\/|$)/gi, replacement: "Fabrication" },
    { regex: /\b(?:instr\.?|instrs\.?)(?=\s|,|&|\/|$)/gi, replacement: "Instruments" },
    { regex: /\b(?:lab\.?)(?=\s|,|&|\/|$)/gi, replacement: "Laboratory" },
    { regex: /\b(?:labs\.?)(?=\s|,|&|\/|$)/gi, replacement: "Laboratories" },
    { regex: /\b(?:mach\.?)(?=\s|,|&|\/|$)/gi, replacement: "Machinery" },
    { regex: /\b(?:mat\.|matl\.?)(?=\s|,|&|\/|$)/gi, replacement: "Material" },
    { regex: /\b(?:matls\.?)(?=\s|,|&|\/|$)/gi, replacement: "Materials" },
    { regex: /\b(?:mech\.?)(?=\s|,|&|\/|$)/gi, replacement: "Mechanical" },
    { regex: /\b(?:mgmt\.|mgmt)(?=\s|,|&|\/|$)/gi, replacement: "Management" },
    { regex: /\b(?:natl\.?|nat'l)(?=\s|,|&|\/|$)/gi, replacement: "National" },
    { regex: /\b(?:pkg\.?)(?=\s|,|&|\/|$)/gi, replacement: "Packaging" },
    { regex: /\b(?:prec\.?)(?=\s|,|&|\/|$)/gi, replacement: "Precision" },
    { regex: /\b(?:sci\.?)(?=\s|,|&|\/|$)/gi, replacement: "Scientific" },
    { regex: /\b(?:std\.?)(?=\s|,|&|\/|$)/gi, replacement: "Standard" },
    { regex: /\b(?:struct\.?)(?=\s|,|&|\/|$)/gi, replacement: "Structural" },
    { regex: /\b(?:telecom\.?|telecomm\.?)(?=\s|,|&|\/|$)/gi, replacement: "Telecommunications" },
    { regex: /\b(?:transp\.?)(?=\s|,|&|\/|$)/gi, replacement: "Transportation" },
    { regex: /\b(?:whsle\.?)(?=\s|,|&|\/|$)/gi, replacement: "Wholesale" },
    { regex: /\b(?:hdwe\.?|hdw\.?)(?=\s|,|&|\/|$)/gi, replacement: "Hardware" },
    { regex: /\b(?:auto\.?)(?=\s|,|&|\/|$)/gi, replacement: "Automotive" },
    { regex: /\b(?:aero\.?)(?=\s|,|&|\/|$)/gi, replacement: "Aerospace" },
    { regex: /\b(?:agri\.?)(?=\s|,|&|\/|$)/gi, replacement: "Agricultural" },
    { regex: /\b(?:env\.?)(?=\s|,|&|\/|$)/gi, replacement: "Environmental" },
    { regex: /\b(?:fin\.?)(?=\s|,|&|\/|$)/gi, replacement: "Financial" },
    { regex: /\b(?:gen\.?)(?=\s|,|&|\/|$)/gi, replacement: "General" },
    { regex: /\b(?:log\.?)(?=\s|,|&|\/|$)/gi, replacement: "Logistics" },
    { regex: /\b(?:med\.?)(?=\s|,|&|\/|$)/gi, replacement: "Medical" },
    { regex: /\b(?:pharm\.?)(?=\s|,|&|\/|$)/gi, replacement: "Pharmaceutical" },
    { regex: /\b(?:mktg\.|mktg)(?=\s|,|&|\/|$)/gi, replacement: "Marketing" },
    { regex: /\b(?:ops\.?)(?=\s|,|&|\/|$)/gi, replacement: "Operations" },
    { regex: /\b(?:dept\.?)(?=\s|,|&|\/|$)/gi, replacement: "Department" },
    { regex: /\b(?:div\.?)(?=\s|,|&|\/|$)/gi, replacement: "Division" },
    { regex: /\b(?:coop\.?)(?=\s|,|&|\/|$)/gi, replacement: "Cooperative" }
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

    // 1. Decode HTML entities and re-trim non-ASCII whitespace before computing isAllCapsSource
    raw = raw.replace(/&nbsp;/g, " ")
             .replace(/&amp;/g, "&")
             .replace(/&lt;/g, "<")
             .replace(/&gt;/g, ">")
             .replace(/&quot;/g, '"')
             .replace(/&#39;/g, "'")
             .replace(/&#8217;/g, "'")
             .replace(/&#8216;/g, "'")
             .replace(/&#8220;/g, '"')
             .replace(/&#8221;/g, '"')
             .replace(/&#8211;/g, "-")
             .replace(/&#(\d+);/g, (m, dec) => String.fromCharCode(dec))
             .replace(/&#x([0-9a-f]+);/gi, (m, hex) => String.fromCharCode(parseInt(hex, 16)))
             .replace(/^[\s\u00A0]+|[\s\u00A0]+$/g, "");
    if (!raw) return "";
    if (raw.toLowerCase() === "not available") return "Not Available";
    const isAllCapsSource = raw === raw.toUpperCase() && /[A-Z]/.test(raw) && raw.split(/\s+/).length >= 2;

    // 2. Strip copyright headers and common trailing clutter
    // e.g. "© 2024 Lamb's Signs Ltd. All rights reserved." -> "Lamb's Signs Ltd"
    raw = raw.replace(/^(?:copyright|\(c\)|©)\s*(?:\d{4})?\s*,?\s*/i, "");
    raw = raw.replace(/\s*(?:all\s+rights?\s+reserved|all\s+right\s+reserved).*$/i, "");
    // Strip trailing slogan or description following a delimiter after a terminal corporate entity
    raw = raw.replace(/\b(?:ltd\.?|limited|inc\.?|incorporated|corp\.?|corporation|llc|llp|plc|gmbh|pvt\.?\s+ltd\.?|pte\.?\s+ltd\.?|pty\.?\s+ltd\.?|proprietary\s+limited|sdn\.?\s+bhd\.?|bhd\.?)\s*[-|•–—]\s*.*$/i, (match) => {
      return match.replace(/\s*[-|•–—]\s*.*$/, "");
    });
    raw = raw.replace(/\s*[-|•–—]\s*(?:home|official\s+website|welcome|about\s+us|contact\s+us)\b.*$/i, "");
    if (!/\b(?:ltd\.?|limited|inc\.?|incorporated|corp\.?|corporation|llc|llp|plc|gmbh)\b\s*$/i.test(raw)) {
      raw = raw.replace(/\s*[-|•–—]\s*(?:manufacturer|supplier)\b.*$/i, "");
    }

    // 3. Remove leading labels & accessibility/nav/page-title noise: "Company Name:", "Welcome to ", "Home - ", "Contact Us | "
    raw = raw.replace(/^(?:company\s+name|business\s+name|legal\s+name|name|welcome\s+to)\s*[:\-]?\s*/i, "");
    raw = raw.replace(/^(?:home|home\s+page|about\s+us|contact\s+us|contact|products?)\s*(?:[-|•–—:]\s*)+(?=[A-Za-z0-9])/i, "");
    raw = raw.replace(/\b(?:skip\s+to\s+(?:main\s+)?content|skip\s+(?:to\s+)?navigation|toggle\s+navigation)\b/gi, " ");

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
      .replace(/^[^A-Za-z0-9À-ÖØ-öø-ÿ\u4e00-\u9fff]+/, "")
      .replace(/[^A-Za-z0-9À-ÖØ-öø-ÿ\u4e00-\u9fff]+$/, "")
      .trim();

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
