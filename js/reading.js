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
    const dialog = get('share-options');
    const preview = get('card-preview');
    const status = get('card-status');
    const cardButton = get('share-card');
    const url = location.origin + location.pathname;
    let generation = 0;
    let cards = [];

    function resetCards() {
        generation++;
        for (const link of preview.children) URL.revokeObjectURL(link.href);
        preview.replaceChildren();
        cards = [];
        cardButton.disabled = true;
        cardButton.hidden = false;
        cardButton.textContent = 'Share prayer card';
        status.textContent = '';
    }
    dialog.onclose = () => { if (!dialog.open) resetCards(); };

    // Prepare files before the share tap so Safari still has user activation.
    get('share').onclick = async () => {
        fallback.hidden = true;
        message.textContent = '';
        resetCards();
        const current = generation;
        dialog.showModal();
        status.textContent = 'Preparing prayer card…';
        const title = document.querySelector('.reading h1').textContent.trim();
        const attribution = document.querySelector('.imprint em')?.textContent;
        const credit = [attribution, document.querySelector('.trail a:last-child').textContent].filter(Boolean).join(' · ');
        try {
            const files = await prayerCards(passage, title, credit);
            if (current !== generation || !dialog.open) return;
            cards = files;
            for (const [i, file] of files.entries()) {
                const link = document.createElement('a');
                link.href = URL.createObjectURL(file);
                link.download = file.name;
                const image = new Image();
                image.alt = 'Download ' + title + ' — card ' + (i + 1) + ' of ' + files.length;
                image.src = link.href;
                link.append(image);
                preview.append(link);
            }
            const multiple = files.length > 1;
            status.textContent = multiple ? files.length + ' cards · Scroll sideways to preview' : '';
            if (navigator.share && navigator.canShare?.({files})) {
                cardButton.textContent = multiple ? 'Share ' + files.length + ' prayer cards' : 'Share prayer card';
            } else if (multiple) {
                showDownloads();
                return;
            } else {
                cardButton.textContent = 'Download prayer card';
            }
            cardButton.disabled = false;
        } catch {
            status.textContent = 'Couldn’t prepare the card. You can still share the text or link.';
            cardButton.hidden = true;
        }
    };

    function showDownloads() {
        cardButton.hidden = true;
        status.textContent = cards.length > 1
            ? 'Scroll sideways and tap each card to download it.'
            : 'Tap the card to download it.';
    }

    cardButton.onclick = async () => {
        if (!navigator.share || !navigator.canShare?.({files: cards})) {
            preview.firstElementChild.click();
            return;
        }
        try {
            await navigator.share({files: cards});
            dialog.close();
        } catch (error) {
            if (error.name !== 'AbortError') showDownloads();
        }
    };

    async function share(data, value, success) {
        dialog.close();
        if (navigator.share) {
            try {
                await navigator.share(data);
                return;
            } catch (error) {
                if (error.name === 'AbortError') return;
            }
        }
        await copy(value, success);
    }
    get('share-text').onclick = () => {
        const text = passage.innerText.trim();
        return share({text}, text, 'Prayer copied.');
    };
    get('share-link').onclick = () => share({title: document.title, url}, url, 'Prayer link copied.');
})();
