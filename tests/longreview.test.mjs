import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateLongReview, blankReview, isEmpty, bodyLines, pages, planSlides, problem, toOwnSlides, fill, LINES, LINES_TITLED, SLIDES_MAX } from '../app/js/logic/longreview.js';

const measure = t => t.length * 10;
const WIDTH = 200;
const section = (title, body, more = {}) => ({ title, body, rating: null, spoiler: false, ...more });
const review = more => validateLongReview({ ...blankReview(), sections: [], ...more });
const plan = more => planSlides(review(more), WIDTH, measure);
const words = n => Array.from({ length: n }, (_, i) => `kata${String(i).padStart(4, '0')}xx`).join(' ');      // 10 characters each: one per line, as two and a space are too wide

test('only known fields are kept, and wrong ones are named', () => {
  const r = validateLongReview({ mode: 'x', hook: ' a\r\nb ', sections: [{ title: 'T', body: 'b', rating: 85, spoiler: 1, extra: 1 }], theme: 'dark' });
  assert.deepEqual(r, { mode: 'sections', hook: 'a\nb', sections: [{ title: 'T', body: 'b', rating: 85, spoiler: false }], slides: [], pullQuote: '' });
  const bad = input => { try { validateLongReview(input); } catch (e) { return Object.keys(e.details.fields); } return []; };
  assert.deepEqual(bad({ hook: 'a'.repeat(141), pullQuote: 5, sections: [{ rating: 8.5 }, { title: 'a'.repeat(41) }], slides: Array(17).fill({}) }), ['sections.0.rating', 'sections.1.title', 'slides', 'hook', 'pullQuote']);
});

test('a review with only its first titles is empty', () => {
  assert.ok(isEmpty(blankReview()));
  assert.ok(!isEmpty(review({ hook: 'x' })) && !isEmpty(review({ sections: [section('', '', { rating: 80 })] })) && !isEmpty(review({ slides: [{ title: 'a' }] })));
});

test('lines: paragraphs are kept apart, and no slide starts or ends with an empty line', () => {
  assert.deepEqual(bodyLines('satu\ndua\n\n \n tiga', WIDTH, measure), ['satu', 'dua', '', 'tiga']);
  assert.deepEqual(pages(['a', 'b', '', 'c', '', '', 'd'], 3, 2), [['a', 'b'], ['c'], ['d']]);
  assert.deepEqual(pages([]), []);
});

test('per section: spoilers go last behind one warning, the quote follows the first section', () => {
  const kinds = plan({ pullQuote: 'q', sections: [section('S1', 'x', { spoiler: true }), section('A', 'x', { rating: 90 }), section('kosong', ''), section('B', '', { rating: 70 }), section('S2', 'x', { spoiler: true })] });
  assert.deepEqual(kinds.map(s => s.title ?? s.kind), ['open', 'A', 'quote', 'B', 'spoiler', 'S1', 'S2', 'close']);
  assert.deepEqual(kinds.at(-1).aspects, [{ title: 'A', rating: 90 }, { title: 'B', rating: 70 }]);
  assert.deepEqual([kinds[0].index, kinds.at(-1).index, kinds[0].total], [1, 8, 8]);
  assert.deepEqual(plan({ pullQuote: 'q', sections: [section('S', 'x', { spoiler: true })] }).map(s => s.kind), ['open', 'quote', 'spoiler', 'text', 'close']);
});

test('per slide: the order stays, text that does not fit is reported and blocks sharing', () => {
  const slides = plan({ mode: 'slides', pullQuote: 'q', slides: [{ title: 'A', body: words(LINES_TITLED + 2) }, { body: 'x', spoiler: true }, { body: '' }, { body: 'y' }] });
  assert.deepEqual(slides.map(s => s.kind), ['open', 'text', 'quote', 'spoiler', 'text', 'text', 'close']);
  assert.equal(slides[1].over, 2);
  assert.match(problem(slides), /slide 2 /);
  assert.equal(fill({ title: '', body: words(LINES) }, WIDTH, measure).over, 0);
  assert.equal(problem(plan({ sections: [section('A', 'x')] })), '');
  assert.match(problem(Array(SLIDES_MAX + 1).fill({})), /21 slide/);
});

test('long sections run on, and copying them to slides keeps every character', () => {
  const body = `${words(20)}\nbaris baru\n\n${'panjangsekali'.repeat(5)} ${words(25)}`;
  const s = section('A', body);
  const text = plan({ sections: [s] }).filter(x => x.kind === 'text');
  assert.ok(text.length > 2 && !text[0].next && text[1].next);
  const own = toOwnSlides([s], WIDTH, measure);
  assert.deepEqual(own.map(x => x.title), ['A', ...Array(text.length - 1).fill('')]);
  assert.equal(own.map(x => x.body).join('').replace(/\s/g, ''), body.replace(/\s/g, ''));
  assert.ok(own[1].body.includes('\n\n') || own[0].body.includes('\n'));
  assert.ok(own.every(x => fill(x, WIDTH, measure).over === 0));
});
