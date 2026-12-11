(() => {
    const select = selector => document.querySelector(selector);
    const menu = select('#menu');
    const quick = select('#quick');
    const finder = select('.finder');
    const input = select('#search-query') || select('.finder input');
    const results = select('.suggestions');
    const matches = results || select('#matches');
    let timer, revision = 0;
    function dismiss() {
        revision++;
        clearTimeout(timer);
        timer = null;
        results.hidden = true;
    }
    const closeMenu = () => menu.setAttribute('aria-expanded', 'false');
    menu.onclick = () => {
        if (quick) quick.hidden = true;
        const opening = menu.getAttribute('aria-expanded') !== 'true';
        menu.setAttribute('aria-expanded', String(opening));
        if (opening) select('#navigation a').focus();
    };
    select('#navigation').onclick = closeMenu;
    const viaTopic = select('[data-topic]') && new URLSearchParams(location.search).get('occasion');
    function highlight() {
        const [occasions, collections, about] = document.querySelectorAll('#navigation a');
        for (const link of [occasions, collections, about]) link.removeAttribute('aria-current');
        if (viaTopic || location.pathname.startsWith('/tag/')) occasions.setAttribute('aria-current', 'location');
        else if (location.pathname.startsWith('/collections/') || select('.collection-index') || location.hash === '#collections' || select('[data-section-key]:not([data-section-key=""])')) collections.setAttribute('aria-current', 'location');
        else if (location.pathname === '/about.html') about.setAttribute('aria-current', 'page');
    }
    highlight();
    window.addEventListener('hashchange', highlight);
    function focusSearch() {
        closeMenu();
        if (quick) quick.hidden = false;
        input.focus();
    }
    select('#find').onclick = event => {
        event.preventDefault();
        if (quick && !quick.hidden) quick.hidden = true;
        else focusSearch();
    };
    document.addEventListener('keydown', event => {
        if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        // Use native link focus so Enter, Tab and opening in a new tab work normally.
        const inList = matches && matches.contains(event.target);
        const atSearch = event.target === input || event.target.matches('.field button') || (!results && event.target === document.body);
        if ((inList || atSearch) && !matches.hidden &&
            (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            const links = Array.from(matches.querySelectorAll('a[href]'));
            if (!links.length) return;
            event.preventDefault();
            const index = links.indexOf(event.target);
            const down = event.key === 'ArrowDown';
            const next = down ? Math.min(index + 1, links.length - 1)
                : index < 0 ? links.length - 1 : index - 1;
            const target = links[next] || input;
            target.focus({preventScroll: true});
            target.scrollIntoView({block: 'nearest'});
            return;
        }
        if (event.key === '/' &&
            !event.target.matches('input,textarea,select,[contenteditable]')) {
            event.preventDefault();
            focusSearch();
        }
        if (event.key === 'Escape') {
            if (results && (!results.hidden || timer)) {
                event.preventDefault();
                dismiss();
                input.focus();
            } else if (inList) {
                input.focus();
            } else if (quick && !quick.hidden) {
                quick.hidden = true;
                select('#find').focus();
            } else if (menu.getAttribute('aria-expanded') === 'true') {
                closeMenu();
                menu.focus();
            }
        }
    });

    if (finder) {
        const short = matchMedia('(max-width:640px)');
        const full = input.placeholder;
        const resize = () => input.placeholder = short.matches ? 'Search prayers' : full;
        short.addEventListener('change', resize);
        resize();
        document.addEventListener('pointerdown', e => { if (!finder.contains(e.target)) dismiss(); });
        // A pointer can move focus to a containing main/body before click fires.
        // Dismiss outside pointer presses above, and genuine keyboard exits here.
        document.addEventListener('focusin', e => {
            if (!finder.contains(e.target) && !e.target.contains(finder)) dismiss();
        });
        input.oninput = () => {
            dismiss();
            const query = input.value.trim();
            if (query.length < 3) return;
            const current = revision;
            timer = setTimeout(async () => {
                timer = null;
                results.hidden = false;
                results.textContent = 'Searching…';
                try {
                    const index = await import('/pagefind/pagefind.js?v=1.6.0');
                    const response = await index.search(query);
                    const hits = await Promise.all(response.results.slice(0, short.matches ? 3 : 4).map(hit => hit.data()));
                    if (current !== revision) return;
                    results.textContent = hits.length ? '' : 'No prayers found. Try another word or phrase.';
                    if (!hits.length) {
                        const browse = document.createElement('a');
                        browse.href = '/tag/';
                        browse.textContent = 'Browse all occasions';
                        results.append(browse);
                    }
                    for (const hit of hits) {
                        const link = document.createElement('a');
                        link.href = hit.url;
                        link.textContent = hit.meta.title;
                        const source = document.createElement('small');
                        source.textContent = [hit.meta.attribution, hit.meta.source].filter(Boolean).join(' · ');
                        link.append(source);
                        results.append(link);
                    }
                    if (response.results.length > hits.length) {
                        const more = document.createElement('a');
                        more.className = 'see-all';
                        more.href = finder.action + '?q=' + encodeURIComponent(query);
                        more.textContent = 'View all results';
                        results.append(more);
                    }
                } catch {
                    if (current === revision) results.textContent = 'Suggestions unavailable. Press Search to try the full index.';
                }
            }, 220);
        };
    }

    // Limit history to this tab, and only store local prayer paths and titles.
    try {
        const key = 'recent-prayers';
        const recent = JSON.parse(sessionStorage.getItem(key) || '[]');
        const panel = select('#recent');
        if (select('[data-section-key]:not([data-section-key=""]) [data-pagefind-body]')) {
            const entry = {
                path: location.pathname + location.search,
                title: select('.reading h1').textContent,
                source: select('[data-pagefind-meta="source"]').textContent
            };
            sessionStorage.setItem(key, JSON.stringify([entry, ...recent.filter(p => p.path.split('?')[0] !== location.pathname)].slice(0,4)));
        }
        function showRecent() {
            const items = JSON.parse(sessionStorage.getItem(key) || '[]');
            panel.hidden = !items.length;
            const links = panel.querySelector('.topics');
            links.replaceChildren();
            for (const item of items) {
                const link = document.createElement('a');
                link.href = item.path;
                link.textContent = item.title;
                if (item.source) {
                    const source = document.createElement('small');
                    source.textContent = item.source;
                    link.append(source);
                }
                links.append(link);
            }
        }
        if (panel) {
            window.addEventListener('pageshow', showRecent);
            panel.querySelector('button').onclick = () => {
                sessionStorage.removeItem(key);
                for (const name of Object.keys(sessionStorage)) {
                    if (name.startsWith('occasion-list:')) sessionStorage.removeItem(name);
                }
                showRecent();
            };
        }
    } catch { /* Storage can be disabled. */ }
})();
