import {calendarFor} from './calendar.js';

const get = id => document.getElementById(id);
const links = JSON.parse(get('calendar-links').textContent);
const names = {
    10: 'The Epiphany', 11: 'The Baptism of Our Lord', 20: 'World Mission Sunday',
    21: 'Transfiguration Sunday', 47: 'Good Shepherd Sunday', 49: 'Rogation Sunday',
    52: 'The Day of Pentecost', 84: 'Christ the King', 90: 'The Holy Name of Jesus'
};
const nameFor = id => names[id] || links[id].title.split(' (')[0];
const collectPath = id => '/acna2019collects/' + id + '.html';

function render(date) {
    const {season, collect, observed} = calendarFor(date);
    const daily = links[collect];
    if (!daily) return;
    const seasonal = get('season');
    seasonal.href = '/tag/' + encodeURIComponent(season) + '/';
    seasonal.querySelector('span').textContent = 'Prayers for ' + season;

    const feast = get('observance');
    feast.hidden = !observed.length;
    feast.textContent = observed.length ? nameFor(collect) : '';
    const primary = get('collect');
    primary.href = collectPath(collect);
    primary.title = daily.title;
    primary.setAttribute('aria-label', 'Collect of the Day, ' + daily.title);

    const also = get('also-today');
    also.replaceChildren();
    for (const id of observed.slice(1)) {
        const link = document.createElement('a');
        link.href = collectPath(id);
        link.textContent = nameFor(id);
        also.append('Also today · ', link);
    }
    const details = get('related-day');
    details.hidden = !observed.length || !daily.related.length;
    details.open = false;
    const list = get('day-list');
    list.replaceChildren();
    if (!details.hidden) {
        for (const [path,title,source] of daily.related) {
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
    get('today').hidden = false;
}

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
