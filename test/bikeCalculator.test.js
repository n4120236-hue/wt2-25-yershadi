import test from "node:test";
import assert from "node:assert/strict";
import { calculateBikeRide, validateBikeInput } from "../src/lib/bikeCalculator.js";

test("calculates fares and CO2 for a typical ride", () => {
  const res = calculateBikeRide({ minutes: 50, distance: 5, plan: "subscription" });
  assert.equal(res.fares.pay_as_you_go, 200 + 50 * 30);
  assert.equal(res.fares.day_pass, 0);
  assert.equal(res.fares.subscription, (50 - 45) * 15);
  assert.equal(res.selectedPlanFare, 75);
  assert.equal(res.cheapestPlan, "day_pass");
  assert.equal(res.co2SavedGrams, 600);
});

test("boundary: 45 minutes makes subscription free", () => {
  const res = calculateBikeRide({ minutes: 45, distance: 3.5, plan: "subscription" });
  assert.equal(res.fares.subscription, 0);
  assert.equal(res.fares.day_pass, 0);
  assert.equal(res.co2SavedGrams, 420);
});

test("boundary: 60 minutes makes day_pass free while subscription charges extra 15 min", () => {
  const res = calculateBikeRide({ minutes: 60, distance: 10, plan: "day-pass" });
  assert.equal(res.fares.day_pass, 0);
  assert.equal(res.fares.subscription, 15 * 15);
  assert.equal(res.cheapestPlan, "day_pass");
  assert.equal(res.co2SavedGrams, 1200);
});

test("boundary: 0 distance is valid and gives 0 CO2 saved", () => {
  const res = calculateBikeRide({ minutes: 20, distance: 0, plan: "pay-as-you-go" });
  assert.equal(res.co2SavedGrams, 0);
  assert.equal(res.fares.pay_as_you_go, 800);
});

test("validation returns all errors at once for invalid fields", () => {
  const check = validateBikeInput({ minutes: -5, distance: -2, plan: "unknown_plan" });
  assert.equal(check.valid, false);
  assert.equal(check.details.length, 3);
});

test("calculateBikeRide throws VALIDATION_ERROR on invalid input", () => {
  assert.throws(
    () => calculateBikeRide({ minutes: 0, distance: 4, plan: "subscription" }),
    (err) => err.code === "VALIDATION_ERROR"
  );
});
