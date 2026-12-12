// ACNA 2019 Collects of the Christian Year. Numbers are the site's stable
// acna2019collects file IDs, not printed page numbers. No feast transfers.
const fixed = new Map([
    [101,90], [106,10], [118,91], [125,92],
    [202,93], [224,94], [319,95], [325,96], [425,97],
    [501,98], [531,99], [611,100], [624,101], [629,102],
    [722,103], [725,104], [806,105], [815,106], [824,107],
    [914,108], [921,109], [929,110], [1018,111], [1023,112],
    [1028,113], [1101,114], [1130,85], [1221,86],
    [1224,5], [1225,6], [1226,87], [1227,88], [1228,89]
]);

// Gregorian Easter (Meeus/Jones/Butcher).
function easter(year, day) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100;
    const f = Math.floor((b + 8) / 25);
    const h = (19*a + b - Math.floor(b/4) - Math.floor((b-f+1)/3) + 15) % 30;
    const l = (32 + 2*(b%4) + 2*Math.floor(c/4) - h - c%4) % 7;
    const m = Math.floor((a + 11*h + 22*l) / 451);
    const n = h + l - 7*m + 114;
    return day(Math.floor(n/31), n%31 + 1);
}

export function calendarFor(date) {
    // Read the visitor's local date once, then count civil days without DST gaps.
    const year = date.getFullYear();
    const month = date.getMonth() + 1, dom = date.getDate();
    const day = (m,d) => Date.UTC(year, m-1, d) / 86400000;
    const today = day(month,dom);
    const weekday = (d) => ((d + 4) % 7 + 7) % 7;
    const sunday = today - weekday(today);
    const advent = day(12,3) - weekday(day(12,3));
    const offset = today - easter(year,day);
    const week = offset - weekday(today);
    const onSunday = today === sunday;

    function season() {
        if (today >= day(12,25) || today < day(1,6)) return 'Christmas';
        if (today >= advent) return 'Advent';
        if (offset < -46) return 'Epiphany';
        if (offset < -7) return 'Lent';
        if (offset < 0) return 'Holy Week';
        if (offset < 39) return 'Easter';
        if (offset < 49) return 'Ascension';
        if (offset < 56) return 'Pentecost';
        return 'Trinity Season';
    }

    function weeklyCollect() {
        if (today >= day(12,25) || today < day(1,6)) {
            const christmas = today >= day(12,25) ? day(12,25) : day(0,25);
            if (sunday <= christmas) return 6;
            return sunday - christmas <= 6 ? 7 : 9;
        }
        if (today >= advent) return 1 + (sunday - advent)/7;
        if (offset < -46) {
            if (sunday <= day(1,6)) return 10;
            if (week === -49) return 21;
            if (week === -56) return 20;
            const number = Math.ceil((sunday - day(1,6))/7);
            return number <= 4 ? 10 + number : 11 + number;
        }
        if (offset < -42) return 22;
        if (offset < -7) return 23 + (week+42)/7;
        if (offset < 0) return 28 + offset + 7;
        if (offset === 0) return 37;
        if (offset < 7) return 38 + offset;
        if (offset < 39) return 44 + week/7;
        if (offset < 42) return 50;
        if (offset < 49) return 51;
        if (offset === 49) return 52;
        if (offset === 56) return 54;
        // Weekdays after Pentecost and Trinity take the dated proper.
        const proper = 1 + Math.floor((sunday - day(5,8))/7);
        return 54 + proper + (proper >= 26 ? 1 : 0); // 80 is All Saints.
    }

    const weekly = weeklyCollect();
    const fixedId = fixed.get(month * 100 + dom);
    const principal = offset === -46 || (offset >= -7 && offset <= 6) ||
        [39,49,56].includes(offset) || today === advent - 7;
    const winter = advent + 14;
    const autumn = day(9,14) + (3 - weekday(day(9,14)) + 6) % 7 + 1;
    const ember = [-39,-37,-36,52,54,55].includes(offset) ||
        [3,5,6].includes(today-winter) || [0,2,3].includes(today-autumn);
    const special = ember ? 115 : offset >= 36 && offset <= 38 ? 117 : null;
    const observed = [
        principal && weekly, fixedId, special,
        onSunday && [11,20,21,47,49].includes(weekly) && weekly
    ].filter(Boolean);
    const collect = observed[0] || weekly;
    return {season: season(), collect, observed, weekly};
}

// Local noon keeps calendar navigation independent of UTC offsets and DST.
export function dateKey(date) {
    const pad = n => String(n).padStart(2, '0');
    return [date.getFullYear(), pad(date.getMonth()+1), pad(date.getDate())].join('-');
}

export function selectedDate(search, today) {
    const key = new URLSearchParams(search).get('date');
    if (!/^[1-9]\d{3}-\d\d-\d\d$/.test(key)) return today;
    const date = new Date(key + 'T12:00:00');
    return dateKey(date) === key ? date : today;
}

export function changeMonth(date, month, year = date.getFullYear()) {
    const last = new Date(year, month+1, 0).getDate();
    return new Date(year, month, Math.min(last, date.getDate()), 12);
}

export function monthDays(date) {
    const year = date.getFullYear(), month = date.getMonth();
    const length = new Date(year, month+1, 0).getDate();
    return Array.from({length}, (_, i) => new Date(year, month, i+1, 12));
}
