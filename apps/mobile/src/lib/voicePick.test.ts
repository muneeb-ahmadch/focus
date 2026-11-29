import { describe, expect, it } from 'vitest';
import { pickVoice, type VoiceInfo } from './voicePick';

const v = (identifier: string, name: string, language = 'en-GB', quality = 'Default'): VoiceInfo => ({
  identifier,
  name,
  language,
  quality,
});

describe('pickVoice', () => {
  it('prefers a premium UK voice over enhanced and basic ones', () => {
    const picked = pickVoice([
      v('com.apple.voice.compact.en-GB.Daniel', 'Daniel'),
      v('com.apple.voice.enhanced.en-GB.Serena', 'Serena (Enhanced)', 'en-GB', 'Enhanced'),
      v('com.apple.voice.premium.en-GB.Jamie', 'Jamie (Premium)', 'en-GB', 'Enhanced'),
    ]);
    expect(picked).toEqual({ identifier: 'com.apple.voice.premium.en-GB.Jamie', name: 'Jamie (Premium)', tier: 'premium' });
  });

  it('falls back to enhanced, then basic, and never picks another language', () => {
    expect(
      pickVoice([
        v('com.apple.voice.premium.en-US.Zoe', 'Zoe (Premium)', 'en-US'),
        v('com.apple.voice.enhanced.en-GB.Kate', 'Kate (Enhanced)', 'en-GB', 'Enhanced'),
        v('com.apple.voice.compact.en-GB.Daniel', 'Daniel'),
      ])?.tier,
    ).toBe('enhanced');
    expect(pickVoice([v('com.apple.voice.compact.en-GB.Daniel', 'Daniel')])?.tier).toBe('basic');
    expect(pickVoice([v('com.apple.voice.compact.en-US.Samantha', 'Samantha', 'en-US')])).toBeUndefined();
  });

  it('skips novelty and network-only voices', () => {
    const picked = pickVoice([
      v('com.apple.eloquence.en-GB.Reed', 'Reed'),
      v('com.apple.speech.synthesis.voice.Bubbles', 'Bubbles'),
      v('en-gb-x-gbd-network', 'en-gb-x-gbd-network', 'en_GB'),
      v('en-gb-x-gbb-local', 'en-gb-x-gbb-local', 'en_GB'),
    ]);
    expect(picked?.identifier).toBe('en-gb-x-gbb-local');
  });

  it('picks a favourite name within the same tier', () => {
    const picked = pickVoice([
      v('com.apple.voice.enhanced.en-GB.Oliver', 'Oliver (Enhanced)', 'en-GB', 'Enhanced'),
      v('com.apple.voice.enhanced.en-GB.Stephanie', 'Stephanie (Enhanced)', 'en-GB', 'Enhanced'),
    ]);
    expect(picked?.name).toBe('Stephanie (Enhanced)');
  });
});
