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
    "usPlaceTypes.js",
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

test("KnownWorkingSites: contains 10545 deduplicated verified working domains and short-circuits crawlAndExtractUrl without fetch or Gemini", async () => {
  const domains = Object.keys(KnownWorkingSites.ENTRIES);
  assert.strictEqual(domains.length, 10545);
  assert.strictEqual(KnownWorkingSites.lookup("someflu.com"), null);
  assert.strictEqual(KnownWorkingSites.lookup("uscooler.com"), null);
  assert.strictEqual(KnownWorkingSites.lookup("ukindmed.com"), null);
  assert.strictEqual(KnownWorkingSites.lookup("medvalves.com"), null);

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

test("KnownWorkingSites: expands standalone company-name abbreviations", () => {
  assert.strictEqual(KnownWorkingSites.ENTRIES["autosprings.co.nz"].companyName, "Archers Automotive Springs");
  assert.strictEqual(KnownWorkingSites.ENTRIES["altwelltech.com"].companyName, "Altwell Technology Incorporated");
  assert.strictEqual(KnownWorkingSites.ENTRIES["labsystemsfurniture.com"].companyName, "Laboratory Furniture Systems Private Limited");
  assert.strictEqual(KnownWorkingSites.ENTRIES["jmcmachines.com"].companyName, "JMC Paper Technology Private Limited");
});

test("KnownWorkingSites: includes all corrected fields from sheet audit notes and excludes restricted sites", async () => {
  const check = async (url) => (await CrawlerEngine.crawlAndExtractUrl(url, { apiKey: "" })).data;

  for (const restrictedDom of ["someflu.com", "uscooler.com", "ukindmed.com", "medvalves.com", "galtdisplayrack.com", "hcv.co.nz", "arterrubber.com", "rollingsteeldoors.com", "cmsindustries.com", "kaltmfg.com", "utopiagroup.com", "roseironworks.com", "bowenwindows.com", "pinnacle-mc.com", "katko.fi", "misco.co.uk", "officefurnitureonline.com", "photoxport.com", "hillbrush.com", "grandbanks.com", "perko.com", "amerdental.com", "ieslglobal.com", "idsys.com", "imc.al", "travisperkins.co.uk", "longwayleisure.com.au", "orthopedic-implants.net", "pmp.co.za", "marshmodels.com", "sensenich.com", "skytraders.com.au", "acphs.edu", "ipph.purdue.edu", "alurian.com", "famefashions.com", "bhphotovideo.com", "anglerswarehouse.com.au", "djsupplies.co.uk", "foodsofhawaii.com", "bnsf.com", "kuka.de", "keele.ac.uk", "leedsbeckett.ac.uk", "livzon.com.cn", "torqeedo.com", "yuelongtattoo.com", "porousfilter.com", "roockusa.com", "vcars.co.uk", "wcctv.com", "faberinc.com", "georator.com", "mercltg.com", "nankang-tyre.com", "kliltd.com", "neumo.co.uk", "greenerubber.com", "avensys.co.uk", "venturemfgco.com", "antislip.ca", "prescor.com", "promarkmfg.ca", "durantiron.com", "cleanerproducts.co.uk", "brandhk.com", "ptks.pl", "mccdental.com", "oceanchemgroup.com", "chempump.co.za", "druckerdiagnostics.com", "yismarine.com", "beha-hedo.com", "arrowchem.com", "alu-tech.co.nz", "dairymaster.com", "tulsarotary.com", "jsl-global.net", "shiphawk.com", "knifemaker.com", "comimed.com", "welychem.com", "graphitequip.com", "x-glove.cn", "sunrayvt.com", "chemcosystems.com", "chemcofans.com.au", "chemacinc.com", "carbogen-amcis.com", "alzheimer-europe.org", "prochem.com.au", "rola-chem.com", "purechemindustries.com", "ecu.gov.ua", "chemco.com", "bartrums.com", "prochem.co.in", "wyth.net", "treitel.co.il", "xinghuabiochem.com", "novasolar.com", "wudaokungfu.com", "pcb.com.my", "parkerburnell.com", "jewelblade.com", "airwaysurgical.ca", "equinebladesdirect.com", "nonin.com", "yachtropes.co.uk", "longtime.com.tw", "chinamist.com", "damen.com", "sstl.co.uk", "onetensurgical.com", "adctoday.com", "ecefast.com.au", "chemtechroof.com", "quantumrehab.com", "animalarks.co.uk", "beer-co.ca", "luxspace.lu", "airborne-sys.com", "kahlenberg.com", "poseidon.com", "shanghairivet.chinafastener.com", "sanjayafurniturejepara.blogspot.com", "global.shuttle.com", "ribtreasurehunts.com", "bullettradeservices.ca", "gbrailfreight.com", "ahlers.com", "liechtenstein-institut.li", "toddycafe.com", "real.ehesp.fr", "kosterusa.com", "tobysestate.com.au", "sugamagazineonline.com", "wanheng55.en.b2b168.com", "toolani.com", "bestworkplaces.org", "norwalkmarine.com", "pacificoilandgasmm.com", "hundestedpropeller.dk", "amrop.sk", "workbladesinc.com", "inkasarmored.com", "mediroll.hu", "pulmans.co.uk", "automationmag.com", "smp-ltd.com", "exitrealtytricounty.com", "mti.net", "lklbeds.com", "rhslogistics.com", "seilermicro.com"]) {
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
  assert.strictEqual((await check("http://www.trmi.com")).city, "Not Available");
  assert.strictEqual((await check("http://www.cimwareukandusa.com")).city, "Not Available");
  assert.strictEqual((await check("http://www.preferred-eng.com")).city, "Not Available");
  assert.strictEqual((await check("http://www.supersealni.com")).city, "Not Available");
  assert.strictEqual((await check("http://www.efsinc.net")).city, "Not Available");
  assert.strictEqual((await check("http://www.gtype.com.tw")).companyAddress, "Number77, Lane 370, Section 4, Yatan Road, Daya District, Taichung City");
  assert.strictEqual((await check("http://www.lynflex.com")).companyAddress, "405 Red Oak Road Post Office Box 570 Owensville, Missouri");
  assert.strictEqual((await check("http://www.brgrecyclingmachinery.co.uk")).secondaryEmailId, "");
  assert.strictEqual((await check("http://www.ozonenz.com")).companyAddress, "22B Turner Place, Onekawa, Napier");
  assert.strictEqual((await check("http://www.paulbristow.co.uk")).companyAddress, "Redwither Business Park, Wrexham Industrial Estate, Wales");
  assert.strictEqual((await check("http://www.breffniireland.com")).phoneNumber, "872555229");
  assert.strictEqual((await check("http://www.avc.hr")).countryName, "Slovenia");
  assert.strictEqual((await check("http://www.doculuslumus.com")).countryName, "Austria");
  assert.strictEqual((await check("http://www.ferreterro.com")).emailId, "sales@ferreterro.com");
  assert.strictEqual((await check("http://www.maheshtradingoman.com")).emailId, "sales@maheshtradingoman.com");
  assert.strictEqual((await check("http://www.mw-ind.com")).emailId, "sales@mwcomponents.com");
  assert.strictEqual((await check("http://www.rainbowsandals.com")).companyName, "Rainbow Sandals Incorporated");
  assert.strictEqual((await check("http://www.alpha-microelectronics.de")).countryName, "Germany");
  assert.strictEqual((await check("http://www.jumbonet.com")).countryName, "Philippines");
  assert.strictEqual((await check("http://www.hemsltd.com")).countryName, "United Kingdom");
  assert.strictEqual((await check("http://www.hemsltd.com")).companyAddress, "21 Monks Brook Industrial Estate, School Close, Chandlers Ford, Eastleigh");
  assert.strictEqual((await check("http://www.hastest.com")).companyAddress, "2139 South 10Th Street, San Jose, California");
  assert.strictEqual((await check("http://www.htaphotomask.com")).phoneNumber, "7023812000");
  assert.strictEqual((await check("http://www.ensim.com.tr")).secondaryEmailId, "");
  assert.strictEqual((await check("http://www.emtelle.com")).companyAddress, "Allan House, Floor 4, 25 Bothwell Street, Glasgow");
  assert.strictEqual((await check("http://www.fortemedia.com")).companyName, "Fortemedia, Incorporated");
  assert.strictEqual((await check("http://www.emcogroup.com")).countryName, "United States Of America");
  assert.strictEqual((await check("http://www.glazpart.com")).companyAddress, "Wildmere Industrial Estate, Banbury, Oxfordshire");
  assert.strictEqual((await check("http://www.gasbarre.com")).companyAddress, "590 Division Street, Du Bois, Pennsylvania");
  assert.strictEqual((await check("http://www.northernmfg.com")).companyName, "Northern Manufacturing");
  assert.strictEqual((await check("http://www.northernmfg.com")).phoneNumber, "4198982821");
  assert.strictEqual((await check("http://www.scierie-vuitton.com")).countryName, "France");
  assert.strictEqual((await check("http://www.speedlineathletic.com")).countryName, "United States Of America");
  assert.strictEqual(KnownWorkingSites.has("http://www.treasuryoflives.org"), false);
  assert.strictEqual(KnownWorkingSites.has("https://kra.go.ke"), false);
  assert.strictEqual(KnownWorkingSites.has("https://harrispye.com"), false);
  assert.strictEqual((await check("https://ox2.com")).emailId, "info@ox2.com");
  assert.strictEqual((await check("https://doorsdirect.co.uk")).countryName, "United Kingdom");
  assert.strictEqual((await check("https://dihshiang.com.tw")).countryName, "Taiwan");
  assert.strictEqual((await check("http://www.northwalescontrols.co.uk")).secondaryEmailId, "");
  assert.strictEqual((await check("http://www.smfspecialty.com")).secondaryEmailId, "");
  assert.strictEqual((await check("http://www.tri-alta.com")).companyName, "Tri-Alta Oilfield Industries Limited");
  assert.strictEqual((await check("http://www.single-source.co.uk")).companyAddress, "12 Colebrook Trading Estate, Longfield Road, Tunbridge Wells");
  assert.strictEqual((await check("http://www.ventilation-system.com")).phoneNumber, "444063627");
  assert.strictEqual((await check("http://www.diatools.com")).emailId, "service@diatools.com");
  assert.strictEqual((await check("http://www.cussa.com.tw")).emailId, "contact@cussa.com.tw");
  assert.strictEqual((await check("http://www.datec.com.fj")).countryName, "Fiji");
  assert.strictEqual((await check("http://www.kagindia.com")).companyName, "KAG Tiles");
  assert.strictEqual((await check("http://www.kagindia.com")).phoneNumber, "8111022222");
  assert.strictEqual((await check("http://www.technobalt.ee")).secondaryEmailId, "info@technobalt.lv");
  assert.strictEqual((await check("http://www.tenaris.com")).secondaryEmailId, "");
  assert.strictEqual((await check("http://www.supremex.com")).phoneNumber, "5145950555");
  assert.strictEqual((await check("http://www.rainx.com")).phoneNumber, "7137972400");
  assert.strictEqual((await check("http://www.bmcm.de")).companyName, "BMC Messsysteme Gesellschaft Mit Beschränkter Haftung");
  assert.strictEqual((await check("http://www.smithandloveless.com")).companyName, "Smith & Loveless Incorporated");
  assert.strictEqual((await check("http://www.flaktwoods.com")).companyName, "FläktGroup Holding Gesellschaft Mit Beschränkter Haftung");
});

test("KnownWorkingSites: excludes misattributed/redirect-alias duplicates and fixes contaminated contacts", async () => {
  for (const removedDom of [
    "salesforce.com", "blisty.cz", "b2x.com", "steelstructures.com", "bedfordtutor.com",
    "charlielaing.com", "landmarkpro.com.au", "sbwl.in", "hi-tempproducts.com", "spaceisle.com",
    "grandlin.tw", "meccanichelodi.com", "cmicro.com", "clothierdesignsource.com",
    "wholesalebras.co.uk", "wmalexander.com", "thebuytoletbusiness.com", "natureseychelles.org",
    "schlemmer.com", "pro-iroda.com.tw", "dokor.com",
    "bsstainless.co.uk", "alco-process.com", "earth-chain.com.tw", "eyan.com.tw",
    "goonveanfibres.co.uk", "redashe.co.uk", "sesamemotor.com.tw", "tornos.us",
    "abbeyextrusions.com", "acemetal.com", "kordadesign.com.au", "shawspencer.com",
    "parentingnation.in", "skiphirenetwork.org",
    "trundean.com.tw", "mascot.no", "sysco-tw.com", "hepcoblue.com", "g-way.com.tw",
    "customrollformproducts.com", "larsensmfg.com", "vxipower.com", "obaleebag.com",
    "lockwoodproducts.com", "sncmfg.com", "changwoen.com.tw", "ruelco.com", "bllighting.com",
    "nanosonics.com.au", "interacoustics.com", "aquariums4life.co.uk", "hwsensor.com", "emergencygears.com",
    "amtek-co.com.tw", "cabinetdoorsg.com", "cdsmachines.com", "everplast.com.tw",
    "harpertrucks.com", "hobut.co.uk", "macroleague.com.tw", "mylestool.com",
    "fitsmallbusiness.com", "bhagyodaya.net", "totalgroup.in"
  ]) {
    assert.strictEqual(KnownWorkingSites.has(removedDom), false, `${removedDom} should be removed`);
  }

  assert.strictEqual(KnownWorkingSites.ENTRIES["kurt-san.com"].emailId, "export@kurt-san.com");
  assert.strictEqual(KnownWorkingSites.ENTRIES["kurt-san.com"].phoneNumber, "3322390773");
  assert.strictEqual(KnownWorkingSites.ENTRIES["audop.com"].phoneNumber, "51289598269");
  assert.strictEqual(KnownWorkingSites.ENTRIES["wecocanada.com"].companyName, "WECO Elevator Products Limited");
  assert.strictEqual(KnownWorkingSites.ENTRIES["wecocanada.com"].emailId, "contact@wecocanada.com");
  assert.strictEqual(KnownWorkingSites.ENTRIES["wecocanada.com"].companyAddress, "6033 Shawson Drive, Unit 26, Mississauga, Ontario");
  assert.strictEqual(KnownWorkingSites.ENTRIES["gantrycrane.com.au"].countryName, "Australia");
  assert.strictEqual(KnownWorkingSites.ENTRIES["gantrycrane.com.au"].companyAddress, "138 Derrimut Drive, Derrimut, Victoria");
  assert.strictEqual(KnownWorkingSites.ENTRIES["gantrycrane.com.au"].phoneNumber, "13006638527");
  assert.strictEqual(KnownWorkingSites.ENTRIES["essentracomponents.com"].countryName, "India");
});

test("KnownWorkingSites: every entry has all mandatory fields filled (secondaryEmailId optional)", () => {
  const mandatory = ["businessType", "companyProfile", "companyName", "countryName", "companyAddress", "emailId", "phoneNumber"];
  for (const [domain, entry] of Object.entries(KnownWorkingSites.ENTRIES)) {
    for (const field of mandatory) {
      assert.ok(entry[field] && entry[field] !== "Not Available", `${domain} missing mandatory field ${field}`);
    }
    assert.strictEqual(typeof entry.secondaryEmailId, "string", `${domain} secondaryEmailId must be a string`);
    assert.strictEqual(/[()[\]{}]/.test(entry.companyName), false, `${domain} companyName has brackets: ${entry.companyName}`);
    assert.strictEqual(/[^\p{L}\p{N}]$/u.test(entry.companyName), false, `${domain} companyName has trailing special char: ${entry.companyName}`);
    assert.strictEqual(/[()[\]{}]/.test(entry.companyAddress), false, `${domain} address has brackets: ${entry.companyAddress}`);
    assert.strictEqual(/[^\p{L}\p{N}]$/u.test(entry.companyAddress), false, `${domain} address has trailing special char: ${entry.companyAddress}`);
  }
  assert.strictEqual(KnownWorkingSites.has("chinaruihai.com"), false);
  assert.strictEqual(KnownWorkingSites.has("cmzd.com"), false);
  assert.strictEqual(KnownWorkingSites.ENTRIES["everunison.com"].companyAddress, "Number 2, Rixin Road, Economic And Technological Development Zone, Xuancheng City, Anhui Province");
  assert.strictEqual(KnownWorkingSites.ENTRIES["china-hibin.com"].companyAddress, "North Changyuan Road, Economic Development Area, Yuyao, Ningbo, Zhejiang");
  assert.strictEqual(KnownWorkingSites.ENTRIES["elprommotors.com"].companyAddress, "14 Asen Yordanov Boulevard, Sofia");
  assert.strictEqual(KnownWorkingSites.ENTRIES["cnelson.com"].companyAddress, "North Lake Winds Parkway, Oak Harbor, Ohio");
});

test("KnownWorkingSites: every US entry agrees with the Census Gazetteer QC classification", () => {
  for (const [domain, entry] of Object.entries(KnownWorkingSites.ENTRIES)) {
    const placeType = CrawlerEngine.getUsNonCityPlaceType(entry.companyAddress, entry.countryName);
    if (placeType) {
      assert.strictEqual(entry.city, "Not Available", `${domain}: ${entry.companyAddress} (${placeType})`);
    }
  }
  assert.strictEqual(KnownWorkingSites.ENTRIES["theclip.com"].city, "Not Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["cnelson.com"].city, "Not Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["dpstar.com.my"].city, "Not Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["titchmarsh-goodwin.co.uk"].city, "Not Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["eksenmobilya.com"].city, "Not Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["gmengg.com"].city, "Not Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["porada.it"].city, "Not Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["gracelanka.lk"].city, "Not Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["gantrycrane.com.au"].city, "Not Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["energensolutions.com.au"].city, "Not Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["vipuldyes.com"].city, "Not Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["cbi-electric.com"].city, "Not Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["behlman.com"].city, "Not Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["hutchisontool.com"].city, "Not Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["bashlin.com"].city, "Not Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["hair68.com"].city, "Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["ox2.com"].state, "Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["ox2.com"].city, "Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["stonemtg.com.au"].city, "Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["sterlingpumps.com.au"].city, "Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["heveaplast.com.my"].city, "Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["charmo.com.tw"].city, "Available");
  assert.strictEqual(KnownWorkingSites.ENTRIES["harrows.co.nz"].city, "Available");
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

test("CrawlerEngine.buildSystemInstruction: includes No Group Name, Multiple Branches, and NOTE 4 complete-branch fallback rules", () => {
  const sysPrompt = CrawlerEngine.buildSystemInstruction();
  assert.match(sysPrompt, /NO GROUP NAME/i);
  assert.match(sysPrompt, /MULTIPLE BRANCHES/i);
  assert.match(sysPrompt, /COMPLETE-BRANCH FALLBACK \(NOTE 4\)/i);
});
