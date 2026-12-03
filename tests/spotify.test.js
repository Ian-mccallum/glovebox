import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { createSpotifySessions, spotifyCallback } from "../src/server/spotify-auth.js";
import { createSpotifyPlayer } from "../src/server/spotify-player.js";

test("Spotify binds the PKCE exchange to one browser session and consumes the state once", async () => {
  let exchanged;
  const sessions = createSpotifySessions({ request: async (_url, { body }) => {
    exchanged = body;
    return Response.json({ access_token: "test-access", refresh_token: "test-refresh", expires_in: 3600 });
  } });
  const attempt = sessions.begin("test-client");
  const query = new URL(attempt.url).searchParams;
  assert.equal(query.get("code_challenge_method"), "S256");
  assert.equal(query.get("redirect_uri"), spotifyCallback);
  assert.ok(!query.has("code_verifier"));
  const callback = new URLSearchParams({ code: "test-code", state: query.get("state") });
  assert.equal(await sessions.complete("different-browser", callback), "expired");
  assert.equal(await sessions.complete(attempt.id, new URLSearchParams({ state: "mismatch" })), "expired");
  assert.equal(exchanged, undefined);
  assert.equal(await sessions.complete(attempt.id, callback), "connected");
  assert.equal(createHash("sha256").update(exchanged.get("code_verifier")).digest("base64url"), query.get("code_challenge"));
  assert.equal(await sessions.complete(attempt.id, callback), "expired");
  assert.equal(await sessions.access(attempt.id), "test-access");
});

test("simultaneous Spotify requests share a token refresh", async () => {
  let time = 0;
  let refreshes = 0;
  const sessions = createSpotifySessions({ now: () => time, request: async (_url, { body }) => {
    if (body.get("grant_type") === "refresh_token") {
      refreshes++;
      return Response.json({ access_token: "new-access", expires_in: 3600 });
    }
    return Response.json({ access_token: "old-access", refresh_token: "test-refresh", expires_in: 3600 });
  } });
  const attempt = sessions.begin("test-client");
  const state = new URL(attempt.url).searchParams.get("state");
  await sessions.complete(attempt.id, new URLSearchParams({ code: "test-code", state }));
  time = 3_600_000;
  assert.deepEqual(await Promise.all([sessions.access(attempt.id), sessions.access(attempt.id)]), ["new-access", "new-access"]);
  assert.equal(refreshes, 1);
  assert.equal(sessions.get(attempt.id).refresh, "test-refresh");
});

const requested = { title: "Love Story", artist: "Taylor Swift" };
const track = { uri: "spotify:track:abc123", name: "Love Story", artists: [{ name: "Taylor Swift" }] };
const other = { ...track, uri: "spotify:track:xyz", artists: [{ name: "A cover band" }] };
const laptop = { id: "device123", name: "Laptop", is_active: true };

test("a local recording can show a named song or choose Love Story without contacting Spotify", async () => {
  const player = createSpotifyPlayer({ sessions: { get: () => null }, request: () => assert.fail("Unexpected Spotify request") });
  const result = await player.play(undefined, { title: "Shake It Off", artist: "Taylor Swift", allowDemo: true });
  assert.deepEqual(result, {
    ok: true, simulated: true, title: "Shake It Off", artist: "Taylor Swift",
    message: "Now playing Shake It Off by Taylor Swift in the demo player.",
  });
  for (const title of [undefined, "a song", "love story"]) {
    const choice = await player.play(undefined, { title, artist: "taylor swift", allowDemo: true });
    assert.equal(choice.title, "Love Story");
    assert.equal(choice.artist, "Taylor Swift");
  }
  await assert.rejects(player.play(undefined, requested), { status: 401 });
});

function playbackFixture({ devices = [laptop], tracks = [other, track], states = [], accepted = 204 } = {}) {
  const entry = { access: "test-token" };
  const calls = [];
  const player = createSpotifyPlayer({
    sessions: { get: () => entry, access: async () => entry.access },
    delay: async () => {},
    request: async (input, init) => {
      const url = new URL(input);
      calls.push({ url, init });
      assert.equal(init.headers.Authorization, "Bearer test-token");
      if (url.pathname.endsWith("/devices")) return Response.json({ devices });
      if (url.pathname.endsWith("/search")) return Response.json({ tracks: { items: tracks } });
      if (url.pathname.endsWith("/play")) return new Response(null, { status: accepted });
      const state = states.shift();
      return state ? Response.json(state) : new Response(null, { status: 204 });
    },
  });
  return { player, calls };
}

test("Spotify searches both fields, sends the matching URI, and waits for active playback", async () => {
  const { player, calls } = playbackFixture({ states: [
    { is_playing: true, item: other }, { is_playing: false, item: track }, { is_playing: true, item: track, device: laptop },
  ] });
  const result = await player.play("session", { ...requested, allowDemo: true });
  assert.equal(result.ok, true);
  assert.equal(result.simulated, undefined);
  assert.equal(result.title, requested.title);
  assert.equal(result.artist, requested.artist);
  assert.equal(result.device, "Laptop");
  assert.equal(calls[1].url.searchParams.get("q"), "track:Love Story artist:Taylor Swift");
  assert.equal(calls[2].init.method, "PUT");
  assert.equal(calls[2].url.searchParams.get("device_id"), laptop.id);
  assert.deepEqual(JSON.parse(calls[2].init.body).uris, [track.uri]);
  assert.equal(calls.filter(({ url }) => url.pathname.endsWith("/player")).length, 3);
});

test("a missing device, mismatched artist, or rejected playback cannot produce a success", async () => {
  const missing = playbackFixture({ devices: [] });
  await assert.rejects(missing.player.play("session", requested), /Play any song/);
  assert.equal(missing.calls.length, 1);
  const cover = playbackFixture({ tracks: [other] });
  await assert.rejects(cover.player.play("session", requested), /could not match/);
  assert.equal(cover.calls.length, 2);
  const forbidden = playbackFixture({ accepted: 403 });
  await assert.rejects(forbidden.player.play("session", requested), /Premium/);
});

test("an accepted Spotify command remains unconfirmed if the player never reports the song", async () => {
  const { player } = playbackFixture();
  const result = await player.play("session", requested);
  assert.equal(result.ok, false);
  assert.equal(result.accepted, true);
  assert.match(result.message, /unconfirmed/);
});
