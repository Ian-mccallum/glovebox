import assert from "node:assert/strict";
import { test } from "node:test";
import { createRoutes } from "../src/drive/routes.js";
import { computeRoute, routesStatus } from "../src/server/google-routes.js";

const localOrigin = "http://127.0.0.1:4321";

function localRequest(body, origin = localOrigin) {
  return new Request(`${localOrigin}/api/drive/routes`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify(body),
  });
}

function exampleResponse(instructions) {
  return Response.json({
    routes: [{ legs: [{ steps: instructions.map(text => ({ navigationInstruction: { instructions: text } })) }] }],
    geocodingResults: { destination: { placeId: "test-place-id" } },
  });
}

test("the first and next maneuvers use only Google's ordered steps and the Champaign stadium address", async () => {
  const output = [];
  let calls = 0;
  const upstream = async (url, init) => {
    calls++;
    assert.equal(url, "https://routes.googleapis.com/directions/v2:computeRoutes");
    assert.equal(init.headers["X-Goog-Api-Key"], "test-only");
    const body = JSON.parse(init.body);
    assert.equal(body.travelMode, "DRIVE");
    assert.match(body.destination.address, /1402 S First St, Champaign/);
    assert.match(body.origin.address, /1208 S 4th St, Champaign/);
    return exampleResponse(["First instruction returned by Google.", "Second instruction returned by Google."]);
  };
  const controller = createRoutes({
    onResult: result => output.push(result),
    fetchImpl: (_, init) => computeRoute(localRequest(JSON.parse(init.body)), "test-only", upstream),
  });
  assert.equal(controller.next().ok, false);
  const first = await controller.navigate({ destination: "Memorial Stadium in Champaign, Illinois." });
  const second = controller.next();
  assert.equal(first.maneuver, "First instruction returned by Google.");
  assert.match(first.message, /Siebel Center for Design.*presenter-provided start/);
  assert.equal(second.message, "Second instruction returned by Google.");
  assert.equal(controller.next().complete, true);
  assert.equal(calls, 1);
  assert.equal(output[0].title, "Memorial Stadium, Champaign");
  assert.match(output[1].meta, /Step 2 of 2/);
  assert.equal(new URL(output[0].mapsUrl).searchParams.get("destination_place_id"), "test-place-id");
});

test("a granted device location is sent to Google; a different named destination is preserved", async () => {
  const coords = { latitude: 40.11, longitude: -88.23 };
  let providerBody;
  const controller = createRoutes({
    geolocation: { getCurrentPosition: resolve => resolve({ coords, timestamp: Date.now() }) },
    fetchImpl: (_, init) => computeRoute(localRequest(JSON.parse(init.body)), "test-only", async (_, request) => {
      providerBody = JSON.parse(request.body);
      return exampleResponse(["Use the supplied origin."]);
    }),
  });
  const first = await controller.navigate({ destination: "Memorial Stadium, Lincoln, Nebraska" });
  assert.equal(first.ok, true);
  assert.equal(first.origin, "Your current location");
  assert.deepEqual(providerBody.origin.location.latLng, coords);
  assert.equal(providerBody.destination.address, "Memorial Stadium, Lincoln, Nebraska");
});

test("an unanswered location prompt falls back to SCD and revoking permission discards a previous position", async () => {
  let locationState = "waiting";
  const starts = [];
  const coords = { latitude: 40.1, longitude: -88.23 };
  const controller = createRoutes({
    locationTimeout: 10,
    geolocation: { getCurrentPosition(resolve, reject) {
      if (locationState === "granted") resolve({ coords });
      if (locationState === "denied") reject({ code: 1 });
    } },
    fetchImpl: (_, init) => {
      starts.push(JSON.parse(init.body).origin);
      return Promise.resolve(Response.json({ destination: "Memorial Stadium", steps: ["Sample maneuver."], originLabel: "Test" }));
    },
  });
  await controller.navigate({ destination: "Memorial Stadium" });
  locationState = "granted";
  await controller.navigate({ destination: "Memorial Stadium" });
  locationState = "denied";
  await controller.navigate({ destination: "Memorial Stadium" });
  assert.deepEqual(starts, [null, coords, null]);
});

test("invalid inputs, missing configuration and rejected keys return actionable errors without fake steps", async () => {
  let calls = 0;
  const rejected = async () => {
    calls++;
    return Response.json({ error: { message: "private provider detail" } }, { status: 403 });
  };
  const body = { destination: "Memorial Stadium" };
  assert.equal((await computeRoute(localRequest(body, "https://example.com"), "test-only", rejected)).status, 403);
  assert.equal((await computeRoute(localRequest({ ...body, origin: { latitude: 180, longitude: 0 } }), "test-only", rejected)).status, 400);
  assert.equal((await computeRoute(localRequest({ destination: "" }), "test-only", rejected)).status, 400);
  const missing = await computeRoute(localRequest(body), undefined, rejected);
  const failure = await missing.json();
  assert.equal(missing.status, 503);
  assert.match(failure.message, /GOOGLE_ROUTES_API_KEY/);
  assert.equal(new URL(failure.mapsUrl).origin, "https://www.google.com");
  assert.equal(failure.steps, undefined);
  assert.equal(calls, 0);
  const denied = await (await computeRoute(localRequest(body), "test-only", rejected)).json();
  assert.match(denied.message, /Google rejected/);
  assert.doesNotMatch(JSON.stringify(denied), /private provider detail|test-only/);
});

test("a new route clears previous steps and supersedes any late server response", async () => {
  const output = [];
  let finishOld;
  let oldRequestSent;
  const started = new Promise(resolve => { oldRequestSent = resolve; });
  const controller = createRoutes({
    onResult: result => output.push(result.title),
    fetchImpl: async (_, init) => {
      const { destination } = JSON.parse(init.body);
      if (destination === "First") {
        oldRequestSent();
        return new Promise(resolve => { finishOld = resolve; });
      }
      return Response.json({ message: "No route." }, { status: 422 });
    },
  });
  const older = controller.navigate({ destination: "First" });
  await started;
  assert.equal(controller.next().ok, false);
  assert.equal((await controller.navigate({ destination: "Second" })).ok, false);
  finishOld(Response.json({ destination: "First", steps: ["Outdated"], originLabel: "Your location" }));
  assert.equal((await older).ok, false);
  assert.deepEqual(output, ["Directions unavailable"]);
  assert.equal(controller.next().ok, false);
});

test("status only reports configuration and empty routes never become directions", async () => {
  const request = new Request(`${localOrigin}/api/drive/routes/status`);
  assert.deepEqual(await routesStatus(request, "test-only").json(), { configured: true });
  assert.deepEqual(await routesStatus(request, "").json(), { configured: false });
  const empty = await computeRoute(localRequest({ destination: "Memorial Stadium" }), "test-only", async () => exampleResponse([]));
  assert.equal(empty.status, 422);
  assert.match((await empty.json()).message, /no driving instructions/);
});

test("ending a voice session while waiting for GPS prevents a route request or cockpit update", async () => {
  const session = new AbortController();
  let returnPosition;
  let requests = 0;
  let updates = 0;
  const routes = createRoutes({
    geolocation: { getCurrentPosition(resolve) { returnPosition = resolve; } },
    fetchImpl: async () => { requests++; return Response.json({}); },
  });
  const first = routes.navigate({ destination: "Memorial Stadium" }, () => { updates++; }, session.signal);
  session.abort();
  returnPosition({ coords: { latitude: 40.1, longitude: -88.2 } });
  assert.equal((await first).ok, false);
  assert.equal(requests, 0);
  assert.equal(updates, 0);
});
