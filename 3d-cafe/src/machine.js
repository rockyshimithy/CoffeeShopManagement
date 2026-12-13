import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
} from "three";
import { TRAILER } from "./world.js";

const CUP_HEIGHT = 0.085;
const CUP_BASE_Y = 0.0125;
const FILL_HEIGHT = CUP_HEIGHT;
const SEQUENCE_SECONDS = 2.2;
const SHORT_SECONDS = 0.35;

/**
 * Build the espresso machine behind the service window and its one fixed
 * sequence.
 * @param {object} ctx The runtime context owned by main.js.
 * @returns {object} The machine API.
 */
export function createMachine(ctx) {
  const group = new Group();
  group.position.set(0.25, TRAILER.hatchSill, -4.28);

  const bodyMaterial = new MeshStandardMaterial({
    color: 0x3b4046,
    roughness: 0.45,
    metalness: 0.55,
    emissive: 0xe0a45c,
    emissiveIntensity: 0,
  });
  const steelMaterial = new MeshStandardMaterial({
    color: 0x9aa4aa,
    roughness: 0.3,
    metalness: 0.8,
  });
  const cupMaterial = new MeshStandardMaterial({
    color: 0xf1ece3,
    roughness: 0.3,
    transparent: true,
    opacity: 0.35,
  });

  const body = new Mesh(new BoxGeometry(0.44, 0.3, 0.3), bodyMaterial);
  body.position.set(0, 0.15, 0);
  group.add(body);

  const tray = new Mesh(new BoxGeometry(0.34, 0.02, 0.16), steelMaterial);
  tray.position.set(0, 0.01, 0.2);
  group.add(tray);

  const groupHead = new Mesh(new BoxGeometry(0.16, 0.09, 0.11), steelMaterial);
  groupHead.position.set(0, 0.09, 0.17);
  group.add(groupHead);

  const portafilter = new Mesh(new BoxGeometry(0.05, 0.03, 0.17), steelMaterial);
  portafilter.position.set(0, 0.045, 0.23);
  group.add(portafilter);

  const button = new Mesh(new CylinderGeometry(0.026, 0.026, 0.02, 16), steelMaterial);
  button.rotation.x = Math.PI / 2;
  button.position.set(0, 0.2, 0.155);
  group.add(button);

  const wand = new Mesh(new CylinderGeometry(0.008, 0.008, 0.2, 8), steelMaterial);
  wand.position.set(0.18, 0.1, 0.16);
  wand.rotation.z = -0.35;
  group.add(wand);

  const cup = new Mesh(
    new CylinderGeometry(0.045, 0.038, CUP_HEIGHT, 20, 1, true),
    cupMaterial,
  );
  cup.position.set(0, 0.055, 0.2);
  group.add(cup);

  const fill = new Mesh(
    new CylinderGeometry(0.042, 0.037, FILL_HEIGHT, 20),
    new MeshStandardMaterial({
      color: 0x8a5a33,
      roughness: 0.4,
      emissive: 0x2b1a0d,
      emissiveIntensity: 0.6,
    }),
  );
  fill.position.set(0, CUP_BASE_Y, 0.2);
  fill.scale.y = 0.001;
  fill.visible = false;
  group.add(fill);

  const steamMaterial = new MeshBasicMaterial({
    color: 0xf4efe6,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  /** @type {Mesh[]} */
  const steam = [];
  for (let i = 0; i < 3; i += 1) {
    const puff = new Mesh(new SphereGeometry(0.022, 8, 8), steamMaterial);
    puff.position.set(-0.03 + i * 0.03, 0.24, 0.2);
    puff.visible = false;
    steam.push(puff);
    group.add(puff);
  }

  const buttonRestZ = button.position.z;
  let elapsed = 0;
  let mode = "timeline";

  /**
   * Put every part back to its idle values.
   * @returns {void}
   */
  function reset() {
    elapsed = 0;
    ctx.state.machineState = "IDLE";
    button.position.z = buttonRestZ;
    fill.scale.y = 0.001;
    fill.visible = false;
    fill.position.y = CUP_BASE_Y;
    for (const puff of steam) puff.visible = false;
    steamMaterial.opacity = 0;
  }

  /**
   * Start one sequence, unless one is already playing.
   * @returns {void}
   */
  function activate() {
    if (ctx.state.machineState === "PLAYING") return;
    ctx.state.machineState = "PLAYING";
    elapsed = 0;
    mode = ctx.state.reducedMotion ? "short" : "timeline";
    if (mode === "short") {
      button.position.z = buttonRestZ - 0.008;
      fill.visible = true;
      fill.scale.y = 1;
      fill.position.y = CUP_BASE_Y + FILL_HEIGHT / 2;
    }
  }

  /**
   * Light or dim the machine body.
   * @param {boolean} on True for the highlighted state.
   * @returns {void}
   */
  function setHighlight(on) {
    bodyMaterial.emissiveIntensity = on ? 0.45 : 0;
  }

  /**
   * Advance the sequence one frame.
   * @param {number} dt The frame delta in seconds.
   * @returns {void}
   */
  function update(dt) {
    if (ctx.state.machineState !== "PLAYING") return;
    elapsed += dt;
    if (mode === "short") {
      if (elapsed >= SHORT_SECONDS) reset();
      return;
    }
    if (elapsed >= SEQUENCE_SECONDS) {
      reset();
      return;
    }

    let press = 0;
    if (elapsed < 0.2) press = elapsed / 0.2;
    else if (elapsed < 1.9) press = 1;
    else press = Math.max(0, 1 - (elapsed - 1.9) / 0.3);
    button.position.z = buttonRestZ - press * 0.008;

    const steamOn = elapsed > 0.2 && elapsed < 1.35;
    steamMaterial.opacity = 0;
    if (steamOn) {
      const k = Math.min(1, (elapsed - 0.2) / 1.15);
      const fade = k < 0.75 ? 1 : Math.max(0, 1 - (k - 0.75) / 0.25);
      steamMaterial.opacity = 0.45 * fade;
      for (let i = 0; i < steam.length; i += 1) {
        const puff = steam[i];
        puff.visible = true;
        puff.position.y = 0.24 + k * 0.14 + i * 0.01;
        puff.position.x = -0.03 + i * 0.03;
        puff.scale.setScalar(0.8 + k * 0.8);
      }
    } else {
      for (const puff of steam) puff.visible = false;
    }

    const fillProgress = Math.max(0, Math.min(1, (elapsed - 0.7) / 1.2));
    fill.visible = fillProgress > 0;
    fill.scale.y = Math.max(0.001, fillProgress);
    fill.position.y = CUP_BASE_Y + (FILL_HEIGHT * fillProgress) / 2;
  }

  ctx.scene.add(group);
  ctx.register({
    id: "espresso-machine",
    object: group,
    label: "Espresso machine",
    setHighlight,
    activate,
  });
  ctx.registerReset(reset);
  ctx.registerUpdate(update);

  return { activate, group, reset, setHighlight, update };
}
