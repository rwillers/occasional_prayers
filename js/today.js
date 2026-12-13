import {calendarFor} from './calendar.js';
import {links, nameFor, collectFor, renderSeason, renderRelated, followToday} from './calendar-view.js';

const get = id => document.getElementById(id);
function render(date) {
    const {season, collect, observed} = calendarFor(date);
    const daily = links[collect];
    if (!daily) return;
    renderSeason(get('season'), season);

    const feast = get('observance');
    feast.hidden = !observed.length;
    feast.textContent = observed.length ? nameFor(collect) : '';
    const primary = get('collect');
    const target = collectFor(collect);
    primary.href = '/' + target.url;
    primary.title = target.title;
    primary.setAttribute('aria-label', 'Collect of the Day, ' + target.title);

    const also = get('also-today');
    also.replaceChildren();
    for (const id of observed.slice(1)) {
        const link = document.createElement('a');
        link.href = '/' + collectFor(id).url;
        link.textContent = nameFor(id);
        also.append('Also today · ', link);
    }
    const details = get('related-day');
    details.hidden = !observed.length || !daily.related.length;
    details.open = false;
    renderRelated(get('day-list'), details.hidden ? [] : daily.related);
    get('today').hidden = false;
}

followToday(render);

window.addEventListener('pageshow', event => {
    if (event.persisted) render(new Date());
});
window.addEventListener('storage', () => render(new Date()));
