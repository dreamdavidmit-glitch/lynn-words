// Shared by the browser and Worker. No normalization: a space, punctuation
// mark or decomposed accent belongs to the author. Line separators stay intact.
const breaks = /\r\n|[\r\n\u0085\u2028\u2029]/u;
const unsafe = /[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f-\u0084\u0086-\u009f\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ud800-\udfff\ufeff]/gu;
const clean = text => String(text ?? '').replace(unsafe, '');
const segmenter = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('zh', {granularity:'grapheme'}) : null;

function property(pattern, basic) {
  try { return new RegExp(pattern, 'u'); } catch { return basic; }
}
const mark = property('[\\p{M}\\p{Grapheme_Extend}]',
  /[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\u3099\u309a\ufe00-\ufe0f\ufe20-\ufe2f\u{e0100}-\u{e01ef}]/u);
const picture = property('\\p{Extended_Pictographic}',
  /[\u00a9\u00ae\u203c-\u3299\u{1f000}-\u{1faff}]/u);

// Test a whole screen, never strip joiners, variation selectors or spaces
// from a visible one. A trim() check alone misses invisible-only pages.
const ink = property('[^\\s\\p{Default_Ignorable_Code_Point}\\p{Cf}\\p{M}\\u2800]',
  /[^\s\u0300-\u036f\u115f\u1160\u17b4\u17b5\u180b-\u180f\u1ab0-\u1aff\u1dc0-\u1dff\u200b-\u200f\u20d0-\u20ff\u2800\u3164\ufe00-\ufe0f\ufe20-\ufe2f\uffa0\ufff0-\ufffb\u{1bca0}-\u{1bca3}\u{1d173}-\u{1d17a}\u{e0000}-\u{e0fff}]/u);

// Old engines: preserve marks, keycaps, emoji modifiers, tag flags, pairs
// of regional indicators and pictographic ZWJ sequences. Slice once per unit.
function* fallback(s) {
  let start=0, index=0, last='', pict=false, join=false, singleRI=false;
  for (const ch of s) {
    const cp=ch.codePointAt(0);
    const ri=cp>=0x1f1e6 && cp<=0x1f1ff;
    const extend=mark.test(ch) || cp===0x200c || (cp>=0x1f3fb && cp<=0x1f3ff) ||
      (cp>=0xe0020 && cp<=0xe007f);
    const attached=extend || cp===0x200d || (join && picture.test(ch)) || (ri && singleRI);
    if (index && !(last==='\r' && ch==='\n') && (!attached || breaks.test(last))) {
      yield s.slice(start,index);
      start=index;
    }
    singleRI=ri && !singleRI;
    join=cp===0x200d && pict;
    if (!extend) pict=picture.test(ch);
    index+=ch.length;
    last=ch;
  }
  if (index) yield s.slice(start);
}

// Some Intl implementations copy the input at every segment. Bound that
// input, carry the unfinished last cluster, and grow only for a giant cluster.
function* units(s) {
  if (!segmenter) { yield* fallback(s); return; }
  const block=2048;
  let start=0, size=block;
  while (start<s.length) {
    let end=Math.min(s.length,start+size);
    if (end<s.length && /[\ud800-\udbff]/.test(s[end-1])) end--;
    let last;
    for (const part of segmenter.segment(s.slice(start,end))) {
      if (last) yield last.segment;
      last=part;
    }
    if (end===s.length) { yield last.segment; return; }
    if (last.index===0) size*=2;
    else { start+=last.index; size=block; }
  }
}

export function graphemes(text) {
  return Array.from(units(clean(text)));
}

export function splitWishes(text) {
  const screens=[];
  for (const line of clean(text).split(breaks)) {
    if (!ink.test(line)) continue;
    const page=[];
    for (const glyph of units(line)) {
      page.push(glyph);
      if (page.length===16) {
        if (page.some(g=>ink.test(g))) screens.push(page.join(''));
        page.length=0;
      }
    }
    if (page.some(g=>ink.test(g))) screens.push(page.join(''));
  }
  return screens;
}
