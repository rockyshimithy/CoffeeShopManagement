import { BoxGeometry, CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import { TRAILER } from "./world.js";

const PLAQUE_WIDTH = 0.34;
const PLAQUE_HEIGHT = 0.16;

/**
 * Draw the address face of the plaque into a canvas.
 * @param {string} address The validated shop address.
 * @returns {HTMLCanvasElement} The drawn canvas.
 */
function makePlaqueCanvas(address) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#181310";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#e0a45c";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

  ctx.fillStyle = "#e0a45c";
  ctx.font = "600 44px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("SHOP", canvas.width / 2, 62);

  let size = 56;
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  while (ctx.measureText(address).width > canvas.width - 48 && size > 16) {
    size -= 2;
    ctx.font = `700 ${size}px system-ui, sans-serif`;
  }
  ctx.fillStyle = "#f4efe6";
  ctx.fillText(address, canvas.width / 2, 156);
  return canvas;
}

/**
 * Build the lit address plaque at the open hatch, which is the scene's only
 * outbound link.
 * @param {object} ctx The runtime context owned by main.js.
 * @returns {object} The plaque API.
 */
export function createPlaque(ctx) {
  const address = ctx.state.shopUrl;
  const canvas = makePlaqueCanvas(address);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;

  const dimMaterial = new MeshStandardMaterial({
    map: texture,
    emissive: 0xffd9a0,
    emissiveMap: texture,
    emissiveIntensity: 0.18,
    roughness: 0.6,
  });
  const litMaterial = new MeshStandardMaterial({
    map: texture,
    emissive: 0xffd9a0,
    emissiveMap: texture,
    emissiveIntensity: 1,
    roughness: 0.45,
  });

  const plaque = new Mesh(new PlaneGeometry(PLAQUE_WIDTH, PLAQUE_HEIGHT), dimMaterial);
  plaque.position.set(0.6, 1.19, -3.74);
  plaque.rotation.x = (-20 * Math.PI) / 180;
  ctx.scene.add(plaque);

  const frame = new Mesh(
    new BoxGeometry(PLAQUE_WIDTH + 0.03, PLAQUE_HEIGHT + 0.03, 0.02),
    new MeshStandardMaterial({ color: 0x2a2320, roughness: 0.7, metalness: 0.3 }),
  );
  frame.position.copy(plaque.position);
  frame.position.z -= 0.012;
  frame.rotation.copy(plaque.rotation);
  ctx.scene.add(frame);

  /**
   * Light or dim the plaque face.
   * @param {boolean} on True for the lit state.
   * @returns {void}
   */
  function setHighlight(on) {
    plaque.material = on ? litMaterial : dimMaterial;
  }

  /**
   * Leave the scene for the shop in the same tab.
   * @returns {void}
   */
  function activate() {
    if (!ctx.state.shopUrl) return;
    window.location.assign(ctx.state.shopUrl);
  }

  /**
   * Free the generated texture and both materials.
   * @returns {void}
   */
  function dispose() {
    texture.dispose();
    dimMaterial.dispose();
    litMaterial.dispose();
  }

  ctx.register({
    id: "shop-plaque",
    object: plaque,
    label: address,
    setHighlight,
    activate,
  });

  return {
    activate,
    dispose,
    isAtHatch: () => plaque.position.y >= TRAILER.hatchSill,
    object: plaque,
    setHighlight,
  };
}
