import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateQuote, filterQuotes, locationText, QUOTE_MAX } from '../app/js/logic/quotes.js';
import { parseRating, formatRating, filterBooks } from '../app/js/logic/rules.js';

const bad = (input, total) => { try { validateQuote(input, total); return null; } catch (err) { return Object.keys(err.details.fields); } };

test('quote: text is required, the rest optional', () => {
  assert.deepEqual(validateQuote({ text: '  Baris satu\r\nbaris dua  ' }), { text: 'Baris satu\nbaris dua', location: null, note: '' });
  assert.deepEqual(validateQuote({ text: 'a', location: { unit: 'page', value: 12, extra: 1 }, note: ' b ', id: 'x' }, 300), { text: 'a', location: { unit: 'page', value: 12 }, note: 'b' });
  assert.deepEqual(bad({ text: ' \n ' }), ['text']);
  assert.deepEqual(bad({ text: 'x'.repeat(QUOTE_MAX + 1), note: 'y'.repeat(1001) }), ['text', 'note']);
});

test('quote: location stays inside the book', () => {
  const at = (value, unit = 'page') => ({ text: 'a', location: { unit, value } });
  assert.equal(bad(at(300), 300), null);
  assert.deepEqual(bad(at(301), 300), ['location']);
  assert.equal(bad(at(301)), null);
  for (const v of [0, -1, 1.5, NaN, null]) assert.deepEqual(bad(at(v)), ['location']);
  assert.equal(bad(at(0, 'percent')), null);
  assert.deepEqual(bad(at(101, 'percent')), ['location']);
  assert.deepEqual(bad(at(5, 'bab')), ['location']);
  assert.equal(locationText({ unit: 'page', value: 12 }), 'hlm. 12');
  assert.equal(locationText({ unit: 'percent', value: 12 }), '12%');
  assert.equal(locationText(null), '');
});

test('quote search: all words, in text, note, title or author, without accents', () => {
  const book = (title, author) => ({ title, authors: [author] });
  const all = [
    { quote: { text: 'Laut itu tenang', note: '', createdAt: 1 }, book: book('Laut Bercerita', 'Leila') },
    { quote: { text: 'Café di sudut', note: 'untuk Rani', createdAt: 2 }, book: book('Bumi', 'Tere Liye') },
  ];
  const found = q => filterQuotes(all, q).map(x => x.quote.createdAt);
  assert.deepEqual(found(''), [2, 1]);
  assert.deepEqual(found('cafe rani'), [2]);
  assert.deepEqual(found('leila tenang'), [1]);
  assert.deepEqual(found('laut bumi'), []);
});

test('rating as typed', () => {
  const cases = [['8,5', 85], ['8.5', 85], ['8', 80], ['10', 100], [' 10,0 ', 100], ['1,0', 10], ['7,1', 71], ['', null], ['  ', null]];
  for (const [text, want] of cases) assert.equal(parseRating(text), want, text);
  for (const text of ['85', '8,55', 'abc', '-1', '8,', '100']) assert.ok(!(parseRating(text) <= 100), text);
  for (let r = 10; r <= 100; r++) assert.equal(parseRating(formatRating(r)), r);
});

test('shelf filter by rating leaves unrated books out', () => {
  const views = [95, 60, 59, null].map(rating => { const current = { rating, status: 'finished', liked: rating === 60, createdAt: 1 }; return { book: { title: 'a', authors: [], genres: [] }, current, readings: [current], activity: 0 }; });
  const found = f => filterBooks(views, f).map(v => v.current.rating);
  assert.deepEqual(found({ ratingMin: 60 }), [95, 60]);
  assert.deepEqual(found({ ratingMax: 59 }), [59]);
  assert.deepEqual(found({ liked: true }), [60]);
});
