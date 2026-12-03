import { isLocalRequest, json } from "./local-request.js";

const endpoint = "https://routes.googleapis.com/directions/v2:computeRoutes";
const scdAddress = "1208 S 4th St, Champaign, IL 61820, USA";
const stadiumAddress = "1402 S First St, Champaign, IL 61820, USA";
const fieldMask = [
  "routes.legs.steps.navigationInstruction.instructions",
  "geocodingResults.origin.placeId",
  "geocodingResults.destination.placeId",
].join(",");

export function routesStatus(request, apiKey) {
  if (!isLocalRequest(request)) return json({ message: "Open Glovebox on localhost to use directions." }, 403);
  return json({ configured: Boolean(apiKey?.trim()) });
}

function destinationFor(value) {
  if (typeof value !== "string" || /[\u0000-\u001f\u007f]/u.test(value)) return null;
  const name = value.trim().replace(/\s+/gu, " ");
  if (name.length < 2 || name.length > 200) return null;
  const normalized = name.toLowerCase().replace(/[.,!?]/gu, "").replace(/\s+/gu, " ").trim();
  if (/^(?:the )?(?:gies )?memorial stadium(?: (?:in )?(?:champaign|urbana[- ]champaign)(?: (?:il|illinois))?)?$/.test(normalized)) {
    return { name: "Memorial Stadium, Champaign", address: stadiumAddress };
  }
  return { name, address: name };
}

function validOrigin(origin) {
  return origin && Number.isFinite(origin.latitude) && Math.abs(origin.latitude) <= 90
    && Number.isFinite(origin.longitude) && Math.abs(origin.longitude) <= 180;
}

function directionsUrl(origin, destination, geocoding) {
  const params = new URLSearchParams({
    api: "1",
    travelmode: "driving",
    origin: origin ? `${origin.latitude},${origin.longitude}` : scdAddress,
    destination: destination.address,
  });
  if (geocoding?.origin?.placeId) params.set("origin_place_id", geocoding.origin.placeId);
  if (geocoding?.destination?.placeId) params.set("destination_place_id", geocoding.destination.placeId);
  return `https://www.google.com/maps/dir/?${params}`;
}

function providerError(status) {
  if (status === 401 || status === 403) {
    return "Google rejected the Routes key. Check its API restrictions and enable the Routes API in the presenter’s Google project.";
  }
  if (status === 429) return "Google’s route quota is full. Check the project quota and try again.";
  if (status === 400 || status === 404) return "Google could not resolve that driving route. Try a destination with a city and state.";
  return "Google Maps is unavailable. Try directions again in a moment.";
}

export async function computeRoute(request, apiKey, fetchImpl = fetch) {
  if (!isLocalRequest(request)) return json({ message: "Open Glovebox on localhost to use directions." }, 403);
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return json({ message: "Send the destination as JSON." }, 415);
  }
  if (Number(request.headers.get("content-length")) > 4096) return json({ message: "The route request is too large." }, 413);
  let body;
  try {
    const text = await request.text();
    if (text.length > 4096) return json({ message: "The route request is too large." }, 413);
    body = JSON.parse(text);
  } catch {
    return json({ message: "Send a destination and an optional starting location." }, 400);
  }

  const destination = destinationFor(body?.destination);
  if (!destination) return json({ message: "Give me a place or address to navigate to." }, 400);
  const origin = body.origin;
  if (origin != null && !validOrigin(origin)) return json({ message: "The starting coordinates are invalid. Try your location again." }, 400);
  const originLabel = origin ? "Your current location" : "Siebel Center for Design, Champaign (presenter-provided start)";
  const context = { destination: destination.name, originLabel, mapsUrl: directionsUrl(origin, destination) };
  if (!apiKey?.trim()) {
    return json({ ...context, message: "Google directions need a Routes API key. Set GOOGLE_ROUTES_API_KEY on the local server and restart Glovebox." }, 503);
  }

  try {
    const google = await fetchImpl(endpoint, {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey.trim(), "X-Goog-FieldMask": fieldMask },
      body: JSON.stringify({
        origin: origin ? { location: { latLng: { latitude: origin.latitude, longitude: origin.longitude } } } : { address: scdAddress },
        destination: { address: destination.address },
        travelMode: "DRIVE",
        languageCode: "en-US",
        regionCode: "US",
        units: "IMPERIAL",
      }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(9000)]),
    });
    if (!google.ok) return json({ ...context, message: providerError(google.status) }, google.status === 429 ? 429 : 502);
    const data = await google.json();
    const steps = (data.routes?.[0]?.legs ?? [])
      .flatMap(leg => leg.steps ?? [])
      .map(step => step.navigationInstruction?.instructions?.trim())
      .filter(Boolean);
    if (!steps.length) return json({ ...context, message: "Google returned no driving instructions for this route. Try a different starting point or destination." }, 422);
    return json({ ...context, steps, mapsUrl: directionsUrl(origin, destination, data.geocodingResults) });
  } catch (error) {
    const message = error.name === "TimeoutError" ? "Google Maps took too long to respond. Ask for the route again." : providerError(502);
    return json({ ...context, message }, 502);
  }
}
