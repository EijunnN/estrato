import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { el } from "../ui";
export const canvas = el<HTMLCanvasElement>("scene");
export const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene();
export const root = new T.Group();
const camera = new T.PerspectiveCamera(38, 1, 0.005, 5000);
export const controls = new OrbitControls(camera, canvas);
controls.autoRotateSpeed = 1.1;
controls.zoomToCursor = true;
const env = new RoomEnvironment();
const pm = new T.PMREMGenerator(renderer);
scene.environment = pm.fromScene(env, 0.04).texture;
env.dispose();
pm.dispose();
const sun = new T.DirectionalLight(),
  rim = new T.DirectionalLight(0x84cdff, 2);
rim.position.set(-5, 4, -6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.012;
const floor = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShadowMaterial({ opacity: 0.34 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
const grid = new T.GridHelper(1, 32, 0x628293, 0x51677b);
grid.material.transparent = true;
grid.material.opacity = 0.27;
const wire = new T.MeshBasicMaterial({ wireframe: true, color: 0x79f6dc });
scene.add(root, sun, rim, floor, grid);
const lights = [
  [0x202c38, 0xfff1de, 3, 1],
  [0x070b10, 0x98caff, 0.55, 0.18],
  [0x576c60, 0xfff2d3, 4, 1.1],
  [0xa57e60, 0xffe6bc, 4.7, 1.3],
  [0x5b3842, 0xff914a, 4, 0.48],
  [0x0d1529, 0x638dff, 0.72, 0.16],
  [0x02030a, 0xfffbef, 5, 0.23],
];
function light(index: number) {
  const [bg, key, power, ambient] = lights[index] ?? lights[0];
  if (scene.background instanceof T.Color) scene.background.setHex(bg);
  else scene.background = new T.Color(bg);
  sun.color.setHex(key);
  sun.intensity = power;
  scene.environmentIntensity = ambient;
  rim.intensity = ambient * 1.7;
  grid.visible = index === 0;
  floor.visible = index !== 6;
}
let size = 1,
  center = new T.Vector3();
export function bounds() {
  const box = new T.Box3().setFromObject(root);
  if (box.isEmpty()) throw Error("El modelo no tiene geometría visible");
  center = box.getCenter(center);
  size = Math.max(0.15, box.getSize(new T.Vector3()).length());
  grid.position.y = box.min.y - 0.002;
  floor.position.y = grid.position.y - 0.002;
  grid.scale.setScalar(size * 3);
  floor.scale.setScalar(size * 15);
  sun.position.set(size, size * 1.6, size);
  const c = sun.shadow.camera;
  Object.assign(c, { left: -size, right: size, top: size, bottom: -size, near: 0.001, far: size * 5 });
  c.updateProjectionMatrix();
  camera.near = Math.max(0.001, size / 5000);
  camera.far = size * 1000;
  camera.updateProjectionMatrix();
}
export function fit() {
  controls.target.copy(center);
  camera.position
    .copy(center)
    .addScaledVector(new T.Vector3(0.65, 0.39, 1).normalize(), (size * 1.65) / Math.min(1, camera.aspect));
  controls.update();
}
export function pose() {
  return [...camera.position.toArray(), ...controls.target.toArray()];
}
export function restore(p: number[]) {
  camera.position.fromArray(p);
  controls.target.fromArray(p, 3);
  controls.update();
}
export function draw() {
  light(el<HTMLSelectElement>("light").selectedIndex);
  scene.overrideMaterial = el<HTMLInputElement>("wire").checked ? wire : null;
  renderer.render(scene, camera);
}
function resize() {
  const { clientWidth: w, clientHeight: h } = canvas.parentElement!;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
}
resize();
new ResizeObserver(resize).observe(canvas.parentElement!);
export function thumbnail(group: T.Group) {
  const temp = new T.Scene(),
    cam = new T.PerspectiveCamera(35, 1, 0.001, 5000);
  const b = new T.Box3().setFromObject(group),
    p = b.getCenter(new T.Vector3());
  cam.position.copy(p).addScaledVector(new T.Vector3(0.57, 0.4, 1), b.getSize(new T.Vector3()).length() * 1.25);
  cam.lookAt(p);
  temp.background = new T.Color(0x202c38);
  temp.environment = scene.environment;
  const key = new T.DirectionalLight(0xfff4dd, 3);
  key.position.set(3, 5, 4);
  temp.add(group, key);
  const old = renderer.getViewport(new T.Vector4());
  renderer.setViewport(0, 0, 96, 96);
  const preview = document.createElement("canvas");
  preview.width = preview.height = Math.round(96 * renderer.getPixelRatio());
  try {
    renderer.render(temp, cam);
    preview.getContext("2d")?.drawImage(canvas, 0, preview.height - canvas.height);
    return preview.toDataURL("image/webp");
  } finally {
    renderer.setViewport(old);
  }
}
