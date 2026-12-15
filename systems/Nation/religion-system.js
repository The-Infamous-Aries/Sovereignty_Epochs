/**
 * Religion System - Religion Types, Hints, and Mechanics
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 *
 * Valid server keys used:
 *   Bonuses  : happiness, gdp, populationGrowth, militaryMorale, researchCost,
 *              landUpkeep, landCost, infraUpkeep, infraCost, techCost,
 *              improvementCost, militaryUpkeep
 *   Penalties: happiness, gdp, militaryStrength (via rel.penalties), militaryUpkeep,
 *              techCost, infraCost, researchCost, landCost
 *   (pollution/disease/crime are nationStats deltas handled by NationStatsCalculator)
 *
 * Every bonus/penalty is thematically justified.
 */

class ReligionSystem {
    constructor() {
        this.religions = {};
        this.initializeReligions();
    }

    initializeReligions() {
        this.religions = {

            // 1. ATHEISM
            // Secular rationalism: science investment, efficient godless administration, no holy days.
            // Bonus: GDP (no tithing drain, rational market decisions), researchCost (science is the highest calling), infraUpkeep (secular engineers maintain without ritual overhead).
            // Penalty: militaryMorale (soldiers lack divine purpose/afterlife motivation), happiness (existential void, no spiritual community).
            atheism: {
                id: 'atheism',
                name: 'Atheism',
                fullName: 'Secular Rationalist State',
                icon: '🔬',
                image: 'assets/images/Religion/atheism.png',
                description: 'Philosophy rejecting supernatural claims, emphasizing science, reason, and material progress as the foundation for society.',
                history: 'Modern secular ideology that emerged from Enlightenment rationalism.',

                bonuses: {
                    gdp: 0.10,              // +10% GDP — no religious tithing or holy day productivity loss
                    researchCost: 0.12,     // -12% research cost — science is treated as the highest social calling
                    infraUpkeep: 0.08       // -8% infra upkeep — secular engineers maintain systems without ritual overhead
                },
                penalties: {
                    militaryStrength: 0.92, // -8% military strength — no divine cause, soldiers lack faith-based conviction
                    happiness: 0.92         // -8% happiness — no spiritual community or rituals to find meaning
                },

                practices: { worship: 'None', holyDays: 0, dietary: 'None', dress: 'Secular' },
                hints: [
                    'Science and reason illuminate the path forward, not ancient myths',
                    'Progress comes from questioning everything, including sacred cows',
                    'The state allocates resources efficiently without religious bureaucracy',
                    'Citizens find purpose in material advancement and knowledge',
                    'No divine mandate limits what the nation can achieve'
                ],
                hintThemes: ['reason', 'science', 'secular', 'progress', 'rational']
            },

            // 2. MONOTHEISM (generic Abrahamic)
            // Covenant community, moral law, strong family and welfare networks.
            // Bonus: Happiness (spiritual purpose and community), landUpkeep (parish communities maintain land), populationGrowth (family values and anti-contraception doctrine).
            // Penalty: TechCost (religious scholars slow secular science), researchCost (faith limits some academic freedom).
            monotheism: {
                id: 'monotheism',
                name: 'Monotheism',
                fullName: 'Faith of the One True God',
                icon: '⛪',
                image: 'assets/images/Religion/monotheism.png',
                description: 'Worship of a single, all-powerful deity. Emphasizes moral law, prophetic guidance, and divine covenant with believers.',
                history: 'One of the oldest forms of organized religion, dating to ancient times.',

                bonuses: {
                    happiness: 0.12,        // +12% happiness — divine purpose, moral community, and covenant identity
                    landUpkeep: 0.10,       // -10% land upkeep — parish and congregation communities maintain local land collectively
                    populationGrowth: 0.08  // +8% population growth — strong pro-family doctrine and high birth rates
                },
                penalties: {
                    techCost: 0.08,         // +8% tech cost — religious scholars scrutinize secular science for doctrinal conflict
                    researchCost: 0.08      // +8% research cost — faith-based restrictions limit some areas of academic inquiry
                },

                practices: { worship: 'Congregational', holyDays: 7, dietary: 'Religious', dress: 'Modest' },
                hints: [
                    'One God watches over all, providing divine purpose to every soul',
                    'The faithful obey moral laws that maintain social harmony',
                    'Sacred texts guide leaders toward righteous governance',
                    'Communities unite in shared worship and holy observances',
                    'Soldiers fight with conviction that God wills their victory'
                ],
                hintThemes: ['one god', 'faith', 'morality', 'covenant', 'righteousness']
            },

            // 3. POLYTHEISM
            // Many gods for many aspects of life — art, war, trade, harvest.
            // Bonus: Happiness (cultural variety and festivals), improvementCost (gods of craft bless construction), landCost (gods of territory protect expansion).
            // Penalty: Crime (competing religious sects create faction violence), militaryUpkeep (many temple obligations drain military funds).
            polytheism: {
                id: 'polytheism',
                name: 'Polytheism',
                fullName: 'Pantheon of Divine Beings',
                icon: '🏛️',
                image: 'assets/images/Religion/polytheism.png',
                description: 'Worship of multiple gods and goddesses, each governing different aspects of existence.',
                history: 'The oldest form of religion, practiced by all ancient civilizations.',

                bonuses: {
                    happiness: 0.10,        // +10% happiness — rich festival culture and spiritual outlet for every life aspect
                    improvementCost: 0.08,  // -8% improvement cost — gods of craft and construction are actively propitiated
                    landCost: 0.08          // -8% land cost — territorial gods bless expansion and make acquisition easier
                },
                penalties: {
                    crime: 0.10,            // +10% crime — competing religious sects create faction violence and holy turf wars
                    militaryUpkeep: 0.08    // +8% military upkeep — soldiers must observe rites for many war gods, adding ceremony costs
                },

                practices: { worship: 'Temple', holyDays: 12, dietary: 'Various', dress: 'Ceremonial' },
                hints: [
                    'The pantheon provides guidance for every aspect of life and death',
                    'Priests intercede with specific gods for specific blessings',
                    'Art and architecture flourish under religious patronage',
                    'Different deities serve different citizens, reducing conflict',
                    'The wheel of fortune turns - prosperity follows hardship'
                ],
                hintThemes: ['pantheon', 'gods', 'temples', 'ritual', 'culture']
            },

            // 4. BUDDHISM
            // Inner peace, non-violence, meditative insight.
            // Bonus: Happiness (deep inner peace), militaryMorale (paradoxically — those who accept death fearlessly fight calmly), infraUpkeep (monastic communities maintain roads and bridges).
            // Penalty: MilitaryStrength (pacifist doctrine reduces effective combat), gdp (monks remove productive labor from economy).
            buddhism: {
                id: 'buddhism',
                name: 'Buddhism',
                fullName: 'Path of Enlightened Awakening',
                icon: '🧘',
                image: 'assets/images/Religion/buddhism.png',
                description: 'Philosophy and religious practice centered on Buddha\'s teachings, seeking liberation through enlightenment and ethical living.',
                history: 'Founded 2,500 years ago in ancient India, spreading across Asia.',

                bonuses: {
                    happiness: 0.14,        // +14% happiness — deep inner peace and freedom from desire and anxiety
                    militaryMorale: 0.10,   // +10% military morale — those who accept impermanence of death fight with fearless calm
                    infraUpkeep: 0.08       // -8% infra upkeep — monastic communities maintain roads, bridges, and paths as spiritual duty
                },
                penalties: {
                    militaryStrength: 0.88, // -12% military strength — pacifist first precept severely limits offensive readiness
                    gdp: 0.92               // -8% GDP — large monastic populations remove productive labor from the market economy
                },

                practices: { worship: 'Meditation', holyDays: 4, dietary: 'Vegetarian', dress: 'Simple' },
                hints: [
                    'Meditation brings inner peace that no material success can match',
                    'The path to enlightenment requires rejecting desire and suffering',
                    'Compassion for all beings guides ethical conduct',
                    'Monks preserve ancient wisdom through contemplative study',
                    'Non-violence creates stability, as aggression breeds endless cycles'
                ],
                hintThemes: ['enlightenment', 'meditation', 'compassion', 'suffering', 'peace']
            },

            // 5. HINDUISM
            // Dharmic tradition, caste system, diverse spiritual paths, festival culture.
            // Bonus: Happiness (rich spiritual tradition and festivals), populationGrowth (family and caste duty encourages large families), improvementCost (caste craftsmen have hereditary specialization).
            // Penalty: Crime (caste tensions and untouchable oppression create social unrest), techCost (orthodox tradition resists breaking with ancient methods).
            hinduism: {
                id: 'hinduism',
                name: 'Hinduism',
                fullName: 'Eternal Dharmic Tradition',
                icon: '🕉️',
                image: 'assets/images/Religion/hinduism.png',
                description: 'A diverse religious tradition with multiple beliefs and practices. It encompasses many deities and pathways to spiritual truth.',
                history: 'The oldest living major religion, evolving over 4,000 years in the Indian subcontinent.',

                bonuses: {
                    happiness: 0.10,        // +10% happiness — rich festival culture and multiple spiritual paths for all personality types
                    populationGrowth: 0.10, // +10% population growth — family dharma and caste duty strongly encourage large families
                    improvementCost: 0.08   // -8% improvement cost — hereditary craft castes have millennia of specialized construction skill
                },
                penalties: {
                    crime: 0.10,            // +10% crime — caste oppression of untouchables and inter-caste violence creates systemic unrest
                    techCost: 0.08          // +8% tech cost — orthodox tradition and caste roles resist disruptive technological change
                },

                practices: { worship: 'Multiple', holyDays: 10, dietary: 'Caste-based', dress: 'Traditional' },
                hints: [
                    'The divine manifests in countless forms, worshipped according to need',
                    'Karma governs the universe, ensuring justice across lifetimes',
                    'Sacred texts contain infinite wisdom for those who seek',
                    'Caste provides social order, each fulfilling their dharmic duty',
                    'Rituals mark every life passage from birth to death'
                ],
                hintThemes: ['karma', 'dharma', 'caste', 'deities', 'ritual']
            },

            // 6. SHINTOISM
            // Nature reverence, ancestor worship, purity rituals, isolationist.
            // Bonus: Happiness (deep connection to land and ancestors), landUpkeep (shrines maintained by community duty), infraUpkeep (purity rituals extend to maintaining clean, orderly infrastructure).
            // Penalty: MilitaryStrength (isolationist spiritual focus makes foreign war difficult to justify), techCost (reverence for traditional methods resists radical change).
            shintoism: {
                id: 'shintoism',
                name: 'Shintoism',
                fullName: 'Way of the Kami',
                icon: '⛩️',
                image: 'assets/images/Religion/shintoism.png',
                description: 'Indigenous religion worshipping kami - spirits dwelling in nature, ancestors, and sacred places.',
                history: 'Japan\'s native religion, deeply intertwined with Japanese culture.',

                bonuses: {
                    happiness: 0.10,        // +10% happiness — deep ancestral and nature connection gives profound cultural identity
                    landUpkeep: 0.10,       // -10% land upkeep — shrine communities maintain sacred land as a religious duty at personal cost
                    infraUpkeep: 0.10       // -10% infra upkeep — purity rituals create culture of maintaining clean and orderly infrastructure
                },
                penalties: {
                    militaryStrength: 0.90, // -10% military strength — deeply isolationist, foreign wars are spiritually unjustifiable
                    techCost: 0.08          // +8% tech cost — reverence for ancestral methods creates resistance to disruptive innovation
                },

                practices: { worship: 'Shrine', holyDays: 6, dietary: 'Pure', dress: 'Ceremonial' },
                hints: [
                    'Spirits dwell in every mountain, tree, and stream',
                    'Purification rituals maintain spiritual cleanliness',
                    'Ancestor spirits watch over and protect their descendants',
                    'The emperor traces lineage to divine sun goddess Amaterasu',
                    'Nature deserves reverence, not exploitation'
                ],
                hintThemes: ['kami', 'spirits', 'purification', 'nature', 'ancestors']
            },

            // 7. ISLAM
            // Zakat charity, ummah community, holy war doctrine, religious law.
            // Bonus: Happiness (strong ummah brotherhood and purpose), militaryMorale (jihad doctrine creates fervent soldiers), landCost (dar al-Islam expansion is a religious duty).
            // Penalty: GDP (zakat tax drain and holy day restrictions reduce market productivity), infraCost (strict building codes under religious law increase construction cost).
            islam: {
                id: 'islam',
                name: 'Islam',
                fullName: 'Submission to the Will of God',
                icon: '🕌',
                image: 'assets/images/Religion/islam.png',
                description: 'Monotheistic Abrahamic faith teaching that God is one, and Muhammad is the final prophet.',
                history: 'Founded in 7th century Arabia, rapidly spreading across the Middle East, Africa, and Asia.',

                bonuses: {
                    happiness: 0.12,        // +12% happiness — ummah brotherhood, zakat ensures no one is left behind
                    militaryMorale: 0.12,   // +12% military morale — jihad doctrine and divine promise creates truly fearless soldiers
                    landCost: 0.08          // -8% land cost — expansion into dar al-Islam territory is a religious duty, negotiated favorably
                },
                penalties: {
                    gdp: 0.92,              // -8% GDP — zakat tithing and strict halal/haram market restrictions reduce economic flexibility
                    infraCost: 0.08         // +8% infra cost — religious law governs building use and design, adding compliance cost
                },

                practices: { worship: 'Mosque', holyDays: 6, dietary: 'Halal', dress: 'Modest' },
                hints: [
                    'The call to prayer unites the faithful five times each day',
                    'Zakat - obligatory charity - ensures the poor are never forgotten',
                    'The Quran and Hadith provide divine law for every aspect of life',
                    'The ummah provides unshakeable social bonds',
                    'Soldiers defending the faith fight with unmatched conviction'
                ],
                hintThemes: ['prayer', 'charity', 'law', 'community', 'faith']
            },

            // 8. CHRISTIANITY
            // Charity networks, missionary culture, salvation hope, internal pacifist tensions.
            // Bonus: Happiness (salvation hope lifts morale), landUpkeep (parish church communities maintain local land), improvementCost (Christian labor guilds historically built cathedrals and civic works).
            // Penalty: MilitaryStrength (pacifist sects and "turn the other cheek" reduce military aggression), techCost (church periodically resisted Copernicus, Galileo, Darwin — science has overhead).
            christianity: {
                id: 'christianity',
                name: 'Christianity',
                fullName: 'Faith of the Cross',
                icon: '✝️',
                image: 'assets/images/Religion/christianity.png',
                description: 'Monotheistic religion centered on Jesus Christ, emphasizing salvation, love, forgiveness, and eternal life.',
                history: 'Founded in 1st century Judea, spreading across the Roman Empire and becoming the world\'s largest religion.',

                bonuses: {
                    happiness: 0.10,        // +10% happiness — salvation and hope are psychologically powerful
                    landUpkeep: 0.10,       // -10% land upkeep — parish churches maintain local communities, roads, and common land
                    improvementCost: 0.08   // -8% improvement cost — Christian labor guilds historically built large civic and sacred structures cheaply
                },
                penalties: {
                    militaryStrength: 0.92, // -8% military strength — significant pacifist denominations and "thou shalt not kill" creates conscientious objector friction
                    techCost: 0.08          // +8% tech cost — historical church resistance to disruptive science adds friction
                },

                practices: { worship: 'Church', holyDays: 8, dietary: 'Moderate', dress: 'Respectful' },
                hints: [
                    'Christ\'s sacrifice offers redemption to all who believe',
                    'Charity and love for neighbor build strong communities',
                    'Churches serve as centers of learning and community life',
                    'Faith provides hope in times of trouble and uncertainty',
                    'Missionaries carry the message across oceans'
                ],
                hintThemes: ['salvation', 'love', 'church', 'hope', 'mission']
            },

            // 9. ORTHODOXY
            // Ancient unchanging liturgy, monastic scholarship, contemplative order.
            // Bonus: MilitaryMorale (Orthodox soldiers see themselves defending holy civilization), researchCost (monasteries are libraries and scholarly centers), infraUpkeep (monastic orders maintain infrastructure as ascetic duty).
            // Penalty: TechCost (unchanging tradition resists modernization — the church fought photosynthesis and heliocentrism), gdp (monastic celibacy removes skilled labor from economy).
            orthodoxy: {
                id: 'orthodoxy',
                name: 'Orthodoxy',
                fullName: 'Eastern Orthodox Faith',
                icon: '☦️',
                image: 'assets/images/Religion/orthodoxy.png',
                description: 'Branch of Christianity emphasizing apostolic succession, liturgical worship, and ancient Church Fathers\' teachings.',
                history: 'Emerging from the Great Schism of 1054, Orthodoxy became dominant in Eastern Europe.',

                bonuses: {
                    militaryMorale: 0.10,   // +10% military morale — soldiers see themselves as defenders of holy Orthodox civilization
                    researchCost: 0.08,     // -8% research cost — monasteries are the great libraries and scholarly centers of the medieval world
                    infraUpkeep: 0.10       // -10% infra upkeep — monastic communities maintain roads and bridges as a form of ascetic service
                },
                penalties: {
                    techCost: 0.10,         // +10% tech cost — unchanging tradition actively resists modernization and disruptive technology
                    gdp: 0.92               // -8% GDP — large monastic celibate populations remove skilled people from the productive economy
                },

                practices: { worship: 'Cathedral', holyDays: 12, dietary: 'Fasting', dress: 'Traditional' },
                hints: [
                    'The icons connect heaven and earth, making the divine visible',
                    'Unbroken tradition links modern believers to the apostles',
                    'Liturgy provides divine beauty that lifts the soul',
                    'Monasteries preserve ancient wisdom through centuries',
                    'The Orthodox faith unites nations from Moscow to Constantinople'
                ],
                hintThemes: ['tradition', 'icons', 'liturgy', 'monasteries', 'unity']
            },

            // 10. JUDAISM
            // Torah scholarship, merchant tradition, urban intellectual culture.
            // Bonus: GDP (historically merchant-focused, finance and trade networks), techCost reduction (Torah study creates deep analytical culture), researchCost reduction (academic excellence is a religious virtue).
            // Penalty: MilitaryStrength (historically persecuted minority, defense-focused not conquest), landCost increase (diaspora history means no territorial expansion doctrine).
            judaism: {
                id: 'judaism',
                name: 'Judaism',
                fullName: 'Eternal Covenant',
                icon: '✡️',
                image: 'assets/images/Religion/judaism.png',
                description: 'The monotheistic religion of the Jewish people, based on the Torah and rabbinic tradition.',
                history: 'The oldest Abrahamic faith, originating over 3,000 years ago in the ancient Near East.',

                bonuses: {
                    gdp: 0.10,              // +10% GDP — historical merchant and finance networks, commerce is culturally honored
                    techCost: 0.08,         // -8% tech cost — Torah study culture creates analytical minds that advance technology efficiently
                    researchCost: 0.10      // -10% research cost — academic excellence and literacy are core religious virtues
                },
                penalties: {
                    militaryStrength: 0.90, // -10% military strength — historically defensive not expansionist, diaspora mentality
                    landCost: 0.08          // +8% land cost — no territorial expansion doctrine, purchasing land requires extra legitimacy
                },

                practices: { worship: 'Synagogue', holyDays: 6, dietary: 'Kosher', dress: 'Traditional' },
                hints: [
                    'Torah study is perpetual - knowledge is holy',
                    'Despite persecution, the faith endures through centuries',
                    'Community bonds are stronger than blood, united by shared law',
                    'The covenant with God guides every aspect of life',
                    'Wisdom and learning are the true treasures'
                ],
                hintThemes: ['covenant', 'torah', 'study', 'law', 'community']
            },

            // 11. SCIENTOLOGY
            // Self-improvement, personal enrichment, happiness through "clearing", organizational wealth.
            // Bonus: Happiness (personal growth focus makes members feel fulfilled), GDP (organization accumulates wealth and encourages member financial success), militaryUpkeep reduction (members are intensely disciplined and self-sufficient).
            // Penalty: Crime (authoritarian control and coercive practices breed underground resentment), infraCost (organization demands premium facilities and exclusive zones).
            scientology: {
                id: 'scientology',
                name: 'Scientology',
                fullName: 'Church of Scientology',
                icon: '🧠',
                image: 'assets/images/Religion/scientology.png',
                description: 'Modern religious movement emphasizing personal spiritual growth, self-improvement, and the immortality of the spirit.',
                history: 'Contemporary movement emerging in the 1950s, blending spiritual concepts with self-help philosophy.',

                bonuses: {
                    happiness: 0.12,        // +12% happiness — intensive personal development creates genuine sense of achievement
                    gdp: 0.08,              // +8% GDP — organization and members are intensely focused on financial and career success
                    militaryUpkeep: 0.08    // -8% military upkeep — highly disciplined members who train obsessively are more self-sufficient
                },
                penalties: {
                    crime: 0.10,            // +10% crime — authoritarian control, coercion, and suppression of dissent breed underground resentment
                    infraCost: 0.10         // +10% infra cost — organization demands exclusive premium facilities and controlled zones
                },

                practices: { worship: 'Personal', holyDays: 0, dietary: 'Variable', dress: 'Eclectic' },
                hints: [
                    'Each soul must find their own path to truth through dedicated study',
                    'The organization provides the tools to clear your reactive mind',
                    'Ancient wisdom combines with modern understanding of the self',
                    'Healing addresses mind, body, and spirit together',
                    'Only the fully cleared can perceive the true nature of existence'
                ],
                hintThemes: ['personal', 'clearing', 'growth', 'discipline', 'organization']
            },

            // 12. PASTAFARIANISM
            // Satirical free thought, creativity, rejection of dogma, pirate culture.
            // Bonus: Happiness (humor and irreverence create genuinely joyful society), researchCost (freethinking rejects dogmatic constraints on inquiry), infraUpkeep (creative community maintenance through shared humor and cooperation).
            // Penalty: MilitaryStrength (pacifist pirate ethos doesn't translate to effective armies), gdp (too much time partying and not enough working).
            pastafarianism: {
                id: 'pastafarianism',
                name: 'Pastafarianism',
                fullName: 'Church of the Flying Spaghetti Monster',
                icon: '🍝',
                image: 'assets/images/Religion/pastafarianism.png',
                description: 'Satirical religion challenging religious doctrine. Venerates the Flying Spaghetti Monster, embracing reason, humor, and skepticism.',
                history: 'Founded in 2005 as a parody religion, grown into a genuine community of freethinkers.',

                bonuses: {
                    happiness: 0.14,        // +14% happiness — a society that laughs together stays together
                    researchCost: 0.10,     // -10% research cost — dogma-free thinking removes restrictions on academic inquiry
                    infraUpkeep: 0.08       // -8% infra upkeep — creative community members cheerfully maintain shared infrastructure as a social activity
                },
                penalties: {
                    militaryStrength: 0.88, // -12% military strength — pacifist pirate ethos and irreverence for authority don't create disciplined soldiers
                    gdp: 0.92               // -8% GDP — too many holidays (every Friday is a holy day) and not enough serious work
                },

                practices: { worship: 'Noodly', holyDays: 52, dietary: 'Pasta', dress: 'Pirate' },
                hints: [
                    'The Flying Spaghetti Monster touches all with His Noodly Appendage',
                    'Freethinking citizens innovate without the shackles of dogma',
                    'Pirates are the original Pastafarians - their decline caused global warming',
                    'RAmen - reason and humor are the highest forms of worship',
                    'No authority can dictate spiritual truth to a free noodle'
                ],
                hintThemes: ['humor', 'reason', 'freedom', 'creativity', 'satire']
            },

            // 13. NORSE PAGANISM
            // Warrior afterlife culture — Valhalla, Mjolnir, Ragnarok. Pro-military on all axes.
            // Bonus: MilitaryMorale (Valhalla makes death in battle a reward), militaryStrength (warrior culture from birth), landCost (Viking expansion feels natural and holy).
            // Penalty: Happiness (fatalistic — Ragnarok is coming, life is suffering), infraUpkeep (mobile raiding culture maintains no permanent infrastructure).
            norsePaganism: {
                id: 'norsePaganism',
                name: 'Norse Paganism',
                fullName: 'Way of the Aesir',
                icon: '⚡',
                image: 'assets/images/Religion/norse-paganism.png',
                description: 'The religion of the Norse peoples — Odin, Thor, and Freya govern a cosmos destined to end at Ragnarok. Death in battle earns a warrior a seat in Valhalla, making every soldier fearless.',
                history: 'The faith of the Vikings and Norsemen, spreading from Scandinavia across the British Isles, Iceland, and into Russia from the 8th to 11th centuries.',

                bonuses: {
                    militaryMorale: 0.15,   // +15% military morale — Valhalla guarantees the brave a glorious afterlife, death in battle is the highest reward
                    militaryStrength: 0.10, // +10% military strength — warrior culture permeates every aspect of Norse society from birth
                    landCost: 0.08          // -8% land cost — Viking expansion and raiding culture makes territorial acquisition feel natural and divinely sanctioned
                },
                penalties: {
                    happiness: 0.90,        // -10% happiness — fatalistic worldview, Ragnarok is inevitable, life is suffering before glory
                    infraUpkeep: 0.10       // +10% infra upkeep — mobile raiding culture has no tradition of maintaining permanent infrastructure
                },

                practices: { worship: 'Mead Hall', holyDays: 4, dietary: 'Meat and Mead', dress: 'Warrior' },
                hints: [
                    'The brave who fall in battle drink with Odin in Valhalla tonight',
                    'Every horizon is a shore waiting to be raided',
                    'Thor\'s hammer falls on those who deserve it — be sure you are worthy',
                    'Ragnarok is coming for all of us — fight well before it arrives',
                    'A Viking\'s greatest shame is to die in bed'
                ],
                hintThemes: ['valhalla', 'warriors', 'odin', 'ragnarok', 'battle']
            },

            // 14. ZOROASTRIANISM
            // Cosmic dualism — eternal battle of truth vs. chaos. Fire sacred. Persian scholarly and merchant traditions.
            // Bonus: MilitaryMorale (every battle is a blow against cosmic darkness), GDP (Persian merchant trust networks), researchCost (Persian scholarly academies).
            // Penalty: InfraCost (ritual fire purity adds construction compliance costs), populationGrowth (endogamy and purity laws restrict family formation).
            zoroastrianism: {
                id: 'zoroastrianism',
                name: 'Zoroastrianism',
                fullName: 'Faith of the Sacred Flame',
                icon: '🔥',
                image: 'assets/images/Religion/zoroastrianism.png',
                description: 'The ancient Persian faith of Ahura Mazda — a cosmic battle between truth and light against chaos and darkness. Fire is sacred, truth (asha) is the highest virtue, and every person chooses their side in the eternal struggle.',
                history: 'Founded by the prophet Zoroaster circa 1500–1000 BCE, it became the state religion of three Persian empires and shaped Judaism, Christianity, and Islam through its concepts of heaven, hell, judgment, and a coming savior.',

                bonuses: {
                    militaryMorale: 0.12,   // +12% military morale — every battle is a strike against Angra Mainyu, cosmic darkness, soldiers fight with absolute conviction
                    gdp: 0.10,              // +10% GDP — Zoroastrian truth (asha) in commerce made Persian merchants the most trusted trade partners in the ancient world
                    researchCost: 0.08      // -8% research cost — Persian scholarly academies under Zoroastrian patronage preserved and significantly advanced ancient knowledge
                },
                penalties: {
                    infraCost: 0.10,        // +10% infra cost — ritual fire purity requirements add significant construction compliance and consecration costs
                    populationGrowth: 0.92  // -8% population growth — strict ritual purity laws and endogamy restrict family formation outside the faith community
                },

                practices: { worship: 'Fire Temple', holyDays: 7, dietary: 'Pure', dress: 'White' },
                hints: [
                    'The sacred flame burns eternally — truth cannot be extinguished',
                    'Every honest word and righteous act strengthens Ahura Mazda against chaos',
                    'Persian merchants are trusted in every market because they cannot lie',
                    'The fire temple preserves knowledge that would otherwise be lost to darkness',
                    'Choose truth or chaos — there is no middle ground in the cosmic war'
                ],
                hintThemes: ['ahura mazda', 'fire', 'truth', 'cosmic battle', 'asha']
            },

            // 15. TAOISM
            // Wu wei — non-action, natural flow, balance. Anti-military, anti-GDP, high inner peace.
            // Bonus: Happiness (deep inner harmony), infraUpkeep (work with landscape not against it), techCost (Taoist alchemists contributed major early discoveries).
            // Penalty: MilitaryStrength (wu wei makes aggressive campaigns spiritually contradictory), GDP (non-striving de-emphasizes wealth).
            taoism: {
                id: 'taoism',
                name: 'Taoism',
                fullName: 'Way of the Tao',
                icon: '☯️',
                image: 'assets/images/Religion/taoism.png',
                description: 'The Tao — the natural order underlying all existence — cannot be named or forced. Through wu wei (non-action) and alignment with natural flow, the sage achieves more by striving less.',
                history: 'Founded by Laozi in 6th century BCE China, Taoism profoundly shaped Chinese philosophy, medicine, martial arts, and science for over 2,500 years.',

                bonuses: {
                    happiness: 0.14,        // +14% happiness — deep inner harmony through alignment with the natural Way brings genuine peace
                    infraUpkeep: 0.10,      // -10% infra upkeep — Taoist engineering works with the landscape and natural flows, dramatically reducing maintenance costs
                    techCost: 0.08          // -8% tech cost — Taoist alchemists and naturalists contributed major early discoveries in chemistry, medicine, and physics
                },
                penalties: {
                    militaryStrength: 0.88, // -12% military strength — wu wei makes aggressive military campaigns spiritually contradictory and culturally resisted
                    gdp: 0.92               // -8% GDP — non-striving philosophy actively de-emphasizes wealth accumulation and economic competition
                },

                practices: { worship: 'Meditation', holyDays: 2, dietary: 'Simple', dress: 'Natural' },
                hints: [
                    'The Tao that can be named is not the eternal Tao',
                    'Water does not struggle against the rock — it flows around it and wins',
                    'The sage leads by not leading, works by not working',
                    'Our engineers build with the river, not against it — that is why bridges last',
                    'A nation at peace with nature spends nothing fighting it'
                ],
                hintThemes: ['tao', 'wu wei', 'harmony', 'nature', 'balance']
            },

            // 16. DRUIDISM
            // Celtic nature religion — sacred land, communal building ritual, oral knowledge gatekeeping.
            // Bonus: Happiness (seasonal nature connection), landUpkeep (sacred land maintained by community duty), improvementCost (communities build together as ritual).
            // Penalty: MilitaryStrength (reverence for life limits offensive war), researchCost (Druids gatekeep knowledge orally, restricting written/secular research).
            druidism: {
                id: 'druidism',
                name: 'Druidism',
                fullName: 'Path of the Sacred Grove',
                icon: '🌳',
                image: 'assets/images/Religion/druidism.png',
                description: 'The ancient religion of the Celtic peoples — Druids serve simultaneously as priests, judges, healers, and astronomers. The land itself is divine, every oak grove a cathedral, every river a living deity.',
                history: 'The dominant spiritual tradition of Iron Age Celtic Europe from Britain to Anatolia, suppressed by Roman conquest but preserved in oral tradition and revived in modern neo-druidic movements.',

                bonuses: {
                    happiness: 0.12,        // +12% happiness — deep connection to seasonal rhythms and natural beauty creates profound cultural identity
                    landUpkeep: 0.12,       // -12% land upkeep — sacred land is maintained by religious duty, communities tend it collectively at personal rather than state cost
                    improvementCost: 0.08   // -8% improvement cost — Druids bless and consecrate construction, communities come together as sacred communal ritual to build
                },
                penalties: {
                    militaryStrength: 0.90, // -10% military strength — deep reverence for all living things limits willingness to wage offensive war
                    researchCost: 0.10      // +10% research cost — Druids hold all knowledge orally and actively restrict it, written and secular research faces significant gatekeeping
                },

                practices: { worship: 'Sacred Grove', holyDays: 8, dietary: 'Forest', dress: 'Robes' },
                hints: [
                    'The oak remembers what the stone forgets — wisdom grows in living things',
                    'When the Druids call, the whole village comes to build',
                    'Sacred land maintains itself when people understand why it is sacred',
                    'The grove holds more knowledge than any library — if you know how to listen',
                    'We do not own the land, we are its stewards for those who come after'
                ],
                hintThemes: ['druids', 'sacred land', 'nature', 'community', 'oak']
            },

            // 17. VOODOO
            // Spirit possession morale, community ritual happiness, collective labor.
            // Bonus: MilitaryMorale (loa possession creates fearless soldiers), happiness (ritual music and community bonds), improvementCost (collective ritual labor builds together).
            // Penalty: GDP (ritual obligations divert resources), techCost (spirit worldview resists mechanistic science).
            voodoo: {
                id: 'voodoo',
                name: 'Voodoo',
                fullName: 'Way of the Loa',
                icon: '🥁',
                image: 'assets/images/Religion/voodoo.png',
                description: 'West African and Caribbean spirit religion — the loa (divine spirits) can possess the living, bridging the worlds of the dead and the living. Community ritual, ancestor veneration, and spirit negotiation govern daily life.',
                history: 'Originating in West African Vodun traditions, Voodoo developed in the Caribbean among enslaved Africans who fused their ancestral religions with Catholic imagery to survive colonial suppression.',

                bonuses: {
                    militaryMorale: 0.12,   // +12% military morale — loa possession and spirit warrior traditions create soldiers who genuinely believe they cannot be killed
                    happiness: 0.10,        // +10% happiness — community ritual, music, dance, and spirit connection create intense and genuine social bonds
                    improvementCost: 0.08   // -8% improvement cost — when the loa calls a community gathering, construction becomes collective sacred ritual
                },
                penalties: {
                    gdp: 0.92,              // -8% GDP — ritual obligations, offerings, and spirit appeasement ceremonies divert significant resources from economic production
                    techCost: 0.10          // +10% tech cost — spirit-based worldview that animates all natural phenomena resists mechanistic scientific explanations
                },

                practices: { worship: 'Ceremony', holyDays: 12, dietary: 'Ritual Offerings', dress: 'Ceremonial' },
                hints: [
                    'The loa ride their horses — when a spirit speaks through you, you do not feel fear',
                    'Our ancestors never truly leave — they dance with us at every ceremony',
                    'When the drums call the community, walls rise faster than any foreman could build them',
                    'A soldier possessed by Ogou the warrior spirit fights as ten men',
                    'The spirits demand their share — give it willingly or they take more'
                ],
                hintThemes: ['loa', 'spirits', 'possession', 'ancestors', 'ritual']
            }
        };
    }

    getReligion(religionId) {
        return this.religions[religionId] || null;
    }

    getAllReligions() {
        return Object.values(this.religions);
    }

    getReligionHints(religionId, count = 5) {
        var religion = this.getReligion(religionId);
        if (!religion) return [];
        var shuffled = [...religion.hints].sort(() => Math.random() - 0.5);
        return shuffled.slice(0, count);
    }

    getHintThemes(religionId) {
        var religion = this.getReligion(religionId);
        return religion ? religion.hintThemes : [];
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = ReligionSystem;
}

// Create singleton instance for VM sandbox (server rules.js reads window.ReligionSystem.religions)
if (typeof window !== 'undefined') {
    window.ReligionSystem = new ReligionSystem();
}
