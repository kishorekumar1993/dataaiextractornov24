/**
 * RestrictedSites Module
 *
 * Separate maintainable list of websites known to contain restricted images/content.
 * Any site matching an entry here is automatically marked "Not Working" before
 * crawling or data entry.
 *
 * Add new restricted image sites to RESTRICTED_IMAGE_SITES below (full URL or domain).
 */

const RestrictedSites = (() => {
  const RESTRICTED_IMAGE_SITES = [
    "http://www.shanggu.com.tw",
    "http://www.brandonindustries.com",
    "http://www.lcnail.com.tw",
    "http://www.marbel.ca",
    "http://www.perlight.com",
    "http://www.thewalsallwheelbarrow.co.uk",
    "https://www.1985truss.com/",
    "https://www.sheenkind.com/",
    "http://www.lucky-yeh.com",
    "http://www.jiffysteamer.com",
    "http://www.damarcquality.com",
    "http://www.protection.co.uk",
    "http://www.wholesalenoticeboards.co.uk",
    "https://almatin.com/",
    "http://www.stebul.co.uk",
    "https://kumpulanjebco.com/",
    "http://www.sashwindows.ie",
    "https://falconlumber.com/",
    "http://www.acousticwoods.ca",
    "http://www.taychian.com",
    "http://www.bedroomsplus.co.uk",
    "https://www.centralfloridamowers.com",
    "http://www.hstcns.com",
    "http://www.qualitau.com",
    "http://www.ibsmagnet.com",
    "http://www.gbssolutions.com",
    "http://www.densatellite.com",
    "http://www.imo.co.nz",
    "https://www.finessedesign.com/",
    "http://www.curtisfurniture.co.uk",
    "http://www.chiangshin.com",
    "http://www.wallacecranes.com",
    "http://www.hammel-furniture.dk",
    "http://www.peikko.ca",
    "http://www.blakesigns.com",
    "http://www.gasoilexploration.com",
    "http://www.finishingtouchlighting.co.za",
    "https://queensslipper.com.au/",
    "http://www.proorient.com",
    "http://www.leegate.com/",
    "http://www.chinaorientalgroup.com",
    "http://www.kkwindows.ie",
    "https://uwgp.com/",
    "http://www.libraworldwide.com",
    "http://www.totalofficeltd.com",
    "http://www.gmvista.com",
    "http://www.mopar.hr",
    "http://www.ebaa.com",
    "https://www.sensenichprop.com/",
    "http://www.pasqualitractors.co.uk",
    "http://www.loganfinearts.com",
    "https://www.latchandbatchelor.co.uk",
    "http://www.perla.com.lb",
    "http://www.clevelandtechnologiesgroup.co.uk",
    "http://www.doorsandtheworks.com",
    "http://www.4kqatar.com/",
    "http://www.acer.com",
    "http://www.pounders-trailer-sales.com",
    "http://www.billericayglass.co.uk",
    "https://bedfactorycontracts.co.uk/",
    "http://bedfactorycontracts.co.uk/",
    "http://www.idols.gr",
    "http://www.dortak.com",
    "http://www.ezset.com.tw",
    "https://www.cptools.com.tw/",
    "http://www.victoriacarpets.com"



    // Add more restricted image sites below, e.g.:
    // "https://example.com",
  ];

  function normalizeRestrictedDomain(entry) {
    const raw = String(entry || "").trim().toLowerCase();
    if (!raw) return "";
    let host = raw;
    try {
      const withProto = /^[a-z]+:\/\//i.test(raw) ? raw : `http://${raw}`;
      host = new URL(withProto).hostname.toLowerCase();
    } catch (_) {
      host = raw.replace(/^[a-z]+:\/\//i, "").split(/[/?#]/)[0].split(":")[0].toLowerCase();
    }
    return host.replace(/^www\./i, "").replace(/\.+$/, "");
  }

  function parseRestrictedSitesList(extraSites) {
    const combined = [...RESTRICTED_IMAGE_SITES];
    if (Array.isArray(extraSites)) {
      combined.push(...extraSites);
    } else if (typeof extraSites === "string" && extraSites.trim()) {
      combined.push(...extraSites.split(/[\r\n,;]+/));
    }
    const set = new Set();
    for (const item of combined) {
      const norm = normalizeRestrictedDomain(item);
      if (norm) set.add(norm);
    }
    return Array.from(set);
  }

  function isRestrictedImageSite(urlOrDomain, extraSites = []) {
    const host = normalizeRestrictedDomain(urlOrDomain);
    if (!host) return { restricted: false, matchedDomain: "" };
    const domains = parseRestrictedSitesList(extraSites);
    for (const dom of domains) {
      if (host === dom || host.endsWith(`.${dom}`)) {
        return { restricted: true, matchedDomain: dom };
      }
    }
    return { restricted: false, matchedDomain: "" };
  }

  return {
    RESTRICTED_IMAGE_SITES,
    normalizeRestrictedDomain,
    parseRestrictedSitesList,
    isRestrictedImageSite
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = RestrictedSites;
}
if (typeof self !== "undefined") {
  self.RestrictedSites = RestrictedSites;
}
if (typeof globalThis !== "undefined") {
  globalThis.RestrictedSites = RestrictedSites;
}
