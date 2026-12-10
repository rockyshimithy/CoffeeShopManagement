import { Vector3 } from "three";
import { EYE_HEIGHT, WALK_SPEED, YARD_HALF, BODY_RADIUS, TRAILER, PITCH_LIMIT } from "./world.js";

const MOVE_KEYS = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);

/**
 * Turn a yaw angle into the range minus pi to pi.
 * @param {number} angle The angle in radians.
 * @returns {number} The wrapped angle.
 */
function wrapAngle(angle) {
  const twoPi = Math.PI * 2;
  return ((((angle + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
}

/**
 * Smoothly interpolate from 0 to 1.
 * @param {number} t The progress, already clamped to 0 to 1.
 * @returns {number} The eased value.
 */
function smooth(t) {
  return t * t * (3 - 2 * t);
}

/**
 * Build walk, look, and the camera transform for every input mode.
 * @param {object} ctx The runtime context owned by main.js.
 * @param {HTMLCanvasElement} canvas The scene canvas.
 * @returns {object} The controls API.
 */
export function createControls(ctx, canvas) {
  const position = new Vector3(0, EYE_HEIGHT, 3.4);
  const keys = new Set();
  const lookCallbacks = [];

  let yaw = 0;
  let pitch = 0;
  let dragId = null;
  let dragX = 0;
  let dragY = 0;
  /** @type {object|null} */
  let ease = null;

  const forward = new Vector3();
  const right = new Vector3();
  const step = new Vector3();

  /**
   * Report whether the pointer is currently locked.
   * @returns {boolean} True while locked.
   */
  function isLocked() {
    return ctx.state.pointerLocked;
  }

  /**
   * Register a handler for pointer lock changes.
   * @param {function(boolean): void} handler The handler.
   * @returns {void}
   */
  function onLockChange(handler) {
    lookCallbacks.push(handler);
  }

  /**
   * Compute the yaw and pitch that would face a world position.
   * @param {{x: number, y: number, z: number}} point The point to face.
   * @returns {{yaw: number, pitch: number}} The angles in radians.
   */
  function lookAnglesFor(point) {
    const dx = point.x - position.x;
    const dy = point.y - position.y;
    const dz = point.z - position.z;
    const flat = Math.hypot(dx, dz);
    const wantedPitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, Math.atan2(dy, flat)));
    return { yaw: Math.atan2(-dx, -dz), pitch: wantedPitch };
  }

  /**
   * Point the camera at a world position from the current eye position.
   * @param {Vector3} point The point to face.
   * @returns {void}
   */
  function facePoint(point) {
    const angles = lookAnglesFor(point);
    yaw = angles.yaw;
    pitch = angles.pitch;
  }

  /**
   * Move the eye to a position, keeping the fixed eye height.
   * @param {Vector3} next The new position.
   * @returns {void}
   */
  function setPosition(next) {
    position.set(next.x, EYE_HEIGHT, next.z);
  }

  /**
   * Snap the camera to a pose and drop any running ease.
   * @param {Vector3} at The eye position.
   * @param {Vector3} lookAt The point to face.
   * @returns {void}
   */
  function snapTo(at, lookAt) {
    ease = null;
    position.set(at.x, EYE_HEIGHT, at.z);
    facePoint(lookAt);
  }

  /**
   * Ease the look direction to a yaw and pitch over a duration.
   * @param {number} toYaw The target yaw in radians.
   * @param {number} toPitch The target pitch in radians.
   * @param {number} duration The duration in seconds.
   * @param {function(): void} onDone Called when the ease ends.
   * @returns {void}
   */
  function easeLookTo(toYaw, toPitch, duration, onDone) {
    const clampedPitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, toPitch));
    ease = {
      fromYaw: yaw,
      fromPitch: pitch,
      deltaYaw: wrapAngle(toYaw - yaw),
      toPitch: clampedPitch,
      t: 0,
      duration,
      onDone,
    };
  }

  /**
   * Stop a running look ease without moving the camera further.
   * @returns {boolean} True when an ease was running.
   */
  function cancelLookEase() {
    const running = ease !== null;
    ease = null;
    return running;
  }

  /**
   * Rotate the look direction from relative pointer movement.
   * @param {number} dx The horizontal movement in pixels.
   * @param {number} dy The vertical movement in pixels.
   * @param {number} scale The radians per pixel.
   * @returns {void}
   */
  function rotate(dx, dy, scale) {
    if (ctx.isInputBlocked()) return;
    if (ease) cancelLookEase();
    yaw = wrapAngle(yaw - dx * scale);
    pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch - dy * scale));
  }

  /**
   * Clamp the eye into the yard and out of the inflated trailer footprint.
   * @returns {void}
   */
  function clampPosition() {
    position.x = Math.max(-YARD_HALF, Math.min(YARD_HALF, position.x));
    position.z = Math.max(-YARD_HALF, Math.min(YARD_HALF, position.z));
    const inFrontOfTrailer = Math.abs(position.x) < TRAILER.halfWidth + BODY_RADIUS;
    const insideTrailerDepth =
      position.z < TRAILER.frontZ + BODY_RADIUS && position.z > TRAILER.backZ - BODY_RADIUS;
    if (inFrontOfTrailer && insideTrailerDepth) {
      position.z = TRAILER.frontZ + BODY_RADIUS;
    }
  }

  /**
   * Advance the camera one frame: ease, movement, clamp, apply.
   * @param {number} dt The frame delta in seconds.
   * @returns {void}
   */
  function update(dt) {
    if (ease) {
      ease.t += dt;
      const k = smooth(Math.min(1, ease.t / ease.duration));
      yaw = wrapAngle(ease.fromYaw + ease.deltaYaw * k);
      pitch = ease.fromPitch + (ease.toPitch - ease.fromPitch) * k;
      if (k >= 1) {
        const done = ease.onDone;
        ease = null;
        if (done) done();
      }
    }

    if (!ctx.isInputBlocked() && ctx.state.sceneState === "FREE") {
      let f = 0;
      let r = 0;
      if (keys.has("KeyW") || keys.has("ArrowUp")) f += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) f -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) r += 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) r -= 1;

      if (f !== 0 || r !== 0) {
        forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
        right.set(Math.cos(yaw), 0, -Math.sin(yaw));
        step.set(0, 0, 0);
        step.addScaledVector(forward, f);
        step.addScaledVector(right, r);
        step.normalize().multiplyScalar(WALK_SPEED * dt);
        position.add(step);
      }
      clampPosition();
    }

    ctx.camera.position.copy(position);
    ctx.camera.rotation.set(pitch, yaw, 0);
  }

  canvas.addEventListener("pointerdown", (event) => {
    ctx.ui.dismissHint();
    if (event.pointerType === "touch") {
      if (ctx.state.inputMode !== "TOUCH") ctx.state.inputMode = "TOUCH";
      if (!ctx.isInputBlocked()) {
        dragId = event.pointerId;
        dragX = event.clientX;
        dragY = event.clientY;
        canvas.setPointerCapture(event.pointerId);
      }
      return;
    }
    if (ctx.state.inputMode !== "POINTER") ctx.state.inputMode = "POINTER";
    if (!ctx.isInputBlocked() && !ctx.state.pointerLocked && canvas.requestPointerLock) {
      const request = canvas.requestPointerLock();
      if (request && typeof request.catch === "function") request.catch(() => {});
    }
  });

  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId !== dragId) return;
    const dx = event.clientX - dragX;
    const dy = event.clientY - dragY;
    dragX = event.clientX;
    dragY = event.clientY;
    rotate(dx, dy, 0.0045);
  });

  const endDrag = (event) => {
    if (event.pointerId !== dragId) return;
    dragId = null;
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  };

  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  document.addEventListener("mousemove", (event) => {
    if (!ctx.state.pointerLocked) return;
    rotate(event.movementX, event.movementY, 0.0022);
  });

  document.addEventListener("pointerlockchange", () => {
    ctx.state.pointerLocked = document.pointerLockElement === canvas;
    if (!ctx.state.pointerLocked) ctx.state.inputMode = "POINTER";
    for (const handler of lookCallbacks) handler(ctx.state.pointerLocked);
  });

  window.addEventListener("keydown", (event) => {
    if (!MOVE_KEYS.has(event.code)) return;
    if (ctx.isInputBlocked()) return;
    event.preventDefault();
    keys.add(event.code);
    ctx.ui.dismissHint();
    if (ease) cancelLookEase();
  });

  window.addEventListener("keyup", (event) => {
    keys.delete(event.code);
  });

  window.addEventListener("blur", () => {
    keys.clear();
  });

  return {
    get yaw() {
      return yaw;
    },
    get pitch() {
      return pitch;
    },
    cancelLookEase,
    easeLookTo,
    facePoint,
    isLocked,
    lookAnglesFor,
    onLockChange,
    position,
    setPosition,
    snapTo,
    update,
  };
}
