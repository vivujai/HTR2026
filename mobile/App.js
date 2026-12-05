// CanopyQuest app (React Native + Expo): runs on phones and as a website.
// Layout: a top bar on every page and 2 tabs at the bottom: Home and Team.
// All data comes from the Flask server in backend/ (see src/api.js for where it looks).
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Modal, Pressable, ScrollView, View } from "react-native";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { api } from "./src/api";
import { Avatar, IconBubble, Text } from "./src/components";
import { colors, styles } from "./src/theme";
import HomeScreen from "./src/screens/HomeScreen";
import TeamScreen from "./src/screens/TeamScreen";

const TABS = [
  { key: "home", label: "Home", icon: "🏠" },
  { key: "team", label: "Team", icon: "👥" },
];

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Main />
    </SafeAreaProvider>
  );
}

function Main() {
  const insets = useSafeAreaInsets();
  const [ready, setReady] = useState(false); // false until the saved user is read
  const [fontsLoaded] = useFonts({
    Poppins_400Regular: require("./assets/fonts/Poppins_400Regular.ttf"),
    Poppins_600SemiBold: require("./assets/fonts/Poppins_600SemiBold.ttf"),
    Poppins_700Bold: require("./assets/fonts/Poppins_700Bold.ttf"),
  });
  const [users, setUsers] = useState([]);
  const [userId, setUserId] = useState(1);
  const [stats, setStats] = useState(null);
  const [tab, setTab] = useState("home");
  const [version, setVersion] = useState(0); // goes up after every change so screens reload
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(false);
  const shown = useRef(null); // {level, badges} already announced, so only new ones get a pop-up
  const [toast, setToast] = useState("");
  const toastAnim = useRef(new Animated.Value(0)).current;

  // On start: read the last user.
  useEffect(() => {
    (async () => {
      const savedUser = Number(await AsyncStorage.getItem("userId"));
      if (savedUser) setUserId(savedUser);
      setReady(true);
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

  // Pop up when a new level or badge shows up since the last load (not on the first load).
  const announce = useCallback(
    (s) => {
      const badges = new Set(s.badges.filter((b) => b.unlocked).map((b) => b.id));
      if (shown.current) {
        const news = [];
        if (s.level > shown.current.level) news.push(`🎉 Level up! You reached level ${s.level}`);
        s.badges.filter((b) => b.unlocked && !shown.current.badges.has(b.id)).forEach((b) => news.push(`🏅 Badge unlocked: ${b.name}`));
        if (news.length) showToast(news.join("\n"));
      }
      shown.current = { level: s.level, badges };
    },
    [showToast]
  );

  // Reload users and your stats whenever the user or version changes.
  useEffect(() => {
    if (!ready) return;
    (async () => {
      try {
        const list = await api("/api/users");
        setUsers(list);
        const id = list.some((u) => u.id === userId) ? userId : list[0].id;
        if (id !== userId) return setUserId(id);
        const s = await api(`/api/stats/${id}`);
        setStats(s);
        announce(s);
        setError("");
      } catch (err) {
        setError(err.message);
      }
    })();
  }, [ready, userId, version, announce]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  function switchUser(id) {
    shown.current = null;
    setUserId(id);
    AsyncStorage.setItem("userId", String(id));
    setPicking(false);
  }

  if (!ready || !fontsLoaded) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.green} />
      </View>
    );
  }

  const me = users.find((u) => u.id === userId);
  const today = new Date().toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" });
  const screenProps = { userId, me, users, stats, version, reload };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* ===== Top bar ===== */}
      <View
        style={{
          backgroundColor: "white",
          borderBottomLeftRadius: 28,
          borderBottomRightRadius: 28,
          shadowColor: "#18265d",
          shadowOpacity: 0.08,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 2 },
          elevation: 3,
          paddingTop: insets.top + 10,
          paddingBottom: 12,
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
            <Text style={{ color: colors.green, fontWeight: "700", fontSize: 17 }} numberOfLines={1}>
              {me?.name || "…"} ▾
            </Text>
            <Text style={{ color: colors.green, opacity: 0.8, fontSize: 12 }}>{today} · last 7 days</Text>
          </View>
        </Pressable>
        <TopChip label={`🔥 ${stats?.streak ?? 0}`} />
        <TopChip label={`⭐ ${stats?.level ?? 1}`} />
      </View>

      {error ? (
        <Pressable onPress={reload} style={{ backgroundColor: "#fde7e5", padding: 10 }}>
          <Text style={{ color: colors.error }}>{error} Tap to retry.</Text>
        </Pressable>
      ) : null}

      {/* ===== Current tab ===== */}
      <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
        {tab === "home" && <HomeScreen {...screenProps} />}
        {tab === "team" && <TeamScreen {...screenProps} />}
      </ScrollView>

      {/* ===== Level and badge pop-up ===== */}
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
          borderRadius: 20,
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
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          paddingTop: 4,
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
            <IconBubble size={36} color={tab === t.key ? colors.greenMid : colors.grey}>{t.icon}</IconBubble>
            <Text style={{ fontSize: 12, color: tab === t.key ? colors.green : colors.textSoft, fontWeight: tab === t.key ? "700" : "400" }}>
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* ===== User switcher ===== */}
      <Modal visible={picking} transparent animationType="slide" onRequestClose={() => setPicking(false)}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.3)" }} onPress={() => setPicking(false)} />
        <View style={{ backgroundColor: "white", padding: 18, paddingBottom: insets.bottom + 18, borderTopLeftRadius: 28, borderTopRightRadius: 28 }}>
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
    <View style={{ backgroundColor: colors.greenPale, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}>
      <Text style={{ color: colors.green, fontWeight: "700" }}>{label}</Text>
    </View>
  );
}
