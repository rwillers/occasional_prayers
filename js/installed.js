(() => {
    const root = document.documentElement;
    if (!root.classList.contains('installed')) return;
    const get = id => document.getElementById(id);
    const back = get('return');
    const tab = location.pathname === '/' ? 0 : get('matches') ? 2 : get('saved-empty') ? 3 : 1;

    // Pass context only to the next matching navigation in this tab. Keep the
    // actual list state on its history entry, including search depth and filters.
    const key = 'prayer-return';
    let from = history.state?.from;
    try {
        const pending = JSON.parse(sessionStorage.getItem(key));
        sessionStorage.removeItem(key);
        if (back && pending?.to === location.pathname && pending.url === document.referrer &&
            performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
            from = pending.from;
            history.replaceState({...history.state, from}, '');
        }
    } catch { /* Direct launches and blocked storage use the collection link. */ }

    const tabs = get('tabs');
    tabs.children[from?.tab ?? tab].setAttribute('aria-current', 'location');
    new ResizeObserver(() => root.style.setProperty('--tabs', tabs.offsetHeight + 'px')).observe(tabs);
    if (from && back) {
        back.href = from.url;
        back.textContent = 'Back to ' + from.label;
        back.onclick = event => {
            if (modified(event)) return;
            event.preventDefault();
            history.go(-from.depth);
        };
    }

    function modified(event) {
        return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    }

    const prayerLinks = [
        '.suggestions a:has(small)', '#matches a', '.collection-index .entry', '.topic-row', '.turns a', '#published-language a',
        '#saved .topics a', '#recent .topics a', '#collect', '#observances a', '.day-list a'
    ].join(', ');
    document.addEventListener('click', event => {
        const link = event.target.closest(prayerLinks);
        if (!link || event.defaultPrevented || modified(event) || link.origin !== location.origin) return;
        let context;
        if (back) {
            if (!from) return;
            context = {...from, depth: from.depth + 1};
        } else {
            const suggestions = link.closest('.suggestions');
            const title = document.querySelector('h1')?.textContent.trim();
            const label = suggestions ? 'search' : ['home', title, 'search', 'Saved'][tab];
            context = {tab, label, url: location.href, depth: 1};
            history.replaceState({
                ...history.state, path: link.pathname, scrollY,
                section: document.querySelector('.collection-index select')?.value,
                suggestion: suggestions && {
                    query: document.querySelector('.finder input').value, offset: suggestions.scrollTop
                }
            }, '');
        }
        try {
            sessionStorage.setItem(key, JSON.stringify({from: context, to: link.pathname,
                url: location.href.split('#')[0]}));
        } catch { /* Native history still works. */ }
    });

    // Search restores after Pagefind has rebuilt the results.
    if (!back && !get('matches')) window.addEventListener('pageshow', async () => {
        const state = history.state;
        if (state?.scrollY == null || state.suggestion) return;
        const jump = document.querySelector('.collection-index select');
        if (jump && state.section) jump.value = state.section;
        await document.fonts.ready;
        const row = [...get('content').querySelectorAll('a[href]')].find(a => a.pathname === state.path);
        const details = row?.closest('details');
        if (details) details.open = true;
        row?.focus({preventScroll: true});
        window.scrollTo(0, state.scrollY);
    });

    if (!back) return;
    const passage = document.querySelector('.passage');
    const sizes = document.querySelector('.size-control');
    const controls = get('reader-tools');
    const awake = get('awake');
    const status = get('awake-status');
    let lock, pending = false, enabled = false, away = false;
    awake.hidden = !navigator.wakeLock;

    function wanted() {
        return enabled && !away && !document.hidden && root.classList.contains('reader');
    }

    async function syncLock() {
        if (!wanted()) {
            lock?.release().catch(() => {});
            lock = null;
            status.textContent = '';
            return;
        }
        if (pending || lock) return;
        pending = true;
        try {
            const acquired = await navigator.wakeLock.request('screen');
            if (!wanted()) {
                acquired.release().catch(() => {});
                return;
            }
            lock = acquired;
            status.textContent = 'Screen awake';
            lock.addEventListener('release', () => {
                if (lock !== acquired) return;
                lock = null;
                status.textContent = wanted() ? 'Wake lock released' : '';
            });
        } catch {
            if (wanted()) status.textContent = 'Couldn’t keep screen awake';
        } finally {
            pending = false;
        }
    }

    function setAwake(value) {
        enabled = value;
        awake.setAttribute('aria-pressed', String(value));
        syncLock();
    }
    awake.onclick = () => setAwake(!enabled);
    document.addEventListener('visibilitychange', syncLock);
    window.addEventListener('pagehide', () => { away = true; syncLock(); });
    window.addEventListener('pageshow', () => { away = false; syncLock(); });

    function read(active) {
        const top = passage.getBoundingClientRect().top;
        const atStart = scrollY === 0;
        root.classList.toggle('reader', active);
        if (active) controls.insertBefore(sizes, awake);
        else {
            setAwake(false);
            get('format-controls').after(sizes);
        }
        get(active ? 'exit-reader' : 'expand').focus({preventScroll: true});
        if (!atStart) window.scrollBy(0, passage.getBoundingClientRect().top - top);
    }
    get('expand').onclick = () => read(true);
    get('exit-reader').onclick = () => read(false);
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && root.classList.contains('reader')) read(false);
    });
})();
