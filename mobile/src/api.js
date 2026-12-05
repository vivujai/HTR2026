// Talks to the CanopyQuest Flask server (backend/app.py).
import { Platform } from "react-native";

// On the website the app and the API share one address, so paths stay relative.
// In Expo Go there is no shared address: it calls the Vercel site, unless EXPO_PUBLIC_API_URL says otherwise
// (for example http://<laptop IP>:5000 when running `python app.py --phone`).
const DEPLOYED = "https://canopyquest-neon.vercel.app";
export const BASE = process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === "web" ? "" : DEPLOYED);

// Call the API and return the JSON. Throws an Error with the server's message if it fails.
export async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    });
  } catch {
    throw new Error("Can't reach the server. Check your internet and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const post = (path, body) => api(path, { method: "POST", body: JSON.stringify(body) });
