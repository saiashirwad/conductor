// Each section has a playable register, stereo position and orchestral balance.
const familyGain = [0.84, 0.58, 0.52] as const;
const sectionsPerFamily = 4;
export const familyOf = (i: number) => Math.floor(i / sectionsPerFamily);
export const sections = (
  [
    { name: "Violins", low: 55, high: 86, pan: -0.46, role: "Chord", level: 0.9 },
    { name: "Violas", low: 48, high: 79, pan: -0.22, role: "Inner", level: 0.66 },
    { name: "Cellos", low: 36, high: 72, pan: 0.24, role: "Chord", level: 0.67 },
    { name: "Basses", low: 28, high: 55, pan: 0.37, role: "Bass", level: 0.44 },
    { name: "Flute", low: 60, high: 91, pan: -0.18, role: "Top", level: 0.63 },
    { name: "Oboe", low: 58, high: 84, pan: 0.09, role: "Top", level: 0.46 },
    { name: "Clarinet", low: 50, high: 84, pan: -0.09, role: "Inner", level: 0.72 },
    { name: "Bassoon", low: 34, high: 72, pan: 0.21, role: "Bass", level: 0.55 },
    { name: "Horn", low: 38, high: 64, pan: -0.31, role: "Inner", level: 0.76 },
    { name: "Trumpet", low: 55, high: 81, pan: 0.13, role: "Top", level: 0.29 },
    { name: "Trombone", low: 35, high: 65, pan: 0.29, role: "Chord", level: 0.39 },
    { name: "Tuba", low: 29, high: 58, pan: 0.08, role: "Bass", level: 0.43 },
  ] as const
).map(({ level, ...section }, i) => ({ ...section, gain: level * familyGain[familyOf(i)] }));
type Role = (typeof sections)[number]["role"];
export function plays(role: Role, hz: number, low: number, high: number, count: number) {
  if (role === "Top") return hz === high;
  if (role === "Bass") return hz === low;
  if (role === "Inner" && count > 2) return hz > low && hz < high;
  return true;
}

// Octave-fold at the instrument's limits without changing pitch class.
export function register(note: number, i: number) {
  const { low, high } = sections[i];
  if (note < low) return note + 12 * Math.ceil((low - note) / 12);
  if (note > high) return note - 12 * Math.ceil((note - high) / 12);
  return note;
}
