import re

with open("ui/components/tabs/nation-tab.js", "r", encoding="utf-8") as f:
    raw = f.read()

# Replace the gov bonuses/penalties multiline block
pattern1 = r"\$\{Object\.keys\(govDef\?\.bonuses \|\| \{\}\)\.length > 0 \? `<div class=\"govrel-bonuses\">\+\$\{Object\.entries\(govDef\.bonuses\)\.map\(\(\[k, v\]\) => \{\s*var pct = \(v \* 100\)\.toFixed\(0\) \+ '%';\s*return `\$\{pct\} \$\{humanizeBonus\(k\)\}`;\s*\}\)\.join\(', '\)\}</div>` : ''}\s*\$\{Object\.keys\(govDef\?\.penalties \|\| \{\}\)\.length > 0 \? `<div class=\"govrel-penalties\">\-\$\{Object\.entries\(govDef\.penalties\)\.map\(\(\[k, v\]\) => \{\s*var pct = \(v \* 100\)\.toFixed\(0\) \+ '%';\s*return `\$\{pct\} \$\{humanizeBonus\(k\)\}`;\s*\}\)\.join\(', '\)\}</div>` : ''}"

replacement1 = "            ${Object.keys(govDef?.bonuses || {}).length > 0 ? '<div class=\"govrel-bonuses\">' + Object.entries(govDef.bonuses).map(([k, v]) => formatGovBonus(k, v)).join(', ') + '</div>' : ''}\n            ${Object.keys(govDef?.penalties || {}).length > 0 ? '<div class=\"govrel-penalties\">' + Object.entries(govDef.penalties).map(([k, v]) => formatGovPenalty(k, v)).join(', ') + '</div>' : ''}"

pattern2 = r"\$\{Object\.keys\(relDef\?\.bonuses \|\| \{\}\)\.length > 0 \? `<div class=\"govrel-bonuses\">\+\$\{Object\.entries\(relDef\.bonuses\)\.map\(\(\[k, v\]\) => \{\s*var pct = \(v \* 100\)\.toFixed\(0\) \+ '%';\s*return `\$\{pct\} \$\{humanizeBonus\(k\)\}`;\s*\}\)\.join\(', '\)\}</div>` : ''}\s*\$\{Object\.keys\(relDef\?\.penalties \|\| \{\}\)\.length > 0 \? `<div class=\"govrel-penalties\">\-\$\{Object\.entries\(relDef\.penalties\)\.map\(\(\[k, v\]\) => \{\s*var pct = \(v \* 100\)\.toFixed\(0\) \+ '%';\s*return `\$\{pct\} \$\{humanizeBonus\(k\)\}`;\s*\}\)\.join\(', '\)\}</div>` : ''}"

replacement2 = "            ${Object.keys(relDef?.bonuses || {}).length > 0 ? '<div class=\"govrel-bonuses\">' + Object.entries(relDef.bonuses).map(([k, v]) => formatGovBonus(k, v)).join(', ') + '</div>' : ''}\n            ${Object.keys(relDef?.penalties || {}).length > 0 ? '<div class=\"govrel-penalties\">' + Object.entries(relDef.penalties).map(([k, v]) => formatGovPenalty(k, v)).join(', ') + '</div>' : ''}"

m1 = re.search(pattern1, raw, re.DOTALL)
m2 = re.search(pattern2, raw, re.DOTALL)
print("gov match:", m1 is not None)
print("rel match:", m2 is not None)

raw = re.sub(pattern1, replacement1, raw, flags=re.DOTALL)
raw = re.sub(pattern2, replacement2, raw, flags=re.DOTALL)

print("formatGovBonus present:", "formatGovBonus" in raw)

with open("ui/components/tabs/nation-tab.js", "w", encoding="utf-8") as f:
    f.write(raw)
print("saved")
