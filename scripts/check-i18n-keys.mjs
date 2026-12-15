import fs from "node:fs";

const messagesDir = new URL("../messages/", import.meta.url);

function flattenKeys(dictionary, prefix = "") {
  return Object.entries(dictionary).flatMap(([key, value]) => {
    const fullKey = prefix + key;
    return value && typeof value === "object"
      ? flattenKeys(value, fullKey + ".")
      : [fullKey];
  });
}

function readKeys(file) {
  const dictionary = JSON.parse(fs.readFileSync(new URL(file, messagesDir), "utf8"));
  return new Set(flattenKeys(dictionary));
}

const english = readKeys("en.json");

for (const file of fs.readdirSync(messagesDir)) {
  if (file === "en.json" || !file.endsWith(".json")) continue;

  const keys = readKeys(file);
  const missing = [...english].filter((key) => !keys.has(key));
  const extra = [...keys].filter((key) => !english.has(key));
  if (!missing.length && !extra.length) continue;

  process.exitCode = 1;
  console.log(file, "missing", missing.length, "extra", extra.length);
  if (process.argv[2]) console.log(missing.join("\n"));
}
