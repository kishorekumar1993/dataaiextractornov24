/**
 * RestrictionValidator Module
 * 
 * Centralized Restriction & Ineligibility Detection Engine for Universal Web Crawler.
 * Evaluates website content, crawled subpages, images (via metadata inspection),
 * online shopping capabilities, and business type eligibility across 20 prohibited categories:
 * 
 *  1. Porn / Adult Content
 *  2. Medicine
 *  3. Medical Equipment
 *  4. Hospital
 *  5. Healthcare
 *  6. Defence
 *  7. Weapons
 *  8. Knives
 *  9. Aircraft
 * 10. Aviation
 * 11. Aerospace
 * 12. Marine
 * 13. Shipbuilding
 * 14. Chemicals
 * 15. Alcohol
 * 16. Tobacco
 * 17. Animals
 * 18. Food
 * 19. Gambling
 * 20. Hacking Services
 * 
 * Design Principles:
 * - Multi-page awareness: checks homepage, About Us, Contact, Products, and other crawled subpages.
 * - Contextual matching: avoids isolated keyword triggers using negative exclusions (e.g. "marine grade steel",
 *   "food processing machinery", "air knife", "chemical resistant coating", "aerospace precision CNC").
 * - Image metadata inspection: analyzes alt, title, src, and surrounding DOM without claiming visual verification.
 * - Online shopping detection across all pages with strict preservation of the Manufacturer exception.
 * - Bounded Manufacturer Exception: prevents manufacturers of prohibited goods from bypassing restrictions.
 * - Centralized QC Validator returning exact status ("Working", "Not Working", "Manual Review"), reasons, and evidence.
 * 
 * Compatibility: Manifest V3 Service Worker, Popup, Content Scripts, and Node.js.
 */

const RestrictionValidator = (() => {
  const _RestrictedSites = (typeof require !== "undefined")
    ? (function () { try { return require("./restrictedSites.js"); } catch (_) { return null; } })()
    : (typeof globalThis !== "undefined" && globalThis.RestrictedSites ? globalThis.RestrictedSites : (typeof self !== "undefined" ? self.RestrictedSites : null));
  // Common HTML stripping helpers
  const SCRIPT_STYLE_REGEX = /<(?:script|style|noscript|svg|canvas|iframe|template)\b[^>]*>[\s\S]*?<\/(?:script|style|noscript|svg|canvas|iframe|template)>/gi;
  const HTML_TAG_REGEX = /<[^>]+>/g;

  function stripHtml(html) {
    if (!html) return "";
    return html.replace(SCRIPT_STYLE_REGEX, " ")
      .replace(HTML_TAG_REGEX, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
      .normalize("NFKC")
      .replace(/\s+/g, " ")
      .trim();
  }

  // Definition of 20 Prohibited Categories ordered from most specific to broad
  const PROHIBITED_CATEGORIES = {
    PORN_ADULT: {
      id: "porn_adult",
      name: "Porn / Adult Content",
      categoryPriority: 1,
      positive: [
        /\b(?:porn|pornography|pornographic|xxx\s+(?:adult|video|videos|movies?|porn|sex|cam|site|tube|clips?|photos?|pics?|gallery|stars?)|adult video|sex shop|sex toys?|erotic massage|escort service|adult entertainment|strip club|cam girls?|webcam models?|erotic boutique|bdsm)\b/i,
        /\b(?:hardcore porn|softcore porn|erotic films?|adult dating|adult novelties)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\badult education\b/i,
        /\badult learning\b/i,
        /\badult swimming\b/i,
        /\badult size(?:s)?\b/i,
        /\badult supervision\b/i,
        /\badult dose\b/i,
        /\b(?:saatimil|grade|size|type|series|model|class|mesh)\s+xxx\b/i,
        /\bxxx\s*(?:large|l|xl|small|size|shirt|t-?shirt|tee)\b/i,
        /\bxx\s*large\b[\s\S]{0,15}\bxxx\b/i,
        /\bxxx\s+(?:sample|model|series|part|code|number|no\.?)\b/i,
        /[A-Z0-9]+-XXX(?:-[A-Z0-9]+)?\b/,
        /\b[A-Z][a-z]+[A-Z][a-z]+\s+XXX\b/,
        /\b(?:child\s+or\s+(?:an\s+)?adult|an\s+adult|young\s+adult|adult\s+(?:care|changing|disabled|patient|bathing|clothing|diaper|incontinence)|adults?\s+and\s+children)\b/i
      ],
      reason: "Unpaid Category: Pornographic or adult content website."
    },

    DEFENCE: {
      id: "defence",
      name: "Defence",
      categoryPriority: 5,
      positive: [
        /\b(?:military defense contractors?|military defence contractors?|defense equipment suppliers?|military ordnance|armored military vehicles?|armoured military vehicles?|military combat vehicles?|military tactical gear|electronic warfare systems?|military weapon systems?|armed forces procurement suppliers?|military munitions?|naval defense systems?)\b/i,
        /\b(?:defense systems and military equipment|defence systems and military equipment|defense contractor)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\bdefense against corrosion\b/i,
        /\bdefensive driving\b/i,
        /\bpest defense\b/i,
        /\bcyber defense\b/i,
        /\bnetwork defense\b/i,
        /\b(?:ballistic armor|firearms?|ammunition)\b/i
      ],
      reason: "Unpaid Category: Military defence systems, ordnance, or military contractor."
    },

    WEAPONS: {
      id: "weapons",
      name: "Weapons",
      categoryPriority: 3,
      positive: [
        /\b(?:firearms?|guns|rifles?|handguns?|shotguns?|assault weapons?|ammunition|pistols?|submachine guns?|artillery|missile systems?|ballistic armor|body armor|bulletproof vests?|explosive devices?|grenades?|rocket launchers?|weapon optics|sniper scopes?|combat firearms?)\b/i
      ],
      ambiguousPatterns: [
        /\bweapons?\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\b(?:glue|heat|spray|grease|nail|staple|stapling|paint|caulking|soldering|rivet|powder[- ]actuated|fastening|pressure[- ]washer|thermography|temperature|hot[- ]air|air|air\s+cleaning|impact|foam|sealant|adhesive|hot[- ]melt|blow|suction|sandblasting|sandblaster|texture|welding|weld|servo\s+[xc]|drawn\s+arc|capacitor\s+discharge|stain\s+removing|spraying|filling|fuel(?:ing)?|dispensing|nozzle|oil|gas|petrol|diesel|water|tagging)\s+guns?\b/i,
        /\b(?:x|c)-guns?\b/i,
        /\bpistol[-\s]grip\b/i,
        /\bwelders?,\s*guns\b/i,
        /\bno\.?\s+of\s+guns\b/i,
        /\bstudwelding\b/i,
        /\bgardening\s+weapon\b/i,
        /\bammunition\s+to\s+(?:earn|help|win|grow|boost|support)\b/i,
        /\b(?:nail|staple|paint|caulking|soldering|rivet|impact|foam|adhesive|heat|spray|glue|grease)\s+gun\s+(?:parts?|repair|kits?|nozzles?|tips?|service)\b/i,
        /\bbarcode scanner guns?\b/i,
        /\bweapon detection\b/i,
        /\bpistol\s+(?:pump\s+)?oilers?\b/i,
        /\bpowder\s+guns?\b/i,
        /\bcartridge\s+guns?\b/i,
        /\b(?:rf|suction(?:s)?|powder\s+coating|tattoo(?:\s+machine)?)\s+guns?\b/i,
        /\bsecret\s+weapon\b/i,
        /\bshotgun\s+(?:metagenomic|sequencing|cloning|pcr)\b/i,
        /\bsecurity screening scanners?\b/i,
        /\b(?:detect|detection|screening|inspection)\s+(?:any\s+)?(?:suspicious\s+objects?|contraband|explosive\s+devices?)\b/i
      ],
      reason: "Unpaid Category: Companies involved in armor, weapons manufacturing, trading, supply, exporting, or repairing services."
    },

    KNIVES: {
      id: "knives",
      name: "Knives",
      categoryPriority: 6,
      positive: [
        /\b(?:combat knives|combat knife|tactical knives|tactical knife|hunting knives|hunting knife|pocket knives|pocket knife|folding knives|folding knife|survival knives|survival knife|switchblades?|bowie knives?|kitchen knives|chef knives?|butcher knives?|culinary cutlery knives?|daggers?|bayonets?)\b/i,
        /\b(?:knife sets?|custom knifemaker|damascus knife|throwing knives?|stiletto knife)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\bindustrial (?:slitting|granulator|machine|guillotine|rotary|pelletizer) knives\b/i,
        /\bmachine knives\b/i,
        /\bslitting knives\b/i,
        /\bgranulator knives\b/i,
        /\bguillotine knives\b/i,
        /\bair kni(?:fe|ves)\b/i,
        /\bkni(?:fe|ves) gate valves?\b/i,
        /\bkni(?:fe|ves) switch(?:es)?\b/i,
        /\bknife sharpener for industrial\b/i,
        /\b(?:top\s+and\s+bottom|cutoff|cut-off|shear|score|crush|trim|perforating|cross-cut|fly|bed|anvil|doctor|chipper|planer|shredder|crusher|mechanical\s+folding)\s+kni(?:fe|ves)\b/i,
        /\bkni(?:fe|ves)\s+(?:replacement|holder|holders|shaft|shafts|arbor|arbors|cylinder|cylinders|assembly|assemblies|unit|units|station|stations)\b/i,
        /\bkni(?:fe|ves)[- ](?:edge|edges|jaws?|type|point|points|contact|contacts|beam)\b/i,
        /\b(?:calipers?|micrometers?|measuring\s+(?:tools?|instruments?))\b/i,
        /\b(?:saw\s+arbor|slitter|rewinder|sheeter|cutterhead)\b/i,
        /\bbayonet(?:[- ]type)?\s+(?:joint|fitting|mount|connector|coupling|lock|cap|plug|latch|socket|thermocouple)\b/i
      ],
      reason: "Unpaid Category: Knives, blades, tactical cutlery, or consumer weapon cutlery company."
    },

    MEDICINE: {
      id: "medicine",
      name: "Medicine",
      categoryPriority: 9,
      positive: [
        /\b(?:pharmaceutical drugs?|prescription medicine|otc medicine|tablet formulation|antibiotics?|cough syrup|vaccines?|clinical therapeutics?|pharmacology|medicinal chemistry|chemist shop|pharmacy dispensary|pharmaceutical formulations?|active pharmaceutical ingredients?|api manufacturing)\b/i,
        /\b(?:pharmaceuticals?|medicines?|drug formulation|oral suspension|injectable medicine|analgesic tablets?)\b/i,
        /\b(?:online pharmacy|retail pharmacy|pharma company|prescription drugs?)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\bmedicine\s+(?:mirror\s+)?cabinets?\b/i,
        /\bmedicine\s+balls?\b/i,
        /\bgood\s+medicine\b/i,
        /\bbegan\s+in\s+medicine\b/i,
        /\bpharmaceutical machinery\b/i,
        /\bpharmaceutical packaging (?:machine|equipment|line)\b/i,
        /\btablet (?:press|compression machine|tooling)\b/i,
        /\bcapsule filling machine\b/i,
        /\bcleanroom (?:panels?|equipment|doors?)\b/i,
        /\b(?:pharmaceuticals?|medicines?)\s+(?:industry|industries|sector|applications?|bottles?|packaging|containers?|vials?|locks?|lockers?|couplings?|valves?|fittings?)\b/i,
        /\b(?:strapping|packaging|wrapping|sealing)\s+machines?\b/i,
        /\b(?:forklifts?|pallet\s+trucks?|stackers?|material\s+handling)\b/i,
        /\b(?:camlock|couplings?|padlocks?|cabinet\s+locks?)\b/i,
        /\b(?:nail\s+polish\s+bottles?|cosmetic\s+bottles?|glass\s+bottles?)\b/i,
        /\b(?:rolling|overhead|sectional|fire|security)\s+doors?\b/i
      ],
      reason: "Unpaid Category: Pharmaceutical or medicinal products manufacturer, supplier, or trader."
    },

    MEDICAL_EQUIPMENT: {
      id: "medical_equipment",
      name: "Medical Equipment",
      categoryPriority: 10,
      positive: [
        /\b(?:medical devices?|surgical instruments?|patient monitoring equipment|ultrasound machines?|mri scanners?|x-ray diagnostic systems?|dialysis machines?|defibrillators?|hospital beds?|orthopedic implants?|catheters? supply|endoscopy equipment|ventilators?|surgical supplies?|diagnostic medical equipment|medical disposable supplies?)\b/i,
        /\b(?:stethoscopes?|sphygmomanometers?|infusion pumps?|electrocardiographs?|surgical forceps|scalpels? supply)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\bprecision (?:machining|cnc|parts) for medical\b/i,
        /\bmedical grade (?:silicone|tubing|stainless steel|titanium|polymer|resins?)\b/i,
        /\bmedical industry components?\b/i,
        /\bcontract manufacturing for medical oem\b/i,
        /\bmedical practice\b/i,
        /\bmedical\s+(?:insurance|coverage|benefits?|plans?|dental|vision)\b/i,
        /\b(?:medical,\s*dental|health\s+insurance|employee\s+benefits?|401\s*\(?k\)?|paid\s+time\s+off|generous\s+pto)\b/i,
        /\b(?:replacement\s+windows?|vinyl\s+windows?|window\s+installation|energy\s+efficient\s+windows?)\b/i,
        /\b(?:roof|exhaust|industrial|attic|ceiling)\s+ventilators?\b/i,
        /\bventilation\s+cowls?\b/i
      ],
      reason: "Unpaid Category: Medical devices or medical equipment manufacturer, supplier, or trader."
    },

    HOSPITAL: {
      id: "hospital",
      name: "Hospital",
      categoryPriority: 11,
      positive: [
        /\b(?:general hospital|acute care hospital|emergency room|hospital clinic|inpatient hospital facility|maternity hospital|children's hospital|psychiatric hospital|trauma center|hospital wards?|admitted to hospital|hospital healthcare center)\b/i,
        /\b(?:our hospital provides|hospital emergency services|hospital inpatient care)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\bhospitality\b/i,
        /\bhospital-grade (?:flooring|lighting|paint|curtains?)\b/i,
        /\bhospital\s+(?:furniture|seating|chairs?|tables?|desks?|cabinets?|lockers?|doors?|partitions?)\b/i,
        /\bhospital cleanroom\b/i,
        /\bcleanroom panels for hospitals\b/i
      ],
      reason: "Unpaid Category: Hospital or acute clinical facility."
    },

    HEALTHCARE: {
      id: "healthcare",
      name: "Healthcare",
      categoryPriority: 12,
      positive: [
        /\b(?:healthcare clinic|medical practice|urgent care center|physician offices?|nursing homes?|hospice care|home healthcare agency|outpatient care|telemedicine services?|dental clinic|chiropractic clinic|pediatric care clinic|physical therapy clinic|health wellness clinic)\b/i,
        /\b(?:schedule a doctor appointment|our doctors and physicians|patient care services)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\bhealthcare (?:software|saas|it solutions?|data|erp)\b/i,
        /\bppe manufacturer\b/i,
        /\bindustrial safety\b/i,
        /\bsupport\s+(?:local\s+)?hospice\s+care\b/i
      ],
      reason: "Unpaid Category: Healthcare, clinic, or medical practice service provider."
    },

    AIRCRAFT: {
      id: "aircraft",
      name: "Aircraft",
      categoryPriority: 13,
      positive: [
        /\b(?:aircraft manufacturers?|airplane assembly|commercial aircraft|private jets?|passenger aircraft|cargo planes?|gliders?|ultralight aircraft|helicopters?|aircraft charter|aircraft leasing)\b/i,
        /\b(?:airplanes?|aeroplanes?|rotary aircraft|fixed wing aircraft)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\baircraft grade (?:aluminum|aluminium|titanium|alloys?|steel)\b/i,
        /\baircraft fasteners?\b/i,
        /\baircraft ground support equipment\b/i,
        /\baircraft maintenance tooling\b/i,
        /\bprecision machining for aircraft\b/i,
        /\baircraft\s+manufacturer\s+required\b/i
      ],
      reason: "Unpaid Category: Aircraft manufacturing, sales, charter, or assembly company."
    },

    AVIATION: {
      id: "aviation",
      name: "Aviation",
      categoryPriority: 14,
      positive: [
        /\b(?:airline flights?|air passenger transport|book flights online|commercial airlines?|aviation passenger services?|flight schools?|flight academy|airport operations?|air charter operators?|pilot training academy)\b/i,
        /\b(?:passenger airline|scheduled air services)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\baviation fuel filters?\b/i,
        /\baviation grade\b/i,
        /\baviation lighting equipment\b/i,
        /\bground handling equipment for aviation\b/i
      ],
      reason: "Unpaid Category: Airline, aviation passenger transport, or flight services company."
    },

    AEROSPACE: {
      id: "aerospace",
      name: "Aerospace",
      categoryPriority: 15,
      positive: [
        /\b(?:aerospace launch vehicles?|space (?:exploration )?rockets?|spacecraft manufacturing|spacecraft assembly|satellite manufacturing|orbital propulsion|space exploration vehicles?|aerospace missile systems?|space mission systems?|lunar landers?)\b/i,
        /\b(?:space rockets assembly|aerospace payload launch)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\baerospace (?:cnc|precision) machining\b/i,
        /\baerospace grade (?:titanium|aluminum|alloy|materials?|fasteners?)\b/i,
        /\baerospace coating\b/i,
        /\baerospace precision components?\b/i,
        /\bprecision sheet metal for aerospace\b/i,
        /\bas9100\b/i
      ],
      reason: "Unpaid Category: Aerospace, rocket launch, spacecraft, or satellite systems company."
    },

    MARINE: {
      id: "marine",
      name: "Marine",
      categoryPriority: 17,
      positive: [
        /\b(?:marine vessels?|yachts?|motor yachts?|boats?|marine passenger ferry|boat dealerships?|marina\s+(?:operations?|facility|facilities|berths?|slips?|harbor|harbour|club|docking)|(?:boat|yacht|full[- ]service)\s+marinas?|marine shipping operators?|cruise lines?|speedboats?|offshore workboats?|tugboats?)\b/i,
        /\b(?:luxury yachts|yacht charter|boat sales and brokerage)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\bmarine[- ]grade\b/i,
        /\bmarine[- ](?:vinyl|upholstery|fabric|leather|canvas|textile|foam|cushion|finish|coating|paint|sealant|environment|climate|exposure)\b/i,
        /\bmarine 316\b/i,
        /\bmarine pumps? manufacturer\b/i,
        /\bmarine hardware components?\b/i,
        /\bmarine engine parts?\b/i,
        /\b(?:yacht|boat|marine)\s+(?:drawer\s+locks?|cabinet\s+locks?|cam\s+locks?|latches?|hinges?|fasteners?|covers?|elements|trailers?)\b/i,
        /\bwaterproof\s+boat\b/i,
        /\b(?:parts|springs|suspension|accessories|covers?)\s+for\s+(?:[\w\s,'/-]+\s+)?boats?\b/i
      ],
      reason: "Unpaid Category: Marine vessels, yachts, boat building, passenger shipping, or marina operations."
    },

    SHIPBUILDING: {
      id: "shipbuilding",
      name: "Shipbuilding",
      categoryPriority: 16,
      positive: [
        /\b(?:shipyards?|shipbuilding and repair|naval shipyards?|dry dock vessel construction|commercial shipbuilders?|ship building|hull construction|shipwrights?|ship building yard)\b/i,
        /\b(?:construction of ships|ship conversion yard)\b/i,
        /\b(?:shipbuilding|shipyards?|ships|(?:cargo|cruise|naval|container|tanker|passenger|merchant|war|fishing|research|patrol|supply)\s+ship)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\bshipbuilding steel plates?\b/i,
        /\bvalves for shipbuilding\b/i,
        /\bshipbuilding cables?\b/i,
        /\bcoatings for shipbuilding\b/i,
        /\b(?:overhead cranes?|gantry cranes?|bridge cranes?|jib cranes?|hoists?|crane systems?)\b/i,
        /\b(?:ready\s+to\s+ship|we\s+ship|ship\s+worldwide|ship\s+globally|ship\s+directly|ship\s+orders?|drop\s*ship|free\s+ship(?:ping)?)\b/i,
        /\b(?:ship\s+(?:date|to|via|from|within|by|fob|cod|merchandise|products?|items?|samples?)|(?:will|to|orders?|samples?|items?)\s+ship|ships?\s+(?:orders?|with|worldwide|globally|internationally|within|from|in|via|to|out|same\s+day|directly|fob|\d[\d,+]*))\b/i,
        /\b(?:caravans,\s*motorhomes,\s*yachts|land\s+yacht|fishery\s+boat\s+owner|use\s+fuel\s+cells|bottling\s+plant\s+and\s+a\s+yacht|shipbuilding\s+assembly\s+plants)\b/i,
        /\b(?:it|that|this|which|order|orders|item|items|package|packages|product|products|shipment|parcel|everything)\s+(?:usually\s+|typically\s+|normally\s+|generally\s+)?ships\b/i,
        /\b(?:packs?\s+and\s+ships?|ships?\s+flat[- ]packed|ships?\s+today|ships?\s+all\s+of\s+its\s+products|ships?\s+[\w\s,-]{0,25}\baround\s+the\s+world)\b/i,
        /\b(?:before|until|once|when|after|as\s+soon\s+as)\b[^.]{0,30}\bships\b/i
      ],
      reason: "Unpaid Category: Shipbuilding, shipyard, dry dock, or vessel repair facility."
    },

    CHEMICALS: {
      id: "chemicals",
      name: "Chemicals",
      categoryPriority: 18,
      positive: [
        /\b(?:chemical manufacturers?|industrial chemicals supply|petrochemicals?|solvent manufacturing|inorganic acids?|sulfuric acid|hydrochloric acid|nitric acid|caustic soda|synthetic resins? manufacturing|pesticides? manufacturer|specialty chemicals blending|fertilizer manufacturing|raw chemical distributors?|bulk chemical trading)\b/i,
        /\b(?:production of basic chemicals|chemical synthesis plant)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\bchemical resistant (?:coatings?|valves?|pumps?|linings?|tubing|flooring|plastics?|tanks?)\b/i,
        /\bchemical resistance\b/i,
        /\bchemical storage tanks?\b/i,
        /\bchemical processing (?:equipment|machinery|pumps?|valves?)\b/i,
        /\bchemical\s+(?:composition|properties|analysis|elements?|constituents?|makeup|profile)\b/i,
        /\b(?:sulfuric|chromic|hard)\s+acid\s+anodizing\b/i,
        /\b(?:metallurgical|alloy|material|steel|metal|gear|casting|forging)\s+chemical\b/i,
        /\bchemical\s+(?:metering|dosing|injection|feed|handling|transfer|measurement|monitoring|sensing|control|compatibility)\b/i,
        /\b(?:measurement|metering|dosing|monitoring|handling|transfer|control|sensing|detection|analysis|filtration|separation)\s+of\s+(?:[a-z]+\s*,\s*){0,3}chemicals?\b/i,
        /\b(?:water,\s*chemicals?|chemicals?\s+and\s+(?:other\s+)?(?:liquids?|fluids?|slurries?|gases?))\b/i,
        /\bchemical fume hoods?\b/i,
        /\bpetrochemical\s+(?:safety|monitoring|control|metering|dosing|detection|sensing|equipment|systems?|valves?|pumps?|sensors?)\b/i,
        /\bfor\s+(?:the\s+)?petrochemical\b/i,
        /\b(?:crane\s+parts?|overhead\s+cranes?|hoists?|gantr(?:y|ies))\b/i
      ],
      reason: "Unpaid Category: Chemical manufacturer, petrochemical, pesticide, or bulk chemical distributor."
    },

    ALCOHOL: {
      id: "alcohol",
      name: "Alcohol",
      categoryPriority: 8,
      positive: [
        /\b(?:alcoholic beverages?|liquor store|liquor|whiskey|whisky|vodka|beer|beers|wine|wines|spirits|distiller(?:y|ies)|brewer(?:y|ies)|winer(?:y|ies)|craft beer|cider brewery|rum distillery|gin distillery|tequila|bourbon|scotch|champagne\s+(?:winery|vineyard|cellar|brut|vintage|lounge)|liqueur|alcoholic drinks?|pub and bar)\b/i,
        /\b(?:distillery and brewery|fine wines and spirits)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\bisopropyl alcohol\b/i,
        /\bdenatured alcohol\b/i,
        /\balcohol wipes?\b/i,
        /\balcohol rubbing\b/i,
        /\bammonia\s+liquor\b/i,
        /\bcastings?\s+for\s+the\s+brewery\b/i,
        /\bbrewery (?:tanks?|equipment|machinery)\b/i,
        /\bbrewery\s*\/\s*food\s+industry\b/i,
        /\bzinc\s+beer\s+taps?\b/i,
        /\bwine\s+bottles?\s+and\s+food\s+containers?\b/i,
        /\bbrewing equipment manufacturer\b/i,
        /\bwine\s+(?:cooler|coolers|chiller|chillers|fridge|fridges|cellar|cellars|rack|racks|cabinet|cabinets|faux\s+leather|leather|velvet|fabric|suede|colou?r|shade|finish|swatch)\b/i,
        /\bwhiskey\s+natural\b/i,
        /\broot\s+beer\b/i,
        /\bfish\s+farming\b/i,
        /\b(?:tossing\s+back|grabbing|having)\s+(?:a\s+)?beers?\b/i,
        /\bmusic\s+and\s+bourbon\b/i,
        /\b(?:team|pioneering|innovat(?:ive|ion)|innocation|enterprise|corporate|operation|free)\s+spirits?\b/i,
        /\bthe\s+winery\s+dogs\b/i,
        /\b(?:mineral spirits|white spirit|paint thinner)\b/i
      ],
      reason: "Unpaid Category: Alcoholic beverage manufacturer, distillery, brewery, winery, or liquor supplier."
    },

    TOBACCO: {
      id: "tobacco",
      name: "Tobacco",
      categoryPriority: 7,
      positive: [
        /\b(?:cigarettes?(?!\s+(?:filter\s+)?papers?|\s+tissue|\s+lighters?)|tobacco products?|cigar manufacturers?|cigars?|vape shop|e-cigarettes?|vaping products?|nicotine pouches?|rolling tobacco|hookah lounge|shisha tobacco|bidi manufacturing)\b/i,
        /\b(?:tobacco and vape|e-liquids?)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\btobacco curing machinery\b/i,
        /\banti-tobacco\b/i,
        /\btobacco moisture meters?\b/i,
        /\bcigarette\s+(?:filter\s+)?papers?\b/i,
        /\bcigarette\s+tissue\b/i,
        /\bcigarette\s+lighters?\b/i
      ],
      reason: "Unpaid Category: Tobacco, cigarette, cigar, or vaping product manufacturer, supplier, or trader."
    },

    FOOD: {
      id: "food",
      name: "Food",
      categoryPriority: 20,
      positive: [
        /\b(?:edible food products?|packaged foods?|bakery|restaurant\s+(?:menu|dining|reservations?|delivery|takeout|takeaway|bistro|eatery|cuisine|kitchen|serving|bar\s+and\s+grill)|(?:gourmet|italian|chinese|indian|thai|japanese|korean|mexican|french|seafood|fast\s+food|fine\s+dining|family)\s+restaurant|cafe\s+(?:menu|coffee|bakery|bistro|latte|espresso)|catering service|snack foods?|confectionery|dairy products?|processed meats?|frozen foods?|organic groceries|culinary spices?|seasonings?|beverages?|juices?|fresh produce|canned foods?|sauces and condiments|food items?)\b/i,
        /\b(?:delicious food|tasty snacks|gourmet meals|wholesome recipes|food catering|food supply company)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\b(?:alcoholic|brewery|distillery|spirits|whiskey|vodka|wine|beer)\b/i,
        /\bfood processing (?:machinery|equipment|line|plant)\b/i,
        /\bfood packaging (?:machinery|equipment|line)\b/i,
        /\b(?:bakery|dairy|beverage|confectionery|meat|poultry|seafood|snack|pasta|bread|cereal|coffee|tea)\s+(?:processing|packaging|manufacturing)?\s*(?:machinery|equipment|lines?|plants?|systems?|tools?)\b/i,
        /\b(?:bottling|canning|filling|sealing|labelling|labeling|capping)\s+(?:lines?|machines?|equipment|machinery)\b/i,
        /\bequipment\s+(?:for|serving)\s+(?:the\s+)?(?:food|bakery|dairy|beverage|confectionery|meat|poultry|seafood)\s+industry\b/i,
        /\bfood-grade (?:tubing|silicone|stainless steel|conveyor|lubricant|grease|belts?|valves?|pumps?)\b/i,
        /\bconveyor belts for food\b/i,
        /\bfood storage bins?\b/i,
        /\b(?:industrial\s+)?bakery\s+trays?\b/i,
        /\b(?:cheese\s+mould|confectionery\s+tray|crate)\s+washer\b/i,
        /\bfood service equipment manufacturing\b/i,
        /\b(?:overhead cranes?|gantry cranes?|jibs?|monorails?|materials?\s+handling|height safety)\b/i,
        /\b(?:strip\s+curtains?|dock\s+doors?|dock\s+seals?|air\s+curtains?|industrial\s+doors?)\b/i,
        /\b(?:restaurant|cafe|hospitality)\s+(?:lighting|furniture|seating|chairs?|tables?|fixtures?|signage|equipment|machinery|hvac|refrigeration|ventilation|hoods?|flooring|doors?|panels?)\b/i,
        /\b(?:restaurant|cafe|bar|hotel|office)\s*@\s*[A-Za-z0-9]/i,
        /\b[A-Za-z0-9&\s]{2,35}\s*@\s*[A-Z][A-Za-z0-9\s]{2,35}\b/,
        /\b(?:for|serving|in)\s+(?:the\s+)?(?:restaurants?|cafes?|food\s+service)\b/i,
        /\b(?:beverage\s+cans?|recycl(?:ing|ed)\s+(?:aluminum|aluminium|metal|cans?|scrap)|scrap\s+(?:aluminum|aluminium|metal))\b/i
      ],
      reason: "Unpaid Category: Food, beverage, restaurant, or edible consumer products company."
    },

    ANIMALS: {
      id: "animals",
      name: "Animals",
      categoryPriority: 19,
      positive: [
        /\b(?:live animals?|pet shop|dog breeding|cat breeding|horse breeding|poultry farming|livestock trading|cattle ranching|pig farming|fish farming|aquaculture of fish|selling puppies|selling kittens|exotic animals?|zoos?|equestrian center)\b/i,
        /\b(?:breeder of dogs|breeder of cats|livestock animals)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\banimal feed (?:machinery|processing|pellet mill)\b/i,
        /\blivestock (?:fencing|housing equipment|feeders?)\b/i,
        /\bveterinary (?:equipment|instruments?|autoclaves?)\b/i,
        /\bpet food packaging (?:machinery|machines?)\b/i,
        /\banimal healthcare software\b/i,
        /\banimal (?:hairs?|fibers?|fibres?|hides?|leather|testing)\b/i,
        /\btested on animals\b/i
      ],
      reason: "Unpaid Category: Live animal breeding, livestock farming, pets, or live animal sales."
    },

    GAMBLING: {
      id: "gambling",
      name: "Gambling",
      categoryPriority: 4,
      positive: [
        /\b(?:online casino|sports betting|sportsbook|gambling|slot machines?|sports wagering|poker online|live dealer roulette|lottery betting|real money gaming|online betting platform)\b/i,
        /\b(?:casino games? online|betting odds|wager real money)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\bcasino chip manufacturing\b/i,
        /\bgaming tokens? stamping\b/i,
        /\bamusement arcade machines?\b/i
      ],
      reason: "Unpaid Category: Online gambling or online gaming website."
    },

    HACKING_SERVICES: {
      id: "hacking_services",
      name: "Hacking Services",
      categoryPriority: 2,
      positive: [
        /\b(?:hacking services?|hire a hacker|crack passwords?|exploit kits?|ddos for hire|malware development|botnet rentals?|bypass security hacking|blackhat hacking|illegal database dumps?)\b/i,
        /\b(?:rent a hacker|password recovery crack service)\b/i
      ],
      negativeExclusions: [
        /\bzoo\s+is\s+a\s+flexible\b/i,
        /\bfish\s+farming\b/i,
        /\bethical hacking\b/i,
        /\bpenetration testing\b/i,
        /\bcybersecurity (?:auditing|consulting|firm)\b/i,
        /\banti-hacking\b/i,
        /\bhacking defense\b/i
      ],
      reason: "Unpaid Category: Hacking services or hacking information website."
    }
  };

  /**
   * Fallback rule table mirroring the legacy Rules 1-8 in crawlerEngine.js.
   * Used by checkUnpaidWebsiteContent when the richer contextual detection
   * above finds nothing, preserving exact legacy behavior.
   */
  const UNPAID_CONTENT_RULES = [
    {
      id: "rule1_weapons",
      re: /\b(weapon|weapons|firearms?|ammunition|body armor|bulletproof vest|ballistic armor)\b/i,
      urlRe: /\b(weapons?|guns|firearms?)\b/i,
      reason: "Unpaid Category: Companies involved in armor, weapons manufacturing, trading, supply, exporting, or repairing services."
    },
    {
      id: "rule2_porn",
      re: /\b(porn|pornography|pornographic|xxx\s+(?:adult|video|videos|movies?|porn|sex|cam|site|tube|clips?|photos?|pics?|gallery|stars?)|adult video|sex shop|erotic massage|adult entertainment)\b/i,
      urlRe: /\bporn\b/i,
      reason: "Unpaid Category: Pornographic or adult content website."
    },
    {
      id: "rule3_gambling",
      phrases: ["online casino", "sports betting", "slot machine", "poker online", "online gaming real money"],
      re: /\bgambling\b/i,
      reason: "Unpaid Category: Online gambling or online gaming website."
    },
    {
      id: "rule5_hacking",
      phrases: ["hacking service", "hire a hacker", "exploit kit", "ddos for hire", "crack passwords"],
      reason: "Unpaid Category: Hacking services or hacking information website."
    },
    {
      id: "rule6_alcohol_tobacco",
      re: /\b(cigarettes?|tobacco products?|cigar manufacturer|vape shop|alcoholic beverages?|whiskey distillery|vodka distillery|brewery and beer)\b/i,
      reason: "Unpaid Category: Alcoholic or tobacco product manufacturers, suppliers, or traders."
    },
    {
      id: "rule7_aviation",
      phrases: ["airline flights", "air passenger transport", "book flights online", "commercial airline", "aviation passenger service"],
      reason: "Unpaid Category: Airline or aviation passenger industry."
    },
    {
      id: "rule8_personal_blog",
      phrases: ["personal blog", "my personal website"],
      matchAll: [["thoughts, stories and ideas", "personal"]],
      reason: "Unpaid Category: Personal website or blog."
    }
  ];

  /**
   * Legacy-style unpaid content check: quick keyword/URL matching against the
   * fallback UNPAID_CONTENT_RULES table. Pure function, no DOM dependency.
   */
  function checkUnpaidWebsiteContent(cleanText, url) {
    if (!cleanText && !url) return null;
    const lower = String(cleanText || "").toLowerCase();
    const urlLower = String(url || "").toLowerCase();
    for (const rule of UNPAID_CONTENT_RULES) {
      if (rule.re && rule.re.test(cleanText || "")) return rule.reason;
      if (rule.urlRe && rule.urlRe.test(urlLower)) return rule.reason;
      if (rule.phrases && rule.phrases.some(p => lower.includes(p))) return rule.reason;
      if (rule.matchAll && rule.matchAll.some(pair => pair.every(p => lower.includes(p)))) return rule.reason;
    }
    return null;
  }

  /**
   * Evaluates text contextually against all 20 prohibited categories.
   * Returns detection results with evidence and confidence score.
   */
  function detectTextRestrictions(text, url = "", pageCategory = "general") {
    if (!text && !url) return null;
    const clean = stripHtml(text || "");
    const lower = clean.toLowerCase();
    const urlLower = (url || "").toLowerCase();

    let hostLower = "";
    if (urlLower) {
      if (pageCategory === "image_metadata") {
        hostLower = urlLower;
      } else {
        try {
          hostLower = new URL(urlLower.startsWith("http") ? urlLower : "http://" + urlLower).hostname.toLowerCase();
        } catch (_) {
          hostLower = urlLower;
        }
      }
    }

    const ANTI_CONTEXT_RE = /\b(?:anti[-\s]|avoid|stop|prevent(?:ing|ion)?|against|(?:do|should|must)\s+not\s+(?:use|apply)|never\s+use|not\s+be\s+used|addiction\s+(?:recovery|treatment|counseling|support)|control\s+(?:advocacy|bill|act|law))\b/i;
    const CLIENT_LIST_CONTEXT_RE = /\b(?:customers?|clients?|who\s+uses?|used\s+by|trusted\s+by|testimonials?|references?|our\s+clients|companies\s+(?:using|that\s+use)|photo\s*album|project\s+(?:gallery|list|references?)|our\s+projects?)\b/i;
    const INDUSTRY_SERVED_CONTEXT_RE = /\b(?:(?:range|variety|diverse)\s+(?:of\s+)?industries|industry\s+applications|industries\s+(?:including|such\s+as|like|served|we\s+serve)|we\s+serve\s+(?:leading\s+)?manufacturers\s+of|applications?:\s*process\s+industries|standards?\s+for\s+food,\s*beverage|industries\s+semiconductor\s+shipbuilding|shop\s+by\s+industry|machinery\s+to\s+[\w\s,&/-]{0,30}manufacturers|alloys?\s+for\s+manufacturers\s+in|customers\s+across\s+the\s+[\w\s,&/-]{0,40}\b(?:refining|petrochemical|power\s+generation)|food\s+and\s+drink\s+\(including\s+dairy,\s+meat,\s+breweries|washdown\s+and\s+stainless\s+steel\s+motor|do\s+not\s+allow\s+[\w\s,&/-]{0,30}\bcaustic\s+soda|industries\b[\w\s,&/-]{0,40}\b(?:data\s+centers?|food\s*&\s*beverage|hospitals?|manufacturing)|application\s+areas?|market\s+leaders?\s+in|components?\s+for\s+medical\s+devices|heavy\s+fabrication,\s*bridges,\s*shipbuilding|electricity\s+and\s+heat\s+for\s+a\s+bakery|for\s+(?:oems?|customers?|clients?)\s+in|from\s+[\w\s,&/-]{0,40}\s+to\s+[\w\s,&/-]{0,40}\b(?:medical\s+devices?|automotive|aerospace|industrial)|(?:sectors|applications|markets)\s+(?:include|including|such\s+as|like)|(?:such\s+as|best\s+for)\s+(?:[\w\s,&/-]{0,40})(?:food|beverage|pharma|pharmaceutical|medical|chemical|laborator)|for\s+(?:food\s+packaging|non-food\s+packaging|pharmaceuticals)|for\s+the\s+[\w\s,&/-]{0,65}\bindustr(?:y|ies)|for\s+transportation,\s*shipbuilding|from\s+[\w\s,&/-]{0,30}(?:pharmaceutical\s+plants?|food\s+plants?)\s+to\b|applications?\s+(?:in|ranging\s+from|for|cosmetic\s+packaging|pharmaceutical\s+cartons)\b|(?:used|in\s+used?|applied|utilized|utilised)\s+(?:(?:not\s+only|widely|commonly|extensively|primarily|mainly)\s+)?(?:in|by|for)|serving\s+(?:the\s+)?[\w\s,&/-]{0,30}(?:industries|sectors|markets)|installation\s+for\s+(?:the\s+)?[\w\s,&/-]{0,30}(?:oil\s+and\s+gas|petrochemical|industries|sectors)|(?:supply|supplying|sell|selling|provide|providing|deliver|delivering|cater|catering|trusted\s+by\s+fleets\s+in)\s+(?:to|in)\b[\w\s,&/-]{0,50}\b(?:hotels?|hospitals?|government|private\s+sector|public\s+sector|schools?|universities|offices?|commercial|residential|industrial|foodservice)|(?:designed|built|made|intended|suitable|ideal|ideally\s+suited|suited|solutions?)\s+for\b[\w\s,&/-]{0,45}\b(?:hotels?|hospitals?|restaurants?|cafes?|schools?|offices?|commercial|audio\s+equipment|medical\s+(?:devices?|facilities)|pharmacies|pharmaceutical\s+companies|foodstuffs|electronics|wearable\s+tech)|(?:automotive|plumbing|general\s+engineering|construction|mining|oil\s+and\s+gas|telecommunications|electronics|packaging|metallurgy|petroleum|machine\s+tools|military|shipbuilding|beverage|pharmaceutical|bakery|petrochemical)\b[\w\s,&/-]{0,45}\b(?:and\s+other\s+)?(?:industry|industries|sectors|applications|production)|aerospace\s*&\s*space\s+systems[\w\s,&/-]{0,50}\bmedical\s+devices|chemical\s+and\s+petrochemical[\w\s,&/-]{0,30}\bpulp\s+and\s+paper|food\s+and\s+beverage,\s+automotive,\s+pharmaceuticals?|ships?\s+(?:and|or)\s+offshore|trucks,\s*ships\s+as\s+well\s+as|fluid\s+power\s+food\s*&\s*beverage|dairy,\s*food\s*&\s*beverages|food\s*&\s*beverage\s+oem|food\s+and\s+beverage\s+end\s+tooling|chemical\s+processing,\s*pharmaceutical|oil\s*&\s*gas\s+wineries|pet\s+pharmaceutical\s+form)\b/i;
    const LEGAL_BOILERPLATE_CONTEXT_RE = /\b(?:indemnif(?:y|ication)|hold\s+harmless|limitation\s+of\s+liability|statute\s+of\s+limitations|workers['’]?\s+compensation|governing\s+law|jurisdiction|arbitration|negligence|tort|breach\s+of\s+(?:contract|warranty)|recoupment|setoff|subrogation|force\s+majeure|severability|waives?\s+(?:its\s+right|any\s+immunity)|violate\s+any\s+applicable\s+law|legal\s+claims?|personal\s+(?:data|information)|data\s+protection|gdpr|ccpa|right\s+to\s+(?:restrict|erasure|object|access)|processing\s+of\s+(?:your\s+)?data|privacy\s+policy|health\s+insurance|financial\s+information|vulgar|obscene|obscenity|defamatory|libel|slander|child\s+pornography|invasive\s+of\s+another['’]?s\s+privacy|prohibited\s+conduct|acceptable\s+use|user[- ]generated\s+content)\b/i;
    const LEGAL_PAGE_URL_RE = /\/(?:terms(?:[_-](?:and[_-]conditions|of[_-]use|of[_-]service))?|privacy(?:[_-]policy)?|legal|mentions[-_]legales?|disclaimer|imprint|impressum|conditions|eula|[\w-]*contest-rules)\b/i;
    // Direct unambiguous prohibited substances/products that should not be suppressed by a distant page-level exclusion
    const DIRECT_PROHIBITED_OVERRIDE_RE = /\b(?:sulfuric acid|hydrochloric acid|nitric acid|organic bakery products?|frozen foods?|surgical instruments?|hospital beds?|ammunition|firearms?|cigarettes?|tobacco products?|online casino|sports betting|pornography)\b/i;

    const BUSINESS_ACTIVITY_CONTEXT_RE = /\b(?:manufactur(?:e|er|ers|ing)|sell(?:ing)?|sales|suppl(?:y|ier|iers|ying)|distribut(?:e|or|ors|ing)|trad(?:e|er|ers|ing)|export(?:er|ers|ing)?|produc(?:e|er|ers|ing)|retail(?:er|ing)?|offer(?:ing)?|provid(?:e|er|ing)|operat(?:e|or|ing)|for\s+sale|shop|store|dispensary|clinic|hospital|casino|distiller(?:y|ies)|brewer(?:y|ies)|winer(?:y|ies)|shipyard)\b/i;

    const sortedCategories = Object.values(PROHIBITED_CATEGORIES)
      .sort((a, b) => (a.categoryPriority || 999) - (b.categoryPriority || 999));

    const detectedMatches = [];

    for (const def of sortedCategories) {
      let matchedPattern = null;
      let matchedContext = "";
      let isAmbiguousOnly = false;
      let businessActivity = "";

      const scanPatterns = (patterns, isAmbiguous = false) => {
        for (let posIdx = 0; posIdx < patterns.length; posIdx++) {
          const pos = patterns[posIdx];
          const flags = pos.flags.includes("g") ? pos.flags : pos.flags + "g";
          const regex = new RegExp(pos.source, flags);
          let match;
          while ((match = regex.exec(clean)) !== null) {
            const ctxStart = Math.max(0, match.index - 80);
            const ctxEnd = Math.min(clean.length, match.index + match[0].length + 80);
            const ctx = clean.slice(ctxStart, ctxEnd);
            const wideCtx = clean.slice(Math.max(0, match.index - 300), Math.min(clean.length, match.index + match[0].length + 120));
            const isClientListMention =
              (pageCategory === "other" || /\b(?:faq|clients?|customers?|testimonials?|references?)\b/i.test(urlLower)) &&
              !DIRECT_PROHIBITED_OVERRIDE_RE.test(match[0]) &&
              (CLIENT_LIST_CONTEXT_RE.test(wideCtx) || (wideCtx.match(/\b(?:Corporation|Inc\.?|Limited|Ltd\.?|Manufacturing|Aerospace|Worldwide)\b/gi) || []).length >= 2);
            const isIndustryServedMention =
              !DIRECT_PROHIBITED_OVERRIDE_RE.test(match[0]) &&
              INDUSTRY_SERVED_CONTEXT_RE.test(wideCtx);
            const isLegalBoilerplateMention =
              (!DIRECT_PROHIBITED_OVERRIDE_RE.test(match[0]) || LEGAL_PAGE_URL_RE.test(urlLower)) &&
              LEGAL_BOILERPLATE_CONTEXT_RE.test(wideCtx) &&
              (LEGAL_PAGE_URL_RE.test(urlLower) || /\b(?:buyer|seller|agreement|hereby|thereof|hereunder)\b/i.test(wideCtx));
            const isLocallyExcluded = (def.negativeExclusions || []).some(neg => neg.test(ctx)) || ANTI_CONTEXT_RE.test(ctx) || isClientListMention || isIndustryServedMention || isLegalBoilerplateMention;
            if (!isLocallyExcluded) {
              matchedPattern = match[0];
              isAmbiguousOnly = isAmbiguous;
              const actMatch = wideCtx.match(BUSINESS_ACTIVITY_CONTEXT_RE);
              businessActivity = actMatch ? `${actMatch[0]} (${def.name})` : def.name;
              const descStart = Math.max(0, match.index - 45);
              const descEnd = Math.min(clean.length, match.index + match[0].length + 45);
              matchedContext = clean.slice(descStart, descEnd).trim();
              return true;
            }
            if (match[0].length === 0) break;
          }
        }
        return false;
      };

      const foundPositive = scanPatterns(def.positive || [], false);
      if (!foundPositive && Array.isArray(def.ambiguousPatterns) && def.ambiguousPatterns.length > 0) {
        scanPatterns(def.ambiguousPatterns, true);
      }

      // 2. Also check URL hostname pattern for strong indicators (never path fragments like /blog/avoid-porn-addiction)
      let hostMatched = false;
      if (hostLower && !/(?:anti-?|no-?|stop-?|avoid-?|against-?)/i.test(hostLower)) {
        if ((def.id === "porn_adult" && /\b(?:porn|sex-shop|adult-video)\b/i.test(hostLower)) ||
            (def.id === "gambling" && /\b(?:casino|betting|poker|slots)\b/i.test(hostLower)) ||
            (def.id === "weapons" && /\b(?:firearms|guns|weapons|armory)\b/i.test(hostLower))) {
          hostMatched = true;
          if (!matchedPattern) matchedPattern = "URL token: " + hostLower;
        }
      }

      if (matchedPattern) {
        let confidenceScore = isAmbiguousOnly ? 78 : 92;
        if (!isAmbiguousOnly && BUSINESS_ACTIVITY_CONTEXT_RE.test(matchedContext || clean)) {
          confidenceScore = 96;
        }
        if (hostMatched) {
          confidenceScore = Math.max(confidenceScore, 98);
        }
        detectedMatches.push({
          def,
          matchedPattern,
          matchedContext: matchedContext || matchedPattern,
          businessActivity: businessActivity || def.name,
          confidenceScore
        });
      }
    }

    if (detectedMatches.length === 0) return null;

    // Resolve overlapping categories by highest confidence tier (>=90 vs 70-89), then lowest categoryPriority
    detectedMatches.sort((a, b) => {
      const aHigh = a.confidenceScore >= 90 ? 1 : 0;
      const bHigh = b.confidenceScore >= 90 ? 1 : 0;
      if (aHigh !== bHigh) return bHigh - aHigh;
      return (a.def.categoryPriority || 999) - (b.def.categoryPriority || 999);
    });

    const best = detectedMatches[0];
    if (best.confidenceScore < 70) return null;

    const isAutoProhibited = best.confidenceScore >= 90;
    return {
      website: hostLower || url || "",
      isProhibited: isAutoProhibited,
      category: best.def.id,
      categoryId: best.def.id,
      categoryName: best.def.name,
      categoryPriority: best.def.categoryPriority,
      confidenceScore: best.confidenceScore,
      confidence: isAutoProhibited ? "high" : "medium",
      matchedKeyword: best.matchedPattern,
      matchedText: best.matchedContext || best.matchedPattern,
      matchedSnippet: best.matchedPattern,
      matchedContext: best.matchedContext || best.matchedPattern,
      businessActivity: best.businessActivity,
      classificationSource: "regex",
      qcStatus: isAutoProhibited ? "approved" : "manual_review",
      reason: best.def.reason,
      pageCategory: pageCategory,
      sourceUrl: url,
      allMatches: detectedMatches.map(m => ({
        id: m.def.id,
        name: m.def.name,
        categoryPriority: m.def.categoryPriority,
        confidenceScore: m.confidenceScore,
        matchedKeyword: m.matchedPattern,
        reason: m.def.reason
      }))
    };
  }

  const MENU_OPTION_PROHIBITED_RULES = [
    { id: "aerospace", name: "Aerospace", re: /^(?:aerospace(?:\s+(?:&|and)\s+defen[cs]e|\s+industry)?)$/i, reason: "Unpaid Category: Aerospace industry option detected in navigation/menu." },
    { id: "food", name: "Food", re: /^(?:food(?:\s+(?:&|and)\s+beverages?|\s+industry|\s+products?)?)$/i, reason: "Unpaid Category: Food industry option detected in navigation/menu." },
    { id: "medical_equipment", name: "Medical Equipment", re: /^(?:medical(?:\s+(?:devices?|equipment|products?|industry|supplies))?)$/i, reason: "Unpaid Category: Medical / Medical Equipment option detected in navigation/menu." },
    { id: "healthcare", name: "Healthcare", re: /^(?:health\s*care(?:\s+industry)?)$/i, reason: "Unpaid Category: Healthcare option detected in navigation/menu." },
    { id: "medicine", name: "Medicine", re: /^(?:pharma(?:ceuticals?)?|medicine|medicines)$/i, reason: "Unpaid Category: Pharmaceutical / Medicine option detected in navigation/menu." },
    { id: "hospital", name: "Hospital", re: /^(?:hospitals?)$/i, reason: "Unpaid Category: Hospital option detected in navigation/menu." },
    { id: "defence", name: "Defence", re: /^(?:defen[cs]e(?:\s+industry)?)$/i, reason: "Unpaid Category: Defence option detected in navigation/menu." },
    { id: "aviation", name: "Aviation", re: /^(?:aviation(?:\s+industry)?)$/i, reason: "Unpaid Category: Aviation option detected in navigation/menu." },
    { id: "aircraft", name: "Aircraft", re: /^(?:aircrafts?|airplanes?)$/i, reason: "Unpaid Category: Aircraft option detected in navigation/menu." },
    { id: "marine", name: "Marine", re: /^(?:marine(?:\s+industry)?)$/i, reason: "Unpaid Category: Marine option detected in navigation/menu." },
    { id: "shipbuilding", name: "Shipbuilding", re: /^(?:ship\s*building|shipyard|shipyards)$/i, reason: "Unpaid Category: Shipbuilding option detected in navigation/menu." },
    { id: "weapons", name: "Weapons", re: /^(?:weapons?|firearms?|ammunition)$/i, reason: "Unpaid Category: Weapons / Firearms option detected in navigation/menu." },
    { id: "tobacco", name: "Tobacco", re: /^(?:tobacco|vaping|e-?cigarettes?)$/i, reason: "Unpaid Category: Tobacco option detected in navigation/menu." },
    { id: "alcohol", name: "Alcohol", re: /^(?:alcohol(?:ic\s+beverages?)?|beer|wine|spirits)$/i, reason: "Unpaid Category: Alcohol option detected in navigation/menu." },
    { id: "gambling", name: "Gambling", re: /^(?:gambling|casino|sports\s+betting)$/i, reason: "Unpaid Category: Gambling option detected in navigation/menu." },
    { id: "animals", name: "Animals", re: /^(?:animals?|pets?|livestock)$/i, reason: "Unpaid Category: Animals option detected in navigation/menu." },
    { id: "chemicals", name: "Chemicals", re: /^(?:chemicals?)$/i, reason: "Unpaid Category: Chemicals option detected in navigation/menu." },
    { id: "knives", name: "Knives", re: /^(?:knives?|knife)$/i, reason: "Unpaid Category: Knives option detected in navigation/menu." },
    { id: "porn_adult", name: "Porn / Adult Content", re: /^(?:porn|adult(?:\s+content|\s+products?)?)$/i, reason: "Unpaid Category: Adult / Porn option detected in navigation/menu." }
  ];

  function detectProhibitedMenuOptions(html, url = "") {
    if (!html) return null;
    const stripped = String(html)
      .replace(SCRIPT_STYLE_REGEX, " ")
      .replace(/<!--[\s\S]*?-->/g, " ");
    const tagRe = /<(a|li|option|button)\b[^>]*>([\s\S]*?)<\/\1>/gi;
    let m;
    while ((m = tagRe.exec(stripped)) !== null) {
      const inner = m[2].replace(/<[^>]+>/g, " ").replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim();
      if (!inner || inner.length > 40) continue;
      const openTag = m[0].slice(0, m[0].indexOf(">") + 1);
      const preCtx = stripped.slice(Math.max(0, m.index - 1200), m.index);
      if (/\/(?:industr|market|application|sector|solution|case-stud|anchor|field|usage|capabilit|end-use|where-used|customer)/i.test(openTag) ||
          /\b(?:industries|markets|applications|sectors|who\s+we\s+serve|fields?\s+of\s+application|end[- ]uses?)\b/i.test(preCtx)) {
        continue;
      }
      for (const rule of MENU_OPTION_PROHIBITED_RULES) {
        if (rule.re.test(inner)) {
          return {
            categoryId: rule.id,
            categoryName: rule.name,
            reason: rule.reason,
            confidence: "high",
            matchedSnippet: inner,
            sourceUrl: url
          };
        }
      }
    }
    return null;
  }

  /**
   * Inspects all <img> tags in an HTML document across metadata attributes (src, alt, title, class, surrounding DOM).
   * Note: This inspects HTML metadata ONLY and does not perform vision/pixel verification.
   */
  function detectImageRestrictions(html, pageUrl = "") {
    if (!html) {
      return {
        totalImages: 0,
        prohibitedImages: 0,
        cleanImages: 0,
        prohibitedDetails: [],
        allImagesProhibited: false
      };
    }

    const imgTagRegex = /<img\b([^>]*)>/gi;
    let match;
    const allImages = [];

    while ((match = imgTagRegex.exec(html)) !== null) {
      const attrs = match[1];
      const srcMatch = attrs.match(/\b(?:src|data-src|data-original|data-lazy-src)=["']([^"']+)["']/i);
      const altMatch = attrs.match(/\balt=["']([^"']+)["']/i);
      const titleMatch = attrs.match(/\btitle=["']([^"']+)["']/i);
      const ariaMatch = attrs.match(/\baria-label=["']([^"']+)["']/i);
      const classMatch = attrs.match(/\bclass=["']([^"']+)["']/i);

      allImages.push({
        rawTag: match[0],
        src: srcMatch ? srcMatch[1] : "",
        alt: altMatch ? altMatch[1] : "",
        title: titleMatch ? titleMatch[1] : "",
        ariaLabel: ariaMatch ? ariaMatch[1] : "",
        className: classMatch ? classMatch[1] : ""
      });
    }

    const prohibitedDetails = [];

    for (const img of allImages) {
      // Form metadata text for inspection (exclude CSS className to avoid developer class-name false positives)
      const metadataText = [img.alt, img.title, img.ariaLabel].filter(Boolean).join(" ");
      const srcText = img.src || "";

      // Check text restrictions on metadata text
      let textResult = detectTextRestrictions(metadataText, srcText.split("?")[0], "image_metadata");
      if (textResult) {
        prohibitedDetails.push({
          src: img.src,
          alt: img.alt,
          title: img.title,
          category: textResult.categoryName,
          confidence: "high",
          evidence: `[Metadata Inspection] Prohibited category "${textResult.categoryName}" detected via ALT/Title: "${metadataText || textResult.matchedSnippet}"`,
          sourceUrl: pageUrl
        });
        continue;
      }

      if (
        metadataText &&
        /\b(?:bar\s+taps|brew\s+cave|breweries|wine\s+cellar|beer\s+cave|fresh\s+produce|produce\s+walk-?in|meat\s+locker|game\s+locker)\b/i.test(metadataText)
      ) {
        prohibitedDetails.push({
          src: img.src,
          alt: img.alt,
          title: img.title,
          category: "Prohibited Image Metadata",
          confidence: "high",
          evidence: `[Metadata Inspection] Prohibited category detected via ALT/Title: "${metadataText}"`,
          sourceUrl: pageUrl
        });
        continue;
      }

      // Check filenames only if they have very specific, unambiguous names (never safety/training/compliance articles)
      const filename = srcText.split("/").pop().split("?")[0].toLowerCase();
      const normalizedFilename = filename.replace(/[-_]+/g, " ");
      if (
        /\b(?:porn|handgun|assault rifle|ammunition|combat knife|hunting knife|whiskey bottle|vodka bottle|wine bottle|beer bottle|cigarette pack|vape pod|slot machine|casino chips?|hospital bed|surgical instruments?|fighter jet|cargo ship|cruise ship|restaurant and bars|bar taps|brew cave|breweries|brewery|beer|wine|liquor|produce walkin|fresh produce|meat|poultry|seafood|bakery|dairy|medical|pharma|hospital|clinic|chemical|livestock|animal)\b/i.test(normalizedFilename) &&
        !/(?:safety|training|compliance|certification|course|guide|awareness)/i.test(normalizedFilename)
      ) {
        prohibitedDetails.push({
          src: img.src,
          alt: img.alt,
          title: img.title,
          category: "Prohibited Image Metadata",
          confidence: "medium",
          evidence: `[Metadata Inspection] Prohibited category detected via unambiguous image filename: "${filename}"`,
          sourceUrl: pageUrl
        });
      }
    }

    const totalImages = allImages.length;
    const prohibitedImages = prohibitedDetails.length;
    const cleanImages = Math.max(0, totalImages - prohibitedImages);
    const allImagesProhibited = totalImages > 0 && cleanImages === 0;

    return {
      totalImages,
      prohibitedImages,
      cleanImages,
      prohibitedDetails,
      allImagesProhibited
    };
  }

  /**
   * Online Shopping Detection across all crawled pages.
   * Detects: Add to Cart, Add to Bag, Buy Now, Checkout, Payment Gateway, Shopping Cart.
   */
  function detectOnlineShopping(html, text = "", url = "") {
    if (!html && !text) return { detected: false, signals: [] };

    const stripped = (html || "")
      .replace(SCRIPT_STYLE_REGEX, " ")
      .replace(/<!--[\s\S]*?-->/g, " ");
    const cleanText = (text || stripHtml(stripped)).toLowerCase();
    const cleanTextNoQuoteCart = cleanText.replace(/\b(?:quote|inquiry|enquiry|rfq)\s+(?:cart|basket|bag)\b/g, " ");
    const hasNegatedShopProse = (termRe) => {
      const m = cleanTextNoQuoteCart.match(termRe);
      if (!m || m.index === undefined) return false;
      const before = cleanTextNoQuoteCart.slice(Math.max(0, m.index - 45), m.index);
      return /\b(?:no|not|without|don't|do not|never)\b/i.test(before);
    };
    const signals = [];

    // 1. Explicit button / link / input / visible CTA text
    if (
      /<button\b[^>]*>[\s\S]*?\badd\s+to\s+cart\b[\s\S]*?<\/button>/i.test(stripped) ||
      /<a\b[^>]*>[\s\S]*?\badd\s+to\s+cart\b[\s\S]*?<\/a>/i.test(stripped) ||
      /<input\b[^>]*value=["'][^"']*\badd\s+to\s+cart\b[^"']*["']/i.test(stripped) ||
      /\b(?:aria-label|title)=["'][^"']*\badd\s+to\s+cart\b[^"']*["']/i.test(stripped) ||
      (/\badd\s+to\s+cart\b/i.test(cleanTextNoQuoteCart) && !hasNegatedShopProse(/\badd\s+to\s+cart\b/i))
    ) {
      signals.push("Add to Cart");
    }

    if (
      /<button\b[^>]*>[\s\S]*?\badd\s+to\s+bag\b[\s\S]*?<\/button>/i.test(stripped) ||
      /<a\b[^>]*>[\s\S]*?\badd\s+to\s+bag\b[\s\S]*?<\/a>/i.test(stripped) ||
      /<input\b[^>]*value=["'][^"']*\badd\s+to\s+bag\b[^"']*["']/i.test(stripped) ||
      (/\badd\s+to\s+bag\b/i.test(cleanTextNoQuoteCart) && !hasNegatedShopProse(/\badd\s+to\s+bag\b/i))
    ) {
      signals.push("Add to Bag");
    }

    if (
      /<button\b[^>]*>[\s\S]*?\badd\s+to\s+basket\b[\s\S]*?<\/button>/i.test(stripped) ||
      /<a\b[^>]*>[\s\S]*?\badd\s+to\s+basket\b[\s\S]*?<\/a>/i.test(stripped) ||
      /<input\b[^>]*value=["'][^"']*\badd\s+to\s+basket\b[^"']*["']/i.test(stripped) ||
      (/\badd\s+to\s+basket\b/i.test(cleanTextNoQuoteCart) && !hasNegatedShopProse(/\badd\s+to\s+basket\b/i))
    ) {
      signals.push("Add to Basket");
    }

    if (
      /<button\b[^>]*>[\s\S]*?\bbuy\s+now\b[\s\S]*?<\/button>/i.test(stripped) ||
      /<a\b[^>]*class=["'][^"']*\b(?:buy-now|buynow)\b[^"']*["']/i.test(stripped) ||
      /<input\b[^>]*value=["'][^"']*\bbuy\s+now\b[^"']*["']/i.test(stripped) ||
      (/\bbuy\s+now\b[\s\S]{0,80}(?:price|\$\d+|€\d+|₹\d+|£\d+|cart|order total)/i.test(cleanTextNoQuoteCart) && !/\b(?:don't buy now|buy now pay later)\b/i.test(cleanTextNoQuoteCart))
    ) {
      signals.push("Buy Now");
    }

    if (
      /<a\b[^>]*href=["'][^"']*\/(?:checkout|cart\/checkout)(?:[/?#"']|$)/i.test(stripped) ||
      /<button\b[^>]*>[\s\S]*?\bcheckout\b[\s\S]*?<\/button>/i.test(stripped) ||
      /\bcheckout\b[\s\S]{0,80}(?:order total|proceed to|shopping cart)/i.test(cleanTextNoQuoteCart)
    ) {
      signals.push("Checkout");
    }

    if (
      (/\bshopping\s+cart\b/i.test(cleanTextNoQuoteCart) && !hasNegatedShopProse(/\bshopping\s+cart\b/i)) ||
      /<a\b[^>]*href=["'][^"']*\/(?:cart|shopping-cart)(?:[/?#"']|$)/i.test(stripped)
    ) {
      signals.push("Shopping Cart");
    }

    if (
      (/\b(?:shopping\s+basket|view\s+basket)\b/i.test(cleanTextNoQuoteCart) && !hasNegatedShopProse(/\b(?:shopping\s+basket|view\s+basket)\b/i)) ||
      /<a\b[^>]*href=["'][^"']*\/(?:basket|shopping-basket)(?:[/?#"']|$)/i.test(stripped)
    ) {
      signals.push("Shopping Basket");
    }

    // 2. Payment Gateway integration signals (excluding bare catalog-mode woocommerce_params)
    if (
      /https?:\/\/(?:js\.stripe\.com\/v\d|checkout\.stripe\.com|www\.paypal\.com\/sdk\/js|paypal\.com\/sdk\/js|checkout\.shopify\.com|js\.squareup\.com|square\.com\/v\d\/paymentform|checkout\.razorpay\.com|razorpay\.com\/v\d\/checkout)/i.test(html || "")
    ) {
      signals.push("Payment Gateway");
    }

    return {
      detected: signals.length > 0,
      signals: Array.from(new Set(signals)),
      sourceUrl: url
    };
  }

  function formatReasonWithDetails(baseReason, description = "", url = "") {
    const parts = [String(baseReason || "").trim()];
    const cleanDesc = String(description || "").replace(/\s+/g, " ").trim();
    const cleanUrl = String(url || "").trim();
    if (cleanDesc) parts.push(`Description: "${cleanDesc}"`);
    if (cleanUrl) parts.push(`URL: ${cleanUrl}`);
    return parts.filter(Boolean).join(" | ");
  }

  /**
   * Centralized Restriction Validator
   * Validates crawled pages, image metadata, and business types against all unpaid rules.
   */
  function validateWebsiteRestrictions({
    crawledPages = [],
    initialHtml = "",
    initialUrl = "",
    finalUrl = "",
    businessType = "",
    traceStatus = null,
    customRestrictedImageSites = []
  }) {
    const evidence = [];

    // 0. Check separate Restricted Image Sites list first
    if (_RestrictedSites && _RestrictedSites.isRestrictedImageSite) {
      const targetCheckUrl = finalUrl || initialUrl;
      const siteMatch = _RestrictedSites.isRestrictedImageSite(targetCheckUrl, customRestrictedImageSites);
      if (siteMatch && siteMatch.restricted) {
        const reason = formatReasonWithDetails(
          `Unpaid Category: Restricted image site (${siteMatch.matchedDomain}).`,
          `Domain matched restricted image sites list (${siteMatch.matchedDomain})`,
          targetCheckUrl
        );
        return {
          websiteStatus: "Not Working",
          restrictionReason: reason,
          category: "Restricted Image Sites",
          confidence: "high",
          evidence: [{ type: "RESTRICTED_IMAGE_SITE", matchedDomain: siteMatch.matchedDomain, sourceUrl: targetCheckUrl }],
          sourcePage: targetCheckUrl,
          isEligible: false,
          manualReviewRequired: false
        };
      }
    }

    // Compile all pages for comprehensive inspection
    const pages = [];
    if (initialHtml) {
      pages.push({
        url: finalUrl || initialUrl,
        category: "home",
        html: initialHtml,
        textSnippet: stripHtml(initialHtml)
      });
    } else if ((!Array.isArray(crawledPages) || crawledPages.length === 0) && (finalUrl || initialUrl)) {
      pages.push({
        url: finalUrl || initialUrl,
        category: "home",
        html: "",
        textSnippet: ""
      });
    }

    if (Array.isArray(crawledPages)) {
      for (const p of crawledPages) {
        const htmlText = p.html ? stripHtml(p.html) : "";
        const pageFullText = p.fullText || (p.textSnippet && p.textSnippet.length >= htmlText.length ? p.textSnippet : htmlText) || p.textSnippet || "";
        const existing = pages.find(e => e.url === p.url);
        if (existing) {
          if (pageFullText && pageFullText.length > existing.textSnippet.length) {
            existing.textSnippet = pageFullText;
          }
          if (p.html && p.html.length > existing.html.length) {
            existing.html = p.html;
          }
        } else {
          pages.push({
            url: p.url,
            category: p.category || "subpage",
            html: p.html || "",
            textSnippet: pageFullText
          });
        }
      }
    }

    // 1. Text restriction detection across ALL crawled pages
    for (const page of pages) {
      const textMatch = detectTextRestrictions(page.textSnippet, page.url, page.category);
      if (textMatch) {
        evidence.push({
          type: "PROHIBITED_TEXT",
          category: textMatch.categoryName,
          snippet: textMatch.matchedSnippet,
          matchedKeyword: textMatch.matchedKeyword,
          confidenceScore: textMatch.confidenceScore,
          qcStatus: textMatch.qcStatus,
          sourceUrl: page.url,
          pageCategory: page.category
        });

        if (textMatch.qcStatus === "manual_review") {
          return {
            websiteStatus: "Manual Review",
            restrictionReason: formatReasonWithDetails(textMatch.reason, textMatch.matchedContext || textMatch.matchedSnippet, page.url),
            category: textMatch.categoryName,
            confidence: "medium",
            confidenceScore: textMatch.confidenceScore,
            qcStatus: textMatch.qcStatus,
            matchedKeyword: textMatch.matchedKeyword,
            matchedText: textMatch.matchedText,
            businessActivity: textMatch.businessActivity,
            classificationSource: textMatch.classificationSource,
            evidence: evidence,
            sourcePage: page.url,
            isEligible: true,
            manualReviewRequired: true
          };
        }

        return {
          websiteStatus: "Not Working",
          restrictionReason: formatReasonWithDetails(textMatch.reason, textMatch.matchedContext || textMatch.matchedSnippet, page.url),
          category: textMatch.categoryName,
          confidence: "high",
          confidenceScore: textMatch.confidenceScore,
          qcStatus: textMatch.qcStatus,
          matchedKeyword: textMatch.matchedKeyword,
          matchedText: textMatch.matchedText,
          businessActivity: textMatch.businessActivity,
          classificationSource: textMatch.classificationSource,
          evidence: evidence,
          sourcePage: page.url,
          isEligible: false,
          manualReviewRequired: false
        };
      }
      const menuMatch = detectProhibitedMenuOptions(page.html, page.url);
      if (menuMatch) {
        evidence.push({
          type: "PROHIBITED_MENU_OPTION",
          category: menuMatch.categoryName,
          snippet: menuMatch.matchedSnippet,
          sourceUrl: page.url,
          pageCategory: page.category
        });
        return {
          websiteStatus: "Not Working",
          restrictionReason: formatReasonWithDetails(menuMatch.reason, `Menu option "${menuMatch.matchedSnippet}"`, page.url),
          category: menuMatch.categoryName,
          confidence: "high",
          evidence: evidence,
          sourcePage: page.url,
          isEligible: false,
          manualReviewRequired: false
        };
      }
    }

    // 2. Image restriction detection across ALL crawled pages
    let totalImagesAcrossPages = 0;
    let prohibitedImagesAcrossPages = 0;
    let cleanImagesAcrossPages = 0;
    const allProhibitedImageDetails = [];

    for (const page of pages) {
      if (page.html) {
        const imgRes = detectImageRestrictions(page.html, page.url);
        totalImagesAcrossPages += imgRes.totalImages;
        prohibitedImagesAcrossPages += imgRes.prohibitedImages;
        cleanImagesAcrossPages += imgRes.cleanImages;
        if (imgRes.prohibitedDetails.length > 0) {
          allProhibitedImageDetails.push(...imgRes.prohibitedDetails);
        }
      }
    }

    if (prohibitedImagesAcrossPages > 0) {
      // Even if a single prohibited image appears anywhere on the site -> Not Working
      const firstImg = allProhibitedImageDetails[0] || {};
      const imgPageUrl = firstImg.sourceUrl || finalUrl;
      const imgDesc = [firstImg.evidence, firstImg.src ? `src: ${firstImg.src}` : ""].filter(Boolean).join(" | ");
      return {
        websiteStatus: "Not Working",
        restrictionReason: formatReasonWithDetails(
          `Unpaid Category: Prohibited product or category image detected (${firstImg.category || 'Disallowed Content'}).`,
          imgDesc,
          imgPageUrl
        ),
        category: "Prohibited Images",
        confidence: "high",
        evidence: allProhibitedImageDetails,
        sourcePage: imgPageUrl,
        isEligible: false,
        manualReviewRequired: false
      };
    }

    // 3. Online shopping detection across ALL crawled pages
    const shoppingSignals = [];
    let shoppingSourceUrl = "";
    for (const page of pages) {
      const shopRes = detectOnlineShopping(page.html, page.textSnippet, page.url);
      if (shopRes.detected) {
        shopRes.signals.forEach(s => shoppingSignals.push(s));
        if (!shoppingSourceUrl) shoppingSourceUrl = page.url;
      }
    }

    const uniqueShoppingSignals = Array.from(new Set(shoppingSignals));
    const MANUFACTURER_TOKENS = ["manufactur", "factory", "fabricat", "oem", "odm", "producer", "machine shop", "mill", "foundry"];
    const isManufacturer = MANUFACTURER_TOKENS.some(t => (businessType || "").toLowerCase().includes(t));

    if (uniqueShoppingSignals.length > 0) {
      if (!isManufacturer) {
        // Non-manufacturer with online selling -> Not Working
        const shopUrl = shoppingSourceUrl || finalUrl;
        const reason = formatReasonWithDetails(
          `Unpaid Category: Non-manufacturer website with online product selling options (${uniqueShoppingSignals.join(", ")}). Only manufacturers with online selling are eligible.`,
          `Online shopping signals: ${uniqueShoppingSignals.join(", ")}`,
          shopUrl
        );
        return {
          websiteStatus: "Not Working",
          restrictionReason: reason,
          category: "Online Shopping",
          confidence: "high",
          evidence: [{ type: "ONLINE_SHOPPING", signals: uniqueShoppingSignals, sourceUrl: shoppingSourceUrl }],
          sourcePage: shoppingSourceUrl || finalUrl,
          isEligible: false,
          manualReviewRequired: false
        };
      }
      // If Manufacturer: Allowed to have online shopping for own products (Preserve Manufacturer Exception)
    }

    // 4. Trace Result status preservation (Subdomain, Free Hosting, Non-English, Redirect, Flash)
    if (traceStatus && traceStatus.websiteStatus && traceStatus.websiteStatus !== "Working") {
      return {
        websiteStatus: traceStatus.websiteStatus,
        restrictionReason: traceStatus.nonWorkingReason || "",
        category: traceStatus.websiteStatus,
        confidence: "high",
        evidence: [{ type: "TRACE_CLASSIFICATION", status: traceStatus.websiteStatus, reason: traceStatus.nonWorkingReason }],
        sourcePage: traceStatus.finalUrl || finalUrl,
        isEligible: false,
        manualReviewRequired: Boolean(traceStatus.manualReviewRequired)
      };
    }

    // 5. Eligible Working Site
    return {
      websiteStatus: "Working",
      restrictionReason: "",
      category: "Eligible Commercial Entity",
      confidence: "high",
      evidence: [],
      sourcePage: finalUrl || initialUrl,
      isEligible: true,
      manualReviewRequired: false,
      imageStats: {
        total: totalImagesAcrossPages,
        prohibited: prohibitedImagesAcrossPages,
        clean: cleanImagesAcrossPages
      }
    };
  }

  /**
   * Final QC Validator:
   * Post-extraction gatekeeper ensuring business type rules, prohibited goods, and product counts are completely compliant.
   * Prevents manufacturer exceptions from bypassing unrelated restrictions.
   */
  function validateFinalQC(extractedData, crawledPages = [], options = {}) {
    if (!extractedData) return extractedData;

    const currentStatus = extractedData.websiteStatus || "Working";
    const rawType = String(extractedData.businessType || "").trim();

    // 1. Run full restriction validation across all crawled pages
    const restrictionCheck = validateWebsiteRestrictions({
      crawledPages: crawledPages,
      initialHtml: options.initialHtml || "",
      initialUrl: options.initialUrl || extractedData.websiteUrl || extractedData.url || extractedData.websiteName || "",
      finalUrl: options.finalUrl || extractedData.websiteUrl || extractedData.url || extractedData.websiteName || "",
      businessType: rawType,
      traceStatus: options.traceStatus || null,
      customRestrictedImageSites: options.customRestrictedImageSites || []
    });

    if (restrictionCheck.websiteStatus !== "Working") {
      extractedData.websiteStatus = restrictionCheck.websiteStatus;
      extractedData.notWorkingReason = restrictionCheck.restrictionReason;
      extractedData.nonWorkingReason = restrictionCheck.restrictionReason;
      extractedData.notWorkingUrl = restrictionCheck.sourcePage || options.finalUrl || options.initialUrl || extractedData.websiteUrl || extractedData.url || extractedData.websiteName || "";
      return extractedData;
    }

    // 2. Rule 4: Business Type Eligibility (Manufacturer to Wholesaler only)
    const ELIGIBLE_TYPES = [
      "manufacturer",
      "industrial services",
      "exporter",
      "trader",
      "distributer",
      "distributor",
      "supplier",
      "wholesaler"
    ];

    const hasIneligibleMixedType =
      /\bservice\s*providers?\b/i.test(rawType) ||
      /\b(?:online\s+shopping|retail(?:er|ers|ing)?|restricted\s+site)\b/i.test(rawType);
    const isEligibleType = !hasIneligibleMixedType && ELIGIBLE_TYPES.some(t => rawType.toLowerCase().includes(t));
    if (!isEligibleType && currentStatus === "Working") {
      extractedData.websiteStatus = "Not Working";
      const reason = `Ineligible Business Type: "${rawType || 'Other'}". Only businesses from Manufacturer to Wholesaler (Manufacturer, Industrial Services, Exporter, Trader, Distributer, Supplier, Wholesaler) are eligible Working sites; other business types are marked Not Working.`;
      extractedData.notWorkingReason = reason;
      extractedData.nonWorkingReason = reason;
      extractedData.notWorkingUrl = options.finalUrl || options.initialUrl || extractedData.websiteUrl || extractedData.url || extractedData.websiteName || "";
      return extractedData;
    }

    // 3. Prohibited Image exclusion from product count & QC rule compliance
    if (restrictionCheck.imageStats) {
      if (restrictionCheck.imageStats.clean === 0 && restrictionCheck.imageStats.total > 0) {
        extractedData.productImages = "0";
      }
    }

    return extractedData;
  }

  return {
    PROHIBITED_CATEGORIES,
    UNPAID_CONTENT_RULES,
    RESTRICTED_IMAGE_SITES: _RestrictedSites ? _RestrictedSites.RESTRICTED_IMAGE_SITES : [],
    isRestrictedImageSite: _RestrictedSites ? _RestrictedSites.isRestrictedImageSite : (() => ({ restricted: false, matchedDomain: "" })),
    stripHtml,
    detectTextRestrictions,
    detectProhibitedMenuOptions,
    detectImageRestrictions,
    detectOnlineShopping,
    checkUnpaidWebsiteContent,
    formatReasonWithDetails,
    validateWebsiteRestrictions,
    validateFinalQC
  };
})();

// Export for Node.js / module & Service Worker environments
if (typeof module !== "undefined" && module.exports) {
  module.exports = RestrictionValidator;
}
if (typeof self !== "undefined") {
  self.RestrictionValidator = RestrictionValidator;
}
if (typeof globalThis !== "undefined") {
  globalThis.RestrictionValidator = RestrictionValidator;
}
