import { committeesBlocks, committeesPath, glossaryBlocks, glossaryPath, toFaqs, toGallery, toVideos } from '../../src/frontend/data/liveContent';
import { subpageContent } from '../../src/frontend/data/subpages';

describe('FAQs from Firestore', () => {
  it('orders by the order field and drops entries missing a question or answer', () => {
    const faqs = toFaqs([{ q: 'Second?', a: 'Yes.', order: 2 }, { q: 'First?', a: 'Yes.', order: 1 }, { q: 'No answer', a: '', order: 3 }]);
    expect(faqs.map((f) => f.q)).toEqual(['First?', 'Second?']);
  });
});

describe('media from Firestore', () => {
  const docs = [
    { kind: 'video', title: 'Pulag drone', url: 'https://x.test/v.mp4', place: 'Benguet', credit: 'By Ana', order: 2 },
    { kind: 'photo', title: 'Sunrise', url: '/images/a.webp', order: 1 },
    { kind: 'album', title: 'Albums', url: 'https://x.test/a', order: 3 },
    { kind: 'photo', title: '', url: '/images/b.webp', order: 4 },
  ];
  it('keeps photos for the gallery, in order, and skips entries without a title or link', () => {
    expect(toGallery(docs)).toEqual([{ src: '/images/a.webp', alt: 'Sunrise' }]);
  });
  it('keeps videos with a plain credit line', () => {
    expect(toVideos(docs)).toEqual([{ title: 'Pulag drone', place: 'Benguet', src: 'https://x.test/v.mp4', poster: '', creditText: 'By Ana' }]);
  });
});

describe('committees and glossary pages', () => {
  it('replaces the sample committee cards with live ones, showing the head', () => {
    const blocks = committeesBlocks(subpageContent[committeesPath], [
      { tag: 'Safety', title: 'SART', headTitle: 'Commander', headName: 'Ben', description: 'Rescue.', order: 2 },
      { tag: 'Climbs', title: 'Climbs Committee', headTitle: 'Head', headName: '', description: 'Plans climbs.', order: 1 },
    ]);
    const cards = blocks.find((b) => b.type === 'cards');
    expect(cards && 'items' in cards ? cards.items : []).toEqual([
      { tag: 'Climbs', title: 'Climbs Committee', meta: 'Head', description: 'Plans climbs.' },
      { tag: 'Safety', title: 'SART', description: 'Rescue.', person: { role: 'Commander', name: 'Ben', uid: undefined } },
    ]);
  });

  it('lists live glossary terms A to Z', () => {
    const blocks = glossaryBlocks(subpageContent[glossaryPath], [
      { term: 'SART', name: 'Search and Rescue Team', about: 'Rescue.' },
      { term: 'LNT', name: 'Leave No Trace', about: 'Ethics.' },
    ]);
    const cards = blocks.find((b) => b.type === 'cards');
    expect(cards && 'items' in cards ? cards.items.map((i) => i.tag) : []).toEqual(['LNT', 'SART']);
  });

  it('keeps the sample when no live entry is usable', () => {
    expect(committeesBlocks(subpageContent[committeesPath], [{ title: '' }])).toEqual(subpageContent[committeesPath]);
  });
});
