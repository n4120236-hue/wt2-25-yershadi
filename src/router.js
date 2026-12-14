import fs from "node:fs/promises";
import path from "node:path";
import { calculateBikeRide } from "./lib/bikeCalculator.js";
import { appendHistoryRecord, clearHistory, readHistory } from "./lib/historyStore.js";
import {
  escapeHtml,
  parseRequestBody,
  sendHtml,
  sendJson,
  sendMethodNotAllowed,
  sendNotFound,
} from "./lib/httpHelpers.js";

const PUBLIC_DIR = path.resolve(process.cwd(), "public");

const PLAN_LABELS = {
  pay_as_you_go: "Pay-as-you-go (200 KZT + 30 KZT/min)",
  day_pass: "Day pass (first 60 min free, then 20 KZT/min)",
  subscription: "Subscription (first 45 min free, then 15 KZT/min)",
};

function formatPlanLabel(planKey) {
  return PLAN_LABELS[planKey] || planKey;
}

function renderResultHtml(result) {
  const cheapestText = result.cheapestPlans.map(formatPlanLabel).join(", ");
  return `
    <section class="card result-card" aria-live="polite">
      <h2>Calculation Result</h2>
      <p><strong>Selected plan:</strong> ${escapeHtml(formatPlanLabel(result.input.plan))} — <strong>${escapeHtml(result.selectedPlanFare)} KZT</strong></p>
      <p><strong>Cheapest plan:</strong> ${escapeHtml(cheapestText)} — <strong>${escapeHtml(result.cheapestFare)} KZT</strong></p>
      <p><strong>CO₂ saved:</strong> ${escapeHtml(result.co2SavedGrams)} g (${escapeHtml((result.co2SavedGrams / 1000).toFixed(3))} kg)</p>
      <ul class="fare-list">
        <li>Pay-as-you-go: <strong>${escapeHtml(result.fares.pay_as_you_go)} KZT</strong></li>
        <li>Day pass: <strong>${escapeHtml(result.fares.day_pass)} KZT</strong></li>
        <li>Subscription: <strong>${escapeHtml(result.fares.subscription)} KZT</strong></li>
      </ul>
    </section>
  `;
}

function renderErrorsHtml(details = []) {
  if (!details.length) return "";
  const items = details.map((d) => `<li>${escapeHtml(d)}</li>`).join("");
  return `
    <section class="card error-card" role="alert">
      <h2>Input Errors</h2>
      <ul>${items}</ul>
    </section>
  `;
}

function renderHistoryHtml(records = []) {
  if (!records.length) {
    return `<p class="muted">No saved calculations yet.</p>`;
  }
  const items = records
    .slice(0, 10)
    .map(
      (rec) => `
      <li class="history-item">
        <div>
          <strong>${escapeHtml(rec.input?.minutes ?? "-")} min</strong>,
          <strong>${escapeHtml(rec.input?.distance ?? "-")} km</strong>,
          plan: <code>${escapeHtml(rec.input?.plan ?? "-")}</code>
        </div>
        <div>
          Cheapest: <strong>${escapeHtml(rec.cheapestFare ?? "-")} KZT</strong> (${escapeHtml(rec.cheapestPlan ?? "-")}) ·
          CO₂: <strong>${escapeHtml(rec.co2SavedGrams ?? "-")} g</strong>
        </div>
      </li>
    `
    )
    .join("");
  return `<ul class="history-list">${items}</ul>`;
}

async function buildPageHtml({ values = {}, result = null, errors = [] } = {}) {
  const templatePath = path.join(PUBLIC_DIR, "index.html");
  let html = await fs.readFile(templatePath, "utf8");
  const history = await readHistory();

  const minutesVal = escapeHtml(values.minutes ?? "");
  const distanceVal = escapeHtml(values.distance ?? "");
  const selectedPlan = values.plan || "subscription";

  const isPayg = selectedPlan === "pay-as-you-go" || selectedPlan === "pay_as_you_go" ? "selected" : "";
  const isDay = selectedPlan === "day-pass" || selectedPlan === "day_pass" ? "selected" : "";
  const isSub = selectedPlan === "subscription" ? "selected" : "";

  html = html
    .replace("{{MINUTES_VALUE}}", minutesVal)
    .replace("{{DISTANCE_VALUE}}", distanceVal)
    .replace("{{PLAN_PAYG_SELECTED}}", isPayg)
    .replace("{{PLAN_DAY_SELECTED}}", isDay)
    .replace("{{PLAN_SUB_SELECTED}}", isSub)
    .replace("{{ERRORS_BLOCK}}", renderErrorsHtml(errors))
    .replace("{{RESULT_BLOCK}}", result ? renderResultHtml(result) : "")
    .replace("{{HISTORY_BLOCK}}", renderHistoryHtml(history));

  return html;
}

export async function handleRoute(req, res) {
  const method = (req.method || "GET").toUpperCase();
  const parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = parsedUrl.pathname;

  if (pathname === "/") {
    if (method !== "GET") {
      return sendMethodNotAllowed(res, ["GET"]);
    }
    const html = await buildPageHtml();
    return sendHtml(res, 200, html);
  }

  if (pathname === "/style.css") {
    if (method !== "GET") {
      return sendMethodNotAllowed(res, ["GET"]);
    }
    const css = await fs.readFile(path.join(PUBLIC_DIR, "style.css"), "utf8");
    res.writeHead(200, {
      "Content-Type": "text/css; charset=utf-8",
      "Content-Length": Buffer.byteLength(css, "utf8"),
    });
    return res.end(css);
  }

  if (pathname === "/calculate") {
    if (method !== "POST") {
      return sendMethodNotAllowed(res, ["POST"]);
    }

    let formData = {};
    try {
      formData = await parseRequestBody(req);
    } catch (err) {
      if (err.code === "BODY_TOO_LARGE") {
        return sendJson(res, 413, { error: "Payload Too Large (limit 10 KB)" });
      }
      const html = await buildPageHtml({
        values: formData,
        errors: ["Invalid request body format."],
      });
      return sendHtml(res, 400, html);
    }

    try {
      const calculation = calculateBikeRide(formData);
      await appendHistoryRecord(calculation);
      const html = await buildPageHtml({
        values: formData,
        result: calculation,
      });
      return sendHtml(res, 200, html);
    } catch (err) {
      if (err.code === "VALIDATION_ERROR") {
        const html = await buildPageHtml({
          values: formData,
          errors: err.details,
        });
        return sendHtml(res, 400, html);
      }
      throw err;
    }
  }

  if (pathname === "/api/calculate") {
    if (method !== "GET" && method !== "POST") {
      return sendMethodNotAllowed(res, ["GET", "POST"]);
    }

    let rawInput = {};
    if (method === "GET") {
      rawInput = Object.fromEntries(parsedUrl.searchParams.entries());
    } else {
      try {
        rawInput = await parseRequestBody(req);
      } catch (err) {
        if (err.code === "BODY_TOO_LARGE") {
          return sendJson(res, 413, { error: "Payload Too Large (limit 10 KB)" });
        }
        if (err.code === "INVALID_JSON") {
          return sendJson(res, 400, { error: "Bad Request", details: ["Malformed JSON body"] });
        }
        throw err;
      }
    }

    try {
      const calculation = calculateBikeRide(rawInput);
      const saved = await appendHistoryRecord(calculation);
      return sendJson(res, 200, saved);
    } catch (err) {
      if (err.code === "VALIDATION_ERROR") {
        return sendJson(res, 400, {
          error: "Validation failed",
          details: err.details,
        });
      }
      throw err;
    }
  }

  if (pathname === "/api/history") {
    if (method === "GET") {
      const items = await readHistory();
      const rawLimit = parsedUrl.searchParams.get("limit");
      if (rawLimit !== null) {
        const limitNum = Number(rawLimit);
        if (!Number.isInteger(limitNum) || limitNum < 0) {
          return sendJson(res, 400, {
            error: "Validation failed",
            details: ["limit must be a non-negative integer"],
          });
        }
        return sendJson(res, 200, { items: items.slice(0, limitNum) });
      }
      return sendJson(res, 200, { items });
    }

    if (method === "DELETE") {
      await clearHistory();
      res.writeHead(204);
      return res.end();
    }

    return sendMethodNotAllowed(res, ["GET", "DELETE"]);
  }

  return sendNotFound(res);
}
