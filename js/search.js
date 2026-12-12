(() => {
    const get = id => document.getElementById(id);
    const input = get('search-query');
    const filter = get('edition');
    const status = get('search-status');
    const more = get('more');
    const list = get('matches');
    let token = 0, hits = [], timer, shown = 0;

    function appendWords(node, words, positions, start, end) {
        for (let i = start; i < end; i++) {
            if (i > start) node.append(' ');
            if (positions.has(i)) {
                const mark = document.createElement('mark');
                mark.textContent = words[i];
                node.append(mark);
            } else node.append(words[i]);
        }
    }

    function render(hit, index) {
        const article = document.createElement('article');
        const link = document.createElement('a');
        link.href = hit.url;
        const positions = new Set(hit.locations);
        const titleWords = hit.meta.title.trim().split(/\s+/);
        const title = document.createElement('h2');
        title.id = 'match-' + (shown + index);
        appendWords(title, titleWords, positions, 0, titleWords.length);
        link.setAttribute('aria-labelledby', title.id);
        const edition = document.createElement('div');
        edition.className = 'source';
        edition.id = title.id + '-source';
        link.setAttribute('aria-describedby', edition.id);
        edition.textContent = [hit.meta.attribution, hit.meta.edition || hit.meta.source]
            .filter(Boolean).join(' · ');
        const snippet = document.createElement('p');
        // Indexed text is the title, prayer, then the short source label.
        const words = hit.content.trim().split(/\s+/);
        const first = titleWords.length;
        const last = words.length - (hit.meta.source ? hit.meta.source.trim().split(/\s+/).length : 0);
        const match = hit.locations.find(i => i >= first && i < last) ?? first;
        const start = Math.max(first, Math.min(match - 10, last - 32));
        const end = Math.min(start + 32, last);
        if (start > first) snippet.append('… ');
        appendWords(snippet, words, positions, start, end);
        if (end < last) snippet.append('…');
        link.append(title, edition, snippet);
        article.append(link);
        return article;
    }

    // Save the opened row on this history entry, so Back also works without a page cache.
    list.addEventListener('click', event => {
        const link = event.target.closest('a');
        if (link) history.replaceState({shown, path: link.pathname}, '');
    });

    async function load(limit = 10) {
        const current = token;
        more.disabled = true;
        try {
            const page = await Promise.all(hits.slice(shown, shown + limit).map(hit => hit.data()));
            if (current !== token) return;
            list.append(...page.map(render));
            shown += page.length;
            more.hidden = shown >= hits.length;
        } catch {
            if (current === token) {
                status.textContent = 'Could not load prayers. Please try again.';
                more.hidden = false;
            }
        } finally {
            if (current === token) more.disabled = false;
        }
    }

    async function search(restore = null) {
        clearTimeout(timer);
        const current = ++token;
        const q = input.value.trim();
        const url = new URL(location.href);
        for (const [key, value] of [['q', q], ['collection', filter.value]]) {
            if (value) url.searchParams.set(key, value);
            else url.searchParams.delete(key);
        }
        history.replaceState(restore, '', url);
        list.replaceChildren();
        get('no-results').hidden = true;
        shown = 0;
        more.hidden = true;
        if (q.length < 3) {
            status.textContent = 'Enter at least three characters.';
            return;
        }
        status.textContent = 'Searching…';
        try {
            const index = await import('/pagefind/pagefind.js?v=1.6.0');
            const options = filter.value ? {filters: {collection: filter.value}} : {};
            const response = await index.search(q, options);
            if (current !== token) return;
            hits = response.results;
            status.textContent = hits.length ? hits.length + (hits.length === 1 ? ' result' : ' results')
                : filter.value ? 'No matches. Try all collections.' : 'No matches. Try another word or phrase.';
            if (!hits.length) {
                get('no-results').hidden = false;
                return;
            }
            await load(restore?.shown || 10);
            if (current === token && restore?.path && document.activeElement === document.body) {
                const previous = [...list.querySelectorAll('a')].find(a => a.pathname === restore.path);
                previous?.focus({preventScroll: true});
                if (restore.scrollY != null) window.scrollTo(0, restore.scrollY);
                else previous?.scrollIntoView({block: 'center'});
            }
        } catch {
            if (current === token) {
                status.textContent = 'Search unavailable. Please reload and try again.';
                get('no-results').hidden = false;
            }
        }
    }
    more.onclick = () => load();
    get('search-form').onsubmit = event => { event.preventDefault(); search(); };
    input.oninput = () => {
        ++token;
        list.replaceChildren();
        more.hidden = true;
        clearTimeout(timer);
        timer = setTimeout(search, 180);
    };
    filter.onchange = () => search();
    const params = new URLSearchParams(location.search);
    input.value = params.get('q') || '';
    filter.value = params.get('collection') || '';
    if (filter.selectedIndex < 0) filter.selectedIndex = 0;
    search(history.state);
})();
