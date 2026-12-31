const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function loadWithKnownWorkingSites() {
  const context = {
    console,
    URL,
    URLSearchParams,
    setTimeout,
    clearTimeout,
    AbortController,
    Intl,
    TextDecoder,
    TextEncoder
  };
  context.window = context;
  context.globalThis = context;

  for (const file of [
    "restrictedSites.js",
    "knownWorkingSites.js",
    "restrictionValidator.js",
    "companyNormalizer.js",
    "addressNormalizer.js",
    "stateNormalizer.js",
    "cityNormalizer.js",
    "phoneNormalizer.js",
    "geminiClient.js",
    "crawlerEngine.js"
  ]) {
    const code = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
    vm.runInNewContext(code, context, { filename: file });
  }
  return context;
}

const { CrawlerEngine, KnownWorkingSites } = loadWithKnownWorkingSites();

test("KnownWorkingSites: contains 5059 deduplicated verified working domains and short-circuits crawlAndExtractUrl without fetch or Gemini", async () => {
  const domains = Object.keys(KnownWorkingSites.ENTRIES);
  assert.strictEqual(domains.length, 5059);

  let fetchCalled = 0;
  for (const domain of domains) {
    const res = await CrawlerEngine.crawlAndExtractUrl(`http://www.${domain}/`, {
      apiKey: "",
      fetchFn: async () => {
        fetchCalled++;
        throw new Error("Should not fetch for known working site");
      }
    });
    assert.strictEqual(res.success, true);
    assert.strictEqual(res.websiteStatus, "Working");
    assert.strictEqual(res.meta.usedKnownWorkingCache, true);
    assert.ok(res.data.companyName.length > 0);
    assert.strictEqual(res.data.numberOfProducts, "3");
    assert.strictEqual(res.data.productImages, "3");
    assert.strictEqual(res.data.numberOfProductDescriptions, "3");
  }
  assert.strictEqual(fetchCalled, 0);
});

test("KnownWorkingSites: includes all corrected fields from sheet audit notes and excludes restricted sites", async () => {
  const check = async (url) => (await CrawlerEngine.crawlAndExtractUrl(url, { apiKey: "" })).data;

  for (const restrictedDom of ["galtdisplayrack.com", "hcv.co.nz", "arterrubber.com", "rollingsteeldoors.com", "cmsindustries.com", "kaltmfg.com", "utopiagroup.com", "roseironworks.com", "bowenwindows.com", "pinnacle-mc.com", "katko.fi", "misco.co.uk", "officefurnitureonline.com", "photoxport.com", "hillbrush.com", "grandbanks.com", "perko.com", "amerdental.com", "ieslglobal.com", "idsys.com", "imc.al", "travisperkins.co.uk", "longwayleisure.com.au", "orthopedic-implants.net", "pmp.co.za", "marshmodels.com", "sensenich.com", "skytraders.com.au", "acphs.edu", "ipph.purdue.edu", "alurian.com", "famefashions.com", "bhphotovideo.com", "anglerswarehouse.com.au", "djsupplies.co.uk", "foodsofhawaii.com", "bnsf.com", "kuka.de", "keele.ac.uk", "leedsbeckett.ac.uk", "livzon.com.cn", "torqeedo.com", "yuelongtattoo.com", "porousfilter.com", "roockusa.com", "vcars.co.uk"]) {
    assert.strictEqual(KnownWorkingSites.has(restrictedDom), false);
  }
  assert.strictEqual((await check("http://www.ebcoproducts.com")).companyAddress, "4450 North Broadway Post Office Box 470125, Saint Louis, Missouri");
  assert.strictEqual((await check("http://www.drill-grinder.com")).companyAddress, "2113 State Route 31, Port Byron, New York");
  assert.strictEqual((await check("http://www.hipowmachine.com")).companyAddress, "Machinery Economic Development Zone, Tengzhou, Shandong");
  assert.strictEqual((await check("http://www.hipowmachine.com")).state, "Available");
  assert.strictEqual((await check("http://www.accurite.co.uk")).countryName, "United Kingdom");
  assert.strictEqual((await check("http://www.mobili.co.uk")).countryName, "United Kingdom");
  assert.strictEqual((await check("http://www.mei-li.com.tw")).companyName, "Mei-Li Mold Company, Limited");
  assert.strictEqual((await check("http://www.walte.com")).companyAddress, "Number 76, Baogao Road, Xindian District, New Taipei City");
  assert.strictEqual((await check("http://www.travel-joy.com")).companyAddress, "Number 103-1, Section4, Yuanlu Road, Pu Hsin Hsiang, Chung Hua Hsien");
  assert.strictEqual((await check("http://www.cnairnailer.com")).companyAddress, "Number69, Changfeng Bridge, Yuyao City, Ningbo, Zhejiang, Mainland");
  assert.strictEqual((await check("http://www.jmcaps.com.tw")).companyName, "JM Caps Company, Limited");
  assert.strictEqual((await check("http://www.cooljagusa.com")).companyName, "CoolJag");
  assert.strictEqual((await check("http://www.dpstar.com.my")).companyName, "Dpstar");
  assert.strictEqual((await check("http://www.g-chen-tw.com")).companyAddress, "Number12, Alley 29, Lane 335, Chenggong Road, Xinyi Village, Hukou Township, Hsinchu County");
  assert.strictEqual((await check("http://www.wanfengturbo.com")).companyAddress, "Number5, Erlu, Area B Of Erlong Industrial Zone, Modern Industrial Park, Fengcheng, Liaoning");
  assert.strictEqual((await check("http://www.novadisplays.co.nz")).companyAddress, "233 Bush Road, Rosedale, Albany, Auckland");
  assert.strictEqual((await check("http://www.waynetel.com.tw")).companyAddress, "Number133 Yu Nung Road, Tainan");
  assert.strictEqual((await check("http://www.chyunyow.com.tw")).companyAddress, "Number11, Jingke East Road, Nan Tun District, Taichung City");
  assert.strictEqual((await check("http://www.trmi.com")).city, "Available");
  assert.strictEqual((await check("http://www.preferred-eng.com")).city, "Available");
  assert.strictEqual((await check("http://www.supersealni.com")).city, "Available");
  assert.strictEqual((await check("http://www.efsinc.net")).city, "Not Available");
  assert.strictEqual((await check("http://www.trmi.com")).city, "Available");
  assert.strictEqual((await check("http://www.preferred-eng.com")).city, "Available");
  assert.strictEqual((await check("http://www.supersealni.com")).city, "Available");
  assert.strictEqual((await check("http://www.efsinc.net")).city, "Not Available");
  assert.strictEqual((await check("http://www.gtype.com.tw")).companyAddress, "Number77, Lane 370, Section 4, Yatan Road, Daya District, Taichung City");
  assert.strictEqual((await check("http://www.lynflex.com")).companyAddress, "405 Red Oak Road Post Office Box 570 Owensville, Missouri");
  assert.strictEqual((await check("http://www.brgrecyclingmachinery.co.uk")).secondaryEmailId, "");
  assert.strictEqual((await check("http://www.ozonenz.com")).companyAddress, "22B Turner Place, Onekawa, Napier");
  assert.strictEqual((await check("http://www.neumo.co.uk")).companyAddress, "Halesfield 4, Telford, Shropshire");
  assert.strictEqual((await check("http://www.paulbristow.co.uk")).companyAddress, "Redwither Business Park, Wrexham Industrial Estate, Wales");
  assert.strictEqual((await check("http://www.breffniireland.com")).phoneNumber, "872555229");
  assert.strictEqual((await check("http://www.avc.hr")).countryName, "Slovenia");
  assert.strictEqual((await check("http://www.doculuslumus.com")).countryName, "Austria");
  assert.strictEqual((await check("http://www.ferreterro.com")).emailId, "sales@ferreterro.com");
  assert.strictEqual((await check("http://www.greenerubber.com")).secondaryEmailId, "");
  assert.strictEqual((await check("http://www.maheshtradingoman.com")).emailId, "sales@maheshtradingoman.com");
  assert.strictEqual((await check("http://www.mw-ind.com")).emailId, "sales@mwcomponents.com");
  assert.strictEqual((await check("http://www.rainbowsandals.com")).companyName, "Rainbow Sandals Incorporated");
  assert.strictEqual((await check("http://www.alpha-microelectronics.de")).countryName, "Germany");
  assert.strictEqual((await check("http://www.jumbonet.com")).countryName, "Philippines");
  assert.strictEqual((await check("http://www.avensys.co.uk")).countryName, "England");
  assert.strictEqual((await check("http://www.hemsltd.com")).countryName, "United Kingdom");
  assert.strictEqual((await check("http://www.hemsltd.com")).companyAddress, "21 Monks Brook Industrial Estate, School Close, Chandlers Ford, Eastleigh");
  assert.strictEqual((await check("http://www.hastest.com")).companyAddress, "2139 South 10th Street, San Jose, California");
  assert.strictEqual((await check("http://www.htaphotomask.com")).phoneNumber, "7023812000");
  assert.strictEqual((await check("http://www.ensim.com.tr")).secondaryEmailId, "");
  assert.strictEqual((await check("http://www.emtelle.com")).companyAddress, "Allan House, Floor 4, 25 Bothwell Street, Glasgow");
  assert.strictEqual((await check("http://www.fortemedia.com")).companyName, "Fortemedia, Incorporated");
  assert.strictEqual((await check("http://www.emcogroup.com")).countryName, "United States Of America");
  assert.strictEqual((await check("http://www.georator.com")).companyAddress, "645 Lester Doss Road, Warrior, Alabama");
  assert.strictEqual((await check("http://www.faberinc.com")).companyAddress, "1111 Paulison Avenue, Clifton, New Jersey");
  assert.strictEqual((await check("http://www.glazpart.com")).companyAddress, "Wildmere Industrial Estate, Banbury, Oxfordshire");
  assert.strictEqual((await check("http://www.gasbarre.com")).companyAddress, "590 Division Street, Du Bois, Pennsylvania");
  assert.strictEqual((await check("http://www.northernmfg.com")).companyName, "Northern Manufacturing");
  assert.strictEqual((await check("http://www.northernmfg.com")).phoneNumber, "4198982821");
  assert.strictEqual((await check("http://www.scierie-vuitton.com")).countryName, "France");
  assert.strictEqual((await check("http://www.speedlineathletic.com")).countryName, "United States Of America");
  assert.strictEqual((await check("http://www.treasuryoflives.org")).emailId, "contact@treasuryoflives.org");
  assert.strictEqual((await check("http://www.northwalescontrols.co.uk")).secondaryEmailId, "");
  assert.strictEqual((await check("http://www.smfspecialty.com")).secondaryEmailId, "");
  assert.strictEqual((await check("http://www.tri-alta.com")).companyName, "TRI-ALTA OILFIELD INDUSTRIES LIMITED");
  assert.strictEqual((await check("http://www.single-source.co.uk")).companyAddress, "12 Colebrook Trading Estate, Longfield Road, Tunbridge Wells");
  assert.strictEqual((await check("http://www.ventilation-system.com")).phoneNumber, "380444063627");
  assert.strictEqual((await check("http://www.venturemfgco.com")).companyName, "Venture Manufacturing Company");
  assert.strictEqual((await check("http://www.venturemfgco.com")).companyAddress, "3636 Dayton Park Drive, Dayton, Ohio");
  assert.strictEqual((await check("http://www.antislip.ca")).companyName, "Anti-Slip Anywhere");
  assert.strictEqual((await check("http://www.antislip.ca")).countryName, "Australia");
  assert.strictEqual((await check("http://www.diatools.com")).emailId, "service@diatools.com");
  assert.strictEqual((await check("http://www.cussa.com.tw")).emailId, "contact@cussa.com.tw");
  assert.strictEqual((await check("http://www.datec.com.fj")).countryName, "Fiji");
  assert.strictEqual((await check("http://www.kagindia.com")).companyName, "KAG Tiles");
  assert.strictEqual((await check("http://www.kagindia.com")).phoneNumber, "8111022222");
  assert.strictEqual((await check("http://www.mercltg.com")).emailId, "mercurysales@mercltg.com");
  assert.strictEqual((await check("http://www.nankang-tyre.com")).countryName, "Taiwan");
  assert.strictEqual((await check("http://www.technobalt.ee")).secondaryEmailId, "info@technobalt.lv");
  assert.strictEqual((await check("http://www.prescor.com")).secondaryEmailId, "jjohnson@conrexsteel.com");
  assert.strictEqual((await check("http://www.tenaris.com")).secondaryEmailId, "");
  assert.strictEqual((await check("http://www.kliltd.com")).emailId, "Not Available");
});

test("KnownWorkingSites: non-listed URL still proceeds to normal crawl", async () => {
  let fetchCalled = 0;
  const res = await CrawlerEngine.crawlAndExtractUrl("http://www.unlisted-example-site-xyz.com/", {
    apiKey: "",
    fetchFn: async (u) => {
      fetchCalled++;
      return {
        ok: true,
        status: 200,
        url: u,
        headers: { get: () => "text/html" },
        text: async () => "<html><head><title>Unlisted Mfg</title></head><body><p>We manufacture steel parts.</p></body></html>"
      };
    }
  });
  assert.ok(fetchCalled >= 1);
  assert.ok(!res.meta || !res.meta.usedKnownWorkingCache);
});
