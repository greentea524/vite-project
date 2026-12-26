// Touch controls: a stick to fly, and a drag anywhere else to look around.
// Pointer events with capture, so a thumb sliding off its control keeps it.

import type { TreasureGame } from "./game";

// Share of the stick's travel ignored around the centre
const DEAD_ZONE = 0.15;

/** Stick offset in pixels → analog movement, each axis within -1..1. */
export function stickVector(
  dx: number,
  dy: number,
  travel: number,
): { forward: number; strafe: number } {
  const distance = Math.hypot(dx, dy);
  const push = travel > 0 ? Math.min(1, distance / travel) : 0;
  if (push <= DEAD_ZONE) return { forward: 0, strafe: 0 };
  // Rescaled so speed grows from 0 at the edge of the dead zone
  const strength = (push - DEAD_ZONE) / (1 - DEAD_ZONE);
  return {
    forward: (-dy / distance) * strength,
    strafe: (dx / distance) * strength,
  };
}

/** Binds the controls; the returned function lets go of all of them. */
export function bindTouchControls(
  game: TreasureGame,
  stick: HTMLElement,
  knob: HTMLElement,
): () => void {
  const canvas = game.renderer.domElement;
  let stickPointer: number | null = null;
  let lookPointer: number | null = null;
  let lastX = 0;
  let lastY = 0;

  const capture = (el: HTMLElement, pointerId: number): void => {
    try {
      el.setPointerCapture(pointerId);
    } catch {
      // The finger already lifted; pointerup or pointercancel follows
    }
  };

  const moveStick = (e: PointerEvent): void => {
    const rect = stick.getBoundingClientRect();
    const travel = (rect.width - knob.offsetWidth) / 2;
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const shrink = Math.min(1, travel / (Math.hypot(dx, dy) || 1));
    knob.style.transform = `translate(${dx * shrink}px, ${dy * shrink}px)`;
    const { forward, strafe } = stickVector(dx, dy, travel);
    game.setStick(forward, strafe);
  };
  const releaseStick = (): void => {
    stickPointer = null;
    knob.style.transform = "";
    game.setStick(0, 0);
  };

  stick.addEventListener("pointerdown", (e) => {
    if (stickPointer !== null) return;
    stickPointer = e.pointerId;
    capture(stick, e.pointerId);
    moveStick(e);
  });
  stick.addEventListener("pointermove", (e) => {
    if (e.pointerId === stickPointer) moveStick(e);
  });
  for (const type of ["pointerup", "pointercancel"] as const) {
    stick.addEventListener(type, (e) => {
      if (e.pointerId === stickPointer) releaseStick();
    });
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || lookPointer !== null) return;
    lookPointer = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    capture(canvas, e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerId !== lookPointer) return;
    game.touchLook(e.clientX - lastX, e.clientY - lastY);
    lastX = e.clientX;
    lastY = e.clientY;
  });
  for (const type of ["pointerup", "pointercancel"] as const) {
    canvas.addEventListener(type, (e) => {
      if (e.pointerId === lookPointer) lookPointer = null;
    });
  }

  // Holding a thumb still must not open the long-press menu
  for (const el of [stick, canvas]) {
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  return () => {
    releaseStick();
    lookPointer = null;
  };
}
