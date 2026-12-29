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
    }),
    "res-q-jack.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Res-Q-Jack, Incorporated",
      countryName: "United States Of America",
      companyAddress: "1580 Lake Street, Elmira, New York",
      state: "Available",
      city: "Available",
      emailId: "info@res-q-jack.com",
      secondaryEmailId: "freedemo@res-q-jack.com",
      phoneNumber: "6077391209"
    }),
    "internaltool.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Internal Tool, Incorporated",
      countryName: "United States Of America",
      companyAddress: "1813 Yeager Avenue, La Verne, California",
      state: "Available",
      city: "Available",
      emailId: "sales@internaltool.com",
      secondaryEmailId: "info@internaltool.com",
      phoneNumber: "9093922627"
    }),
    "mei-li.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Mei-Li Mold Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 12, Lane 24, Junan Street, Zunsheng Village, Shulin District, New Taipei City",
      state: "Not Available",
      city: "Available",
      emailId: "nickchen@mei-li.com.tw",
      secondaryEmailId: "",
      phoneNumber: "226884733"
    }),
    "supersealni.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Super Seal Window Systems Limited",
      countryName: "Northern Ireland",
      companyAddress: "Unit 3 Moyola Industrial Estate, Moyola Road, Castledawson, County Londonderry",
      state: "Available",
      city: "Not Available",
      emailId: "sales@supersealni.com",
      secondaryEmailId: "reception@supersealni.com",
      phoneNumber: "2879469606"
    }),
    "sefascrew.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "SE FA Enterprise Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number11-51, Hsin Chuang Road, Kangshan District, Kaohsiung City",
      state: "Not Available",
      city: "Available",
      emailId: "sefa.screw@msa.hinet.net",
      secondaryEmailId: "",
      phoneNumber: "76232597"
    }),
    "walte.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Walter Machine, Incorporated",
      countryName: "Taiwan",
      companyAddress: "Number 76, Baogao Road, Xindian District, New Taipei City",
      state: "Not Available",
      city: "Available",
      emailId: "webservice@walte.com",
      secondaryEmailId: "",
      phoneNumber: "229186772"
    }),
    "shoprider.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Shoprider Mobility Products, Incorporated",
      countryName: "United States Of America",
      companyAddress: "1338 Storm Parkway Suite D, Los Angeles, California",
      state: "Available",
      city: "Available",
      emailId: "customerservice@shoprider.com",
      secondaryEmailId: "information@shoprider.com",
      phoneNumber: "3103288866"
    }),
    "travel-joy.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Travel-Joy International Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 103-1, Section 4, Yuanlu Road, Pu Hsin Hsiang, Chung Hua Hsien",
      state: "Available",
      city: "Available",
      emailId: "rachel.chu@travel-joy.com",
      secondaryEmailId: "tony@travel-joy.com",
      phoneNumber: "48282688"
    }),
    "dudek-bock.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Dudek & Bock Spring Manufacturing Company, Limited Liability Company",
      countryName: "United States Of America",
      companyAddress: "5100 West Roosevelt Road Chicago, Illinois",
      state: "Available",
      city: "Available",
      emailId: "sales@dudek-bock.com",
      secondaryEmailId: "info@dudek-bock.com",
      phoneNumber: "7733794100"
    }),
    "proline-global.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Proline Pipe Equipment, Incorporated",
      countryName: "Canada",
      companyAddress: "7141 – 67Th Street Northwest, Edmonton, Alberta",
      state: "Available",
      city: "Available",
      emailId: "sales@proline-global.com",
      secondaryEmailId: "orderdesk@proline-global.com",
      phoneNumber: "7804656161"
    }),
    "perfectiongear.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Perfection Gear, Incorporated",
      countryName: "United States Of America",
      companyAddress: "9 North Bear Creek Road, Asheville, North Carolina",
      state: "Available",
      city: "Available",
      emailId: "pgsales@winsmith.com",
      secondaryEmailId: "kputt@winsmith.com",
      phoneNumber: "8282530000"
    }),
    "cnairnailer.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Yuyao Jinshuai Air Tools Company, Limited",
      countryName: "China",
      companyAddress: "Number69, Changfeng Bridge, Yuyao City, Ningbo, Zhejiang, Mainland",
      state: "Available",
      city: "Available",
      emailId: "cnairnailer@163.com",
      secondaryEmailId: "cnairnailer@gmail.com",
      phoneNumber: "13456140973"
    }),
    "jmcaps.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "JM Caps Company, Limited",
      countryName: "Vietnam",
      companyAddress: "Lot C7, Viet Huong Industry Zone, Thuan Giao Ward, Thuan An City, Binh Duong Province",
      state: "Available",
      city: "Available",
      emailId: "judy@jmcaps.com.tw",
      secondaryEmailId: "jmcaps@ms11.hinet.net",
      phoneNumber: "2743753256"
    }),
    "hi-powerlock.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Hi-Power Lock Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number126, Hai Huan Street, Tainan City",
      state: "Not Available",
      city: "Available",
      emailId: "hipower.lock@msa.hinet.net",
      secondaryEmailId: "",
      phoneNumber: "62567451"
    }),
    "hpb-industry.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "HPB Motion Control Company, Limited",
      countryName: "Taiwan",
      companyAddress: "4Floor, Number120, Section1, San Min Road, Ban Qiao District, New Taipei City",
      state: "Not Available",
      city: "Available",
      emailId: "hpb.motion@msa.hinet.net",
      secondaryEmailId: "sales@motortronics.com",
      phoneNumber: "289645666"
    }),
    "verticut.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Baxter Verticut Incorporated",
      countryName: "Canada",
      companyAddress: "27 Kenhar Drive, North York, Ontario",
      state: "Available",
      city: "Available",
      emailId: "jbaxter@verticut.com",
      secondaryEmailId: "mbaxter@verticut.com",
      phoneNumber: "4167417100"
    }),
    "kingood.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Kingood Machinery Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 398, 400, 402, 414, Xiaoxinying, Shanhua District, Tainan City",
      state: "Not Available",
      city: "Available",
      emailId: "kingood@ms14.hinet.net",
      secondaryEmailId: "roots.blower@msa.hinet.net",
      phoneNumber: "65850446"
    }),
    "iconmfg.co.nz": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Icon Manufacturing Limited",
      countryName: "New Zealand",
      companyAddress: "55 Lansford Cresent, Avondale, Auckland",
      state: "Not Available",
      city: "Available",
      emailId: "iconman@xtra.co.nz",
      secondaryEmailId: "",
      phoneNumber: "98286828"
    }),
    "v-style.com.my": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Embun Persona Sendirian Berhad",
      countryName: "Malaysia",
      companyAddress: "Lot 12, Jalan Perusahaan 3, Kawasan Perusahaan Beranang, Beranang, Selangor",
      state: "Available",
      city: "Available",
      emailId: "leonard@v-style.com.my",
      secondaryEmailId: "",
      phoneNumber: "387668822"
    }),
    "good-tools.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Good Year Hardware Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number1 Lane 419 Changlu Road Section7 Chiaotou Village Fuhsing Hsiang Changhua Hsien",
      state: "Available",
      city: "Available",
      emailId: "chuckchen@good-tools.com",
      secondaryEmailId: "dolly@good-tools.com",
      phoneNumber: "47755229"
    }),
    "everising.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Everising Machine Company",
      countryName: "Taiwan",
      companyAddress: "Number1, Jingke 1St Road, Nantun District, Taichung",
      state: "Not Available",
      city: "Available",
      emailId: "evrs@everising.com.tw",
      secondaryEmailId: "",
      phoneNumber: "423505300"
    }),
    "jm-pack.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Jia-Min Packaging Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 30-1, Gongyequ 35Th Road, Xitun District Taichung City",
      state: "Not Available",
      city: "Available",
      emailId: "jmpack@ms23.hinet.net",
      secondaryEmailId: "",
      phoneNumber: "423595119"
    }),
    "epiphotonics.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Epiphotonics USA, Incorporated",
      countryName: "United States Of America",
      companyAddress: "832 Jury Court, Unit 3, San Jose, California",
      state: "Available",
      city: "Available",
      emailId: "info@epiphotonics.com",
      secondaryEmailId: "sales@epiphotonics.com",
      phoneNumber: "4089207019"
    }),
    "truckcraft.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "TruckCraft Corporation",
      countryName: "United States Of America",
      companyAddress: "5751 Molly Pitcher Highway, Chambersburg, Pennsylvania",
      state: "Available",
      city: "Not Available",
      emailId: "info@truckcraft.com",
      secondaryEmailId: "sales@truckcraft.com",
      phoneNumber: "7173752900"
    }),
    "falco.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Falco Electronics Limited",
      countryName: "United States Of America",
      companyAddress: "4970 Southwest 72Nd Avenue, 104, Miami, Florida",
      state: "Available",
      city: "Available",
      emailId: "info@falco.com",
      secondaryEmailId: "sales@falco.com",
      phoneNumber: "3056629076"
    }),
    "filterfit.com.au": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Filterfit Proprietary Limited",
      countryName: "Australia",
      companyAddress: "24 - 26 Japaddy Street, Mordialloc, Victoria",
      state: "Available",
      city: "Not Available",
      emailId: "info@filterfit.com.au",
      secondaryEmailId: "infoqld@filterfit.com.au",
      phoneNumber: "395877330"
    }),
    "go4b.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "4B Components, Limited",
      countryName: "United States Of America",
      companyAddress: "625 Erie Avenue Morton, Illinois",
      state: "Available",
      city: "Not Available",
      emailId: "mnalley@go4b.com",
      secondaryEmailId: "sbiock@go4b.com",
      phoneNumber: "3096985611"
    }),
    "futaba.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Futaba Corporation Of America",
      countryName: "United States Of America",
      companyAddress: "5401 Trillium Boulevard Suite A225, Hoffman Estates, Illinois",
      state: "Available",
      city: "Not Available",
      emailId: "info@futaba.com",
      secondaryEmailId: "corporate@futaba.com",
      phoneNumber: "8478841444"
    }),
    "cooljagusa.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "CoolJag",
      countryName: "United States Of America",
      companyAddress: "3050 Osgood Court Fremont, California",
      state: "Available",
      city: "Available",
      emailId: "info@cooljagusa.com",
      secondaryEmailId: "sales@cooljagusa.com",
      phoneNumber: "5108240888"
    }),
    "chevalierusa.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Chevalier Machinery, Incorporated",
      countryName: "United States Of America",
      companyAddress: "9925 Tabor Place Santa Fe Springs, California",
      state: "Available",
      city: "Available",
      emailId: "info@chevalierusa.com",
      secondaryEmailId: "office@amsautomation.net",
      phoneNumber: "5629031929"
    }),
    "cablesondemand.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Amphenol Cables On Demand",
      countryName: "United States Of America",
      companyAddress: "20 Valley Street, Endicott, Endwell, New York",
      state: "Available",
      city: "Not Available",
      emailId: "customerservice@cablesondemand.com",
      secondaryEmailId: "acdwebmaster@cablesondemand.com",
      phoneNumber: "6073212115"
    }),
    "dpstar.com.my": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Dpstar",
      countryName: "Malaysia",
      companyAddress: "Number 35, Jalan OP 1/2, Pusat Perdagangan One Puchong, Off Jalan Puchong, Puchong, Selangor Darul Ehsan",
      state: "Available",
      city: "Available",
      emailId: "info@dpstar.com.my",
      secondaryEmailId: "info@dpstar.com.sg",
      phoneNumber: "380716722"
    }),
    "metalperforators.com.my": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Metal Perforators M Sendirian Berhad",
      countryName: "Malaysia",
      companyAddress: "Lot 5 & 7, Jalan Tukang 16/4, Post Office Box 7045, Shah Alam, Selangor Darul Ehsan",
      state: "Available",
      city: "Available",
      emailId: "enquiry@metalperforators.com.my",
      secondaryEmailId: "mpm@metalperforators.com.my",
      phoneNumber: "355191470"
    }),
    "spectrum-automation.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Spectrum Automation & Controls",
      countryName: "India",
      companyAddress: "Plot Number 66-67, Sector 58, Ballabgarh, Faridabad, Haryana",
      state: "Available",
      city: "Available",
      emailId: "info@spectrum-automation.com",
      secondaryEmailId: "",
      phoneNumber: "1294340976"
    }),
    "atcoflex.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Atco Rubber Products, Incorporated",
      countryName: "United States Of America",
      companyAddress: "7101 Atco Drive, Fort Worth, Texas",
      state: "Available",
      city: "Available",
      emailId: "atcohr@atcoflex.com",
      secondaryEmailId: "safetydatasheet@owenscorning.com",
      phoneNumber: "8175952894"
    }),
    "jkexer.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Jih Kao Enterprise Company, Limited",
      countryName: "Taiwan",
      companyAddress: "9Floor, Number 26, Min Chuan East Road, Section 2, Taipei",
      state: "Available",
      city: "Available",
      emailId: "sales@jkexer.com",
      secondaryEmailId: "info@jkexer.com.tw",
      phoneNumber: "225373397"
    }),
    "mclennan.co.uk": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Mclennan Servo Supplies Limited",
      countryName: "United Kingdom",
      companyAddress: "Unit 1, The Royston Centre, Lynchford Road, Ash Vale, Aldershot, Surrey",
      state: "Available",
      city: "Available",
      emailId: "sales@mclennan.co.uk",
      secondaryEmailId: "jon.bentley@mclennan.co.uk",
      phoneNumber: "1252531444"
    }),
    "yslock.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Yueh Shing Corporation",
      countryName: "Taiwan",
      companyAddress: "Number107-1, Section 1, Changxing Road, Luzhu Township, Taoyuan County",
      state: "Not Available",
      city: "Available",
      emailId: "yslockco@ms25.hinet.net",
      secondaryEmailId: "",
      phoneNumber: "32127855"
    }),
    "rotemate.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Rote Mate Industry Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 1-8, Sicun Road, Daya District, Taichung City",
      state: "Not Available",
      city: "Available",
      emailId: "info@rotemate.com",
      secondaryEmailId: "",
      phoneNumber: "425319268"
    }),
    "ebcoproducts.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Ebco Products Corporation",
      countryName: "United States Of America",
      companyAddress: "4450 North Broadway Post Office Box 470125, Saint Louis, Missouri",
      state: "Available",
      city: "Available",
      emailId: "customerservice@ebcoproducts.com",
      secondaryEmailId: "",
      phoneNumber: "3144360790"
    }),
    "tatung-okuma.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Tatung-Okuma Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 14-2, Donghu Road, Yingge District, New Taipei City",
      state: "Not Available",
      city: "Available",
      emailId: "servicee@tatung-okuma.com.tw",
      secondaryEmailId: "servicec@tatung-okuma.com.tw",
      phoneNumber: "226788688"
    }),
    "drill-grinder.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Service Precision Grinding, Incorporated",
      countryName: "United States Of America",
      companyAddress: "2113 State Route 31, Port Byron, New York",
      state: "Available",
      city: "Not Available",
      emailId: "sales@drill-grinder.com",
      secondaryEmailId: "sales@drillgrinder.com",
      phoneNumber: "3157769602"
    }),
    "goodscour.co.th": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Thailand Goodscour Industrial Company, Limited",
      countryName: "Thailand",
      companyAddress: "30/1 Moo 3 Nongeirun Banbung, Chonburi",
      state: "Available",
      city: "Available",
      emailId: "goodscour@goodscour.com",
      secondaryEmailId: "",
      phoneNumber: "38192853"
    }),
    "romiusa.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Romi Machine Tools, Limited",
      countryName: "United States Of America",
      companyAddress: "1845 Airport Exchange Boulevard, Suite 180 – Erlanger, Kentucky",
      state: "Available",
      city: "Available",
      emailId: "sales-usa@romi.com",
      secondaryEmailId: "sales@romiusa.com",
      phoneNumber: "8596477566"
    }),
    "duke-winch.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Chi Zong Machine Company, Limited",
      countryName: "Taiwan",
      companyAddress: "6, Tatung Street, Tucheng District, New Taipei City",
      state: "Not Available",
      city: "Available",
      emailId: "sales@duke-winch.com",
      secondaryEmailId: "",
      phoneNumber: "222677370"
    }),
    "yk.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Yuan Kai Machinery Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 2, Qing'An Road, Yuanshan Township, Yilan County",
      state: "Available",
      city: "Available",
      emailId: "ok@yk.com.tw",
      secondaryEmailId: "",
      phoneNumber: "8869228175"
    }),
    "sem.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Semiconductor Equipment Manufacturing, Incorporated",
      countryName: "Taiwan",
      companyAddress: "Number 26, Lane 909, Section Yadong, Wunshan Road, Sinpu Township, Hsinchu Country",
      state: "Available",
      city: "Available",
      emailId: "smith@sem.com.tw",
      secondaryEmailId: "stacey@sem.com.tw",
      phoneNumber: "35895599"
    }),
    "trendpak.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Trend-Pak Of Canada Limited",
      countryName: "Canada",
      companyAddress: "71 Railside Road North York, Ontario",
      state: "Available",
      city: "Available",
      emailId: "sales@trendpak.com",
      secondaryEmailId: "",
      phoneNumber: "4165103129"
    }),
    "shivanitransformer.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Shivani Transformers",
      countryName: "India",
      companyAddress: "Plot Number 6, Khasra Number 55/5/1, Hastsal Industrial Area, Near Pradhan Gali, Hastsal Village Uttam Nagar, New Delhi, Delhi",
      state: "Available",
      city: "Available",
      emailId: "shivanitrafo@rediffmail.com",
      secondaryEmailId: "",
      phoneNumber: "8045800155"
    }),
    "ssilocators.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "SubSurface Instruments, Incorporated",
      countryName: "United States Of America",
      companyAddress: "1230 Flightway Drive, De Pere, Wisconsin",
      state: "Available",
      city: "Available",
      emailId: "info@ssilocators.com",
      secondaryEmailId: "orders@ssilocators.com",
      phoneNumber: "9203471788"
    }),
    "goodsunrise.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Good Sunrise Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 97-1, Wu Fu West Road, Wufu Village, Wu Feng District, Taichung City",
      state: "Not Available",
      city: "Available",
      emailId: "gsunrise@ms19.hinet.net",
      secondaryEmailId: "",
      phoneNumber: "423333822"
    }),
    "genplus.com.tw": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Genplus Automotive Parts Company, Limited",
      countryName: "Taiwan",
      companyAddress: "Number 139, Zhongshan Road, Daya District, Taichung City",
      state: "Not Available",
      city: "Available",
      emailId: "sales@genplus.com.tw",
      secondaryEmailId: "",
      phoneNumber: "425601925"
    }),
    "umcorp.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Universe Machine Corporation",
      countryName: "Canada",
      companyAddress: "5545-91 Street Northwest, Edmonton, Alberta",
      state: "Available",
      city: "Available",
      emailId: "sales@umcorp.com",
      secondaryEmailId: "",
      phoneNumber: "7804685211"
    }),
    "hagstoz.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "T.B. Hagstoz & Son, Incorporated",
      countryName: "United States Of America",
      companyAddress: "709 Sansom Street, Philadelphia Pennsylvania",
      state: "Available",
      city: "Available",
      emailId: "tbhagstoz@gmail.com",
      secondaryEmailId: "",
      phoneNumber: "2159221627"
    }),
    "hipowmachine.com": makeEntry({
      businessType: "Manufacturer",
      companyProfile: "Available",
      companyName: "Tengzhou Hipow Machine Company, Limited",
      countryName: "China",
      companyAddress: "Machinery Economic Development Zone, Tengzhou, Shandong",
      state: "Available",
      city: "Available",
      emailId: "hipowmachine@163.com",
      secondaryEmailId: "",
      phoneNumber: "18678263558"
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
