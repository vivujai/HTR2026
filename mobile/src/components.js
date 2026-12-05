// Small building blocks used on every screen.
import { useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text as RNText, View } from "react-native";
import { colors, FONT, styles } from "./theme";

// Text in Poppins. Picks the font file from fontWeight, because custom fonts do not take fontWeight on their own.
export function Text({ style, ...props }) {
  const weight = StyleSheet.flatten(style)?.fontWeight;
  const fontFamily = weight === "700" || weight === "bold" ? FONT.bold : weight === "600" ? FONT.semibold : FONT.regular;
  return <RNText {...props} style={[style, { fontFamily, fontWeight: "normal" }]} />;
}

// A round white circle with a coloured ring around an emoji, like the category icons in the mockup.
export function IconBubble({ children, size = 40, color = colors.greenMid, dim }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "white", borderWidth: 2.5, borderColor: dim ? colors.grey : color, alignItems: "center", justifyContent: "center", shadowColor: "#18265d", shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}>
      <RNText style={{ fontSize: size * 0.5 }}>{children}</RNText>
    </View>
  );
}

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
          minHeight: small ? 36 : 48,
          paddingHorizontal: small ? 14 : 20,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: primary ? colors.green : colors.border,
          backgroundColor: primary ? colors.green : pressed ? colors.greenPale : "white",
          alignItems: "center",
          justifyContent: "center",
          opacity: disabled ? 0.5 : pressed && primary ? 0.85 : 1,
        },
        style,
      ]}
    >
      <Text style={{ color: primary ? "white" : colors.text, fontSize: small ? 13 : 15, fontWeight: "600" }}>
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
    backgroundColor: colors.greenPale,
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
    <View style={{ flexDirection: "row", backgroundColor: colors.greenPale, borderRadius: 16, padding: 3, marginBottom: 8 }}>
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
          <View style={{ backgroundColor: "white", borderRadius: 24, padding: 10 }}>
            <Text style={[styles.h3, { marginLeft: 10 }]}>{label}</Text>
            {options.map((o) => (
              <Pressable
                key={o.value}
                onPress={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                accessibilityRole="menuitem"
                style={{ padding: 14, borderRadius: 16, backgroundColor: o.value === value ? colors.greenPale : "white" }}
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
