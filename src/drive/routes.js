const endpoint = "/api/drive/routes";
const fallbackStart = "Siebel Center for Design in Champaign";

export function createRoutes({
  onResult,
  fetchImpl = fetch,
  geolocation = globalThis.navigator?.geolocation,
  locationTimeout = 4500,
} = {}) {
  let locationRequest;
  let pending;
  let route;
  let index = 0;

  function locate() {
    if (!geolocation) return null;
    if (locationRequest) return locationRequest;
    locationRequest = new Promise(resolve => {
      // The geolocation API's timeout starts after permission is granted.
      const timer = setTimeout(() => resolve(null), locationTimeout);
      function finish(coords) {
        clearTimeout(timer);
        resolve(coords);
      }
      try {
        geolocation.getCurrentPosition(
          ({ coords }) => finish({ latitude: coords.latitude, longitude: coords.longitude }),
          () => finish(null),
          { timeout: locationTimeout, maximumAge: 60000 },
        );
      } catch {
        finish(null);
      }
    }).finally(() => { locationRequest = undefined; });
    return locationRequest;
  }

  async function requestLocation() {
    const position = await locate();
    return position
      ? { ok: true, message: "Your location will be used for the next route." }
      : { ok: false, message: `Location is unavailable. Directions will use your specified start, ${fallbackStart}.` };
  }

  function showManeuver(present) {
    const maneuver = route.steps[index];
    const step = index + 1;
    const total = route.steps.length;
    present?.({
      kind: "route",
      source: "Google Maps",
      title: route.destination,
      detail: maneuver,
      meta: `Step ${step} of ${total} · From ${route.originLabel}`,
      mapsUrl: route.mapsUrl,
    });
    return {
      ok: true, destination: route.destination, origin: route.originLabel, step, total, maneuver,
      message: index === 0 ? `Starting from ${route.originLabel}. ${maneuver}` : maneuver,
    };
  }

  async function navigate({ destination } = {}, present = onResult, sessionSignal) {
    pending?.abort();
    const controller = new AbortController();
    const cancel = () => controller.abort();
    if (sessionSignal?.aborted) cancel();
    else sessionSignal?.addEventListener("abort", cancel, { once: true });
    pending = controller;
    route = undefined;
    index = 0;
    const superseded = { ok: false, message: "A newer route request replaced this one." };
    try {
      if (controller.signal.aborted) return superseded;
      const origin = await locate();
      if (controller.signal.aborted) return superseded;
      const response = await fetchImpl(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ destination, origin }),
        signal: controller.signal,
      });
      const result = await response.json();
      if (controller.signal.aborted) return superseded;
      if (!response.ok || !Array.isArray(result.steps) || !result.steps.length) {
        const message = result.message || "Glovebox could not get directions. Try again.";
        present?.({ source: "Google Maps", title: "Directions unavailable", detail: message, meta: result.originLabel || "", mapsUrl: result.mapsUrl });
        return { ok: false, message };
      }
      route = result;
      return showManeuver(present);
    } catch {
      if (controller.signal.aborted) return superseded;
      const message = "The local directions server could not be reached. Start Glovebox and try again.";
      present?.({ source: "Google Maps", title: "Directions unavailable", detail: message, meta: "" });
      return { ok: false, message };
    } finally {
      sessionSignal?.removeEventListener("abort", cancel);
      if (pending === controller) pending = undefined;
    }
  }

  function next(present = onResult) {
    if (pending) return { ok: false, message: "The route is still loading. Ask again in a moment." };
    if (!route) return { ok: false, message: "Ask me for a destination first." };
    if (index === route.steps.length - 1) {
      return { ok: true, complete: true, message: `That was the final maneuver for ${route.destination}.` };
    }
    index += 1;
    return showManeuver(present);
  }

  async function getStatus() {
    try {
      const response = await fetchImpl(`${endpoint}/status`);
      if (response.ok) return await response.json();
    } catch {
      // A static file host or stopped local server cannot serve the Routes endpoint.
    }
    return { configured: false };
  }

  return { navigate, next, requestLocation, getStatus };
}
