// ═══════════════════════════════════════════════════════════════════
// VISEME ENGINE — Text-to-Mouth-Shape Mapping
// Maps phonemes to visual mouth positions for realistic lip sync
// Completely self-contained — no external APIs needed
// ═══════════════════════════════════════════════════════════════════

export type Viseme =
  | "rest"     // Mouth closed, neutral
  | "AA"       // Open wide: "father", "hot"  
  | "AE"       // Wide open: "cat", "bat"
  | "AH"       // Mid open: "but", "up"
  | "AO"       // Round open: "all", "caught"
  | "EH"       // Mid spread: "bed", "said"
  | "ER"       // Slight open, rounded: "bird", "her"
  | "EY"       // Spread smile: "say", "day"
  | "IH"       // Small spread: "bit", "sit"
  | "IY"       // Narrow spread: "see", "me"
  | "OW"       // Round: "go", "so"
  | "UW"       // Tight round: "too", "do"
  | "MBP"      // Lips together: "map", "bat", "pan"
  | "FV"       // Lower lip under teeth: "fan", "van"
  | "TH"       // Tongue between teeth: "the", "think"
  | "LN"       // Tongue up: "let", "net"
  | "SZ"       // Teeth nearly closed: "sun", "zoo"
  | "ShCh"     // Lips pushed forward: "she", "chin"
  | "WR"       // Tight round pucker: "win", "run"
  | "KG"       // Back tongue raised: "king", "go"

// Mouth shape parameters for each viseme
export interface MouthShape {
  openness: number;     // 0-1, how open the jaw is
  width: number;        // 0-1, how wide/spread the lips are (0.5 = neutral)
  roundness: number;    // 0-1, how round/pursed the lips are
  upperLipRaise: number; // 0-1, upper lip movement
  lowerLipDrop: number;  // 0-1, lower lip drop
  tongueVisible: boolean;
  teethVisible: boolean;
}

export const VISEME_SHAPES: Record<Viseme, MouthShape> = {
  rest:  { openness: 0.0,  width: 0.5,  roundness: 0.0, upperLipRaise: 0.0, lowerLipDrop: 0.0, tongueVisible: false, teethVisible: false },
  AA:    { openness: 0.9,  width: 0.6,  roundness: 0.2, upperLipRaise: 0.3, lowerLipDrop: 0.9, tongueVisible: true,  teethVisible: true },
  AE:    { openness: 0.75, width: 0.7,  roundness: 0.1, upperLipRaise: 0.3, lowerLipDrop: 0.7, tongueVisible: true,  teethVisible: true },
  AH:    { openness: 0.6,  width: 0.55, roundness: 0.15,upperLipRaise: 0.2, lowerLipDrop: 0.5, tongueVisible: false, teethVisible: true },
  AO:    { openness: 0.7,  width: 0.4,  roundness: 0.5, upperLipRaise: 0.2, lowerLipDrop: 0.6, tongueVisible: false, teethVisible: true },
  EH:    { openness: 0.45, width: 0.6,  roundness: 0.1, upperLipRaise: 0.15,lowerLipDrop: 0.4, tongueVisible: false, teethVisible: true },
  ER:    { openness: 0.3,  width: 0.45, roundness: 0.35,upperLipRaise: 0.1, lowerLipDrop: 0.25,tongueVisible: false, teethVisible: false },
  EY:    { openness: 0.35, width: 0.7,  roundness: 0.05,upperLipRaise: 0.2, lowerLipDrop: 0.3, tongueVisible: false, teethVisible: true },
  IH:    { openness: 0.25, width: 0.6,  roundness: 0.05,upperLipRaise: 0.1, lowerLipDrop: 0.2, tongueVisible: false, teethVisible: true },
  IY:    { openness: 0.15, width: 0.75, roundness: 0.0, upperLipRaise: 0.15,lowerLipDrop: 0.1, tongueVisible: false, teethVisible: true },
  OW:    { openness: 0.5,  width: 0.3,  roundness: 0.7, upperLipRaise: 0.15,lowerLipDrop: 0.4, tongueVisible: false, teethVisible: false },
  UW:    { openness: 0.3,  width: 0.2,  roundness: 0.9, upperLipRaise: 0.1, lowerLipDrop: 0.2, tongueVisible: false, teethVisible: false },
  MBP:   { openness: 0.0,  width: 0.45, roundness: 0.2, upperLipRaise: 0.0, lowerLipDrop: 0.0, tongueVisible: false, teethVisible: false },
  FV:    { openness: 0.08, width: 0.5,  roundness: 0.1, upperLipRaise: 0.05,lowerLipDrop: 0.05,tongueVisible: false, teethVisible: true },
  TH:    { openness: 0.12, width: 0.5,  roundness: 0.0, upperLipRaise: 0.05,lowerLipDrop: 0.1, tongueVisible: true,  teethVisible: true },
  LN:    { openness: 0.2,  width: 0.55, roundness: 0.05,upperLipRaise: 0.1, lowerLipDrop: 0.15,tongueVisible: true,  teethVisible: true },
  SZ:    { openness: 0.08, width: 0.55, roundness: 0.0, upperLipRaise: 0.05,lowerLipDrop: 0.05,tongueVisible: false, teethVisible: true },
  ShCh:  { openness: 0.15, width: 0.35, roundness: 0.5, upperLipRaise: 0.1, lowerLipDrop: 0.1, tongueVisible: false, teethVisible: true },
  WR:    { openness: 0.2,  width: 0.2,  roundness: 0.85,upperLipRaise: 0.05,lowerLipDrop: 0.15,tongueVisible: false, teethVisible: false },
  KG:    { openness: 0.4,  width: 0.5,  roundness: 0.15,upperLipRaise: 0.15,lowerLipDrop: 0.3, tongueVisible: false, teethVisible: true },
};

// Letter/digraph → Viseme mapping for English
const LETTER_TO_VISEME: Record<string, Viseme> = {
  // Vowels
  a: "AE", e: "EH", i: "IH", o: "OW", u: "AH",
  // Common digraphs
  th: "TH", sh: "ShCh", ch: "ShCh",
  ee: "IY", ea: "IY", oo: "UW", ou: "AO", ow: "OW",
  ai: "EY", ay: "EY", ei: "EY", ey: "EY",
  oa: "OW", oe: "OW",
  au: "AO", aw: "AO",
  er: "ER", ir: "ER", ur: "ER", or: "AO",
  ar: "AA",
  // Consonants
  m: "MBP", b: "MBP", p: "MBP",
  f: "FV", v: "FV",
  t: "LN", d: "LN", n: "LN", l: "LN",
  s: "SZ", z: "SZ", c: "SZ",
  w: "WR", r: "WR",
  k: "KG", g: "KG", q: "KG", x: "KG",
  j: "ShCh",
  h: "AH",
  y: "IY",
};

export interface VisemeFrame {
  viseme: Viseme;
  shape: MouthShape;
  duration: number; // ms
  time: number;     // ms offset from start
}

/**
 * Convert text to a sequence of viseme frames with timing
 * Average speaking rate: ~150 words/min → ~100ms per phoneme
 */
export function textToVisemes(text: string): VisemeFrame[] {
  const frames: VisemeFrame[] = [];
  const words = text.toLowerCase().replace(/[^a-z\s']/g, "").split(/\s+/);
  let time = 0;

  // Short pause at start
  frames.push({ viseme: "rest", shape: VISEME_SHAPES.rest, duration: 80, time });
  time += 80;

  for (let wi = 0; wi < words.length; wi++) {
    const word = words[wi];
    if (!word) continue;

    let ci = 0;
    while (ci < word.length) {
      // Try digraph first
      const digraph = word.slice(ci, ci + 2);
      let viseme: Viseme;
      let advance: number;

      if (ci + 1 < word.length && LETTER_TO_VISEME[digraph]) {
        viseme = LETTER_TO_VISEME[digraph];
        advance = 2;
      } else {
        const letter = word[ci];
        viseme = LETTER_TO_VISEME[letter] || "AH";
        advance = 1;
      }

      // Vary duration slightly for naturalism
      const baseDuration = isVowel(word[ci]) ? 95 : 70;
      const duration = baseDuration + Math.random() * 30 - 15;

      frames.push({
        viseme,
        shape: VISEME_SHAPES[viseme],
        duration,
        time,
      });
      time += duration;
      ci += advance;
    }

    // Word gap
    const gap = 50 + Math.random() * 40;
    frames.push({ viseme: "rest", shape: VISEME_SHAPES.rest, duration: gap, time });
    time += gap;

    // Occasional longer pause (comma/period feel)
    if (wi > 0 && wi % 6 === 0) {
      const pause = 100 + Math.random() * 80;
      frames.push({ viseme: "rest", shape: VISEME_SHAPES.rest, duration: pause, time });
      time += pause;
    }
  }

  // Rest at end
  frames.push({ viseme: "rest", shape: VISEME_SHAPES.rest, duration: 200, time });
  return frames;
}

function isVowel(c: string): boolean {
  return "aeiou".includes(c);
}

/**
 * Interpolate between two mouth shapes for smooth transitions
 */
export function lerpMouthShape(a: MouthShape, b: MouthShape, t: number): MouthShape {
  const s = Math.max(0, Math.min(1, t));
  return {
    openness: a.openness + (b.openness - a.openness) * s,
    width: a.width + (b.width - a.width) * s,
    roundness: a.roundness + (b.roundness - a.roundness) * s,
    upperLipRaise: a.upperLipRaise + (b.upperLipRaise - a.upperLipRaise) * s,
    lowerLipDrop: a.lowerLipDrop + (b.lowerLipDrop - a.lowerLipDrop) * s,
    tongueVisible: s < 0.5 ? a.tongueVisible : b.tongueVisible,
    teethVisible: s < 0.5 ? a.teethVisible : b.teethVisible,
  };
}

/**
 * Get the current mouth shape from viseme frames at a given timestamp
 * with smooth interpolation between frames
 */
export function getMouthShapeAtTime(frames: VisemeFrame[], elapsed: number): MouthShape {
  if (frames.length === 0) return VISEME_SHAPES.rest;

  // Find current and next frame
  let current = frames[0];
  let next: VisemeFrame | null = null;

  for (let i = 0; i < frames.length; i++) {
    if (frames[i].time <= elapsed) {
      current = frames[i];
      next = frames[i + 1] || null;
    } else {
      break;
    }
  }

  if (!next) return current.shape;

  // Interpolation factor within current frame
  const frameProgress = (elapsed - current.time) / current.duration;
  // Ease in-out for smooth transition
  const eased = frameProgress < 0.5
    ? 2 * frameProgress * frameProgress
    : 1 - Math.pow(-2 * frameProgress + 2, 2) / 2;

  // Blend more near the end of the frame
  if (frameProgress > 0.7) {
    const blendT = (frameProgress - 0.7) / 0.3;
    return lerpMouthShape(current.shape, next.shape, blendT * eased);
  }

  return current.shape;
}
