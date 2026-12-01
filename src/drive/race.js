// Cinder Ridge's recorded reference lap. Its timing and calls also drive the full replay.
export const lapSeconds = 31.44;
export const raceNotes = [
  [0.105, "Turn one ahead. Medium left, uphill."],
  [0.28, "Tight left ahead. The corner opens on exit."],
  [0.47, "Turn four. Right over the crest."],
  [0.80, "Final sector. Left into the straight."],
];
export const raceDebrief = "Turn four cost 0.8 seconds. Your exit was 74 kilometers per hour. The reference was 83.";

export function createRaceReplay(onResult, clock = () => performance.now()) {
  let elapsed = 0;
  let startedAt = null;
  let phase = "ready";
  const sample = (title, detail, meta = "Cinder Ridge · Recorded lap") => {
    onResult?.({ kind: "race", source: "Race simulation", title, detail, meta });
    return { ok: true, message: "Simulated session. " + detail };
  };
  return ({ action }) => {
    if (startedAt !== null) {
      elapsed = Math.min(lapSeconds, (clock() - startedAt) / 1000);
      if (elapsed === lapSeconds) {
        phase = "finished";
        startedAt = null;
      }
    }
    if (action === "lap") {
      if (phase === "finished") elapsed = 0;
      if (startedAt === null) startedAt = clock() - elapsed * 1000;
      phase = "running";
      return sample("Cinder Ridge", "The recorded lap is running.");
    }
    if (phase === "running" && ["pause", "debrief", "route", "health", "text", "call", "music"].includes(action)) {
      startedAt = null;
      phase = "paused";
    }
    switch (action) {
      case "pause":
      case "status":
        return sample("Cinder Ridge", "Replay " + phase + " at " + elapsed.toFixed(2) + " seconds.");
      case "next":
        return sample("Next corner", raceNotes.find(([fraction]) => fraction > elapsed / lapSeconds)?.[1] ?? "Checkered flag. Lap time, 31.44 seconds.");
      case "debrief":
        return sample("Turn four", raceDebrief);
      case "health":
        return sample("Engine health", "Coolant is 91 degrees Celsius and charging voltage is 13.9 volts. The sample has no stored fault codes.", "Sample OBD-II readings");
      case "route":
        return sample("Paddock gate", "The paddock gate is 2.4 kilometers away on the sample route.");
      case "music":
        return sample("Race day mix", "Playlist preview only.");
      case "text":
        return sample("Crew message", "Message preview: I’m at the paddock.");
      case "call":
        return sample("Crew chief", "Call preview only.");
      default:
        return { ok: false, message: "That operation is unavailable in the race simulator." };
    }
  };
}
