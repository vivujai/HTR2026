// Colours, action types and shared styles for the whole app.
import { StyleSheet } from "react-native";

export const colors = {
  green: "#2f6b3b",
  greenMid: "#4f9d5d",
  greenPale: "#e4efe2",
  background: "#f2f6f1",
  text: "#1d2b1f",
  textSoft: "#5a6b5c",
  border: "#c9d6c8",
  error: "#b3261e",
  gold: "#fff3c4",
  goldText: "#6b5200",
};

// The 7 things a user can log. "trip" ones use the distance box.
export const MODES = {
  bus: { label: "Bus", emoji: "🚌", trip: true },
  go_train: { label: "GO Train", emoji: "🚆", trip: true },
  bike: { label: "Bike", emoji: "🚲", trip: true },
  walk: { label: "Walk", emoji: "🚶", trip: true },
  car: { label: "Car", emoji: "🚗", trip: true },
  refill: { label: "Refill", emoji: "🫙", trip: false },
  errand: { label: "Car-free errand", emoji: "🛍️", trip: false },
};

export const LEVEL_KG = 5; // one level per 5 kg, same as LEVEL_KG in backend/app.py

export const styles = StyleSheet.create({
  screen: { padding: 12, paddingBottom: 32, gap: 12 },
  card: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  h2: { fontSize: 18, fontWeight: "700", marginBottom: 10, color: colors.text },
  h3: { fontSize: 15, fontWeight: "700", marginTop: 14, marginBottom: 6, color: colors.text },
  text: { fontSize: 15, color: colors.text },
  hint: { fontSize: 13, color: colors.textSoft, marginVertical: 4 },
  result: { fontWeight: "600", color: colors.green, marginTop: 8 },
  error: { fontWeight: "600", color: colors.error, marginTop: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 44,
    fontSize: 16,
    backgroundColor: "white",
    color: colors.text,
  },
  label: { fontSize: 13, color: colors.textSoft, marginTop: 10, marginBottom: 4 },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#eef2ed",
  },
  grow: { flex: 1, minWidth: 0 },
  small: { fontSize: 12, color: colors.textSoft },
  num: { fontWeight: "700", color: colors.green },
  bar: { height: 10, backgroundColor: colors.greenPale, borderRadius: 5, overflow: "hidden" },
});
