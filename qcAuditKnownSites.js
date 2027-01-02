/**
 * qcAuditKnownSites.js
 * Standalone QC Verification & Audit Tool for knownWorkingSites.js
 * Aligned with Kistone Digital Technology Solution Pvt. Ltd. Agreement & Instruction Sheet.
 *
 * Usage:
 *   node qcAuditKnownSites.js                  (Full offline audit -> qc_report.xlsx + qc_report.csv)
 *   node qcAuditKnownSites.js --live           (Also checks live HTTP, FB/LinkedIn links, Iframe Maps, Manufacturer priority, Restrictions)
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
const SAINT_CITY_RE = /\bSt\.\s+(?:Louis|Paul|Petersburg|John|Charles|Clair|Joseph|Mary|Anne|George|Thomas|James|Luke|Peter|Mark|Andrew|Patrick|Michael|Francis|Anthony|David|Stephen|Lawrence|Vincent|Martin|Nicholas|Elizabeth|Catherine|Helena|Augustine|Cloud|Croix|Lucie|Helens)\b/i;

const FREE_PLATFORM_RE = /\.(?:wordpress\.com|wixsite\.com|wix\.com|blogspot\.com|weebly\.com|squarespace\.com|shopify\.com|godaddysites\.com)$/i;

function isCountryAwareTollFree(ph, country) {
  const c = String(country || "").trim().toLowerCase();
  const p = String(ph || "").trim();
  if (!p) return false;
  if (/^00800/.test(p)) return true;
  if (c === "united states of america" || c === "canada") {
    return /^1?8(?:00|88|77|66|55|44|33)\d{7}$/.test(p);
  }
  if (c === "united kingdom" || c === "england" || c === "scotland" || c === "wales" || c === "northern ireland") {
    return /^0?(?:800|808|500)\d{6,7}$/.test(p);
  }
  if (c === "india") {
    return /^(?:1800|1860)\d{6,7}$/.test(p);
  }
  if (c === "china") {
    return /^(?:400|800)\d{7}$/.test(p);
  }
  if (c === "taiwan") {
    return /^0?80[09]\d{6}$/.test(p);
  }
  if (c === "japan") {
    return /^(?:0?120\d{6}|0?800\d{7})$/.test(p);
  }
  if (c === "australia") {
    return /^1800\d{6}$/.test(p);
  }
  if (c === "germany") {
    return /^0?800\d{6,9}$/.test(p);
  }
  if (c === "ireland") {
    return /^18(?:00|50|90)\d{6}$/.test(p);
  }
  return false;
}
const ABBR_COUNTRY_RE = /^(?:USA|U\.S\.A\.|US|UK|U\.K\.|UAE|U\.A\.E\.|PRC|ROK|RSA|NZ)$/i;

const EXPLICIT_RESTRICTED_SET = new Set(
  (RestrictedSites.RESTRICTED_IMAGE_SITES || [])
    .map(RestrictedSites.normalizeRestrictedDomain)
    .filter(Boolean)
);

const COUNTRY_CODE_PREFIX_CHECKS = [
  { country: /^United States Of America$|^Canada$/i, re: /^1\d{10}$/, code: "1" },
  { country: /^United Kingdom$|^England$|^Scotland$|^Wales$|^Northern Ireland$/i, re: /^44\d{9,10}$/, code: "44" },
  { country: /^India$/i, re: /^91[6-9]\d{9}$/, code: "91" },
  { country: /^Taiwan$/i, re: /^886\d{8,9}$/, code: "886" },
  { country: /^China$/i, re: /^86\d{10,11}$/, code: "86" },
  { country: /^Malaysia$/i, re: /^60\d{8,10}$/, code: "60" },
  { country: /^Singapore$/i, re: /^65\d{8}$/, code: "65" },
  { country: /^Australia$/i, re: /^61\d{9}$/, code: "61" },
  { country: /^Germany$/i, re: /^49\d{9,11}$/, code: "49" }
];

function auditEntry(domain, e, dupMaps) {
  const issues = [];
  const severities = [];

  const flag = (severity, category, detail) => {
    severities.push(severity);
    issues.push(`[${severity}] ${category}: ${detail}`);
  };

  // 1. Website Status, Subdomain/Free Platform & Business Type
  if (e.websiteStatus !== "Working") {
    flag("HIGH", "WebsiteStatus", `Expected Working, got "${e.websiteStatus}"`);
  }
  if (FREE_PLATFORM_RE.test(domain)) {
    flag("HIGH", "FreePlatform", `Hosted on unpaid free platform: ${domain}`);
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
    const matched = rsCheck.matchedDomain || domain;
    if (EXPLICIT_RESTRICTED_SET.has(matched)) {
      flag("HIGH", "RestrictedImageSite", `Explicitly in RESTRICTED_IMAGE_SITES (${matched})`);
    }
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
    if (
      /[|•·»›]|\s+[-–—]\s+/.test(cn) &&
      !/\b(?:Soci[eé]t[eé]\s+[ÀA]\s+Responsabilit[eé]\s+Limit[eé]e|Societ[aà]\s+Per\s+Azioni|Aktiengesellschaft|Gesellschaft\s+Mit\s+Beschr[aä]nkter\s+Haftung)\b/i.test(cn)
    ) {
      flag("MEDIUM", "CompanyName", `Possible SEO separator/tagline: "${cn}"`);
    }
    if (
      /\.(?:com|net|org|co\.uk|com\.au|com\.tw|cn|de|in|sg|my|hk)\b/i.test(cn) &&
      !/\b(?:Incorporated|Limited|Corporation|Company|LLC|GmbH|Proprietary)\b/i.test(cn) &&
      !/^(?:Stone-Ideas\.com|Ministicks\.com)$/i.test(cn)
    ) {
      flag("MEDIUM", "CompanyName", `Domain-like companyName: "${cn}"`);
    }
    if (CompanyNormalizer && CompanyNormalizer.normalizeCompanyName) {
      const hasUnexpandedAbbr = /\b(?:Co|Ltd|Inc|Corp|Pvt|Pty|Mfg|Ind|Intl|Eqpt|Dept|Bros|Assoc|Mach|Mgmt|Natl|Elec|Fab|Prec|GmbH|Sdn|Bhd|Pte|LLC|LLP|PLC)\b\.?|\bTech\./i.test(cn);
      if (hasUnexpandedAbbr) {
        const normCn = CompanyNormalizer.normalizeCompanyName(cn);
        if (normCn.toLowerCase() !== cn.toLowerCase()) {
          flag("LOW", "CompanyName", `Possible unexpanded/normalizable form -> "${normCn}"`);
        }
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
    if (/\b(?:tel\s*:|fax\s*:|phone\s*:)|https?:\/\//i.test(addr) || (/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(addr))) {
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
  const country = String(e.countryName || "").trim();
  if (!country || country === "Not Available") {
    flag("HIGH", "Country", "Missing countryName");
  } else if (ABBR_COUNTRY_RE.test(country)) {
    flag("HIGH", "Country", `Abbreviated countryName "${country}" must be in full form`);
  } else if (country === "United Kingdom") {
    const ukMatch = addr.match(/\b(England|Scotland|Wales|Northern Ireland)\b/i);
    if (ukMatch) {
      flag("MEDIUM", "Country", `Locality rule: address mentions "${ukMatch[1]}" with countryName="United Kingdom"`);
    }
  }

  if (!["Available", "Not Available"].includes(e.state)) {
    flag("HIGH", "State", `Invalid state "${e.state}"`);
  }
  if (!["Available", "Not Available"].includes(e.city)) {
    flag("HIGH", "City", `Invalid city "${e.city}"`);
  }
  if (country === "Hong Kong") {
    flag("HIGH", "Country", "Hong Kong must use countryName=\"China\" with state=\"Available\", city=\"Available\"");
  }
  if (country === "China" && /\bHong\s+Kong\b/i.test(addr) && (e.state !== "Available" || e.city !== "Available")) {
    flag("HIGH", "HongKongSAR", `Hong Kong address must have state=Available & city=Available (got ${e.state}/${e.city})`);
  }
  if (CrawlerEngine && CrawlerEngine.getUsNonCityPlaceType && country === "United States Of America") {
    const usNonCity = CrawlerEngine.getUsNonCityPlaceType(addr, country);
    if (usNonCity && e.city !== "Not Available") {
      flag("MEDIUM", "StateCityQC", `US non-city (${usNonCity}) should have city="Not Available"`);
    }
  }
  const explicitNonCityQualRe = /\b(?:village|borough|hamlet|unincorporated\s+community|neighborhood|suburb|locality|residential\s+area)\b/i;
  const explicitCityQualRe = /\b(?:city|town|district|municipality|municipal\s+corporation|municipal\s+council|municipal\s+committee|town\s+council|metropolitan\s+municipality|township|hsiang)\b/i;
  const isBusinessVillageOnly = /\b(?:business\s+village|village\s+(?:parkway|drive|way|road|lane|avenue|court|square|center|green))\b/i.test(addr) && !/\b(?:village|borough|hamlet|suburb|locality)\b/i.test(addr.replace(/\b(?:business\s+village|village\s+(?:parkway|drive|way|road|lane|avenue|court|square|center|green))\b/gi, ""));
  if (explicitNonCityQualRe.test(addr) && !isBusinessVillageOnly && !explicitCityQualRe.test(addr) && e.city === "Available") {
    const scCheck = (CrawlerEngine && CrawlerEngine.classifyStateAndCityFromAddress)
      ? CrawlerEngine.classifyStateAndCityFromAddress(addr, country)
      : null;
    if (!scCheck || scCheck.city !== "Available") {
      flag("MEDIUM", "StateCityQC", `Address has non-city qualifier (Village/Borough/Hamlet/Suburb/Locality) without City/Town/District/Municipality`);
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
  } else {
    if (/^0/.test(ph)) {
      flag("HIGH", "Phone", `Phone starts with zero: "${ph}"`);
    }
    if (isCountryAwareTollFree(ph, country)) {
      flag("HIGH", "Phone", `Toll-free phone number not allowed: "${ph}"`);
    }
    for (const cc of COUNTRY_CODE_PREFIX_CHECKS) {
      if (cc.country.test(country) && cc.re.test(ph)) {
        flag("MEDIUM", "Phone", `Possible country code "${cc.code}" still attached to phoneNumber: "${ph}"`);
        break;
      }
    }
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
    numberOfProductDescriptions: e.numberOfProductDescriptions,
    socialLinksFound: "",
    embedMapAddresses: ""
  };
}

function extractSocialLinks(html) {
  const links = new Set();
  const re = /href=["']((?:https?:)?\/\/(?:www\.|m\.)?(?:facebook\.com|fb\.com|linkedin\.com\/company)\/[^"'#?\s]+)["']/gi;
  let m;
  while ((m = re.exec(String(html || ""))) !== null) {
    const u = m[1].startsWith("//") ? `https:${m[1]}` : m[1];
    if (!/sharer|share\.php|plugins|dialog|tr\?/i.test(u)) links.add(u);
  }
  return [...links].slice(0, 4);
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
      const socialLinks = extractSocialLinks(html);
      const embedMaps = CrawlerEngine.extractMapAddresses
        ? CrawlerEngine.extractMapAddresses(html, { googleIframeOnly: true })
        : [];
      return {
        ...row,
        liveHttp: resp.status,
        liveInferredBiz: inferredBiz,
        socialLinksFound: socialLinks.join(" | "),
        embedMapAddresses: embedMaps.join(" | "),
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

  const sortedFlagged = [...flagged].sort((a, b) => {
    const rank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    return (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3);
  });

  const csvCols = [
    "domain", "qcStatus", "severity", "issueCount", "issues",
    "websiteStatus", "businessType", "companyProfile", "companyName",
    "companyAddress", "countryName", "state", "city",
    "emailId", "secondaryEmailId", "phoneNumber",
    "numberOfProducts", "productImages", "numberOfProductDescriptions",
    "socialLinksFound", "embedMapAddresses"
  ];
  const escCsv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csvLines = [
    csvCols.join(","),
    ...sortedFlagged.map(r => csvCols.map(c => escCsv(r[c])).join(","))
  ];
  try {
    fs.writeFileSync(path.join(__dirname, "qc_report.csv"), csvLines.join("\n"), "utf8");
    console.log("Wrote qc_report.csv with", sortedFlagged.length, "flagged rows.");
  } catch (csvErr) {
    fs.writeFileSync(path.join(__dirname, "qc_report_updated.csv"), csvLines.join("\n"), "utf8");
    console.log("qc_report.csv is open; wrote qc_report_updated.csv with", sortedFlagged.length, "flagged rows.");
  }

  const tmpJson = path.join(__dirname, "qc_report_data.json");
  fs.writeFileSync(tmpJson, JSON.stringify({ total: rows.length, pass: rows.length - flagged.length, bySeverity, flagged: sortedFlagged }), "utf8");
  try {
    const pyScript = `
import json, openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

with open("qc_report_data.json", "r", encoding="utf-8") as f:
    data = json.load(f)

wb = openpyxl.Workbook()
thin_side = Side(style="thin", color="D9D9D9")
border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)
hdr_fill = PatternFill(start_color="1F4E78", end_color="1F4E78", fill_type="solid")
hdr_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
title_fill = PatternFill(start_color="0F2C4C", end_color="0F2C4C", fill_type="solid")
title_font = Font(name="Calibri", size=14, bold=True, color="FFFFFF")
sub_fill = PatternFill(start_color="EAF2F8", end_color="EAF2F8", fill_type="solid")

sev_styles = {
    "HIGH": (PatternFill(start_color="FDE8E8", end_color="FDE8E8", fill_type="solid"), Font(name="Calibri", size=10, bold=True, color="9B1C1C")),
    "MEDIUM": (PatternFill(start_color="FEF3C7", end_color="FEF3C7", fill_type="solid"), Font(name="Calibri", size=10, bold=True, color="92400E")),
    "LOW": (PatternFill(start_color="E0F2FE", end_color="E0F2FE", fill_type="solid"), Font(name="Calibri", size=10, bold=True, color="075985")),
}

# Sheet 1: QC Summary
ws_sum = wb.active
ws_sum.title = "QC Summary"
ws_sum.views.sheetView[0].showGridLines = True
ws_sum.merge_cells("A1:C1")
ws_sum["A1"] = "Kistone QC Reaudit Report — Summary (Website & On-Site FB/LinkedIn Only)"
ws_sum["A1"].font = title_font
ws_sum["A1"].fill = title_fill
ws_sum["A1"].alignment = Alignment(horizontal="left", vertical="center", indent=1)
ws_sum.row_dimensions[1].height = 30

ws_sum.append(["Metric", "Count", "Percentage"])
for cell in ws_sum[2]:
    cell.font = hdr_font
    cell.fill = hdr_fill
    cell.alignment = Alignment(horizontal="center" if cell.column > 1 else "left", vertical="center")
    cell.border = border
ws_sum.row_dimensions[2].height = 24

total = max(1, data["total"])
summary_rows = [
    ("Total Audited Websites", data["total"], "100.0%"),
    ("Passed (No Issues)", data["pass"], f"{data['pass'] / total * 100:.1f}%"),
    ("Flagged (Total)", len(data["flagged"]), f"{len(data['flagged']) / total * 100:.1f}%"),
    ("HIGH Severity (Critical)", data["bySeverity"]["HIGH"], f"{data['bySeverity']['HIGH'] / total * 100:.2f}%"),
    ("MEDIUM Severity (Review)", data["bySeverity"]["MEDIUM"], f"{data['bySeverity']['MEDIUM'] / total * 100:.2f}%"),
    ("LOW Severity (Advisory)", data["bySeverity"]["LOW"], f"{data['bySeverity']['LOW'] / total * 100:.2f}%"),
]
for idx, (metric, count, pct) in enumerate(summary_rows, start=3):
    ws_sum.append([metric, count, pct])
    ws_sum.row_dimensions[idx].height = 20
    for c_i, cell in enumerate(ws_sum[idx], start=1):
        cell.border = border
        cell.font = Font(name="Calibri", size=10, bold=(idx in (3, 4, 5)))
        cell.alignment = Alignment(horizontal="right" if c_i == 2 else ("center" if c_i == 3 else "left"), vertical="center")
        if idx == 6:
            cell.fill, cell.font = sev_styles["HIGH"]
        elif idx == 7:
            cell.fill, cell.font = sev_styles["MEDIUM"]
        elif idx == 8:
            cell.fill, cell.font = sev_styles["LOW"]
        elif idx % 2 == 1:
            cell.fill = sub_fill

ws_sum.column_dimensions["A"].width = 36
ws_sum.column_dimensions["B"].width = 16
ws_sum.column_dimensions["C"].width = 16

# Sheet 2: Flagged QC Rows
ws_flag = wb.create_sheet("Flagged QC Rows")
cols = ${JSON.stringify(csvCols)}
ws_flag.append(cols)
ws_flag.freeze_panes = "A2"
ws_flag.auto_filter.ref = f"A1:{get_column_letter(len(cols))}{len(data['flagged']) + 1}"
ws_flag.row_dimensions[1].height = 26
for cell in ws_flag[1]:
    cell.font = hdr_font
    cell.fill = hdr_fill
    cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    cell.border = border

alt_fill = PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid")
for r_idx, r in enumerate(data["flagged"], start=2):
    ws_flag.append([r.get(c, "") for c in cols])
    sev = r.get("severity", "")
    row_obj = ws_flag[r_idx]
    for c_idx, cell in enumerate(row_obj, start=1):
        cell.border = border
        col_name = cols[c_idx - 1]
        wrap = col_name in ("issues", "companyAddress", "companyName", "socialLinksFound", "embedMapAddresses")
        cell.alignment = Alignment(vertical="top", wrap_text=wrap, horizontal="center" if col_name in ("qcStatus", "severity", "issueCount", "state", "city") else "left")
        if col_name == "severity" and sev in sev_styles:
            cell.fill, cell.font = sev_styles[sev]
        else:
            cell.font = Font(name="Calibri", size=10)
            if r_idx % 2 == 1:
                cell.fill = alt_fill

col_widths = {
    "domain": 26, "qcStatus": 11, "severity": 10, "issueCount": 11, "issues": 55,
    "websiteStatus": 14, "businessType": 18, "companyProfile": 14, "companyName": 34,
    "companyAddress": 46, "countryName": 22, "state": 14, "city": 14,
    "emailId": 28, "secondaryEmailId": 28, "phoneNumber": 16,
    "numberOfProducts": 16, "productImages": 14, "numberOfProductDescriptions": 24,
    "socialLinksFound": 36, "embedMapAddresses": 36
}
for i, c in enumerate(cols, start=1):
    ws_flag.column_dimensions[get_column_letter(i)].width = col_widths.get(c, 18)

# Sheet 3: QC Rules & Instructions
ws_rules = wb.create_sheet("QC Rules & Instructions")
ws_rules.merge_cells("A1:B1")
ws_rules["A1"] = "Kistone Agreement & Instruction Sheet — QC Rules (Website & On-Site FB/LinkedIn Only)"
ws_rules["A1"].font = title_font
ws_rules["A1"].fill = title_fill
ws_rules["A1"].alignment = Alignment(horizontal="left", vertical="center", indent=1)
ws_rules.row_dimensions[1].height = 28

ws_rules.append(["Rule Area", "Requirement (Kistone Agreement & Instruction Sheet)"])
for cell in ws_rules[2]:
    cell.font = hdr_font
    cell.fill = hdr_fill
    cell.alignment = Alignment(horizontal="left", vertical="center")
    cell.border = border
ws_rules.row_dimensions[2].height = 24

rules = [
    ["0. Strict Allowed Sources (CRITICAL)", "Data MUST come ONLY from the target website itself OR from Facebook / LinkedIn links explicitly provided on that website. NEVER take data from any other external site or third-party directory."],
    ["1. Website Status & Eligibility", "Only Working and Not Working sites (no redirect sites, no subdomain sites, no free platforms like WordPress/Wix, no non-English without translation, no Flash). Only 7 paid types: Manufacturer, Industrial Services, Trader, Supplier, Wholesaler, Distributer, Exporter."],
    ["2. Prohibited Categories (Not Allowed)", "Do NOT work on Porn/Adult, Medicine, Medical, Hospital, Food, Weapons (Knife), Defence, Aircraft, Aerospace, Marine, Ship, Chemical, Alcohol, Animals, Gambling, Hacking, Tobacco (text, menu, or images)."],
    ["3. Business Type (Manufacturer Priority & NOTE:1 / Special Case)", "If the company manufactures or produces products (even with online shopping/Add to Cart or distribution), ALWAYS select Manufacturer ONLY. Industrial Services requires >=3 distinct industrial services (metal polishing, powder coating, fabrication, refurbishment; NOT corporate/software/consulting). Supplier with 0 products = Non-Paid."],
    ["4. Company Name (All Pages, Group & Branch Rules)", "Check ALL pages (Footer copyright, Privacy Policy, Terms & Conditions, Legal/Imprint, About Us, Contact Us, Header/Logo). Full legal form (Private Limited, Incorporated, Company, Limited, etc.), no brackets, no trailing punctuation, no SEO taglines, no Group Name unless company name is unavailable, keep country names inside companyName as-is, and use branch name for multi-branch sites unless full company name is required."],
    ["5. Country Name (Full Form, Locality & FB/LinkedIn)", "Full form required. UK constituent countries (England, Wales, Scotland, Northern Ireland) take priority over United Kingdom if mentioned. If missing on website, check on-site Facebook/LinkedIn links ONLY."],
    ["6. Company Address (Zero Invented Commas & HQ/NOTE 4)", "Preserve source punctuation only. Join line breaks with a single space, NEVER invent commas. Remove postal code, country name, company name, brackets, and trailing special chars. Prioritize Headquarter (or complete branch per NOTE 4)."],
    ["7. Embed Map & On-Site FB / LinkedIn Address Check", "Use ONLY embedded <iframe> Google Maps (never inline JS map snippets) plus on-site Facebook and LinkedIn links for Address/Country/Phone cross-check & verification. Preserve P.O. Box / Post Office Box numbers when present."],
    ["8. Number Formatting", "No.1 -> Number1 (no space); No. 1 -> Number 1 (keep space as on source website)."],
    ["9. State & City QC Classification (Final List)", "State includes County, Province, Prefecture. City AVAILABLE: City, Town, District*, Municipality, Municipal Corporation, Municipal Council, Municipal Committee, Town Council, Metropolitan Municipality, Township. City NOT AVAILABLE: Village, Borough*, Hamlet, CDP, Unincorporated Community, Neighborhood, Suburb, Locality, Residential Area. Capital override: If a country's capital is mentioned in the address, both City and State are Available."],
    ["10. Hong Kong SAR Rule", "For Hong Kong addresses: countryName = China, state = Available, city = Available, and keep Hong Kong in companyAddress."],
    ["11. Email & Secondary Email ID", "Email ID 1: first corporate email on Contact Us > anywhere on website. Secondary Email ID: mandatory if present on website; use on-site Facebook/LinkedIn ONLY if not on website (taking social email when website email exists is an error)."],
    ["12. Phone Number", "Complete phone number without country code, leading zero (0), toll-free numbers, spaces, or special characters. Priority: Contact Us > Website > On-site Facebook/LinkedIn (only if not on website)."],
    ["13. Products, Images & Descriptions", "1 -> One, 2 -> Two, 3+ -> Three (never 0 for Working sites). Images must be clear JPEG/PNG/JPG/GIF (no half-cut, blurry, tiny, irrelevant, or obscene images)."],
    ["14. Batch Accuracy Requirement", "Minimum 80% accuracy required daily (<20 errors per 100 URLs)."]
]
for idx, row in enumerate(rules, start=3):
    ws_rules.append(row)
    ws_rules.row_dimensions[idx].height = 38
    for c_i, cell in enumerate(ws_rules[idx], start=1):
        cell.border = border
        cell.font = Font(name="Calibri", size=10, bold=(c_i == 1))
        cell.alignment = Alignment(vertical="center", wrap_text=True, horizontal="left")
        if idx % 2 == 1:
            cell.fill = sub_fill

ws_rules.column_dimensions["A"].width = 38
ws_rules.column_dimensions["B"].width = 110
ws_rules.freeze_panes = "A3"

out_xlsx = "qc_report.xlsx"
try:
    wb.save(out_xlsx)
    print("Saved", out_xlsx, "successfully")
except PermissionError:
    out_xlsx = "qc_report_updated.xlsx"
    wb.save(out_xlsx)
    print("qc_report.xlsx is open; saved", out_xlsx, "successfully")
`;
    execFileSync("python", ["-c", pyScript], { stdio: "inherit" });
  } finally {
    if (fs.existsSync(tmpJson)) fs.unlinkSync(tmpJson);
  }
})();
