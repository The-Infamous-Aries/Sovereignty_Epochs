<<<<<<< HEAD
﻿"use strict";

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// CurrencyManager â€” server-side currency rate engine (spec: world-bank-fix)
//
// Ports the four rate factors from the client
// EconomySystem.updateCurrencyRates() (systems/Nation/economy-system.js
// ~lines 715-782):
//   - usage factor      : 1 + (usageCount - 5) * 0.05, clamped to [0.5, 1.5]
//   - circulation factor: 1 + log10(max(circulation, 1)) * 0.02, clamped [0.5, 1.5]
//   - spending factor   : 1 - (spentRecently / 1e6) * 0.1, clamped [0.5, 1.5]
//                         (spentRecently decays 10% per turn)
//   - random fluctuation: 0.95 + rand() * 0.1  (Â±5%)
//
// Unlike the client (which recomputes from baseRate each day), the server
// compounds on the live rate per design Algorithm 1, clamped to [25, 400].
//
// State lives on world.state.worldBank:
//   currencyRates:  { [currency]: Number }           (live rates, band [25, 400])
//   currencyHistory:{ [currency]: [{ turn, rate, at }] }  (capped at 90 entries)
//   spending:       { [currency]: Number }           (recent spending, 10%/turn decay)
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

const CURRENCIES = {
  epoch: { key: "epoch", name: "Epoch", baseRate: 100_000 },
  imperium: { key: "imperium", name: "Imperium", baseRate: 100_000 },
  accord: { key: "accord", name: "Accord", baseRate: 100_000 },
  tally: { key: "tally", name: "Tally", baseRate: 100_000 },
  aegis: { key: "aegis", name: "Aegis", baseRate: 100_000 },
  demesne: { key: "demesne", name: "Demesne", baseRate: 100_000 },
};

// Full world-bank DB mirror record (saves/db/worldbank.json). Includes the
// currency-engine state so rates, history, spending and dominance counters
// survive restarts alongside the pre-existing fields.
function worldBankRecord(world) {
  const state = world && world.state;
  const bank = (state && state.worldBank) || {};
  return {
    id: "world_bank",
    prices: bank.prices || {},
    targets: bank.targets || {},
    inventory: bank.inventory || {},
    seeded: bank.seeded !== false,
    loanRate: bank.loanRate || 0.02,
    loans: bank.loans || [],
    foodWaterPurchaseHistory: bank.foodWaterPurchaseHistory || {},
    currencyRates: bank.currencyRates || {},
    currencyHistory: bank.currencyHistory || {},
    spending: bank.spending || {},

    currencyRates100k: bank.currencyRates100k || false,
    investPressure: bank.investPressure || {},
    dominance: bank.dominance || {},
    globalResources: bank.globalResources || {},
    lottery: (state && state.lottery) || {},
  };
}

const HISTORY_CAP = 90;
const SPENDING_DECAY = 0.9; // 10% decay per turn, mirrors the client
const BASE_RATE = 100_000; // Starting live rate for all currencies (spec currency-investment)

class CurrencyManager {
  constructor(world, { rand = Math.random, minRate = 1, maxRate = Infinity } = {}) {
    this.world = world;
    this.rand = rand;
    this.minRate = minRate;
    this.maxRate = maxRate;
  }

  // â”€â”€ state accessors â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  _bank(world) {
    const w = world || this.world;
    const state = w && w.state;
    const bank = (state && state.worldBank) || {};
    if (state) state.worldBank = bank;
    bank.currencyRates ||= {};
    bank.currencyHistory ||= {};
    bank.spending ||= {};
    bank.dominance ||= {};
    bank.investPressure ||= {};
    for (const key of Object.keys(CURRENCIES)) {
      bank.currencyRates[key] ??= CURRENCIES[key].baseRate;
    }
    return { world: w, bank };
  }

  // Live nations: prefer the in-memory rules map (r.nation is the live object);
  // fall back to world.state.nations (persisted snapshot / test fixtures).
  _nations(world) {
    const w = world || this.world;
    if (w && w.rules && typeof w.rules.values === "function" && w.rules.size > 0) {
      const out = [];
      for (const r of w.rules.values()) if (r && r.nation) out.push(r.nation);
      if (out.length > 0) return out;
    }
    const persisted = w && w.state && w.state.nations;
    return persisted ? Object.values(persisted) : [];
  }

  _currentTurn(world) {
    const w = world || this.world;
    return (w && w.state && Number.isFinite(w.state.day) ? w.state.day : 0) || 0;
  }

  // â”€â”€ rate factors (ported from systems/Nation/economy-system.js) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  _usageCount(world, key) {
    let usageCount = 0;
    for (const n of this._nations(world)) {
      if (n && n.currency === key) usageCount++;
    }
    return usageCount;
  }

  _totalCirculation(world, key) {
    let totalCirculation = 0;
    for (const n of this._nations(world)) {
      if (!n) continue;
      const bal =
        (n.currencyBalances && n.currencyBalances[key]) ||
        (n.currency === key ? n.money || 0 : 0);
      totalCirculation += Number.isFinite(bal) ? bal : 0;
    }
    return totalCirculation;
  }

  _usageFactor(world, key) {
    const usageCount = this._usageCount(world, key);
    // More users = more stable/valuable (0.5 to 1.5).
    const raw = 1 + (usageCount - 5) * 0.05;
    return Number.isFinite(raw) ? Math.max(0.5, Math.min(1.5, raw)) : 1.0;
  }

  _circulationFactor(world, key) {
    const totalCirculation = this._totalCirculation(world, key);
    // High circulation relative to base = more velocity (0.5 to 1.5).
    const raw = 1 + Math.log10(Math.max(totalCirculation, 1)) * 0.02;
    return Number.isFinite(raw) ? Math.max(0.5, Math.min(1.5, raw)) : 1.0;
  }

  _spendingFactor(bank, key) {
    const spentRecently = bank.spending[key] || 0;
    // Recently spent currency loses value slightly (inflationary pressure).
    const raw = 1 - (spentRecently / 1000000) * 0.1;
    return Number.isFinite(raw) ? Math.max(0.5, Math.min(1.5, raw)) : 1.0;
  }

  _randomFactor() {
    return 0.95 + this.rand() * 0.1; // Â±5% fluctuation
  }

  // â”€â”€ public API â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    // 5th rate factor: investment pressure from buy/sell over 72 turns.
  _investFactor(bank, key, currentTurn) {
    this.expireInvestBuckets(bank, key, currentTurn);
    const net = (bank.investPressure && bank.investPressure[key] && bank.investPressure[key].sumNet) || 0;
    const K_UP = 50000;
    const K_DOWN = 16666;
    let factor;
    if (net > 0) {
      factor = 1 + Math.log(1 + net / K_UP);
    } else if (net < 0) {
      factor = 1 - Math.log(1 + Math.abs(net) / K_DOWN);
    } else {
      factor = 1.0;
    }
    return Number.isFinite(factor) ? Math.max(0.1, Math.min(10.0, factor)) : 1.0;
  }

  // Main entry: recompute every currency rate for this turn.
  updateRates(world) {
    const { bank } = this._bank(world);

    for (const key of Object.keys(CURRENCIES)) {
      // Decay recent spending 10% per turn (client: floor(spent * 0.9)).
      bank.spending[key] = Math.floor((bank.spending[key] || 0) * SPENDING_DECAY);

      const usageFactor = this._usageFactor(world, key);
      const circulationFactor = this._circulationFactor(world, key);
      const spendingFactor = this._spendingFactor(bank, key);
      const investFactor = this._investFactor(bank, key, this._currentTurn(world));
      const randomFactor = this._randomFactor();

      let rate = bank.currencyRates[key] ?? CURRENCIES[key].baseRate;
      rate = Math.floor(rate * usageFactor * circulationFactor * spendingFactor * investFactor * randomFactor);
      if (!Number.isFinite(rate)) rate = CURRENCIES[key].baseRate; // Scenario 5 fallback

      bank.currencyRates[key] = Math.max(this.minRate, rate);
    }

    // Dominance failsafe (design Algorithm 2): may further decay a dominant
    // currency's live rate BEFORE history is recorded, so the history entry
    // always equals the post-decay live rate.
    this.applyDominanceFailsafe(world);

    for (const key of Object.keys(CURRENCIES)) {
      this.appendHistory(world, key, bank.currencyRates[key]);
    }
    return bank.currencyRates;
  }

  // â”€â”€ dominance failsafe (design Component 3 / Algorithm 2) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  //
  // If >= 75% of active nations use the same currency, that currency's
  // consecutive-dominance counter (bank.dominance[key].dominantTurns)
  // increments; on every 3rd consecutive dominant turn its live rate is
  // multiplied by 0.85, floored at this.minRate (25). When the share drops
  // below 75% the counter resets to 0, so the next decay needs 3 fresh
  // dominant turns. With no active nations the failsafe is skipped entirely
  // (Scenario 6: no division by zero, no counters created).
  applyDominanceFailsafe(world) {
    const { bank, world: w } = this._bank(world);
    const nations = this._nations(w);
    if (!nations || nations.length === 0) return; // Scenario 6: skip safely

    const dominance = bank.dominance;
    for (const key of Object.keys(CURRENCIES)) {
      const usageCount = this._usageCount(w, key);
      const share = usageCount / nations.length;
      if (share >= 0.75) {
        const entry = (dominance[key] ||= { dominantTurns: 0 });
        entry.dominantTurns = (entry.dominantTurns || 0) + 1;
        if (entry.dominantTurns % 3 === 0) {
          const rate = bank.currencyRates[key] ?? CURRENCIES[key].baseRate;
          const decayed = Math.floor(rate * 0.85);
          bank.currencyRates[key] = Math.max(
            this.minRate,
            Number.isFinite(decayed) ? decayed : this.minRate,
          );
        }
      } else if (dominance[key]) {
        // Dominance broken: reset the consecutive counter.
        dominance[key].dominantTurns = 0;
      }
    }
    return bank.dominance;
  }

  getRate(currency, world) {
    const { bank } = this._bank(world);
    const key = CURRENCIES[currency] ? currency : "epoch";
    return bank.currencyRates[key] ?? CURRENCIES[key].baseRate;
  }

  getHistory(currency, world) {
    const { bank } = this._bank(world);
    if (!CURRENCIES[currency]) return [];
    return bank.currencyHistory[currency] || [];
  }

  // Append one history entry for a currency; keeps the last 90 entries.
  appendHistory(world, currency, rate) {
    const { bank, world: w } = this._bank(world);
    if (!CURRENCIES[currency]) return;
    const history = (bank.currencyHistory[currency] ||= []);
    history.push({
      turn: this._currentTurn(w),
      rate: Math.round(rate * 1000) / 1000,
      at: Date.now(),
    });
    while (history.length > HISTORY_CAP) history.shift();
    return history;
  }


  // ── Investment pressure (spec: currency-investment, Task 2.2) ─────────────
  // Sparse per-turn bucket model:
  // bank.investPressure[key] = { buckets:[{turn,net}], sumNet }

  // Upsert delta into the current turn bucket; merge if same turn exists.
  addInvestPressure(bank, currencyKey, currentTurn, delta) {
    if (!CURRENCIES[currencyKey]) return;
    const d = Number(delta);
    if (!Number.isFinite(d) || d === 0) return;
    if (!bank.investPressure) bank.investPressure = {};
    if (!bank.investPressure[currencyKey]) {
      bank.investPressure[currencyKey] = { buckets: [], sumNet: 0 };
    }
    const ip = bank.investPressure[currencyKey];
    const existing = ip.buckets.find((b) => b.turn === currentTurn);
    if (existing) {
      existing.net += d;
    } else {
      ip.buckets.push({ turn: currentTurn, net: d });
    }
    ip.sumNet += d;
  }

  // Remove buckets where currentTurn - bucket.turn >= 72; update sumNet.
  expireInvestBuckets(bank, currencyKey, currentTurn) {
    if (!CURRENCIES[currencyKey]) return;
    if (!bank.investPressure || !bank.investPressure[currencyKey]) return;
    const ip = bank.investPressure[currencyKey];
    let removed = 0;
    ip.buckets = ip.buckets.filter((b) => {
      if (currentTurn - b.turn >= 72) { removed += b.net; return false; }
      return true;
    });
    if (removed !== 0) ip.sumNet -= removed;
  }
  // Record spending for currency rate dynamics (wired into currencyBuy and
  // other money actions in task 9).
  recordSpending(world, currencyKey, amount) {
    const { bank } = this._bank(world);
    if (!CURRENCIES[currencyKey]) return;
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return;
    bank.spending[currencyKey] = (bank.spending[currencyKey] || 0) + value;
    return bank.spending[currencyKey];
  }

  // ── Stacked tax/bill interest calculations (server-side) ──────────────────
  // These mirror the client WorldBankSystem methods but run on the server
  // with full access to world state.

  /**
   * Calculate tax interest rate for a nation's currency.
   * Uses the server's currency rates and world state.
   * Returns a decimal rate (e.g., 0.025 = 2.5%)
   */
  calculateTaxInterestRate(nation, world) {
    if (!nation || !nation.currency) return 0;
    const currencyKey = nation.currency;
    if (!CURRENCIES[currencyKey]) return 0;

    const { bank } = this._bank(world);
    const baseRate = 0.005; // 0.5% base interest rate

    // Factor 1: Currency usage - more nations on currency = more stable = lower rate
    const nationsOnCurrency = this._countNationsOnCurrency(world, currencyKey);
    const totalNations = Math.max(this._countTotalNations(world), 1);
    const usageFactor = nationsOnCurrency / totalNations; // 0 to 1

    // Factor 2: Stacked taxes - more nations stacking taxes = higher demand = higher rate
    const nationsWithStackedTaxes = this._countNationsWithStackedTaxes(world, currencyKey);
    const stackedFactor = nationsOnCurrency > 0 ? nationsWithStackedTaxes / nationsOnCurrency : 0;

    // Factor 3: Other currencies rising/falling = uncertainty = higher rate
    const volatilityFactor = this._getOtherCurrencyVolatility(world, currencyKey);

    // Combined rate calculation
    let rate = baseRate * (1 + usageFactor * 0.5) * (1 + stackedFactor * 1.0) * (1 + volatilityFactor * 0.5);

    // Apply global tax influence (opposite of bills/loans: when global rates rise, taxes fall)
    rate = rate * this._getGlobalTaxMultiplier(world);

    // Apply World Lottery rate impact (inverse for taxes: bank payouts lower tax rates)
    const lottery = world.state.lottery;
    if (lottery && lottery.pool && lottery.pool > 0) {
      // Simplified: higher lottery pool = lower tax rates
      rate = rate / (1 + Math.min(lottery.pool / 50_000_000, 0.5));
    }

    // Cap at reasonable maximum
    return Math.min(Math.max(rate, 0), 0.15); // 0% to 15%
  }

  /**
   * Calculate bill interest rate for a nation's currency.
   * Always higher than tax interest rate to discourage bill stacking.
   * Returns a decimal rate (e.g., 0.050 = 5.0%)
   */
  calculateBillInterestRate(nation, world) {
    const taxRate = this.calculateTaxInterestRate(nation, world);
    // Bills must always be higher than taxes: at least 1.5x tax rate + 1% minimum gap
    let billRate = taxRate * 1.5 + 0.01;

    // Apply global rise influence (bills rise with global instability)
    billRate = billRate * this._getGlobalRiseMultiplier(world);

    // Apply World Lottery rate impact (bank payouts raise bill rates)
    const lottery = world.state.lottery;
    if (lottery && lottery.pool && lottery.pool > 0) {
      // Simplified: higher lottery pool = higher bill rates
      billRate = billRate * (1 + Math.min(lottery.pool / 50_000_000, 0.5));
    }

    // Cap at reasonable maximum
    return Math.min(Math.max(billRate, 0), 0.30); // 0% to 30%
  }

  /**
   * Calculate compound interest for stacked taxes.
   * Interest starts applying when stackedTaxesTurns >= TAX_STACK_THRESHOLD (12).
   * Compounds every TAX_COMPOUND_INTERVAL (6) turns after threshold.
   */
  calculateTaxInterest(stackedAmount, stackedTurns, rate) {
    const TAX_STACK_THRESHOLD = 12;
    const TAX_COMPOUND_INTERVAL = 6;
    if (stackedTurns < TAX_STACK_THRESHOLD || rate <= 0 || stackedAmount <= 0) return 0;

    const turnsPastThreshold = stackedTurns - TAX_STACK_THRESHOLD;
    const compoundingPeriods = Math.floor(turnsPastThreshold / TAX_COMPOUND_INTERVAL) + 1;

    // Compound interest formula: A = P(1 + r)^n, interest = A - P
    const interest = stackedAmount * (Math.pow(1 + rate, compoundingPeriods) - 1);
    return Math.floor(interest);
  }

  /**
   * Calculate compound interest for stacked bills.
   * Interest starts applying when stackedBillsTurns >= BILL_STACK_THRESHOLD (24).
   * Compounds every BILL_COMPOUND_INTERVAL (12) turns after threshold.
   */
  calculateBillInterest(stackedAmount, stackedTurns, rate) {
    const BILL_STACK_THRESHOLD = 24;
    const BILL_COMPOUND_INTERVAL = 12;
    if (stackedTurns < BILL_STACK_THRESHOLD || rate <= 0 || stackedAmount <= 0) return 0;

    const turnsPastThreshold = stackedTurns - BILL_STACK_THRESHOLD;
    const compoundingPeriods = Math.floor(turnsPastThreshold / BILL_COMPOUND_INTERVAL) + 1;

    // Compound interest formula: A = P(1 + r)^n, interest = A - P
    const interest = stackedAmount * (Math.pow(1 + rate, compoundingPeriods) - 1);
    return Math.floor(interest);
  }

  // ── Helper methods for interest calculations ──────────────────────────────

  _countNationsOnCurrency(world, currencyKey) {
    let count = 0;
    if (world && world.state && world.state.nations) {
      for (const n of Object.values(world.state.nations)) {
        if (n.currency === currencyKey) count++;
      }
    }
    return count;
  }

  _countTotalNations(world) {
    return world && world.state && world.state.nations ? Object.keys(world.state.nations).length : 1;
  }

  _countNationsWithStackedTaxes(world, currencyKey) {
    let count = 0;
    if (world && world.state && world.state.nations) {
      for (const n of Object.values(world.state.nations)) {
        if (n.currency === currencyKey && (n.stackedTaxes || 0) > 0) count++;
      }
    }
    return count;
  }

  _getOtherCurrencyVolatility(world, currencyKey) {
    if (!world || !world.state || !world.state.worldBank || !world.state.worldBank.currencyHistory) {
      return 0;
    }
    let volatility = 0;
    let count = 0;
    for (const [key, history] of Object.entries(world.state.worldBank.currencyHistory)) {
      if (key === currencyKey || !CURRENCIES[key]) continue;
      if (!history || history.length < 2) continue;
      // Calculate standard deviation of recent rates
      const recent = history.slice(-10);
      const rates = recent.map(h => h.rate);
      const mean = rates.reduce((a, b) => a + b, 0) / rates.length;
      const variance = rates.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / rates.length;
      volatility += Math.sqrt(variance) / Math.max(mean, 1);
      count++;
    }
    return count > 0 ? volatility / count : 0;
  }

  _getGlobalTaxMultiplier(world) {
    // When global rates are rising, tax rates fall (inverse relationship)
    if (!world || !world.state || !world.state.worldBank || !world.state.worldBank.currencyRates) {
      return 1;
    }
    const rates = Object.values(world.state.worldBank.currencyRates);
    if (rates.length === 0) return 1;
    const avgRate = rates.reduce((a, b) => a + b, 0) / rates.length;
    // Base 100 -> multiplier 1.0. Higher avg rate -> lower multiplier
    return Math.max(0.5, 1.5 - avgRate / 200);
  }

  _getGlobalRiseMultiplier(world) {
    // When global rates are rising, bill rates rise (direct relationship)
    if (!world || !world.state || !world.state.worldBank || !world.state.worldBank.currencyRates) {
      return 1;
    }
    const rates = Object.values(world.state.worldBank.currencyRates);
    if (rates.length === 0) return 1;
    const avgRate = rates.reduce((a, b) => a + b, 0) / rates.length;
    // Base 100 -> multiplier 1.0. Higher avg rate -> higher multiplier
    return Math.max(0.5, 0.5 + avgRate / 200);
  }
}

module.exports = { CurrencyManager, CURRENCIES, worldBankRecord, BASE_RATE };
=======
﻿"use strict";

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// CurrencyManager â€” server-side currency rate engine (spec: world-bank-fix)
//
// Ports the four rate factors from the client
// EconomySystem.updateCurrencyRates() (systems/Nation/economy-system.js
// ~lines 715-782):
//   - usage factor      : 1 + (usageCount - 5) * 0.05, clamped to [0.5, 1.5]
//   - circulation factor: 1 + log10(max(circulation, 1)) * 0.02, clamped [0.5, 1.5]
//   - spending factor   : 1 - (spentRecently / 1e6) * 0.1, clamped [0.5, 1.5]
//                         (spentRecently decays 10% per turn)
//   - random fluctuation: 0.95 + rand() * 0.1  (Â±5%)
//
// Unlike the client (which recomputes from baseRate each day), the server
// compounds on the live rate per design Algorithm 1, clamped to [25, 400].
//
// State lives on world.state.worldBank:
//   currencyRates:  { [currency]: Number }           (live rates, band [25, 400])
//   currencyHistory:{ [currency]: [{ turn, rate, at }] }  (capped at 90 entries)
//   spending:       { [currency]: Number }           (recent spending, 10%/turn decay)
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

const CURRENCIES = {
  epoch: { key: "epoch", name: "Epoch", baseRate: 100_000 },
  imperium: { key: "imperium", name: "Imperium", baseRate: 100_000 },
  accord: { key: "accord", name: "Accord", baseRate: 100_000 },
  tally: { key: "tally", name: "Tally", baseRate: 100_000 },
  aegis: { key: "aegis", name: "Aegis", baseRate: 100_000 },
  demesne: { key: "demesne", name: "Demesne", baseRate: 100_000 },
};

// Full world-bank DB mirror record (saves/db/worldbank.json). Includes the
// currency-engine state so rates, history, spending and dominance counters
// survive restarts alongside the pre-existing fields.
function worldBankRecord(world) {
  const state = world && world.state;
  const bank = (state && state.worldBank) || {};
  return {
    id: "world_bank",
    prices: bank.prices || {},
    targets: bank.targets || {},
    inventory: bank.inventory || {},
    seeded: bank.seeded !== false,
    loanRate: bank.loanRate || 0.02,
    loans: bank.loans || [],
    foodWaterPurchaseHistory: bank.foodWaterPurchaseHistory || {},
    currencyRates: bank.currencyRates || {},
    currencyHistory: bank.currencyHistory || {},
    spending: bank.spending || {},

    currencyRates100k: bank.currencyRates100k || false,
    investPressure: bank.investPressure || {},
    dominance: bank.dominance || {},
    globalResources: bank.globalResources || {},
    lottery: (state && state.lottery) || {},
  };
}

const HISTORY_CAP = 90;
const SPENDING_DECAY = 0.9; // 10% decay per turn, mirrors the client
const BASE_RATE = 100_000; // Starting live rate for all currencies (spec currency-investment)

class CurrencyManager {
  constructor(world, { rand = Math.random, minRate = 1, maxRate = Infinity } = {}) {
    this.world = world;
    this.rand = rand;
    this.minRate = minRate;
    this.maxRate = maxRate;
  }

  // â”€â”€ state accessors â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  _bank(world) {
    const w = world || this.world;
    const state = w && w.state;
    const bank = (state && state.worldBank) || {};
    if (state) state.worldBank = bank;
    bank.currencyRates ||= {};
    bank.currencyHistory ||= {};
    bank.spending ||= {};
    bank.dominance ||= {};
    bank.investPressure ||= {};
    for (const key of Object.keys(CURRENCIES)) {
      bank.currencyRates[key] ??= CURRENCIES[key].baseRate;
    }
    return { world: w, bank };
  }

  // Live nations: prefer the in-memory rules map (r.nation is the live object);
  // fall back to world.state.nations (persisted snapshot / test fixtures).
  _nations(world) {
    const w = world || this.world;
    if (w && w.rules && typeof w.rules.values === "function" && w.rules.size > 0) {
      const out = [];
      for (const r of w.rules.values()) if (r && r.nation) out.push(r.nation);
      if (out.length > 0) return out;
    }
    const persisted = w && w.state && w.state.nations;
    return persisted ? Object.values(persisted) : [];
  }

  _currentTurn(world) {
    const w = world || this.world;
    return (w && w.state && Number.isFinite(w.state.day) ? w.state.day : 0) || 0;
  }

  // â”€â”€ rate factors (ported from systems/Nation/economy-system.js) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  _usageCount(world, key) {
    let usageCount = 0;
    for (const n of this._nations(world)) {
      if (n && n.currency === key) usageCount++;
    }
    return usageCount;
  }

  _totalCirculation(world, key) {
    let totalCirculation = 0;
    for (const n of this._nations(world)) {
      if (!n) continue;
      const bal =
        (n.currencyBalances && n.currencyBalances[key]) ||
        (n.currency === key ? n.money || 0 : 0);
      totalCirculation += Number.isFinite(bal) ? bal : 0;
    }
    return totalCirculation;
  }

  _usageFactor(world, key) {
    const usageCount = this._usageCount(world, key);
    // More users = more stable/valuable (0.5 to 1.5).
    const raw = 1 + (usageCount - 5) * 0.05;
    return Number.isFinite(raw) ? Math.max(0.5, Math.min(1.5, raw)) : 1.0;
  }

  _circulationFactor(world, key) {
    const totalCirculation = this._totalCirculation(world, key);
    // High circulation relative to base = more velocity (0.5 to 1.5).
    const raw = 1 + Math.log10(Math.max(totalCirculation, 1)) * 0.02;
    return Number.isFinite(raw) ? Math.max(0.5, Math.min(1.5, raw)) : 1.0;
  }

  _spendingFactor(bank, key) {
    const spentRecently = bank.spending[key] || 0;
    // Recently spent currency loses value slightly (inflationary pressure).
    const raw = 1 - (spentRecently / 1000000) * 0.1;
    return Number.isFinite(raw) ? Math.max(0.5, Math.min(1.5, raw)) : 1.0;
  }

  _randomFactor() {
    return 0.95 + this.rand() * 0.1; // Â±5% fluctuation
  }

  // â”€â”€ public API â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    // 5th rate factor: investment pressure from buy/sell over 72 turns.
  _investFactor(bank, key, currentTurn) {
    this.expireInvestBuckets(bank, key, currentTurn);
    const net = (bank.investPressure && bank.investPressure[key] && bank.investPressure[key].sumNet) || 0;
    const K_UP = 50000;
    const K_DOWN = 16666;
    let factor;
    if (net > 0) {
      factor = 1 + Math.log(1 + net / K_UP);
    } else if (net < 0) {
      factor = 1 - Math.log(1 + Math.abs(net) / K_DOWN);
    } else {
      factor = 1.0;
    }
    return Number.isFinite(factor) ? Math.max(0.1, Math.min(10.0, factor)) : 1.0;
  }

  // Main entry: recompute every currency rate for this turn.
  updateRates(world) {
    const { bank } = this._bank(world);

    for (const key of Object.keys(CURRENCIES)) {
      // Decay recent spending 10% per turn (client: floor(spent * 0.9)).
      bank.spending[key] = Math.floor((bank.spending[key] || 0) * SPENDING_DECAY);

      const usageFactor = this._usageFactor(world, key);
      const circulationFactor = this._circulationFactor(world, key);
      const spendingFactor = this._spendingFactor(bank, key);
      const investFactor = this._investFactor(bank, key, this._currentTurn(world));
      const randomFactor = this._randomFactor();

      let rate = bank.currencyRates[key] ?? CURRENCIES[key].baseRate;
      rate = Math.floor(rate * usageFactor * circulationFactor * spendingFactor * investFactor * randomFactor);
      if (!Number.isFinite(rate)) rate = CURRENCIES[key].baseRate; // Scenario 5 fallback

      bank.currencyRates[key] = Math.max(this.minRate, rate);
    }

    // Dominance failsafe (design Algorithm 2): may further decay a dominant
    // currency's live rate BEFORE history is recorded, so the history entry
    // always equals the post-decay live rate.
    this.applyDominanceFailsafe(world);

    for (const key of Object.keys(CURRENCIES)) {
      this.appendHistory(world, key, bank.currencyRates[key]);
    }
    return bank.currencyRates;
  }

  // â”€â”€ dominance failsafe (design Component 3 / Algorithm 2) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  //
  // If >= 75% of active nations use the same currency, that currency's
  // consecutive-dominance counter (bank.dominance[key].dominantTurns)
  // increments; on every 3rd consecutive dominant turn its live rate is
  // multiplied by 0.85, floored at this.minRate (25). When the share drops
  // below 75% the counter resets to 0, so the next decay needs 3 fresh
  // dominant turns. With no active nations the failsafe is skipped entirely
  // (Scenario 6: no division by zero, no counters created).
  applyDominanceFailsafe(world) {
    const { bank, world: w } = this._bank(world);
    const nations = this._nations(w);
    if (!nations || nations.length === 0) return; // Scenario 6: skip safely

    const dominance = bank.dominance;
    for (const key of Object.keys(CURRENCIES)) {
      const usageCount = this._usageCount(w, key);
      const share = usageCount / nations.length;
      if (share >= 0.75) {
        const entry = (dominance[key] ||= { dominantTurns: 0 });
        entry.dominantTurns = (entry.dominantTurns || 0) + 1;
        if (entry.dominantTurns % 3 === 0) {
          const rate = bank.currencyRates[key] ?? CURRENCIES[key].baseRate;
          const decayed = Math.floor(rate * 0.85);
          bank.currencyRates[key] = Math.max(
            this.minRate,
            Number.isFinite(decayed) ? decayed : this.minRate,
          );
        }
      } else if (dominance[key]) {
        // Dominance broken: reset the consecutive counter.
        dominance[key].dominantTurns = 0;
      }
    }
    return bank.dominance;
  }

  getRate(currency, world) {
    const { bank } = this._bank(world);
    const key = CURRENCIES[currency] ? currency : "epoch";
    return bank.currencyRates[key] ?? CURRENCIES[key].baseRate;
  }

  getHistory(currency, world) {
    const { bank } = this._bank(world);
    if (!CURRENCIES[currency]) return [];
    return bank.currencyHistory[currency] || [];
  }

  // Append one history entry for a currency; keeps the last 90 entries.
  appendHistory(world, currency, rate) {
    const { bank, world: w } = this._bank(world);
    if (!CURRENCIES[currency]) return;
    const history = (bank.currencyHistory[currency] ||= []);
    history.push({
      turn: this._currentTurn(w),
      rate: Math.round(rate * 1000) / 1000,
      at: Date.now(),
    });
    while (history.length > HISTORY_CAP) history.shift();
    return history;
  }


  // ── Investment pressure (spec: currency-investment, Task 2.2) ─────────────
  // Sparse per-turn bucket model:
  // bank.investPressure[key] = { buckets:[{turn,net}], sumNet }

  // Upsert delta into the current turn bucket; merge if same turn exists.
  addInvestPressure(bank, currencyKey, currentTurn, delta) {
    if (!CURRENCIES[currencyKey]) return;
    const d = Number(delta);
    if (!Number.isFinite(d) || d === 0) return;
    if (!bank.investPressure) bank.investPressure = {};
    if (!bank.investPressure[currencyKey]) {
      bank.investPressure[currencyKey] = { buckets: [], sumNet: 0 };
    }
    const ip = bank.investPressure[currencyKey];
    const existing = ip.buckets.find((b) => b.turn === currentTurn);
    if (existing) {
      existing.net += d;
    } else {
      ip.buckets.push({ turn: currentTurn, net: d });
    }
    ip.sumNet += d;
  }

  // Remove buckets where currentTurn - bucket.turn >= 72; update sumNet.
  expireInvestBuckets(bank, currencyKey, currentTurn) {
    if (!CURRENCIES[currencyKey]) return;
    if (!bank.investPressure || !bank.investPressure[currencyKey]) return;
    const ip = bank.investPressure[currencyKey];
    let removed = 0;
    ip.buckets = ip.buckets.filter((b) => {
      if (currentTurn - b.turn >= 72) { removed += b.net; return false; }
      return true;
    });
    if (removed !== 0) ip.sumNet -= removed;
  }
  // Record spending for currency rate dynamics (wired into currencyBuy and
  // other money actions in task 9).
  recordSpending(world, currencyKey, amount) {
    const { bank } = this._bank(world);
    if (!CURRENCIES[currencyKey]) return;
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return;
    bank.spending[currencyKey] = (bank.spending[currencyKey] || 0) + value;
    return bank.spending[currencyKey];
  }

  // ── Stacked tax/bill interest calculations (server-side) ──────────────────
  // These mirror the client WorldBankSystem methods but run on the server
  // with full access to world state.

  /**
   * Calculate tax interest rate for a nation's currency.
   * Uses the server's currency rates and world state.
   * Returns a decimal rate (e.g., 0.025 = 2.5%)
   */
  calculateTaxInterestRate(nation, world) {
    if (!nation || !nation.currency) return 0;
    const currencyKey = nation.currency;
    if (!CURRENCIES[currencyKey]) return 0;

    const { bank } = this._bank(world);
    const baseRate = 0.005; // 0.5% base interest rate

    // Factor 1: Currency usage - more nations on currency = more stable = lower rate
    const nationsOnCurrency = this._countNationsOnCurrency(world, currencyKey);
    const totalNations = Math.max(this._countTotalNations(world), 1);
    const usageFactor = nationsOnCurrency / totalNations; // 0 to 1

    // Factor 2: Stacked taxes - more nations stacking taxes = higher demand = higher rate
    const nationsWithStackedTaxes = this._countNationsWithStackedTaxes(world, currencyKey);
    const stackedFactor = nationsOnCurrency > 0 ? nationsWithStackedTaxes / nationsOnCurrency : 0;

    // Factor 3: Other currencies rising/falling = uncertainty = higher rate
    const volatilityFactor = this._getOtherCurrencyVolatility(world, currencyKey);

    // Combined rate calculation
    let rate = baseRate * (1 + usageFactor * 0.5) * (1 + stackedFactor * 1.0) * (1 + volatilityFactor * 0.5);

    // Apply global tax influence (opposite of bills/loans: when global rates rise, taxes fall)
    rate = rate * this._getGlobalTaxMultiplier(world);

    // Apply World Lottery rate impact (inverse for taxes: bank payouts lower tax rates)
    const lottery = world.state.lottery;
    if (lottery && lottery.pool && lottery.pool > 0) {
      // Simplified: higher lottery pool = lower tax rates
      rate = rate / (1 + Math.min(lottery.pool / 50_000_000, 0.5));
    }

    // Cap at reasonable maximum
    return Math.min(Math.max(rate, 0), 0.15); // 0% to 15%
  }

  /**
   * Calculate bill interest rate for a nation's currency.
   * Always higher than tax interest rate to discourage bill stacking.
   * Returns a decimal rate (e.g., 0.050 = 5.0%)
   */
  calculateBillInterestRate(nation, world) {
    const taxRate = this.calculateTaxInterestRate(nation, world);
    // Bills must always be higher than taxes: at least 1.5x tax rate + 1% minimum gap
    let billRate = taxRate * 1.5 + 0.01;

    // Apply global rise influence (bills rise with global instability)
    billRate = billRate * this._getGlobalRiseMultiplier(world);

    // Apply World Lottery rate impact (bank payouts raise bill rates)
    const lottery = world.state.lottery;
    if (lottery && lottery.pool && lottery.pool > 0) {
      // Simplified: higher lottery pool = higher bill rates
      billRate = billRate * (1 + Math.min(lottery.pool / 50_000_000, 0.5));
    }

    // Cap at reasonable maximum
    return Math.min(Math.max(billRate, 0), 0.30); // 0% to 30%
  }

  /**
   * Calculate compound interest for stacked taxes.
   * Interest starts applying when stackedTaxesTurns >= TAX_STACK_THRESHOLD (12).
   * Compounds every TAX_COMPOUND_INTERVAL (6) turns after threshold.
   */
  calculateTaxInterest(stackedAmount, stackedTurns, rate) {
    const TAX_STACK_THRESHOLD = 12;
    const TAX_COMPOUND_INTERVAL = 6;
    if (stackedTurns < TAX_STACK_THRESHOLD || rate <= 0 || stackedAmount <= 0) return 0;

    const turnsPastThreshold = stackedTurns - TAX_STACK_THRESHOLD;
    const compoundingPeriods = Math.floor(turnsPastThreshold / TAX_COMPOUND_INTERVAL) + 1;

    // Compound interest formula: A = P(1 + r)^n, interest = A - P
    const interest = stackedAmount * (Math.pow(1 + rate, compoundingPeriods) - 1);
    return Math.floor(interest);
  }

  /**
   * Calculate compound interest for stacked bills.
   * Interest starts applying when stackedBillsTurns >= BILL_STACK_THRESHOLD (24).
   * Compounds every BILL_COMPOUND_INTERVAL (12) turns after threshold.
   */
  calculateBillInterest(stackedAmount, stackedTurns, rate) {
    const BILL_STACK_THRESHOLD = 24;
    const BILL_COMPOUND_INTERVAL = 12;
    if (stackedTurns < BILL_STACK_THRESHOLD || rate <= 0 || stackedAmount <= 0) return 0;

    const turnsPastThreshold = stackedTurns - BILL_STACK_THRESHOLD;
    const compoundingPeriods = Math.floor(turnsPastThreshold / BILL_COMPOUND_INTERVAL) + 1;

    // Compound interest formula: A = P(1 + r)^n, interest = A - P
    const interest = stackedAmount * (Math.pow(1 + rate, compoundingPeriods) - 1);
    return Math.floor(interest);
  }

  // ── Helper methods for interest calculations ──────────────────────────────

  _countNationsOnCurrency(world, currencyKey) {
    let count = 0;
    if (world && world.state && world.state.nations) {
      for (const n of Object.values(world.state.nations)) {
        if (n.currency === currencyKey) count++;
      }
    }
    return count;
  }

  _countTotalNations(world) {
    return world && world.state && world.state.nations ? Object.keys(world.state.nations).length : 1;
  }

  _countNationsWithStackedTaxes(world, currencyKey) {
    let count = 0;
    if (world && world.state && world.state.nations) {
      for (const n of Object.values(world.state.nations)) {
        if (n.currency === currencyKey && (n.stackedTaxes || 0) > 0) count++;
      }
    }
    return count;
  }

  _getOtherCurrencyVolatility(world, currencyKey) {
    if (!world || !world.state || !world.state.worldBank || !world.state.worldBank.currencyHistory) {
      return 0;
    }
    let volatility = 0;
    let count = 0;
    for (const [key, history] of Object.entries(world.state.worldBank.currencyHistory)) {
      if (key === currencyKey || !CURRENCIES[key]) continue;
      if (!history || history.length < 2) continue;
      // Calculate standard deviation of recent rates
      const recent = history.slice(-10);
      const rates = recent.map(h => h.rate);
      const mean = rates.reduce((a, b) => a + b, 0) / rates.length;
      const variance = rates.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / rates.length;
      volatility += Math.sqrt(variance) / Math.max(mean, 1);
      count++;
    }
    return count > 0 ? volatility / count : 0;
  }

  _getGlobalTaxMultiplier(world) {
    // When global rates are rising, tax rates fall (inverse relationship)
    if (!world || !world.state || !world.state.worldBank || !world.state.worldBank.currencyRates) {
      return 1;
    }
    const rates = Object.values(world.state.worldBank.currencyRates);
    if (rates.length === 0) return 1;
    const avgRate = rates.reduce((a, b) => a + b, 0) / rates.length;
    // Base 100 -> multiplier 1.0. Higher avg rate -> lower multiplier
    return Math.max(0.5, 1.5 - avgRate / 200);
  }

  _getGlobalRiseMultiplier(world) {
    // When global rates are rising, bill rates rise (direct relationship)
    if (!world || !world.state || !world.state.worldBank || !world.state.worldBank.currencyRates) {
      return 1;
    }
    const rates = Object.values(world.state.worldBank.currencyRates);
    if (rates.length === 0) return 1;
    const avgRate = rates.reduce((a, b) => a + b, 0) / rates.length;
    // Base 100 -> multiplier 1.0. Higher avg rate -> higher multiplier
    return Math.max(0.5, 0.5 + avgRate / 200);
  }
}

module.exports = { CurrencyManager, CURRENCIES, worldBankRecord, BASE_RATE };
>>>>>>> origin/main
