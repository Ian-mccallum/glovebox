import assert from "node:assert/strict";
import test from "node:test";
import { createDriveTools } from "../src/drive/voice.js";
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

test("unconfirmed provider actions return an explicit failed result to the voice agent", async () => {
  for (const handler of [async () => undefined, async () => { throw new Error("offline"); }]) {
    const tools = createDriveTools({ play_track: handler }, createRaceReplay());
    const result = JSON.parse(await tools.clientTools.play_track({ title: "Song", artist: "Artist" }));
    assert.equal(result.ok, false);
    assert.ok(result.message);
  }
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
