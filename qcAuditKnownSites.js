/**
 * qcAuditKnownSites.js
 * Standalone QC Verification & Audit Tool for knownWorkingSites.js
 *
 * Usage:
 *   node qcAuditKnownSites.js                  (Full offline audit of all entries -> qc_report.xlsx + qc_report.csv)
 *   node qcAuditKnownSites.js --live           (Also checks live HTTP status, Manufacturer priority, and restrictions)
 *   node qcAuditKnownSites.js --live --limit 50 (Limit live HTTP checks to first N entries)
 */

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const KnownWorkingSites = require("./knownWorkingSites.js");
const CrawlerEngine = require("./crawlerEngine.js");
const RestrictionValidator = require("./restrictionValidator.js");
const RestrictedSites = require("./restrictedSites.js");
const CompanyNormalizer = require("./companyNormalizer.js");

const WORKING_BIZ_TYPES = new Set([
  "Manufacturer",
  "Industrial Services",
  "Exporter",
  "Trader",
  "Distributer",
  "Supplier",
  "Wholesaler"
]);

const PROHIBITED_KW_RE = /\b(?:medical|medicine|pharma|pharmaceutical|hospital|clinic|dental|surgical|diagnostic|healthcare|food|foods|bakery|bake|beverage|drink|juice|coffee|tea|dairy|milk|meat|poultry|seafood|fish|flour|rice|spice|sugar|candy|chocolate|snack|catering|restaurant|wine|beer|brewery|distillery|alcohol|liquor|vodka|whisky|weapon|weapons|firearm|gun|guns|ammo|ammunition|rifle|pistol|sword|defence|defense|military|missile|aircraft|airplane|aerospace|aviation|airline|helicopter|marine|maritime|shipbuilding|shipyard|yacht|boat|veterinary|petfood|livestock|porn|adult|erotic|tobacco|cigarette|vape|cannabis|hemp|gambling|casino|betting)\b/i;

const COUNTRY_AT_END_RE = /,\s*(?:United States(?: Of America)?|USA|U\.S\.A\.|United Kingdom|UK|Canada|Australia|China|Taiwan|India|Malaysia|Germany|Italy|France|Japan|South Korea|Republic Of Korea|Thailand|Vietnam|Indonesia|Brazil|Mexico|Spain|Netherlands|Switzerland|Poland|Turkey|Türkiye|United Arab Emirates|South Africa|New Zealand)\s*$/i;

const GENUINE_POSTCODE_RE = /(?:,\s*\d{4,6}\s*$|\b\d{5}\s+(?:Milano|Turin|Roma|Napoli|Dresden|Hamburg|Verona|Reggio Emilia|Schwäbisch Gmünd|Shah Alam|Bayan Lepas|Port Klang|Kuala Lumpur|Johor Bahru|Mandra|Kemalpaşa)\b|\b[A-Z]{1,2}\d[A-Z0-9]?\s*\d[A-Z]{2}\b|\b\d{3}\s*,\s*(?:Taipei|Taichung|Tainan|Kaohsiung|Taoyuan|Hsinchu|New Taipei))/i;

const UNEXPANDED_ADDR_ABBR_RE = /\b(?:St|Rd|Ave|Blvd|Pkwy|Ste|Bldg|Dist)\.(?:\s|$|,)|\bP\.?\s*O\.?\s*Box\b/i;
const SAINT_CITY_RE = /\bSt\.\s+(?:Louis|Paul|Petersburg|John|Charles|Clair|Joseph|Mary|Anne|George|Thomas|James|Luke|Peter|Mark|Andrew|Patrick|Michael|Francis|Anthony|David|Stephen|Lawrence|Vincent|Martin|Nicholas|Elizabeth|Catherine|Helena|Augustine|Cloud|Croix|Lucie)\b/i;

function auditEntry(domain, e, dupMaps) {
  const issues = [];
  const severities = [];

  const flag = (severity, category, detail) => {
    severities.push(severity);
    issues.push(`[${severity}] ${category}: ${detail}`);
  };

  // 1. Website Status & Business Type
  if (e.websiteStatus !== "Working") {
    flag("HIGH", "WebsiteStatus", `Expected Working, got "${e.websiteStatus}"`);
  }
  if (!WORKING_BIZ_TYPES.has(e.businessType)) {
    flag("HIGH", "BusinessType", `Non-working or invalid businessType "${e.businessType}"`);
  } else if (
    e.businessType !== "Manufacturer" &&
    /\b(?:Manufacturing|Manufacturer|Factory|Foundry|Fabrication)\b/i.test(e.companyName || "")
  ) {
    flag("MEDIUM", "BusinessType", `Manufacturer-first priority check: name "${e.companyName}" vs "${e.businessType}"`);
  }

  // 2. Prohibited / Restricted Categories
  const rsCheck = RestrictedSites.isRestrictedImageSite(`https://${domain}/`);
  if (rsCheck && rsCheck.restricted) {
    flag("HIGH", "RestrictedSite", `Domain is in restrictedSites.js (${rsCheck.matchedDomain || domain})`);
  }
  const domainNameTxt = `${domain.replace(/[-.]/g, " ")} ${e.companyName || ""}`;
  const kwMatch = domainNameTxt.match(PROHIBITED_KW_RE);
  if (kwMatch) {
    flag("HIGH", "ProhibitedKeyword", `Matched "${kwMatch[0]}" in domain/companyName`);
  }

  // 3. Company Profile & Products
  if (e.companyProfile !== "Available") {
    flag("HIGH", "CompanyProfile", `Expected Available, got "${e.companyProfile}"`);
  }
  for (const field of ["numberOfProducts", "productImages", "numberOfProductDescriptions"]) {
    const val = String(e[field] || "").trim();
    if (!val || val === "0" || val === "Not Available") {
      flag("HIGH", "Products", `Missing/zero ${field}: "${val}"`);
    }
  }

  // 4. Company Name QC
  const cn = String(e.companyName || "").trim();
  if (!cn || cn === "Not Available") {
    flag("HIGH", "CompanyName", "Missing companyName");
  } else {
    if (/[()\[\]{}]/.test(cn)) {
      flag("HIGH", "CompanyName", `Contains brackets: "${cn}"`);
    }
    if (/[,.;:\-–—\/\\©®™•|]$/.test(cn)) {
      flag("HIGH", "CompanyName", `Trailing punctuation/symbol: "${cn}"`);
    }
    if (/[|•·»›]|\s+[-–—]\s+/.test(cn)) {
      flag("MEDIUM", "CompanyName", `Possible SEO separator/tagline: "${cn}"`);
    }
    if (/\.(?:com|net|org|co\.uk|com\.au|com\.tw|cn|de|in|sg|my|hk)\b/i.test(cn)) {
      flag("MEDIUM", "CompanyName", `Domain-like companyName: "${cn}"`);
    }
    if (CompanyNormalizer && CompanyNormalizer.normalizeCompanyName) {
      const normCn = CompanyNormalizer.normalizeCompanyName(cn);
      if (normCn.toLowerCase() !== cn.toLowerCase()) {
        flag("LOW", "CompanyName", `Possible unexpanded/normalizable form -> "${normCn}"`);
      }
    }
  }

  // 5. Company Address QC (Postal, Country, Brackets, P.O. Box, Commas, Abbreviations)
  const addr = String(e.companyAddress || "").trim();
  if (!addr || addr === "Not Available" || addr.length < 8) {
    flag("HIGH", "CompanyAddress", `Missing or city-only/too-short address: "${addr}"`);
  } else {
    if (/[()\[\]{}]/.test(addr)) {
      flag("HIGH", "CompanyAddress", `Contains brackets: "${addr}"`);
    }
    if (/[,.;:\-–—\/\\]$/.test(addr)) {
      flag("HIGH", "CompanyAddress", `Trailing special character: "${addr}"`);
    }
    if (/@|https?:\/\/|\b(?:tel|fax|phone)\b/i.test(addr)) {
      flag("HIGH", "CompanyAddress", `Contains email/URL/phone noise: "${addr}"`);
    }
    if (e.countryName !== "Singapore" && COUNTRY_AT_END_RE.test(addr)) {
      flag("HIGH", "CompanyAddress", `Trailing country name in address: "${addr}"`);
    }
    if (GENUINE_POSTCODE_RE.test(addr)) {
      flag("HIGH", "CompanyAddress", `Contains postal code: "${addr}"`);
    }
    if (UNEXPANDED_ADDR_ABBR_RE.test(addr) && !SAINT_CITY_RE.test(addr)) {
      flag("MEDIUM", "CompanyAddress", `Unexpanded address abbreviation (e.g. Rd./St./P.O. Box): "${addr}"`);
    }
  }

  // 6. Country, State, City QC
  if (!e.countryName || e.countryName === "Not Available") {
    flag("HIGH", "Country", "Missing countryName");
  }
  if (!["Available", "Not Available"].includes(e.state)) {
    flag("HIGH", "State", `Invalid state "${e.state}"`);
  }
  if (!["Available", "Not Available"].includes(e.city)) {
    flag("HIGH", "City", `Invalid city "${e.city}"`);
  }
  if (e.countryName === "Hong Kong") {
    flag("HIGH", "Country", "Hong Kong must use countryName=\"China\" with state=\"Available\", city=\"Available\"");
  }
  if (e.countryName === "China" && /\bHong\s+Kong\b/i.test(addr) && (e.state !== "Available" || e.city !== "Available")) {
    flag("HIGH", "HongKongSAR", `Hong Kong address must have state=Available & city=Available (got ${e.state}/${e.city})`);
  }
  if (CrawlerEngine && CrawlerEngine.classifyStateAndCityFromAddress && addr.includes(",")) {
    const sc = CrawlerEngine.classifyStateAndCityFromAddress(addr, e.countryName || "");
    if (e.countryName === "United States Of America" && (sc.state !== e.state || sc.city !== e.city)) {
      flag("MEDIUM", "StateCityQC", `US Gazetteer/QC mismatch: stored ${e.state}/${e.city} vs expected ${sc.state}/${sc.city}`);
    }
  }

  // 7. Email, Secondary Email, Phone & Duplicates QC
  const em = String(e.emailId || "").trim();
  if (!em || em === "Not Available" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
    flag("HIGH", "Email", `Invalid or missing emailId: "${em}"`);
  }
  if (e.secondaryEmailId && e.secondaryEmailId === em) {
    flag("HIGH", "SecondaryEmail", `secondaryEmailId duplicates emailId: "${em}"`);
  }
  const ph = String(e.phoneNumber || "").trim();
  if (!ph || ph === "Not Available" || !/^\d{5,15}$/.test(ph)) {
    flag("HIGH", "Phone", `Invalid or missing phoneNumber: "${ph}"`);
  }
  if (dupMaps.companyName.get(cn.toLowerCase()) > 1) {
    flag("LOW", "DuplicateCompany", `companyName shared across ${dupMaps.companyName.get(cn.toLowerCase())} domains`);
  }
  if (em && dupMaps.emailId.get(em.toLowerCase()) > 1) {
    flag("LOW", "DuplicateEmail", `emailId shared across ${dupMaps.emailId.get(em.toLowerCase())} domains`);
  }
  if (ph && dupMaps.phoneNumber.get(ph) > 1) {
    flag("LOW", "DuplicatePhone", `phoneNumber shared across ${dupMaps.phoneNumber.get(ph)} domains`);
  }

  const maxSeverity = severities.includes("HIGH")
    ? "HIGH"
    : (severities.includes("MEDIUM") ? "MEDIUM" : (severities.includes("LOW") ? "LOW" : "PASS"));

  return {
    domain,
    qcStatus: maxSeverity === "PASS" ? "PASS" : "FLAGGED",
    severity: maxSeverity,
    issueCount: issues.length,
    issues: issues.join(" | "),
    websiteStatus: e.websiteStatus,
    businessType: e.businessType,
    companyProfile: e.companyProfile,
    companyName: e.companyName,
    companyAddress: e.companyAddress,
    countryName: e.countryName,
    state: e.state,
    city: e.city,
    emailId: e.emailId,
    secondaryEmailId: e.secondaryEmailId || "",
    phoneNumber: e.phoneNumber,
    numberOfProducts: e.numberOfProducts,
    productImages: e.productImages,
    numberOfProductDescriptions: e.numberOfProductDescriptions
  };
}

async function liveCheckEntry(row) {
  for (const u of [`https://www.${row.domain}/`, `https://${row.domain}/`]) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 5000);
      const resp = await fetch(u, { signal: ctrl.signal, headers: { "User-Agent": "Mozilla/5.0" } });
      clearTimeout(timer);
      if (!resp.ok) continue;
      const html = await resp.text();
      const text = CrawlerEngine.cleanHtmlToText(html);
      const liveIssues = [];
      const inferredBiz = CrawlerEngine.inferBusinessTypeFromText(html, text);
      if (inferredBiz === "Manufacturer" && row.businessType !== "Manufacturer") {
        liveIssues.push(`[HIGH] LiveBusinessType: Live site has Manufacturer signal (stored "${row.businessType}")`);
      }
      if (RestrictionValidator && RestrictionValidator.detectTextRestrictions) {
        const restr = RestrictionValidator.detectTextRestrictions(text, u, "home");
        if (restr) {
          liveIssues.push(`[HIGH] LiveRestriction: ${restr.category || restr.matchedTerm || "Restricted"}`);
        }
      }
      return {
        ...row,
        liveHttp: resp.status,
        liveInferredBiz: inferredBiz,
        issues: [row.issues, ...liveIssues].filter(Boolean).join(" | "),
        qcStatus: (row.qcStatus === "FLAGGED" || liveIssues.length > 0) ? "FLAGGED" : "PASS"
      };
    } catch (_) {}
  }
  return { ...row, liveHttp: "UNREACHABLE", liveInferredBiz: "" };
}

(async () => {
  const args = process.argv.slice(2);
  const doLive = args.includes("--live");
  const limitIdx = args.indexOf("--limit");
  const liveLimit = limitIdx !== -1 ? parseInt(args[limitIdx + 1], 10) || 100 : Infinity;

  const entries = Object.entries(KnownWorkingSites.ENTRIES);
  const dupMaps = {
    companyName: new Map(),
    emailId: new Map(),
    phoneNumber: new Map()
  };
  for (const [, e] of entries) {
    const cn = String(e.companyName || "").trim().toLowerCase();
    const em = String(e.emailId || "").trim().toLowerCase();
    const ph = String(e.phoneNumber || "").trim();
    if (cn) dupMaps.companyName.set(cn, (dupMaps.companyName.get(cn) || 0) + 1);
    if (em) dupMaps.emailId.set(em, (dupMaps.emailId.get(em) || 0) + 1);
    if (ph) dupMaps.phoneNumber.set(ph, (dupMaps.phoneNumber.get(ph) || 0) + 1);
  }

  let rows = entries.map(([domain, e]) => auditEntry(domain, e, dupMaps));

  if (doLive) {
    const targetSlice = rows.slice(0, liveLimit);
    const liveChecked = [];
    for (let i = 0; i < targetSlice.length; i += 15) {
      liveChecked.push(...await Promise.all(targetSlice.slice(i, i + 15).map(liveCheckEntry)));
    }
    rows = [...liveChecked, ...rows.slice(targetSlice.length)];
  }

  const flagged = rows.filter(r => r.qcStatus === "FLAGGED");
  const bySeverity = {
    HIGH: flagged.filter(r => r.severity === "HIGH").length,
    MEDIUM: flagged.filter(r => r.severity === "MEDIUM").length,
    LOW: flagged.filter(r => r.severity === "LOW").length
  };

  console.log("=== QC AUDIT SUMMARY ===");
  console.log("Total audited:", rows.length);
  console.log("PASS:", rows.length - flagged.length);
  console.log("FLAGGED:", flagged.length, bySeverity);

  // Export qc_report.csv (flagged rows first)
  const sortedFlagged = [...flagged].sort((a, b) => {
    const rank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    return (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3);
  });

  const csvCols = [
    "domain", "qcStatus", "severity", "issueCount", "issues",
    "websiteStatus", "businessType", "companyProfile", "companyName",
    "companyAddress", "countryName", "state", "city",
    "emailId", "secondaryEmailId", "phoneNumber",
    "numberOfProducts", "productImages", "numberOfProductDescriptions"
  ];
  const escCsv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csvLines = [
    csvCols.join(","),
    ...sortedFlagged.map(r => csvCols.map(c => escCsv(r[c])).join(","))
  ];
  fs.writeFileSync(path.join(__dirname, "qc_report.csv"), csvLines.join("\n"), "utf8");
  console.log("Wrote qc_report.csv with", sortedFlagged.length, "flagged rows.");

  // Export qc_report.xlsx with Summary + Flagged QC Rows + QC Rules & Instructions sheets
  const tmpJson = path.join(__dirname, "qc_report_data.json");
  fs.writeFileSync(tmpJson, JSON.stringify({ total: rows.length, pass: rows.length - flagged.length, bySeverity, flagged: sortedFlagged }), "utf8");
  try {
    const pyScript = `
import json, openpyxl
from openpyxl.styles import Font, PatternFill

with open("qc_report_data.json", "r", encoding="utf-8") as f:
    data = json.load(f)

wb = openpyxl.Workbook()

# Sheet 1: QC Summary
ws_sum = wb.active
ws_sum.title = "QC Summary"
ws_sum.append(["Metric", "Count"])
ws_sum.append(["Total Audited Sites", data["total"]])
ws_sum.append(["Passed (No Issues)", data["pass"]])
ws_sum.append(["Flagged (Total)", len(data["flagged"])])
ws_sum.append(["HIGH Severity", data["bySeverity"]["HIGH"]])
ws_sum.append(["MEDIUM Severity", data["bySeverity"]["MEDIUM"]])
ws_sum.append(["LOW Severity", data["bySeverity"]["LOW"]])

# Sheet 2: Flagged QC Rows
ws_flag = wb.create_sheet("Flagged QC Rows")
cols = ${JSON.stringify(csvCols)}
ws_flag.append(cols)
for cell in ws_flag[1]:
    cell.font = Font(bold=True, color="FFFFFF")
    cell.fill = PatternFill(start_color="1F4E78", end_color="1F4E78", fill_type="solid")
for r in data["flagged"]:
    ws_flag.append([r.get(c, "") for c in cols])

# Sheet 3: QC Rules & Instructions
ws_rules = wb.create_sheet("QC Rules & Instructions")
ws_rules.append(["Rule Area", "Requirement (Agreement & Instruction Sheet)"])
rules = [
    ["1. Website Status & Eligibility", "Only Manufacturer, Industrial Services, Exporter, Trader, Distributer, Supplier, Wholesaler are Working. Service Provider, Online Shopping, Restricted Site, Other are Not Working."],
    ["2. Prohibited Categories (Not Allowed)", "Do NOT work on Porn/Adult, Medicine, Medical, Hospital, Food, Weapons (Knife), Defence, Aircraft, Aerospace, Marine, Ship, Chemical, Alcohol, Animals (text, menu, or images)."],
    ["3. Business Type (Manufacturer Priority)", "If the company manufactures or produces products (even if it also distributes/supplies/exports/wholesales/trades), ALWAYS select Manufacturer ONLY."],
    ["4. Company Name (All Pages & Legal Format)", "Check ALL pages (Footer copyright, Privacy Policy, Terms & Conditions, Legal/Imprint, About Us, Contact Us, Header/Logo). Full legal form (Private Limited, Incorporated, Company, Limited, etc.), no brackets, no trailing punctuation, no SEO taglines, no Group Name unless company name is unavailable."],
    ["5. Company Address (Zero Invented Commas)", "Preserve source punctuation only. Join line breaks with a single space, NEVER invent commas. Remove postal code, country name, company name, brackets, and trailing special chars. Prioritize Headquarter (or complete branch per NOTE 4)."],
    ["6. Embed Map (Iframe Only)", "Only use embedded <iframe> Google Maps for address merging/verification (not inline JS map snippets). Preserve P.O. Box / Post Office Box numbers when present."],
    ["7. Number Formatting", "No.1 -> Number1 (no space); No. 1 -> Number 1 (keep space as on source website)."],
    ["8. State & City QC Classification", "City, Town, District, Municipality, Township -> City Available. Village, Borough, Hamlet, CDP, Unincorporated Community, Neighborhood, Suburb, Locality, Residential Area -> City Not Available. Country capital -> both City and State Available."],
    ["9. Hong Kong SAR Rule", "For Hong Kong addresses: countryName = China, state = Available, city = Available, and keep Hong Kong in companyAddress."],
    ["10. Mandatory Fields & Contacts", "All fields mandatory except secondaryEmailId (optional; must not duplicate emailId). Phone must be digits only."]
]
for row in rules:
    ws_rules.append(row)

wb.save("qc_report.xlsx")
print("Saved qc_report.xlsx successfully")
`;
    execFileSync("python", ["-c", pyScript], { stdio: "inherit" });
  } finally {
    if (fs.existsSync(tmpJson)) fs.unlinkSync(tmpJson);
  }
})();
