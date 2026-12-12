(async () => {
    const status = document.getElementById('offline-status');
    const primary = document.getElementById('download');
    const remove = document.getElementById('remove-download');
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const preference = 'offline-library';
    const unsupported = 'Offline access requires a supported browser with site storage enabled.';
    let notice, timer, busy = false, hiddenAt, worker, nextAction = 'download';

    function display(message, temporary = false) {
        if (status) {
            status.textContent = message;
            return;
        }
        if (!notice) {
            notice = document.createElement('div');
            notice.id = 'offline-notice';
            notice.setAttribute('role', 'status');
            if (standalone) document.querySelector('header').after(notice);
            else document.body.append(notice);
        }
        clearTimeout(timer);
        notice.textContent = message;
        if (temporary) timer = setTimeout(() => notice.textContent = '', 4500);
    }

    function enabled() {
        const saved = localStorage.getItem(preference);
        return saved === 'on' || (standalone && saved !== 'off');
    }

    try {
        if (!status && !enabled()) return;
        if (!('serviceWorker' in navigator && 'DecompressionStream' in window && 'caches' in window))
            throw Error();
        localStorage.getItem(preference);
        if (!navigator.serviceWorker.controller) await navigator.serviceWorker.register('/sw.js');
        worker = (await navigator.serviceWorker.ready).active;
    } catch {
        if (status) display(unsupported);
        return;
    }

    function request(action) {
        return new Promise(resolve => {
            const {port1, port2} = new MessageChannel();
            let timeout;
            function finish(result) {
                clearTimeout(timeout);
                port1.close();
                resolve(result);
            }
            function reset() {
                clearTimeout(timeout);
                timeout = setTimeout(() => finish({error: 'Timeout'}), 90000);
            }
            reset();
            port1.onmessage = ({data}) => {
                reset();
                if (data.checking) {
                    if (status) display('Checking for updates…');
                } else if (data.percent !== undefined) {
                    if (status || !data.date) {
                        const verb = data.date ? 'Updating' : 'Downloading';
                        display(data.percent === 100 ? 'Verifying download…' : verb + ' prayer book · ' + data.percent + '%');
                    }
                } else finish(data);
            };
            worker.postMessage(action, [port2]);
        });
    }

    async function refresh(action = 'auto') {
        if (busy) return;
        busy = true;
        if (status) primary.disabled = remove.disabled = true;
        try {
            if (action === 'remove') localStorage.setItem(preference, 'off');
            if (action === 'download') localStorage.setItem(preference, 'on');
            const state = await request(action === 'remove' ? 'remove' : 'status');
            let result = state;
            const due = Date.now() - Number(sessionStorage.getItem('offline-checked')) > 3600000;
            const check = action === 'download' || (enabled() && (!state.date || due || action === 'check'));
            if (!state.error && navigator.onLine && check) {
                if (!state.date) {
                    display('Preparing prayers for offline use…');
                    navigator.storage?.persist?.().catch(() => {});
                }
                result = await request('download');
                if (!result.error) {
                    sessionStorage.setItem('offline-checked', Date.now());
                }
            } else if (!state.error && status && !state.date && navigator.onLine) {
                result = await request('size');
            }
            const date = result.date || state.date;
            if (!status) {
                if (result.updated && !state.date) display('All prayers are available offline.', true);
                if (result.error && !state.date) display('Couldn’t download prayers. See Offline Access to retry.', true);
                return;
            }
            let message = date ? 'Available offline. Last updated ' +
                new Date(date).toLocaleDateString(undefined, {dateStyle: 'long'}) + '.' : '';
            if (result.error) {
                const reason = result.error === 'QuotaExceededError' ?
                    'Free up some storage space and try again.' : 'Check your connection and browser storage settings.';
                message += ' Couldn’t ' + (action === 'remove' ? 'remove the download. ' :
                    date ? 'update the prayer book. ' : 'prepare the download. ') + reason;
            } else if (!navigator.onLine) {
                message += date ? ' Reconnect to check for updates.' : 'Connect to the internet to download the prayer book.';
            } else if (!date) {
                message = 'Download size · ' + (result.bytes / 1e6).toFixed(1) + ' MB';
            } else if (action === 'download' && !result.updated) {
                message += ' Your copy is up to date.';
            }
            display(message.trim());
            nextAction = result.error && !date && !enabled() ? 'auto' : 'download';
            primary.textContent = result.error ? 'Try again' : date ? 'Check for updates' : 'Download for offline use';
            primary.hidden = false;
            primary.disabled = !navigator.onLine;
            remove.hidden = !date;
            remove.disabled = false;
        } catch {
            display(unsupported, true);
        } finally {
            busy = false;
        }
    }

    if (status) {
        primary.onclick = () => refresh(nextAction);
        remove.onclick = () => refresh('remove');
    }
    window.addEventListener('online', () => refresh('check'));
    window.addEventListener('offline', () => refresh());
    window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
    window.addEventListener('storage', event => { if (event.key === preference) refresh(); });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) hiddenAt = Date.now();
        else if (Date.now() - hiddenAt > 3600000) refresh('check');
    });
    return refresh();
})();
