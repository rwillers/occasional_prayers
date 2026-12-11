(() => {
    const get = id => document.getElementById(id);
    const passage = document.querySelector('.passage');
    const neighbors = JSON.parse(get('neighbors').textContent);
    const requested = new URLSearchParams(location.search).get('occasion');
    const topic = requested && Object.hasOwn(neighbors, requested) ? requested : '';
    let adjacent = neighbors[topic] || [];
    let viewId = '';
    if (topic) {
        const [index, current] = document.querySelectorAll('.trail a');
        index.href = '/tag/';
        index.textContent = 'Occasions';
        current.href = '/tag/' + encodeURIComponent(topic) + '/';
        current.textContent = topic;
        if (location.hash.startsWith('#view-')) {
            try {
                const view = JSON.parse(sessionStorage.getItem('occasion-list:' + topic));
                const currentPath = location.pathname.replace(/\.html$/, '');
                const position = view?.paths.findIndex(path => path.replace(/\.html$/, '') === currentPath) ?? -1;
                if (position >= 0 && view.id === location.hash) {
                    viewId = view.id;
                    current.hash = viewId;
                    adjacent = [view.paths[position-1], view.paths[position+1]];
                    current.textContent = topic + ' (filtered)';
                }
            } catch { /* Use the complete occasion when storage is unavailable. */ }
        }
    }
    adjacent.forEach((path, i) => {
        if (!path) return;
        const link = get(i ? 'next' : 'prev');
        link.href = path + (topic ? '?occasion=' + encodeURIComponent(topic) + viewId : '');
        link.hidden = false;
    });

    let size = 0;
    try { size = Number(localStorage.getItem('prayer-size')) || 0; } catch {}
    function resize(delta) {
        size = Math.max(-2, Math.min(5, size + delta));
        passage.style.setProperty('--step', size);
        get('smaller').disabled = size === -2;
        get('larger').disabled = size === 5;
        try { localStorage.setItem('prayer-size', size); } catch {}
    }
    resize(0);
    get('smaller').onclick = () => resize(-1);
    get('larger').onclick = () => resize(1);

    const message = get('feedback');
    const fallback = get('manual-copy');
    async function copy(text, success) {
        fallback.hidden = true;
        try {
            await navigator.clipboard.writeText(text);
            message.textContent = success;
        } catch {
            message.textContent = 'Copy the selected text below.';
            fallback.hidden = false;
            fallback.value = text;
            fallback.select();
        }
    }
    get('copy').onclick = () => copy(passage.innerText.trim(), 'Prayer copied.');
    get('share').onclick = async () => {
        const url = location.origin + location.pathname;
        fallback.hidden = true;
        message.textContent = '';
        if (navigator.share) {
            try {
                await navigator.share({title: document.title, url});
                return;
            } catch (error) {
                if (error.name === 'AbortError') return;
            }
        }
        await copy(url, 'Prayer link copied.');
    };
})();
