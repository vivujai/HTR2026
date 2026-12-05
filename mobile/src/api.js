// Talks to the CanopyQuest Flask server (backend/app.py).
// The phone cannot use "localhost", so the user types the laptop's address once, e.g. http://192.168.1.42:5000
import AsyncStorage from "@react-native-async-storage/async-storage";

let server = "";

export function getServer() {
  return server;
}

export async function loadServer() {
  server = (await AsyncStorage.getItem("server")) || "";
  return server;
}

export async function saveServer(address) {
  let clean = address.trim().replace(/\/+$/, "");
  if (clean && !/^https?:\/\//.test(clean)) clean = "http://" + clean;
  server = clean;
  await AsyncStorage.setItem("server", clean);
  return clean;
}

// Call the API and return the JSON. Throws an Error with the server's message if it fails.
export async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(server + path, {
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    });
  } catch {
    throw new Error(`Can't reach the server at ${server}. Is it running with --phone, on the same Wi-Fi?`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const post = (path, body) => api(path, { method: "POST", body: JSON.stringify(body) });
export const put = (path, body) => api(path, { method: "PUT", body: JSON.stringify(body) });
export const del = (path) => api(path, { method: "DELETE" });

// Send a photo (from the camera or library) to /api/scan. The server reads it and does not save it.
export async function scanPhoto(uri) {
  const form = new FormData();
  form.append("image", { uri, name: "scan.jpg", type: "image/jpeg" });
  let res;
  try {
    res = await fetch(server + "/api/scan", { method: "POST", body: form });
  } catch {
    throw new Error(`Can't reach the server at ${server}.`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Scan failed");
  return data;
}
