// Profile: your details, badges, friends, and settings (server address, data download).
import { useEffect, useState } from "react";
import { Linking, Pressable, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { api, del, getServer, post, put, saveServer } from "../api";
import { Avatar, Button, Card } from "../components";
import { colors, styles } from "../theme";

export default function ProfileScreen({ userId, me, users, stats, version, reload, onServerChange }) {
  const [profile, setProfile] = useState(null); // includes the private email and phone
  const [zones, setZones] = useState([]);
  const [friends, setFriends] = useState([]);
  const [message, setMessage] = useState({ text: "", error: false });

  useEffect(() => {
    api(`/api/profile/${userId}`).then(setProfile).catch(() => {});
    api(`/api/friends/${userId}`).then(setFriends).catch(() => setFriends([]));
    api("/api/zones").then((list) => setZones(list.map((z) => z.zone))).catch(() => {});
  }, [userId, version]);

  const set = (field) => (value) => setProfile((p) => ({ ...p, [field]: value }));

  async function save(changes) {
    try {
      await put(`/api/profile/${userId}`, changes);
      setMessage({ text: "Saved.", error: false });
      reload();
    } catch (err) {
      setMessage({ text: err.message, error: true });
    }
  }

  // Take or pick a picture, shrink it to 128 px, and save it as a small JPEG data URL.
  async function changePicture(fromCamera) {
    const permission = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return setMessage({ text: "CanopyQuest needs permission to use photos.", error: true });
    const options = { mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 };
    const picked = fromCamera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (picked.canceled) return;
    const image = await ImageManipulator.manipulate(picked.assets[0].uri).resize({ width: 128, height: 128 }).renderAsync();
    const small = await image.saveAsync({ base64: true, format: SaveFormat.JPEG, compress: 0.8 });
    save({ avatar: `data:image/jpeg;base64,${small.base64}` });
  }

  async function changeFriend(friendId, add) {
    try {
      if (add) await post(`/api/friends/${userId}`, { friend_id: friendId });
      else await del(`/api/friends/${userId}/${friendId}`);
      reload();
    } catch (err) {
      setMessage({ text: err.message, error: true });
    }
  }

  async function changeServer() {
    await saveServer("");
    onServerChange("");
  }

  if (!profile) return <Card title="Profile"><Text style={styles.hint}>Loading…</Text></Card>;

  const friendIds = new Set(friends.map((f) => f.id));
  const others = users.filter((u) => u.id !== userId && !friendIds.has(u.id));

  return (
    <>
      <Card>
        <View style={{ alignItems: "center", gap: 6 }}>
          <Avatar user={me || profile} size={88} />
          <Text style={styles.h2}>{profile.name}</Text>
          {me?.status ? <Text style={[styles.text, { fontStyle: "italic" }]}>“{me.status}”</Text> : null}
          <Text style={styles.small}>{profile.zone}</Text>
        </View>
        {stats ? (
          <Text style={[styles.hint, { textAlign: "center" }]}>
            Level {stats.level} · {stats.streak}-day streak · {stats.kg_avoided.toFixed(2)} kg CO2e avoided ·{" "}
            {stats.transit_trips} transit trips
          </Text>
        ) : null}
        <View style={[styles.row, { justifyContent: "center", marginTop: 10 }]}>
          <Button title="📷 New picture" small onPress={() => changePicture(true)} />
          <Button title="Choose picture" small onPress={() => changePicture(false)} />
          {profile.avatar ? <Button title="Remove" small onPress={() => save({ avatar: "" })} /> : null}
        </View>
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

      <Card title="Friends">
        {friends.length === 0 ? <Text style={styles.hint}>No friends yet. Add someone below.</Text> : null}
        {friends.map((f) => (
          <View key={f.id} style={styles.listRow}>
            <Avatar user={f} size={36} />
            <View style={styles.grow}>
              <Text style={styles.text}>{f.name}</Text>
              <Text style={styles.small} numberOfLines={1}>
                {f.status ? `“${f.status}” · ` : ""}🔥 {f.streak} · ⭐ {f.level} · {f.kg_avoided.toFixed(1)} kg
              </Text>
            </View>
            <Button title="Remove" small onPress={() => changeFriend(f.id, false)} />
          </View>
        ))}
        {others.length ? (
          <>
            <Text style={styles.h3}>Add a friend</Text>
            <View style={[styles.row, { flexWrap: "wrap" }]}>
              {others.map((u) => (
                <Button key={u.id} title={`+ ${u.name}`} small onPress={() => changeFriend(u.id, true)} />
              ))}
            </View>
          </>
        ) : null}
      </Card>

      <Card title="Your details">
        <Field label="Name" value={profile.name} onChangeText={set("name")} maxLength={40} />
        <Field
          label="Status (what you're up to, where you're headed)"
          value={profile.status || ""}
          onChangeText={set("status")}
          maxLength={120}
        />
        <Field label="Email (only you see this)" value={profile.email || ""} onChangeText={set("email")} keyboardType="email-address" maxLength={120} />
        <Field label="Phone (only you see this)" value={profile.phone || ""} onChangeText={set("phone")} keyboardType="phone-pad" maxLength={30} />
        <Text style={styles.label}>Zone</Text>
        <View style={[styles.row, { flexWrap: "wrap" }]}>
          {zones.map((z) => (
            <Pressable
              key={z}
              onPress={() => set("zone")(z)}
              accessibilityRole="radio"
              accessibilityState={{ selected: profile.zone === z }}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: profile.zone === z ? colors.green : colors.border,
                backgroundColor: profile.zone === z ? colors.green : "white",
              }}
            >
              <Text style={{ color: profile.zone === z ? "white" : colors.text }}>{z}</Text>
            </Pressable>
          ))}
        </View>
        <Button
          title="Save"
          kind="primary"
          style={{ marginTop: 12 }}
          onPress={() =>
            save({ name: profile.name, status: profile.status || "", email: profile.email || "", phone: profile.phone || "", zone: profile.zone })
          }
        />
        {message.text ? <Text style={message.error ? styles.error : styles.result}>{message.text}</Text> : null}
      </Card>

      <Card title="Settings">
        <Text style={styles.text}>Server: {getServer()}</Text>
        <View style={[styles.row, { marginTop: 8 }]}>
          <Button title="Change server" small onPress={changeServer} />
          <Button title="⬇ Download all logs (Excel)" small onPress={() => Linking.openURL(`${getServer()}/api/export.xlsx`)} />
        </View>
      </Card>
    </>
  );
}

function Field({ label, ...props }) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} accessibilityLabel={label} {...props} />
    </View>
  );
}
