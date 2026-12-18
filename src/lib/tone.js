const TONES = [
  ['#2a24e4', '#ffffff'],
  ['#ffc629', '#100e33'],
  ['#ff7a59', '#100e33'],
  ['#63dfb2', '#100e33'],
  ['#9ccbff', '#100e33'],
  ['#ffb1dc', '#100e33'],
];

/** Gives each app a color of its own that stays the same everywhere. */
export function toneOf(name) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  const [tone, onTone] = TONES[hash % TONES.length];
  return { '--tone': tone, '--on-tone': onTone };
}
