const notes = { step: [130, 0.035, 'sine'], bump: [78, 0.1, 'triangle'], cut: [175, 0.17, 'sawtooth'], key: [660, 0.2, 'sine'], sonar: [390, 0.4, 'sine'], air: [210, 0.22, 'triangle'], clear: [523, 0.65, 'sine'], failed: [100, 0.55, 'triangle'], trap: [95, 0.24, 'sawtooth'] };

export class DiveAudio {
  constructor() {
    this.context = null;
    this.muted = false;
    this.master = null;
  }

  enable() {
    if (this.muted) return;
    const AudioContextType = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextType) return;
    this.context ??= new AudioContextType();
    if (!this.master) {
      this.master = this.context.createGain();
      this.master.gain.value = .11;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') this.context.resume();
  }

  play(name) {
    if (this.muted || !notes[name]) return;
    this.enable();
    if (!this.context || this.context.state !== 'running') return;
    const [frequency, duration, shape] = notes[name];
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    const now = this.context.currentTime;
    oscillator.type = shape;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(45, frequency * .72), now + duration);
    envelope.gain.setValueAtTime(.001, now);
    envelope.gain.exponentialRampToValueAtTime(1, now + .014);
    envelope.gain.exponentialRampToValueAtTime(.001, now + duration);
    oscillator.connect(envelope).connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + .03);
    if (name === 'clear') setTimeout(() => { this.tone(784, .45); }, 170);
    if (name === 'sonar') setTimeout(() => { this.tone(520, .3); }, 110);
  }

  tone(frequency, duration) {
    if (!this.context || this.context.state !== 'running' || this.muted) return;
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    const now = this.context.currentTime;
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    envelope.gain.setValueAtTime(.001, now);
    envelope.gain.exponentialRampToValueAtTime(.5, now + .02);
    envelope.gain.exponentialRampToValueAtTime(.001, now + duration);
    oscillator.connect(envelope).connect(this.master);
    oscillator.start(now); oscillator.stop(now + duration + .03);
  }

  toggle(button) {
    this.muted = !this.muted;
    button.setAttribute('aria-pressed', String(this.muted));
    button.textContent = this.muted ? '◗ SOUND OFF' : '◖ SOUND ON';
    if (!this.muted) this.enable();
  }
}
