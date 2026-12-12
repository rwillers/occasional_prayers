import {calendarFor} from './calendar.js';
import {links, nameFor, collectPath, seasonPath, renderRelated, followToday} from './calendar-view.js';

const get = id => document.getElementById(id);
function render(date) {
    const {season, collect, observed} = calendarFor(date);
    const daily = links[collect];
    if (!daily) return;
    const seasonal = get('season');
    seasonal.href = seasonPath(season);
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
    renderRelated(get('day-list'), details.hidden ? [] : daily.related);
    get('today').hidden = false;
}

followToday(render);
