// Synthesized sound, no audio files: a thrust hum that follows the engine, a scan ping
// that answers, and a discovery chime. Everything is WebAudio oscillators, created on the
// first gesture so the browser's autoplay rules are never fought.
export function createAudio() {
  const audio = {
    context: null,
    master: null,
    hum: null,
    humGain: null,
    enabled: true,
  };

  /** Start the audio graph. Call from a user gesture (key or click). */
  audio.unlock = function unlock() {
    if (audio.context !== null) {
      if (audio.context.state === 'suspended') audio.context.resume();
      return;
    }
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audio.context = new Context();
      audio.master = audio.context.createGain();
      audio.master.gain.value = 0.16;
      audio.master.connect(audio.context.destination);
      audio.hum = audio.context.createOscillator();
      audio.hum.type = 'sawtooth';
      audio.hum.frequency.value = 52;
      audio.humGain = audio.context.createGain();
      audio.humGain.gain.value = 0;
      audio.hum.connect(audio.humGain);
      audio.humGain.connect(audio.master);
      audio.hum.start();
    } catch {
      audio.context = null;
    }
  };

  /** The engine hum follows thrust: louder and higher while the ship burns. */
  audio.setThrust = function setThrust(on) {
    if (audio.context === null || audio.humGain === null) return;
    const now = audio.context.currentTime;
    audio.humGain.gain.setTargetAtTime(on ? 0.5 : 0, now, 0.08);
    audio.hum.frequency.setTargetAtTime(on ? 78 : 52, now, 0.1);
  };

  function tone(frequency, seconds, type, volume, when) {
    if (audio.context === null || audio.master === null) return;
    const start = audio.context.currentTime + (when ?? 0);
    const osc = audio.context.createOscillator();
    const gain = audio.context.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  /** A short ping while the scan sweeps. */
  audio.scanPing = function scanPing() {
    tone(880, 0.18, 'sine', 0.5);
    tone(1320, 0.14, 'sine', 0.25, 0.06);
  };

  /** A rising chime when a world is charted. */
  audio.discovery = function discovery() {
    tone(523.25, 0.35, 'triangle', 0.5);
    tone(659.25, 0.35, 'triangle', 0.5, 0.09);
    tone(783.99, 0.5, 'triangle', 0.5, 0.18);
    tone(1046.5, 0.6, 'sine', 0.35, 0.27);
  };

  /** A soft click for collecting drifting ore. */
  audio.pickup = function pickup() {
    tone(1200, 0.12, 'sine', 0.35);
    tone(1600, 0.1, 'sine', 0.2, 0.05);
  };

  /** A low tone for the mission ending. */
  audio.missionEnd = function missionEnd(won) {
    if (won) {
      tone(392, 0.4, 'triangle', 0.5);
      tone(523.25, 0.4, 'triangle', 0.5, 0.12);
      tone(659.25, 0.7, 'triangle', 0.5, 0.24);
    } else {
      tone(220, 0.5, 'sawtooth', 0.25);
      tone(164.8, 0.8, 'sawtooth', 0.25, 0.2);
    }
  };

  return audio;
}
