const sites = require("../knownWorkingSites.js");
const usPlaces = require("../usPlaceTypes.js");
const Engine = require("../crawlerEngine.js");
const byType = {};
const out = [];
for (const [domain, e] of Object.entries(sites.ENTRIES)) {
  const type = Engine.getUsNonCityPlaceType(e.companyAddress, e.countryName);
  if (!type || e.city === "Not Available") continue;
  byType[type] = (byType[type] || 0) + 1;
  out.push({ domain, address: e.companyAddress, type });
}
console.log(JSON.stringify({ mismatches: out.length, byType, entries: out }, null, 2));
