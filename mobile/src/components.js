// Small building blocks used on every screen.
import { useState } from "react";
import { Image, Modal, Pressable, Text, View } from "react-native";
import { colors, styles } from "./theme";

export function Card({ title, children, style }) {
  return (
    <View style={[styles.card, style]}>
      {title ? <Text style={styles.h2}>{title}</Text> : null}
      {children}
    </View>
  );
}

// A button. kind="primary" is the filled green one.
export function Button({ title, onPress, kind, style, disabled, small }) {
  const primary = kind === "primary";
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        {
          minHeight: small ? 36 : 44,
          paddingHorizontal: small ? 10 : 14,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: primary ? colors.green : "#b9cbb9",
          backgroundColor: primary ? colors.green : pressed ? colors.greenPale : "#f7faf6",
          alignItems: "center",
          justifyContent: "center",
          opacity: disabled ? 0.5 : pressed && primary ? 0.85 : 1,
        },
        style,
      ]}
    >
      <Text style={{ color: primary ? "white" : colors.text, fontSize: small ? 13 : 15, fontWeight: primary ? "700" : "400" }}>
        {title}
      </Text>
    </Pressable>
  );
}

// Round picture, or the first letter of the name when there is no picture.
export function Avatar({ user, size = 38, border }) {
  const frame = {
    width: size,
    height: size,
    borderRadius: size / 2,
    backgroundColor: "#cfe5c9",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: border ? 2 : 0,
    borderColor: "white",
  };
  if (user?.avatar) {
    return (
      <View style={frame}>
        <Image source={{ uri: user.avatar }} style={{ width: size, height: size }} />
      </View>
    );
  }
  return (
    <View style={frame}>
      <Text style={{ color: colors.green, fontWeight: "700", fontSize: size * 0.42 }}>
        {(user?.name || "?")[0].toUpperCase()}
      </Text>
    </View>
  );
}

// Two or more choices side by side, like Zones | People.
export function Segmented({ options, value, onChange }) {
  return (
    <View style={{ flexDirection: "row", backgroundColor: colors.greenPale, borderRadius: 10, padding: 3, marginBottom: 8 }}>
      {options.map((o) => (
        <Pressable
          key={o.value}
          onPress={() => onChange(o.value)}
          accessibilityRole="tab"
          accessibilityState={{ selected: value === o.value }}
          style={{
            flex: 1,
            minHeight: 36,
            borderRadius: 8,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: value === o.value ? "white" : "transparent",
          }}
        >
          <Text style={{ fontWeight: value === o.value ? "700" : "400", color: colors.text }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// A thin progress bar from 0 to 100.
export function ProgressBar({ percent, height = 10, color = colors.greenMid }) {
  return (
    <View style={[styles.bar, { height, borderRadius: height / 2 }]}>
      <View style={{ width: `${Math.max(0, Math.min(100, percent))}%`, height: "100%", backgroundColor: color }} />
    </View>
  );
}

// A drop-down: a box that opens a list. options: [{ value, label }].
export function Dropdown({ label, options, value, onChange, disabled, style }) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <View style={style}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label}`}
        accessibilityState={{ disabled }}
        style={[styles.input, { flexDirection: "row", alignItems: "center", justifyContent: "space-between", opacity: disabled ? 0.45 : 1 }]}
      >
        <Text style={styles.text}>{disabled ? "Not needed" : current?.label}</Text>
        <Text style={styles.text}>▾</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "center", padding: 24 }} onPress={() => setOpen(false)}>
          <View style={{ backgroundColor: "white", borderRadius: 14, padding: 8 }}>
            <Text style={[styles.h3, { marginLeft: 10 }]}>{label}</Text>
            {options.map((o) => (
              <Pressable
                key={o.value}
                onPress={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                accessibilityRole="menuitem"
                style={{ padding: 14, borderRadius: 10, backgroundColor: o.value === value ? colors.greenPale : "white" }}
              >
                <Text style={[styles.text, o.value === value && { fontWeight: "700" }]}>{o.label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}
