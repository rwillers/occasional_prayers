import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import * as pagefind from '../_build_pelican/pagefind/pagefind.js';

test('Willers finds exactly the three attributed prayers in the generated index', async t => {
    // Exercise the generated browser search engine and its real index files offline.
    t.mock.method(globalThis, 'fetch', async url => new Response(await readFile(new URL(url))));
    await pagefind.options({baseUrl: '/'});
    const {results} = await pagefind.search('Willers');
    assert.equal(results.length, 3);
    const prayers = await Promise.all(results.map(result => result.data()));
    assert.deepEqual(prayers.map(p => p.url).sort(), [
        '/other/2.html',
        '/other/3.html',
        '/other/altar-prayer.html',
    ]);
    for (const prayer of prayers) assert.equal(prayer.meta.attribution, 'Ryan Willers');
});

test('TEC 1979 collects have distinct search filters and matching source pages', async t => {
    t.mock.method(globalThis, 'fetch', async url => new Response(await readFile(new URL(url))));
    await pagefind.options({baseUrl: '/'});
    const search = await readFile('_build_pelican/search.html', 'utf8');
    const {collection} = await pagefind.filters();
    for (const rite of ['Traditional', 'Contemporary']) {
        const edition = 'The Episcopal Church (US, 1979) — Collects (' + rite + ')';
        assert.ok(search.includes('value="' + edition + '">TEC 1979 — Collects (' + rite + ')</option>'));
        assert.equal(collection[edition], 158);
        const {results} = await pagefind.search('Advent', {filters: {collection: edition}});
        const pages = await Promise.all(results.map(result => result.data()));
        const base = '/tec1979collects-' + rite.toLowerCase() + '/';
        assert.ok(pages.some(page => page.url === base + '1.html'));
        assert.ok(pages.every(page => page.url.startsWith(base)));
    }
});

test('TEC 1979 collection labels distinguish occasional prayers and both rites', async () => {
    const search = await readFile('_build_pelican/search.html', 'utf8');
    const labels = ['Occasional Prayers', 'Collects (Traditional)', 'Collects (Contemporary)'];
    for (const label of labels) assert.ok(search.includes('>TEC 1979 — ' + label + '</option>'));
    for (const file of ['index.html', 'collections/index.html']) {
        const html = await readFile('_build_pelican/' + file, 'utf8');
        for (const label of labels) assert.ok(html.includes('>TEC (1979) — ' + label + '</a>'));
    }
});
