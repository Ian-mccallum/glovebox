import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { getScenario, scenarios } from "../src/scenarios.js";

test("the Chicago drive offers a reachable fuel stop when the destination is out of range", () => {
  const initial = getScenario("navigation", false);
  const updated = getScenario("navigation", true);
  const [trip, range] = initial.stats;
  const [updatedTrip, stop] = updated.stats;

  assert.ok(Number(trip.value) > Number(range.value));
  assert.ok(Number(stop.value) < Number(range.value));
  assert.equal(updatedTrip.value, trip.value);
  assert.match(updated.reply, new RegExp(`\\b${stop.value} miles ahead\\b`));
  assert.equal(getScenario("navigation", false).action, "Add fuel stop");
});

test("the mechanic report uses the same temperature and threshold as the simulated instrument", () => {
  const initial = getScenario("vehicle", false);
  const report = getScenario("vehicle", true);

  for (const stat of initial.stats) {
    assert.match(report.reply, new RegExp(`\\b${stat.value}\\b`));
  }
  assert.match(initial.stats[1].label, /demo threshold/i);
});

test("every scripted response and the driving playlist have bundled audio", async () => {
  const clips = Object.values(scenarios).flatMap(scenario =>
    [scenario.clip, scenario.after?.clip].filter(Boolean),
  );
  for (const clip of [...clips, "midnight-drive"]) {
    const file = await readFile(new URL(`../public/assets/${clip}.mp3`, import.meta.url));
    assert.ok(file.length > 1024, `${clip} must include audio data`);
  }
});
