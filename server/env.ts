import fs from "node:fs";
import path from "node:path";

let hasLoadedEnv = false;

function parseEnvLine(line: string) {
  const trimmedLine = line.trim();

  if (!trimmedLine || trimmedLine.startsWith("#")) {
    return null;
  }

  const normalizedLine = trimmedLine.startsWith("export ")
    ? trimmedLine.slice("export ".length)
    : trimmedLine;
  const separatorIndex = normalizedLine.indexOf("=");

  if (separatorIndex <= 0) {
    return null;
  }

  const key = normalizedLine.slice(0, separatorIndex).trim();
  let value = normalizedLine.slice(separatorIndex + 1).trim();

  if (!key) {
    return null;
  }

  const isWrappedInQuotes =
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"));

  if (isWrappedInQuotes) {
    value = value.slice(1, -1);
  }

  return { key, value };
}

export function loadEnv() {
  if (hasLoadedEnv) {
    return;
  }

  const candidateFiles = [".env.local", ".env"];

  for (const fileName of candidateFiles) {
    const filePath = path.resolve(process.cwd(), fileName);

    if (!fs.existsSync(filePath)) {
      continue;
    }

    const fileContents = fs.readFileSync(filePath, "utf8");

    for (const line of fileContents.split(/\r?\n/)) {
      const parsedLine = parseEnvLine(line);

      if (!parsedLine || process.env[parsedLine.key] !== undefined) {
        continue;
      }

      process.env[parsedLine.key] = parsedLine.value;
    }
  }

  hasLoadedEnv = true;
}

loadEnv();
