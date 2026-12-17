with open("core/databases/base-database.js", "r", encoding="utf-8") as f:
    raw = f.read()

old = """            // null is treated as "absent" for optional fields; only required
            // fields reject null (handled above). This lets records store null
            // for optional values without failing type checks.
            if (value !== undefined && value !== null && config.type && typeof value !== config.type) {
                throw new Error(`Field ${field} must be of type ${config.type}`);
            }"""

new = """            // null is treated as "absent" for optional fields; only required
            // fields reject null (handled above). This lets records store null
            // for optional values without failing type checks.
            if (value !== undefined && value !== null && config.type) {
                // 'array' is not a typeof result (typeof [] === 'object'), so
                // arrays must be checked with Array.isArray. This was the
                // root cause of "Field loans must be of type array" on every
                // worldbank save — typeof [] !== 'array' is always true.
                if (config.type === 'array') {
                    if (!Array.isArray(value)) {
                        throw new Error(`Field ${field} must be of type array`);
                    }
                } else if (typeof value !== config.type) {
                    throw new Error(`Field ${field} must be of type ${config.type}`);
                }
            }"""

if old in raw:
    raw = raw.replace(old, new)
    print("validateRecord fixed")
else:
    print("ERROR: anchor not found")

with open("core/databases/base-database.js", "w", encoding="utf-8") as f:
    f.write(raw)
print("saved")
