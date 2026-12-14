import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {gzipSync, gunzipSync} from 'node:zlib';

const read = path => readFileSync('_build_pelican/' + path);
const packageBytes = read('library.bin');
const metadata = JSON.parse(read('library.json'));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

test('package reproduces every page, local asset and search file', () => {
    assert.equal(digest(packageBytes), metadata.version);
    assert.equal(packageBytes.length, metadata.bytes);
    const raw = gunzipSync(packageBytes);
    assert.equal(raw.length, metadata.expanded);
    const start = raw.readUInt32BE() + 4;
    const files = JSON.parse(raw.subarray(4, start));
    const paths = readdirSync('_build_pelican', {recursive: true, withFileTypes: true})
        .filter(entry => entry.isFile())
        .map(entry => (entry.parentPath ?? entry.path).slice('_build_pelican'.length) + '/' + entry.name)
        .filter(path => /\.html$|^\/(css|images|js|pagefind)\/|^\/(manifest.json|favicon.ico)$/.test(path));
    assert.deepEqual(Object.keys(files).sort(), paths.sort());
    for (const [path, [offset, length]] of Object.entries(files)) {
        assert.ok(raw.subarray(start + offset, start + offset + length).equals(read(path.slice(1))), path);
    }
    assert.match(files['/js/today.js'][2], /javascript/);
    const footer = read('offline.html').toString().split('<footer>')[1];
    assert.match(footer, /Occasions.*Collections.*Saved Prayers.*Offline Access.*About/s);
    assert.doesNotMatch(footer, /Bluesky/);
    assert.match(read('about.html').toString(), /bsky.app/);
});

function startWorker(storage, fetch) {
    const listeners = {};
    const origin = 'https://example.org';
    const self = {location: {origin}, addEventListener: (name, handler) => listeners[name] = handler};
    runInNewContext(read('sw.js').toString(), {
        self, fetch, crypto, Blob, Response, URL, DecompressionStream,
        caches: {
            match: () => storage.entry?.clone(),
            has: () => !!storage.entry,
            delete: () => delete storage.entry,
            open: () => ({keys: () => storage.entry ? [true] : [], put(key, entry) {
                if (storage.full) throw new DOMException('Full', 'QuotaExceededError');
                storage.entry = entry;
            }})
        }
    });
    return {
        async send(data) {
            let done, result;
            listeners.message({data, ports: [{postMessage: value => result = value}], waitUntil: p => done = p});
            await done;
            return result;
        },
        get(path) {
            let result;
            listeners.fetch({request: {url: origin + path, method: 'GET', mode: 'navigate'},
                respondWith: p => result = p});
            return result;
        }
    };
}

test('cold start, failed and successful replacements, eviction and removal', async () => {
    const storage = {};
    let meta = metadata, payload = packageBytes, downloads = 0;
    const fetch = url => {
        if (url === '/library.json') return Response.json(meta);
        if (typeof url !== 'string') throw Error('Offline');
        downloads++;
        return new Response(payload);
    };
    let worker = startWorker(storage, fetch);
    assert.equal((await worker.send('size')).bytes, metadata.bytes);
    assert.equal(downloads, 0);
    assert.ok((await worker.send('download')).updated);
    worker = startWorker(storage, fetch);
    assert.ok((await worker.send('status')).date);
    await worker.send('download');
    assert.equal(downloads, 1);
    for (const [path, file] of [
        ['/', 'index.html'], ['/collections/', 'collections/index.html'],
        ['/tag/At%20Times%20of%20Prayer%20and%20Worship/', 'tag/At Times of Prayer and Worship/index.html'],
        ['/search?q=test', 'search.html'], ['/other/2.html?occasion=Advent', 'other/2.html'],
        ['/pagefind/pagefind.js?v=1.6.0', 'pagefind/pagefind.js']
    ]) assert.equal(await (await worker.get(path)).text(), read(file).toString());
    assert.equal((await worker.get('/missing')).status, 503);
    const previous = storage.entry;
    const replacement = gzipSync(gunzipSync(packageBytes), {level: 1});
    meta = {...metadata, version: digest(replacement), bytes: replacement.length};
    payload = replacement.subarray(0, 10);
    assert.ok((await worker.send('download')).error);
    payload = Buffer.from(replacement);
    payload[20] ^= 1;
    assert.ok((await worker.send('download')).error);
    storage.full = true;
    payload = replacement;
    assert.equal((await worker.send('download')).error, 'QuotaExceededError');
    assert.equal(storage.entry, previous);
    assert.equal(await (await worker.get('/')).text(), read('index.html').toString());
    storage.full = false;
    assert.ok((await worker.send('download')).updated);
    assert.equal(storage.entry.headers.get('version'), meta.version);
    delete storage.entry;
    assert.ok(!(await worker.send('status')).date);
    assert.ok((await worker.send('download')).updated);
    await worker.send('remove');
    assert.equal(storage.entry, undefined);
    assert.equal((await worker.get('/')).status, 503);
});

test('browser opt-in, standalone first launch, reconnect and removal preference', async () => {
    for (const mode of ['browser', 'standalone', 'apple']) {
        const controls = {'offline-status': {}, download: {}, 'remove-download': {}};
        const events = {};
        const values = new Map([['saved-prayers', 'keep']]);
        const storage = {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)};
        const actions = [];
        let date;
        const active = {postMessage(action, [port]) {
            actions.push(action);
            if (action === 'download') date = new Date().toISOString();
            if (action === 'remove') date = undefined;
            port.postMessage({date, bytes: metadata.bytes});
        }};
        const navigator = {standalone: mode === 'apple', onLine: true,
            serviceWorker: {controller: active, ready: {active}}};
        const launch = () => runInNewContext(read('js/offline.js').toString(), {
            navigator, localStorage: storage, sessionStorage: storage,
            matchMedia: () => ({matches: mode === 'standalone'}),
            window: {caches: {}, DecompressionStream, addEventListener(name, fn) { events[name] = fn; }},
            document: {getElementById: id => controls[id], addEventListener() {}},
            MessageChannel, setTimeout, clearTimeout
        });
        await launch();
        if (mode === 'browser') {
            assert.deepEqual(actions, ['status', 'size']);
            await controls.download.onclick();
        }
        assert.equal(actions.at(-1), 'download');
        assert.match(controls['offline-status'].textContent, /Available offline/);
        navigator.onLine = false;
        await events.offline();
        assert.equal(actions.at(-1), 'status');
        navigator.onLine = true;
        await events.online();
        assert.equal(actions.at(-1), 'download');
        await controls['remove-download'].onclick();
        await launch();
        assert.equal(actions.at(-1), 'size');
        assert.equal(values.get('saved-prayers'), 'keep');
        await controls.download.onclick();
        assert.equal(actions.at(-1), 'download');
    }
});

test('calendar shares the home page data and all prayer links resolve offline', () => {
    const data = html => html.match(/<script id="calendar-links"[^>]*>(.*?)<\/script>/s)[1];
    const calendar = read('calendar.html').toString();
    assert.match(calendar, /data-pagefind-ignore="all"/);
    assert.equal(data(calendar), data(read('index.html').toString()));
    const links = JSON.parse(data(calendar));
    for (let id = 1; id <= 118; id++) {
        assert.ok(links[id].title);
        read('acna2019collects/' + id + '.html');
        for (const [path] of links[id].related) read(path);
    }
    for (const season of ['Advent','Christmas','Epiphany','Lent','Holy Week','Easter','Ascension','Pentecost','Trinity Season']) {
        read('tag/' + season + '/index.html');
    }
});

test('published language links pair all TEC 1979 collects without beta modernization', () => {
    for (const [current, other] of [['Traditional', 'Contemporary'], ['Contemporary', 'Traditional']]) {
        for (let id = 1; id <= 158; id++) {
            const html = read('tec1979collects-' + current.toLowerCase() + '/' + id + '.html').toString();
            assert.match(html, /data-language-modernization="false"/);
            assert.doesNotMatch(html, /language-modernization" class|toggleLanguageModern/);
            assert.ok(html.includes('aria-current="page">' + current + '</span>'));
            assert.ok(html.includes('href="/tec1979collects-' + other.toLowerCase() + '/' + id + '.html">' + other + '</a>'));
        }
    }
    const prayer = read('tec1979/84.html').toString();
    assert.match(prayer, /data-language-modernization="true"/);
    assert.match(prayer, /id="toggleLanguageModern"/);
    assert.doesNotMatch(prayer, /published-language/);
});

test('1928 retains the book order, traditional seasons and OP formatting controls', () => {
    const index = read('tec1928collects/index.html').toString();
    assert.match(index, /<h2>Pre-Lenten Season<\/h2>/);
    assert.match(index, /<h2>Trinity Season<\/h2>/);
    const ids = [...index.matchAll(/class="entry" href="\/tec1928collects\/(\d+)\.html"/g)];
    assert.deepEqual(ids.map(m => Number(m[1])), Array.from({length: 107}, (_, i) => i + 1));
    const saint = read('tec1928collects/99.html').toString();
    assert.match(saint, /data-language-modernization="true"/);
    assert.doesNotMatch(saint, /published-language/);
    assert.ok(saint.includes('[Saint <em>N.</em>]'));
    assert.ok(read('tec1928collects/107.html').toString().includes('grant <em>him</em> an entrance'));
});

test('1979 additional prayers retain order, related collects and editable fields', () => {
    const index = read('tec1979/index.html').toString();
    const ids = [...index.matchAll(/class="entry" href="\/tec1979\/(\d+)\.html"/g)];
    assert.deepEqual(ids.map(m => Number(m[1])), Array.from({length: 163}, (_, i) => i + 1));
    for (const rite of ['traditional', 'contemporary']) {
        for (const id of [135, 136, 143, 144, 145, 151, 157, 158]) {
            const path = 'tec1979collects-' + rite + '/' + id + '.html';
            assert.ok(index.includes('href="../' + path + '"'));
            assert.ok(read(path).length);
        }
    }
    const vigil = read('tec1979/105.html').toString();
    assert.equal(vigil.split('<em>brother</em> <em>N.</em>.</strong>').length - 1, 5);
    assert.match(read('tec1979/85.html').toString(), /restore <em>him<\/em> to health/);
    assert.ok(read('tec1979/89.html').toString().includes('child <em>N.</em>. Relieve'));
    assert.ok(read('tec1979/104.html').toString().includes('servant <em>N.</em>. Acknowledge'));
    assert.match(read('tec1979/94.html').toString(), /where he lives and reigns/);
    assert.match(read('tec1979/102.html').toString(), /Good Lord, deliver <em>him<\/em>/);
    assert.match(read('tec1979/142.html').toString(), /we thine unworthy servants/);
    assert.match(read('tec1979/163.html').toString(), /we your unworthy servants/);
});
