/**
 * Procedural Web Audio synthesizer for MYTHIC CHESS: GO GO
 * Zero external audio files required.
 */
export class SoundFX {
  private ctx: AudioContext | null = null;
  public muted: boolean = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } })
      .userActivation;
    if (ua && !ua.hasBeenActive) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak: number = 0.08,
    delay: number = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playCoin(): void {
    this.playTone(980, 1480, 0.09, 'sine', 0.07, 0);
    this.playTone(1320, 1760, 0.12, 'sine', 0.06, 0.06);
  }

  public playPlace(): void {
    this.playTone(210, 140, 0.08, 'triangle', 0.09);
  }

  public playEquip(): void {
    this.playTone(440, 880, 0.14, 'sine', 0.08, 0);
    this.playTone(660, 1120, 0.16, 'triangle', 0.06, 0.05);
  }

  public playRefresh(): void {
    this.playTone(360, 540, 0.07, 'sine', 0.05, 0);
    this.playTone(540, 720, 0.08, 'sine', 0.05, 0.05);
  }

  public playStarUp(star: 2 | 3): void {
    const base = star === 3 ? 523.25 : 440;
    this.playTone(base, base, 0.14, 'triangle', 0.09, 0);
    this.playTone(base * 1.25, base * 1.25, 0.15, 'triangle', 0.09, 0.08);
    this.playTone(base * 1.5, base * 1.5, 0.22, 'sine', 0.1, 0.16);
    if (star === 3) {
      this.playTone(base * 2, base * 2, 0.34, 'sine', 0.11, 0.24);
    }
  }

  public playHit(heavy: boolean = false): void {
    const jitter = 0.92 + Math.random() * 0.16;
    if (heavy) {
      this.playTone(170 * jitter, 68, 0.11, 'sawtooth', 0.07);
    } else {
      this.playTone(280 * jitter, 130, 0.06, 'triangle', 0.045);
    }
  }

  public playLightning(): void {
    this.playTone(740, 190, 0.14, 'sawtooth', 0.065);
    this.playTone(980, 320, 0.11, 'square', 0.035, 0.03);
  }

  public playUltimate(): void {
    this.playTone(330, 660, 0.18, 'triangle', 0.08, 0);
    this.playTone(495, 990, 0.22, 'sine', 0.08, 0.07);
  }

  public playRoundStart(): void {
    this.playTone(261.6, 329.6, 0.16, 'triangle', 0.08, 0);
    this.playTone(392, 523.2, 0.24, 'triangle', 0.08, 0.1);
  }

  public playVictory(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playTone(f, f, 0.24, 'triangle', 0.09, idx * 0.09);
    });
  }

  public playDefeat(): void {
    [392, 349.23, 311.13, 261.63].forEach((f, idx) => {
      this.playTone(f, f * 0.96, 0.25, 'sawtooth', 0.055, idx * 0.11);
    });
  }
}
