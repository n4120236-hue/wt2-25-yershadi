const PLAN_ALIASES = {
  "pay-as-you-go": "pay_as_you_go",
  "pay_as_you_go": "pay_as_you_go",
  "day-pass": "day_pass",
  "day_pass": "day_pass",
  "subscription": "subscription",
};

const VALID_PLANS = Object.keys(PLAN_ALIASES);

function parseNumber(raw) {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : NaN;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed === "") return NaN;
    const num = Number(trimmed);
    return Number.isFinite(num) ? num : NaN;
  }
  return NaN;
}

export function validateBikeInput(input = {}) {
  const details = [];

  const minutes = parseNumber(input.minutes);
  if (Number.isNaN(minutes) || minutes <= 0 || minutes > 10080) {
    details.push("minutes must be a number greater than 0 and up to 10080");
  }

  const distance = parseNumber(input.distance);
  if (Number.isNaN(distance) || distance < 0 || distance > 1000) {
    details.push("distance must be a number from 0 to 1000 (km)");
  }

  const rawPlan = typeof input.plan === "string" ? input.plan.trim().toLowerCase() : "";
  const normalizedPlan = PLAN_ALIASES[rawPlan];
  if (!normalizedPlan) {
    details.push(`plan must be one of: ${VALID_PLANS.join(", ")}`);
  }

  return {
    valid: details.length === 0,
    details,
    value: {
      minutes,
      distance,
      plan: normalizedPlan,
    },
  };
}

export function calculateFares(minutes) {
  const payAsYouGo = 200 + 30 * minutes;
  const dayPass = minutes <= 60 ? 0 : (minutes - 60) * 20;
  const subscription = minutes <= 45 ? 0 : (minutes - 45) * 15;

  return {
    pay_as_you_go: payAsYouGo,
    day_pass: dayPass,
    subscription,
  };
}

export function calculateBikeRide(input = {}) {
  const validation = validateBikeInput(input);
  if (!validation.valid) {
    const err = new Error("Validation failed");
    err.code = "VALIDATION_ERROR";
    err.details = validation.details;
    throw err;
  }

  const { minutes, distance, plan } = validation.value;
  const fares = calculateFares(minutes);
  const co2SavedGrams = Number((distance * 120).toFixed(2));

  const minFare = Math.min(fares.pay_as_you_go, fares.day_pass, fares.subscription);
  const cheapestPlans = Object.entries(fares)
    .filter(([, price]) => price === minFare)
    .map(([key]) => key);

  return {
    input: {
      minutes,
      distance,
      plan,
    },
    fares,
    selectedPlanFare: fares[plan],
    cheapestFare: minFare,
    cheapestPlan: cheapestPlans[0],
    cheapestPlans,
    co2SavedGrams,
    calculatedAt: new Date().toISOString(),
  };
}
