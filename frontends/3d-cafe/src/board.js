import { BoxGeometry, CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from "three";

const BOARD_WIDTH = 0.8;
const BOARD_HEIGHT = 0.5;
const EASE_SECONDS = 0.6;

/**
 * Draw the Services board face into a canvas.
 * @returns {HTMLCanvasElement} The drawn canvas.
 */
function makeBoardCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#2b2119");
  gradient.addColorStop(1, "#1a1410");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#e0a45c";
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

  ctx.fillStyle = "#f4efe6";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "700 96px system-ui, sans-serif";
  ctx.fillText("SERVICES", canvas.width / 2, 132);
  ctx.fillStyle = "#e0a45c";
  ctx.font = "600 44px system-ui, sans-serif";
  ctx.fillText("Tap to open", canvas.width / 2, 240);
  return canvas;
}

/**
 * Build the Services board on the exterior wall and the camera ease that opens
 * the panel.
 * @param {object} ctx The runtime context owned by main.js.
 * @returns {object} The board API.
 */
export function createBoard(ctx) {
  const texture = new CanvasTexture(makeBoardCanvas());
  texture.colorSpace = SRGBColorSpace;

  const restMaterial = new MeshStandardMaterial({
    map: texture,
    emissive: 0xe0a45c,
    emissiveMap: texture,
    emissiveIntensity: 0.25,
    roughness: 0.65,
  });
  const litMaterial = new MeshStandardMaterial({
    map: texture,
    emissive: 0xe0a45c,
    emissiveMap: texture,
    emissiveIntensity: 0.8,
    roughness: 0.5,
  });

  const board = new Mesh(new PlaneGeometry(BOARD_WIDTH, BOARD_HEIGHT), restMaterial);
  board.position.set(-0.95, 1.5, -3.88);
  ctx.scene.add(board);

  const frame = new Mesh(
    new BoxGeometry(BOARD_WIDTH + 0.04, BOARD_HEIGHT + 0.04, 0.02),
    new MeshStandardMaterial({ color: 0x241d18, roughness: 0.8 }),
  );
  frame.position.set(board.position.x, board.position.y, board.position.z - 0.012);
  ctx.scene.add(frame);

  /** @type {{yaw: number, pitch: number}|null} */
  let remembered = null;

  /**
   * Light or dim the board face.
   * @param {boolean} on True for the highlighted state.
   * @returns {void}
   */
  function setHighlight(on) {
    board.material = on ? litMaterial : restMaterial;
  }

  /**
   * Ease the camera onto the board, then open the panel.
   * @returns {void}
   */
  function activate() {
    if (ctx.state.panelState !== "CLOSED") return;
    remembered = { yaw: ctx.controls.yaw, pitch: ctx.controls.pitch };
    ctx.state.panelState = "EASING";
    const target = ctx.controls.lookAnglesFor(board.position);
    ctx.controls.easeLookTo(target.yaw, target.pitch, EASE_SECONDS, () => {
      ctx.state.panelState = "OPEN";
      ctx.ui.openPanel();
    });
  }

  ctx.ui.onPanelClose(() => {
    ctx.state.panelState = "CLOSED";
    if (!remembered) return;
    const back = remembered;
    remembered = null;
    ctx.controls.easeLookTo(back.yaw, back.pitch, EASE_SECONDS);
  });

  ctx.register({
    id: "services-board",
    object: board,
    label: "Services",
    setHighlight,
    activate,
  });

  return { activate, board, setHighlight };
}
