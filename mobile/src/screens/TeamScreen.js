// Team: weekly quest and the XP leaderboard.
import { useEffect, useState } from "react";
import { View } from "react-native";
import { api } from "../api";
import { Avatar, Card, ProgressBar, Text } from "../components";
import { colors, styles } from "../theme";

export default function TeamScreen({ userId, users, version }) {
  const [quest, setQuest] = useState(null);
  const [board, setBoard] = useState(null);

  useEffect(() => {
    api(`/api/challenge/${userId}`).then(setQuest).catch(() => {});
    api("/api/leaderboard").then(setBoard).catch(() => {});
  }, [userId, version]);

  const byId = Object.fromEntries(users.map((u) => [u.id, u]));

  return (
    <>
      <Card title="Weekly quest: car-free week">
        {quest ? (
          <>
            <Text style={[styles.text, { marginBottom: 10 }]}>
              <Text style={{ fontWeight: "700" }}>{quest.zone}</Text>: {quest.done} of {quest.goal} car-free actions in
              the last 7 days{quest.done >= quest.goal ? " 🎉 Quest complete!" : ""}
            </Text>
            <ProgressBar percent={(quest.done / quest.goal) * 100} height={18} color={colors.greenMid} />
            <Text style={[styles.hint, { marginTop: 8 }]}>
              {quest.xp_behind_leader > 0
                ? `Your zone is ${quest.xp_behind_leader.toLocaleString()} XP behind ${quest.leader} this week.`
                : `Your zone leads this week with ${quest.xp_week.toLocaleString()} XP!`}
            </Text>
          </>
        ) : (
          <Text style={styles.hint}>Loading…</Text>
        )}
      </Card>

      <Card title="Leaderboard this week">
        {board
          ? board.users.map((u, i) => (
              <View
                key={u.id}
                style={[styles.listRow, u.id === userId && { backgroundColor: colors.greenPale, borderRadius: 16, paddingHorizontal: 8 }]}
              >
                <Text style={{ width: 20, fontWeight: "700", color: colors.textSoft }}>{i + 1}</Text>
                <Avatar user={byId[u.id] || u} size={32} />
                <View style={styles.grow}>
                  <Text style={styles.text} numberOfLines={1}>{u.name}</Text>
                  <Text style={styles.small} numberOfLines={1}>{u.zone}</Text>
                </View>
                <Text style={styles.num}>{u.xp_week.toLocaleString()} XP</Text>
              </View>
            ))
          : <Text style={styles.hint}>Loading…</Text>}
      </Card>
    </>
  );
}
