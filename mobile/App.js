// CanopyQuest mobile app (React Native + Expo).
// Layout: a top bar on every page and 4 tabs at the bottom: Home, Map, Team, Profile.
// All data comes from the Flask server in backend/ (run it with: python app.py --phone).
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { api, loadServer, saveServer } from "./src/api";
import { Avatar } from "./src/components";
import { colors, styles } from "./src/theme";
import ServerScreen from "./src/screens/ServerScreen";
import HomeScreen from "./src/screens/HomeScreen";
import MapScreen from "./src/screens/MapScreen";
import TeamScreen from "./src/screens/TeamScreen";
import ProfileScreen from "./src/screens/ProfileScreen";

const TABS = [
  { key: "home", label: "Home", icon: "🏠" },
  { key: "map", label: "Map", icon: "🗺️" },
  { key: "team", label: "Team", icon: "👥" },
  { key: "profile", label: "Profile", icon: "👤" },
];

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Main />
    </SafeAreaProvider>
  );
}

function Main() {
  const insets = useSafeAreaInsets();
  const [server, setServer] = useState(null); // null = still loading, "" = not set yet
  const [users, setUsers] = useState([]);
  const [userId, setUserId] = useState(1);
  const [stats, setStats] = useState(null);
  const [tab, setTab] = useState("home");
  const [version, setVersion] = useState(0); // goes up after every change so screens reload
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(false);
  const shownBadges = useRef(null); // badge ids already unlocked, so only new ones get a toast
  const [toast, setToast] = useState("");
  const toastAnim = useRef(new Animated.Value(0)).current;

  // On start: read the saved server address and the last user.
  useEffect(() => {
    (async () => {
      const saved = await loadServer();
      const savedUser = Number(await AsyncStorage.getItem("userId"));
      if (savedUser) setUserId(savedUser);
      setServer(saved);
    })();
  }, []);

  const showToast = useCallback(
    (text) => {
      setToast(text);
      Animated.sequence([
        Animated.timing(toastAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
        Animated.delay(3000),
        Animated.timing(toastAnim, { toValue: 0, duration: 250, useNativeDriver: true }),
      ]).start();
    },
    [toastAnim]
  );

  // Show a toast for badges that were locked last time and are unlocked now.
  const checkBadges = useCallback(
    (s) => {
      const unlocked = s.badges.filter((b) => b.unlocked);
      if (shownBadges.current) {
        const fresh = unlocked.filter((b) => !shownBadges.current.has(b.id));
        if (fresh.length) showToast(`Badge unlocked: ${fresh.map((b) => b.name).join(", ")}!`);
      }
      shownBadges.current = new Set(unlocked.map((b) => b.id));
    },
    [showToast]
  );

  // Reload users and your stats whenever the server, user or version changes.
  useEffect(() => {
    if (!server) return;
    (async () => {
      try {
        const list = await api("/api/users");
        setUsers(list);
        const id = list.some((u) => u.id === userId) ? userId : list[0].id;
        if (id !== userId) return setUserId(id);
        const s = await api(`/api/stats/${id}`);
        setStats(s);
        checkBadges(s);
        setError("");
      } catch (err) {
        setError(err.message);
      }
    })();
  }, [server, userId, version, checkBadges]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  function switchUser(id) {
    shownBadges.current = null;
    setUserId(id);
    AsyncStorage.setItem("userId", String(id));
    setPicking(false);
  }

  if (server === null) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.green} />
      </View>
    );
  }
  if (!server) return <ServerScreen onConnected={setServer} />;

  const me = users.find((u) => u.id === userId);
  const today = new Date().toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" });
  const screenProps = { userId, me, users, stats, version, reload, showToast, onServerChange: setServer };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* ===== Top bar ===== */}
      <View
        style={{
          backgroundColor: colors.green,
          paddingTop: insets.top + 10,
          paddingBottom: 10,
          paddingHorizontal: 14,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
        }}
      >
        <Pressable
          onPress={() => setPicking(true)}
          accessibilityLabel="Switch user"
          style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}
        >
          <Avatar user={me} border />
          <View style={{ flex: 1 }}>
            <Text style={{ color: "white", fontWeight: "700", fontSize: 16 }} numberOfLines={1}>
              {me?.name || "…"} ▾
            </Text>
            <Text style={{ color: "white", opacity: 0.85, fontSize: 12 }}>{today} · last 7 days</Text>
          </View>
        </Pressable>
        <TopChip label={`🔥 ${stats?.streak ?? 0}`} />
        <TopChip label={`⭐ ${stats?.level ?? 1}`} />
      </View>

      {error ? (
        <View style={{ backgroundColor: "#fde7e5", padding: 10, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Pressable onPress={reload} style={{ flex: 1 }}>
            <Text style={{ color: colors.error }}>{error} Tap to retry.</Text>
          </Pressable>
          <Pressable onPress={() => saveServer("").then(() => setServer(""))} accessibilityRole="button">
            <Text style={{ color: colors.error, fontWeight: "700" }}>Change server</Text>
          </Pressable>
        </View>
      ) : null}

      {/* ===== Current tab ===== */}
      {tab === "map" ? (
        // The map page scrolls itself, because the map inside it needs touch gestures.
        <MapScreen {...screenProps} />
      ) : (
        <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
          {tab === "home" && <HomeScreen {...screenProps} />}
          {tab === "team" && <TeamScreen {...screenProps} />}
          {tab === "profile" && <ProfileScreen {...screenProps} />}
        </ScrollView>
      )}

      {/* ===== Badge toast ===== */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 20,
          right: 20,
          bottom: insets.bottom + 80,
          opacity: toastAnim,
          transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }],
          backgroundColor: colors.green,
          borderRadius: 12,
          padding: 14,
        }}
      >
        <Text style={{ color: "white", fontWeight: "700", textAlign: "center" }}>{toast}</Text>
      </Animated.View>

      {/* ===== Bottom tabs ===== */}
      <View
        style={{
          flexDirection: "row",
          backgroundColor: "white",
          borderTopWidth: 1,
          borderTopColor: "#dde6dc",
          paddingBottom: insets.bottom,
        }}
      >
        {TABS.map((t) => (
          <Pressable
            key={t.key}
            onPress={() => setTab(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t.key }}
            style={{ flex: 1, alignItems: "center", paddingVertical: 8 }}
          >
            <Text style={{ fontSize: 22 }}>{t.icon}</Text>
            <Text style={{ fontSize: 12, color: tab === t.key ? colors.green : colors.textSoft, fontWeight: tab === t.key ? "700" : "400" }}>
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* ===== User switcher ===== */}
      <Modal visible={picking} transparent animationType="slide" onRequestClose={() => setPicking(false)}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.3)" }} onPress={() => setPicking(false)} />
        <View style={{ backgroundColor: "white", padding: 16, paddingBottom: insets.bottom + 16, borderTopLeftRadius: 16, borderTopRightRadius: 16 }}>
          <Text style={styles.h2}>Switch user</Text>
          {users.map((u) => (
            <Pressable key={u.id} onPress={() => switchUser(u.id)} style={styles.listRow}>
              <Avatar user={u} size={32} />
              <View style={styles.grow}>
                <Text style={styles.text}>{u.name}</Text>
                <Text style={styles.small}>{u.zone}</Text>
              </View>
              {u.id === userId ? <Text style={styles.num}>✓</Text> : null}
            </Pressable>
          ))}
        </View>
      </Modal>
    </View>
  );
}

function TopChip({ label }) {
  return (
    <View style={{ backgroundColor: "rgba(255,255,255,0.18)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text style={{ color: "white", fontWeight: "700" }}>{label}</Text>
    </View>
  );
}
