with open("core/databases/worldbank-database.js", "r", encoding="utf-8") as f:
    raw = f.read()

old = """            loans: { type: 'array', default: [] },
            lottery: { type: 'object', default: null }, // world lottery state (pool, tickets, drawings)
            version: { type: 'number', default: 1 }
        };"""

new = """            loans: { type: 'array', default: [] },
            lottery: { type: 'object', default: null }, // world lottery state (pool, tickets, drawings)
            // Currency engine state (spec world-bank-fix / currency-investment)
            currencyRates: { type: 'object', default: {} },
            currencyHistory: { type: 'object', default: {} },
            spending: { type: 'object', default: {} },
            dominance: { type: 'object', default: {} },
            investPressure: { type: 'object', default: {} },
            currencyRates100k: { type: 'boolean', default: false },
            version: { type: 'number', default: 1 }
        };"""

if old in raw:
    raw = raw.replace(old, new)
    print("schema extended")
else:
    print("ERROR: schema anchor not found")

with open("core/databases/worldbank-database.js", "w", encoding="utf-8") as f:
    f.write(raw)
print("saved")
