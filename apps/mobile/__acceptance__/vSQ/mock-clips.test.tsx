// @vitest-environment jsdom
// A mock video question plays its real DVSA clip, not a placeholder.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MockClip } from '@/components/MockClip';
import { getMockPool } from '@/lib/mockPool';

vi.mock('@/db', () => ({ getDb: () => ({}), initDb: async () => ({}) }));

afterEach(cleanup);

describe('mock video clips', () => {
  it('every video question in the pool knows which clip it shows', () => {
    const videos = [...getMockPool().questionById.values()].filter((q) => q.video);
    expect(videos.length).toBeGreaterThan(0);
    for (const q of videos) expect(q.clipId).toMatch(/^vm/);
  });

  it('plays the clip', () => {
    render(<MockClip clipId="vm9001" />);
    expect(screen.getByLabelText('Silent video clip')).toBeTruthy();
    expect(screen.queryByText(/placeholder/i)).toBeNull();
  });

  it('says so plainly when a build has no clip for the question', () => {
    render(<MockClip />);
    expect(screen.getByLabelText('Video clip unavailable')).toBeTruthy();
  });
});
