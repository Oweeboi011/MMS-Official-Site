import { describe, expect, it } from 'vitest';
import { samplePoster } from '../../src/frontend/data/samplePoster';

describe('samplePoster', () => {
  it('picks a photo by kind', () => {
    expect(samplePoster('Training', 'BMCM Orientation')).toBe('/images/page-bmc.webp');
    expect(samplePoster('Outreach', 'Bayanihan')).toBe('/images/page-outreach.webp');
  });

  it('gives climbs a mountain photo that stays the same for the same event', () => {
    const a = samplePoster('Open Climb', 'Mt. Pulag');
    expect(a).toMatch(/^\/images\/gallery-/);
    expect(samplePoster('Open Climb', 'Mt. Pulag')).toBe(a);
  });
});
