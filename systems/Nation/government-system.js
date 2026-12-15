/**
 * Government System - Government Types, Hints, and Mechanics
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 *
 * Updated with:
 * - 3 bonuses, 2 penalties per government (evenly distributed)
 * - Pollution/Disease/Crime modifiers (positive reduces, negative increases)
 * - Military unit efficiency (Ground=land units, Air, Sea) - Junta has all 3
 * - Turret damage (missiles + nukes combined) - only Junta has this
 * - Research cost modifiers (affects cost, not time)
 * - Land/Infra/Tech/Improvement/Military upkeep modifiers
 * - ALL effects thematically matched to government type
 */

class GovernmentSystem {
    constructor() {
        this.governments = {};
        this.demandTimers = new Map();
        this.initializeGovernments();
    }

    initializeGovernments() {
        this.governments = {

            // 1. LIBERAL DEMOCRACY
            // Open markets, innovation culture, strong civil society.
            // Bonus: GDP (free market), happiness (freedom), research cost (open universities).
            // Penalty: Military strength (slow to mobilize), military upkeep (soldiers demand pay/rights).
            liberalDemocracy: {
                id: 'liberalDemocracy',
                name: 'Liberal Democracy',
                fullName: 'Liberal Democratic Republic',
                icon: '🗳️',
                image: 'assets/images/Government/liberal-democracy.png',
                description: 'A system governed by elected representatives with strong emphasis on individual rights, free markets, and constitutional limits. Citizens enjoy extensive civil liberties.',
                history: 'Evolved from Enlightenment ideals with protections for minority rights.',

                bonuses: {
                    gdp: 0.10,              // +10% GDP — free markets generate wealth
                    happiness: 0.12,        // +12% happiness — citizens have rights and voice
                    researchCost: 0.10      // -10% research cost — open universities and academic freedom
                },
                penalties: {
                    militaryStrength: 0.90, // -10% military strength — slow democratic consensus to mobilize
                    militaryUpkeep: 0.10    // +10% military upkeep — soldiers have rights, unions, pay demands
                },

                policies: { economic: 'Capitalist', military: 'Defensive', social: 'Progressive', environmental: 'Moderate', foreign: 'Diplomatic' },
                hints: [
                    'Trade flows freely through open markets, creating widespread prosperity',
                    'Minorities sleep peacefully knowing their rights are protected',
                    'Foreign dignitaries admire our reputation for fairness',
                    'Inventors flock here, knowing their ideas can flourish',
                    'The people thrive when freedom rings'
                ],
                hintThemes: ['freedom', 'free markets', 'minority rights', 'reputation', 'innovation']
            },

            // 2. CONSTITUTIONAL MONARCHY
            // Stable crown, aristocratic land management, long traditions.
            // Bonus: Happiness (national pride), land upkeep (noble estates maintain land cheaply), infra upkeep (noble families maintain roads/keeps).
            // Penalty: GDP (aristocratic rent-seeking overhead), crime (traditional bureaucracy is corrupt/slow).
            constitutionalMonarchy: {
                id: 'constitutionalMonarchy',
                name: 'Constitutional Monarchy',
                fullName: 'Constitutional Monarchy',
                icon: '👑',
                image: 'assets/images/Government/constitutional-monarchy.png',
                description: 'A balanced system where a hereditary monarch serves within a constitutional framework. Power is shared between crown and parliament.',
                history: 'A compromise between royal authority and popular representation.',

                bonuses: {
                    happiness: 0.10,        // +10% happiness — royal pageantry and national pride
                    landUpkeep: 0.10,       // -10% land upkeep — noble estates maintain land at their own cost
                    infraUpkeep: 0.08       // -8% infra upkeep — feudal lords maintain local roads and keeps
                },
                penalties: {
                    gdp: 0.92,              // -8% GDP — aristocratic rent-seeking and overhead drag the economy
                    crime: 0.08             // +8% crime — traditional bureaucracy is slow and riddled with patronage
                },

                policies: { economic: 'Mixed', military: 'Balanced', social: 'Traditional', environmental: 'Conservationist', foreign: 'Traditional' },
                hints: [
                    'Centuries of tradition bind the nation together like golden chains',
                    'The crown represents unity across generations',
                    'Balance between old wisdom and new ideas creates steady progress',
                    'Citizens take pride in their heritage while embracing reforms',
                    'Foreign alliances are stable when backed by the throne'
                ],
                hintThemes: ['tradition', 'unity', 'balance', 'heritage', 'stability']
            },

            // 3. COMMUNIST STATE
            // State industry, collective military, heavy industrial focus.
            // Bonus: GDP (state mobilization of labor), military upkeep reduction (state pays soldiers' needs directly), improvementCost (state construction is cheap en masse).
            // Penalty: Happiness (oppression and lack of freedom), pollution (heavy industry with no regulation).
            communistState: {
                id: 'communistState',
                name: 'Communist State',
                fullName: 'Communist Peoples Republic',
                icon: '⚒️',
                image: 'assets/images/Government/communist-state.png',
                description: 'State controls economic production through central planning. The government owns major industries and directs resources toward collective goals.',
                history: 'Founded on revolutionary ideology seeking to eliminate class distinctions.',

                bonuses: {
                    gdp: 0.10,              // +10% GDP — state can fully mobilize productive capacity
                    militaryUpkeep: 0.10,   // -10% military upkeep — state provides food/housing directly, no market wages
                    improvementCost: 0.10   // -10% improvement cost — state construction uses conscript labor
                },
                penalties: {
                    happiness: 0.85,        // -15% happiness — surveillance, oppression, lack of personal freedom
                    pollution: 0.10         // +10% pollution — heavy industry with no environmental regulation
                },

                policies: { economic: 'Planned', military: 'Militaristic', social: 'Collectivist', environmental: 'Industrial', foreign: 'Isolationist' },
                hints: [
                    'The collective machine produces more than any private enterprise',
                    'Class distinctions dissolved - from each according to ability',
                    'The state provides for all from cradle to grave',
                    'Dissenters are quickly educated in the correct path',
                    'Industry grows under central direction, unfettered by chaos'
                ],
                hintThemes: ['collective', 'industrial', 'equality', 'central planning', 'state control']
            },

            // 4. THEOCRATIC REPUBLIC
            // Faith-driven governance, spiritual community, religious resistance to secular science.
            // Bonus: Happiness (spiritual purpose), disease reduction (faith healing / community care), land cost reduction (holy land expansion).
            // Penalty: TechCost (religious scholars resist secular knowledge), military strength (pacifist doctrine limits war readiness).
            theocraticRepublic: {
                id: 'theocraticRepublic',
                name: 'Theocratic Republic',
                fullName: 'Theocratic Republic',
                icon: '🕌',
                image: 'assets/images/Government/theocratic-republic.png',
                description: 'Religious principles and clerical authority influence governance. Divine law serves as the foundation for civil law.',
                history: 'Emerged from fusion of religious doctrine with modern republican structures.',

                bonuses: {
                    happiness: 0.12,        // +12% happiness — spiritual purpose unites and fulfills citizens
                    disease: 0.08,          // -8% disease — faith communities provide mutual care and hygiene rituals
                    landCost: 0.10          // -10% land cost — holy expansion is a divine mandate, clerics negotiate territory cheaply
                },
                penalties: {
                    techCost: 0.10,         // +10% tech cost — religious scholars resist secular science and innovation
                    militaryStrength: 0.90  // -10% military strength — pacifist doctrine and conscientious objectors reduce effectiveness
                },

                policies: { economic: 'Mixed', military: 'Devotional', social: 'Conservative', environmental: 'Traditional', foreign: 'Guarded' },
                hints: [
                    'Faith guides every decision, from foreign policy to economic matters',
                    'The people find purpose beyond material pursuits, united by sacred bonds',
                    'Soldiers fight with divine conviction, their morale unshakeable',
                    'Traditional family structures flourish, bringing demographic strength',
                    'Clerical scholars ensure wisdom permeates governance'
                ],
                hintThemes: ['faith', 'divine', 'tradition', 'morale', 'unity']
            },

            // 5. MILITARY JUNTA
            // All three military branch efficiencies — this is the ONLY government that gets all 3.
            // Penalty: Happiness (oppression), military upkeep (massive standing military is expensive).
            militaryJunta: {
                id: 'militaryJunta',
                name: 'Military Junta',
                fullName: 'Armed Forces Provisional Government',
                icon: '🎖️',
                image: 'assets/images/Government/military-junta.png',
                description: 'System ruled by military officers prioritizing national defense and order. Security and discipline define all aspects of society.',
                history: 'Often established during crises when civilian institutions have failed.',

                bonuses: {
                    militaryGroundEfficiency: 0.15, // +15% ground unit efficiency — army runs the country, soldiers are top tier
                    militaryAirEfficiency: 0.12,    // +12% air unit efficiency — air force gets priority funding
                    militarySeaEfficiency: 0.10     // +10% sea unit efficiency — navy under direct officer command
                },
                penalties: {
                    happiness: 0.85,                // -15% happiness — civilian life subordinated to military discipline
                    militaryUpkeep: 0.12            // +12% military upkeep — massive standing military at peak readiness costs more
                },

                policies: { economic: 'State-Controlled', military: 'Militaristic', social: 'Authoritarian', environmental: 'Utilitarian', foreign: 'Confrontational' },
                hints: [
                    'The armed forces stand ready, discipline ironclad and reflexes razor-sharp',
                    'Order is maintained through decisive action - crime yields to armored patrols',
                    'The generals speak with one voice, eliminating democratic debate',
                    'Every citizen knows their place and fulfills their duty to the state',
                    'Border defenses are impenetrable, no enemy would dare test our resolve'
                ],
                hintThemes: ['military', 'discipline', 'order', 'defense', 'authority']
            },

            // 6. CORPORATIST STATE
            // Corporate efficiency, organized guilds, infrastructure deals through industry.
            // Bonus: GDP (corporate productivity), improvement cost reduction (guilds build cheaper through organized labor), military upkeep reduction (defense contractors absorb costs).
            // Penalty: Crime (monopolies and corporate corruption), infra cost (bureaucratic procurement contracts are expensive to build new).
            corporatistState: {
                id: 'corporatistState',
                name: 'Corporatist State',
                fullName: 'National Corporatist Republic',
                icon: '🏭',
                image: 'assets/images/Government/corporatist-state.png',
                description: 'Society organized into professional corporations representing different economic sectors. The state mediates between corporate interests.',
                history: 'Developed as a third way between liberal capitalism and revolutionary socialism.',

                bonuses: {
                    gdp: 0.10,              // +10% GDP — organized corporate production is highly efficient
                    improvementCost: 0.10,  // -10% improvement cost — guilds and trade associations build cheaply
                    militaryUpkeep: 0.08    // -8% military upkeep — defense corporations absorb some costs for contracts
                },
                penalties: {
                    crime: 0.10,            // +10% crime — monopolies, corruption, and corporate racketeering
                    infraCost: 0.10         // +10% infra cost — procurement contracts are overpriced, bureaucratic bidding process
                },

                policies: { economic: 'Corporatist', military: 'Pragmatic', social: 'Cooperative', environmental: 'Industrial', foreign: 'Nationalist' },
                hints: [
                    'Workers and owners collaborate rather than conflict, maximizing output',
                    'Professional guilds ensure quality standards across industries',
                    'The national economy functions as one coordinated organism',
                    'Economic planning eliminates waste while preserving market incentives',
                    'Trade flows efficiently when corporations represent organized national interests'
                ],
                hintThemes: ['cooperation', 'corporations', 'guilds', 'coordination', 'efficiency']
            },

            // 7. DIRECT DEMOCRACY
            // Citizens involved in every decision, transparent governance, slow on defense.
            // Bonus: Happiness (genuine voice), land upkeep reduction (community-managed commons), research cost reduction (open knowledge sharing).
            // Penalty: Military strength (every war requires a popular vote, slow mobilization), tech cost (committees slow large projects).
            directDemocracy: {
                id: 'directDemocracy',
                name: 'Direct Democracy',
                fullName: 'Participatory Democracy',
                icon: '📜',
                image: 'assets/images/Government/direct-democracy.png',
                description: 'Citizens vote directly on legislation rather than through representatives. All eligible citizens participate in governmental decisions.',
                history: 'An ancient form revived in modern times through technology.',

                bonuses: {
                    happiness: 0.12,        // +12% happiness — citizens have direct voice in every decision
                    landUpkeep: 0.08,       // -8% land upkeep — community-maintained commons reduce government cost
                    researchCost: 0.08      // -8% research cost — open knowledge sharing culture and citizen science
                },
                penalties: {
                    militaryStrength: 0.90, // -10% military strength — every military action requires popular debate and vote
                    techCost: 0.10          // +10% tech cost — committee approval slows large technology projects
                },

                policies: { economic: 'Mixed', military: 'Democratic', social: 'Progressive', environmental: 'Adaptive', foreign: 'Pacifist' },
                hints: [
                    'The people themselves decide their fate, not distant representatives',
                    'Every voice matters in the great assembly - from farmer to merchant',
                    'Policies reflect genuine popular will, not special interest manipulation',
                    'Transparency reigns - citizens see all and know all',
                    'Innovations bloom when ordinary people contribute ideas'
                ],
                hintThemes: ['participation', 'assembly', 'transparency', 'voice', 'innovation']
            },

            // 8. TECHNOCRACY
            // Science-driven state, expert administration, optimized infrastructure.
            // Bonus: Tech cost reduction (scientists directly guide research), research cost reduction (academic institutions fully funded), infra upkeep reduction (engineers optimize systems).
            // Penalty: Happiness (cold impersonal meritocracy alienates citizens), crime (social engineering creates underground resentment).
            technocracy: {
                id: 'technocracy',
                name: 'Technocracy',
                fullName: 'Technocratic Republic',
                icon: '🔬',
                image: 'assets/images/Government/technocracy.png',
                description: 'Scientists, engineers, and experts govern based on technical knowledge. Decisions are made through data analysis rather than political consideration.',
                history: 'Proposed by scientists who believed complex modern society required expert management.',

                bonuses: {
                    techCost: 0.15,         // -15% tech cost — scientists and engineers run the government, they know exactly how to advance
                    researchCost: 0.12,     // -12% research cost — fully funded academic institutions with no bureaucratic waste
                    infraUpkeep: 0.10       // -10% infra upkeep — engineers maintain and optimize systems at peak efficiency
                },
                penalties: {
                    happiness: 0.90,        // -10% happiness — cold meritocracy ignores human emotional needs
                    crime: 0.08             // +8% crime — algorithmic social control breeds underground resentment
                },

                policies: { economic: 'Planned', military: 'Technical', social: 'Meritocratic', environmental: 'Scientific', foreign: 'Pragmatic' },
                hints: [
                    'Climate models predict harvest yields with precision',
                    'Expert committees analyze every policy through rigorous methodology',
                    'Infrastructure projects engineered for maximum efficiency',
                    'Technology advances rapidly when scientists hold the reins',
                    'Bureaucrats measure everything - nothing left to chance'
                ],
                hintThemes: ['expertise', 'science', 'efficiency', 'precision', 'data']
            },

            // 9. FEDERAL REPUBLIC
            // Distributed power, local innovation, balanced expansion.
            // Bonus: Land cost reduction (states compete to attract settlers, lowering land prices), tech cost reduction (state-level research institutions share federally), happiness (subsidiarity means government is responsive).
            // Penalty: Military strength (distributed command structure is slower to coordinate), military upkeep increase (duplicate state and federal military structures).
            federalRepublic: {
                id: 'federalRepublic',
                name: 'Federal Republic',
                fullName: 'Federal Democratic Republic',
                icon: '⚖️',
                image: 'assets/images/Government/federal-republic.png',
                description: 'Power divided between national government and constituent states. Multiple levels share authority across geographic and functional lines.',
                history: 'Evolved from attempts to balance local autonomy with national unity.',

                bonuses: {
                    happiness: 0.10,        // +10% happiness — subsidiarity means local government actually responds to citizens
                    landCost: 0.08,         // -8% land cost — states compete to attract settlers, reducing land acquisition costs
                    techCost: 0.08          // -8% tech cost — state universities and federal institutions share research freely
                },
                penalties: {
                    militaryStrength: 0.90, // -10% military strength — distributed command structure is slow to coordinate
                    militaryUpkeep: 0.08    // +8% military upkeep — duplicate state militias and federal forces both need funding
                },

                policies: { economic: 'Federal', military: 'Distributed', social: 'Pluralistic', environmental: 'Regional', foreign: 'Cooperative' },
                hints: [
                    'States experiment with policies, discovering what works before national adoption',
                    'Local leaders understand regional needs that distant bureaucrats could never grasp',
                    'Power shared is power limited - no single authority can tyrannize the people',
                    'Regional diversity strengthens the whole, like muscles working in concert',
                    'Crises are contained locally before spreading across the nation'
                ],
                hintThemes: ['federalism', 'subsidiarity', 'diversity', 'local', 'resilience']
            },

            // 10. SINGLE-PARTY STATE
            // Total party control, mass mobilization, ideological industry.
            // Bonus: GDP (forced mobilization of all labor), improvement cost reduction (party commands cheap construction), military upkeep reduction (party controls soldier pay/rations).
            // Penalty: Happiness (surveillance and party control over daily life), pollution (ideological production quotas ignore environmental costs).
            singlePartyState: {
                id: 'singlePartyState',
                name: 'Single-Party State',
                fullName: 'Socialist Peoples Republic',
                icon: '🏴',
                image: 'assets/images/Government/single-party-state.png',
                description: 'A single political party holds absolute authority. Other parties are either banned or ceremonial. The party directs all aspects of governance.',
                history: 'Emerged from revolutionary movements that consolidated power for social transformation.',

                bonuses: {
                    gdp: 0.10,              // +10% GDP — total labor mobilization and no political gridlock
                    improvementCost: 0.08,  // -8% improvement cost — party commands cheap labor for construction
                    militaryUpkeep: 0.08    // -8% military upkeep — party controls soldier rations and housing directly
                },
                penalties: {
                    happiness: 0.90,        // -10% happiness — surveillance state and party control over daily life
                    pollution: 0.10         // +10% pollution — production quotas override environmental concerns
                },

                policies: { economic: 'Planned', military: 'Mass', social: 'Collectivist', environmental: 'Utilitarian', foreign: 'Ideological' },
                hints: [
                    'The party directs all resources toward common goals with singular purpose',
                    'Long-term Five-Year Plans build infrastructure others cannot imagine',
                    'Mass movements mobilize millions for construction and defense',
                    'Policy implementation faces no obstruction from partisan gridlock',
                    'The people united behind a shared vision of national destiny'
                ],
                hintThemes: ['party', 'planning', 'mobilization', 'unity', 'ideology']
            },

            // 11. ANARCHO-COMMUNISM
            // No state, voluntary cooperation, no standing army, community land.
            // Bonus: Happiness (genuine freedom), land upkeep reduction (community commons need no bureaucracy), crime reduction (mutual aid removes root causes of crime).
            // Penalty: Military strength (militia-only defense, no professional army), military upkeep increase (disorganized volunteer forces are inefficient).
            anarchoCommunism: {
                id: 'anarchoCommunism',
                name: 'Anarcho-Communism',
                fullName: 'Libertarian Socialist Confederation',
                icon: '🌐',
                image: 'assets/images/Government/anarcho-communism.png',
                description: 'A system without centralized state authority. Communities organize through voluntary association and collective ownership. Governance emerges from the bottom up.',
                history: 'A radical experiment in stateless society, where communities coordinate directly without hierarchical government.',

                bonuses: {
                    happiness: 0.14,        // +14% happiness — genuine freedom and no authoritarian oversight
                    landUpkeep: 0.10,       // -10% land upkeep — community commons maintained collectively at no government cost
                    crime: 0.08             // -8% crime — mutual aid networks eliminate poverty, the root cause of most crime
                },
                penalties: {
                    militaryStrength: 0.85, // -15% military strength — no professional standing army, militia-only defense
                    militaryUpkeep: 0.15    // +15% military upkeep — disorganized volunteer forces are costly and inefficient
                },

                policies: { economic: 'Collectivist', military: 'Militia', social: 'Libertarian', environmental: 'Ecosocialist', foreign: 'Non-Interventionist' },
                hints: [
                    'Communities govern themselves without distant rulers telling them how to live',
                    'Voluntary cooperation produces results that coercion never could match',
                    'Innovation flourishes when creators keep the full fruits of their labor',
                    'Neighbors help neighbors, building trust stronger than any police force',
                    'No army can conquer a people who refuse to be ruled'
                ],
                hintThemes: ['voluntary', 'community', 'freedom', 'cooperation', 'self-governance']
            },

            // 12. ABSOLUTE MONARCHY
            // Single sovereign commands armies, decrees expansion, extracts wealth through taxation.
            // Bonus: Ground military efficiency (royal armies are loyal to the crown), land cost reduction (monarch can seize/decree territory at will), improvement cost reduction (royal decree bypasses procurement).
            // Penalty: Happiness (subjects have no rights), infra upkeep increase (bloated royal court requires expensive maintenance of palaces and roads).
            absoluteMonarchy: {
                id: 'absoluteMonarchy',
                name: 'Absolute Monarchy',
                fullName: 'Divine Right Monarchy',
                icon: '♛',
                image: 'assets/images/Government/absolute-monarchy.png',
                description: 'A single sovereign holds unlimited power, ruling by divine right. The monarch\'s word is law, with no constitutional constraints.',
                history: 'The oldest form of centralized government, where rulers claimed authority from the divine.',

                bonuses: {
                    militaryGroundEfficiency: 0.10, // +10% ground unit efficiency — royal armies fight for personal loyalty to the sovereign
                    landCost: 0.10,                 // -10% land cost — monarch can annex and decree territory by royal mandate
                    improvementCost: 0.10           // -10% improvement cost — royal decrees bypass normal procurement bureaucracy
                },
                penalties: {
                    happiness: 0.88,                // -12% happiness — subjects have no rights, opposition is crushed
                    infraUpkeep: 0.12               // +12% infra upkeep — bloated royal court, palace maintenance, and noble privileges are expensive
                },

                policies: { economic: 'Mercantilist', military: 'Royal', social: 'Hierarchical', environmental: 'Utilitarian', foreign: 'Imperialist' },
                hints: [
                    'The monarch\'s decree flies faster than democratic debates ever could',
                    'All bow before the throne - nobles, merchants, and peasants alike',
                    'The crown pursues national greatness without paralysis from elected bodies',
                    'Tradition and hierarchy provide order when commoners cannot govern themselves',
                    'An iron will commands the nation, unyielding to popular whims'
                ],
                hintThemes: ['monarch', 'authority', 'tradition', 'decree', 'hierarchy']
            },

            // 13. MERCHANT REPUBLIC
            // Trade-first plutocracy — merchant guilds run the state, commerce is the highest civic virtue.
            // Bonus: GDP (trade dominance), techCost (merchants fund innovation for edge), landCost (merchants negotiate territory cheaper than diplomats).
            // Penalty: MilitaryStrength (mercenaries less loyal than career soldiers), militaryUpkeep (mercenaries cost more — they demand market rates).
            merchantRepublic: {
                id: 'merchantRepublic',
                name: 'Merchant Republic',
                fullName: 'Free Merchant Republic',
                icon: '🏦',
                image: 'assets/images/Government/merchant-republic.png',
                description: 'A plutocratic trade state where wealthy merchant guilds hold power. Commerce is the highest civic virtue — profit and diplomacy are inseparable.',
                history: 'Perfected by the great trading cities of medieval Europe: Venice, Genoa, and the Hanseatic League.',

                bonuses: {
                    gdp: 0.15,              // +15% GDP — trade networks and merchant expertise generate massive income
                    techCost: 0.10,         // -10% tech cost — merchants fund innovation for competitive advantage
                    landCost: 0.08          // -8% land cost — merchants negotiate territory deals better than any diplomat
                },
                penalties: {
                    militaryStrength: 0.88, // -12% military strength — mercenary soldiers are less loyal than career ones
                    militaryUpkeep: 0.12    // +12% military upkeep — mercenaries demand market-rate wages, they won't fight for free
                },

                policies: { economic: 'Mercantile', military: 'Mercenary', social: 'Meritocratic', environmental: 'Pragmatic', foreign: 'Diplomatic' },
                hints: [
                    'Every alliance is a trade deal, every war a business calculation',
                    'The ledger never lies — prosperity follows the merchant who masters it',
                    'Our ambassadors carry gold where others carry threats',
                    'Technology is the sharpest competitive advantage money can buy',
                    'Even enemies will negotiate when profit is on the table'
                ],
                hintThemes: ['trade', 'commerce', 'profit', 'diplomacy', 'merchants']
            },

            // 14. GERONTOCRACY
            // Elder rule — wisdom and institutional memory, deep resistance to change and growth.
            // Bonus: MilitaryMorale (veterans command, soldiers respect real experience), landUpkeep (elders maintain what exists), infraUpkeep (careful stewardship culture).
            // Penalty: TechCost (elders resist disruptive tech, need generational approval), GDP (risk-averse policy blocks growth investment).
            gerontocracy: {
                id: 'gerontocracy',
                name: 'Gerontocracy',
                fullName: 'Council of Elders',
                icon: '👴',
                image: 'assets/images/Government/gerontocracy.png',
                description: 'The oldest and most experienced citizens hold supreme authority. Wisdom, institutional memory, and tradition guide every decision over innovation and growth.',
                history: 'Found in tribal societies worldwide and formalized in ancient Sparta\'s Gerousia, where only men over sixty could hold the highest power.',

                bonuses: {
                    militaryMorale: 0.10,   // +10% military morale — veterans command, soldiers respect leaders with real battlefield experience
                    landUpkeep: 0.10,       // -10% land upkeep — elders favor careful stewardship of existing land over expansion
                    infraUpkeep: 0.08       // -8% infra upkeep — maintenance culture runs deep — fix what you have before building anew
                },
                penalties: {
                    techCost: 0.15,         // +15% tech cost — elders actively resist disruptive technology, generational approval is required
                    gdp: 0.90               // -10% GDP — risk-averse economic policy avoids the growth investments that generate real wealth
                },

                policies: { economic: 'Conservative', military: 'Veteran', social: 'Traditional', environmental: 'Stewardship', foreign: 'Cautious' },
                hints: [
                    'The elders have seen every crisis before — patience is their greatest weapon',
                    'What worked for our grandparents will work for our grandchildren',
                    'A veteran commander who has buried friends fights differently than a boy with a sword',
                    'The land we have is worth more than the land we might gain',
                    'New ideas are tested against centuries of wisdom before they are adopted'
                ],
                hintThemes: ['wisdom', 'tradition', 'veterans', 'stewardship', 'patience']
            },

            // 15. OLIGARCHY
            // Small elite extracts from the many — insider construction, suppressed technology, private armies.
            // Bonus: GDP (elite focuses entirely on extraction), improvementCost (oligarchs own construction, insider pricing), militaryUpkeep (private armies funded as personal investment).
            // Penalty: Happiness (extreme inequality makes suffering visible), techCost (oligarchs suppress disruptive tech).
            oligarchy: {
                id: 'oligarchy',
                name: 'Oligarchy',
                fullName: 'Ruling Elite Oligarchy',
                icon: '👥',
                image: 'assets/images/Government/oligarchy.png',
                description: 'A small ruling elite controls governance through wealth and family connections. Insider pricing, monopoly control, and suppression of competition keep them in power.',
                history: 'The natural endpoint of unregulated power consolidation — found throughout history wherever wealth concentration goes unchecked.',

                bonuses: {
                    gdp: 0.10,              // +10% GDP — elite class is laser-focused on maximizing economic extraction
                    improvementCost: 0.12,  // -12% improvement cost — oligarchs own the construction industry, insider pricing on everything
                    militaryUpkeep: 0.08    // -8% military upkeep — oligarchs fund private security forces as personal investment, not state expense
                },
                penalties: {
                    happiness: 0.82,        // -18% happiness — extreme inequality is impossible to hide when the many suffer for the very few
                    techCost: 0.12          // +12% tech cost — oligarchs actively suppress technology that threatens their monopolies
                },

                policies: { economic: 'Extractive', military: 'Private', social: 'Stratified', environmental: 'Exploitative', foreign: 'Self-Interested' },
                hints: [
                    'The rules exist to protect those who made them',
                    'Cheap construction is easy when you own the construction company',
                    'A private army answers only to its patron, not to the state',
                    'Innovation is only welcome when the right people profit from it',
                    'The poor work harder when they have no other choice'
                ],
                hintThemes: ['elite', 'extraction', 'monopoly', 'inequality', 'control']
            },

            // 16. ARISTOCRACY
            // Hereditary noble council — ancient bloodlines govern collectively, land is identity.
            // Bonus: LandCost (noble houses hold land through inheritance, almost free), landUpkeep (estates self-maintaining by noble honor), militaryMorale (knights fight for family honor).
            // Penalty: Happiness (rigid class stratification, serfs have no path up), GDP (noble disdain for trade suppresses commerce).
            aristocracy: {
                id: 'aristocracy',
                name: 'Aristocracy',
                fullName: 'Noble House Council',
                icon: '🎩',
                image: 'assets/images/Government/aristocracy.png',
                description: 'A ruling council of hereditary noble families governs collectively. No single sovereign, no popular vote — ancient bloodlines hold power by right of birth, and land is the foundation of all authority.',
                history: 'The dominant governance model of feudal Europe, where noble houses like the Medici, Habsburgs, and Plantagenets shaped nations through inheritance and alliance.',

                bonuses: {
                    landCost: 0.15,         // -15% land cost — noble houses have held territory for centuries, acquisition through inheritance and alliance costs almost nothing
                    landUpkeep: 0.10,       // -10% land upkeep — hereditary estates are self-maintaining, noble families bear upkeep as a point of family honor
                    militaryMorale: 0.10    // +10% military morale — knights and officers fight for family honor and lineage reputation, not just orders
                },
                penalties: {
                    happiness: 0.88,        // -12% happiness — rigid class stratification leaves serfs and commoners with no path to advancement
                    gdp: 0.90               // -10% GDP — noble contempt for trade and merchants suppresses commercial activity and economic growth
                },

                policies: { economic: 'Feudal', military: 'Chivalric', social: 'Hierarchical', environmental: 'Stewardship', foreign: 'Dynastic' },
                hints: [
                    'Blood and soil — our family has held this land since before memory',
                    'A knight who fights for his house fights harder than any conscript',
                    'The great estates maintain themselves — that is what it means to be noble',
                    'Commerce is for merchants, governance is for those born to it',
                    'Alliance through marriage binds nations more securely than any treaty'
                ],
                hintThemes: ['nobility', 'heritage', 'land', 'honor', 'bloodlines']
            },

            // 17. COLONIAL EMPIRE
            // Extraction state — conquered territories fund the metropole, forced labor builds cheap, garrison costs are brutal.
            // Bonus: GDP (colonial extraction), infraCost (forced labor), militaryStrength (imperial professional military).
            // Penalty: Happiness (occupied populations resist, home morality erodes), landUpkeep (distant garrisons are ruinously expensive).
            colonialEmpire: {
                id: 'colonialEmpire',
                name: 'Colonial Empire',
                fullName: 'Imperial Colonial State',
                icon: '🌍',
                image: 'assets/images/Government/colonial-empire.png',
                description: 'A dominant home state extracts resources and labor from conquered territories. Governance exists to serve the metropole — colonies fund the empire\'s military, infrastructure, and prosperity at their own expense.',
                history: 'The defining political structure of 15th–20th century global powers: Portugal, Spain, Britain, France, and the Netherlands each built extraction empires that reshaped the world.',

                bonuses: {
                    gdp: 0.12,              // +12% GDP — colonial extraction funnels resource wealth from territories directly to the state
                    infraCost: 0.10,        // -10% infra cost — forced and conscript labor makes building infrastructure extremely cheap
                    militaryStrength: 0.08  // +8% military strength — imperial professional military is well-funded and globally battle-hardened
                },
                penalties: {
                    happiness: 0.82,        // -18% happiness — colonized populations resist violently, home population grows morally uneasy
                    landUpkeep: 0.15        // +15% land upkeep — maintaining control over distant territories requires expensive permanent garrisons
                },

                policies: { economic: 'Extractive', military: 'Imperial', social: 'Stratified', environmental: 'Exploitative', foreign: 'Expansionist' },
                hints: [
                    'Every new territory is a new source of wealth flowing home',
                    'The empire\'s roads are built by the hands of those it has conquered',
                    'Our soldiers have fought on every continent — experience is unmatched',
                    'The metropole prospers because the colonies cannot afford to resist',
                    'Distance is the empire\'s greatest enemy — every garrison costs a fortune'
                ],
                hintThemes: ['empire', 'extraction', 'conquest', 'colonies', 'expansion']
            }
        };
    }

    getGovernment(governmentId) {
        return this.governments[governmentId] || null;
    }

    getAllGovernments() {
        return this.governments;
    }

    getGovernmentHints(governmentId, count = 5) {
        var gov = this.getGovernment(governmentId);
        if (!gov) return [];
        var shuffled = [...gov.hints].sort(() => Math.random() - 0.5);
        return shuffled.slice(0, count);
    }

    getHintThemes(governmentId) {
        var gov = this.getGovernment(governmentId);
        return gov ? gov.hintThemes : [];
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = GovernmentSystem;
}

// Create singleton instance for VM sandbox (server rules.js reads window.GovernmentSystem.governments)
if (typeof window !== 'undefined') {
    window.GovernmentSystem = new GovernmentSystem();
}
