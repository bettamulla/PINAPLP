// @ts-check
/** @typedef {import('../queries/types').ArticleView} ArticleView */
/**
 * @typedef {Object} FixtureSeed
 * @property {string|null} date
 * @property {string=} time
 * @property {ArticleView['tier']} tier
 * @property {ArticleView['genre']} genre
 * @property {number|null} obscurity
 * @property {number|null} insight
 * @property {string|null} scoreReason
 * @property {string|null} impactLine
 * @property {ArticleView['impactType']} impactType
 * @property {string|null} source
 * @property {string} title
 * @property {string|null} summary
 * @property {boolean=} noUrl
 */

/** @type {FixtureSeed[]} */
const seeds = [
  {
    date: '2026-11-28', time: '08:20:00.000Z', tier: 'deep_cut', genre: 'Science', obscurity: 9, insight: 9,
    scoreReason: 'Two measurement methods point to the same hidden heat pathway, but neither is usually read alongside the other.',
    impactLine: 'Better heat-flow maps could sharpen sea-level forecasts and the coastal plans built around them.', impactType: 'Knowledge',
    source: 'Cryosphere Field Journal · sample', title: 'A brine network beneath Antarctic ice may be moving more heat than models allow',
    summary: 'A fictional field report pairs radar traces with meltwater chemistry to map narrow, salty channels beneath an ice shelf. The result is a reminder that small-scale plumbing can change large-scale forecasts.',
  },
  {
    date: '2026-11-28', time: '09:05:00.000Z', tier: 'deep_cut', genre: 'Nature and Biology', obscurity: 8, insight: 8,
    scoreReason: 'The signal is not a new species or a dramatic die-off; it is a subtle change in when animals communicate.',
    impactLine: 'If smoke changes call timing, wildlife surveys may miss stressed populations even when they are nearby.', impactType: 'Opportunity',
    source: 'Field Ecology Notes · sample', title: 'Forest bats are shifting their feeding calls during smoke-heavy nights',
    summary: 'A sample ecology study compares acoustic recordings before and after seasonal fires. Researchers report that several bat groups altered their call timing, raising questions about how smoke affects insect hunting.',
  },
  {
    date: '2026-11-28', time: '09:40:00.000Z', tier: 'deep_cut', genre: 'Oddities', obscurity: 8, insight: 7,
    scoreReason: 'A mundane lost-property log becomes a long-running, low-cost record of how a city uses public space.',
    impactLine: 'Small civic archives can reveal changes in commuting and weather that expensive surveys overlook.', impactType: 'Curiosity',
    source: 'Civic Archive Review · sample', title: 'A station’s 40-year umbrella ledger doubles as a record of rainy-day travel',
    summary: 'In this sample feature, an archivist digitises decades of unclaimed umbrellas. The pattern tracks not only wet seasons, but shifts in station footfall and the timing of the morning commute.',
  },
  {
    date: '2026-11-28', time: '10:15:00.000Z', tier: 'deep_cut', genre: 'Space', obscurity: 7, insight: 9,
    scoreReason: 'The engineering lesson is about orbital debris avoidance, not the headline satellite count.',
    impactLine: 'More predictable manoeuvres could reduce collision risk and extend the useful life of small satellites.', impactType: 'Risk',
    source: 'Orbital Systems Bulletin · sample', title: 'A cubesat fleet is testing a shared timetable for dodging debris',
    summary: 'A fictional mission team is trialling a common manoeuvre window so operators can coordinate avoidance burns. The experiment could make crowded low-Earth orbit a little more legible.',
  },
  {
    date: '2026-11-28', time: '11:10:00.000Z', tier: 'mainstream', genre: 'Geopolitics', obscurity: 3, insight: 8,
    scoreReason: 'A widely covered policy change with consequences for shipping and energy security.',
    impactLine: 'A shift in the maritime corridor could affect delivery times and the price of imported goods.', impactType: 'Risk',
    source: 'Global Wire · sample', title: 'Pacific ministers agree to a new review of regional shipping rules',
    summary: 'A sample mainstream brief: ministers have announced a review of shared inspection and transit rules after months of talks. The next step is a timetable for port authorities.',
  },
  {
    date: '2026-11-28', time: '12:00:00.000Z', tier: 'mainstream', genre: 'Markets', obscurity: 3, insight: 8,
    scoreReason: 'Copper inventories are moving between regions faster than the headline futures price suggests.',
    impactLine: 'Higher input costs can reach construction, appliances, and household renovation budgets with a lag.', impactType: 'Money',
    source: 'Market Desk · sample', title: 'Copper prices steady as warehouse stocks shift toward Asian ports',
    summary: 'A sample market wrap follows a quiet futures session while registered warehouse inventories continue to move. Traders are watching freight costs and demand from grid upgrades.',
  },

  {
    date: '2026-11-27', time: '07:50:00.000Z', tier: 'deep_cut', genre: 'E-commerce', obscurity: 8, insight: 8,
    scoreReason: 'Returns are being treated as a supply-chain signal rather than a customer-service cost.',
    impactLine: 'Faster resale could reduce waste, but it may also change how retailers price the first sale.', impactType: 'Money',
    source: 'Retail Systems Review · sample', title: 'Retailers are routing returned goods through neighbourhood micro-warehouses',
    summary: 'A sample logistics note describes a pilot that grades, repairs, and resells returned items closer to where they were bought. The economics depend on reducing transport more than labour.',
  },
  {
    date: '2026-11-27', time: '08:35:00.000Z', tier: 'deep_cut', genre: 'Tech and AI', obscurity: 8, insight: 8,
    scoreReason: 'A small change in memory layout could matter more for inference cost than another round of model compression.',
    impactLine: 'Lower memory use may make useful AI tools cheaper to run on ordinary devices.', impactType: 'Opportunity',
    source: 'Systems Lab Notes · sample', title: 'A memory-scheduling trick lets compact models share a device cache',
    summary: 'A fictional systems paper tests a scheduler that lets several small models reuse idle cache space. It does not improve reasoning quality, but it makes concurrent local tools less wasteful.',
  },
  {
    date: '2026-11-27', time: '09:10:00.000Z', tier: 'deep_cut', genre: 'History and Culture', obscurity: 9, insight: 7,
    scoreReason: 'A shipping ledger reveals an everyday trade network that formal histories often leave in the margins.',
    impactLine: 'The record changes how museums and schools can tell the story of regional craft economies.', impactType: 'Knowledge',
    source: 'Material History Quarterly · sample', title: 'A repaired sailcloth ledger maps a forgotten network of women-run workshops',
    summary: 'A sample archive story follows handwritten repair marks across ports and inland markets. The ledger suggests a distributed craft economy that left few formal contracts behind.',
  },
  {
    date: '2026-11-27', time: '10:00:00.000Z', tier: 'manual', genre: 'Health', obscurity: 6, insight: 8,
    scoreReason: 'A practical care note connects a small packaging change to medication adherence.',
    impactLine: 'Clearer refill cues can reduce missed doses without adding another app or appointment.', impactType: 'Opportunity',
    source: 'Community Health Notes · sample', title: 'Pharmacies are testing refill labels designed for low-vision customers',
    summary: 'A manually curated sample note describes tactile markers and larger print on repeat-prescription packs. Patients and pharmacists are comparing the redesign with reminder-only approaches.',
  },
  {
    date: '2026-11-27', time: '11:25:00.000Z', tier: 'mainstream', genre: 'Geopolitics', obscurity: 3, insight: 7,
    scoreReason: 'The announcement is broad, but implementation details will determine who bears the cost.',
    impactLine: 'New inspection requirements can add time to cross-border deliveries and raise compliance costs.', impactType: 'Risk',
    source: 'Global Wire · sample', title: 'Trade partners open talks on a shared customs data standard',
    summary: 'A sample mainstream report outlines a working group tasked with aligning shipment documentation. Businesses are waiting for a draft standard and a transition period.',
  },
  {
    date: '2026-11-27', time: '12:15:00.000Z', tier: 'mainstream', genre: 'Markets', obscurity: 4, insight: 7,
    scoreReason: 'Credit conditions are tightening unevenly across smaller lenders.',
    impactLine: 'More selective lending could affect small-business borrowing and local hiring.', impactType: 'Money',
    source: 'Market Desk · sample', title: 'Regional banks report slower commercial loan demand',
    summary: 'A sample market brief notes weaker new applications even as repayment rates remain steady. Analysts are looking for signs that the change is limited to a few sectors.',
  },

  {
    date: '2026-11-26', time: '07:35:00.000Z', tier: 'deep_cut', genre: 'Law and Policy', obscurity: 8, insight: 8,
    scoreReason: 'The proposal moves the debate from content moderation toward the evidence platforms must preserve.',
    impactLine: 'A retention rule could affect privacy, moderation costs, and how quickly harmful material is investigated.', impactType: 'Risk',
    source: 'Policy Lab Digest · sample', title: 'A draft platform rule would require short-lived audit trails, not permanent logs',
    summary: 'A fictional policy proposal asks services to preserve limited decision records for independent review while deleting unrelated user data. The difficult question is who defines the boundary.',
  },
  {
    date: '2026-11-26', time: '08:25:00.000Z', tier: 'deep_cut', genre: 'Science', obscurity: 9, insight: 8,
    scoreReason: 'The overlooked result is a calibration method that makes low-cost sensors comparable across sites.',
    impactLine: 'Cheaper, comparable readings can widen who gets to monitor local air and water quality.', impactType: 'Knowledge',
    source: 'Open Measurement Journal · sample', title: 'A kitchen-sized spectrometer is matching readings from lab instruments',
    summary: 'A sample methods paper describes a portable optical device calibrated against reference labs. It will not replace specialist equipment, but it could help communities spot changes earlier.',
  },
  {
    date: '2026-11-26', time: '09:20:00.000Z', tier: 'deep_cut', genre: 'Nature and Biology', obscurity: 8, insight: 8,
    scoreReason: 'The study follows the whole wetland edge, not just the species that are easiest to count.',
    impactLine: 'Restoration plans may work better when they protect the shallow transition zone as well as open water.', impactType: 'Opportunity',
    source: 'Wetlands Field Notes · sample', title: 'Marsh snails are rebuilding the boundary between reed beds and open water',
    summary: 'A fictional field team tracks grazing patterns along recovering marsh edges. Their counts suggest small molluscs can stabilise young plant cover after storms.',
  },
  {
    date: '2026-11-26', time: '10:05:00.000Z', tier: 'deep_cut', genre: 'Oddities', obscurity: 7, insight: 7,
    scoreReason: 'The collection is useful because it records what people chose to repair, not only what they bought.',
    impactLine: 'Repair histories can help councils target tool libraries and practical skills programmes.', impactType: 'Curiosity',
    source: 'Everyday Objects Archive · sample', title: 'A library of repaired kettles tells a surprisingly precise story of household change',
    summary: 'A sample museum project tags donated appliance parts by decade and repair type. The collection links domestic design shifts with the cost of keeping everyday tools in service.',
  },
  {
    date: '2026-11-26', time: '11:30:00.000Z', tier: 'mainstream', genre: 'Geopolitics', obscurity: 3, insight: 8,
    scoreReason: 'A ceasefire monitoring plan is only as strong as its access and verification rules.',
    impactLine: 'Changes to monitoring can influence regional stability and the safety of people living near the border.', impactType: 'Risk',
    source: 'Global Wire · sample', title: 'Regional envoys announce a revised ceasefire monitoring schedule',
    summary: 'A sample mainstream update says negotiators have agreed on more frequent check-ins. Independent observers still need guarantees of access before the plan can be judged.',
  },
  {
    date: '2026-11-26', time: '12:05:00.000Z', tier: 'mainstream', genre: 'Markets', obscurity: 3, insight: 7,
    scoreReason: 'The new guidance matters most to firms with floating-rate debt due for renewal.',
    impactLine: 'Borrowing costs could remain higher for small firms even if headline rates stop rising.', impactType: 'Money',
    source: 'Market Desk · sample', title: 'Bond yields edge lower after central bank signals a longer pause',
    summary: 'A sample market wrap describes a modest move in government debt yields. Traders are reassessing how quickly financing costs may ease for businesses and households.',
  },

  {
    date: '2026-11-25', time: '07:45:00.000Z', tier: 'deep_cut', genre: 'Space', obscurity: 8, insight: 9,
    scoreReason: 'The instrument measures dust from the way it scatters polarised light, a technique that avoids a costly sample return.',
    impactLine: 'Better dust maps could help mission planners choose safer landing sites and protect solar equipment.', impactType: 'Knowledge',
    source: 'Planetary Instrument Review · sample', title: 'A lunar orbiter is mapping fine dust by watching how it scatters light',
    summary: 'A fictional instrument team reports a new way to estimate dust texture from orbit. The method could guide future landers without waiting for samples to return to Earth.',
  },
  {
    date: '2026-11-25', time: '08:30:00.000Z', tier: 'deep_cut', genre: 'E-commerce', obscurity: 8, insight: 7,
    scoreReason: 'Delivery lockers are being designed as a shared public utility rather than a single retailer’s network.',
    impactLine: 'Shared pickup points may cut failed deliveries, but their value depends on accessible locations.', impactType: 'Opportunity',
    source: 'Urban Logistics Review · sample', title: 'Shared parcel lockers are being placed beside bus stops instead of car parks',
    summary: 'A sample urban logistics pilot puts neutral parcel lockers on existing transit routes. The trial measures missed deliveries, walking distance, and who is left out by the new layout.',
  },
  {
    date: '2026-11-25', time: '09:15:00.000Z', tier: 'deep_cut', genre: 'Health', obscurity: 7, insight: 8,
    scoreReason: 'The intervention changes the timing of follow-up, not the clinical treatment itself.',
    impactLine: 'Earlier check-ins may catch complications before they turn into an emergency visit.', impactType: 'Opportunity',
    source: 'Primary Care Methods · sample', title: 'A two-question text check is flagging post-surgery problems earlier',
    summary: 'A fictional primary-care trial tests short, opt-in follow-ups after routine procedures. The researchers emphasise that the questions support, rather than replace, clinical judgement.',
  },
  {
    date: '2026-11-25', time: '10:10:00.000Z', tier: 'deep_cut', genre: 'History and Culture', obscurity: 8, insight: 7,
    scoreReason: 'The archive shows how seasonal work changed family names and local dialects over generations.',
    impactLine: 'Digitised oral histories can help communities retain knowledge that rarely enters official records.', impactType: 'Knowledge',
    source: 'Community History Review · sample', title: 'Canal-side recordings preserve a dialect shaped by seasonal barge crews',
    summary: 'A sample heritage project digitises interviews with former canal workers and their families. Linguists are using the recordings to trace how work routes carried local phrases.',
  },
  {
    date: '2026-11-25', time: '11:20:00.000Z', tier: 'mainstream', genre: 'Geopolitics', obscurity: 3, insight: 8,
    scoreReason: 'The agreement is narrow, but it opens a channel for future energy and security talks.',
    impactLine: 'A calmer diplomatic track can reduce uncertainty for regional businesses and households.', impactType: 'Opportunity',
    source: 'Global Wire · sample', title: 'Neighbouring states reopen a technical channel on cross-border water use',
    summary: 'A sample mainstream report describes a new expert-level channel on reservoir data and seasonal releases. No binding allocation has been agreed.',
  },
  {
    date: '2026-11-25', time: '12:10:00.000Z', tier: 'mainstream', genre: 'Markets', obscurity: 3, insight: 7,
    scoreReason: 'The headline index masks a split between exporters and firms exposed to freight costs.',
    impactLine: 'Freight-sensitive prices may stay volatile even when broader market measures look calm.', impactType: 'Money',
    source: 'Market Desk · sample', title: 'European shares finish mixed as shipping costs climb',
    summary: 'A sample market close reports gains among exporters alongside pressure on transport-heavy businesses. Investors are watching whether the freight move lasts beyond the week.',
  },

  {
    date: '2026-11-24', time: '07:40:00.000Z', tier: 'deep_cut', genre: 'Tech and AI', obscurity: 9, insight: 9,
    scoreReason: 'The benchmark tests whether a model knows when to wait for new information, not just whether it can answer quickly.',
    impactLine: 'More reliable abstention could reduce costly automation mistakes in customer and public services.', impactType: 'Risk',
    source: 'Human Systems Lab · sample', title: 'A new AI benchmark rewards models for pausing when evidence is stale',
    summary: 'A fictional evaluation asks assistants to recognise when a fact may have changed since its source was collected. The strongest systems sometimes refuse to answer until they can check again.',
  },
  {
    date: '2026-11-24', time: '08:30:00.000Z', tier: 'deep_cut', genre: 'Nature and Biology', obscurity: 9, insight: 8,
    scoreReason: 'The species is common, but its roots make it an unusually good indicator of saltwater intrusion.',
    impactLine: 'Early warning from ordinary plants could help farms adapt before wells become unusable.', impactType: 'Opportunity',
    source: 'Coastal Ecology Letters · sample', title: 'A roadside grass is acting as an early warning for saltwater in farm soil',
    summary: 'A sample coastal survey finds that a common grass changes its root chemistry before nearby wells turn brackish. The team is testing whether the plant can support low-cost monitoring.',
  },
  {
    date: '2026-11-24', time: '09:10:00.000Z', tier: 'deep_cut', genre: 'Science', obscurity: 8, insight: 8,
    scoreReason: 'The result links two separate observations: a tiny magnetic signal and a measurable change in crystal growth.',
    impactLine: 'A better understanding of crystal defects could improve the durability of sensors and batteries.', impactType: 'Knowledge',
    source: 'Materials Science Notes · sample', title: 'Researchers use a faint magnetic pulse to reveal hidden crystal defects',
    summary: 'A fictional lab report describes a non-destructive way to locate defects inside a new material. The method could help manufacturers screen components without cutting them apart.',
  },
  {
    date: '2026-11-24', time: '10:05:00.000Z', tier: 'manual', genre: 'Law and Policy', obscurity: 6, insight: 7,
    scoreReason: 'A practical explainer connects a technical consultation to everyday data access rights.',
    impactLine: 'Clearer portability rules can make it easier to change providers without losing personal records.', impactType: 'Opportunity',
    source: 'Policy Reading List · sample', title: 'A consultation asks how people should move their health data between providers',
    summary: 'A manually selected sample note summarises a consultation on data portability. The central trade-off is interoperability without weakening consent or security.',
  },
  {
    date: '2026-11-24', time: '11:25:00.000Z', tier: 'mainstream', genre: 'Geopolitics', obscurity: 3, insight: 8,
    scoreReason: 'The new aid route changes the logistics picture, while the security guarantees remain unresolved.',
    impactLine: 'Reliable access can affect food availability and prices in nearby communities.', impactType: 'Risk',
    source: 'Global Wire · sample', title: 'Aid agencies begin a trial convoy route after a week of talks',
    summary: 'A sample mainstream update says a limited route has opened for monitored deliveries. Organisations caution that one successful convoy does not establish regular access.',
  },
  {
    date: '2026-11-24', time: '12:15:00.000Z', tier: 'mainstream', genre: 'Markets', obscurity: 3, insight: 7,
    scoreReason: 'A stronger currency is lowering some import costs while weighing on export margins.',
    impactLine: 'Exchange-rate changes can affect travel budgets, imported food, and the price of electronics.', impactType: 'Money',
    source: 'Market Desk · sample', title: 'Currency gains push import costs lower for a second session',
    summary: 'A sample market note follows a broad currency move and its uneven effects on importers and exporters. Traders are waiting for new inflation data.',
  },

  {
    date: '2026-11-23', time: '07:55:00.000Z', tier: 'deep_cut', genre: 'Oddities', obscurity: 9, insight: 8,
    scoreReason: 'A strange collection becomes useful because every object has a date, a route, and a short explanation.',
    impactLine: 'Small local museums can preserve practical knowledge that would otherwise disappear with the object.', impactType: 'Curiosity',
    source: 'Museum of Everyday Life · sample', title: 'A museum is cataloguing the keys people carried but could never identify',
    summary: 'A sample collection invites residents to donate unidentified keys and describe where they came from. The catalogue is turning into a map of vanished workplaces and shared housing.',
  },
  {
    date: '2026-11-23', time: '08:40:00.000Z', tier: 'deep_cut', genre: 'History and Culture', obscurity: 8, insight: 9,
    scoreReason: 'The pattern appears only when public notices are compared with private family letters.',
    impactLine: 'Cross-reading ordinary records can restore voices missing from formal accounts of migration.', impactType: 'Knowledge',
    source: 'Migration Archive Notes · sample', title: 'Handwritten lodging cards reveal a second map of early rail migration',
    summary: 'A fictional archival project combines hotel registers, letters, and railway notices. The documents show short stopovers that official passenger records did not capture.',
  },
  {
    date: '2026-11-23', time: '09:25:00.000Z', tier: 'deep_cut', genre: 'E-commerce', obscurity: 8, insight: 8,
    scoreReason: 'Product descriptions are being compared with repair outcomes, not just click-through rates.',
    impactLine: 'More accurate listings can reduce wasted purchases and avoidable returns.', impactType: 'Money',
    source: 'Circular Commerce Review · sample', title: 'Repair shops are feeding durability notes back into online product listings',
    summary: 'A sample marketplace pilot adds anonymised repair-shop observations to product pages. Retailers hope the extra detail will help buyers choose items that last.',
  },
  {
    date: '2026-11-23', time: '10:15:00.000Z', tier: 'deep_cut', genre: 'Health', obscurity: 8, insight: 8,
    scoreReason: 'The intervention targets the weeks after discharge, when many patients fall between services.',
    impactLine: 'Better handovers can prevent avoidable readmissions and reduce the stress of navigating care alone.', impactType: 'Opportunity',
    source: 'Care Transitions Review · sample', title: 'Community pharmacists are joining hospital discharge calls for older patients',
    summary: 'A fictional pilot brings a local pharmacist into post-discharge check-ins. The evaluation tracks medicine confusion, missed appointments, and unplanned returns to hospital.',
  },
  {
    date: '2026-11-23', time: '11:30:00.000Z', tier: 'mainstream', genre: 'Geopolitics', obscurity: 3, insight: 8,
    scoreReason: 'The vote sets a direction, but the implementation schedule will determine the economic effect.',
    impactLine: 'New industrial rules can reshape investment decisions and the cost of imported components.', impactType: 'Opportunity',
    source: 'Global Wire · sample', title: 'Parliament approves a phased clean-industry investment package',
    summary: 'A sample mainstream report says lawmakers have approved incentives tied to domestic production and emissions targets. Firms are seeking detail on eligibility and timing.',
  },
  {
    date: '2026-11-23', time: '12:20:00.000Z', tier: 'mainstream', genre: 'Markets', obscurity: 4, insight: 7,
    scoreReason: 'The move reflects a change in expected shipping costs rather than a broad shift in demand.',
    impactLine: 'Fuel and freight costs can filter into food and household goods over several weeks.', impactType: 'Money',
    source: 'Market Desk · sample', title: 'Energy contracts rise as insurers reprice a busy shipping lane',
    summary: 'A sample market brief connects a jump in marine insurance premiums with higher near-term energy contracts. Analysts are waiting to see if carriers change routes.',
  },

  {
    date: '2026-11-22', time: '07:45:00.000Z', tier: 'deep_cut', genre: 'Space', obscurity: 8, insight: 9,
    scoreReason: 'The mission is testing a navigation method that uses a planet’s gravity without a full engine burn.',
    impactLine: 'More flexible trajectories could lower fuel needs for long-distance robotic missions.', impactType: 'Knowledge',
    source: 'Deep Space Navigation Lab · sample', title: 'A small probe is rehearsing a low-energy route past two moons',
    summary: 'A fictional mission team uses radio timing and a sequence of gravity assists to test a fuel-saving route. The navigation data will inform later deep-space planning.',
  },
  {
    date: '2026-11-22', time: '08:30:00.000Z', tier: 'deep_cut', genre: 'Science', obscurity: 8, insight: 9,
    scoreReason: 'The team is using tree rings to date underground water pulses that were invisible to modern gauges.',
    impactLine: 'Longer hydrology records can improve drought planning beyond the short span of instrument data.', impactType: 'Knowledge',
    source: 'Hydrology Methods · sample', title: 'Tree rings are tracing aquifer recharge decades before monitoring began',
    summary: 'A sample research note combines isotope readings from old trees with well records. The reconstruction suggests recharge has always varied more than recent gauges show.',
  },
  {
    date: '2026-11-22', time: '09:20:00.000Z', tier: 'deep_cut', genre: 'Nature and Biology', obscurity: 8, insight: 8,
    scoreReason: 'The finding links soil fungi to how quickly newly planted forests recover after dry summers.',
    impactLine: 'Nurseries could select seedlings that establish with less irrigation in water-stressed regions.', impactType: 'Opportunity',
    source: 'Forest Recovery Journal · sample', title: 'Soil fungi are helping young trees survive their first hot summer',
    summary: 'A fictional restoration study compares seedling survival across plots with different fungal communities. The strongest effect appears during the first months after planting.',
  },
  {
    date: '2026-11-22', time: '10:10:00.000Z', tier: 'deep_cut', genre: 'Law and Policy', obscurity: 7, insight: 7,
    scoreReason: 'The proposal turns a broad right to repair into a testable rule about parts, tools, and manuals.',
    impactLine: 'Access to affordable parts can extend the life of appliances and lower replacement costs.', impactType: 'Money',
    source: 'Consumer Policy Monitor · sample', title: 'A right-to-repair draft would require spare-parts pricing to be published',
    summary: 'A sample policy explainer describes a draft rule covering parts availability and repair documentation. Manufacturers argue that safety and intellectual property need clear limits.',
  },
  {
    date: '2026-11-22', time: '11:25:00.000Z', tier: 'mainstream', genre: 'Geopolitics', obscurity: 3, insight: 7,
    scoreReason: 'The talks address a long-running dispute, but no timetable for binding commitments has been set.',
    impactLine: 'Reduced uncertainty can support trade, though border communities will watch enforcement closely.', impactType: 'Risk',
    source: 'Global Wire · sample', title: 'Border officials agree to resume weekly technical meetings',
    summary: 'A sample mainstream brief says officials will restart a regular meeting after months of intermittent contact. The agenda covers crossings, customs, and incident reporting.',
  },
  {
    date: '2026-11-22', time: '12:10:00.000Z', tier: 'mainstream', genre: 'Markets', obscurity: 3, insight: 7,
    scoreReason: 'A modest revision to the jobs outlook changed rate expectations more than the headline index.',
    impactLine: 'Rate expectations influence savings returns, mortgage pricing, and business finance.', impactType: 'Money',
    source: 'Market Desk · sample', title: 'Government bonds rally after hiring data cools slightly',
    summary: 'A sample market update says bond yields fell after a softer employment report. Investors remain divided on whether the change is temporary.',
  },

  {
    date: '2026-11-21', time: '07:50:00.000Z', tier: 'deep_cut', genre: 'Tech and AI', obscurity: 8, insight: 9,
    scoreReason: 'The prototype keeps its safety checks local, reducing the amount of sensitive context sent to a server.',
    impactLine: 'Private on-device tools could make automation more usable for personal and health records.', impactType: 'Opportunity',
    source: 'Applied Computing Notes · sample', title: 'A personal AI assistant is learning to forget temporary context on schedule',
    summary: 'A fictional prototype uses short-lived memory windows and a visible deletion log. Its designers are testing whether people can understand what the system retains.',
  },
  {
    date: '2026-11-21', time: '08:35:00.000Z', tier: 'deep_cut', genre: 'Oddities', obscurity: 9, insight: 8,
    scoreReason: null,
    impactLine: null,
    impactType: 'Curiosity',
    source: 'Local Museum Notes · sample', title: 'A town’s collection of misdelivered postcards keeps finding its senders',
    summary: 'A sample museum project reunites old postcards with families using the details on their envelopes. Some cards travelled farther than their original writers ever did.',
  },
  {
    date: '2026-11-21', time: '09:20:00.000Z', tier: 'deep_cut', genre: 'History and Culture', obscurity: 9, insight: 8,
    scoreReason: 'The mural’s repair layers show how a neighbourhood changed its symbols without removing the old ones.',
    impactLine: 'Conservation choices can preserve disagreement as well as a polished official history.', impactType: 'Knowledge',
    source: 'Street Art Archive · sample', title: 'Paint layers under a market mural reveal three generations of local protest',
    summary: 'A sample conservation report documents slogans hidden beneath successive coats of paint. The team is working with residents on how much of the layered history to expose.',
  },
  {
    date: '2026-11-21', time: '10:05:00.000Z', tier: 'manual', genre: 'Science', obscurity: null, insight: null,
    scoreReason: null, impactLine: null, impactType: null, source: null,
    title: 'Unsorted note: a community telescope log needs a source check', summary: null, noUrl: true,
  },
  {
    date: '2026-11-21', time: '11:15:00.000Z', tier: 'mainstream', genre: 'Geopolitics', obscurity: 3, insight: 7,
    scoreReason: 'The announcement is mainly procedural, with the outcome dependent on future verification.',
    impactLine: 'A credible monitoring process can help lower uncertainty for people and businesses near the route.', impactType: 'Risk',
    source: 'Global Wire · sample', title: 'Observers are invited to review a new border incident hotline',
    summary: 'A sample mainstream report describes a hotline intended to route incidents to independent observers. No public case statistics have been released yet.',
  },
  {
    date: '2026-11-21', time: '12:05:00.000Z', tier: 'mainstream', genre: 'Markets', obscurity: 3, insight: 7,
    scoreReason: 'Retail sales were steady overall, but discretionary categories remain uneven.',
    impactLine: 'Spending trends can foreshadow changes in hiring and household confidence.', impactType: 'Money',
    source: 'Market Desk · sample', title: 'Retail shares diverge as shoppers favour essentials over home goods',
    summary: 'A sample market close notes steady total sales alongside weaker demand for furniture and electronics. Retailers are adjusting inventory before the holiday period.',
  },
]

/** @param {string} value */
function slugify(value) {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/** @type {ArticleView[]} */
export const articles = seeds.map((seed, index) => ({
  tier: seed.tier,
  genre: seed.genre,
  obscurity: seed.obscurity,
  insight: seed.insight,
  scoreReason: seed.scoreReason,
  impactLine: seed.impactLine,
  impactType: seed.impactType,
  publishedAt: seed.date ? `${seed.date}T${seed.time ?? `${String(8 + (index % 8)).padStart(2, '0')}:00:00.000Z`}` : null,
  source: seed.source,
  url: seed.noUrl ? null : `https://signal-fixtures.invalid/${slugify(seed.title)}`,
  title: seed.title,
  summary: seed.summary,
}))
