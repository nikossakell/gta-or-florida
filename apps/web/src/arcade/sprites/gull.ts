/**
 * Croc Hop's seagull, 15×9, facing left (towards Skeeter), wings up and wings down.
 * Pure data: palette keys per pixel, '.' is transparent.
 */
export const GULL_PAL: Readonly<Record<string, string>> = {
  k: '#140F2B',
  w: '#FFF1D6',
  g: '#9A8FB5',
  G: '#6E6390',
  o: '#FF8A3D',
  e: '#0B0816',
};

export const GULL_FRAMES: readonly (readonly string[])[] = [
  [
    '.....k.....k...',
    '....kgk...kgk..',
    '.....kgk.kgGk..',
    '......kwkwGk...',
    'ookkkkwwwwwkkk.',
    '.kkewwwwwwwwwgk',
    '...kkwwwwwwkkk.',
    '.....kkkkkk....',
    '...............',
  ],
  [
    '...............',
    '...............',
    '...kkk.........',
    'ookewwkkkkkkkk.',
    '.kkwwwwwwwwwwgk',
    '...kkwwgggGkkk.',
    '.....kkgggGk...',
    '......kgGGk....',
    '.......kkk.....',
  ],
];
