import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const DEFAULT_HISTORY_PATH = path.resolve(process.cwd(), "data", "history.json");

async function ensureDir(filePath) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
}

export async function readHistory(filePath = DEFAULT_HISTORY_PATH) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    if (err.code === "ENOENT") {
      return [];
    }
    if (err instanceof SyntaxError) {
      return [];
    }
    throw err;
  }
}

export async function appendHistoryRecord(calculation, filePath = DEFAULT_HISTORY_PATH) {
  await ensureDir(filePath);
  const current = await readHistory(filePath);

  const record = {
    id: crypto.randomUUID(),
    ...calculation,
    createdAt: calculation.calculatedAt || new Date().toISOString(),
  };

  const updated = [record, ...current];
  await fs.writeFile(filePath, JSON.stringify(updated, null, 2), "utf8");
  return record;
}

export async function clearHistory(filePath = DEFAULT_HISTORY_PATH) {
  await ensureDir(filePath);
  await fs.writeFile(filePath, JSON.stringify([], null, 2), "utf8");
}
