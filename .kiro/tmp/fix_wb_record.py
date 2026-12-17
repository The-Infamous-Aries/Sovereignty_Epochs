with open("server/world-currency.js", "r", encoding="utf-8") as f:
    raw = f.read()

old = """    currencyRates100k: bank.currencyRates100k || false,
    investPressure: bank.investPressure || {},
    lottery: (state && state.lottery) || {},
  };"""

new = """    currencyRates100k: bank.currencyRates100k || false,
    investPressure: bank.investPressure || {},
    dominance: bank.dominance || {},
    globalResources: bank.globalResources || {},
    lottery: (state && state.lottery) || {},
  };"""

if old in raw:
    raw = raw.replace(old, new)
    print("worldBankRecord extended")
else:
    print("ERROR: worldBankRecord anchor not found")

with open("server/world-currency.js", "w", encoding="utf-8") as f:
    f.write(raw)
print("saved")
