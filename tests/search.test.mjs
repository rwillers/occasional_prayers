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
