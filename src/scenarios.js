export const scenarios = {
  navigation: {
    prompt: "Take me to Chicago and play my driving playlist.",
    reply: "You have about 64 miles of fuel left, and Chicago is 135 miles away. Want me to add a fuel stop on the way?",
    clip: "navigation",
    action: "Add fuel stop",
    label: "Destination",
    title: "Chicago, IL",
    signal: "Route preview",
    stats: [
      { value: "135", unit: "mi", label: "Trip distance" },
      { value: "64", unit: "mi", label: "Fuel range" },
    ],
    after: {
      reply: "I added a fuel stop 38 miles ahead and queued your driving playlist for the trip to Chicago.",
      clip: "navigation-stop",
      action: "Fuel stop added",
      signal: "Fuel stop added",
      status: "Route updated. Driving playlist queued.",
      stats: [
        { value: "135", unit: "mi", label: "Trip distance" },
        { value: "38", unit: "mi", label: "To fuel stop" },
      ],
    },
  },
  vehicle: {
    prompt: "What does that temperature warning mean?",
    reply: "Coolant temperature is higher than expected. When you’re parked, I can summarize what I saw for your mechanic.",
    clip: "vehicle",
    action: "Preview report",
    label: "Cooling system",
    title: "Coolant temperature",
    signal: "Temperature alert",
    stats: [
      { value: "236", unit: "°F", label: "Observed" },
      { value: "225", unit: "°F", label: "Demo threshold" },
    ],
    after: {
      reply: "The coolant reached 236 degrees Fahrenheit during the drive, above the demo threshold of 225. I’ve included both in the mechanic report.",
      clip: "vehicle-report",
      action: "Report ready",
      signal: "Report preview",
      status: "Observations added to report.",
    },
  },
  audio: {
    prompt: "Put on something for the long way home.",
    reply: "I’ve queued Midnight Drive. Want to hear a sample?",
    clip: "audio",
    action: "Play music sample",
    label: "Driving playlist",
    title: "Midnight Drive",
    signal: "Sample ready",
    stats: [
      { value: "01", unit: "", label: "Track" },
      { value: "0:12", unit: "", label: "Sample length" },
    ],
  },
};

export function getScenario(mode, completed) {
  const scenario = scenarios[mode];
  return completed ? { ...scenario, ...scenario.after } : scenario;
}
