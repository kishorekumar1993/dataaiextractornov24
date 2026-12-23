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
    "harwoodrubber.com",
    "neshin.com.tw",
    "lectrotech.co.za",
    "acpwales.co.uk",
    "sone-products.co.uk",
    "sealmech.com",
    "horsburgh-scott.com",
    "vollwill.com.tw",
    "aichiforge.com",
    "aimhec.com",
    "afc-holcroft.com",
    "gpulse.com",
    "cairnsmarble.com.au",
    "indeco.com.au",
    "kaozipper.com",
    "suifung.com.hk",
    "versalitewindows.com.au",
    "chuen-an.com",
    "swedabo.se",
    "yuholi.com",
    "bradleyfurniture.co.uk",
    "aepstrading.com",
    "temperzone.co.nz",
    "stevensproducts.net",
    "cplauman.com",
    "enerfin-inc.com",
    "danzer.co.uk",
    "wisconsinstamping.com",
    "equaldoor.com",
    "buroseating.com.au",
    "johnford.com.tw",
    "skipmanufacturers.co.uk",
    "energy-star.com",
    "stainlesstubeandneedle.co.uk",
    "canadel.com",
    "shawndra.com",
    "radianttechnologies.ca",
    "roddapaint.com",
    "prepacmfg.com",
    "http://www.idols.gr",
    "http://www.dortak.com",
    "http://www.ezset.com.tw",
    "https://www.cptools.com.tw/",
    "http://www.victoriacarpets.com",
    "http://www.mmpaint.com",
    "http://www.skelec.kn",
    "http://www.shamrock-machining.com",
    "http://www.harwoodrubber.com",
    "http://www.neshin.com.tw",
    "http://www.lectrotech.co.za",
    "http://www.ifurnature.com",
    "https://www.spinetech.com.pk/",
    "http://www.imageinkinc.com",
    "http://www.nittan.co.th",
    "http://www.doormaster.co.za",
    "http://www.scaletech.com",
    "http://www.kitchenmakeover.ie",
    "http://www.mjcabinetmakers.co.uk",
    "http://www.latitude-tree.com",
    "http://www.charmaninc.com",
    "http://www.happychinasports.com",
    "http://www.tailift.com",
    "http://www.sormor.com",
    "https://www.yeun.com.tw/",
    "http://www.resmfg.com",
    "http://www.pro-techproducts.com",
    "http://www.alfadubai.com",
    "https://www.tsicortona.com/",
    "http://www.thomsonfasteners.com",
    "http://www.lpms.asia",
    "http://www.croatel.hr",
    "http://www.bssandomierz.com.pl",
    "http://www.pipesuppliesltd.co.uk",
    "http://www.thaiinterpuff.com",
    "http://www.allanhumecabinetmakers.co.uk",
    "http://www.iceageperformance.com",
    "http://www.vitrohm.com",
    "http://www.allanhumecabinetmakers.co.uk",
    "http://www.cmsindustries.com",
    "http://www.staffordfireplaces.co.uk",
    "http://www.velopex.com",
    "http://www.kampelent.com",
    "http://www.wincanwindows.com",
    "http://www.kandsmachinery.com",
    "http://www.relgroup.co.nz",
    "http://www.camsco.com.tw",
    "http://www.amahauae.com",
    "http://www.globaltransformers.com",
    "http://www.standardmachinemfg.com",
    "http://www.elbawindows.com",
    "http://www.globalgreece.gr",
    "http://www.trimark.com.hk",
    "http://www.streetfurnishings.co.uk",
    "http://www.damixa.com",
    "http://www.green131.com",
    "http://www.doncarolis.com",
    "http://www.eonmetall.com",
    "http://www.safariofficesystem.com",
    "http://www.hk-founders.com",
    "http://www.mcareaveyjoinery.co.uk",
    "http://www.thaiyazaki.com",
    "http://www.westernladders.com.au",
    "http://www.gwaenergy.com",
    "http://www.embersballscrewrepair.com",
    "http://www.passaic.com",
    "http://www.streamlinertools.com",
    "http://www.chaseoffice.ca",
    "http://www.permanent-magnet.com",
    "http://www.graincleaning.co.za",
    "http://www.cuisineslaurier.com",
    "http://www.duoglass.com.au",
    "http://www.poynton-refrigeration.co.uk",
    "http://www.pransystems.com",
    "http://www.demarec.com",
    "http://www.sntfastening.com.tw",
    "http://www.kristrack.com",
    "http://www.stjosephplastics.com"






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

  let cachedBaseSet = null;
  let cachedExtraKey = "";
  let cachedExtraSet = null;

  function getBaseDomainSet() {
    if (!cachedBaseSet) {
      cachedBaseSet = new Set();
      for (const item of RESTRICTED_IMAGE_SITES) {
        const norm = normalizeRestrictedDomain(item);
        if (norm) cachedBaseSet.add(norm);
      }
    }
    return cachedBaseSet;
  }

  function getExtraDomainSet(extraSites) {
    if (!extraSites || (Array.isArray(extraSites) && extraSites.length === 0)) {
      return null;
    }
    if (typeof extraSites === "string") {
      const trimmed = extraSites.trim();
      if (!trimmed) return null;
      if (trimmed === cachedExtraKey && cachedExtraSet) {
        return cachedExtraSet;
      }
      const set = new Set();
      for (const item of trimmed.split(/[\r\n,;]+/)) {
        const norm = normalizeRestrictedDomain(item);
        if (norm) set.add(norm);
      }
      cachedExtraKey = trimmed;
      cachedExtraSet = set;
      return set;
    }
    if (Array.isArray(extraSites)) {
      const set = new Set();
      for (const item of extraSites) {
        const norm = normalizeRestrictedDomain(item);
        if (norm) set.add(norm);
      }
      return set;
    }
    return null;
  }

  function parseRestrictedSitesList(extraSites) {
    const baseSet = getBaseDomainSet();
    const extraSet = getExtraDomainSet(extraSites);
    if (!extraSet || extraSet.size === 0) {
      return Array.from(baseSet);
    }
    const merged = new Set(baseSet);
    for (const dom of extraSet) {
      merged.add(dom);
    }
    return Array.from(merged);
  }

  function isRestrictedImageSite(urlOrDomain, extraSites = []) {
    const host = normalizeRestrictedDomain(urlOrDomain);
    if (!host) return { restricted: false, matchedDomain: "" };
    const baseSet = getBaseDomainSet();
    const extraSet = getExtraDomainSet(extraSites);
    const parts = host.split(".");
    for (let i = 0; i < parts.length; i++) {
      const candidate = parts.slice(i).join(".");
      if (baseSet.has(candidate) || (extraSet && extraSet.has(candidate))) {
        return { restricted: true, matchedDomain: candidate };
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
