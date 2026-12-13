import {setupPreference} from './collect-preference.js';
import {calendarFor, dateKey, selectedDate, changeMonth, monthDays} from './calendar.js';
import {links, nameFor, collectFor, renderSeason, renderRelated, followToday} from './calendar-view.js';

const get = id => document.getElementById(id);
const days = get('days'), month = get('month'), year = get('year');
const fullDate = new Intl.DateTimeFormat('en-US', {dateStyle: 'full'});
const months = new Intl.DateTimeFormat('en-US', {month: 'long'});
for (let i=0; i<12; i++) month.add(new Option(months.format(new Date(2000,i)), i));

const shortNames = {
    11: 'Baptism of Our Lord', 20: 'World Mission', 21: 'Transfiguration',
    47: 'Good Shepherd', 49: 'Rogation', 51: 'After Ascension', 52: 'Pentecost',
    88: 'St John', 90: 'Holy Name', 91: 'Confession of Peter', 92: 'Conversion of Paul',
    93: 'Presentation', 98: 'Philip & James', 101: 'Nativity of John',
    102: 'Peter & Paul', 106: 'St Mary', 110: 'Michael & All Angels',
    112: 'James of Jerusalem', 113: 'Simon & Jude'
};
const compactNames = {
    10: 'Epiph.', 11: 'Baptism', 20: 'Mission', 21: 'Transfig.', 22: 'Ash Wed',
    32: 'Maundy Thu', 34: 'Holy Sat', 47: 'Shep. Sun', 49: 'Rog. Sun',
    50: 'Asc. Day', 51: 'After Asc.', 52: 'Pent.', 54: 'Trinity',
    84: 'Christ the King', 89: 'Holy Inn.', 91: 'Conf. Peter', 92: 'Conv. Paul',
    93: 'Pres.', 94: 'Matthias', 96: 'Annunc.', 98: 'Philip & James',
    99: 'Visit.', 100: 'St Barn.', 101: 'St John', 103: 'Mary Magd.',
    105: 'Transfig.', 107: 'St Barth.', 109: 'St Matt.', 110: 'Michael',
    112: 'James Jer.', 114: 'All Saints', 117: 'Rog. Day'
};
function label(id) {
    const name = nameFor(id);
    const sunday = name.match(/^The (\w+) Sunday (?:in|of) (\w+)$/);
    if (sunday && !shortNames[id]) {
        const ordinals = ['First','Second','Third','Fourth','Fifth','Sixth','Seventh','Eighth'];
        return sunday[2] + ' ' + (ordinals.indexOf(sunday[1])+1);
    }
    return shortNames[id] || name.replace(/^The /, '').replace(/^Saint /, 'St ')
        .replace(/^(...).+ of (Holy|Easter) Week$/, '$2 $1');
}

function renderSelection(date) {
    const {season, collect, observed} = calendarFor(date);
    get('date').textContent = fullDate.format(date);
    const results = get('observances'), prayers = get('prayers');
    results.replaceChildren();
    prayers.replaceChildren();
    for (const id of [collect, ...observed.slice(1)]) {
        const row = document.createElement('div');
        const link = document.createElement('a');
        const target = collectFor(id);
        link.href = '/' + target.url;
        link.textContent = target.title;
        row.append(id === collect ? 'Collect of the Day' : 'Also observed', link);
        results.append(row);
        if (!observed.length || !links[id].related.length) continue;
        const group = document.createElement('details');
        group.className = 'related-day';
        const summary = document.createElement('summary');
        summary.textContent = 'More prayers for ' + nameFor(id).replace(/^The /, 'the ');
        const list = document.createElement('div');
        list.className = 'day-list';
        renderRelated(list, links[id].related);
        group.append(summary, list);
        prayers.append(group);
    }
    renderSeason(get('season'), season);
}

let selected;
function render() {
    const today = new Date();
    selected = selectedDate(location.search, today);
    month.value = selected.getMonth();
    year.value = selected.getFullYear();
    get('previous').disabled = year.value === year.min && month.value === '0';
    get('next').disabled = year.value === year.max && month.value === '11';
    days.replaceChildren();
    for (const date of monthDays(selected)) {
        const {observed, collect} = calendarFor(date);
        const ids = observed.length ? observed : date.getDay() === 0 ? [collect] : [];
        const button = document.createElement('button');
        const active = date.getDate() === selected.getDate();
        if (date.getDate() === 1) button.style.gridColumnStart = date.getDay()+1;
        if (dateKey(date) === dateKey(today)) button.setAttribute('aria-current', 'date');
        button.setAttribute('aria-pressed', active);
        button.tabIndex = active ? 0 : -1;
        button.setAttribute('aria-label', [fullDate.format(date), ...ids.map(nameFor)].join(', '));
        button.textContent = date.getDate();
        if (ids.length) {
            const text = document.createElement('span');
            text.textContent = label(collect);
            const compact = document.createElement('span');
            compact.textContent = compactNames[collect] || text.textContent
                .replace('Christmas', 'Christm.').replace('Epiphany', 'Epiph.').replace('Sunday', 'Sun');
            button.append(text, compact);
            if (ids.length > 1) {
                const extra = document.createElement('small');
                extra.textContent = '+' + (ids.length-1);
                button.append(extra);
            }
        }
        button.onclick = () => choose(date, true);
        days.append(button);
    }
    renderSelection(selected);
    get('browser').hidden = false;
}

function choose(date, focus = false) {
    if (date && (date.getFullYear() < 1000 || date.getFullYear() > 9999)) return;
    const url = new URL(location.href);
    if (date) url.searchParams.set('date', dateKey(date));
    else url.searchParams.delete('date');
    if (url.href !== location.href) history.pushState(null, '', url);
    render();
    if (focus) days.querySelector('[aria-pressed=true]').focus();
}

get('previous').onclick = () => choose(changeMonth(selected, selected.getMonth()-1));
get('next').onclick = () => choose(changeMonth(selected, selected.getMonth()+1));
get('jump').onclick = () => choose(null);
month.onchange = () => choose(changeMonth(selected, Number(month.value)));
year.onchange = () => {
    if (year.validity.valid) choose(changeMonth(selected, selected.getMonth(), year.valueAsNumber));
    else year.value = selected.getFullYear();
};
year.onkeydown = event => {
    if (event.key === 'Enter') year.blur();
};
days.onkeydown = event => {
    const offsets = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7,
        Home: -selected.getDay(), End: 6-selected.getDay()};
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'PageUp' || event.key === 'PageDown') {
        event.preventDefault();
        choose(changeMonth(selected, selected.getMonth() + (event.key === 'PageUp' ? -1 : 1)), true);
    } else if (Object.hasOwn(offsets, event.key)) {
        event.preventDefault();
        choose(new Date(selected.getFullYear(), selected.getMonth(), selected.getDate()+offsets[event.key], 12), true);
    }
};
window.addEventListener('popstate', render);
followToday(render);
setupPreference(get('collect-default'), () => renderSelection(selected));
