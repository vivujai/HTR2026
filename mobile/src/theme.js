// Colours, action types and shared styles for the whole app.
import { StyleSheet } from "react-native";

export const colors = {
  mint: "#2ac293",      // page and top bar (sampled from the mockup)
  green: "#18265d",     // main accent: deep navy, used for text, buttons and icons
  greenMid: "#2ac293",  // chart bars and progress fill
  greenPale: "#e1f6ef", // progress tracks and icon circles
  background: "#2ac293",
  text: "#18265d",
  textSoft: "#5b6586",
  border: "#d3ebe2",
  error: "#c0264a",
  gold: "#fff3c4",
  goldText: "#6b5200",
  pink: "#ee5d8b",
  amber: "#f4b53f",
  teal: "#19a7c4",
};

// Poppins, a round geometric sans like the mockup's. Loaded in App.js.
export const FONT = { regular: "Poppins_400Regular", semibold: "Poppins_600SemiBold", bold: "Poppins_700Bold" };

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

export const styles = StyleSheet.create({
  screen: { padding: 12, paddingBottom: 32, gap: 12 },
  card: {
    backgroundColor: "white",
    borderRadius: 24,
    padding: 18,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  h2: { fontSize: 20, fontWeight: "700", marginBottom: 10, color: colors.text },
  h3: { fontSize: 15, fontWeight: "700", marginTop: 14, marginBottom: 6, color: colors.text },
  text: { fontSize: 15, color: colors.text },
  hint: { fontSize: 13, color: colors.textSoft, marginVertical: 4 },
  result: { fontWeight: "600", color: colors.green, marginTop: 8 },
  error: { fontWeight: "600", color: colors.error, marginTop: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    minHeight: 48,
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
    borderBottomColor: "#e9f4ef",
  },
  grow: { flex: 1, minWidth: 0 },
  small: { fontSize: 12, color: colors.textSoft },
  num: { fontWeight: "700", color: colors.green },
  bar: { height: 10, backgroundColor: colors.greenPale, borderRadius: 5, overflow: "hidden" },
});
