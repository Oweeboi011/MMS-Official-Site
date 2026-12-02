import { describe, expect, it } from 'vitest';
import { eventImage, SAMPLE_POSTER } from '../../src/frontend/data/samplePoster';

describe('eventImage', () => {
  it('uses the event poster when there is one', () => {
    expect(eventImage({ poster: 'https://x.test/p.jpg' })).toBe('https://x.test/p.jpg');
  });

  it('falls back to the sample poster', () => {
    expect(eventImage({})).toContain(SAMPLE_POSTER);
  });
});
