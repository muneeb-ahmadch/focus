import { setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { pickVoice, type PickedVoice } from './voicePick';

// Default en-GB voices are the low-quality compact ones; pickVoice prefers the
// downloaded premium/enhanced ones, which sound close to human.
let narrationVoice: PickedVoice | undefined;

export function getNarrationVoice(): PickedVoice | undefined {
  return narrationVoice;
}

export async function initNarrationVoice(): Promise<void> {
  // Expo Go's default iOS audio session is silenced by the ringer switch, which made
  // read-aloud (rule 8) dead on most learners' phones. Narration only plays on a tap or
  // an opted-in setting, so it should be heard; other audio just dips while it speaks.
  if (Platform.OS !== 'web') {
    await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(
      () => {},
    );
  }
  let voices = await Speech.getAvailableVoicesAsync();
  if (voices.length === 0) {
    // Android TTS engine can still be warming up at cold start
    await new Promise((resolve) => setTimeout(resolve, 1500));
    voices = await Speech.getAvailableVoicesAsync();
  }
  narrationVoice = pickVoice(voices);
}

export function speak(text: string): void {
  Speech.stop();
  Speech.speak(text, { language: 'en-GB', voice: narrationVoice?.identifier, rate: 0.95 });
}

export function stopSpeech(): void {
  Speech.stop();
}
