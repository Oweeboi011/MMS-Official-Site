import { describe, expect, it } from 'vitest';
import { youtubeId } from '../../src/frontend/lib/youtube';

describe('youtubeId', () => {
  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ?t=10',
    'https://youtube.com/shorts/dQw4w9WgXcQ',
    'https://m.youtube.com/watch?v=dQw4w9WgXcQ&list=x',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
  ])('reads %s', (url) => expect(youtubeId(url)).toBe('dQw4w9WgXcQ'));

  it.each(['javascript:youtu.be/dQw4w9WgXcQ', 'https://evil.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/short', 'not a link', 'see https://youtu.be/dQw4w9WgXcQ'])(
    'ignores %s', (url) => expect(youtubeId(url)).toBe(''),
  );
});
