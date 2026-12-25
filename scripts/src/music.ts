import * as Tone from "tone";

export const BPM = 128;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const DURATION = 32 * BAR + 2;

/** Time of every kick in seconds, shared with the visuals. */
export const KICKS: number[] = [];
for (let bar = 4; bar < 30; bar++) {
  if (bar >= 24 && bar < 26) continue; // break
  for (let b = 0; b < 4; b++) if (!(bar === 11 && b > 1)) KICKS.push(bar * BAR + b * BEAT);
}
KICKS.push(30 * BAR);

const CHORDS = [
  { root: "A1", pad: ["A3", "C4", "E4", "B4"], arp: ["A4", "C5", "E5", "B5"] },
  { root: "F1", pad: ["F3", "A3", "C4", "E4"], arp: ["F4", "A4", "C5", "E5"] },
  { root: "C2", pad: ["G3", "C4", "E4", "D5"], arp: ["G4", "C5", "E5", "D5"] },
  { root: "G1", pad: ["G3", "B3", "D4", "A4"], arp: ["G4", "B4", "D5", "A5"] },
];
// Drop melody: [16th-note step within 4 bars, note, length in 16ths]
/** Edit CHORDS and HOOK to write a different song. */
const HOOK: [number, string, number][] = [
  [0,"E5",3],[3,"A5",3],[6,"G5",2],[8,"E5",4],[14,"D5",2],
  [16,"C5",3],[19,"F5",3],[22,"E5",2],[24,"C5",6],
  [32,"E5",3],[35,"G5",3],[38,"C6",2],[40,"B5",4],[44,"G5",4],
  [48,"D5",3],[51,"G5",3],[54,"B5",2],[56,"A5",8],
];

export async function renderMusic(): Promise<AudioBuffer> {
  const out = await Tone.Offline(({ transport }) => {
    const limiter = new Tone.Limiter(-1.5).toDestination();
    const master = new Tone.Compressor(-16, 3).connect(limiter);
    const verb = new Tone.Freeverb({ roomSize: 0.8, dampening: 4000, wet: 1 }).connect(new Tone.Gain(0.3).connect(master));
    const delay = new Tone.FeedbackDelay({ delayTime: BEAT * 0.75, feedback: 0.35, wet: 1 }).connect(new Tone.Gain(0.25).connect(master));
    const duck = new Tone.Gain(1).connect(master); // sidechain
    const send = (n: Tone.ToneAudioNode, ...to: Tone.InputNode[]) => to.forEach((d) => n.connect(d));

    const kick = new Tone.MembraneSynth({ pitchDecay: 0.04, octaves: 6, envelope: { attack: 0.001, decay: 0.35, sustain: 0, release: 0.1 }, volume: -3 }).connect(master);
    const clap = new Tone.NoiseSynth({ noise: { type: "pink" }, envelope: { attack: 0.002, decay: 0.18, sustain: 0 }, volume: -8 });
    send(clap, master, verb);
    const hatHP = new Tone.Filter(8000, "highpass").connect(master);
    const hat = new Tone.NoiseSynth({ envelope: { attack: 0.001, decay: 0.04, sustain: 0 }, volume: -15 }).connect(hatHP);
    const bass = new Tone.MonoSynth({ oscillator: { type: "fatsawtooth", count: 2, spread: 14 }, filter: { type: "lowpass", Q: 3 }, filterEnvelope: { attack: 0.002, decay: 0.15, sustain: 0.3, baseFrequency: 90, octaves: 2.6 }, envelope: { attack: 0.005, decay: 0.2, sustain: 0.6, release: 0.05 }, volume: -11 }).connect(duck);
    const padLP = new Tone.Filter(500, "lowpass"); send(padLP, duck, verb);
    const pad = new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsawtooth", count: 3, spread: 28 }, envelope: { attack: 0.25, decay: 0.3, sustain: 0.7, release: 0.8 }, volume: -23 }).connect(padLP);
    const arpLP = new Tone.Filter(900, "lowpass"); send(arpLP, duck, delay);
    const arp = new Tone.PolySynth(Tone.Synth, { oscillator: { type: "square" }, envelope: { attack: 0.002, decay: 0.12, sustain: 0, release: 0.1 }, volume: -21 }).connect(arpLP);
    const lead = new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsawtooth", count: 3, spread: 22 }, envelope: { attack: 0.008, decay: 0.2, sustain: 0.5, release: 0.25 }, volume: -16 });
    send(lead, duck, delay, verb);
    const riserBP = new Tone.Filter(300, "bandpass").connect(master);
    const riser = new Tone.NoiseSynth({ envelope: { attack: BAR * 3.8, decay: 0.05, sustain: 0, release: 0.05 }, volume: -12 }).connect(riserBP);
    const crash = new Tone.NoiseSynth({ envelope: { attack: 0.002, decay: 1.6, sustain: 0 }, volume: -15 });
    send(crash, hatHP, verb);

    for (const t of KICKS) {
      transport.schedule((time) => {
        kick.triggerAttackRelease("A1", "8n", time);
        duck.gain.setValueAtTime(0.25, time);
        duck.gain.linearRampToValueAtTime(1, time + BEAT * 0.7);
      }, t);
    }
    const S = BEAT / 4;
    for (let bar = 0; bar < 32; bar++) {
      const c = CHORDS[bar % 4]!;
      const t0 = bar * BAR;
      const drop = (bar >= 12 && bar < 24) || (bar >= 26 && bar < 30);
      transport.schedule((time) => {
        if (bar < 30) pad.triggerAttackRelease(c.pad, BAR * 0.95, time);
        for (let i = 0; i < 16 && bar < 30; i++) {
          const at = time + i * S;
          arp.triggerAttackRelease(c.arp[(i * 3) % 4]!, S, at, i % 4 === 0 ? 0.9 : 0.55);
          if (bar >= 8 && bar < 24 && bar !== 11 || bar >= 26) {
            if (i % 4 === 2) hat.triggerAttackRelease(0.08, at, 0.9);
            else if (drop && i % 2 === 1) hat.triggerAttackRelease(0.02, at, 0.35);
          }
          if (drop && i % 4 !== 0) bass.triggerAttackRelease(i % 8 === 7 ? Tone.Frequency(c.root).transpose(12).toNote() : c.root, S * 0.8, at);
          if (drop && (i === 4 || i === 12)) clap.triggerAttackRelease("8n", at);
        }
        if (bar === 11 || bar === 25) // snare roll
          for (let i = 0; i < 16; i++) clap.triggerAttackRelease(S * 0.5, time + i * S, 0.2 + i / 20);
      }, t0);
      if (drop) for (const [step, note, len] of HOOK) {
        if (Math.floor(step / 16) === bar % 4) transport.schedule((time) => lead.triggerAttackRelease(note, len * S * 0.9, time), t0 + (step % 16) * S);
      }
    }
    transport.schedule((time) => { riser.triggerAttackRelease(BAR * 3.9, time); riserBP.frequency.setValueAtTime(300, time); riserBP.frequency.exponentialRampToValueAtTime(7000, time + BAR * 3.9); }, 8 * BAR);
    for (const bar of [4, 12, 26, 30]) transport.schedule((time) => crash.triggerAttackRelease("1n", time), bar * BAR);
    transport.schedule((time) => { pad.triggerAttackRelease(CHORDS[0]!.pad, BAR, time); lead.triggerAttackRelease("A5", BAR, time); }, 30 * BAR);

    padLP.frequency.setValueAtTime(400, 0);
    padLP.frequency.exponentialRampToValueAtTime(3500, 12 * BAR);
    arpLP.frequency.setValueAtTime(700, 0);
    arpLP.frequency.exponentialRampToValueAtTime(6000, 12 * BAR);
    transport.bpm.value = BPM;
    transport.start(0);
  }, DURATION, 2, 44100);
  return out.get()!;
}
