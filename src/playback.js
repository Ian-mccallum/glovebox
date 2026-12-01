export function connectPlayback(onLevel) {
  const player = new Audio();
  player.preload = "none";
  let audioContext;
  let analyser;
  let samples;
  let frame = 0;
  let generation = 0;

  function stop() {
    generation += 1;
    player.onended = null;
    player.onerror = null;
    player.pause();
    cancelAnimationFrame(frame);
    if (player.readyState > 0) player.currentTime = 0;
    onLevel(null);
  }

  function prepareMeter() {
    if (!window.AudioContext) return;
    try {
      if (!audioContext) {
        audioContext = new AudioContext();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 512;
        samples = new Uint8Array(analyser.frequencyBinCount);
        audioContext.createMediaElementSource(player).connect(analyser);
        analyser.connect(audioContext.destination);
      }
      if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
    } catch {
      analyser = null;
    }
  }

  function startMeter() {
    if (!analyser || player.paused) return;
    analyser.getByteFrequencyData(samples);
    onLevel(samples);
    frame = requestAnimationFrame(startMeter);
  }

  function play(clip, callbacks) {
    stop();
    const current = generation;
    prepareMeter();

    function finish(failed) {
      if (current !== generation) return;
      stop();
      if (failed) callbacks.fail();
      else callbacks.end();
    }

    player.src = new URL(`../assets/${clip}.mp3`, import.meta.url);
    player.onended = () => finish(false);
    player.onerror = () => finish(true);
    player.play().then(() => {
      if (current !== generation) return;
      callbacks.start();
      startMeter();
    }).catch(() => finish(true));
  }

  return { play, stop };
}
