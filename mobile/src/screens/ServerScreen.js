// First screen: type the address of the laptop running the Flask server.
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Text, TextInput, View } from "react-native";
import { api, getServer, saveServer } from "../api";
import { Button, Card } from "../components";
import { colors, styles } from "../theme";

export default function ServerScreen({ onConnected }) {
  const [address, setAddress] = useState(getServer() || "http://192.168.");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function connect() {
    setBusy(true);
    setStatus("Connecting…");
    const clean = await saveServer(address);
    try {
      await api("/api/meta"); // any small request proves the server is reachable
      onConnected(clean);
    } catch (err) {
      await saveServer(""); // forget a bad address
      setStatus(err.message);
    }
    setBusy(false);
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: colors.background, justifyContent: "center", padding: 16 }}
    >
      <Card title="🌳 Connect to CanopyQuest">
        <Text style={styles.text}>On the laptop, run:</Text>
        <Text style={[styles.text, { fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", marginVertical: 8 }]}>
          cd backend{"\n"}python app.py --phone
        </Text>
        <Text style={styles.hint}>
          Then type the laptop's address. On Windows, run ipconfig and use the IPv4 Address under Wi-Fi. The phone must
          be on the same Wi-Fi.
        </Text>
        <Text style={styles.label}>Server address</Text>
        <TextInput
          value={address}
          onChangeText={setAddress}
          placeholder="http://192.168.1.42:5000"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={styles.input}
          onSubmitEditing={connect}
        />
        <View style={{ marginTop: 12 }}>
          <Button title={busy ? "Connecting…" : "Connect"} kind="primary" onPress={connect} disabled={busy} />
        </View>
        {status ? <Text style={busy ? styles.hint : styles.error}>{status}</Text> : null}
      </Card>
    </KeyboardAvoidingView>
  );
}
