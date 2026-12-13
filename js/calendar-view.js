import {preferredCollect} from './collect-preference.js';
export const links = JSON.parse(document.getElementById('calendar-links').textContent);
const names = {
    10: 'The Epiphany', 11: 'The Baptism of Our Lord', 20: 'World Mission Sunday',
    21: 'Transfiguration Sunday', 47: 'Good Shepherd Sunday', 49: 'Rogation Sunday',
    52: 'The Day of Pentecost', 84: 'Christ the King', 90: 'The Holy Name of Jesus'
};
export const nameFor = id => names[id] || links[id].title.split(' (')[0];
export const collectFor = id => preferredCollect(links[id], id);

// Single-stroke outlines share the Advent candle's 20 × 24 viewBox.
const seasonIcons = {
    Advent: 'M6 21V10h8v11M3 21h14M10 8C5 7 9 4 10 1c1 3 5 6 0 7Z',
    Christmas: 'M2 11h16l-4 6H6ZM6 21l8-4M14 21l-8-4M10 2v6M7 5h6',
    Epiphany: 'M10 1l2 8 7 2-7 2-2 9-2-9-7-2 7-2ZM3 4l2 2M17 4l-2 2M3 18l2-2M17 18l-2-2',
    Lent: 'M10 3v15M4 8h12M4 21q6-2 12 0',
    'Holy Week': 'M3 22L17 2Q18 15 6 18Q4 7 17 2M9 13l-1-4M9 13l5-1M12 9V6M12 9l4-1',
    Easter: 'M1 17h18M5 17a5 5 0 0 1 10 0M10 4v4M3 7l2 3M17 7l-2 3M1 12l2 1M19 12l-2 1M5 21h10',
    Ascension: 'M10 2v10M6 6h8M5 21a3.5 3.5 0 1 1 1-7 4.5 4.5 0 0 1 8 0 3.5 3.5 0 1 1 1 7Z',
    Pentecost: 'M9 2C12 9 2 10 3 16a7 7 0 0 0 14-1q0-3-2-6l-2 3Q14 6 9 2ZM10 22q-5-2 0-8 5 6 0 8Z',
    'Trinity Season': 'M15 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0M11 15a5 5 0 1 1-10 0 5 5 0 1 1 10 0M19 15a5 5 0 1 1-10 0 5 5 0 1 1 10 0'
};

export function renderSeason(link, season) {
    link.href = '/tag/' + encodeURIComponent(season) + '/';
    link.querySelector('span').textContent = 'Prayers for ' + season;
    link.querySelector('path').setAttribute('d', seasonIcons[season] || '');
}

export function renderRelated(list, prayers) {
    list.replaceChildren();
    for (const [path,title,source] of prayers) {
        const link = document.createElement('a');
        link.href = '/' + path;
        const label = document.createElement('span');
        label.textContent = title.split(' — ').slice(-1)[0];
        const book = document.createElement('small');
        book.textContent = source;
        link.append(label, book);
        list.append(link);
    }
}

export function followToday(render) {
    // Refresh at local midnight, including tabs restored from the back/forward cache.
    let timer, rendered;
    function refresh() {
        const date = new Date();
        if (date.toDateString() !== rendered) {
            render(date);
            rendered = date.toDateString();
        }
        clearTimeout(timer);
        const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate()+1);
        timer = setTimeout(refresh, midnight - date + 100);
    }
    refresh();
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', refresh);
}
