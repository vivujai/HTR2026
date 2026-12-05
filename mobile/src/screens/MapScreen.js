// Map: the Leaflet zone map and the Three.js 3D view, each shown in a WebView.
// Both pages are served by the Flask server (frontend/map-embed.html and frontend/view3d-embed.html),
// so the phone needs the server and internet (for map tiles and Three.js).
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { api, getServer } from "../api";
import { Card } from "../components";
import { styles } from "../theme";

function bigNumber(n) {
  return n >= 1e6 ? `${(n / 1e6).toFixed(0)} million` : n.toLocaleString();
}

export default function MapScreen({ me, version }) {
  const [zones, setZones] = useState({});
  const [selected, setSelected] = useState(null);
  const [scrollOn, setScrollOn] = useState(true);
  const myZone = me?.zone || "";
  const query = `zone=${encodeURIComponent(myZone)}&v=${version}`; // v makes the pages reload after a log

  useEffect(() => {
    api("/api/zones")
      .then((list) => setZones(Object.fromEntries(list.map((z) => [z.zone, z]))))
      .catch(() => {});
  }, [version]);

  const z = zones[selected || myZone];

  // While a finger is on a map, stop the page from scrolling so the map can pan and spin.
  const touchProps = {
    onTouchStart: () => setScrollOn(false),
    onTouchEnd: () => setScrollOn(true),
    onTouchCancel: () => setScrollOn(true),
  };

  return (
    <ScrollView contentContainerStyle={styles.screen} scrollEnabled={scrollOn}>
      <Card title="Oakville zones this week">
        <Text style={styles.hint}>
          Colour = Green Index: kg CO2e avoided in the zone in 7 days, out of a 20 kg target. Your zone has the thick
          outline. Tap a zone for its tree estimates. Zones are approximate demo areas.
        </Text>
        <View style={{ height: 360, borderRadius: 12, overflow: "hidden", marginTop: 8 }} {...touchProps}>
          <WebView
            source={{ uri: `${getServer()}/map-embed.html?${query}` }}
            onMessage={(e) => setSelected(e.nativeEvent.data)}
            originWhitelist={["*"]}
          />
        </View>
      </Card>

      {z ? (
        <Card title={`${z.zone}${z.zone === myZone ? " (your zone)" : ""}`}>
          <Text style={styles.text}>
            <Text style={{ fontWeight: "700" }}>Green Index {z.green_index}</Text>
            {"\n"}
            {z.kg_week.toFixed(2)} kg CO2e avoided this week
          </Text>
          <Text style={[styles.text, { marginTop: 8 }]}>🌳 Tree canopy: {z.canopy_pct}%</Text>
          <Text style={[styles.text, { marginTop: 8 }]}>🌡️ About {z.cooling_c.toFixed(1)} °C cooler air thanks to its trees</Text>
          <Text style={[styles.text, { marginTop: 8 }]}>
            💧 About {bigNumber(z.stormwater_l)} litres of rain caught by the canopy per rainy season
          </Text>
          <Text style={styles.hint}>
            All estimated. Canopy % is a team estimate from Oakville's 2006 urban forest study. Cooling: 0.3 °C per 10%
            canopy (WRI). Rain: 66 L per m² of canopy (USGS).
          </Text>
        </Card>
      ) : null}

      <Card title="3D zone view">
        <Text style={styles.hint}>
          Block height and colour = Green Index. Drag to spin, pinch to zoom. The bus and our CAD bike rack sit on your
          zone.
        </Text>
        <View style={{ height: 340, borderRadius: 12, overflow: "hidden", marginTop: 8 }} {...touchProps}>
          <WebView source={{ uri: `${getServer()}/view3d-embed.html?${query}` }} originWhitelist={["*"]} />
        </View>
      </Card>
    </ScrollView>
  );
}
