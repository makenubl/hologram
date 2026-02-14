// ═══════════════════════════════════════════════════════════════════
// REALISTIC FACE RENDERER
// Draws a photorealistic-style human face on Canvas 2D
// Features: skin shading, detailed eyes, nose, lips, hair, ears
// Driven by MouthShape (from viseme engine) + FaceState (from expression engine)
// ═══════════════════════════════════════════════════════════════════

import { MouthShape, VISEME_SHAPES } from "./visemeEngine";
import { FaceState } from "./expressionEngine";

// Color palette — warm South Asian skin tones
const SKIN = {
  base: "#C68642",
  light: "#D4956B",
  shadow: "#8B5E3C",
  deep: "#6B4226",
  blush: "rgba(180, 80, 80, 0.15)",
};
const HAIR = { base: "#1A1A2E", highlight: "#2D2D44", edge: "#0F0F1A" };
const EYE = { white: "#F5F0EB", iris: "#3D2B1F", pupil: "#0A0A0A", highlight: "#FFFFFF" };
const LIP = { upper: "#9B4D5A", lower: "#B55A6A", line: "#7A3344", inner: "#8B2040" };
const TEETH = { base: "#F5F0E8", shadow: "#E0D8CC" };

export function drawRealisticFace(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mouth: MouthShape,
  face: FaceState,
  time: number
) {
  ctx.clearRect(0, 0, w, h);
  ctx.save();

  const cx = w / 2;
  const cy = h / 2 - 10;
  const scale = Math.min(w / 400, h / 480);

  // Apply head movement
  ctx.translate(cx, cy);
  ctx.translate(face.headTurn * 8 * scale, face.headTiltY * 6 * scale);
  ctx.rotate(face.headTiltX * 0.04);
  ctx.translate(-cx, -cy);

  // Breathing shoulder movement
  const breathOffset = Math.sin(face.breathPhase) * 1.5 * scale;

  // ═══ NECK ═══
  drawNeck(ctx, cx, cy, scale, breathOffset);

  // ═══ EARS ═══
  drawEar(ctx, cx - 72 * scale, cy + 5 * scale, scale, -1);
  drawEar(ctx, cx + 72 * scale, cy + 5 * scale, scale, 1);

  // ═══ HEAD SHAPE ═══
  drawHeadShape(ctx, cx, cy, scale);

  // ═══ HAIR ═══
  drawHair(ctx, cx, cy, scale);

  // ═══ EYEBROWS ═══
  drawEyebrow(ctx, cx - 28 * scale, cy - 42 * scale, scale, face.leftBrowHeight, face.browSqueeze, -1);
  drawEyebrow(ctx, cx + 28 * scale, cy - 42 * scale, scale, face.rightBrowHeight, face.browSqueeze, 1);

  // ═══ EYES ═══
  drawEye(ctx, cx - 26 * scale, cy - 18 * scale, scale, face.leftEyeOpen, face.pupilX, face.pupilY, face.pupilDilation, -1);
  drawEye(ctx, cx + 26 * scale, cy - 18 * scale, scale, face.rightEyeOpen, face.pupilX, face.pupilY, face.pupilDilation, 1);

  // ═══ NOSE ═══
  drawNose(ctx, cx, cy + 12 * scale, scale, face.nostrilFlare);

  // ═══ CHEEKS ═══
  if (face.smileAmount > 0.1 || face.cheekRaise > 0.1) {
    drawCheeks(ctx, cx, cy, scale, face.smileAmount, face.cheekRaise);
  }

  // ═══ MOUTH ═══
  drawMouth(ctx, cx, cy + 38 * scale, scale, mouth, face.smileAmount);

  // ═══ CHIN DEFINITION ═══
  drawChinDetail(ctx, cx, cy, scale);

  // ═══ HOLOGRAM EFFECT ═══
  drawHologramGlow(ctx, cx, cy, w, h, scale, time);

  ctx.restore();
}

// ─────────────── HEAD SHAPE ───────────────
function drawHeadShape(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.save();

  // Main head
  const headGrad = ctx.createRadialGradient(
    cx - 10 * s, cy - 20 * s, 10 * s,
    cx, cy, 85 * s
  );
  headGrad.addColorStop(0, SKIN.light);
  headGrad.addColorStop(0.5, SKIN.base);
  headGrad.addColorStop(0.85, SKIN.shadow);
  headGrad.addColorStop(1, SKIN.deep);

  ctx.beginPath();
  // Jawline: more defined, slightly angular
  ctx.moveTo(cx - 58 * s, cy - 30 * s);
  ctx.bezierCurveTo(cx - 70 * s, cy - 60 * s, cx - 60 * s, cy - 82 * s, cx, cy - 85 * s);
  ctx.bezierCurveTo(cx + 60 * s, cy - 82 * s, cx + 70 * s, cy - 60 * s, cx + 58 * s, cy - 30 * s);
  // Jaw
  ctx.bezierCurveTo(cx + 60 * s, cy + 10 * s, cx + 50 * s, cy + 45 * s, cx + 30 * s, cy + 62 * s);
  // Chin
  ctx.bezierCurveTo(cx + 15 * s, cy + 72 * s, cx - 15 * s, cy + 72 * s, cx - 30 * s, cy + 62 * s);
  ctx.bezierCurveTo(cx - 50 * s, cy + 45 * s, cx - 60 * s, cy + 10 * s, cx - 58 * s, cy - 30 * s);
  ctx.closePath();

  ctx.fillStyle = headGrad;
  ctx.fill();

  // Subtle forehead highlight
  const fhGrad = ctx.createRadialGradient(cx, cy - 50 * s, 5 * s, cx, cy - 40 * s, 40 * s);
  fhGrad.addColorStop(0, "rgba(255, 220, 180, 0.2)");
  fhGrad.addColorStop(1, "transparent");
  ctx.fillStyle = fhGrad;
  ctx.fill();

  // Jawline shadow
  ctx.beginPath();
  ctx.moveTo(cx - 50 * s, cy + 40 * s);
  ctx.bezierCurveTo(cx - 30 * s, cy + 65 * s, cx + 30 * s, cy + 65 * s, cx + 50 * s, cy + 40 * s);
  ctx.strokeStyle = "rgba(90, 50, 30, 0.15)";
  ctx.lineWidth = 2 * s;
  ctx.stroke();

  ctx.restore();
}

// ─────────────── NECK ───────────────
function drawNeck(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, breathOffset: number) {
  ctx.save();
  const neckGrad = ctx.createLinearGradient(cx, cy + 55 * s, cx, cy + 120 * s + breathOffset);
  neckGrad.addColorStop(0, SKIN.shadow);
  neckGrad.addColorStop(1, SKIN.deep);

  ctx.beginPath();
  ctx.moveTo(cx - 25 * s, cy + 60 * s);
  ctx.lineTo(cx - 30 * s, cy + 120 * s + breathOffset);
  ctx.lineTo(cx + 30 * s, cy + 120 * s + breathOffset);
  ctx.lineTo(cx + 25 * s, cy + 60 * s);
  ctx.closePath();
  ctx.fillStyle = neckGrad;
  ctx.fill();

  // Neck shadow under chin
  const neckShadow = ctx.createRadialGradient(cx, cy + 62 * s, 5 * s, cx, cy + 62 * s, 35 * s);
  neckShadow.addColorStop(0, "rgba(60, 30, 15, 0.3)");
  neckShadow.addColorStop(1, "transparent");
  ctx.fillStyle = neckShadow;
  ctx.fillRect(cx - 35 * s, cy + 55 * s, 70 * s, 20 * s);

  // Shoulders hint
  ctx.beginPath();
  ctx.moveTo(cx - 30 * s, cy + 118 * s + breathOffset);
  ctx.bezierCurveTo(cx - 70 * s, cy + 120 * s + breathOffset, cx - 100 * s, cy + 130 * s + breathOffset, cx - 120 * s, cy + 155 * s + breathOffset);
  ctx.moveTo(cx + 30 * s, cy + 118 * s + breathOffset);
  ctx.bezierCurveTo(cx + 70 * s, cy + 120 * s + breathOffset, cx + 100 * s, cy + 130 * s + breathOffset, cx + 120 * s, cy + 155 * s + breathOffset);
  ctx.strokeStyle = SKIN.shadow;
  ctx.lineWidth = 8 * s;
  ctx.lineCap = "round";
  ctx.stroke();

  ctx.restore();
}

// ─────────────── EAR ───────────────
function drawEar(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, side: number) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, 10 * s, 18 * s, side * 0.15, 0, Math.PI * 2);
  const earGrad = ctx.createRadialGradient(x, y, 2 * s, x, y, 15 * s);
  earGrad.addColorStop(0, SKIN.base);
  earGrad.addColorStop(1, SKIN.shadow);
  ctx.fillStyle = earGrad;
  ctx.fill();

  // Inner ear
  ctx.beginPath();
  ctx.ellipse(x + side * 2 * s, y, 5 * s, 10 * s, side * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(150, 80, 50, 0.3)";
  ctx.fill();
  ctx.restore();
}

// ─────────────── HAIR ───────────────
function drawHair(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.save();

  const hairGrad = ctx.createLinearGradient(cx, cy - 90 * s, cx, cy - 30 * s);
  hairGrad.addColorStop(0, HAIR.base);
  hairGrad.addColorStop(0.6, HAIR.base);
  hairGrad.addColorStop(1, HAIR.highlight);

  // Main hair volume
  ctx.beginPath();
  ctx.moveTo(cx - 64 * s, cy - 30 * s);
  ctx.bezierCurveTo(cx - 72 * s, cy - 55 * s, cx - 70 * s, cy - 88 * s, cx - 40 * s, cy - 95 * s);
  ctx.bezierCurveTo(cx - 15 * s, cy - 102 * s, cx + 15 * s, cy - 102 * s, cx + 40 * s, cy - 95 * s);
  ctx.bezierCurveTo(cx + 70 * s, cy - 88 * s, cx + 72 * s, cy - 55 * s, cx + 64 * s, cy - 30 * s);
  // Side of hair
  ctx.lineTo(cx + 62 * s, cy - 20 * s);
  ctx.bezierCurveTo(cx + 65 * s, cy - 45 * s, cx + 60 * s, cy - 75 * s, cx, cy - 90 * s);
  ctx.bezierCurveTo(cx - 60 * s, cy - 75 * s, cx - 65 * s, cy - 45 * s, cx - 62 * s, cy - 20 * s);
  ctx.closePath();
  ctx.fillStyle = hairGrad;
  ctx.fill();

  // Hair highlights/streaks
  ctx.globalAlpha = 0.15;
  for (let i = 0; i < 8; i++) {
    const offsetX = (i - 4) * 12 * s;
    ctx.beginPath();
    ctx.moveTo(cx + offsetX, cy - 90 * s);
    ctx.quadraticCurveTo(cx + offsetX + (i % 2 ? 5 : -5) * s, cy - 60 * s, cx + offsetX, cy - 35 * s);
    ctx.strokeStyle = HAIR.highlight;
    ctx.lineWidth = 1.5 * s;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Temples / sideburns
  ctx.fillStyle = HAIR.base;
  // Left
  ctx.beginPath();
  ctx.moveTo(cx - 60 * s, cy - 30 * s);
  ctx.lineTo(cx - 63 * s, cy - 5 * s);
  ctx.lineTo(cx - 58 * s, cy - 5 * s);
  ctx.lineTo(cx - 56 * s, cy - 28 * s);
  ctx.closePath();
  ctx.fill();
  // Right
  ctx.beginPath();
  ctx.moveTo(cx + 60 * s, cy - 30 * s);
  ctx.lineTo(cx + 63 * s, cy - 5 * s);
  ctx.lineTo(cx + 58 * s, cy - 5 * s);
  ctx.lineTo(cx + 56 * s, cy - 28 * s);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// ─────────────── EYE ───────────────
function drawEye(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, s: number,
  openness: number, pupilX: number, pupilY: number,
  dilation: number, side: number
) {
  ctx.save();
  const openH = Math.max(0, openness);

  // Eye socket shadow
  const socketGrad = ctx.createRadialGradient(x, y, 8 * s, x, y, 22 * s);
  socketGrad.addColorStop(0, "transparent");
  socketGrad.addColorStop(1, "rgba(80, 40, 20, 0.12)");
  ctx.fillStyle = socketGrad;
  ctx.fillRect(x - 22 * s, y - 15 * s, 44 * s, 30 * s);

  if (openH < 0.05) {
    // Closed eye — just a line
    ctx.beginPath();
    ctx.moveTo(x - 16 * s, y);
    ctx.bezierCurveTo(x - 8 * s, y + 1 * s, x + 8 * s, y + 1 * s, x + 16 * s, y);
    ctx.strokeStyle = SKIN.deep;
    ctx.lineWidth = 1.5 * s;
    ctx.stroke();

    // Eyelashes on closed eye
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const lx = x + (-14 + 28 * t) * s;
      ctx.beginPath();
      ctx.moveTo(lx, y);
      ctx.lineTo(lx + side * 1 * s, y + 3 * s);
      ctx.strokeStyle = "rgba(20, 10, 5, 0.5)";
      ctx.lineWidth = 0.8 * s;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Almond eye shape
  const eyeH = 9 * s * openH;
  ctx.beginPath();
  ctx.moveTo(x - 16 * s, y);
  // Upper lid
  ctx.bezierCurveTo(x - 10 * s, y - eyeH, x + 10 * s, y - eyeH, x + 16 * s, y);
  // Lower lid
  ctx.bezierCurveTo(x + 10 * s, y + eyeH * 0.6, x - 10 * s, y + eyeH * 0.6, x - 16 * s, y);
  ctx.closePath();

  // Sclera (white)
  const scleraGrad = ctx.createRadialGradient(x, y, 2 * s, x, y, 16 * s);
  scleraGrad.addColorStop(0, EYE.white);
  scleraGrad.addColorStop(1, "#E8E0D8");
  ctx.fillStyle = scleraGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();

  // Iris
  const irisX = x + pupilX * 5 * s;
  const irisY = y + pupilY * 3 * s;
  const irisR = 7 * s * dilation;

  const irisGrad = ctx.createRadialGradient(irisX, irisY, 1 * s, irisX, irisY, irisR);
  irisGrad.addColorStop(0, "#5C3D2E");
  irisGrad.addColorStop(0.4, EYE.iris);
  irisGrad.addColorStop(0.8, "#2A1A10");
  irisGrad.addColorStop(1, "#1A0F08");

  ctx.beginPath();
  ctx.arc(irisX, irisY, irisR, 0, Math.PI * 2);
  ctx.fillStyle = irisGrad;
  ctx.fill();

  // Iris detail — radial lines
  ctx.globalAlpha = 0.15;
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(irisX + Math.cos(angle) * 2 * s, irisY + Math.sin(angle) * 2 * s);
    ctx.lineTo(irisX + Math.cos(angle) * irisR * 0.9, irisY + Math.sin(angle) * irisR * 0.9);
    ctx.strokeStyle = "#8B6B4F";
    ctx.lineWidth = 0.5 * s;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Pupil
  const pupilR = 3 * s * dilation;
  ctx.beginPath();
  ctx.arc(irisX, irisY, pupilR, 0, Math.PI * 2);
  ctx.fillStyle = EYE.pupil;
  ctx.fill();

  // Specular highlight
  ctx.beginPath();
  ctx.ellipse(irisX - 2.5 * s, irisY - 2.5 * s, 2 * s, 1.5 * s, -0.3, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.fill();

  // Secondary smaller highlight
  ctx.beginPath();
  ctx.arc(irisX + 2 * s, irisY + 1.5 * s, 0.8 * s, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
  ctx.fill();

  ctx.restore();

  // Eye outline
  ctx.beginPath();
  ctx.moveTo(x - 16 * s, y);
  ctx.bezierCurveTo(x - 10 * s, y - eyeH, x + 10 * s, y - eyeH, x + 16 * s, y);
  ctx.bezierCurveTo(x + 10 * s, y + eyeH * 0.6, x - 10 * s, y + eyeH * 0.6, x - 16 * s, y);
  ctx.strokeStyle = "rgba(60, 30, 15, 0.4)";
  ctx.lineWidth = 1 * s;
  ctx.stroke();

  // Upper eyelid crease
  if (openH > 0.3) {
    ctx.beginPath();
    ctx.moveTo(x - 14 * s, y - eyeH - 3 * s);
    ctx.bezierCurveTo(x - 6 * s, y - eyeH - 6 * s, x + 6 * s, y - eyeH - 6 * s, x + 14 * s, y - eyeH - 3 * s);
    ctx.strokeStyle = "rgba(80, 40, 20, 0.2)";
    ctx.lineWidth = 0.8 * s;
    ctx.stroke();
  }

  // Eyelashes (upper)
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const lx = x + (-14 + 28 * t) * s;
    const ly = y - eyeH * (1 - Math.pow(t - 0.5, 2) * 2.5);
    const angle = -Math.PI / 2 + (t - 0.5) * 0.6 * side;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + Math.cos(angle) * 4 * s, ly + Math.sin(angle) * 4 * s);
    ctx.strokeStyle = "rgba(15, 8, 3, 0.6)";
    ctx.lineWidth = 0.8 * s;
    ctx.stroke();
  }

  ctx.restore();
}

// ─────────────── EYEBROW ───────────────
function drawEyebrow(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, s: number,
  height: number, squeeze: number, side: number
) {
  ctx.save();
  const hOffset = -height * 8 * s;
  const innerDip = squeeze * 5 * s;

  ctx.beginPath();
  const innerX = x - side * 18 * s;
  const outerX = x + side * 20 * s;

  ctx.moveTo(innerX, y + hOffset + innerDip);
  ctx.bezierCurveTo(
    x - side * 8 * s, y + hOffset - 5 * s,
    x + side * 8 * s, y + hOffset - 6 * s,
    outerX, y + hOffset + 2 * s
  );

  // Thickness
  ctx.bezierCurveTo(
    x + side * 8 * s, y + hOffset - 2 * s,
    x - side * 8 * s, y + hOffset - 1 * s,
    innerX, y + hOffset + innerDip + 3 * s
  );
  ctx.closePath();

  const browGrad = ctx.createLinearGradient(innerX, y, outerX, y);
  browGrad.addColorStop(0, HAIR.base);
  browGrad.addColorStop(0.7, HAIR.base);
  browGrad.addColorStop(1, "rgba(26, 26, 46, 0.4)");
  ctx.fillStyle = browGrad;
  ctx.fill();

  ctx.restore();
}

// ─────────────── NOSE ───────────────
function drawNose(ctx: CanvasRenderingContext2D, cx: number, y: number, s: number, flare: number) {
  ctx.save();

  // Nose bridge shadow
  const bridgeGrad = ctx.createLinearGradient(cx - 5 * s, y - 30 * s, cx + 5 * s, y - 30 * s);
  bridgeGrad.addColorStop(0, "rgba(120, 70, 40, 0.12)");
  bridgeGrad.addColorStop(0.5, "transparent");
  bridgeGrad.addColorStop(1, "rgba(120, 70, 40, 0.08)");
  ctx.fillStyle = bridgeGrad;
  ctx.fillRect(cx - 6 * s, y - 30 * s, 12 * s, 30 * s);

  // Nose bridge highlight
  ctx.beginPath();
  ctx.moveTo(cx, y - 28 * s);
  ctx.lineTo(cx, y + 2 * s);
  ctx.strokeStyle = "rgba(255, 220, 180, 0.15)";
  ctx.lineWidth = 2 * s;
  ctx.stroke();

  // Nose tip
  const tipGrad = ctx.createRadialGradient(cx, y + 2 * s, 1 * s, cx, y + 2 * s, 8 * s);
  tipGrad.addColorStop(0, SKIN.light);
  tipGrad.addColorStop(1, SKIN.base);
  ctx.beginPath();
  ctx.ellipse(cx, y + 2 * s, 8 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = tipGrad;
  ctx.fill();

  // Nostrils
  const nostrilWidth = (5 + flare * 8) * s;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + side * 8 * s, y + 6 * s, nostrilWidth, 3 * s, side * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(80, 40, 20, 0.35)";
    ctx.fill();
  }

  // Nose shadow underneath
  ctx.beginPath();
  ctx.ellipse(cx, y + 10 * s, 14 * s, 4 * s, 0, 0, Math.PI);
  ctx.fillStyle = "rgba(80, 40, 20, 0.1)";
  ctx.fill();

  ctx.restore();
}

// ─────────────── MOUTH ───────────────
function drawMouth(
  ctx: CanvasRenderingContext2D,
  cx: number, y: number, s: number,
  mouth: MouthShape, smile: number
) {
  ctx.save();

  const mouthW = (22 + mouth.width * 12 + smile * 8) * s;
  const openH = mouth.openness * 16 * s;
  const roundFactor = mouth.roundness;
  const actualW = mouthW * (1 - roundFactor * 0.3);

  // Lip shadow under lower lip
  ctx.beginPath();
  ctx.ellipse(cx, y + openH * 0.5 + 8 * s, actualW * 0.8, 4 * s, 0, 0, Math.PI);
  ctx.fillStyle = "rgba(80, 40, 20, 0.12)";
  ctx.fill();

  // Philtrum (groove above upper lip)
  ctx.beginPath();
  ctx.moveTo(cx - 4 * s, y - 14 * s);
  ctx.bezierCurveTo(cx - 3 * s, y - 6 * s, cx + 3 * s, y - 6 * s, cx + 4 * s, y - 14 * s);
  ctx.strokeStyle = "rgba(120, 70, 40, 0.1)";
  ctx.lineWidth = 1.5 * s;
  ctx.stroke();

  if (openH < 1 * s) {
    // ── Closed mouth ──
    ctx.beginPath();
    const smileUp = smile * 4 * s;
    ctx.moveTo(cx - actualW, y);
    ctx.bezierCurveTo(cx - actualW * 0.5, y - 1 * s, cx + actualW * 0.5, y - 1 * s, cx + actualW, y - smileUp);
    ctx.strokeStyle = LIP.line;
    ctx.lineWidth = 1.5 * s;
    ctx.stroke();

    // Upper lip shape
    ctx.beginPath();
    ctx.moveTo(cx - actualW, y);
    ctx.bezierCurveTo(cx - actualW * 0.4, y - 5 * s, cx, y - 4 * s - 1 * s, cx, y - 5 * s);
    ctx.bezierCurveTo(cx, y - 4 * s - 1 * s, cx + actualW * 0.4, y - 5 * s, cx + actualW, y - smileUp);
    ctx.lineTo(cx + actualW, y - smileUp);
    ctx.bezierCurveTo(cx + actualW * 0.5, y - 1 * s, cx - actualW * 0.5, y - 1 * s, cx - actualW, y);
    ctx.closePath();
    ctx.fillStyle = LIP.upper;
    ctx.fill();

    // Lower lip
    ctx.beginPath();
    ctx.moveTo(cx - actualW, y);
    ctx.bezierCurveTo(cx - actualW * 0.5, y + 4 * s, cx + actualW * 0.5, y + 4 * s, cx + actualW, y - smileUp);
    ctx.lineTo(cx + actualW, y - smileUp);
    ctx.bezierCurveTo(cx + actualW * 0.5, y - 1 * s, cx - actualW * 0.5, y - 1 * s, cx - actualW, y);
    ctx.closePath();
    ctx.fillStyle = LIP.lower;
    ctx.fill();

    // Lip highlight
    ctx.beginPath();
    ctx.ellipse(cx, y + 2 * s, actualW * 0.4, 2 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 200, 180, 0.12)";
    ctx.fill();
  } else {
    // ── Open mouth ──
    const smileUp = smile * 5 * s;
    const cornerY = y - smileUp;

    // Mouth cavity (dark inside)
    ctx.beginPath();
    ctx.moveTo(cx - actualW * 0.85, y);
    ctx.bezierCurveTo(cx - actualW * 0.5, y - openH * 0.3, cx + actualW * 0.5, y - openH * 0.3, cx + actualW * 0.85, cornerY);
    ctx.bezierCurveTo(cx + actualW * 0.5, cornerY + openH, cx - actualW * 0.5, y + openH, cx - actualW * 0.85, y);
    ctx.closePath();
    ctx.fillStyle = "#2A0A0A";
    ctx.fill();

    // Teeth (if visible)
    if (mouth.teethVisible && openH > 3 * s) {
      // Upper teeth
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - actualW * 0.85, y);
      ctx.bezierCurveTo(cx - actualW * 0.5, y - openH * 0.3, cx + actualW * 0.5, y - openH * 0.3, cx + actualW * 0.85, cornerY);
      ctx.bezierCurveTo(cx + actualW * 0.5, cornerY + openH, cx - actualW * 0.5, y + openH, cx - actualW * 0.85, y);
      ctx.clip();

      const teethTop = y - openH * 0.15;
      const teethH = Math.min(openH * 0.45, 6 * s);
      ctx.fillStyle = TEETH.base;
      ctx.beginPath();
      ctx.rect(cx - actualW * 0.55, teethTop - teethH * 0.3, actualW * 1.1, teethH);
      ctx.fill();

      // Individual tooth lines
      ctx.strokeStyle = TEETH.shadow;
      ctx.lineWidth = 0.5 * s;
      for (let i = -3; i <= 3; i++) {
        const tx = cx + i * 5 * s;
        ctx.beginPath();
        ctx.moveTo(tx, teethTop - teethH * 0.3);
        ctx.lineTo(tx, teethTop + teethH * 0.7);
        ctx.stroke();
      }

      // Lower teeth (if wide open)
      if (openH > 8 * s) {
        const lTeethTop = y + openH * 0.4;
        ctx.fillStyle = TEETH.shadow;
        ctx.fillRect(cx - actualW * 0.45, lTeethTop, actualW * 0.9, teethH * 0.7);
      }

      ctx.restore();
    }

    // Tongue
    if (mouth.tongueVisible && openH > 4 * s) {
      ctx.beginPath();
      ctx.ellipse(cx, y + openH * 0.35, actualW * 0.35, openH * 0.25, 0, 0, Math.PI);
      ctx.fillStyle = "#C4626A";
      ctx.fill();
    }

    // Upper lip
    ctx.beginPath();
    ctx.moveTo(cx - actualW, y + 1 * s);
    // Cupid's bow
    ctx.bezierCurveTo(cx - actualW * 0.5, y - 3 * s, cx - 3 * s, y - 4 * s, cx, y - 2 * s);
    ctx.bezierCurveTo(cx + 3 * s, y - 4 * s, cx + actualW * 0.5, y - 3 * s, cx + actualW, cornerY + 1 * s);
    // Inner edge
    ctx.bezierCurveTo(cx + actualW * 0.5, cornerY - openH * 0.15, cx - actualW * 0.5, y - openH * 0.15, cx - actualW, y + 1 * s);
    ctx.closePath();
    ctx.fillStyle = LIP.upper;
    ctx.fill();

    // Lower lip
    ctx.beginPath();
    ctx.moveTo(cx - actualW * 0.9, y + 1 * s);
    ctx.bezierCurveTo(cx - actualW * 0.5, y + openH + 2 * s, cx + actualW * 0.5, cornerY + openH + 2 * s, cx + actualW * 0.9, cornerY + 1 * s);
    ctx.bezierCurveTo(cx + actualW * 0.5, cornerY + openH * 0.8, cx - actualW * 0.5, y + openH * 0.8, cx - actualW * 0.9, y + 1 * s);
    ctx.closePath();

    const lowerGrad = ctx.createLinearGradient(cx, y, cx, y + openH + 5 * s);
    lowerGrad.addColorStop(0, LIP.lower);
    lowerGrad.addColorStop(1, LIP.upper);
    ctx.fillStyle = lowerGrad;
    ctx.fill();

    // Lip highlight on lower lip
    ctx.beginPath();
    ctx.ellipse(cx, y + openH * 0.6 + 2 * s, actualW * 0.3, openH * 0.15 + 1 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 200, 180, 0.15)";
    ctx.fill();
  }

  ctx.restore();
}

// ─────────────── CHEEKS ───────────────
function drawCheeks(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, smile: number, raise: number) {
  ctx.save();
  const intensity = Math.max(smile, raise) * 0.15;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + side * 38 * s, cy + 15 * s, 15 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(190, 90, 80, ${intensity})`;
    ctx.fill();
  }
  ctx.restore();
}

// ─────────────── CHIN DETAIL ───────────────
function drawChinDetail(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  // Subtle chin dimple / definition
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy + 62 * s, 3 * s, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(80, 40, 20, 0.06)";
  ctx.fill();
  ctx.restore();
}

// ─────────────── HOLOGRAM GLOW ───────────────
function drawHologramGlow(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number,
  w: number, h: number,
  s: number, time: number
) {
  // Subtle green/cyan holographic border glow
  ctx.save();
  ctx.globalAlpha = 0.08 + Math.sin(time * 2) * 0.03;

  const glowGrad = ctx.createRadialGradient(cx, cy, 50 * s, cx, cy, 140 * s);
  glowGrad.addColorStop(0, "transparent");
  glowGrad.addColorStop(0.7, "rgba(0, 230, 138, 0.05)");
  glowGrad.addColorStop(1, "rgba(0, 184, 255, 0.03)");
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, w, h);

  // Occasional flicker
  if (Math.random() > 0.98) {
    ctx.fillStyle = "rgba(0, 230, 138, 0.03)";
    ctx.fillRect(0, 0, w, h);
  }

  ctx.globalAlpha = 1;
  ctx.restore();
}
