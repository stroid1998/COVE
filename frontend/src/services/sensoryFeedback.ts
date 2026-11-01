import { Platform, AccessibilityInfo } from 'react-native';
import * as Haptics from 'expo-haptics';

export type SensoryEventType =
  | 'TASK_COMPLETE'   // 520Hz -> 880Hz -> 660Hz water droplet + 30ms light pulse
  | 'SNOWPLOW'        // 320Hz -> 180Hz warm woodblock + soft confirmation pulse
  | 'CIRCUIT_BREAKER' // 260Hz -> 196Hz grounding exhale + gentle heavy thud
  | 'SLIDER_TICK';    // Tactile selection tick for discrete RamSlider steps

export interface SensoryPreferences {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

interface ToneNote {
  freqStart: number;
  freqEnd?: number;
  startTimeSec: number;
  durationSec: number;
  gain: number;
}

/**
 * Clinical acoustic profiles:
 * Kept strictly below 1000Hz with soft sine envelopes to prevent auditory
 * startle or high-frequency ear fatigue in ASC/ADHD users.
 */
const TONE_PROFILES: Record<Exclude<SensoryEventType, 'SLIDER_TICK'>, ToneNote[]> = {
  TASK_COMPLETE: [
    { freqStart: 520, startTimeSec: 0.0, durationSec: 0.14, gain: 0.22 },
    { freqStart: 880, startTimeSec: 0.07, durationSec: 0.16, gain: 0.18 },
    { freqStart: 660, startTimeSec: 0.15, durationSec: 0.28, gain: 0.20 },
  ],
  SNOWPLOW: [
    { freqStart: 320, freqEnd: 180, startTimeSec: 0.0, durationSec: 0.18, gain: 0.28 },
    { freqStart: 240, freqEnd: 160, startTimeSec: 0.09, durationSec: 0.22, gain: 0.22 },
  ],
  CIRCUIT_BREAKER: [
    { freqStart: 260, freqEnd: 196, startTimeSec: 0.0, durationSec: 0.45, gain: 0.25 },
  ],
};

class SensoryFeedbackService {
  private webAudioCtx: AudioContext | null = null;
  private soundEnabled: boolean = true;
  private hapticsEnabled: boolean = true;
  private reduceMotionEnabled: boolean = false;
  private currentAmbientSource: AudioNode | null = null;
  private currentAmbientGain: GainNode | null = null;
  private currentAmbientType: string = 'SILENCE';

  constructor() {
    this.initAccessibilityListener();
  }

  private initAccessibilityListener(): void {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        this.reduceMotionEnabled = Boolean(enabled);
      })
      .catch(() => {
        this.reduceMotionEnabled = false;
      });

    AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      this.reduceMotionEnabled = Boolean(enabled);
    });
  }

  public setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
  }

  public setHapticsEnabled(enabled: boolean): void {
    this.hapticsEnabled = enabled;
  }

  public shouldReduceMotion(): boolean {
    return this.reduceMotionEnabled;
  }

  public async trigger(
    event: SensoryEventType,
    prefs?: Partial<SensoryPreferences>
  ): Promise<void> {
    const soundOn = prefs?.soundEnabled ?? this.soundEnabled;
    const hapticsOn = prefs?.hapticsEnabled ?? this.hapticsEnabled;

    if (hapticsOn) {
      this.triggerHaptics(event).catch(() => {});
    }

    if (soundOn && event !== 'SLIDER_TICK') {
      if (Platform.OS === 'web') {
        await this.playWebAudio(event);
      }
    }
  }

  public triggerHapticTick(durationMs: number = 20, prefs?: Partial<SensoryPreferences>): void {
    const hapticsOn = prefs?.hapticsEnabled ?? this.hapticsEnabled;
    if (!hapticsOn) return;

    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(durationMs);
        } catch {}
      }
      return;
    }

    this.trigger('SLIDER_TICK', { hapticsEnabled: true }).catch(() => {});
  }

  public playTaskCompletionSound(): void {
    this.trigger('TASK_COMPLETE').catch(() => {});
  }

  public playSnowplowSound(): void {
    this.trigger('SNOWPLOW').catch(() => {});
  }

  public playTaskCreatedSound(): void {
    this.trigger('SLIDER_TICK').catch(() => {});
  }

  /**
   * Continuous Ambient Sound Sanctuary
   * Generates low-stimulation acoustic grounding (Brown Noise, Rain, White Noise)
   * with smooth attack/decay envelopes.
   */
  public async playAmbientSound(type: string): Promise<void> {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (this.currentAmbientType === type && this.currentAmbientSource) return;

    this.stopAmbientSound();
    this.currentAmbientType = type;

    if (type === 'SILENCE') return;

    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    try {
      if (!this.webAudioCtx) {
        this.webAudioCtx = new AudioContextClass();
      }
      if (this.webAudioCtx.state === 'suspended') {
        await this.webAudioCtx.resume();
      }

      const ctx = this.webAudioCtx;
      const bufferSize = ctx.sampleRate * 4; // 4 second looped buffer
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = buffer.getChannelData(0);

      if (type === 'BROWN_NOISE') {
        // True Brown Noise (Brownian Walk: integrated white noise)
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          output[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = output[i];
          output[i] *= 3.5; // Compensate for low-pass gain drop
        }
      } else if (type === 'RAIN') {
        // Rain: Pink-tinted noise with random droplet impulses
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + white * 0.0990460;
          b1 = 0.96300 * b1 + white * 0.2965164;
          b2 = 0.57000 * b2 + white * 1.0526913;
          let pink = (b0 + b1 + b2 + white * 0.5362) * 0.11;
          // Random soft rain drop flutter
          if (Math.random() < 0.002) pink += (Math.random() - 0.5) * 0.4;
          output[i] = pink;
        }
      } else {
        // Gentle filtered White Noise
        for (let i = 0; i < bufferSize; i++) {
          output[i] = (Math.random() * 2 - 1) * 0.15;
        }
      }

      const whiteNoiseNode = ctx.createBufferSource();
      whiteNoiseNode.buffer = buffer;
      whiteNoiseNode.loop = true;

      const filter = ctx.createBiquadFilter();
      if (type === 'BROWN_NOISE') {
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(260, ctx.currentTime);
      } else if (type === 'RAIN') {
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1200, ctx.currentTime);
      } else {
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(800, ctx.currentTime);
        filter.Q.setValueAtTime(0.5, ctx.currentTime);
      }

      const gainNode = ctx.createGain();
      // Gentle fade-in over 600ms to avoid sensory startle
      gainNode.gain.setValueAtTime(0.0001, ctx.currentTime);
      const targetGain = type === 'BROWN_NOISE' ? 0.35 : 0.2;
      gainNode.gain.linearRampToValueAtTime(targetGain, ctx.currentTime + 0.6);

      whiteNoiseNode.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(ctx.destination);

      whiteNoiseNode.start();
      this.currentAmbientSource = whiteNoiseNode;
      this.currentAmbientGain = gainNode;
    } catch {
      // Audio autoplay policy or node failure
    }
  }

  public stopAmbientSound(): void {
    if (this.currentAmbientGain && this.webAudioCtx) {
      try {
        const ctx = this.webAudioCtx;
        const gain = this.currentAmbientGain;
        gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
        const source = this.currentAmbientSource as AudioBufferSourceNode | null;
        setTimeout(() => {
          try {
            source?.stop();
            source?.disconnect();
          } catch {}
        }, 450);
      } catch {}
    }
    this.currentAmbientSource = null;
    this.currentAmbientGain = null;
    this.currentAmbientType = 'SILENCE';
  }

  /**
   * Cross-platform Haptics:
   * Native iOS/Android uses Apple Taptic Engine / Android Vibrator via expo-haptics
   * Web falls back to navigator.vibrate(30) where supported
   */
  private async triggerHaptics(event: SensoryEventType): Promise<void> {
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        const durationMs = event === 'SLIDER_TICK' ? 10 : 30;
        navigator.vibrate(durationMs);
      }
      return;
    }

    try {
      switch (event) {
        case 'SLIDER_TICK':
          await Haptics.selectionAsync();
          break;
        case 'TASK_COMPLETE':
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          break;
        case 'SNOWPLOW':
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          break;
        case 'CIRCUIT_BREAKER':
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          break;
      }
    } catch {
      // Haptics fail gracefully on unsupported simulators or older devices
    }
  }

  /**
   * Web Audio API Synthesizer (Strictly guarded for Platform.OS === 'web')
   * Includes a 2800Hz low-pass filter to eliminate harsh digital transients.
   */
  private async playWebAudio(
    event: Exclude<SensoryEventType, 'SLIDER_TICK'>
  ): Promise<void> {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (!AudioContextClass) return;

    try {
      if (!this.webAudioCtx) {
        this.webAudioCtx = new AudioContextClass();
      }

      // Unlock browser autoplay policy inside user gesture
      if (this.webAudioCtx.state === 'suspended') {
        await this.webAudioCtx.resume();
      }

      const ctx = this.webAudioCtx;
      const now = ctx.currentTime;
      const notes = TONE_PROFILES[event];

      // Warm master low-pass filter for sensory safety
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, now);
      filter.connect(ctx.destination);

      for (const note of notes) {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();

        osc.type = 'sine';
        const noteStart = now + note.startTimeSec;
        const noteEnd = noteStart + note.durationSec;

        osc.frequency.setValueAtTime(note.freqStart, noteStart);
        if (note.freqEnd) {
          osc.frequency.exponentialRampToValueAtTime(note.freqEnd, noteEnd);
        }

        // Soft attack (12ms) and exponential release to prevent speaker clicks
        gainNode.gain.setValueAtTime(0.0001, noteStart);
        gainNode.gain.linearRampToValueAtTime(note.gain, noteStart + 0.012);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, noteEnd);

        osc.connect(gainNode);
        gainNode.connect(filter);

        osc.start(noteStart);
        osc.stop(noteEnd + 0.02);
      }
    } catch {
      // Audio playback blocked or interrupted
    }
  }
}

export const sensoryFeedback = new SensoryFeedbackService();
