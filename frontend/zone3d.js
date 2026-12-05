// 3D zone view: each Oakville zone is a block, taller when its Green Index is higher.
// Three.js loads from the CDN (see the importmap in index.html).
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const box = document.getElementById("zone3d");
const scene = new THREE.Scene();
scene.background = new THREE.Color("#eaf3ff");

const camera = new THREE.PerspectiveCamera(45, box.clientWidth / box.clientHeight, 1, 50000);
camera.position.set(0, 17000, 10000);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(box.clientWidth, box.clientHeight);
box.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.HemisphereLight("#ffffff", "#7a9a7a", 2));
const sun = new THREE.DirectionalLight("#ffffff", 1.5);
sun.position.set(3000, 8000, 2000);
scene.add(sun);

// Ground plane, a little bigger than Oakville.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20000, 20000),
  new THREE.MeshLambertMaterial({ color: "#d8e6d3" })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Turn [lng, lat] into metres around the middle of Oakville. x = east, z = south.
const CENTER = [-79.70, 43.465];
const M_PER_LNG = 111320 * Math.cos((CENTER[1] * Math.PI) / 180);
const M_PER_LAT = 110540;
function toXZ([lng, lat]) {
  return [(lng - CENTER[0]) * M_PER_LNG, -(lat - CENTER[1]) * M_PER_LAT];
}

const blocks = {}; // zone name -> mesh
let shapes = null;

function makeBlock(feature) {
  const ring = feature.geometry.coordinates[0].map(toXZ);
  const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)));
  // Extrude along +z with height 1, then rotate so it stands up; height is set by scale.y.
  const geom = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  geom.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geom, new THREE.MeshLambertMaterial({ color: "#cccccc" }));
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geom),
    new THREE.LineBasicMaterial({ color: "#ffffff" })
  );
  mesh.add(edges);
  scene.add(mesh);
  return mesh;
}

// The middle of a zone, used to place models on top of it.
export function zoneTop(zoneName) {
  const mesh = blocks[zoneName];
  if (!mesh) return null;
  const centre = new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3());
  return new THREE.Vector3(centre.x, mesh.scale.y, centre.z);
}

// A simple low-poly bus made of boxes, parked on your zone.
const bus = new THREE.Group();
const body = new THREE.Mesh(new THREE.BoxGeometry(600, 220, 220), new THREE.MeshLambertMaterial({ color: "#1e6fd9" }));
body.position.y = 160;
const windows = new THREE.Mesh(new THREE.BoxGeometry(520, 70, 225), new THREE.MeshLambertMaterial({ color: "#dff1ff" }));
windows.position.y = 210;
bus.add(body, windows);
for (const x of [-180, 180]) {
  for (const z of [-110, 110]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(55, 55, 30, 16), new THREE.MeshLambertMaterial({ color: "#222" }));
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(x, 55, z);
    bus.add(wheel);
  }
}
bus.scale.setScalar(3);
scene.add(bus);

// CAD bike rack (frontend/models/bike_rack.glb), parked next to the bus.
// Real size is about 2 m long, so it is scaled up 700x to be seen from above Oakville.
let bikeRack = null;
new GLTFLoader().load("models/bike_rack.glb", (gltf) => {
  bikeRack = gltf.scene;
  bikeRack.scale.setScalar(700);
  bikeRack.traverse((part) => {
    if (part.isMesh) part.material = new THREE.MeshLambertMaterial({ color: "#2b3038" });
  });
  scene.add(bikeRack);
  if (bus.position.lengthSq() > 0) bikeRack.position.copy(bus.position).add(new THREE.Vector3(0, 0, 1300));
});

// Called by app.js after every log.
window.update3d = async function (myZone) {
  if (!shapes) {
    shapes = await (await fetch("/data/zones.geojson")).json();
    for (const f of shapes.features) blocks[f.properties.name] = makeBlock(f);
  }
  const stats = await (await fetch("/api/zones")).json();
  for (const z of stats) {
    const mesh = blocks[z.zone];
    mesh.scale.y = 80 + z.green_index * 25; // height in metres: 80 m at 0, 2580 m at 100
    mesh.material.color.set(window.indexColour(z.green_index));
  }
  const top = zoneTop(myZone);
  if (top) bus.position.copy(top);
  if (top && bikeRack) bikeRack.position.copy(top).add(new THREE.Vector3(0, 0, 1300));
  window.dispatchEvent(new Event("zones3d-updated"));
};

function animate() {
  if (box.clientWidth > 0) { // skip work while the Map tab is hidden (saves phone battery)
    controls.update();
    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
}
animate();

window.addEventListener("resize", () => {
  if (box.clientWidth === 0) return;
  camera.aspect = box.clientWidth / box.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(box.clientWidth, box.clientHeight);
});

// app.js may have loaded the zones before this module finished loading.
if (typeof myZone !== "undefined" && myZone) window.update3d(myZone);
