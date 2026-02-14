"use client";

// ═══════════════════════════════════════════════════════════════════
// LIVING PHOTO AVATAR
// Makes a real photo look alive with continuous micro-animations,
// breathing, eye blinks, gaze shifts, head sway, and lip-sync.
// Uses off-screen canvas slicing to warp photo regions directly.
// ═══════════════════════════════════════════════════════════════════

import { useRef, useEffect, useCallback, useState } from "react";
import { MouthShape, VisemeFrame, getMouthShapeAtTime, VISEME_SHAPES } from "@/lib/visemeEngine";
import { ExpressionEngine, Emotion, FaceState } from "@/lib/expressionEngine";

export type AvatarState = "idle" | "listening" | "thinking" | "speaking";

interface RealisticAvatarProps {
  state: AvatarState;
  amplitude: number;
  visemeFrames: VisemeFrame[];
  speakingElapsed: number;
}

const STATE_EMOTION_MAP: Record<AvatarState, Emotion> = {
  idle: "neutral",
  listening: "happy",
  thinking: "thinking",
  speaking: "speaking",
};

// ─── Photo face landmarks (pixel coords in 209×241 image) ───
// Measured from the uploaded photo
const IMG_W = 209;
const IMG_H = 241;
const L = {
  // Face center for cropping — focus on head, crop out most of suit
  cropTop: 0,       // start from top of image
  cropBottom: 210,   // cut off below chin
  cropLeft: 20,
  cropRight: 190,
  // Eye centers (in original image pixels)
  leftEyeX: 78, leftEyeY: 105,
  rightEyeX: 130, rightEyeY: 103,
  eyeW: 18, eyeH: 8,
  // Mouth center
  mouthX: 103, mouthY: 162,
  mouthW: 28, mouthH: 5,
  // Nose tip
  noseX: 104, noseY: 140,
  // Face oval center
  faceX: 104, faceY: 120,
};

// Skin tones sampled from photo for seamless blending
const SKIN = {
  light: "#D4A574",
  mid: "#C1956B",
  dark: "#A07850",
  shadow: "#8B6540",
};

const AVATAR_SIZE = 280; // CSS pixel size of the avatar circle

export default function RealisticAvatar({
  state,
  amplitude,
  visemeFrames,
  speakingElapsed,
}: RealisticAvatarProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [imgLoaded, setImgLoaded] = useState(false);
  const expressionRef = useRef<ExpressionEngine | null>(null);
  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const timeRef = useRef<number>(0);

  // Load avatar photo
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = "/avatar-face.jpg";
    img.onload = () => {
      imgRef.current = img;
      setImgLoaded(true);
    };
  }, []);

  const getExpression = useCallback(() => {
    if (!expressionRef.current) {
      expressionRef.current = new ExpressionEngine();
    }
    return expressionRef.current;
  }, []);

  useEffect(() => {
    getExpression().setEmotion(STATE_EMOTION_MAP[state] ?? "neutral");
  }, [state, getExpression]);

  // ─── 60fps animation loop ───
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imgLoaded || !imgRef.current) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: false });
    if (!ctx) return;

    const img = imgRef.current;
    const expression = getExpression();

    // Pre-compute crop region
    const cropW = L.cropRight - L.cropLeft;
    const cropH = L.cropBottom - L.cropTop;

    const loop = (now: number) => {
      const dt = lastTimeRef.current ? (now - lastTimeRef.current) / 1000 : 0.016;
      lastTimeRef.current = now;
      timeRef.current += dt;
      const t = timeRef.current;

      // Update expression engine
      expression.update(Math.min(dt, 0.1));
      const face: FaceState = expression.getState();

      // Compute mouth shape
      let mouth: MouthShape;
      if (state === "speaking" && visemeFrames.length > 0) {
        mouth = getMouthShapeAtTime(visemeFrames, speakingElapsed * 1000);
      } else if (state === "speaking" && amplitude > 0.01) {
        mouth = { ...VISEME_SHAPES.AA, openness: amplitude * 0.85, width: 0.4 + amplitude * 0.3 };
      } else {
        mouth = { ...VISEME_SHAPES.rest };
        if (state === "thinking") mouth.width += Math.sin(t * 3) * 0.05;
      }

      // Canvas sizing (high-DPI)
      const dpr = window.devicePixelRatio || 1;
      const size = AVATAR_SIZE;
      if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const w = size;
      const h = size;
      const cx = w / 2;
      const cy = h / 2;

      // ───────── ALIVE MICRO-ANIMATIONS ─────────
      // Continuous subtle breathing sway (never stays still)
      const breathCycle = Math.sin(t * 1.2) * 0.8;         // slow body breathing
      const swayX = Math.sin(t * 0.7) * 1.5 + Math.sin(t * 1.9) * 0.5;  // natural side sway
      const swayY = Math.sin(t * 0.9) * 0.8 + breathCycle; // up/down breathing
      const microTilt = Math.sin(t * 0.5) * 0.008 + Math.sin(t * 1.3) * 0.003; // head tilt

      // Expression-driven movement (adds to idle sway)
      const exprX = face.headTurn * 4;
      const exprY = face.headTiltY * 3;
      const exprTilt = face.headTiltX * 0.02;

      // Combined movement
      const totalX = swayX + exprX;
      const totalY = swayY + exprY;
      const totalTilt = microTilt + exprTilt;

      // Scale — image crops to head, scaled up to fill circle
      const baseScale = w / cropW * 1.15; // zoom in more on face
      // Subtle breathing scale pulse
      const breathScale = 1 + Math.sin(t * 1.2) * 0.003;
      const finalScale = baseScale * breathScale;

      ctx.save();

      // Circular clip
      ctx.beginPath();
      ctx.arc(cx, cy, w * 0.47, 0, Math.PI * 2);
      ctx.clip();

      // Apply lifelike transforms
      ctx.translate(cx + totalX, cy + totalY);
      ctx.rotate(totalTilt);
      ctx.scale(finalScale, finalScale);
      // Center the cropped region
      ctx.translate(-(L.cropLeft + cropW / 2), -(L.cropTop + cropH / 2));

      // Draw the photo
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, IMG_W, IMG_H);

      // ───── EYE BLINKS (drawn over photo eyes) ─────
      drawPhotoBlink(ctx, L.leftEyeX, L.leftEyeY, L.eyeW, L.eyeH, face.leftEyeOpen);
      drawPhotoBlink(ctx, L.rightEyeX, L.rightEyeY, L.eyeW, L.eyeH, face.rightEyeOpen);

      // ───── MOUTH ANIMATION (drawn over photo mouth) ─────
      drawPhotoMouth(ctx, L.mouthX, L.mouthY, L.mouthW, L.mouthH, mouth, face.smileAmount);

      ctx.restore();

      // ───── HOLOGRAPHIC OVERLAY EFFECTS (on top of everything) ─────
      drawOverlayEffects(ctx, w, h, t, state, amplitude);

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [state, amplitude, visemeFrames, speakingElapsed, getExpression, imgLoaded]);

  return (
    <div style={{
      width: AVATAR_SIZE,
      height: AVATAR_SIZE,
      position: "relative",
      borderRadius: "50%",
      overflow: "hidden",
      boxShadow: "0 0 40px rgba(0, 230, 138, 0.15), 0 0 80px rgba(0, 184, 255, 0.08), inset 0 0 30px rgba(0,0,0,0.3)",
    }}>
      <canvas
        ref={canvasRef}
        style={{
          width: AVATAR_SIZE,
          height: AVATAR_SIZE,
          display: "block",
          borderRadius: "50%",
        }}
      />
      {/* Subtle glass overlay for depth */}
      <div style={{
        position: "absolute",
        inset: 0,
        borderRadius: "50%",
        background: "linear-gradient(135deg, rgba(255,255,255,0.06) 0%, transparent 50%, rgba(0,0,0,0.1) 100%)",
        pointerEvents: "none",
      }} />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// DRAWING — All coordinates here are in source-image pixel space
// because we draw BEFORE ctx.restore() (inside the transform)
// ═══════════════════════════════════════════════════════════════════

/** Blink overlay — covers the eye area with a skin-toned lid */
function drawPhotoBlink(
  ctx: CanvasRenderingContext2D,
  ex: number, ey: number,
  ew: number, eh: number,
  openness: number
) {
  if (openness >= 0.97) return; // fully open — no overlay needed
  ctx.save();

  const closed = 1 - openness;

  // Skin-toned lid that descends from above
  const grad = ctx.createRadialGradient(ex, ey - 2, 2, ex, ey, ew * 1.4);
  grad.addColorStop(0, SKIN.mid);
  grad.addColorStop(0.6, SKIN.mid);
  grad.addColorStop(1, SKIN.dark);

  // Upper lid — drops down
  ctx.beginPath();
  const lidY = ey - eh * 1.2 + closed * eh * 2.2;
  ctx.ellipse(ex, lidY, ew * 1.3, eh * 1.5 * closed + 0.5, 0, 0, Math.PI);
  ctx.fillStyle = grad;
  ctx.fill();

  // Lower lid — rises up when nearly closed
  if (closed > 0.4) {
    const rise = (closed - 0.4) / 0.6;
    ctx.beginPath();
    ctx.ellipse(ex, ey + eh * (1.3 - rise * 1.2), ew * 1.2, eh * rise * 0.8 + 0.3, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = SKIN.dark;
    ctx.fill();
  }

  // Eyelid crease shadow
  if (closed > 0.6) {
    ctx.beginPath();
    ctx.moveTo(ex - ew * 1.2, ey - 1);
    ctx.quadraticCurveTo(ex, ey - eh * 0.5, ex + ew * 1.2, ey - 1);
    ctx.strokeStyle = "rgba(80, 50, 30, 0.2)";
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  ctx.restore();
}

/** Mouth animation — skin patch over photo mouth, then draw animated lips */
function drawPhotoMouth(
  ctx: CanvasRenderingContext2D,
  mx: number, my: number,
  mw: number, mh: number,
  mouth: MouthShape,
  smile: number
) {
  ctx.save();

  const openPx = mouth.openness * mh * 7; // max open in pixels
  const lipW = mw * (0.85 + mouth.width * 0.4) * (1 - mouth.roundness * 0.2);
  const smUp = smile * 2.5;

  // ── Cover original mouth with skin-tone patch ──
  const patchR = Math.max(lipW * 1.5, openPx * 0.8 + mh * 4);
  const patchGrad = ctx.createRadialGradient(mx, my + openPx * 0.15, 1, mx, my + openPx * 0.15, patchR);
  patchGrad.addColorStop(0, SKIN.mid);
  patchGrad.addColorStop(0.65, SKIN.mid);
  patchGrad.addColorStop(1, "transparent");
  ctx.fillStyle = patchGrad;
  ctx.beginPath();
  ctx.ellipse(mx, my + openPx * 0.15, patchR, patchR * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();

  if (openPx < 1.5) {
    // ── Closed mouth — just a lip line ──
    ctx.beginPath();
    ctx.moveTo(mx - lipW, my + smUp * 0.2);
    ctx.bezierCurveTo(
      mx - lipW * 0.3, my - 0.8,
      mx + lipW * 0.3, my - 0.8,
      mx + lipW, my - smUp * 0.3
    );
    ctx.strokeStyle = "#8A4A50";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Subtle upper lip
    ctx.beginPath();
    ctx.moveTo(mx - lipW * 0.8, my - 0.3);
    ctx.bezierCurveTo(mx - lipW * 0.2, my - mh * 1.8, mx + lipW * 0.2, my - mh * 1.8, mx + lipW * 0.8, my - smUp * 0.2 - 0.3);
    ctx.bezierCurveTo(mx + lipW * 0.3, my - 0.5, mx - lipW * 0.3, my - 0.5, mx - lipW * 0.8, my - 0.3);
    ctx.fillStyle = "rgba(155, 92, 92, 0.3)";
    ctx.fill();

    // Subtle lower lip
    ctx.beginPath();
    ctx.moveTo(mx - lipW * 0.75, my + 0.5);
    ctx.bezierCurveTo(mx - lipW * 0.2, my + mh * 2, mx + lipW * 0.2, my + mh * 2 - smUp * 0.2, mx + lipW * 0.75, my - smUp * 0.2 + 0.5);
    ctx.bezierCurveTo(mx + lipW * 0.3, my + 0.5, mx - lipW * 0.3, my + 0.5, mx - lipW * 0.75, my + 0.5);
    ctx.fillStyle = "rgba(155, 92, 92, 0.25)";
    ctx.fill();

    // Lip highlight
    ctx.beginPath();
    ctx.ellipse(mx, my + mh * 0.8, lipW * 0.3, mh * 0.6, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 210, 190, 0.08)";
    ctx.fill();
  } else {
    // ── Open mouth ──
    const lipColor = "#A35560";
    const lipDark = "#7A3340";

    // Dark mouth interior
    ctx.beginPath();
    ctx.ellipse(mx, my + openPx * 0.15, lipW * 0.78, openPx * 0.5 + 1, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#1A0505";
    ctx.fill();

    // Teeth
    if (mouth.teethVisible && openPx > 3) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(mx, my + openPx * 0.15, lipW * 0.75, openPx * 0.48, 0, 0, Math.PI * 2);
      ctx.clip();

      const th = Math.min(openPx * 0.35, 5);
      ctx.fillStyle = "#EDE8E0";
      ctx.fillRect(mx - lipW * 0.55, my - openPx * 0.12, lipW * 1.1, th);
      // Tooth gaps
      ctx.strokeStyle = "#D8D0C5";
      ctx.lineWidth = 0.4;
      for (let i = -2; i <= 2; i++) {
        const tx = mx + i * (lipW * 0.17);
        ctx.beginPath();
        ctx.moveTo(tx, my - openPx * 0.12);
        ctx.lineTo(tx, my - openPx * 0.12 + th);
        ctx.stroke();
      }
      // Lower teeth when wide open
      if (openPx > 8) {
        ctx.fillStyle = "#E0D8CC";
        ctx.fillRect(mx - lipW * 0.4, my + openPx * 0.3, lipW * 0.8, th * 0.5);
      }
      ctx.restore();
    }

    // Tongue
    if (mouth.tongueVisible && openPx > 4) {
      ctx.beginPath();
      ctx.ellipse(mx, my + openPx * 0.35, lipW * 0.3, openPx * 0.18, 0, 0, Math.PI);
      ctx.fillStyle = "#B85560";
      ctx.fill();
    }

    // Upper lip
    ctx.beginPath();
    ctx.moveTo(mx - lipW, my);
    // Cupid's bow
    ctx.bezierCurveTo(mx - lipW * 0.3, my - mh * 2.2, mx - 1.5, my - mh * 1.8, mx, my - mh * 1.2);
    ctx.bezierCurveTo(mx + 1.5, my - mh * 1.8, mx + lipW * 0.3, my - mh * 2.2, mx + lipW, my - smUp * 0.3);
    // Inner edge
    ctx.bezierCurveTo(mx + lipW * 0.4, my - openPx * 0.1, mx - lipW * 0.4, my - openPx * 0.1, mx - lipW, my);
    ctx.closePath();
    ctx.fillStyle = lipColor;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Lower lip
    ctx.beginPath();
    ctx.moveTo(mx - lipW * 0.88, my + 0.5);
    ctx.bezierCurveTo(mx - lipW * 0.35, my + openPx + mh * 1.8, mx + lipW * 0.35, my + openPx + mh * 1.8 - smUp * 0.3, mx + lipW * 0.88, my - smUp * 0.2 + 0.5);
    ctx.bezierCurveTo(mx + lipW * 0.35, my + openPx * 0.45, mx - lipW * 0.35, my + openPx * 0.45, mx - lipW * 0.88, my + 0.5);
    ctx.closePath();
    const lGrad = ctx.createLinearGradient(mx, my, mx, my + openPx + mh * 2);
    lGrad.addColorStop(0, lipColor);
    lGrad.addColorStop(1, lipDark);
    ctx.fillStyle = lGrad;
    ctx.globalAlpha = 0.8;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Lip shine
    ctx.beginPath();
    ctx.ellipse(mx, my + openPx * 0.5 + mh * 0.5, lipW * 0.22, openPx * 0.08 + 0.8, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 210, 190, 0.1)";
    ctx.fill();
  }

  ctx.restore();
}

/** Holographic effects drawn on top of the circular avatar */
function drawOverlayEffects(
  ctx: CanvasRenderingContext2D,
  w: number, h: number,
  t: number,
  state: AvatarState,
  amplitude: number
) {
  ctx.save();
  const cx = w / 2;
  const cy = h / 2;
  const r = w * 0.47;

  // Circular clip for all overlays
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Very subtle scanlines
  ctx.globalAlpha = 0.025;
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, y, w, 1);
  }
  ctx.globalAlpha = 1;

  // Edge glow
  const edgeGlow = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r);
  edgeGlow.addColorStop(0, "transparent");
  edgeGlow.addColorStop(0.85, "transparent");
  edgeGlow.addColorStop(1, "rgba(0, 230, 138, 0.08)");
  ctx.fillStyle = edgeGlow;
  ctx.fillRect(0, 0, w, h);

  // Speaking — green pulse from edges
  if (state === "speaking") {
    const pulse = 0.04 + Math.sin(t * 5) * 0.025 + amplitude * 0.05;
    ctx.globalAlpha = pulse;
    const sg = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r);
    sg.addColorStop(0, "transparent");
    sg.addColorStop(0.6, "transparent");
    sg.addColorStop(1, "rgba(0, 230, 138, 0.2)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }

  // Listening — pulsing border
  if (state === "listening") {
    const pulse = 0.5 + Math.sin(t * 6) * 0.5;
    ctx.globalAlpha = 0.2 * pulse;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
    ctx.strokeStyle = "#00e68a";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Thinking — orbiting dots
  if (state === "thinking") {
    for (let i = 0; i < 3; i++) {
      const angle = t * 2.5 + (i * Math.PI * 2) / 3;
      const dx = cx + Math.cos(angle) * (r - 8);
      const dy = cy + Math.sin(angle) * (r - 8);
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.arc(dx, dy, 3, 0, Math.PI * 2);
      ctx.fillStyle = "#00e68a";
      ctx.fill();
      // Trail
      for (let j = 1; j <= 3; j++) {
        const ta = angle - j * 0.15;
        ctx.globalAlpha = 0.4 - j * 0.1;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ta) * (r - 8), cy + Math.sin(ta) * (r - 8), 3 - j * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // Occasional holographic flicker
  if (Math.random() > 0.993) {
    ctx.globalAlpha = 0.06;
    ctx.fillStyle = "rgba(0, 230, 138, 0.08)";
    ctx.fillRect(0, Math.random() * h, w, 2 + Math.random() * 4);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}
