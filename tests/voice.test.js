import assert from "node:assert/strict";
import test from "node:test";
import { createDriveTools, createVoice } from "../src/drive/voice.js";
import { createRaceReplay, lapSeconds } from "../src/drive/race.js";

test("a legacy and a structured music tool for one utterance start playback once", async () => {
  const requests = [];
  const tools = createDriveTools({
    play_track: async (request) => {
      requests.push(request);
      return { ok: true, message: "The requested track is playing." };
    },
  }, createRaceReplay());
  tools.beginTurn("Play Love Story by Taylor Swift.", 2);
  const first = tools.clientTools.cockpit_action({ action: "music" });
  tools.beginTurn("Play Love Story by Taylor Swift.", 2);
  const second = tools.clientTools.play_track({ title: "Love Story", artist: "Taylor Swift" });
  assert.equal(await first, await second);
  assert.deepEqual(requests, [{ title: "Love Story", artist: "Taylor Swift" }]);
  tools.beginTurn("Play it again.", 5);
  await tools.clientTools.play_track({ title: "Love Story", artist: "Taylor Swift" });
  assert.equal(requests.length, 2);
});

test("next direction advances once per request and an explicit next corner stays in the replay", async () => {
  let advanced = 0;
  const tools = createDriveTools({
    navigate_to: async ({ destination }) => ({ ok: true, message: destination }),
    next_direction: async () => ({ ok: true, message: String(++advanced) }),
  }, createRaceReplay());
  tools.beginTurn("Take me to Memorial Stadium.", 1);
  const route = await tools.clientTools.cockpit_action({ action: "route" });
  assert.equal(JSON.parse(route).message, "Memorial Stadium");
  tools.beginTurn("What's next?", 2);
  await Promise.all([tools.clientTools.cockpit_action({ action: "next" }), tools.clientTools.next_direction({})]);
  assert.equal(advanced, 1);
  tools.beginTurn("What's the next corner?", 3);
  assert.match(JSON.parse(tools.clientTools.cockpit_action({ action: "next" })).message, /Turn one/);
  assert.equal(advanced, 1);
});

test("an artist-only Taylor Swift request reaches the music player through the legacy voice tool", async () => {
  const tools = createDriveTools({
    play_track: async (track) => ({ ...track, ok: true, simulated: true, message: "Demo playback." }),
  }, createRaceReplay());
  tools.beginTurn("Play a Taylor Swift song.", 1);
  const choice = JSON.parse(await tools.clientTools.cockpit_action({ action: "music" }));
  assert.equal(choice.title, "Love Story");
  assert.equal(choice.artist, "Taylor Swift");
  assert.equal(choice.simulated, true);
});

test("unconfirmed provider actions return an explicit failed result to the voice agent", async () => {
  for (const handler of [async () => undefined, async () => { throw new Error("offline"); }]) {
    const tools = createDriveTools({ play_track: handler }, createRaceReplay());
    const result = JSON.parse(await tools.clientTools.play_track({ title: "Song", artist: "Artist" }));
    assert.equal(result.ok, false);
    assert.ok(result.message);
  }
});

test("ending a radio session aborts pending work and prevents queued tools from starting", async (t) => {
  Object.defineProperty(globalThis, "isSecureContext", { configurable: true, value: true });
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia() {} } });
  t.after(() => {
    delete globalThis.isSecureContext;
    delete navigator.mediaDevices;
  });
  let options;
  let finish;
  let calls = 0;
  let signal;
  const voice = createVoice({
    onState() {},
    tools: { play_track: (_, context) => {
      calls++;
      signal = context.signal;
      return new Promise((resolve) => { finish = resolve; });
    } },
  }, async (config) => {
    options = config;
    return { sendContextualUpdate() {}, async endSession() {} };
  });
  await voice.start();
  const late = options.clientTools.play_track({ title: "Song", artist: "Artist" });
  await voice.stop();
  assert.equal(signal.aborted, true);
  finish({ ok: true, message: "Previous session" });
  assert.equal(JSON.parse(await late).ok, false);
  assert.equal(JSON.parse(await options.clientTools.play_track({ title: "Song", artist: "Artist" })).ok, false);
  assert.equal(calls, 1);
});

test("the race engineer uses the recorded lap clock and the original turn-four comparison", () => {
  let now = 0;
  const race = createRaceReplay(null, () => now);
  race({ action: "lap" });
  now = 15000;
  assert.match(race({ action: "next" }).message, /Final sector/);
  race({ action: "pause" });
  now += 20000;
  assert.match(race({ action: "status" }).message, /paused at 15.00/);
  race({ action: "lap" });
  now += lapSeconds * 1000;
  assert.match(race({ action: "status" }).message, /finished at 31.44/);
  assert.match(race({ action: "debrief" }).message, /0.8 seconds.*74.*83/);
});
