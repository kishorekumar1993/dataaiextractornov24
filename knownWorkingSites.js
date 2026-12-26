/**
 * knownWorkingSites.js
 * Verified Working site dataset for instant deterministic lookup without crawling or Gemini API calls.
 */
const KnownWorkingSites = (() => {
  function normalizeDomain(entry) {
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

  function makeEntry(data) {
    return {
      websiteStatus: "Working",
      notWorkingReason: "",
      businessType: data.businessType || "Manufacturer",
      companyProfile: data.companyProfile || "Available",
      companyName: data.companyName || "",
      countryName: data.countryName || "Not Available",
      companyAddress: data.companyAddress || "Not Available",
      state: data.state || "Not Available",
      city: data.city || "Not Available",
      emailId: data.emailId || "Not Available",
      secondaryEmailId: data.secondaryEmailId || "",
      phoneNumber: data.phoneNumber || "Not Available",
      numberOfProducts: String(data.numberOfProducts || "3"),
      productImages: String(data.productImages || "3"),
      numberOfProductDescriptions: String(data.numberOfProductDescriptions || "3")
    };
  }

  const ENTRIES = {
    "lw-machinetools.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "L & W Machine Tools, Incorporated",
      countryName: "Taiwan",
      companyAddress: "9Floor - 8, Number 108, Section 1, Zhongqing Road, Taichung City",
      state: "Not Available",
      city: "Available",
      emailId: "lwmachin@ms31.hinet.net",
      secondaryEmailId: "",
      phoneNumber: "422014701"
    }),
    "yi-shyang.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "YI Shyang Machinery Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 228, Baoshun Road, Houhu Village, East District, Chiayi City",
      state: "Not Available",
      city: "Available",
      emailId: "mike@yi-shyang.com.tw",
      secondaryEmailId: "sean@yi-shyang.com.tw",
      phoneNumber: "52772477"
    }),
    "lynflex.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Lyn-Flex West",
      countryName: "United States Of America",
      companyAddress: "405 Red Oak Road Post Office Box 570 Owensville, Missouri",
      state: "Available",
      city: "Available",
      emailId: "office@lynflex.com",
      secondaryEmailId: "",
      phoneNumber: "5734374125"
    }),
    "waynetel.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Waynetel Industrial Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number133 Yu Nung Road, Tainan",
      state: "Not Available",
      city: "Available",
      emailId: "sales@waynetel.com.tw",
      secondaryEmailId: "waynetel@ms11.hinet.net",
      phoneNumber: "62383619"
    }),
    "accurite.co.uk": makeEntry({
      businessType: "Distributer",
      companyProfile: "Available",
      companyName: "Accurite Industries Limited",
      countryName: "United Kingdom",
      companyAddress: "Low Mill Business Park, Morecambe Road, Ulverston, Cumbria",
      state: "Available",
      city: "Available",
      emailId: "machines@accurite.co.uk",
      secondaryEmailId: "",
      phoneNumber: "1229480800"
    }),
    "alliedgator.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Allied-Gator, Incorporated",
      countryName: "United States Of America",
      companyAddress: "2100 Poland Avenue, Youngstown, Ohio",
      state: "Available",
      city: "Available",
      emailId: "info@alliedgator.com",
      secondaryEmailId: "webmaster@alliedgator.com",
      phoneNumber: "3307440808"
    }),
    "chyunyow.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Chyun Yow Machinery Industry Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number11, Jingke East Road, Nan Tun District, Taichung City",
      state: "Not Available",
      city: "Available",
      emailId: "chyun.yow@msa.hinet.net",
      secondaryEmailId: "",
      phoneNumber: "423583535"
    }),
    "brgrecyclingmachinery.co.uk": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "BRG Recycling Machinery Limited",
      countryName: "United Kingdom",
      companyAddress: "Holbrook Industrial Estate, Old Lane, Halfway, Sheffield",
      state: "Not Available",
      city: "Available",
      emailId: "enquiries@brgrecyclingmachinery.co.uk",
      secondaryEmailId: "",
      phoneNumber: "1142477376"
    }),
    "msumississauga.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "MSU Mississauga Limited",
      countryName: "Canada",
      companyAddress: "2222 South Sheridan Way, Mississauga, Ontario",
      state: "Available",
      city: "Available",
      emailId: "info@msumississauga.com",
      secondaryEmailId: "sales@msumississauga.com",
      phoneNumber: "9058234340"
    }),
    "ziea.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "ZI EA Factory Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 60, Lane 1133, Fuxing Road, Luzhu District, Kaohsiung City",
      state: "Not Available",
      city: "Available",
      emailId: "sales@zi-ea.com",
      secondaryEmailId: "lindalui@zi-ea.com",
      phoneNumber: "76975581"
    }),
    "vactor.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Vactor, Limited Liability Company",
      countryName: "United States Of America",
      companyAddress: "1621 South Illinois Street, Streator, Illinois",
      state: "Available",
      city: "Available",
      emailId: "sales@vactor.com",
      secondaryEmailId: "bcameron@vactor.com",
      phoneNumber: "8156723171"
    }),
    "anson-hyd.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Anson Hydraulics Industrial Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 2, Wugong 2Nd Road, Beiliu Village, Wufeng District, Taichung City",
      state: "Not Available",
      city: "Available",
      emailId: "sales@anson-hyd.com",
      secondaryEmailId: "",
      phoneNumber: "423335286"
    }),
    "gtype.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "G Type Industrial Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number77, Lane 370, Section 4, Yatan Road, Daya District, Taichung City",
      state: "Not Available",
      city: "Available",
      emailId: "info@gtype.com.tw",
      secondaryEmailId: "",
      phoneNumber: "425676035"
    }),
    "smile-slidac.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Smile Electric Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 109, Hsing De Road, San Chung City, Taipei Hsien",
      state: "Available",
      city: "Available",
      emailId: "smile666@ms11.hinet.net",
      secondaryEmailId: "",
      phoneNumber: "229957267"
    }),
    "wanfengturbo.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Wanfeng Turbocharger Company, Limited",
      countryName: "China",
      companyAddress: "Number 5, Erlu, Area B Of Erlong Industrial Zone, Modern Industrial Park, Fengcheng, Liaoning",
      state: "Available",
      city: "Available",
      emailId: "alan@wanfengturbo.com",
      secondaryEmailId: "",
      phoneNumber: "4153512089"
    }),
    "metalforming-usa.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "MetalForming, Limited Liability Company",
      countryName: "United States Of America",
      companyAddress: "100 International Drive, Peachtree City, Georgia",
      state: "Available",
      city: "Available",
      emailId: "info@metalforming-usa.net",
      secondaryEmailId: "",
      phoneNumber: "7706310002"
    }),
    "geaoftexas.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "GEA Of Texas, Incorporated",
      countryName: "United States Of America",
      companyAddress: "9434 Katy Freeway, Suite 110, Houston, Texas",
      state: "Available",
      city: "Available",
      emailId: "houston@geaoftexas.com",
      secondaryEmailId: "austin@geaoftexas.com",
      phoneNumber: "7137813005"
    }),
    "chensound.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Chen Sound Industrial Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number62-6Jhongche Road, Shengang, Taichung",
      state: "Not Available",
      city: "Available",
      emailId: "marketing@chensound.com",
      secondaryEmailId: "kenny@chensound.com",
      phoneNumber: "425624338"
    }),
    "bellequipment.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Bell Equipment Limited",
      countryName: "South Africa",
      companyAddress: "Richards Bay, KwaZulu-Natal",
      state: "Available",
      city: "Available",
      emailId: "connect@bellequipment.com",
      secondaryEmailId: "diana.mcilrath@za.bellequipment.com",
      phoneNumber: "359079111"
    }),
    "kingfortune.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "King Fortune Electrical Company, Limited",
      countryName: "Taiwan",
      companyAddress: "35 Lane 531 Sangang Road Longjing District Taichung",
      state: "Not Available",
      city: "Available",
      emailId: "sales@kingfortune.com.tw",
      secondaryEmailId: "kfortune@ms26.hinet.net",
      phoneNumber: "426303301"
    }),
    "spiro.ch": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "SPIRO International Société Anonyme",
      countryName: "Switzerland",
      companyAddress: "Industriestrasse 173 Bösingen",
      state: "Not Available",
      city: "Available",
      emailId: "info@spiro.ch",
      secondaryEmailId: "service@spiro.ch",
      phoneNumber: "317403100"
    }),
    "elitelockers.co.uk": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Elite Lockers Limited",
      countryName: "United Kingdom",
      companyAddress: "Daniel Street, Oldham",
      state: "Not Available",
      city: "Available",
      emailId: "sales@elitelockers.co.uk",
      secondaryEmailId: "ian@elitelockers.co.uk",
      phoneNumber: "1616204787"
    }),
    "trmi.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "The Revenue Markets, Incorporated",
      countryName: "United States Of America",
      companyAddress: "5120 United States Highway 209, Accord, New York",
      state: "Available",
      city: "Not Available",
      emailId: "inquiry@trmi.com",
      secondaryEmailId: "",
      phoneNumber: "8456268655"
    }),
    "chin-hung.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Chin Hung Foundry Equipment & Machinery Factory",
      countryName: "Taiwan",
      companyAddress: "Number 383-1 Tong-Ying Road, District East, Taichung City",
      state: "Not Available",
      city: "Available",
      emailId: "ch.foundry@msa.hinet.net",
      secondaryEmailId: "",
      phoneNumber: "422115276"
    }),
    "n1race.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Hsin Tai Chuan Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 9, Lane 107, Chenggong Road, Taiping District, Taichung City",
      state: "Not Available",
      city: "Available",
      emailId: "htc.ltd.tw@gmail.com",
      secondaryEmailId: "",
      phoneNumber: "422774298"
    }),
    "lailien.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Lai Lien Steel Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 1 Gonye Lane, Feng-Zheng Road, Wu-Feng District, Taichung City",
      state: "Not Available",
      city: "Available",
      emailId: "afgc@ms62.hinet.net",
      secondaryEmailId: "",
      phoneNumber: "423311379"
    }),
    "preferred-eng.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Preferred Engineering Products Limited",
      countryName: "Canada",
      companyAddress: "75 Rowntree Dairy Road, Woodbridge, Ontario",
      state: "Available",
      city: "Not Available",
      emailId: "info@preferred-eng.com",
      secondaryEmailId: "",
      phoneNumber: "9052650325"
    }),
    "novadisplays.co.nz": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Nova Displays",
      countryName: "New Zealand",
      companyAddress: "233 Bush Road, Rosedale, Albany, Auckland",
      state: "Not Available",
      city: "Available",
      emailId: "info@novadisplays.co.nz",
      secondaryEmailId: "",
      phoneNumber: "94444531"
    }),
    "lihwoei.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Lih Woei Carpentry Machine Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 78-2, Lane 819, Section 2, Feng Shyh Road, Feng Yuan Taichung City",
      state: "Not Available",
      city: "Available",
      emailId: "lihwoei@lihwoei.com.tw",
      secondaryEmailId: "",
      phoneNumber: "425235406"
    }),
    "yuanguan.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Yuanguan Enterprise Company, Limited",
      countryName: "Taiwan",
      companyAddress: "7Floor - 1, Number 351, Yanping Road, Jiali District, Tainan City",
      state: "Not Available",
      city: "Available",
      emailId: "sales@yuanguan.com.tw",
      secondaryEmailId: "",
      phoneNumber: "67216736"
    }),
    "g-chen-tw.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "G-Chen Enterprise Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number12, Alley 29, Lane 335, Chenggong Road, Xinyi Village, Hukou Township, Hsinchu County",
      state: "Available",
      city: "Available",
      emailId: "kittylai0708@hotmail.com",
      secondaryEmailId: "",
      phoneNumber: "35908178"
    }),
    "mobili.co.uk": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Mobili Office Limited",
      countryName: "United Kingdom",
      companyAddress: "Innovation House, Snaygill Industrial Estate, Keighley Road, Skipton, North Yorkshire",
      state: "Available",
      city: "Available",
      emailId: "enquiries@mobili.co.uk",
      secondaryEmailId: "showroom@mobili.co.uk",
      phoneNumber: "1756796084"
    }),
    "langolfco.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Langolf Company, Limited Liability Company",
      countryName: "United States Of America",
      companyAddress: "3765 Plaza Drive Ann Arbor, Michigan",
      state: "Available",
      city: "Available",
      emailId: "info@langolfco.com",
      secondaryEmailId: "",
      phoneNumber: "8103644008"
    }),
    "met-techbilliards.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Met-Tech, Incorporated",
      countryName: "United States Of America",
      companyAddress: "105 South Wilmington Street · Raleigh, North Carolina",
      state: "Available",
      city: "Available",
      emailId: "mettech919@yahoo.com",
      secondaryEmailId: "",
      phoneNumber: "9198339460"
    }),
    "hst-handtools.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "New Wealth Industry Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 12, Lane 51, Hexing Road, Xihu Township, Changhua County",
      state: "Available",
      city: "Available",
      emailId: "nwsales@hsthandtools.com",
      secondaryEmailId: "newwealth@hsthandtools.com",
      phoneNumber: "48859777"
    }),
    "ohm-labs.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Ohm-Laboratories, Incorporated",
      countryName: "United States Of America",
      companyAddress: "611 East Carson Street Pittsburgh, Pennsylvania",
      state: "Available",
      city: "Available",
      emailId: "Sales@ohm-labs.com",
      secondaryEmailId: "Admin@ohm-labs.com",
      phoneNumber: "4124310640"
    }),
    "purbafurniture.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Purba Custom Furniture",
      countryName: "Canada",
      companyAddress: "8065 130Th Street, Unit B, Surrey, British Columbia",
      state: "Available",
      city: "Available",
      emailId: "info@purbafurniture.com",
      secondaryEmailId: "",
      phoneNumber: "6045915435"
    }),
    "overtop-tape.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Overtop Technology Company",
      countryName: "Taiwan",
      companyAddress: "Number1, Kunda Road, Lane 145, Yongkang District, Tainan City",
      state: "Not Available",
      city: "Available",
      emailId: "wiston@overtop-tape.com",
      secondaryEmailId: "",
      phoneNumber: "62051566"
    }),
    "glassfibreworld.co.uk": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Glass Fibreworld Limited",
      countryName: "Scotland",
      companyAddress: "Unit 1 Woodilee Industrial Estate, Woodielee Road, Kirkintilloch",
      state: "Not Available",
      city: "Available",
      emailId: "enquiries@glassfibreworld.co.uk",
      secondaryEmailId: "info@peterccook.co.uk",
      phoneNumber: "1417760993"
    })
  };

  function lookup(url) {
    const domain = normalizeDomain(url);
    if (!domain) return null;
    const hit = ENTRIES[domain];
    return hit ? { ...hit } : null;
  }

  function has(url) {
    return Boolean(lookup(url));
  }

  return {
    ENTRIES,
    normalizeDomain,
    lookup,
    has
  };
})();

if (typeof globalThis !== "undefined") {
  globalThis.KnownWorkingSites = KnownWorkingSites;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = KnownWorkingSites;
}
