// Home: dashboard, one-tap logging, camera scan and recent activity.
import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { api, post, scanPhoto } from "../api";
import { Button, Card, ProgressBar } from "../components";
import { colors, LEVEL_KG, MODES, styles } from "../theme";

export default function HomeScreen({ userId, stats, version, reload }) {
  const [km, setKm] = useState("6");
  const [result, setResult] = useState({ text: "", error: false });
  const [scanned, setScanned] = useState(null); // receipt waiting for the user to confirm
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    api(`/api/actions/${userId}`).then(setRecent).catch(() => setRecent([]));
  }, [userId, version]);

  async function logAction(action, day = null) {
    const m = MODES[action];
    const distance = m.trip ? Number(km.replace(",", ".")) || 0 : 0;
    try {
      const data = await post("/api/log", { user_id: userId, action, km: distance, day });
      const what = m.trip ? `${m.label}, ${distance} km` : m.label;
      setResult({
        text:
          data.kg_avoided > 0
            ? `Logged ${what}: ${data.kg_avoided.toFixed(2)} kg CO2e avoided vs driving (estimated).`
            : `Logged ${what}. No CO2e avoided this time.`,
        error: false,
      });
      reload();
    } catch (err) {
      setResult({ text: err.message, error: true });
    }
  }

  // Take a photo (or pick one), send it to the server, then ask the user to confirm.
  async function scan(fromCamera) {
    const permission = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return setResult({ text: "CanopyQuest needs permission to use photos for the scan.", error: true });
    }
    const options = { mediaTypes: ["images"], quality: 0.8 };
    const picked = fromCamera
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (picked.canceled) return;
    setResult({ text: "Reading…", error: false });
    try {
      const data = await scanPhoto(picked.assets[0].uri);
      const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD
      if (!data.date || data.date > today) data.date = today;
      setScanned(data);
      setResult({ text: "", error: false });
    } catch (err) {
      setResult({ text: err.message, error: true });
    }
  }

  return (
    <>
      <Dashboard stats={stats} />

      <Card title="Log a green action">
        <Text style={styles.hint}>Set the distance, then tap how you got there.</Text>
        <View style={[styles.row, { marginVertical: 8 }]}>
          <Text style={styles.text}>Distance (km)</Text>
          <TextInput
            value={km}
            onChangeText={setKm}
            keyboardType="decimal-pad"
            style={[styles.input, { width: 70 }]}
            accessibilityLabel="Distance in kilometres"
          />
          {["1", "3", "6", "10"].map((n) => (
            <Button key={n} title={n} small onPress={() => setKm(n)} style={{ minWidth: 40 }} />
          ))}
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {Object.entries(MODES).map(([action, m]) => (
            <Pressable
              key={action}
              onPress={() => logAction(action)}
              accessibilityRole="button"
              accessibilityLabel={`Log ${m.label}`}
              style={({ pressed }) => ({
                width: "23%",
                flexGrow: 1,
                minHeight: 72,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: "#b9cbb9",
                backgroundColor: pressed ? colors.greenPale : "#f7faf6",
                alignItems: "center",
                justifyContent: "center",
                padding: 4,
              })}
            >
              <Text style={{ fontSize: 26 }}>{m.emoji}</Text>
              <Text style={{ fontSize: 12, textAlign: "center", color: colors.text }}>{m.label}</Text>
            </Pressable>
          ))}
        </View>

        {result.text ? <Text style={result.error ? styles.error : styles.result}>{result.text}</Text> : null}

        <View style={{ borderTopWidth: 1, borderTopColor: colors.border, borderStyle: "dashed", marginTop: 14, paddingTop: 12 }}>
          <View style={styles.row}>
            <Button title="📷 Scan pass or receipt" kind="primary" onPress={() => scan(true)} style={{ flexGrow: 1 }} />
            <Button title="Choose photo" onPress={() => scan(false)} />
          </View>
          {scanned ? (
            <View style={{ backgroundColor: "#f7faf6", borderRadius: 10, padding: 10, marginTop: 10 }}>
              <Text style={[styles.text, { fontWeight: "600", marginBottom: 8 }]}>
                Found: {MODES[scanned.action].emoji} {MODES[scanned.action].label} on {scanned.date}
                {scanned.amount ? `, $${scanned.amount.toFixed(2)}` : ""}
                {MODES[scanned.action].trip ? `, ${km} km (distance above)` : ""}. Is that right?
              </Text>
              <View style={styles.row}>
                <Button
                  title="Confirm and log"
                  kind="primary"
                  onPress={() => {
                    logAction(scanned.action, scanned.date);
                    setScanned(null);
                  }}
                />
                <Button title="Cancel" onPress={() => setScanned(null)} />
              </View>
            </View>
          ) : null}
          <Text style={styles.hint}>The photo is read once and never saved.</Text>
        </View>
      </Card>

      <Card title="Recent activity">
        {recent.length === 0 ? <Text style={styles.hint}>Nothing logged yet. Tap a mode above.</Text> : null}
        {recent.map((r, i) => {
          const m = MODES[r.action];
          return (
            <View key={i} style={styles.listRow}>
              <Text style={{ fontSize: 22, width: 32, textAlign: "center" }}>{m.emoji}</Text>
              <View style={styles.grow}>
                <Text style={styles.text}>{m.trip ? `${m.label}, ${r.km} km` : m.label}</Text>
                <Text style={styles.small}>{r.day}</Text>
              </View>
              <Text style={styles.num}>{r.kg_avoided.toFixed(2)} kg</Text>
            </View>
          );
        })}
      </Card>
    </>
  );
}

function Dashboard({ stats }) {
  if (!stats) return <Card title="Your impact"><Text style={styles.hint}>Loading…</Text></Card>;
  const levelStart = stats.next_level_kg - LEVEL_KG;
  const progress = ((stats.kg_avoided - levelStart) / LEVEL_KG) * 100;
  const max = Math.max(...stats.week.map((d) => d.kg), 0.1);
  return (
    <Card title="Your impact">
      <View style={{ flexDirection: "row" }}>
        <Stat value={stats.kg_avoided.toFixed(2)} label="kg CO2e avoided (estimated)" />
        <Stat value={stats.streak} label="day car-free streak" />
        <Stat value={stats.level} label="level" />
      </View>
      <View style={{ marginTop: 12 }}>
        <ProgressBar percent={progress} />
      </View>
      <Text style={styles.hint}>
        {(stats.next_level_kg - stats.kg_avoided).toFixed(2)} kg to level {stats.level + 1}
      </Text>

      <Text style={styles.h3}>Last 7 days</Text>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6, height: 120 }}>
        {stats.week.map((d) => (
          <View key={d.day} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
            <Text style={{ fontSize: 10, color: colors.green }}>{d.kg ? d.kg.toFixed(1) : ""}</Text>
            <View
              style={{
                width: "100%",
                height: `${(d.kg / max) * 80}%`,
                minHeight: 2,
                backgroundColor: colors.greenMid,
                borderTopLeftRadius: 4,
                borderTopRightRadius: 4,
              }}
            />
            <Text style={{ fontSize: 10, color: colors.textSoft, marginTop: 2 }}>
              {new Date(d.day + "T12:00").toLocaleDateString("en-CA", { weekday: "short" })}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

function Stat({ value, label }) {
  return (
    <View style={{ flex: 1, alignItems: "center" }}>
      <Text style={{ fontSize: 26, fontWeight: "700", color: colors.green }}>{value}</Text>
      <Text style={[styles.small, { textAlign: "center" }]}>{label}</Text>
    </View>
  );
}
