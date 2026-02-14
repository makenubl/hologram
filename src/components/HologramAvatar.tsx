"use client";

import { useRef, useEffect, useCallback } from "react";

interface HologramAvatarProps {
  amplitude: number; // 0-1, drives mouth / glow
  state: "idle" | "listening" | "thinking" | "speaking";
}

export default function HologramAvatar({
  amplitude,
  state,
}: HologramAvatarProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);
  const timeRef = useRef(0);

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => {
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2 - 10;

      // ---- HOLOGRAM GLOW ----
      const glowIntensity = state === "speaking" ? 0.3 + amplitude * 0.4 : 0.2;
      const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 160);
      grad.addColorStop(0, `rgba(0, 230, 138, ${glowIntensity})`);
      grad.addColorStop(0.5, `rgba(0, 184, 255, ${glowIntensity * 0.3})`);
      grad.addColorStop(1, "rgba(0, 230, 138, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // ---- HEAD ----
      const headY = cy - 30 + Math.sin(t * 0.8) * 3;
      const headRadiusX = 52;
      const headRadiusY = 62;

      // Head glow
      ctx.save();
      ctx.shadowColor = "rgba(0, 230, 138, 0.5)";
      ctx.shadowBlur = 20 + amplitude * 20;

      // Head outline
      ctx.beginPath();
      ctx.ellipse(cx, headY, headRadiusX, headRadiusY, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(0, 230, 138, ${0.6 + amplitude * 0.3})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Head fill
      ctx.fillStyle = `rgba(0, 40, 30, 0.3)`;
      ctx.fill();
      ctx.restore();

      // ---- EYES ----
      const eyeY = headY - 10;
      const eyeSpacing = 20;
      const blinkPhase = Math.sin(t * 0.3);
      const eyeOpen = blinkPhase > -0.95 ? 1 : 0.1; // Blink

      for (const side of [-1, 1]) {
        const ex = cx + side * eyeSpacing;

        // Eye socket
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 8, 5 * eyeOpen, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(0, 230, 138, 0.8)";
        ctx.fill();

        // Pupil
        if (eyeOpen > 0.5) {
          // Slight eye tracking
          const lookX = state === "listening" ? Math.sin(t) * 2 : 0;
          ctx.beginPath();
          ctx.arc(ex + lookX, eyeY, 3, 0, Math.PI * 2);
          ctx.fillStyle = "#003322";
          ctx.fill();

          // Eye highlight
          ctx.beginPath();
          ctx.arc(ex + lookX + 1, eyeY - 1, 1, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
          ctx.fill();
        }
      }

      // ---- EYEBROWS ----
      const browLift = state === "listening" ? 3 : state === "thinking" ? -2 : 0;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * 12, eyeY - 14 - browLift);
        ctx.quadraticCurveTo(
          cx + side * 22,
          eyeY - 18 - browLift,
          cx + side * 30,
          eyeY - 12 - browLift
        );
        ctx.strokeStyle = "rgba(0, 230, 138, 0.6)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // ---- NOSE ----
      ctx.beginPath();
      ctx.moveTo(cx, eyeY + 4);
      ctx.lineTo(cx - 4, eyeY + 18);
      ctx.lineTo(cx + 4, eyeY + 18);
      ctx.strokeStyle = "rgba(0, 230, 138, 0.3)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // ---- MOUTH ----
      const mouthY = headY + 25;
      const mouthOpen = state === "speaking" ? amplitude * 12 + 2 : 1;
      const mouthWidth = 18 + (state === "speaking" ? amplitude * 6 : 0);

      ctx.beginPath();
      ctx.ellipse(cx, mouthY, mouthWidth, mouthOpen, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0, 180, 120, ${0.4 + amplitude * 0.5})`;
      ctx.fill();
      ctx.strokeStyle = "rgba(0, 230, 138, 0.7)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // ---- NECK ----
      ctx.beginPath();
      ctx.moveTo(cx - 12, headY + headRadiusY - 10);
      ctx.lineTo(cx - 18, headY + headRadiusY + 30);
      ctx.moveTo(cx + 12, headY + headRadiusY - 10);
      ctx.lineTo(cx + 18, headY + headRadiusY + 30);
      ctx.strokeStyle = "rgba(0, 230, 138, 0.25)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // ---- SHOULDERS ----
      const shoulderY = headY + headRadiusY + 30;
      ctx.beginPath();
      ctx.moveTo(cx - 18, shoulderY);
      ctx.quadraticCurveTo(cx - 60, shoulderY + 5, cx - 80, shoulderY + 40);
      ctx.moveTo(cx + 18, shoulderY);
      ctx.quadraticCurveTo(cx + 60, shoulderY + 5, cx + 80, shoulderY + 40);
      ctx.strokeStyle = "rgba(0, 230, 138, 0.2)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Shoulder fill
      ctx.beginPath();
      ctx.moveTo(cx - 18, shoulderY);
      ctx.quadraticCurveTo(cx - 60, shoulderY + 5, cx - 80, shoulderY + 40);
      ctx.lineTo(cx - 80, shoulderY + 80);
      ctx.lineTo(cx + 80, shoulderY + 80);
      ctx.lineTo(cx + 80, shoulderY + 40);
      ctx.quadraticCurveTo(cx + 60, shoulderY + 5, cx + 18, shoulderY);
      ctx.closePath();
      ctx.fillStyle = "rgba(0, 40, 30, 0.15)";
      ctx.fill();

      // ---- STAR & CRESCENT (on chest) ----
      const emblemY = shoulderY + 35;
      ctx.save();
      ctx.strokeStyle = "rgba(0, 230, 138, 0.4)";
      ctx.lineWidth = 1;

      // Crescent
      ctx.beginPath();
      ctx.arc(cx - 3, emblemY, 10, 0.3, Math.PI * 2 - 0.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 2, emblemY, 8, 0.3, Math.PI * 2 - 0.3);
      ctx.strokeStyle = "rgba(2, 10, 20, 0.8)";
      ctx.lineWidth = 3;
      ctx.stroke();

      // Star
      drawStar(ctx, cx + 12, emblemY - 2, 4, 5);
      ctx.restore();

      // ---- CIRCUIT PATTERN on torso ----
      ctx.save();
      ctx.strokeStyle = "rgba(0, 230, 138, 0.08)";
      ctx.lineWidth = 0.5;
      for (let i = 0; i < 6; i++) {
        const ly = shoulderY + 15 + i * 10;
        ctx.beginPath();
        ctx.moveTo(cx - 50 + i * 5, ly);
        ctx.lineTo(cx - 30 + i * 3, ly + 5);
        ctx.lineTo(cx + 30 - i * 3, ly + 5);
        ctx.lineTo(cx + 50 - i * 5, ly);
        ctx.stroke();
      }
      ctx.restore();

      // ---- DATA STREAM (when thinking) ----
      if (state === "thinking") {
        ctx.save();
        ctx.font = "10px monospace";
        ctx.fillStyle = "rgba(0, 230, 138, 0.3)";
        for (let i = 0; i < 8; i++) {
          const x = cx - 80 + Math.random() * 160;
          const y = 20 + Math.random() * (h - 40);
          const chars = ["0", "1", "٫", "۰", "۱", "✦", "◈"];
          ctx.fillText(
            chars[Math.floor(Math.random() * chars.length)],
            x,
            y
          );
        }
        ctx.restore();
      }

      // ---- HOLOGRAM FLICKER ----
      if (Math.random() > 0.97) {
        ctx.fillStyle = `rgba(0, 230, 138, ${0.02 + Math.random() * 0.03})`;
        ctx.fillRect(0, 0, w, h);
      }
    },
    [amplitude, state]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const animate = () => {
      timeRef.current += 0.016;
      draw(ctx, canvas.width, canvas.height, timeRef.current);
      frameRef.current = requestAnimationFrame(animate);
    };

    animate();
    return () => cancelAnimationFrame(frameRef.current);
  }, [draw]);

  return (
    <canvas
      ref={canvasRef}
      width={320}
      height={360}
      className="relative z-10"
      style={{ imageRendering: "auto" }}
    />
  );
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  points: number
) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const radius = i % 2 === 0 ? r : r * 0.4;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = "rgba(0, 230, 138, 0.5)";
  ctx.fill();
}
