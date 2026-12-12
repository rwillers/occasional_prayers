export const links = JSON.parse(document.getElementById('calendar-links').textContent);
const names = {
    10: 'The Epiphany', 11: 'The Baptism of Our Lord', 20: 'World Mission Sunday',
    21: 'Transfiguration Sunday', 47: 'Good Shepherd Sunday', 49: 'Rogation Sunday',
    52: 'The Day of Pentecost', 84: 'Christ the King', 90: 'The Holy Name of Jesus'
};
export const nameFor = id => names[id] || links[id].title.split(' (')[0];
export const collectPath = id => '/acna2019collects/' + id + '.html';

export const seasonPath = season => '/tag/' + encodeURIComponent(season) + '/';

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
