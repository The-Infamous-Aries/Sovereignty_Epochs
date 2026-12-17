"use strict";
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const listJavaScript = (directory, recursive = false) => {
  if (!fs.existsSync(directory)) return [];
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const file = `${directory}/${entry.name}`;
      if (entry.isDirectory())
        return recursive ? listJavaScript(file, true) : [];
      return entry.isFile() && entry.name.endsWith(".js") ? [file] : [];
    });
};
const files = [
  "server.js",
  "scripts/check.js",
  ...["core", "entities", "systems", "data", "ui", "map", "utils"].flatMap(
    (dir) => listJavaScript(dir, true),
  ),
  ...["server", "tests"].flatMap((dir) => listJavaScript(dir, true)),
];
for (const file of files)
  execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
console.log(`Syntax checked ${files.length} JavaScript files`);
