/**
 * World Bank System - AI-driven bank for loans and currency investments
 * Resources removed - money-only economy. Currency system added.
 * Currency exchange rates are owned by EconomySystem (single source of truth).
 * World Bank also controls interest rates for stacked taxes and unpaid bills.
 * World Bank funds the World Lottery System with interest and territory tax revenue.
 */

// 6 Currency types (canonical config, mirrored in economy-system.js)
var CURRENCIES = {
  epoch:   { key: 'epoch',   name: 'Epoch',   abbrev: 'EPC', symbol: '⏳', baseRate: 100_000 },
  imperium: { key: 'imperium', name: 'Imperium', abbrev: 'IMP', symbol: '⚜', baseRate: 100_000 },
  accord: { key: 'accord', name: 'Accord', abbrev: 'ACC', symbol: '🤝', baseRate: 100_000 },
  tally: { key: 'tally', name: 'Tally', abbrev: 'TLY', symbol: '📝', baseRate: 100_000 },
  aegis: { key: 'aegis', name: 'Aegis', abbrev: 'AGS', symbol: '🛡️', baseRate: 100_000 },
  demesne: { key: 'demesne', name: 'Demesne', abbrev: 'DEM', symbol: '🏰', baseRate: 100_000 },
};

// Thresholds for interest compounding
var TAX_STACK_THRESHOLD = 12;   // Interest starts applying at 12 stacked turns
var TAX_COMPOUND_INTERVAL = 6;  // Compounds every 6 turns after threshold
var BILL_STACK_THRESHOLD = 24;  // Interest starts applying at 24 stacked turns
var BILL_COMPOUND_INTERVAL = 12;// Compounds every 12 turns after threshold

class WorldBankSystem {
    constructor() {
        this.isInitialized = false;
        this.loanRate = 0.15; // 15% of income per turn
        this.maxLoanMultiplier = 5; // income * multiplier
        this.currencies = {};
        // ── Server rate authority (spec world-bank-fix, Task 2.4) ──
        // Exchange rates are computed by the server (server/world-currency.js
        // CurrencyManager) and shipped to this client via the world view
        // payload (worldBank.currencyRates / worldBank.currencyHistory).
        // applyServerRates() ingests them; the browser NEVER recomputes or
        // overwrites them. Static CURRENCIES config is only a fallback for
        // offline/local-sim builds with no server data.
        this.hasServerRates = false;
        this._lastServerRates = null;
        this._lastServerHistory = null;
        // Tracking territory purchases for tax calculation
        this.territoryPurchaseCounts = {}; // nation.id -> { count: number, lastPurchaseDay: number }
        this.globalTerritoryPurchaseCount = 0;
        this.globalTerritoryPurchaseTurns = {}; // turnNumber -> count
        // ── World Lottery integration ──
        this.bindEvents();
    }
    bindEvents() {
        if (typeof EventBus !== 'undefined') {
            EventBus.on('day_passed', this._onDayPassed.bind(this));
        }
    }

    _onDayPassed() {
        // SPEC world-bank-fix Task 2.4: exchange rates are computed by the
        // server (server/world-currency.js CurrencyManager) and shipped to
        // this client via the world view payload. The browser NEVER mutates
        // authoritative rate values, so the old syncCurrencyRates() +
        // updateCurrencyRates() mutation chain is gone. Rates arrive through
        // applyServerRates() whenever a fresh world view is received.
        // 1. Refresh the local rate cache (read-only: copies server-synced
        //    rates, does not compute or adjust anything).
        this.syncCurrencyRates();
        // 2. Process loan repayments for every nation (player + AI).
        this.processLoanRepayments();
        // 3. Advance World Lottery drawing schedule (1 drawing per real-life week).
var lottery = this._getLottery();
        if (lottery) {
            lottery._onDayPassed();
        }
    }
    initialize() {
        if (this.isInitialized) return;
        this.isInitialized = true;
        console.log('World Bank System initialized (server-authoritative currency rates)');
        // Seed currency balances on the nation if EconomySystem owns them.
        if (window.EconomySystem && typeof window.EconomySystem.initializeCurrencies === 'function') {
            window.EconomySystem.initializeCurrencies();
        }
    }
    /**
     * Get currency configuration. Server-provided rates (ingested via
     * applyServerRates, SPEC world-bank-fix Task 2.4) take precedence, then
     * EconomySystem's server-synced cache, then the static CURRENCIES config.
     */
    getCurrencyConfig() {
        if (this.hasServerRates && this.currencies && Object.keys(this.currencies).length) {
            const config = {};
            for (const [key, cur] of Object.entries(this.currencies)) {
                config[key] = { ...cur };
            }
            return config;
        }
        if (window.EconomySystem && typeof window.EconomySystem.getCurrencyConfig === 'function') {
            return window.EconomySystem.getCurrencyConfig();
        }
var config = {};
        for (const [key, cfg] of Object.entries(CURRENCIES)) {
            config[key] = { ...cfg };
        }
        return config;
    }
    /**
     * Initialize currency state in world. Delegates to EconomySystem if available.
     */
    initWorldCurrencies(worldState) {
        if (window.EconomySystem && typeof window.EconomySystem.initializeCurrencies === 'function') {
            window.EconomySystem.initializeCurrencies();
            if (window.Nation && !window.Nation.currencyBalances) {
                window.EconomySystem.getAllCurrencyBalances(); // triggers seeding in getAllCurrencyBalances
            }
            return;
        }

        if (!worldState.currencies) {
            worldState.currencies = {};
        }
        for (const [key, cfg] of Object.entries(CURRENCIES)) {
            if (!worldState.currencies[key]) {
                worldState.currencies[key] = {
                    key: cfg.key,
                    name: cfg.name,
                    abbrev: cfg.abbrev,
                    symbol: cfg.symbol,
                    rate: cfg.baseRate,
                    history: [{ rate: cfg.baseRate, at: Date.now() }],
                };
            }
        }
    }
    /**
     * SPEC world-bank-fix Task 2.4: Ingest server-provided currency rates and
     * history from a world view payload. Called whenever the client receives a
     * fresh world view (ui/live/game.js receive()). The server
     * (server/world-currency.js) is the single source of truth; this method
     * only READS its values into this.currencies — it never computes,
     * adjusts, or overwrites rates.
     *
     * @param {object} viewData - the world view payload (or its worldBank
     *                            section). Reads viewData.worldBank.currencyRates /
     *                            currencyHistory, or viewData.currencyRates /
     *                            currencyHistory when passed the section itself.
     * @returns {boolean} true when server rates were applied
     */
    applyServerRates(viewData) {
        if (!viewData || typeof viewData !== 'object') return false;
        const wb = (viewData.worldBank && typeof viewData.worldBank === 'object')
            ? viewData.worldBank
            : viewData;
        const rates = wb.currencyRates;
        if (!rates || typeof rates !== 'object') return false;
        const history = wb.currencyHistory;
        let applied = false;
        for (const [key, rawRate] of Object.entries(rates)) {
            const cfg = CURRENCIES[key];
            if (!cfg) continue;
            const rate = Number(rawRate);
            if (!Number.isFinite(rate)) continue;
            const prev = this.currencies[key] || {};
            const hist = Array.isArray(history && history[key])
                ? history[key]
                      .filter(h => h && Number.isFinite(Number(h.rate)))
                      .map(h => ({ turn: Number(h.turn) || 0, rate: Number(h.rate), at: h.at || Date.now() }))
                      .slice(-90)
                : (Array.isArray(prev.history) ? prev.history : []);
            this.currencies[key] = {
                ...cfg,
                rate: Math.max(25, Math.min(400, rate)),
                history: hist,
            };
            applied = true;
        }
        if (applied) {
            this.hasServerRates = true;
            this._lastServerRates = { ...rates };
            this._lastServerHistory = history ? JSON.parse(JSON.stringify(history)) : null;
        }
        return applied;
    }

    /**
     * Refresh the local currency cache. READ-ONLY with respect to rate values
     * (SPEC world-bank-fix Task 2.4): copies the server-synced rates that
     * EconomySystem holds (or falls back to the static CURRENCIES config when
     * no server data exists). Does NOT apply usage factors, does NOT append
     * history, does NOT recompute anything.
     */
    syncCurrencyRates() {
        if (window.EconomySystem && typeof window.EconomySystem.getCurrencyConfig === 'function') {
            const liveConfig = window.EconomySystem.getCurrencyConfig();
            for (const [key, currency] of Object.entries(liveConfig)) {
                const rate = Number(currency.rate);
                if (!Number.isFinite(rate)) continue;
                const prev = this.currencies[key] || {};
                // Preserve server-derived history; never push client-side entries.
                const hist = (Array.isArray(prev.history) && prev.history.length)
                    ? prev.history
                    : (Array.isArray(currency.history) ? currency.history : []);
                this.currencies[key] = {
                    ...currency,
                    rate: Math.max(25, Math.min(400, rate)),
                    history: hist,
                };
            }
            return;
        }

        // Fallback: no EconomySystem, no server data. Seed the static config
        // once so downstream readers have a shape to work with. Rates stay at
        // baseRate (100) — the browser never invents dynamics.
        if (Object.keys(this.currencies).length === 0) {
            for (const [key, cfg] of Object.entries(CURRENCIES)) {
                this.currencies[key] = {
                    ...cfg,
                    rate: cfg.baseRate,
                    history: [{ rate: cfg.baseRate, at: Date.now() }],
                };
            }
        }
    }
    /**
     * SPEC world-bank-fix Task 2.4: NO-OP passthrough for the authoritative
     * `rate` field. Kept because older call sites may still invoke it. The
     * server owns rates; EconomySystem.updateCurrencyRates() is itself gated
     * to derived-fee fluctuation only unless localSimMode is explicitly
     * enabled (offline/local-sim builds, off by default), so delegating is
     * safe — but this method itself never mutates rate values.
     */
    updateCurrencyRates(worldState, nations) {
        // Deliberately does nothing to rate values. Refresh the read-only
        // cache so any stale local reads pick up the latest server rates.
        this.syncCurrencyRates();
    }

    // ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
    // GLOBAL INFLUENCE ON INTEREST RATES & TAXES
    // ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

    /**
     * Safely access the GlobalWorld singleton.
     */
    _getGlobalWorld() {
        return window.GlobalWorld || null;
    }

    /**
     * Dynamically access the live World Lottery instance.
     * game-engine.js may reassign window.WorldLottery after WorldBank is constructed,
     * so we must not cache the reference.
     */
    _getLottery() {
        return window.WorldLottery || null;
    }

    /**
     * Calculate the percent of world population that is taxable (or will be soon).
     * Taxable: youngAdult, adult, middleAged, older + teen (will be taxable soon, 7-14 days).
     * Non-taxable: newborn, infant, toddler, child + senior, elderly (won't be taxable soon).
     */
    _getTaxablePopulationPct() {
var gw = this._getGlobalWorld();
        if (!gw || !gw.populationDemographics) return 50;
var demo = gw.populationDemographics;
var total = demo.totalPopulation || 0;
        if (total <= 0) return 50;
var taxable =
            (demo.youngAdult && demo.youngAdult.totalCount || 0) +
            (demo.adult && demo.adult.totalCount || 0) +
            (demo.middleAged && demo.middleAged.totalCount || 0) +
            (demo.older && demo.older.totalCount || 0) +
            (demo.teen && demo.teen.totalCount || 0);

        return (taxable / total) * 100;
    }

    /**
     * Combined global multiplier for interest rates that should RISE
     * (loans, bills, territory tax). Returns 1.0 = neutral, >1 = rise, <1 = fall.
     * Capped between 0.5 and 2.0.
     */
    getGlobalRiseMultiplier() {
var gw = this._getGlobalWorld();
        if (!gw) return 1.0;
var rise = 0;

        // ── Global War ──
var warPct = gw.warStats && gw.warStats.warPercentage || 0;
        if (warPct >= 95) rise += 0.25;
        else if (warPct >= 75) rise += 0.15;
        else if (warPct >= 66) rise += 0.10;
        else if (warPct >= 50) rise += 0.07;
        else if (warPct >= 33) rise += 0.03;

        // ── Global Peace ──
var peacePct = gw.warStats && gw.warStats.peacePercentage || 0;
        if (peacePct >= 100) rise += 0.20;
        else if (peacePct >= 92) rise += 0.15;
        else if (peacePct >= 84) rise += 0.10;
        else if (peacePct >= 76) rise += 0.07;
        else if (peacePct >= 68) rise += 0.03;

        // ── Global Disease ──
var diseasePct = gw.globalAverages && gw.globalAverages.disease || 0;
var minorPct = gw.diseaseStats && gw.diseaseStats.pctWithMinorDisease || 0;
var majorPct = gw.diseaseStats && gw.diseaseStats.pctWithMajorDisease || 0;

        if (diseasePct >= 100) rise += 0.20;
        else if (diseasePct >= 75) rise += 0.12;
        else if (diseasePct >= 50) rise += 0.05;

        if (majorPct > 0) {
            rise += 0.05;
        } else if (minorPct > 0) {
            rise += 0.02;
        }

        // ── Global Crime ──
var crimePct = gw.globalAverages && gw.globalAverages.crime || 0;
        if (crimePct >= 81) rise += 0.20;
        else if (crimePct >= 61) rise += 0.12;
        else if (crimePct >= 41) rise += 0.05;
        else if (crimePct >= 21) rise += 0.00;
        else if (crimePct >= 0) rise -= 0.05;

        // ── Global Population Demographics ──
var taxablePct = this._getTaxablePopulationPct();
        if (taxablePct < 30) rise += 0.20;
        else if (taxablePct < 50) rise += 0.10;
        else if (taxablePct > 70) rise -= 0.10;
        else if (taxablePct > 50) rise -= 0.05;

        return Math.max(0.5, Math.min(2.0, 1 + rise));
    }

    /**
     * Global multiplier for TAX interest rates (opposite of bills/loans).
     * When global factors say rates rise, tax rates fall (and vice versa).
     */
    getGlobalTaxMultiplier() {
var rise = this.getGlobalRiseMultiplier();
        return Math.max(0.5, Math.min(2.0, 1 / rise));
    }

    /**
     * Get currency usage factor based on % of world nations using this currency.
     * More users = more stable/valuable currency = higher rate.
     * Returns factor 0.85 to 1.15.
     */
    getGlobalCurrencyUsageFactor(currencyKey) {
var gw = this._getGlobalWorld();
        if (!gw || !gw.currencyStats) return 1.0;
var stats = gw.currencyStats[currencyKey];
        if (!stats) return 1.0;
var pct = stats.pctOfNations || 0;
        return 0.85 + (pct / 100) * 0.30;
    }

    /**
     * Get the effective loan rate including global rise influence.
     */
    getEffectiveLoanRate() {
var rate = this.loanRate * this.getGlobalRiseMultiplier();
        // Apply World Lottery rate impact (bank payouts raise rates)
var lottery = this._getLottery();
        if (lottery) {
            rate *= lottery.getRateImpactMultiplier();
        }
        return rate;
    }

    // ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
    // INTEREST RATE CALCULATIONS (Taxes & Bills)
    // ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

    /**
     * Get all nations that use a specific currency as their primary currency
     */
    getNationsOnCurrency(currencyKey) {
var nations = [];
        if (!window.Nation || !currencyKey) return nations;
        // Check the current nation
        if (window.Nation.currency === currencyKey) {
            nations.push(window.Nation);
        }
        // Check if there are other tracked nations
        if (window.GameEngine && window.GameEngine.nations) {
            for (const [id, n] of Object.entries(window.GameEngine.nations)) {
                if (n.currency === currencyKey && n.id !== window.Nation.id) {
                    nations.push(n);
                }
            }
        }
        return nations;
    }

    /**
     * Get total number of nations in the game
     */
    getTotalNations() {
var count = 1; // At least the current nation
        if (window.GameEngine && window.GameEngine.nations) {
            count = Math.max(count, Object.keys(window.GameEngine.nations).length);
        }
        return count;
    }

    /**
     * Get nations on a currency that have stacked taxes (stackedTaxesTurns > 0)
     */
    getNationsWithStackedTaxesOnCurrency(currencyKey) {
var nationsOnCurrency = this.getNationsOnCurrency(currencyKey);
        return nationsOnCurrency.filter(n => (n.stackedTaxesTurns || 0) > 0);
    }

    /**
     * Get nations on a currency that have unpaid bills (stackedBillsTurns > 0)
     */
    getNationsWithStackedBillsOnCurrency(currencyKey) {
var nationsOnCurrency = this.getNationsOnCurrency(currencyKey);
        return nationsOnCurrency.filter(n => (n.stackedBillsTurns || 0) > 0);
    }

    /**
     * Calculate currency volatility from other currencies (rising/falling)
     * Measures how much other currency rates have changed from their base rates
     */
    getOtherCurrencyVolatility(currencyKey) {
var config = this.getCurrencyConfig();
        if (!config || Object.keys(config).length <= 1) return 0;
var totalVolatility = 0;
var count = 0;
        for (const [key, currency] of Object.entries(config)) {
            if (key === currencyKey) continue;
var baseRate = currency.baseRate || 100;
var currentRate = currency.rate || currency.baseRate || 100;
            if (!baseRate || baseRate <= 0) continue;
var change = Math.abs(currentRate - baseRate) / baseRate;
            totalVolatility += change;
            count++;
        }
        return count > 0 ? totalVolatility / count : 0;
    }

    // ══════════════════════════════════════════════════════════════════════════════════════════════════════
    // CURRENCY TAX RATES (land / infra purchases) — fluctuating, based on existing calculateTaxInterestRate
    // ══════════════════════════════════════════════════════════════════════════════════════════════════════

    /**
     * Get the purchase tax rate for a currency (applied to land & infra base cost).
     * Uses the existing fluctuating calculateTaxInterestRate which is based on:
     *   - currency usage (how many nations use this currency)
     *   - stacked taxes on that currency
     *   - currency volatility (other currencies rising/falling)
     *   - global tax influence + World Lottery rate impact
     * Revenue is routed to the World Lottery pool by the purchasing system.
     * @param {string} currencyKey
     * @returns {number} decimal rate (e.g. 0.05 = 5%)
     */
    getCurrencyTaxRate(currencyKey) {
        if (!currencyKey) return 0;
        // Build a minimal nation-like object so calculateTaxInterestRate can read the currency
var pseudoNation = { currency: currencyKey };
        return this.calculateTaxInterestRate(pseudoNation);
    }

    /**
     * Get the purchase tax rate for a nation's primary currency.
     * Uses the existing fluctuating calculateTaxInterestRate.
     * @param {object} nation
     * @returns {number} decimal rate
     */
    getCurrencyTaxRateForNation(nation) {
        if (!nation) return 0;
        return this.calculateTaxInterestRate(nation);
    }

    // ══════════════════════════════════════════════════════════════════════════════════════════════════════
    // WORLD AVERAGE MONITORING (land & infra)
    // ══════════════════════════════════════════════════════════════════════════════════════════════════════

    /**
     * Gather all tracked nations (player + AI) for world-average calculations.
     * @returns {Array<object>}
     */
    getAllNations() {
var nations = [];
var seen = new Set();
        if (window.GameEngine && window.GameEngine.nations) {
            for (const [id, n] of Object.entries(window.GameEngine.nations)) {
                if (seen.has(id)) continue;
                seen.add(id);
                nations.push(n);
            }
        }
        if (window.Nation && !seen.has(window.Nation.id)) {
            nations.push(window.Nation);
        }
        return nations;
    }

    /**
     * World average land (miles) across all nations.
     * @returns {number}
     */
    getWorldAverageLand() {
var nations = this.getAllNations();
        if (nations.length === 0) return 0;
var total = 0;
        for (const n of nations) total += (n.land || 0);
        return total / nations.length;
    }

    /**
     * World average infrastructure across all nations.
     * @returns {number}
     */
    getWorldAverageInfra() {
var nations = this.getAllNations();
        if (nations.length === 0) return 0;
var total = 0;
        for (const n of nations) total += (n.infra || 0);
        return total / nations.length;
    }

    /**
     * Calculate tax interest rate for a nation's currency.
     * Complex formula based on:
     *   - Amount of nations on that currency
     *   - Amount of nations on that currency with stacked taxes
     *   - Other currencies' rising/falling values
     *
     * Returns a decimal rate (e.g., 0.025 = 2.5%)
     */
    calculateTaxInterestRate(nation) {
        if (!nation || !nation.currency) return 0;
var currencyKey = nation.currency;
var config = this.getCurrencyConfig();
var currencyConfig = config[currencyKey];
        if (!currencyConfig) return 0;
var baseRate = 0.005; // 0.5% base interest rate

        // Factor 1: Currency usage - more nations on currency = more stable = lower rate
var nationsOnCurrency = this.getNationsOnCurrency(currencyKey).length;
var totalNations = Math.max(this.getTotalNations(), 1);
var usageFactor = nationsOnCurrency / totalNations; // 0 to 1

        // Factor 2: Stacked taxes - more nations stacking taxes = higher demand = higher rate
var nationsWithStackedTaxes = this.getNationsWithStackedTaxesOnCurrency(currencyKey).length;
var stackedFactor = nationsOnCurrency > 0 ? nationsWithStackedTaxes / nationsOnCurrency : 0; // 0 to 1

        // Factor 3: Other currencies rising/falling = uncertainty = higher rate
var volatilityFactor = this.getOtherCurrencyVolatility(currencyKey); // 0 to ~1+

        // Combined rate calculation
        // Base rate increases with usage, stacking, and volatility
var rate = baseRate * (1 + usageFactor * 0.5) * (1 + stackedFactor * 1.0) * (1 + volatilityFactor * 0.5);

        // Apply global tax influence (opposite of bills/loans: when global rates rise, taxes fall)
        rate = rate * this.getGlobalTaxMultiplier();

        // Apply World Lottery rate impact (inverse for taxes: bank payouts lower tax rates)
var lottery = this._getLottery();
        if (lottery) {
            rate = rate / lottery.getRateImpactMultiplier();
        }

        // Cap at reasonable maximum
        return Math.min(Math.max(rate, 0), 0.15); // 0% to 15%
    }

    /**
     * Calculate bill interest rate for a nation's currency.
     * Always higher than tax interest rate to discourage bill stacking.
     *
     * Returns a decimal rate (e.g., 0.050 = 5.0%)
     */
    calculateBillInterestRate(nation) {
var taxRate = this.calculateTaxInterestRate(nation);
        // Bills must always be higher than taxes: at least 1.5x tax rate + 1% minimum gap
var billRate = taxRate * 1.5 + 0.01;

        // Apply global rise influence (bills rise with global instability)
        billRate = billRate * this.getGlobalRiseMultiplier();

        // Apply World Lottery rate impact (bank payouts raise bill rates)
var lottery = this._getLottery();
        if (lottery) {
            billRate = billRate * lottery.getRateImpactMultiplier();
        }

        // Cap at reasonable maximum
        return Math.min(Math.max(billRate, 0), 0.30); // 0% to 30%
    }

    /**
     * Calculate compound interest for stacked taxes.
     * Interest starts applying when stackedTaxesTurns >= TAX_STACK_THRESHOLD (12).
     * Compounds every TAX_COMPOUND_INTERVAL (6) turns after threshold.
     *
     * @param {number} stackedAmount - The stacked tax amount
     * @param {number} stackedTurns - How many turns it's been stacked
     * @param {number} rate - The interest rate (decimal)
     * @returns {number} - Interest amount to add
     */
    calculateTaxInterest(stackedAmount, stackedTurns, rate) {
        if (stackedTurns < TAX_STACK_THRESHOLD || rate <= 0 || stackedAmount <= 0) return 0;

        // Calculate how many compounding periods have passed
var turnsPastThreshold = stackedTurns - TAX_STACK_THRESHOLD;
var compoundCount = Math.floor(turnsPastThreshold / TAX_COMPOUND_INTERVAL);

        // Compound interest: amount * rate * compoundCount
        // Each compound period adds rate * amount
var interest = stackedAmount * rate * compoundCount;

        return interest;
    }

    /**
     * Calculate compound interest for unpaid bills.
     * Interest starts applying when stackedBillsTurns >= BILL_STACK_THRESHOLD (24).
     * Compounds every BILL_COMPOUND_INTERVAL (12) turns after threshold.
     *
     * @param {number} stackedAmount - The stacked bill amount
     * @param {number} stackedTurns - How many turns it's been stacked
     * @param {number} rate - The interest rate (decimal)
     * @returns {number} - Interest amount to add
     */
    calculateBillInterest(stackedAmount, stackedTurns, rate) {
        if (stackedTurns < BILL_STACK_THRESHOLD || rate <= 0 || stackedAmount <= 0) return 0;

        // Calculate how many compounding periods have passed
var turnsPastThreshold = stackedTurns - BILL_STACK_THRESHOLD;
var compoundCount = Math.floor(turnsPastThreshold / BILL_COMPOUND_INTERVAL);

        // Compound interest: amount * rate * compoundCount
var interest = stackedAmount * rate * compoundCount;

        return interest;
    }

    /**
     * Get interest rate info for UI display
     */
    getInterestRateInfo(nation) {
        if (!nation || !nation.currency) {
            return {
                currencyKey: 'epoch',
                taxRate: 0,
                billRate: 0,
                taxRatePercent: '0.00',
                billRatePercent: '0.00',
                taxStackThreshold: TAX_STACK_THRESHOLD,
                taxCompoundInterval: TAX_COMPOUND_INTERVAL,
                billStackThreshold: BILL_STACK_THRESHOLD,
                billCompoundInterval: BILL_COMPOUND_INTERVAL,
                nationsOnCurrency: 0,
                totalNations: this.getTotalNations(),
            };
        }
var currencyKey = nation.currency;
var taxRate = this.calculateTaxInterestRate(nation);
var billRate = this.calculateBillInterestRate(nation);

        return {
            currencyKey,
            taxRate,
            billRate,
            taxRatePercent: (taxRate * 100).toFixed(2),
            billRatePercent: (billRate * 100).toFixed(2),
            taxStackThreshold: TAX_STACK_THRESHOLD,
            taxCompoundInterval: TAX_COMPOUND_INTERVAL,
            billStackThreshold: BILL_STACK_THRESHOLD,
            billCompoundInterval: BILL_COMPOUND_INTERVAL,
            nationsOnCurrency: this.getNationsOnCurrency(currencyKey).length,
            totalNations: this.getTotalNations(),
        };
    }

    // ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
    // LOAN SYSTEM (Existing)
    // ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

    /**
     * Get loan limit based on nation tax revenue and days played.
     *
     * @deprecated spec world-bank-fix Req 4.3 — the server is now authoritative
     * over the loan limit.  `World.loanLimitFor(n)` computes
     * max(90 × taxRevenue, 250_000) minus active-loan owed total and exposes
     * the result as `worldBank.loanLimit` in the view payload.  The client
     * loan modal (`ui/components/modals/world-modals.js loanModalContent`)
     * renders `wb.loanLimit` verbatim.  Do NOT call this method from any
     * UI render path — use the server-provided value instead.
     */
    getLoanLimit(nation) {
var income = nation?.taxRevenue || 0;
var playDays = 1;
        if (nation?.foundedDay) {
var founded = typeof nation.foundedDay === 'number'
                ? nation.foundedDay
                : new Date(nation.foundedDay).getTime();
            if (founded > 1e12) {
                // Timestamp: convert ms to days
                playDays = Math.max(1, Math.floor((Date.now() - founded) / 86400000));
            } else if (window.TimeSystem && typeof window.TimeSystem.currentDay === 'number') {
                // Game-day integer
                playDays = Math.max(1, Math.floor(window.TimeSystem.currentDay - founded));
            } else {
                playDays = 1;
            }
        }
var multiplier = Math.min(this.maxLoanMultiplier, 1 + playDays * 0.1);
        return Math.floor(income * multiplier);
    }
    /**
     * Take a loan. Adds funds to currencyBalances.aurel (or legacy nation.money).
     */
    takeLoan(nation, amount) {
var limit = this.getLoanLimit(nation);
        if (amount > limit) return { ok: false, reason: 'Exceeds loan limit' };
var primaryKey = nation.currency || 'epoch';
        if (nation.currencyBalances) {
            nation.currencyBalances[primaryKey] = (nation.currencyBalances[primaryKey] || 0) + amount;
        } else {
            nation.money = (nation.money || 0) + amount;
        }

        nation.loans = nation.loans || [];
        nation.loans.push({ amount, rate: this.getEffectiveLoanRate(), takenAt: Date.now(), remaining: amount });
        return { ok: true };
    }
    /**
     * Process loan repayments. Deducts from currencyBalances.aurel (or legacy nation.money).
     * Repayment is split across all active loans, not applied in full to each.
     * Processes every nation (player + AI) that has active loans.
     */
    processLoanRepayments() {
var nations = [];
        if (window.GameEngine && window.GameEngine.nations) {
            for (const n of Object.values(window.GameEngine.nations)) {
                nations.push(n);
            }
        }
        if (window.Nation && !nations.includes(window.Nation)) {
            nations.push(window.Nation);
        }
var totalInterestCollected = 0;

        for (const n of nations) {
            if (!n.loans || n.loans.length === 0) continue;
var repayment = Math.floor((n.taxRevenue || 0) * this.getEffectiveLoanRate());
            if (repayment <= 0) continue;

            // Split repayment across all active loans
var perLoan = Math.floor(repayment / n.loans.length);
var remainingRepayment = repayment;

            for (const loan of n.loans) {
                if (remainingRepayment <= 0) break;
var payment = Math.min(perLoan, loan.remaining || loan.amount);
                loan.remaining = (loan.remaining || loan.amount) - payment;
                remainingRepayment -= payment;

                // Track interest portion for lottery funding
var loanInterest = Math.floor(payment * (loan.rate || this.loanRate));
                totalInterestCollected += loanInterest;
            }

            // Apply any leftover repayment to the first loan
            if (remainingRepayment > 0 && n.loans.length > 0) {
var first = n.loans[0];
                first.remaining = Math.max(0, (first.remaining || first.amount) - remainingRepayment);
                totalInterestCollected += Math.floor(remainingRepayment * (first.rate || this.loanRate));
            }

            // Deduct total repayment from nation balance
            var primaryKey = n.currency || 'epoch';
            if (n.currencyBalances) {
                n.currencyBalances[primaryKey] = Math.max(0, (n.currencyBalances[primaryKey] || 0) - repayment);
            } else {
                n.money = Math.max(0, (n.money || 0) - repayment);
            }

            // Remove paid-off loans
            n.loans = n.loans.filter(l => (l.remaining || 0) > 0);
        }

        // Contribute loan interest to World Lottery pool
var lottery = this._getLottery();
        if (totalInterestCollected > 0 && lottery) {
            lottery.contributeFromBank(totalInterestCollected, 'loan_interest');
        }
    }
    // ── Currency Investment System ──
    /**
     * Buy currency points. Deducts from currencyBalances.aurel (or legacy nation.money).
     * Records spending in EconomySystem for rate dynamics.
     */
    currencyBuy(nation, currencyKey, points, worldState) {
        points = Math.floor(points);
        if (!CURRENCIES[currencyKey]) throw new Error('Unknown currency');
        if (points <= 0) throw new Error('Invalid amount');

        // Get live rate from EconomySystem if available
var currencyRate;
        if (window.EconomySystem && typeof window.EconomySystem.getCurrencyConfig === 'function') {
var config = window.EconomySystem.getCurrencyConfig();
            currencyRate = config[currencyKey]?.rate;
            if (currencyRate === undefined) throw new Error('Currency not initialized in EconomySystem');
        } else {
var currency = worldState && worldState.currencies && worldState.currencies[currencyKey];
            if (!currency) throw new Error('Currency not initialized');
            currencyRate = currency.rate;
        }
var cost = Math.ceil(points * currencyRate);

        // Deduct from the nation's PRIMARY currency (aurel by default), not the
        // currency being bought — otherwise buying a currency requires already
        // holding that same currency (circular).
var primaryKey = nation.currency || 'epoch';
var primaryBalance = nation.currencyBalances ? (nation.currencyBalances[primaryKey] || 0) : (nation.money || 0);
        if (primaryBalance < cost) throw new Error('Insufficient money');

        // Deduct cost from primary currency balance
        if (nation.currencyBalances) {
            nation.currencyBalances[primaryKey] = (nation.currencyBalances[primaryKey] || 0) - cost;
        } else {
            nation.money -= cost;
        }

        nation.currencyInvestments = nation.currencyInvestments || {};
        if (!nation.currencyInvestments[currencyKey]) {
            nation.currencyInvestments[currencyKey] = { points: 0, entryPrice: 0, totalSpent: 0 };
        }
var inv = nation.currencyInvestments[currencyKey];
var newPoints = inv.points + points;
var newTotalSpent = inv.totalSpent + cost;
        inv.entryPrice = newTotalSpent / newPoints; // average entry price
        inv.points = newPoints;
        inv.totalSpent = newTotalSpent;

        // Record spending for currency rate dynamics (EconomySystem owns rates)
        if (window.EconomySystem && typeof window.EconomySystem.recordCurrencySpending === 'function') {
            window.EconomySystem.recordCurrencySpending(currencyKey, cost);
        }

        return { points, cost, entryPrice: inv.entryPrice, currentRate: currencyRate };
    }
    /**
     * Sell currency points back. Adds proceeds to currencyBalances.aurel (or legacy nation.money).
     */
    currencySell(nation, currencyKey, points, worldState) {
        points = Math.floor(points);
        if (!CURRENCIES[currencyKey]) throw new Error('Unknown currency');
        if (points <= 0) throw new Error('Invalid amount');

        nation.currencyInvestments = nation.currencyInvestments || {};
var inv = nation.currencyInvestments[currencyKey];
        if (!inv || inv.points < points) throw new Error('Not enough currency points');

        // Get live rate from EconomySystem if available
var currencyRate;
        if (window.EconomySystem && typeof window.EconomySystem.getCurrencyConfig === 'function') {
var config = window.EconomySystem.getCurrencyConfig();
            currencyRate = config[currencyKey]?.rate;
            if (currencyRate === undefined) throw new Error('Currency not initialized in EconomySystem');
        } else {
var currency = worldState && worldState.currencies && worldState.currencies[currencyKey];
            if (!currency) throw new Error('Currency not initialized');
            currencyRate = currency.rate;
        }
var proceeds = Math.floor(points * currencyRate);

        // Add proceeds to the nation's PRIMARY currency (not the currency sold)
var primaryKey = nation.currency || 'epoch';
        if (nation.currencyBalances) {
            nation.currencyBalances[primaryKey] = (nation.currencyBalances[primaryKey] || 0) + proceeds;
        } else {
            nation.money = (nation.money || 0) + proceeds;
        }

        inv.points -= points;
        if (inv.points === 0) {
            inv.entryPrice = 0;
            inv.totalSpent = 0;
        }
        return { points, proceeds, currentRate: currencyRate };
    }
    /**
     * Get investment status. Reads live rate from EconomySystem if available.
     */
    getInvestmentStatus(nation, currencyKey, worldState) {
        nation.currencyInvestments = nation.currencyInvestments || {};
var inv = nation.currencyInvestments[currencyKey];

        // Get live rate from EconomySystem if available
var currencyRate;
        if (window.EconomySystem && typeof window.EconomySystem.getCurrencyConfig === 'function') {
var config = window.EconomySystem.getCurrencyConfig();
            currencyRate = config[currencyKey]?.rate || 0;
        } else {
var currency = worldState && worldState.currencies && worldState.currencies[currencyKey];
            currencyRate = currency?.rate || 0;
        }

        if (!inv || inv.points === 0) {
            return { points: 0, entryPrice: 0, currentRate: currencyRate, pnl: 0 };
        }
var currentValue = inv.points * currencyRate;
var pnl = currentValue - inv.totalSpent;
        return { points: inv.points, entryPrice: inv.entryPrice, currentRate: currencyRate, pnl };
    }

    /**
     * Calculate the cost to purchase a new territory.
     * Linear growth: first territory cheap, scales upward steadily (18% per territory).
     * Avoids exponential skyrocketing so mid-size nations can keep buying.
     *
     * @param {object} nation - The nation purchasing
     * @param {number} baseCost - Base cost for first territory (default 1000)
     * @param {number} growthRate - Linear growth increment per territory (default 0.18 = 18%)
     * @returns {object} { baseCost, taxAmount, totalCost, breakdown }
     */
    calculateTerritoryPurchaseCost(nation, baseCost = 1000, growthRate = 0.18) {
        if (!nation) return { baseCost: 0, taxAmount: 0, totalCost: 0, breakdown: {} };
        var slotsOwned = nation.territorySlotsOwned || 0;
        var territoryIndex = slotsOwned + 1; // Next territory number

        // Base linear cost: first territory cheap, scales upward steadily
        var baseTerritoryCost = Math.floor(baseCost * (1 + growthRate * (territoryIndex - 1)));

        // Calculate tax multiplier based on multiple factors
var taxBreakdown = this.calculateTerritoryTaxMultiplier(nation, baseTerritoryCost);
var taxAmount = Math.floor(baseTerritoryCost * taxBreakdown.totalMultiplier);
var totalCost = Math.floor(baseTerritoryCost + taxAmount);

        return {
            baseCost: Math.floor(baseTerritoryCost),
            taxAmount,
            totalCost,
            breakdown: {
                ...taxBreakdown.breakdown,
                territoryIndex,
                slotsOwned,
                baseCost: Math.floor(baseTerritoryCost)
            }
        };
    }

    /**
     * Get territory purchase cost info for UI display
     */
    getTerritoryCostInfo(nation, currentDay) {
        if (!nation) return null;
var costInfo = this.calculateTerritoryPurchaseCost(nation);
var taxInfo = this.getInterestRateInfo(nation);

        return {
            baseCost: costInfo.baseCost,
            taxAmount: costInfo.taxAmount,
            totalCost: costInfo.totalCost,
            breakdown: costInfo.breakdown,
            taxRateInfo: taxInfo
        };
    }

    /**
     * Calculate tax multiplier for territory purchase based on:
     * 1. Recent purchases (user + global total) - more purchases = higher tax
     * 2. Slots owned ratio vs world average - above average = higher tax
     * 3. Currency value - higher currency value = higher tax
     *
     * @param {object} nation - The nation purchasing
     * @param {number} baseCost - Base territory cost
     * @returns {object} { totalMultiplier, breakdown }
     */
    calculateTerritoryTaxMultiplier(nation, baseCost) {
    var currencyKey = nation.currency || 'epoch';
var config = this.getCurrencyConfig();
var currencyConfig = config[currencyKey] || { baseRate: 100, rate: 100 };
        // Use live rate from EconomySystem if available, fall back to baseRate
var currencyValue = currencyConfig.rate !== undefined ? currencyConfig.rate : (currencyConfig.baseRate || 100);

        // Factor 1: Recent purchases (user + global total)
var nationPurchaseCount = nation.territoryPurchaseCounts && nation.territoryPurchaseCounts.count
            ? nation.territoryPurchaseCounts.count
            : 0;
var globalPurchaseCount = this.globalTerritoryPurchaseCount || 0;

        // Purchase factor: more purchases = higher tax (capped at 2x)
var purchaseFactor = 1 + Math.min(nationPurchaseCount * 0.1, 1.0) + Math.min(globalPurchaseCount * 0.05, 1.0);

        // Factor 2: Slots owned ratio vs world average
var slotsOwned = nation.territorySlotsOwned || 0;
var totalNations = Math.max(this.getTotalNations(), 1);
var totalSlotsOwned = this.getTotalSlotsOwned();
var averageSlotsPerNation = totalSlotsOwned / totalNations;
var slotRatioFactor = 1;
        if (averageSlotsPerNation > 0) {
var slotRatio = slotsOwned / averageSlotsPerNation;
            if (slotRatio > 1) {
                // Above average: higher tax (up to +50%)
                slotRatioFactor = 1 + Math.min((slotRatio - 1) * 0.5, 0.5);
            } else {
                // Below average: lower tax (down to 0.5x)
                slotRatioFactor = Math.max(0.5, slotRatio);
            }
        }

        // Factor 3: Currency value - higher currency value = higher tax
        // Base rate 100 = neutral. Higher = more expensive currency = higher tax
var currencyValueFactor = Math.max(0.5, Math.min(2.0, currencyValue / 100));

        // Combined multiplier
var totalMultiplier = purchaseFactor * slotRatioFactor * currencyValueFactor * this.getGlobalRiseMultiplier();
var breakdown = {
            purchaseFactor: Math.round(purchaseFactor * 100) / 100,
            slotRatioFactor: Math.round(slotRatioFactor * 100) / 100,
            currencyValueFactor: Math.round(currencyValueFactor * 100) / 100,
            totalMultiplier: Math.round(totalMultiplier * 100) / 100,
            nationsOnCurrency: this.getNationsOnCurrency(currencyKey).length,
            totalNations: totalNations,
            slotsOwned,
            averageSlotsPerNation: Math.round(averageSlotsPerNation * 10) / 10,
            currencyValue
        };

        return { totalMultiplier, breakdown };
    }

    /**
     * Get total slots owned across all nations
     */
    getTotalSlotsOwned() {
var total = 0;
var seen = new Set();
        if (window.GameEngine && window.GameEngine.nations) {
            for (const [id, n] of Object.entries(window.GameEngine.nations)) {
                if (seen.has(id)) continue;
                seen.add(id);
                total += n.territorySlotsOwned || 0;
            }
        }
        if (window.Nation && !seen.has(window.Nation.id)) {
            total += window.Nation.territorySlotsOwned || 0;
        }
        return total;
    }

    /**
     * Record a territory purchase for tax tracking
     */
    recordTerritoryPurchase(nation, currentDay, taxAmount = 0) {
        if (!nation) return;

        if (!nation.territoryPurchaseCounts) {
            nation.territoryPurchaseCounts = { count: 0, lastPurchaseDay: 0 };
        }
        nation.territoryPurchaseCounts.count = (nation.territoryPurchaseCounts.count || 0) + 1;
        nation.territoryPurchaseCounts.lastPurchaseDay = currentDay;
        if (!nation.territorySlotsOwned) nation.territorySlotsOwned = 0;
        nation.territorySlotsOwned++;

        this.globalTerritoryPurchaseCount = (this.globalTerritoryPurchaseCount || 0) + 1;
        this.globalTerritoryPurchaseTurns = this.globalTerritoryPurchaseTurns || {};
        if (currentDay !== undefined) {
            this.globalTerritoryPurchaseTurns[currentDay] = (this.globalTerritoryPurchaseTurns[currentDay] || 0) + 1;
        }

        // Contribute territory tax to World Lottery pool
var lottery = this._getLottery();
        if (taxAmount > 0 && lottery) {
            lottery.contributeFromBank(taxAmount, 'territory_tax');
        }

        // Decay old purchase counts over time (20% reduction per 7 days since last purchase)
var daysSinceLast = currentDay !== undefined
            ? currentDay - (nation.territoryPurchaseCounts.lastPurchaseDay || currentDay)
            : 0;
        if (daysSinceLast >= 7) {
var decaySteps = Math.floor(daysSinceLast / 7);
var decayed = nation.territoryPurchaseCounts.count;
            for (let i = 0; i < decaySteps; i++) {
                decayed = Math.floor(decayed * 0.8);
            }
            nation.territoryPurchaseCounts.count = decayed;
        }
    }

    /**
     * Get state for saving.
     */
    getState() {
        return {
            globalTerritoryPurchaseCount: this.globalTerritoryPurchaseCount,
            globalTerritoryPurchaseTurns: this.globalTerritoryPurchaseTurns,
            currencies: this.currencies,
            territoryPurchaseCounts: this.territoryPurchaseCounts,
        };
    }

    /**
     * Set state from save data.
     */
    setState(state) {
        if (state.globalTerritoryPurchaseCount !== undefined) {
            this.globalTerritoryPurchaseCount = state.globalTerritoryPurchaseCount;
        }
        if (state.globalTerritoryPurchaseTurns !== undefined) {
            this.globalTerritoryPurchaseTurns = state.globalTerritoryPurchaseTurns;
        }
        if (state.currencies !== undefined) {
            this.currencies = state.currencies;
        }
        if (state.territoryPurchaseCounts !== undefined) {
            this.territoryPurchaseCounts = state.territoryPurchaseCounts;
        }
    }
}
if (typeof module !== 'undefined' && module.exports) module.exports = WorldBankSystem;
else window.WorldBankSystem = WorldBankSystem;



