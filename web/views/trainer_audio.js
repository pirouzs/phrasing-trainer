// The phrasing trainer's beat (D-066, D-067): short sounds made with Web Audio and scheduled a little ahead of
// time, so the beat stays steady while the page redraws. Nothing is loaded or recorded. Beat 0 is count 1 of the
// first phrase; the count-in has negative beats. The page reads the same audio clock (beatNow) to draw the counts.
// Each beat's sound differs in kind, not only in loudness: a crash on a new phrase, a woodblock-like tone on
// count 1 of an eight, soft ticks between (2 and 4 a little stronger), an optional low tone on each move start.

const LOOKAHEAD_SECONDS = 0.12;
const TICK_MS = 25;
const START_DELAY_SECONDS = 0.15;
const MASTER_GAIN = 0.3;

// Each sound is a list of layers: a tone (`wave`, `freq`) or a burst of noise (`noise`, through a high-pass filter).
export const SOUNDS = {
  phrase: [
    { noise: true, cutoff: 5000, gain: 0.55, dur: 0.7 },
    { wave: "sine", freq: 110, gain: 0.9, dur: 0.35 },
    { wave: "square", freq: 1760, gain: 0.35, dur: 0.08 },
  ],
  eight: [{ wave: "sine", freq: 1046, gain: 0.9, dur: 0.07 }, { wave: "triangle", freq: 523, gain: 0.6, dur: 0.09 }],
  backbeat: [{ wave: "triangle", freq: 2200, gain: 0.3, dur: 0.03 }],
  beat: [{ wave: "triangle", freq: 2200, gain: 0.18, dur: 0.025 }],
  countIn: [{ wave: "sine", freq: 1500, gain: 0.5, dur: 0.05 }],
  moveStart: [{ wave: "triangle", freq: 196, gain: 0.8, dur: 0.14 }],
};

function noiseBuffer(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function layer(ctx, noise, part, at) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(part.gain * MASTER_GAIN, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + part.dur);
  let source;
  if (part.noise) {
    source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = part.cutoff;
    source.connect(filter).connect(gain);
  } else {
    source = ctx.createOscillator();
    source.type = part.wave;
    source.frequency.value = part.freq;
    source.connect(gain);
  }
  gain.connect(ctx.destination);
  source.start(at);
  source.stop(at + part.dur + 0.02);
}

// A running beat: `soundsFor(beat)` names the sounds of each beat (keys of SOUNDS); `onError` hears a refused
// start of the sound. Returns beatNow() (a fractional beat on the audio clock, allowing for the speaker delay) and
// stop(). Beats whose time has passed (a hidden tab slows the timer) are skipped, not played late in a bunch.
export function startMetronome({ bpm, countIn, soundsFor, onError, onState = () => {}, endBeat = Infinity }) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) throw new Error("this browser cannot make sound (no Web Audio)");
  if (navigator.audioSession) {
    try {
      navigator.audioSession.type = "playback";  // iPhone: play like music, also with the silent switch on
    } catch (error) {
      onError(error);
    }
  }
  const ctx = new AudioCtx();
  if (ctx.state === "suspended") ctx.resume().catch(onError);
  ctx.onstatechange = () => onState(ctx.state);  // a call, Siri or a locked screen pauses ("interrupted") the sound
  const noise = noiseBuffer(ctx);
  let secondsPerBeat = 60 / bpm;
  let zero = ctx.currentTime + START_DELAY_SECONDS + countIn * secondsPerBeat;  // the time of beat 0
  let nextBeat = -countIn;
  const timeOf = (beat) => zero + beat * secondsPerBeat;
  const schedule = () => {
    while (nextBeat < endBeat && timeOf(nextBeat) < ctx.currentTime + LOOKAHEAD_SECONDS) {  // nothing after a song
      if (timeOf(nextBeat) >= ctx.currentTime) {
        for (const name of soundsFor(nextBeat)) {
          for (const part of SOUNDS[name]) layer(ctx, noise, part, timeOf(nextBeat));
        }
      }
      nextBeat += 1;
    }
  };
  schedule();
  const timer = setInterval(schedule, TICK_MS);
  let stopped = false;
  return {
    beatNow: () => (ctx.currentTime - (ctx.outputLatency || 0) - zero) / secondsPerBeat,
    // A new tempo from the beat sounding now: the place in the phrase is kept (no new count-in).
    setBpm: (next) => {
      const at = (ctx.currentTime - zero) / secondsPerBeat;
      secondsPerBeat = 60 / next;
      zero = ctx.currentTime - at * secondsPerBeat;
    },
    resume: () => ctx.resume(),
    stop: () => {
      if (stopped) return;  // the song's end and then Stop may both stop it
      stopped = true;
      ctx.onstatechange = null;
      clearInterval(timer);
      ctx.close().catch(onError);
    },
  };
}
