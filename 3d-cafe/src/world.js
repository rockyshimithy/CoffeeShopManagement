import {
  BackSide,
  BoxGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
} from "three";

/**
 * The camera eye height in metres, fixed for the whole visit.
 * @type {number}
 */
export const EYE_HEIGHT = 1.65;

/**
 * Walk speed in metres per second.
 * @type {number}
 */
export const WALK_SPEED = 2.0;

/**
 * Half the yard width and depth, so the yard is twelve metres square.
 * @type {number}
 */
export const YARD_HALF = 6.0;

/**
 * The visitor's body radius, used to inflate the trailer footprint.
 * @type {number}
 */
export const BODY_RADIUS = 0.35;

/**
 * The pitch clamp in radians, 85 degrees either side of level.
 * @type {number}
 */
export const PITCH_LIMIT = (85 * Math.PI) / 180;

/**
 * The trailer shell dimensions in metres, with the front face on z -3.9 and
 * the back wall on z -6.0.
 * @type {Object<string, number>}
 */
export const TRAILER = {
  halfWidth: 1.5,
  depth: 2.1,
  height: 2.45,
  roofHeight: 2.9,
  frontZ: -3.9,
  backZ: -6.0,
  hatchCenterX: 0.25,
  hatchHalfWidth: 0.55,
  hatchSill: 1.15,
  hatchTop: 2.15,
};

/**
 * The pose the visitor controls from once the intro ends.
 * @type {{x: number, y: number, z: number}}
 */
export const STANDING = { x: 0, y: EYE_HEIGHT, z: 3.4 };

/**
 * The pose the intro eases from.
 * @type {{x: number, y: number, z: number}}
 */
export const INTRO_START = { x: 4.2, y: EYE_HEIGHT, z: 5.6 };

/**
 * The point on the open hatch the camera faces during the intro.
 * @type {{x: number, y: number, z: number}}
 */
export const HATCH_FOCUS = { x: 0.25, y: 1.4, z: TRAILER.frontZ };

/**
 * Draw a small gravel-like ground texture so the yard is not one flat colour.
 * @returns {CanvasTexture} The generated ground texture.
 */
function makeGroundTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#6f6152";
  ctx.fillRect(0, 0, size, size);
  let seed = 12345;
  for (let i = 0; i < 2600; i += 1) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const x = seed % size;
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const y = seed % size;
    const shade = 90 + (seed % 60);
    ctx.fillStyle = `rgb(${shade} ${shade - 12} ${shade - 28})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(8, 8);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * Draw a ribbed metal panel texture for the trailer body.
 * @returns {CanvasTexture} The generated panel texture.
 */
function makePanelTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, size, 0);
  gradient.addColorStop(0, "#a7b3b8");
  gradient.addColorStop(0.5, "#c6d0d3");
  gradient.addColorStop(1, "#98a4aa");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "rgba(60, 72, 78, 0.35)";
  for (let x = 8; x < size; x += 24) {
    ctx.fillRect(x, 0, 3, size);
  }
  ctx.fillStyle = "rgba(60, 72, 78, 0.18)";
  ctx.fillRect(0, 40, size, 2);
  ctx.fillRect(0, 92, size, 2);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(2, 1);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * Draw a vertical sky gradient for the inside of a sphere.
 * @returns {CanvasTexture} The generated sky texture.
 */
function makeSkyTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, "#24527f");
  gradient.addColorStop(0.55, "#9cc0d8");
  gradient.addColorStop(1, "#ecd9b4");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 4, 256);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * Build one box mesh from a size and a centre.
 * @param {number} sx The width on x.
 * @param {number} sy The height on y.
 * @param {number} sz The depth on z.
 * @param {number} cx The centre x.
 * @param {number} cy The centre y.
 * @param {number} cz The centre z.
 * @param {MeshStandardMaterial} material The shared material.
 * @returns {Mesh} The mesh, ready to add to the scene.
 */
function box(sx, sy, sz, cx, cy, cz, material) {
  const mesh = new Mesh(new BoxGeometry(sx, sy, sz), material);
  mesh.position.set(cx, cy, cz);
  return mesh;
}

/**
 * Build the yard, the sky, the lights, and the trailer shell.
 * @param {object} ctx The runtime context owned by main.js.
 * @returns {object} The world API with the points other modules need.
 */
export function createWorld(ctx) {
  const { scene } = ctx;

  scene.background = new Color("#9cc0d8");

  const sky = new Mesh(
    new SphereGeometry(55, 24, 16),
    new MeshBasicMaterial({ map: makeSkyTexture(), side: BackSide, depthWrite: false }),
  );
  scene.add(sky);

  const groundTexture = makeGroundTexture();
  const ground = new Mesh(
    new PlaneGeometry(YARD_HALF * 4, YARD_HALF * 4),
    new MeshStandardMaterial({ map: groundTexture, roughness: 1, metalness: 0 }),
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const hemi = new HemisphereLight(0xcfe0ef, 0x4a3b2a, 1.15);
  scene.add(hemi);
  const sun = new DirectionalLight(0xffe9c4, 2.2);
  sun.position.set(6, 10, 6);
  scene.add(sun);

  const panelMaterial = new MeshStandardMaterial({
    map: makePanelTexture(),
    roughness: 0.6,
    metalness: 0.2,
  });
  const trimMaterial = new MeshStandardMaterial({
    color: 0x3a4a52,
    roughness: 0.5,
    metalness: 0.3,
  });
  const counterMaterial = new MeshStandardMaterial({
    color: 0xb9a184,
    roughness: 0.8,
  });
  const interiorMaterial = new MeshStandardMaterial({
    color: 0x6e5a48,
    roughness: 0.95,
  });

  const { halfWidth, frontZ, backZ, height, roofHeight, hatchCenterX, hatchHalfWidth } = TRAILER;

  scene.add(box(0.06, height, TRAILER.depth, -halfWidth, height / 2, -4.95, panelMaterial));
  scene.add(box(0.06, height, TRAILER.depth, halfWidth, height / 2, -4.95, panelMaterial));
  scene.add(box(halfWidth * 2, height, 0.06, 0, height / 2, backZ, panelMaterial));

  const hatchLeft = hatchCenterX - hatchHalfWidth;
  const hatchRight = hatchCenterX + hatchHalfWidth;
  const wallZ = frontZ - 0.03;
  const leftWidth = hatchLeft + halfWidth;
  const rightWidth = halfWidth - hatchRight;
  scene.add(box(leftWidth, height, 0.06, hatchLeft - leftWidth / 2, height / 2, wallZ, panelMaterial));
  scene.add(
    box(rightWidth, height, 0.06, hatchRight + rightWidth / 2, height / 2, wallZ, panelMaterial),
  );
  scene.add(
    box(
      hatchHalfWidth * 2,
      TRAILER.hatchSill,
      0.06,
      hatchCenterX,
      TRAILER.hatchSill / 2,
      wallZ,
      panelMaterial,
    ),
  );
  scene.add(
    box(
      hatchHalfWidth * 2,
      height - TRAILER.hatchTop,
      0.06,
      hatchCenterX,
      TRAILER.hatchTop + (height - TRAILER.hatchTop) / 2,
      wallZ,
      panelMaterial,
    ),
  );

  scene.add(
    box(halfWidth * 2 + 0.2, roofHeight - height, TRAILER.depth + 0.2, 0, (height + roofHeight) / 2, -4.95, trimMaterial),
  );

  scene.add(box(halfWidth * 2 - 0.12, 0.25, 0.62, 0, TRAILER.hatchSill - 0.125, -4.28, counterMaterial));
  scene.add(box(halfWidth * 2 - 0.12, 0.9, 0.05, 0, 0.9, -4.62, interiorMaterial));
  scene.add(box(0.04, height, TRAILER.depth, -halfWidth + 0.05, height / 2, -4.95, interiorMaterial));
  scene.add(box(0.04, height, TRAILER.depth, halfWidth - 0.05, height / 2, -4.95, interiorMaterial));

  /**
   * Advance the world one frame. Nothing animates yet.
   * @returns {void}
   */
  function update() {}

  return { update };
}
