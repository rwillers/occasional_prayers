import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/prayer-card.js', import.meta.url), 'utf8');
const paginate = vm.runInNewContext(source + '\npaginatePrayer');
const rows = n => Array.from({length: n}, () => ({gap: 0, parts: [{text: 'word'}]}));

test('prefers a nearby sentence or paragraph boundary to a mid-clause split', () => {
    const lines = rows(24);
    lines[10].parts[0].text = 'Lord.';
    assert.equal(paginate(lines, 78, 1500)[0].length, 11);
    lines[13].gap = 30;
    assert.equal(paginate(lines, 78, 1500)[0].length, 13);
});

test('keeps lines in order, respects paragraph spacing and balances the closing card', () => {
    for (let n = 1; n <= 150; n++) {
        const lines = rows(n);
        lines.forEach((line, i) => { if (i % 4 === 0) line.gap = 30; });
        const pages = paginate(lines, 78, 1500);
        const actual = Array.from(pages.flat());
        assert.equal(actual.length, n);
        actual.forEach((line, i) => assert.equal(line, lines[i]));
        for (const page of pages) {
            assert.ok(n === 1 || page.length > 1);
            assert.ok(page.reduce((h, line, i) => h + 78 + (i ? line.gap : 0), 0) <= 1500);
        }
    }
});
