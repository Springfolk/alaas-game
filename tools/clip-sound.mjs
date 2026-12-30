// The trailer with sound, from the shots `node tools/clip.mjs trailer` left in .cache/clips/shots and the game's own
// recordings: gains and the indoor muffling follow src/audio/audio.js. ffmpeg only; nothing is played.
// node tools/clip-sound.mjs [--tall] [--sound] → .cache/clips/trailer[-tall]-sound.mp4 (1080p, 50 fps, AAC);
// `--tall`: from the upright shots (`clip.mjs trailer --tall`); `--sound`: the .wav alone
import { execFileSync } from 'node:child_process';

const CLIPS = new URL('../.cache/clips/', import.meta.url).pathname, AUDIO = new URL('../public/audio/', import.meta.url).pathname;
const TALL = process.argv.includes('--tall') ? '-tall' : '';
const SHOTS = [['meadow3', 3.2], ['hearth', 3.2], ['choron', 3.2], ['readShort', 6.4], ['shore', 4.6]], FADE = 0.6;
const starts = []; let end = 0;
for (const [, d] of SHOTS) { starts.push(end ? end - FADE : 0); end = starts.at(-1) + d; }
const [, IN, , OUT, SHORE] = starts; // into the urasa, out to the yard, at the lake
const ff = (...a) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { stdio: 'inherit' });

// name, gain, start in the clip (s), and: from (s into the recording), len, pan −1…1, lp (Hz), fx (ffmpeg filters), fade in / out (s)
const OUTSIDE = [
  ['breeze', 0.34, 0], ['insects', 0.26, 0], ['birch', 0.13, 0], ['wind-larch', 0.09, 0], ['birds', 0.42, 0, { from: 8 }],
  ['lark', 0.3, 0.2, { len: 6, pan: 0.45, fo: 2 }],
  ['horse', 0.2, 10.5, { pan: -0.55, lp: 3800 }],
  ['thrush', 0.2, OUT + 0.3, { len: 5, pan: 0.6, lp: 6000, fo: 1 }],
  ['lake', 1.5, SHORE, { fi: FADE }],
  ['cuckoo', 0.22, SHORE + 0.7, { len: 4, pan: -0.4, lp: 4500, fo: 1 }],
];
// (both recordings are mostly rumble under 200 Hz: cut, so that the crackle carries on small speakers too)
const INDOORS = { len: OUT + FADE - IN, fi: FADE, fo: FADE };
const HOUSE = [
  ['fire', 3, IN, { ...INDOORS, from: 9, fx: 'highpass=f=200,highpass=f=160,acompressor=threshold=0.03:ratio=3:attack=0.5:release=60:makeup=2.6' }],
  ['room', 1.6, IN, { ...INDOORS, fx: 'highpass=f=180' }],
];
const slice = 0.5; // steps-grass: ten steps of 0.5 s
const NEAR = [
  ...[[0.13, 2, -0.12], [0.59, 7, 0.12], [1.05, 4, -0.12]].map(([t, i, pan]) => ['steps-grass', 0.5, OUT + t, { from: i * slice, len: slice, pan, lp: 7000 }]),
  ['discover', 0.5, OUT + 2], ['page', 0.8, OUT + 4.6],
];

const ins = [], g = [];
const bus = (list, out) => {
  const names = list.map(([name, gain, at, o = {}]) => {
    const n = ins.length / 6, len = Math.min(o.len ?? 99, end - at), p = o.pan ?? 0, l = Math.cos((p + 1) * Math.PI / 4) * Math.SQRT2, r = Math.sin((p + 1) * Math.PI / 4) * Math.SQRT2;
    ins.push('-stream_loop', o.len || ['horse', 'discover', 'page'].includes(name) ? '0' : '-1', '-ss', String(o.from ?? 0), '-i', `${AUDIO}${name}.ogg`);
    g.push(`[${n}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${len},asetpts=PTS-STARTPTS,volume=${gain}`
      + (o.fx ? `,${o.fx}` : '') + (o.lp ? `,lowpass=f=${o.lp}` : '') + (p ? `,pan=stereo|c0=${l}*c0|c1=${r}*c1` : '')
      + (o.fi ? `,afade=t=in:d=${o.fi}:curve=qsin` : '') + (o.fo ? `,afade=t=out:st=${len - o.fo}:d=${o.fo}:curve=qsin` : '')
      + `,adelay=${Math.round(at * 1000)}:all=1,apad=whole_dur=${end}[s${n}]`);
    return `[s${n}]`;
  });
  g.push(`${names.join('')}amix=inputs=${names.length}:normalize=0:duration=longest,atrim=0:${end}[${out}]`);
};
bus(OUTSIDE, 'world'); bus(HOUSE, 'house'); bus(NEAR, 'near');
// 0 outside, 1 in the house, moving with the picture's cross-fades
const k = `(clip((t-${IN})/${FADE},0,1)-clip((t-${OUT})/${FADE},0,1))`;
g.push('[world]asetnsamples=128,asplit[w1][w2]',
  `[w1]volume='cos(${k}*PI/2)':eval=frame[open]`,
  `[w2]lowpass=f=650,lowpass=f=1400:p=1,volume='0.45*sin(${k}*PI/2)':eval=frame[muffled]`,
  '[house]aecho=1:0.9:11|17|29:0.22|0.16|0.1[hearth]', // the walls of the urasa, a few metres off
  `[open][muffled][hearth][near]amix=inputs=4:normalize=0,volume=${process.env.GAIN || 2.6},afade=t=in:d=0.35,afade=t=out:st=${end - 1}:d=1,alimiter=limit=0.8:level=0:attack=5:release=120,aresample=48000,atrim=0:${end}[a]`);
const wav = `${CLIPS}trailer-sound.wav`;
ff(...ins, '-filter_complex', g.join(';'), '-map', '[a]', '-c:a', 'pcm_s24le', wav);

if (!process.argv.includes('--sound')) {
  let v = '', last = '0:v';
  for (let i = 1; i < SHOTS.length; i++) { v += `[${last}][${i}:v]xfade=transition=fade:duration=${FADE}:offset=${starts[i].toFixed(3)}[x${i}];`; last = `x${i}`; }
  ff(...SHOTS.flatMap(([s]) => ['-framerate', '50', '-i', `${CLIPS}shots/${s}${TALL}/f%05d.jpg`]), '-i', wav,
    '-filter_complex', `${v}[${last}]scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p[o]`, '-map', '[o]', '-map', `${SHOTS.length}:a`,
    '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', `${CLIPS}trailer${TALL}-sound.mp4`);
}
