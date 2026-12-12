(() => {
    const box = document.querySelector('.refine');
    const query = box.querySelector('input');
    const source = box.querySelector('#topic-source');
    const section = box.querySelector('#topic-section');
    const count = document.querySelector('.listing-bar [role=status]');
    const reset = document.querySelector('#reset-topic');
    const empty = document.querySelector('#empty-topic');
    const normalize = text => text.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
    const sources = new Map();
    const rows = Array.from(document.querySelectorAll('.topic-row'), link => {
        const label = link.querySelector('.source');
        const key = link.pathname.split('/')[1];
        sources.set(key, label.textContent + (key === 'acna2019collects' ? ' Collects' : ''));
        return {
            link, key,
            parts: link.dataset.title.split(' — ').map(s => s.replace(/ \(\d+\)$/, '')),
            text: normalize(link.textContent + ' ' + label.title + ' ' + link.dataset.text)
        };
    });
    if (sources.size > 1) {
        for (const [key, name] of sources) source.add(new Option(name, key));
        source.hidden = false;
    }
    // Find repeated headings in source order, ignoring isolated titles.
    for (const depth of [0, 1]) {
        const counts = new Map();
        for (const {parts} of rows) {
            const heading = parts[depth];
            if (heading) counts.set(heading, (counts.get(heading) || 0) + 1);
        }
        const groups = [...counts].filter(([,size]) => size >= 3);
        if (groups.length < 2 || groups.reduce((sum, [,n]) => sum + n, 0) < rows.length / 2) continue;
        const names = new Set(groups.map(([name]) => name));
        for (const item of rows) {
            const name = item.parts[depth];
            item.group = names.has(name) ? name : 'Other prayers';
        }
        for (const name of new Set(rows.map(row => row.group))) section.add(new Option(name, name));
        section.hidden = false;
        break;
    }
    // Filter words stay in this tab. A short-lived fragment identifies the list
    // for the reader without putting personal search terms in a shared URL.
    const topic = document.querySelector('.catalog h1').textContent;
    const storageKey = 'occasion-list:' + topic;
    let saved = history.state?.filters;
    if (!saved && location.hash.startsWith('#view-')) {
        try {
            const view = JSON.parse(sessionStorage.getItem(storageKey));
            if (view?.id === location.hash) saved = view.filters;
        } catch { /* Storage is optional. */ }
    }
    if (saved) {
        query.value = saved.query;
        source.value = saved.source;
        section.value = saved.section;
    }
    function filters() {
        return {query: query.value, source: source.value, section: section.value};
    }
    document.querySelector('.catalog').addEventListener('click', event => {
        const link = event.target.closest('.topic-row');
        if (!link) return;
        const state = filters();
        history.replaceState({filters: state, path: link.pathname}, '');
        link.hash = '';
        if (reset.hidden) return;
        try {
            const id = '#view-' + Date.now().toString(36);
            const paths = rows.filter(row => !row.link.hidden).map(row => row.link.pathname);
            sessionStorage.setItem(storageKey, JSON.stringify({id, filters: state, paths}));
            link.hash = id;
        } catch { /* Fall back to the complete occasion. */ }
    });

    function update() {
        const terms = normalize(query.value).split(' ');
        let shown = 0;
        for (const row of rows) {
            const matches = (!source.value || source.value === row.key)
                && (!section.value || section.value === row.group)
                && terms.every(term => row.text.includes(term));
            row.link.hidden = !matches;
            if (matches) shown++;
        }
        reset.hidden = !(query.value || source.value || section.value);
        empty.hidden = shown > 0;
        count.textContent = reset.hidden ? rows.length + ' prayers' : shown + ' of ' + rows.length + ' prayers';
    }
    function change() {
        update();
        history.replaceState({filters: filters()}, '', location.pathname + location.search);
    }
    reset.onclick = () => {
        query.value = source.value = section.value = '';
        change();
        query.focus();
    };
    box.hidden = false;
    box.addEventListener('input', change);
    update();
    if (history.state?.path && history.state.scrollY == null) {
        const previous = rows.find(row => row.link.pathname === history.state.path);
        if (previous && !previous.link.hidden) {
            previous.link.focus({preventScroll: true});
            previous.link.scrollIntoView({block: 'center'});
        }
    }
    window.addEventListener('pageshow', update);
})();
