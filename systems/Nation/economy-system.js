/**
 * Economy System - Economic Management and Currency Processing
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 * Resources removed - 6-currency economy with dynamic exchange rates.
 */

// 6 Currency types (defined in world-bank-system.js)
// epoch (⏳, 100), imperium (⚜, 100), accord (🤝, 100), tally (📝, 100), aegis (🛡️, 100), demesne (🏰, 100)
var CURRENCY_KEYS = ['epoch', 'imperium', 'accord', 'tally', 'aegis', 'demesne'];

class EconomySystem {
    constructor() {
        this.isInitialized = false;

        // ── Server rate authority (spec world-bank-fix, Task 2.4) ──
        // Currency exchange rates are owned by the server
        // (server/world-currency.js CurrencyManager). The browser must NEVER
        // overwrite server rates. localSimMode re-enables the legacy
        // browser-side rate formula for offline/local-simulation builds only;
        // it is OFF by default and nothing in the live client turns it on.
        this.localSimMode = false;
        this.hasServerRates = false;

        // Economic indicators
        this.indicators = {
            gdpGrowthRate: 0.02,
            inflationRate: 0.02,
            unemploymentRate: 0.05,
            interestRate: 0.03,
            exchangeRate: 1.0,
            economicIndex: 100
        };

        // Markets (goods and services only — resources removed)
        this.markets = {
            goods: new Map(),
            services: new Map()
        };

        // Currency system (6 currencies with dynamic rates)
        this.currencies = new Map(); // currencyKey -> { rate, circulation, usageCount, spentRecently, history }

        // Economic policies
        this.policies = {
            taxRate: 20,
            corporateTaxRate: 25,
            salesTaxRate: 8,
            minimumWage: 15,
            socialSpending: 15,
            infrastructureSpending: 10,
            militarySpending: 5,
            researchSpending: 3
        };

        // Economic history
        this.history = {
            gdp: [],
            inflation: [],
            unemployment: [],
            maxHistoryLength: 365
        };

        // Corporations and businesses
        this.corporations = new Map();
        this.industries = new Map();

        // Economic events
        this.activeEvents = [];
        this._appliedEventEffects = new Map(); // eventId -> { indicator, originalValue }

        // Market trading system (currency offers only)
        this.marketOffers = {
            buyOffers: new Map(),
            sellOffers: new Map(),
            escrow: new Map(), // playerId -> { currencyKey: amount }
            pendingCancellations: new Map()
        };

        this.nextOfferId = 1;

        this.initializeMarkets();
        this.initializeIndustries();
        this.initializeCurrencies();
    }

    /**
     * Initialize the economy system
     */
    initialize() {
        console.log('Initializing Economy System...');

        this.resetMarketPrices();
        this.bindEvents();

        this.isInitialized = true;
        console.log('Economy System initialized');
    }

    /**
     * Initialize currency system with 6 currencies
     */
    initializeCurrencies() {
    var baseRates = {
            epoch: 100,
            imperium: 100,
            accord: 100,
            tally: 100,
            aegis: 100,
            demesne: 100
        };
    var currencySymbols = {
            epoch: 'assets/images/Currency/Epoch.png',
            imperium: 'assets/images/Currency/Imperium.png',
            accord: 'assets/images/Currency/Accord.png',
            tally: 'assets/images/Currency/Tally.png',
            aegis: 'assets/images/Currency/Aegis.png',
            demesne: 'assets/images/Currency/Demesne.png'
        };
    var currencyAbbrevs = {
            epoch: 'EPC',
            imperium: 'IMP',
            accord: 'ACC',
            tally: 'TLY',
            aegis: 'AGS',
            demesne: 'DEM'
        };

        CURRENCY_KEYS.forEach(key => {
            this.currencies.set(key, {
                key,
                abbrev: currencyAbbrevs[key] || key.toUpperCase(),
                symbol: currencySymbols[key] || key,
                rate: baseRates[key] || 100,
                baseRate: baseRates[key] || 100,
                // Transfer rate: percentage fee when converting this currency to another (0-100%)
                // 1.0 = 1% fee, fluctuates daily based on economic conditions
                transferRate: 1.0,
                // Interest rate: daily interest earned on holdings of this currency (0-100%)
                // Fluctuates based on economic indicators
                interestRate: 0.5,
                circulation: 0,
                usageCount: 0,
                spentRecently: 0,
                history: [{ rate: baseRates[key] || 100, at: Date.now() }]
            });
        });

        // Seed nation currency balances if not present
        if (window.Nation && !window.Nation.currencyBalances) {
            window.Nation.currencyBalances = {};
            CURRENCY_KEYS.forEach(key => {
                window.Nation.currencyBalances[key] = 0;
            });
            // Start with some epoch (base currency)
            window.Nation.currencyBalances.epoch = 10000;
            if (!window.Nation.currency) {
                window.Nation.currency = 'epoch';
            }
        }
    }

    /**
     * Initialize market data (goods and services only)
     */
    initializeMarkets() {
        // Goods markets (manufactured items)
var goodsPrices = {
            consumer_goods: 5.0,
            industrial_equipment: 25.0,
            military_equipment: 50.0,
            luxury_goods: 15.0,
            pharmaceuticals: 30.0
        };

        Object.entries(goodsPrices).forEach(([good, price]) => {
            this.markets.goods.set(good, {
                currentPrice: price,
                basePrice: price,
                demand: 50,
                supply: 50,
                volatility: 0.15,
                trend: 0,
                volume: 0
            });
        });

        // Services markets
var servicesPrices = {
            transportation: 8.0,
            communications: 12.0,
            education: 20.0,
            healthcare: 35.0,
            entertainment: 10.0
        };

        Object.entries(servicesPrices).forEach(([service, price]) => {
            this.markets.services.set(service, {
                currentPrice: price,
                basePrice: price,
                demand: 75,
                supply: 75,
                volatility: 0.08,
                trend: 0,
                volume: 0
            });
        });
    }

    /**
     * Initialize industries
     */
    initializeIndustries() {
var industries = [
            { id: 'agriculture', name: 'Agriculture', produces: ['food'], requires: [], efficiency: 1.0, employment: 0, capacity: 100 },
            { id: 'manufacturing', name: 'Manufacturing', produces: ['consumer_goods', 'industrial_equipment'], requires: [], efficiency: 1.0, employment: 0, capacity: 100 },
            { id: 'technology', name: 'Technology', produces: ['technology'], requires: [], efficiency: 1.0, employment: 0, capacity: 50 },
            { id: 'services', name: 'Services', produces: ['transportation', 'communications'], requires: [], efficiency: 1.0, employment: 0, capacity: 200 }
        ];

        industries.forEach(industry => {
            this.industries.set(industry.id, industry);
        });
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        if (typeof EventBus === 'undefined') return;
var dayEvent = typeof GameEvents !== 'undefined' ? GameEvents.DAY_PASSED : 'day_passed';
var monthEvent = typeof GameEvents !== 'undefined' ? GameEvents.MONTH_PASSED : 'month_passed';
var yearEvent = typeof GameEvents !== 'undefined' ? GameEvents.YEAR_PASSED : 'year_passed';

        EventBus.on(dayEvent, this.handleDayPassed, this);
        EventBus.on(monthEvent, this.handleMonthPassed, this);
        EventBus.on(yearEvent, this.handleYearPassed, this);
        EventBus.on('policy_changed', this.handlePolicyChanged, this);
    }

    /**
     * Process edict costs and deduct from nation
     */
    processEdictCosts(currentDay) {
        if (!window.Nation) return;
var nation = window.Nation;
        if (!nation.edicts) return;
var costResult = null;
        if (window.CitizenJobSystem && typeof window.CitizenJobSystem.calculateEdictCosts === 'function') {
            // Build population breakdown if possible
var popBreakdown = null;
            if (window.PopulationSystem) {
var ps = window.PopulationSystem;
                popBreakdown = {
                    newbornCount: ps.ageGroups?.newborn?.count || 0,
                    toddlerCount: ps.ageGroups?.toddler?.count || 0,
                    childCount: ps.ageGroups?.child?.count || 0,
                    totalDemographics: ps.getTotalPopulation ? ps.getTotalPopulation() : (nation.population || 0)
                };
            }
            costResult = window.CitizenJobSystem.calculateEdictCosts(nation, nation.nationStats || {}, popBreakdown);
        } else if (window.EdictSystem && typeof window.EdictSystem.calculateEdictCosts === 'function') {
var popBreakdown = null;
            if (window.PopulationSystem) {
var ps = window.PopulationSystem;
                popBreakdown = {
                    newbornCount: ps.ageGroups?.newborn?.count || 0,
                    toddlerCount: ps.ageGroups?.toddler?.count || 0,
                    childCount: ps.ageGroups?.child?.count || 0,
                    totalDemographics: ps.getTotalPopulation ? ps.getTotalPopulation() : (nation.population || 0)
                };
            }
            costResult = window.EdictSystem.calculateEdictCosts(nation, nation.nationStats || {}, popBreakdown);
        }
        if (!costResult || (costResult.totalCost || 0) <= 0) {
            nation.edictCosts = costResult ? costResult.breakdown : {};
            nation.edictTotalCost = 0;
            return;
        }
var totalCost = Math.floor(costResult.totalCost);
        // Deduct from primary currency/money
        if (nation.currencyBalances) {
var currency = nation.currency || 'epoch';
            nation.currencyBalances[currency] = Math.max(0, (nation.currencyBalances[currency] || 0) - totalCost);
        } else {
            nation.money = Math.max(0, (nation.money || 0) - totalCost);
        }
        nation.edictCosts = costResult.breakdown || {};
        nation.edictTotalCost = totalCost;
        if (window.EconomySystem && typeof window.EconomySystem.recordCurrencySpending === 'function') {
var currency = nation.currency || 'epoch';
            window.EconomySystem.recordCurrencySpending(currency, totalCost);
        }
    }
    handleDayPassed(data) {
        this.updateMarketPrices();
        this.updateCurrencyRates();
        this.processIndustryProduction();
        this.updateEconomicIndicators();
        this.processEconomicEvents();
        this.recordEconomicHistory();
        if (typeof this.processEdictCosts === 'function') {
            this.processEdictCosts(data ? data.currentDay : (window.TimeSystem ? window.TimeSystem.currentDay : 1));
        }
        this.processPendingCancellations(data ? data.currentDay : (window.TimeSystem ? window.TimeSystem.currentDay : 1));
    }

    /**
     * Process pending offer cancellations (12-turn delay)
     */
    processPendingCancellations(currentDay) {
        for (const [offerId, cancellation] of this.pendingCancellations.entries()) {
            if (currentDay >= cancellation.returnDate) {
                if (window.Nation && window.Player && cancellation.playerId === window.Player.playerId) {
var currencyKey = cancellation.currencyKey || 'epoch';
var amount = cancellation.amount || 0;
                    if (window.Nation.currencyBalances) {
                        window.Nation.currencyBalances[currencyKey] = (window.Nation.currencyBalances[currencyKey] || 0) + amount;
                    } else if (currencyKey === 'epoch') {
                        window.Nation.money = (window.Nation.money || 0) + amount;
                    }

                    if (typeof EventBus !== 'undefined') {
                        EventBus.emit('market_offer_cancelled_returned', { offerId, currencyKey, amount });
                    }
                }

                this.pendingCancellations.delete(offerId);
            }
        }
    }

    /**
     * Create a buy offer (currency-based)
     * currencyKey = the currency being bought (traded asset)
     * Payment is always made in epoch (the base/payment currency)
     */
    createBuyOffer(playerId, currencyKey, amount, pricePerUnit) {
        if (!window.Nation || !window.Player || window.Player.playerId !== playerId) {
            throw new Error('Invalid player');
        }

        if (!CURRENCY_KEYS.includes(currencyKey)) {
            throw new Error('Invalid currency');
        }
var totalCost = amount * pricePerUnit;
var paymentCurrency = 'epoch';
var balances = window.Nation.currencyBalances || {};
var currentBalance = balances[paymentCurrency] || (window.Nation.money || 0);

        if (currentBalance < totalCost) {
            throw new Error('Insufficient currency for buy offer');
        }
var offerId = this.nextOfferId++;
var offer = {
            id: offerId,
            playerId,
            type: 'buy',
            currencyKey,
            amount,
            pricePerUnit,
            totalValue: totalCost,
            paymentCurrency,
            timestamp: Date.now()
        };

        // Put payment currency (epoch) in escrow
        if (window.Nation.currencyBalances) {
            window.Nation.currencyBalances[paymentCurrency] -= totalCost;
        } else {
            window.Nation.money -= totalCost;
        }

        if (!this.marketOffers.escrow.has(playerId)) {
            this.marketOffers.escrow.set(playerId, {});
        }
var escrowData = this.marketOffers.escrow.get(playerId);
        escrowData[paymentCurrency] = (escrowData[paymentCurrency] || 0) + totalCost;

        this.marketOffers.buyOffers.set(offerId, offer);

        if (typeof EventBus !== 'undefined') {
            EventBus.emit('market_buy_offer_created', { offer });
        }
        return offer;
    }

    /**
     * Create a sell offer (currency-based)
     */
    createSellOffer(playerId, currencyKey, amount, pricePerUnit) {
        if (!window.Nation || !window.Player || window.Player.playerId !== playerId) {
            throw new Error('Invalid player');
        }

        if (!CURRENCY_KEYS.includes(currencyKey)) {
            throw new Error('Invalid currency');
        }
var balances = window.Nation.currencyBalances || {};
var currentAmount = balances[currencyKey] || (currencyKey === 'epoch' ? (window.Nation.money || 0) : 0);
        if (currentAmount < amount) {
            throw new Error('Insufficient currency for sell offer');
        }
var offerId = this.nextOfferId++;
var offer = {
            id: offerId,
            playerId,
            type: 'sell',
            currencyKey,
            amount,
            pricePerUnit,
            totalValue: amount * pricePerUnit,
            timestamp: Date.now()
        };

        if (window.Nation.currencyBalances) {
            window.Nation.currencyBalances[currencyKey] -= amount;
        } else if (currencyKey === 'epoch') {
            window.Nation.money -= amount;
        }

        if (!this.marketOffers.escrow.has(playerId)) {
            this.marketOffers.escrow.set(playerId, {});
        }
var escrowData = this.marketOffers.escrow.get(playerId);
        escrowData[currencyKey] = (escrowData[currencyKey] || 0) + amount;

        this.marketOffers.sellOffers.set(offerId, offer);

        if (typeof EventBus !== 'undefined') {
            EventBus.emit('market_sell_offer_created', { offer });
        }
        return offer;
    }

    /**
     * Accept a buy offer (sell to buyer)
     */
    acceptBuyOffer(offerId, sellerId) {
        if (!window.Nation || !window.Player || window.Player.playerId !== sellerId) {
            throw new Error('Invalid seller');
        }
    var offer = this.marketOffers.buyOffers.get(offerId);
        if (!offer) {
            throw new Error('Buy offer not found');
        }
    var paymentCurrency = offer.paymentCurrency || 'epoch';
var balances = window.Nation.currencyBalances || {};
var currentAmount = balances[offer.currencyKey] || (offer.currencyKey === 'epoch' ? (window.Nation.money || 0) : 0);
        if (currentAmount < offer.amount) {
            throw new Error('Insufficient currency to fulfill buy offer');
        }

        // Execute trade: seller gives traded currency, receives payment currency (epoch)
        if (window.Nation.currencyBalances) {
            window.Nation.currencyBalances[offer.currencyKey] -= offer.amount;
            window.Nation.currencyBalances[paymentCurrency] = (window.Nation.currencyBalances[paymentCurrency] || 0) + offer.totalValue;
        } else {
            window.Nation.money = (window.Nation.money || 0) + offer.totalValue;
            window.Nation.currencyBalances = window.Nation.currencyBalances || {};
            window.Nation.currencyBalances[offer.currencyKey] = (window.Nation.currencyBalances[offer.currencyKey] || 0) - offer.amount;
        }

        this.marketOffers.buyOffers.delete(offerId);

        if (typeof EventBus !== 'undefined') {
            EventBus.emit('market_buy_offer_accepted', { offer, sellerId, sellerName: window.Nation.nationName });
        }

        return true;
    }

    /**
     * Accept a sell offer (buy from seller)
     */
    acceptSellOffer(offerId, buyerId) {
        if (!window.Nation || !window.Player || window.Player.playerId !== buyerId) {
            throw new Error('Invalid buyer');
        }
    var offer = this.marketOffers.sellOffers.get(offerId);
        if (!offer) {
            throw new Error('Sell offer not found');
        }
    var buyerBalances = window.Nation.currencyBalances || {};
    var paymentCurrency = offer.paymentCurrency || 'epoch';
var buyerBalance = buyerBalances[paymentCurrency] || (window.Nation.money || 0);
        if (buyerBalance < offer.totalValue) {
            throw new Error('Insufficient currency to accept sell offer');
        }

        if (window.Nation.currencyBalances) {
            window.Nation.currencyBalances[paymentCurrency] -= offer.totalValue;
            window.Nation.currencyBalances[offer.currencyKey] = (window.Nation.currencyBalances[offer.currencyKey] || 0) + offer.amount;
        } else {
            window.Nation.money -= offer.totalValue;
            window.Nation.currencyBalances = window.Nation.currencyBalances || {};
            window.Nation.currencyBalances[offer.currencyKey] = offer.amount;
        }

        this.marketOffers.sellOffers.delete(offerId);

        if (typeof EventBus !== 'undefined') {
            EventBus.emit('market_sell_offer_accepted', { offer, buyerId, buyerName: window.Nation.nationName });
        }

        return true;
    }

    /**
     * Cancel an offer (with 12-turn delay)
     */
    cancelOffer(offerId, playerId) {
        if (!window.Player || window.Player.playerId !== playerId) {
            throw new Error('Invalid player');
        }
var offer = this.marketOffers.buyOffers.get(offerId) ||
            this.marketOffers.sellOffers.get(offerId);

        if (!offer || offer.playerId !== playerId) {
            throw new Error('Offer not found or not owned by player');
        }

        this.marketOffers.buyOffers.delete(offerId);
        this.marketOffers.sellOffers.delete(offerId);
var currentDay = window.TimeSystem ? window.TimeSystem.currentDay : 1;
var returnDate = currentDay + 12;
var currencyKey = offer.currencyKey || 'epoch';
var amount = offer.type === 'buy' ? offer.totalValue : offer.amount;

        this.pendingCancellations.set(offerId, { playerId, currencyKey, amount, returnDate });

        if (typeof EventBus !== 'undefined') {
            EventBus.emit('market_offer_cancelled', { offerId, offer, returnDate });
        }

        return { returnDate };
    }

    /**
     * Get all market offers
     */
    getMarketOffers() {
        return {
            buyOffers: Array.from(this.marketOffers.buyOffers.values()),
            sellOffers: Array.from(this.marketOffers.sellOffers.values())
        };
    }

    /**
     * Get player's active offers
     */
    getPlayerOffers(playerId) {
var buyOffers = Array.from(this.marketOffers.buyOffers.values()).filter(offer => offer.playerId === playerId);
var sellOffers = Array.from(this.marketOffers.sellOffers.values()).filter(offer => offer.playerId === playerId);
        return { buyOffers, sellOffers };
    }

    /**
     * Get player's escrow currencies
     */
    getPlayerEscrow(playerId) {
        return this.marketOffers.escrow.get(playerId) || {};
    }

    // ── Currency System ──
    /**
     * Get currency configuration for all 6 currencies
     */
    getCurrencyConfig() {
var config = {};
        for (const [key, currency] of this.currencies.entries()) {
            config[key] = { ...currency };
        }
        return config;
    }

    /**
     * Get the transfer rate (percentage fee) for a currency.
     * Applied when converting this currency to another.
     */
    getCurrencyTransferRate(currencyKey) {
var currency = this.currencies.get(currencyKey);
        return currency ? currency.transferRate : 0;
    }

    /**
     * Get the interest rate (daily percentage) for a currency.
     * Applied to holdings of this currency.
     */
    getCurrencyInterestRate(currencyKey) {
var currency = this.currencies.get(currencyKey);
        return currency ? currency.interestRate : 0;
    }

    /**
     * Get all currency rates (exchange, transfer, interest) for UI display.
     */
    getAllCurrencyRates() {
var rates = {};
        for (const [key, currency] of this.currencies.entries()) {
            rates[key] = {
                exchangeRate: currency.rate,
                transferRate: currency.transferRate,
                interestRate: currency.interestRate
            };
        }
        return rates;
    }

    /**
     * Get balance of a specific currency for the current nation
     */
    getCurrencyBalance(currencyKey) {
        if (!window.Nation) return 0;
    var balances = window.Nation.currencyBalances || {};
        if (balances[currencyKey] !== undefined) {
            return balances[currencyKey];
        }
        // Legacy fallback: epoch maps to money
        if (currencyKey === 'epoch') {
            return window.Nation.money || 0;
        }
        return 0;
    }

    /**
     * Get all currency balances for the current nation
     */
    getAllCurrencyBalances() {
        if (!window.Nation) return {};
        return { ...(window.Nation.currencyBalances || {}), epoch: (window.Nation.currencyBalances && window.Nation.currencyBalances.epoch !== undefined ? window.Nation.currencyBalances.epoch : window.Nation.money ?? 0) };
    }

    /**
     * Convert an amount from one currency to another using current exchange rates
     */
    convertCurrency(amount, fromCurrency, toCurrency) {
        if (fromCurrency === toCurrency) return amount;
var from = this.currencies.get(fromCurrency);
var to = this.currencies.get(toCurrency);
        if (!from || !to) return amount;

        // Exchange rate: how much of toCurrency per 1 unit of fromCurrency
var rate = to.rate / from.rate;
var converted = amount * rate;

        // Apply transfer rate fee from source currency (fluctuating)
var transferFee = converted * (from.transferRate / 100);
        converted -= transferFee;

        return Math.floor(Math.max(0, converted));
    }

    /**
     * Transfer funds between users with automatic currency conversion
     * If sender and receiver use different currencies, converts the amount
     * based on current exchange rates.
     */
    transferCurrency(fromNation, toNation, amount, fromCurrency, toCurrency) {
        if (!fromNation || !toNation) return { ok: false, reason: 'Invalid nation' };
        if (!CURRENCY_KEYS.includes(fromCurrency) || !CURRENCY_KEYS.includes(toCurrency)) {
            return { ok: false, reason: 'Invalid currency' };
        }
    var fromBalances = fromNation.currencyBalances || {};
    var fromBalance = fromBalances[fromCurrency] || (fromCurrency === 'epoch' ? (fromNation.money || 0) : 0);
        if (fromBalance < amount) {
            return { ok: false, reason: 'Insufficient currency' };
        }

        // Deduct from sender
        if (fromNation.currencyBalances) {
            fromNation.currencyBalances[fromCurrency] -= amount;
        } else if (fromCurrency === 'epoch') {
            fromNation.money -= amount;
        }

        // Convert to receiver's currency
    var receivedAmount;
        if (fromCurrency === toCurrency) {
            receivedAmount = amount;
        } else {
            receivedAmount = this.convertCurrency(amount, fromCurrency, toCurrency);
        }

        // Add to receiver
        if (toNation.currencyBalances) {
            toNation.currencyBalances[toCurrency] = (toNation.currencyBalances[toCurrency] || 0) + receivedAmount;
        } else if (toCurrency === 'epoch') {
            toNation.money = (toNation.money || 0) + receivedAmount;
        }

        // Track spending for currency rate dynamics
var currency = this.currencies.get(fromCurrency);
        if (currency) {
            currency.spentRecently += amount;
        }

        if (typeof EventBus !== 'undefined') {
            EventBus.emit('currency_transferred', {
                fromNation: fromNation.nationName,
                toNation: toNation.nationName,
                fromCurrency,
                toCurrency,
                amountSent: amount,
                amountReceived: receivedAmount,
                converted: fromCurrency !== toCurrency
            });
        }

        return {
            ok: true,
            amountSent: amount,
            amountReceived: receivedAmount,
            fromCurrency,
            toCurrency,
            converted: fromCurrency !== toCurrency
        };
    }

    /**
     * Ingest server-provided currency rates + history (spec world-bank-fix,
     * Task 2.4 / Requirement 1.3). Called by the live client whenever a fresh
     * world view payload arrives (ui/live/game.js receive()).
     *
     * @param {object} rates  - worldBank.currencyRates { [key]: Number }
     * @param {object} history - worldBank.currencyHistory { [key]: [{ turn, rate, at }] }
     */
    applyServerRates(rates, history) {
        if (!rates || typeof rates !== 'object') return false;
        let applied = false;
        for (const [key, rate] of Object.entries(rates)) {
            const currency = this.currencies.get(key);
            if (!currency) continue;
            const r = Number(rate);
            if (!Number.isFinite(r)) continue;
            currency.rate = Math.max(25, Math.min(400, r));
            const hist = history && history[key];
            if (Array.isArray(hist) && hist.length) {
                currency.history = hist
                    .filter(h => Number.isFinite(Number(h.rate)))
                    .map(h => ({ rate: Number(h.rate), at: h.at || Date.now() }))
                    .slice(-100);
            }
            applied = true;
        }
        if (applied) {
            this.hasServerRates = true;
            // Keep the exchange-rate indicator reading the server value.
            const epoch = this.currencies.get('epoch');
            this.indicators.exchangeRate = epoch ? epoch.rate / epoch.baseRate : 1.0;
        }
        return applied;
    }

    /**
     * Update currency exchange rates dynamically.
     * Based on: usage count (how many nations use it), circulation (total in circulation),
     * spentRecently (amount spent on buildings/military/upkeep/etc), plus random fluctuation.
     *
     * SPEC world-bank-fix Task 2.4: the server (server/world-currency.js) is
     * the single source of truth for exchange rates. Unless localSimMode is
     * explicitly enabled (offline/local-simulation builds), this method is a
     * NO-OP for the authoritative `rate` field: it never recomputes or
     * overwrites server-provided rates. Derived, non-authoritative fields
     * (transferRate / interestRate fees) still fluctuate locally so
     * money-transfer UI keeps its texture.
     */
    updateCurrencyRates() {
        if (!window.Nation) return;

        if (!this.localSimMode) {
            // Server-authoritative mode: refresh derived fee fields only.
            // `rate` and `history` are owned by the server and applied via
            // applyServerRates() from the world view payload.
            this._fluctuateDerivedCurrencyFields();
            return;
        }

        // Legacy offline/local-sim path (unchanged formula, gated OFF by default).
var nationList = [];
        if (window.Nation) nationList.push(window.Nation);
        if (window.GameEngine && window.GameEngine.nations) {
            for (const n of Object.values(window.GameEngine.nations)) {
                if (!nationList.includes(n)) nationList.push(n);
            }
        }

        for (const [key, currency] of this.currencies.entries()) {
            // Count how many nations use this currency as their primary
var usageCount = 0;
var totalCirculation = 0;
            for (const n of nationList) {
                if (n.currency === key) usageCount++;
var bal = (n.currencyBalances && n.currencyBalances[key]) || (key === 'epoch' ? (n.money || 0) : 0);
                totalCirculation += bal;
            }

            currency.usageCount = usageCount;
            currency.circulation = totalCirculation;

            // Decay spentRecently over time (recent spending window)
            currency.spentRecently = Math.floor(currency.spentRecently * 0.9);

            // Calculate dynamic rate factors
            // Usage factor: more users = more stable/valuable (0.5 to 1.5)
var usageFactor = Math.max(0.5, Math.min(1.5, 1 + (usageCount - 5) * 0.05));

            // Circulation factor: high circulation relative to base = more velocity
var circulationFactor = Math.max(0.5, Math.min(1.5, 1 + Math.log10(Math.max(totalCirculation, 1)) * 0.02));

            // Spending factor: recently spent currency loses value slightly (inflationary pressure)
var spendingFactor = Math.max(0.5, Math.min(1.5, 1 - (currency.spentRecently / 1000000) * 0.1));

            // Random fluctuation (±5%)
var randomFactor = 0.95 + Math.random() * 0.1;

            // Combine factors
var newRate = Math.floor(currency.baseRate * usageFactor * circulationFactor * spendingFactor * randomFactor);
            currency.rate = Math.max(1, newRate);

            // Fluctuate transfer rate (0.1% to 5.0%)
            // Higher economic instability = higher transfer fees
var transferVolatility = 0.85 + Math.random() * 0.3; // ±7.5%
var inflationPressure = this.indicators.inflationRate || 0.02;
            currency.transferRate = Math.max(0.1, Math.min(5.0, currency.transferRate * transferVolatility * (1 + inflationPressure)));

            // Fluctuate interest rate (0.1% to 3.0%)
            // Tied to GDP growth and inflation
var gdpFactor = 1 + (this.indicators.gdpGrowthRate || 0.02);
var interestVolatility = 0.9 + Math.random() * 0.2; // ±10%
            currency.interestRate = Math.max(0.1, Math.min(3.0, currency.interestRate * interestVolatility * gdpFactor));

            // Record history
            currency.history.push({ rate: currency.rate, at: Date.now() });
            if (currency.history.length > 100) currency.history.shift();
        }

        // Update the primary exchange rate indicator
        var epoch = this.currencies.get('epoch');
        this.indicators.exchangeRate = epoch ? epoch.rate / epoch.baseRate : 1.0;
    }

    /**
     * Local fluctuation of NON-authoritative currency fee fields
     * (transferRate / interestRate). Runs in server-authoritative mode so
     * money-transfer fees keep their daily texture without ever touching the
     * server-owned exchange `rate` or its history.
     */
    _fluctuateDerivedCurrencyFields() {
        const inflationPressure = this.indicators.inflationRate || 0.02;
        const gdpFactor = 1 + (this.indicators.gdpGrowthRate || 0.02);
        for (const [, currency] of this.currencies.entries()) {
            const transferVolatility = 0.85 + Math.random() * 0.3; // ±7.5%
            currency.transferRate = Math.max(0.1, Math.min(5.0, currency.transferRate * transferVolatility * (1 + inflationPressure)));

            const interestVolatility = 0.9 + Math.random() * 0.2; // ±10%
            currency.interestRate = Math.max(0.1, Math.min(3.0, currency.interestRate * interestVolatility * gdpFactor));
        }
    }

    /**
     * Record spending for currency rate dynamics (called when money/currency is spent)
     */
    recordCurrencySpending(currencyKey, amount) {
var currency = this.currencies.get(currencyKey);
        if (currency) {
            currency.spentRecently += amount;
        }
    }

    /**
     * Update market prices based on supply and demand (goods and services only)
     */
    updateMarketPrices() {
        for (const [, market] of this.markets.goods.entries()) {
            this.updateMarketPrice(market);
        }
        for (const [, market] of this.markets.services.entries()) {
            this.updateMarketPrice(market);
        }
    }

    /**
     * Update individual market price
     */
    updateMarketPrice(market) {
var supplyDemandRatio = market.supply / Math.max(market.demand, 1);
var baseChange = (1 - supplyDemandRatio) * 0.02;
var volatilityChange = (Math.random() - 0.5) * market.volatility;
var trendChange = market.trend * 0.01;
var totalChange = baseChange + volatilityChange + trendChange;

        market.currentPrice *= (1 + totalChange);
        market.currentPrice = Math.max(
            market.basePrice * 0.1,
            Math.min(market.basePrice * 5.0, market.currentPrice)
        );

        market.trend = market.trend * 0.95 + totalChange * 20;
        market.trend = Math.max(-10, Math.min(10, market.trend));
        market.volume = 0;
    }

    /**
     * Process industry production (resources removed — money/currency only)
     */
    processIndustryProduction() {
        if (!window.Nation) return;

        for (const [industryId, industry] of this.industries.entries()) {
var productionRate = industry.employment * industry.efficiency;

            // Produce output (adds to national stockpile / goods market)
            if (productionRate > 0) {
                industry.produces.forEach(resource => {
var market = this.getMarket(resource);
                    if (market) {
                        market.supply += productionRate;
                    }
                });
            }
        }
    }

    /**
     * Update economic indicators
     */
    updateEconomicIndicators() {
        if (!window.Nation) return;
        this.updateGDPGrowth();
        this.updateInflation();
        this.updateUnemployment();
        this.updateEconomicIndex();
    }

    /**
     * Update GDP growth rate
     */
    updateGDPGrowth() {
        if (!window.Nation) return;
var previousGDP = this.history.gdp.length > 0
            ? this.history.gdp[this.history.gdp.length - 1]
            : window.Nation.gdp;

        if (previousGDP > 0) {
            this.indicators.gdpGrowthRate = (window.Nation.gdp - previousGDP) / previousGDP;
        }

        this.indicators.gdpGrowthRate *= (1 + this.policies.infrastructureSpending / 100);
        this.indicators.gdpGrowthRate *= (1 - this.policies.taxRate / 200);
    }

    /**
     * Update inflation rate (goods and services markets only)
     */
    updateInflation() {
var totalPriceChange = 0;
var marketCount = 0;

        for (const market of this.markets.goods.values()) {
            totalPriceChange += (market.currentPrice - market.basePrice) / market.basePrice;
            marketCount++;
        }
        for (const market of this.markets.services.values()) {
            totalPriceChange += (market.currentPrice - market.basePrice) / market.basePrice;
            marketCount++;
        }

        if (marketCount > 0) {
            this.indicators.inflationRate = totalPriceChange / marketCount;
        }

        this.indicators.inflationRate = Math.max(0, this.indicators.inflationRate);
    }

    /**
     * Update unemployment rate using CitizenJobSystem as the truth source.
     * Falls back to industry-based calculation if CitizenJobSystem unavailable.
     */
    updateUnemployment() {
        if (!window.Nation) return;

        if (window.CitizenJobSystem && window.PopulationSystem) {
var citizens = Array.from(window.PopulationSystem.citizens.values());
var employed = window.CitizenJobSystem.getEmployedCount(citizens);
var unemployed = window.CitizenJobSystem.getUnemployedCount(citizens);
var workforce = employed + unemployed;
            if (workforce > 0) {
                this.indicators.unemploymentRate = unemployed / workforce;
            } else {
                this.indicators.unemploymentRate = 0;
            }
        } else {
            // Fallback: industry-based calculation
var totalEmployment = 0;
            for (const industry of this.industries.values()) {
                totalEmployment += industry.employment;
            }
var population = window.Nation.population || 0;
var workforceSize = population * 0.6;

            if (workforceSize > 0) {
                this.indicators.unemploymentRate = Math.max(0, (workforceSize - totalEmployment) / workforceSize);
            } else {
                this.indicators.unemploymentRate = 0;
            }
        }

        if (this.policies.socialSpending > 20) {
            this.indicators.unemploymentRate *= 0.9;
        }
    }

    /**
     * Update overall economic index
     */
    updateEconomicIndex() {
var index = 100;
        index += this.indicators.gdpGrowthRate * 1000;
var optimalInflation = 0.02;
var inflationDeviation = Math.abs(this.indicators.inflationRate - optimalInflation);
        index -= inflationDeviation * 500;

        index -= this.indicators.unemploymentRate * 200;
        index += this.trade.tradeBalance * 0.01;

        this.indicators.economicIndex = Math.max(0, Math.min(200, index));
    }

    /**
     * Process active economic events (iterate backwards to avoid splice-skip)
     */
    processEconomicEvents() {
        for (let i = this.activeEvents.length - 1; i >= 0; i--) {
var event = this.activeEvents[i];
            event.duration--;

            if (event.duration <= 0) {
                this.removeEventEffects(event);
                this.activeEvents.splice(i, 1);
            } else {
                this.applyEventEffects(event);
            }
        }
    }

    /**
     * Apply economic event effects (track originals for reversal)
     */
    applyEventEffects(event) {
        if (!event.effects) return;
var eventId = event.id || `${event.name}_${Date.now()}`;
var reversal = {};

        Object.entries(event.effects).forEach(([indicator, change]) => {
            if (this.indicators[indicator] !== undefined) {
                if (!this._appliedEventEffects.has(eventId)) {
                    this._appliedEventEffects.set(eventId, {});
                }
var eventEffects = this._appliedEventEffects.get(eventId);
                if (eventEffects[indicator] === undefined) {
                    eventEffects[indicator] = this.indicators[indicator];
                }
                reversal[indicator] = eventEffects[indicator];
                this.indicators[indicator] *= (1 + change);
            }
        });

        if (Object.keys(reversal).length > 0) {
            this._appliedEventEffects.get(eventId).reversal = reversal;
        }
    }

    /**
     * Remove economic event effects (reverse previously applied changes)
     */
    removeEventEffects(event) {
var eventId = event.id || `${event.name}_${Date.now()}`;
var eventEffects = this._appliedEventEffects.get(eventId);

        if (eventEffects && eventEffects.reversal) {
            Object.entries(eventEffects.reversal).forEach(([indicator, originalValue]) => {
                this.indicators[indicator] = originalValue;
            });
        }

        this._appliedEventEffects.delete(eventId);

        if (typeof EventBus !== 'undefined') {
            EventBus.emit('economic_event_ended', { event });
        }
    }

    /**
     * Record economic history for analysis
     */
    recordEconomicHistory() {
        if (!window.Nation) return;

        this.history.gdp.push(window.Nation.gdp);
        if (this.history.gdp.length > this.history.maxHistoryLength) {
            this.history.gdp.shift();
        }

        this.history.inflation.push(this.indicators.inflationRate);
        if (this.history.inflation.length > this.history.maxHistoryLength) {
            this.history.inflation.shift();
        }

        this.history.unemployment.push(this.indicators.unemploymentRate);
        if (this.history.unemployment.length > this.history.maxHistoryLength) {
            this.history.unemployment.shift();
        }
    }

    /**
     * Calculate monthly statistics
     */
    calculateMonthlyStatistics() {
var monthLength = 30;

        if (this.history.gdp.length >= monthLength) {
var recentGDP = this.history.gdp.slice(-monthLength);
var avgGrowth = 0;
var count = 0;
            for (let index = 1; index < recentGDP.length; index++) {
                avgGrowth += (recentGDP[index] - recentGDP[index - 1]) / recentGDP[index - 1];
                count++;
            }
            if (count > 0) avgGrowth /= count;

            if (typeof EventBus !== 'undefined') {
                EventBus.emit('monthly_economic_report', {
                    averageGrowth: avgGrowth,
                    currentIndicators: { ...this.indicators },
                    tradeBalance: this.trade.tradeBalance,
                    currencies: this.getCurrencyConfig()
                });
            }
        }
    }

    /**
     * Get market data for good or service
     */
    getMarket(item) {
        return this.markets.goods.get(item) || this.markets.services.get(item);
    }

    /**
     * Set tax rate
     */
    setTaxRate(rate) {
var oldValue = this.policies.taxRate;
        this.policies.taxRate = Math.max(0, Math.min(100, rate));

        if (typeof EventBus !== 'undefined') {
            EventBus.emit('policy_changed', { policy: 'taxRate', oldValue, newValue: rate });
        }
    }

    /**
     * Get economic overview
     */
    getEconomicOverview() {
var currencies = {};
        for (const [key, currency] of this.currencies.entries()) {
            currencies[key] = {
                rate: currency.rate,
                baseRate: currency.baseRate,
                circulation: currency.circulation,
                usageCount: currency.usageCount,
                symbol: currency.symbol || key,
                abbrev: currency.abbrev || key.toUpperCase()
            };
        }

        return {
            indicators: { ...this.indicators },
            policies: { ...this.policies },
            trade: {
                balance: this.trade.tradeBalance,
                imports: Object.fromEntries(this.trade.imports),
                exports: Object.fromEntries(this.trade.exports)
            },
            markets: {
                goods: Object.fromEntries(
                    Array.from(this.markets.goods.entries()).map(([k, v]) => [k, {
                        price: v.currentPrice,
                        change: ((v.currentPrice - v.basePrice) / v.basePrice * 100).toFixed(1) + '%'
                    }])
                ),
                services: Object.fromEntries(
                    Array.from(this.markets.services.entries()).map(([k, v]) => [k, {
                        price: v.currentPrice,
                        change: ((v.currentPrice - v.basePrice) / v.basePrice * 100).toFixed(1) + '%'
                    }])
                )
            },
            currencies,
            activeEvents: this.activeEvents.length
        };
    }

    /**
     * Reset market prices to base values
     */
    resetMarketPrices() {
        for (const market of this.markets.goods.values()) {
            market.currentPrice = market.basePrice;
            market.trend = 0;
            market.volume = 0;
        }
        for (const market of this.markets.services.values()) {
            market.currentPrice = market.basePrice;
            market.trend = 0;
            market.volume = 0;
        }
    }

    /**
     * Get state for saving
     */
    getState() {
        return {
            indicators: { ...this.indicators },
            policies: { ...this.policies },
            markets: {
                goods: Object.fromEntries(this.markets.goods),
                services: Object.fromEntries(this.markets.services)
            },
            currencies: Object.fromEntries(this.currencies),
            industries: Object.fromEntries(this.industries),
            activeEvents: [...this.activeEvents],
            history: {
                gdp: [...this.history.gdp],
                inflation: [...this.history.inflation],
                unemployment: [...this.history.unemployment]
            },
            marketOffers: {
                buyOffers: Object.fromEntries(this.marketOffers.buyOffers),
                sellOffers: Object.fromEntries(this.marketOffers.sellOffers),
                escrow: Object.fromEntries(this.marketOffers.escrow),
                pendingCancellations: Object.fromEntries(this.marketOffers.pendingCancellations)
            },
            nextOfferId: this.nextOfferId
        };
    }

    /**
     * Set state from save data
     */
    setState(state) {
        if (state.indicators) Object.assign(this.indicators, state.indicators);
        if (state.policies) Object.assign(this.policies, state.policies);
        if (state.markets) {
            if (state.markets.goods) this.markets.goods = new Map(Object.entries(state.markets.goods));
            if (state.markets.services) this.markets.services = new Map(Object.entries(state.markets.services));
        }
        if (state.currencies) {
            this.currencies = new Map(Object.entries(state.currencies));
        }
        if (state.industries) this.industries = new Map(Object.entries(state.industries));
        if (state.activeEvents) this.activeEvents = [...state.activeEvents];
        if (state.history) {
            if (state.history.gdp) this.history.gdp = [...state.history.gdp];
            if (state.history.inflation) this.history.inflation = [...state.history.inflation];
            if (state.history.unemployment) this.history.unemployment = [...state.history.unemployment];
        }
        if (state.marketOffers) {
            if (state.marketOffers.buyOffers) {
                this.marketOffers.buyOffers = new Map(Object.entries(state.marketOffers.buyOffers));
            }
            if (state.marketOffers.sellOffers) {
                this.marketOffers.sellOffers = new Map(Object.entries(state.marketOffers.sellOffers));
            }
            if (state.marketOffers.escrow) {
                this.marketOffers.escrow = new Map(Object.entries(state.marketOffers.escrow));
            }
            if (state.marketOffers.pendingCancellations) {
                this.marketOffers.pendingCancellations = new Map(Object.entries(state.marketOffers.pendingCancellations));
            }
        }
        if (state.nextOfferId) this.nextOfferId = state.nextOfferId;
    }

    /**
     * Perform annual economic review
     */
    performAnnualEconomicReview() { }

    /**
     * Update long-term economic trends
     */
    updateLongTermTrends() { }

    /**
     * Process economic cycles (boom/bust)
     */
    processEconomicCycles() { }

    /**
     * Generate annual economic report
     */
    generateAnnualReport() {
var report = {
            year: new Date().getFullYear(),
            indicators: { ...this.indicators },
            performance: {
                gdpGrowth: this.indicators.gdpGrowthRate,
                inflation: this.indicators.inflationRate,
                unemployment: this.indicators.unemploymentRate
            },
            tradeBalance: this.trade.tradeBalance,
            majorEvents: this.activeEvents.length,
            currencies: this.getCurrencyConfig()
        };

        if (typeof EventBus !== 'undefined') {
            EventBus.emit('annual_economic_report', { report });
        }
        return report;
    }

    /**
     * Handle policy changes
     */
    handlePolicyChanged(data) {
        if (typeof EventBus !== 'undefined') {
            console.log(`Economic policy changed: ${data.policy} = ${data.newValue}`);
        }
    }

    /**
     * Process corporate activities
     */
    processCorporateActivities() { }

    /**
     * Update employment statistics
     */
    updateEmployment() { }

    /**
     * Handle monthly economic updates
     */
    handleMonthPassed(data) {
        this.calculateMonthlyStatistics();
        this.processCorporateActivities();
        this.updateEmployment();
        // Economic events are now owned by EventsSystem (core/events-system.js)
    }

    /**
     * Handle yearly economic updates
     */
    handleYearPassed(data) {
        this.performAnnualEconomicReview();
        this.updateLongTermTrends();
        this.processEconomicCycles();
        this.generateAnnualReport();
    }

    /**
     * Destroy the economy system
     */
    destroy() {
        if (typeof EventBus !== 'undefined') {
var dayEvent = typeof GameEvents !== 'undefined' ? GameEvents.DAY_PASSED : 'day_passed';
var monthEvent = typeof GameEvents !== 'undefined' ? GameEvents.MONTH_PASSED : 'month_passed';
var yearEvent = typeof GameEvents !== 'undefined' ? GameEvents.YEAR_PASSED : 'year_passed';

            EventBus.off(dayEvent, this.handleDayPassed, this);
            EventBus.off(monthEvent, this.handleMonthPassed, this);
            EventBus.off(yearEvent, this.handleYearPassed, this);
            EventBus.off('policy_changed', this.handlePolicyChanged, this);
        }

        this.isInitialized = false;
        console.log('Economy System destroyed');
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { EconomySystem };
} else if (typeof window !== 'undefined') {
    window.EconomySystem = EconomySystem;
}



