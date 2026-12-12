// One Cache entry holds the complete edition. Cache.put replaces it atomically.
const CACHE = 'occasional-prayers-v1';
const KEY = '/offline-library';
let current;
let queue = Promise.resolve();

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

async function unpack(blob) {
    const size = new DataView(await blob.slice(0, 4).arrayBuffer()).getUint32(0);
    const start = 4 + size;
    const files = JSON.parse(await blob.slice(4, start).text());
    let end = start;
    for (const [offset, length] of Object.values(files)) {
        if (start + offset !== end || !Number.isSafeInteger(length) || length < 0)
            throw Error('Invalid directory');
        end += length;
    }
    if (end !== blob.size || !files['/index.html'] || !files['/offline.html'] ||
        !files['/pagefind/pagefind-entry.json']) throw Error('Incomplete library');
    return {blob, files, start};
}

async function readLibrary() {
    const stored = await caches.match(KEY, {cacheName: CACHE});
    if (!stored) return null;
    return {
        version: stored.headers.get('version'),
        date: stored.headers.get('updated'),
        ...await unpack(await stored.blob())
    };
}

function library() {
    return current ??= readLibrary();
}

async function serve(request, url) {
    try {
        const edition = await library();
        if (edition) {
            const path = decodeURIComponent(url.pathname);
            const entry = edition.files[path] || edition.files[path + '.html'] ||
                edition.files[path.replace(/\/?$/, '/index.html')];
            if (entry) {
                const [offset, length, type] = entry;
                const begin = edition.start + offset;
                return new Response(edition.blob.slice(begin, begin + length), {
                    headers: {'Content-Type': type}
                });
            }
        }
    } catch { /* A missing or unreadable copy must not block online access. */ }
    try {
        return await fetch(request);
    } catch {
        if (request.mode !== 'navigate') return Response.error();
        return new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
            <meta name="viewport" content="width=device-width,initial-scale=1">
            <title>Offline · Occasional Prayers</title><h1>You’re offline</h1>
            <p>This page isn’t available offline. Try again when connected.</p>
            <a href="/">Occasional Prayers</a>`, {status: 503, headers: {'Content-Type': 'text/html'}});
    }
}

self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);
    if (event.request.method === 'GET' && url.origin === self.location.origin &&
        !['/library.bin', '/library.json', '/sw.js'].includes(url.pathname))
        event.respondWith(serve(event.request, url));
});

async function download(meta, progress) {
    const response = await fetch('/library.bin?v=' + meta.version, {cache: 'no-store'});
    if (!response.ok) throw Error('Download failed');
    const reader = response.body.getReader();
    const bytes = new Uint8Array(meta.bytes);
    let received = 0, next = 0;
    while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        bytes.set(value, received);
        received += value.length;
        const percent = Math.floor(received * 100 / bytes.length);
        if (percent >= next) {
            progress(percent);
            next = percent + 5;
        }
    }
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    const version = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
    if (received !== meta.bytes || version !== meta.version) throw Error('Invalid download');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const blob = await new Response(stream).blob();
    if (blob.size !== meta.expanded) throw Error('Invalid size');
    const edition = await unpack(blob);
    const date = new Date().toISOString();
    const cache = await caches.open(CACHE);
    await cache.put(KEY, new Response(blob, {headers: {version, updated: date}}));
    current = Promise.resolve({...edition, version, date});
    return date;
}

async function manage(action, port) {
    const send = data => port.postMessage(data);
    let date;
    try {
        if (action === 'remove') {
            await caches.delete(CACHE);
            current = undefined;
        }
        // The browser can evict stored data while this worker is still alive.
        if (action === 'status' && current) {
            const present = await caches.has(CACHE) && (await (await caches.open(CACHE)).keys(KEY)).length;
            if (!present) current = undefined;
        }
        const installed = await library().catch(() => null);
        date = installed?.date;
        if (action === 'status' || action === 'remove') return send({date});
        send({date, checking: true});
        const response = await fetch('/library.json', {cache: 'no-store'});
        if (!response.ok) throw Error('Metadata unavailable');
        const meta = await response.json();
        if (!/^[a-f0-9]{64}$/.test(meta.version) || !Number.isSafeInteger(meta.bytes) ||
            meta.bytes <= 0 || !Number.isSafeInteger(meta.expanded)) throw Error('Invalid metadata');
        if (action === 'size' || meta.version === installed?.version)
            return send({date, bytes: meta.bytes});
        const updated = await download(meta, percent => send({date, percent}));
        send({date: updated, updated: true});
    } catch (error) {
        send({date, error: error.name});
    }
}

self.addEventListener('message', event => {
    if (!event.ports[0] || !['status', 'size', 'download', 'remove'].includes(event.data)) return;
    queue = queue.catch(() => {}).then(() => manage(event.data, event.ports[0]));
    event.waitUntil(queue);
});
