// Team: car-free week challenge, leaderboard and the what-if slider.
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Slider from "@react-native-community/slider";
import { api } from "../api";
import { Avatar, Card, ProgressBar, Segmented } from "../components";
import { colors, styles } from "../theme";

export default function TeamScreen({ userId, me, users, version }) {
  const [challenge, setChallenge] = useState(null);
  const [board, setBoard] = useState(null);
  const [show, setShow] = useState("zones");
  const [pct, setPct] = useState(20);
  const [whatIf, setWhatIf] = useState(null);

  useEffect(() => {
    api(`/api/challenge/${userId}`).then(setChallenge).catch(() => {});
    api("/api/leaderboard").then(setBoard).catch(() => {});
  }, [userId, version]);

  useEffect(() => {
    api(`/api/whatif?pct=${pct}`).then(setWhatIf).catch(() => {});
  }, [pct, version]);

  const byId = Object.fromEntries(users.map((u) => [u.id, u]));

  return (
    <>
      <Card title="Car-free week challenge">
        {challenge ? (
          <>
            <Text style={[styles.text, { marginBottom: 10 }]}>
              <Text style={{ fontWeight: "700" }}>{challenge.zone}</Text>: {challenge.done} of {challenge.goal} car-free
              actions in the last 7 days{challenge.done >= challenge.goal ? " 🎉 Challenge complete!" : ""}
            </Text>
            <ProgressBar percent={(challenge.done / challenge.goal) * 100} height={18} color="#3f9a4d" />
            <Text style={[styles.hint, { marginTop: 8 }]}>
              {challenge.kg_behind_leader > 0
                ? `Your zone is ${challenge.kg_behind_leader.toFixed(1)} kg CO2e behind ${challenge.leader} this week.`
                : `Your zone leads Oakville this week with ${challenge.kg_week.toFixed(1)} kg CO2e avoided!`}
            </Text>
          </>
        ) : (
          <Text style={styles.hint}>Loading…</Text>
        )}
      </Card>

      <Card title="Leaderboard this week">
        <Segmented
          options={[
            { value: "zones", label: "Zones" },
            { value: "users", label: "People" },
          ]}
          value={show}
          onChange={setShow}
        />
        {board && show === "zones"
          ? board.zones.map((z, i) => (
              <Row key={z.zone} rank={i + 1} mine={z.zone === me?.zone} title={z.zone} sub={`Green Index ${z.green_index}`} kg={z.kg_week} />
            ))
          : null}
        {board && show === "users"
          ? board.users.map((u, i) => (
              <Row key={u.id} rank={i + 1} mine={u.id === userId} user={byId[u.id] || u} title={u.name} sub={u.zone} kg={u.kg_week} />
            ))
          : null}
      </Card>

      <Card title="What if more students took the bus?">
        <Text style={styles.text}>
          If <Text style={{ fontWeight: "700" }}>{pct}%</Text> more bus trips were taken this week:
        </Text>
        <Slider
          minimumValue={0}
          maximumValue={100}
          step={5}
          value={pct}
          onSlidingComplete={setPct}
          minimumTrackTintColor={colors.green}
          maximumTrackTintColor={colors.greenPale}
          thumbTintColor={colors.green}
          style={{ marginVertical: 8 }}
          accessibilityLabel="Percent more bus trips"
        />
        {whatIf ? (
          <>
            <Bar label="Now" kg={whatIf.before_kg} max={whatIf.after_kg} color="#98cc8b" />
            <Bar label="What if" kg={whatIf.after_kg} max={whatIf.after_kg} color="#2f8a3f" extra={whatIf.extra_kg} />
          </>
        ) : null}
        <Text style={styles.hint}>
          Estimated: repeats this week's logged bus trips through the same impact calculator. All users, last 7 days.
        </Text>
      </Card>
    </>
  );
}

function Row({ rank, mine, user, title, sub, kg }) {
  return (
    <View style={[styles.listRow, mine && { backgroundColor: "#f4faf2", borderRadius: 10, paddingHorizontal: 6 }]}>
      <Text style={{ width: 20, fontWeight: "700", color: colors.textSoft }}>{rank}</Text>
      {user ? <Avatar user={user} size={32} /> : null}
      <View style={styles.grow}>
        <Text style={styles.text} numberOfLines={1}>{title}</Text>
        <Text style={styles.small} numberOfLines={1}>{sub}</Text>
      </View>
      <Text style={styles.num}>{kg.toFixed(1)} kg</Text>
    </View>
  );
}

function Bar({ label, kg, max, color, extra }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginVertical: 4 }}>
      <Text style={{ width: 56, color: colors.text }}>{label}</Text>
      <View style={{ flex: 1, height: 20, backgroundColor: colors.greenPale, borderRadius: 6, overflow: "hidden" }}>
        <View style={{ width: `${(kg / Math.max(max, 0.1)) * 100}%`, height: "100%", backgroundColor: color }} />
      </View>
      <Text style={{ fontWeight: "700", color: colors.text }}>
        {kg.toFixed(1)} kg{extra !== undefined ? ` (+${extra.toFixed(1)})` : ""}
      </Text>
    </View>
  );
}
