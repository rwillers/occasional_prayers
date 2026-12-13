const key = 'daily-collect';
const editions = ['acna2019collects', 'tec1979collects-traditional', 'tec1979collects-contemporary'];

export function preference() {
    try {
        const value = localStorage.getItem(key);
        if (editions.includes(value)) return value;
    } catch {}
    return editions[0];
}

export function preferredCollect(entry, id, edition = preference()) {
    const versions = entry.versions;
    if (versions && editions.slice(1).includes(edition)) {
        const match = versions[edition] || Object.values(versions)[0];
        if (match) return match;
    }
    return {url: 'acna2019collects/' + id + '.html', title: entry.title};
}

export function setupPreference(control, onChange) {
    const picker = control.tagName === 'SELECT';
    const status = document.getElementById('collect-status');
    function refresh() {
        const current = preference();
        status.textContent = '';
        if (picker) {
            control.value = current;
        } else {
            control.hidden = control.value === current;
            if (control.hidden) status.textContent = '✓ Your default for daily collects';
        }
        onChange?.();
    }
    control.addEventListener(picker ? 'change' : 'click', () => {
        try {
            localStorage.setItem(key, control.value);
        } catch {
            refresh();
            status.textContent = 'Could not save your preference in this browser.';
            return;
        }
        refresh();
    });
    window.addEventListener('pageshow', refresh);
    window.addEventListener('storage', event => {
        if (!event.key || event.key === key) refresh();
    });
    refresh();
}
