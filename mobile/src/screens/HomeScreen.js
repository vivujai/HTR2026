// Home: XP tracker, one-tap logging, badges, recent activity and the Excel download.
import { useEffect, useState } from "react";
import { Linking, Text, View } from "react-native";
import { api, BASE, post } from "../api";
import { Button, Card, Dropdown, ProgressBar } from "../components";
import { colors, MODES, styles } from "../theme";

const ACTIVITIES = Object.entries(MODES).map(([value, m]) => ({ value, label: `${m.emoji} ${m.label}` }));
const KILOMETRES = [1, 3, 6, 10].map((n) => ({ value: n, label: `${n} km` }));

export default function HomeScreen({ userId, stats, version, reload }) {
  const [action, setAction] = useState("bus");
  const [km, setKm] = useState(6);
  const [result, setResult] = useState({ text: "", error: false });
  const [recent, setRecent] = useState([]);
  const mode = MODES[action];

  useEffect(() => {
    api(`/api/actions/${userId}`).then(setRecent).catch(() => setRecent([]));
  }, [userId, version]);

  async function log() {
    const distance = mode.trip ? km : 0;
    try {
      const data = await post("/api/log", { user_id: userId, action, km: distance });
      const what = mode.trip ? `${mode.label}, ${distance} km` : mode.label;
      setResult({
        text: data.xp > 0 ? `Logged ${what}: +${data.xp} XP (estimated).` : `Logged ${what}. No XP this time.`,
        error: false,
      });
      reload();
    } catch (err) {
      setResult({ text: err.message, error: true });
    }
  }

  return (
    <>
      <XpTracker stats={stats} />

      <Card title="Log a green action">
        <Dropdown label="Activity" options={ACTIVITIES} value={action} onChange={setAction} />
        <Dropdown label="Kilometers" options={KILOMETRES} value={km} onChange={setKm} disabled={!mode.trip} />
        <Button title="Log" kind="primary" onPress={log} style={{ marginTop: 14 }} />
        {result.text ? <Text style={result.error ? styles.error : styles.result}>{result.text}</Text> : null}
      </Card>

      <Card title="Badges">
        {(stats?.badges || []).map((b) => (
          <View key={b.id} style={[styles.listRow, { opacity: b.unlocked ? 1 : 0.5 }]}>
            <Text style={{ fontSize: 22, width: 32, textAlign: "center" }}>{b.unlocked ? "🏅" : "🔒"}</Text>
            <View style={styles.grow}>
              <Text style={[styles.text, { fontWeight: "600" }]}>{b.name}</Text>
              <Text style={styles.small}>{b.how}</Text>
            </View>
          </View>
        ))}
      </Card>

      <Card title="Recent activity">
        {recent.length === 0 ? <Text style={styles.hint}>Nothing logged yet. Log your first action above.</Text> : null}
        {recent.map((r, i) => {
          const m = MODES[r.action];
          return (
            <View key={i} style={styles.listRow}>
              <Text style={{ fontSize: 22, width: 32, textAlign: "center" }}>{m.emoji}</Text>
              <View style={styles.grow}>
                <Text style={styles.text}>{m.trip ? `${m.label}, ${r.km} km` : m.label}</Text>
                <Text style={styles.small}>{r.day}</Text>
              </View>
              <Text style={styles.num}>+{r.xp} XP</Text>
            </View>
          );
        })}
      </Card>

      <Card title="Your data">
        <Button title="⬇ Download all logs (Excel)" onPress={() => Linking.openURL(`${BASE}/api/export.xlsx`)} />
      </Card>
    </>
  );
}

function XpTracker({ stats }) {
  if (!stats) return <Card title="Your XP"><Text style={styles.hint}>Loading…</Text></Card>;
  const progress = ((stats.xp - stats.level_start_xp) / (stats.next_level_xp - stats.level_start_xp)) * 100;
  const max = Math.max(...stats.week.map((d) => d.xp), 1);
  return (
    <Card title="Your XP">
      <View style={{ flexDirection: "row" }}>
        <Stat value={stats.xp.toLocaleString()} label="total XP (estimated)" />
        <Stat value={stats.level} label="level" />
        <Stat value={stats.streak} label="day car-free streak" />
      </View>
      <View style={{ marginTop: 12 }}>
        <ProgressBar percent={progress} />
      </View>
      <Text style={styles.hint}>
        {(stats.next_level_xp - stats.xp).toLocaleString()} XP to level {stats.level + 1}
      </Text>

      <Text style={styles.h3}>XP, last 7 days</Text>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6, height: 120 }}>
        {stats.week.map((d) => (
          <View key={d.day} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
            <Text style={{ fontSize: 10, color: colors.green }}>{d.xp || ""}</Text>
            <View
              style={{
                width: "100%",
                height: `${(d.xp / max) * 80}%`,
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
