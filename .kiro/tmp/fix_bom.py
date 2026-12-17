with open("core/databases/base-database.js", "r", encoding="utf-8") as f:
    raw = f.read()

old = """            const raw = fs.readFileSync(this.file, 'utf8');
            const parsed = JSON.parse(raw);"""

new = """            const raw = fs.readFileSync(this.file, 'utf8');
            // Strip a UTF-8 BOM: Windows editors (and PowerShell utf8 writes)
            // can prefix the file with EF BB BF, which JSON.parse rejects.
            const parsed = JSON.parse(raw.replace(/^\\uFEFF/, ''));"""

if old in raw:
    raw = raw.replace(old, new)
    print("BOM strip added")
else:
    print("ERROR: loadData anchor not found")

with open("core/databases/base-database.js", "w", encoding="utf-8") as f:
    f.write(raw)
print("saved")
