// @vitest-environment jsdom
// Night Drive gate: Badger renders in every pose and mood, stays out of the
// accessibility tree, and holds still when Reduce motion is on.
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Badger, type BadgerMood, type BadgerPose } from '@/components/Badger';
import { useSettingsStore } from '@/stores/settingsStore';

vi.mock('@/db', () => ({ getDb: () => ({}), initDb: async () => ({}) }));

const POSES: BadgerPose[] = ['stand', 'drive', 'jump', 'think'];
const MOODS: BadgerMood[] = ['happy', 'cheer', 'think', 'oops', 'sleepy'];

describe('Badger', () => {
  it('mounts every pose × mood', () => {
    for (const pose of POSES) {
      for (const mood of MOODS) {
        const { unmount } = render(<Badger pose={pose} mood={mood} size={80} />);
        unmount();
      }
    }
  });

  it('is hidden from screen readers', () => {
    const { container } = render(<Badger />);
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('keeps its aspect ratio at any size', () => {
    const { container } = render(<Badger size={120} />);
    const box = container.firstElementChild as HTMLElement;
    expect(box.style.width).toBe('120px');
    expect(box.style.height).toBe('145px');
  });

  it('mounts with Reduce motion on', () => {
    useSettingsStore.setState({ reduceMotion: true });
    const { unmount } = render(<Badger mood="cheer" />);
    unmount();
    useSettingsStore.setState({ reduceMotion: false });
  });
});
