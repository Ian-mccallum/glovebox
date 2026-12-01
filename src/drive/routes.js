const endpoint = "/api/drive/routes";
const demoStart = "State Farm Center in Champaign";
const maxLocationAge = 120000;

export function createRoutes({
  onResult,
  fetchImpl = fetch,
  geolocation = globalThis.navigator?.geolocation,
  permissions = globalThis.navigator?.permissions,
} = {}) {
  let lastPosition;
  let pending;
  let route;
  let index = 0;

  async function locate() {
    if (!geolocation) return null;
    try {
      const position = await new Promise((resolve, reject) => {
        geolocation.getCurrentPosition(resolve, reject, { timeout: 4500, maximumAge: maxLocationAge });
      });
      lastPosition = {
        coords: { latitude: position.coords.latitude, longitude: position.coords.longitude },
        timestamp: position.timestamp || Date.now(),
      };
      return lastPosition.coords;
    } catch {
      lastPosition = undefined;
      return null;
    }
  }

  async function requestLocation() {
    const position = await locate();
    return position
      ? { ok: true, message: "Your location will be used for the next route." }
      : { ok: false, message: `Location is unavailable. Directions will start at ${demoStart}, the demo starting point.` };
  }

  async function permittedOrigin() {
    let granted = false;
    try {
      if (permissions?.query) {
        const permission = await permissions.query({ name: "geolocation" });
        if (permission.state !== "granted") {
          lastPosition = undefined;
          return null;
        }
        granted = true;
      }
    } catch {
      // Some browsers support location but do not expose its permission state.
    }
    if (lastPosition && Date.now() - lastPosition.timestamp < maxLocationAge) return lastPosition.coords;
    return granted ? locate() : null;
  }

  function showManeuver() {
    const maneuver = route.steps[index];
    const step = index + 1;
    const total = route.steps.length;
    onResult?.({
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

  async function navigate({ destination } = {}) {
    pending?.abort();
    const controller = new AbortController();
    pending = controller;
    route = undefined;
    index = 0;
    const superseded = { ok: false, message: "A newer route request replaced this one." };
    try {
      const origin = await permittedOrigin();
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
        onResult?.({ source: "Google Maps", title: "Directions unavailable", detail: message, meta: result.originLabel || "", mapsUrl: result.mapsUrl });
        return { ok: false, message };
      }
      route = result;
      return showManeuver();
    } catch {
      if (controller.signal.aborted) return superseded;
      const message = "The local directions server could not be reached. Start Glovebox and try again.";
      onResult?.({ source: "Google Maps", title: "Directions unavailable", detail: message, meta: "" });
      return { ok: false, message };
    } finally {
      if (pending === controller) pending = undefined;
    }
  }

  function next() {
    if (pending) return { ok: false, message: "The route is still loading. Ask again in a moment." };
    if (!route) return { ok: false, message: "Ask me for a destination first." };
    if (index === route.steps.length - 1) {
      return { ok: true, complete: true, message: `That was the final maneuver for ${route.destination}.` };
    }
    index += 1;
    return showManeuver();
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
