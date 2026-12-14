// Sonoplastia 16-bit via Web Audio API (compatível com autoplay mobile após toque)
export class ArcadeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, duration = 0.12, type = "square", gainPeak = 0.08, slideTo = null) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  shot(kind = "pistol") {
    if (kind === "shotgun") this.playTone(130, 0.22, "sawtooth", 0.14, 38);
    else if (kind === "rifle") this.playTone(260, 0.14, "square", 0.11, 55);
    else this.playTone(340, 0.09, "square", 0.09, 85);
  }

  hit() {
    this.playTone(170, 0.08, "square", 0.1, 60);
  }

  special() {
    this.playTone(220, 0.35, "sawtooth", 0.12, 660);
  }

  loganHorn() {
    this.playTone(440, 0.18, "sawtooth", 0.12, 420);
    setTimeout(() => this.playTone(554, 0.24, "sawtooth", 0.12, 520), 110);
  }

  stageClear() {
    const notes = [392, 523.25, 659.25, 783.99];
    notes.forEach((n, idx) => setTimeout(() => this.playTone(n, 0.16, "square", 0.09), idx * 120));
  }
}
