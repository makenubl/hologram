// ═══════════════════════════════════════════════════════════════════
// FACIAL EXPRESSION ENGINE
// Manages all non-lip facial movements: eyes, brows, head, breathing
// ═══════════════════════════════════════════════════════════════════

export type Emotion = "neutral" | "happy" | "concerned" | "thinking" | "surprised" | "speaking";

export interface FaceState {
  // Eyes
  leftEyeOpen: number;      // 0 = closed, 1 = fully open
  rightEyeOpen: number;
  pupilX: number;            // -1 to 1 (left to right)
  pupilY: number;            // -1 to 1 (up to down)
  pupilDilation: number;     // 0.5 to 1.5

  // Eyebrows
  leftBrowHeight: number;    // -1 to 1 (furrowed to raised)
  rightBrowHeight: number;
  browSqueeze: number;       // 0 to 1 (furrowing)

  // Head
  headTiltX: number;         // -1 to 1 (left-right tilt)
  headTiltY: number;         // -1 to 1 (up-down nod)
  headTurn: number;          // -1 to 1 (turning)

  // Cheeks / Emotion
  smileAmount: number;       // 0 to 1
  cheekRaise: number;        // 0 to 1
  nostrilFlare: number;      // 0 to 1

  // Breathing
  breathPhase: number;       // 0 to 2PI, drives subtle chest/shoulder movement
}

const DEFAULT_FACE: FaceState = {
  leftEyeOpen: 1,
  rightEyeOpen: 1,
  pupilX: 0,
  pupilY: 0,
  pupilDilation: 1,
  leftBrowHeight: 0,
  rightBrowHeight: 0,
  browSqueeze: 0,
  headTiltX: 0,
  headTiltY: 0,
  headTurn: 0,
  smileAmount: 0.05,
  cheekRaise: 0,
  nostrilFlare: 0,
  breathPhase: 0,
};

// Emotion presets — blended with the default
const EMOTION_TARGETS: Record<Emotion, Partial<FaceState>> = {
  neutral: {
    smileAmount: 0.05,
    leftBrowHeight: 0,
    rightBrowHeight: 0,
    browSqueeze: 0,
    cheekRaise: 0,
  },
  happy: {
    smileAmount: 0.6,
    cheekRaise: 0.4,
    leftBrowHeight: 0.15,
    rightBrowHeight: 0.15,
    leftEyeOpen: 0.85,
    rightEyeOpen: 0.85,
  },
  concerned: {
    smileAmount: 0,
    browSqueeze: 0.3,
    leftBrowHeight: 0.3,
    rightBrowHeight: 0.1,
    headTiltX: -0.05,
  },
  thinking: {
    smileAmount: 0,
    leftBrowHeight: 0.2,
    rightBrowHeight: -0.1,
    browSqueeze: 0.15,
    pupilX: 0.3,
    pupilY: -0.3,
    headTiltX: 0.05,
    headTiltY: -0.05,
  },
  surprised: {
    smileAmount: 0.1,
    leftBrowHeight: 0.6,
    rightBrowHeight: 0.6,
    leftEyeOpen: 1.2,
    rightEyeOpen: 1.2,
    pupilDilation: 1.3,
  },
  speaking: {
    smileAmount: 0.15,
    leftBrowHeight: 0.1,
    rightBrowHeight: 0.1,
    cheekRaise: 0.1,
    nostrilFlare: 0.1,
  },
};

export class ExpressionEngine {
  private state: FaceState;
  private targetEmotion: Emotion = "neutral";
  private blinkTimer = 0;
  private nextBlinkAt = 2000 + Math.random() * 3000;
  private blinkDuration = 150;
  private isBlinking = false;
  private blinkProgress = 0;
  private microMovementPhase = 0;
  private sacccadeTimer = 0;
  private saccadeTarget = { x: 0, y: 0 };
  private gazeLerpSpeed = 3;

  constructor() {
    this.state = { ...DEFAULT_FACE };
  }

  setEmotion(emotion: Emotion) {
    this.targetEmotion = emotion;
  }

  getState(): FaceState {
    return { ...this.state };
  }

  /**
   * Update all facial parameters. Call once per frame.
   * @param dt delta time in seconds
   */
  update(dt: number) {
    const dtMs = dt * 1000;

    // ── Breathing ──
    this.state.breathPhase += dt * 1.2; // ~0.6 Hz breathing rate
    if (this.state.breathPhase > Math.PI * 2) this.state.breathPhase -= Math.PI * 2;

    // ── Blinking ──
    this.blinkTimer += dtMs;
    if (!this.isBlinking && this.blinkTimer >= this.nextBlinkAt) {
      this.isBlinking = true;
      this.blinkProgress = 0;
      this.blinkTimer = 0;
      // Randomize next blink (2-5 seconds, sometimes double-blink)
      this.nextBlinkAt = 2000 + Math.random() * 3000;
      this.blinkDuration = 120 + Math.random() * 60;
    }

    if (this.isBlinking) {
      this.blinkProgress += dtMs / this.blinkDuration;
      if (this.blinkProgress >= 1) {
        this.isBlinking = false;
        this.blinkProgress = 0;
        // 20% chance of double blink
        if (Math.random() < 0.2) {
          this.nextBlinkAt = 150;
        }
      }
    }

    // Blink shape (smooth close-open)
    const blinkValue = this.isBlinking
      ? 1 - Math.sin(this.blinkProgress * Math.PI)
      : 1;

    // ── Micro-movements (idle sway) ──
    this.microMovementPhase += dt;
    const microX = Math.sin(this.microMovementPhase * 0.7) * 0.015 +
                   Math.sin(this.microMovementPhase * 1.3) * 0.008;
    const microY = Math.cos(this.microMovementPhase * 0.5) * 0.01 +
                   Math.sin(this.microMovementPhase * 0.9) * 0.006;
    const microTurn = Math.sin(this.microMovementPhase * 0.4) * 0.02;

    // ── Saccades (quick eye movements) ──
    this.sacccadeTimer += dtMs;
    if (this.sacccadeTimer > 800 + Math.random() * 2000) {
      this.sacccadeTimer = 0;
      this.saccadeTarget = {
        x: (Math.random() - 0.5) * 0.4,
        y: (Math.random() - 0.5) * 0.25,
      };
    }

    // ── Blend toward target emotion ──
    const emotionTarget = EMOTION_TARGETS[this.targetEmotion];
    const lerpRate = dt * 2.5; // Smooth blend speed

    // Apply emotion targets with lerp
    for (const key of Object.keys(emotionTarget) as (keyof FaceState)[]) {
      const target = emotionTarget[key] as number;
      if (target !== undefined && typeof this.state[key] === "number") {
        (this.state[key] as number) += (target - (this.state[key] as number)) * lerpRate;
      }
    }

    // ── Apply blink ──
    this.state.leftEyeOpen *= blinkValue;
    this.state.rightEyeOpen *= blinkValue;

    // ── Apply micro-movements ──
    this.state.headTiltX += microX;
    this.state.headTiltY += microY;
    this.state.headTurn += microTurn;

    // ── Gaze / pupil tracking ──
    const emotionPupilX = (emotionTarget.pupilX ?? 0);
    const emotionPupilY = (emotionTarget.pupilY ?? 0);
    const targetPupilX = emotionPupilX + this.saccadeTarget.x;
    const targetPupilY = emotionPupilY + this.saccadeTarget.y;
    this.state.pupilX += (targetPupilX - this.state.pupilX) * dt * this.gazeLerpSpeed;
    this.state.pupilY += (targetPupilY - this.state.pupilY) * dt * this.gazeLerpSpeed;

    // ── Breathing effect on nostrils ──
    this.state.nostrilFlare = 0.02 + Math.sin(this.state.breathPhase) * 0.02;
    if (this.targetEmotion === "speaking") {
      this.state.nostrilFlare += 0.05;
    }
  }
}
