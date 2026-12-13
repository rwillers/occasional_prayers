import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calendarFor, dateKey, selectedDate, changeMonth, monthDays} from '../js/calendar.js';

const on = iso => calendarFor(new Date(iso + 'T12:00:00'));

test('Christmas, Epiphany and Advent across calendar years', () => {
    for (const [day, id] of Object.entries({
        '2026-11-22':84, '2026-11-28':84, '2026-11-29':1, '2026-12-11':2,
        '2026-12-16':115, '2026-12-24':5, '2026-12-25':6, '2026-12-29':7,
        '2027-01-01':90, '2027-01-03':9, '2027-01-06':10, '2027-01-10':11,
        '2027-01-31':20, '2027-02-07':21, '2027-02-10':22
    })) assert.equal(on(day).collect, id, day);
});

test('Holy Week, Easter, Ascension, Pentecost and dated weekday propers', () => {
    for (const [day, id] of Object.entries({
        '2026-02-18':22, '2026-02-25':115, '2026-03-25':96, '2026-03-29':28,
        '2026-04-02':32, '2026-04-03':33, '2026-04-04':34, '2026-04-05':37,
        '2026-04-06':39, '2026-04-11':44, '2026-04-12':45, '2026-05-11':117,
        '2026-05-14':50, '2026-05-16':50, '2026-05-17':51, '2026-05-24':52,
        '2026-05-25':57, '2026-05-27':115, '2026-05-31':54, '2026-06-01':58,
        '2026-09-16':115, '2026-11-01':114, '2026-11-02':81
    })) assert.equal(on(day).collect, id, day);
});

test('collisions retain the nominal feast without transferring it', () => {
    assert.deepEqual(on('2027-03-25').observed, [32,96]);
    assert.deepEqual(on('2026-05-31').observed, [54,99]);
    assert.deepEqual(on('2024-04-08').observed, []);
});

test('every dated ACNA holy day agrees with its source title', () => {
    for (let id=85; id<=114; id++) {
        const text = readFileSync(new URL('../acna2019collects/'+id+'.md', import.meta.url), 'utf8');
        const date = text.match(/^title: .*\(([A-Za-z]+ \d+)\)/m)[1];
        assert(calendarFor(new Date(date + ', 2026 12:00')).observed.includes(id),date);
    }
});

test('400-year sweep produces valid weekly and daily IDs, including leap days', () => {
    const ids = new Set();
    for (let year=2000; year<2400; year++) {
        for (let d=new Date(year,0,1,12); d.getFullYear()===year; d.setDate(d.getDate()+1)) {
            const {weekly,collect} = calendarFor(d);
            assert(Number.isInteger(weekly) && weekly>=1 && weekly<=84 && weekly!==80);
            assert(collect && collect<=117);
            ids.add(collect);
        }
    }
    for (const id of ids) readFileSync(new URL('../acna2019collects/'+id+'.md', import.meta.url));
});

test('date links accept only real local calendar dates', () => {
    const today = new Date(2026,11,31,23);
    for (const search of ['', '?date=bad', '?date=2026-02-29', '?date=2027-13-01', '?date=2027-3-1']) {
        assert.equal(selectedDate(search, today), today);
    }
    const date = selectedDate('?date=2027-03-25', today);
    assert.equal(dateKey(date), '2027-03-25');
    assert.deepEqual(calendarFor(date).observed, [32,96]);
    assert.deepEqual(on('2026-11-01').observed, [114]);
});

test('month navigation clamps leap days and crosses year boundaries', () => {
    const jan = new Date(2028,0,31);
    assert.equal(dateKey(changeMonth(jan, -1)), '2027-12-31');
    assert.equal(dateKey(changeMonth(jan, 12)), '2029-01-31');
    assert.equal(dateKey(changeMonth(jan, 1, 2027)), '2027-02-28');
    const leap = changeMonth(jan, 1);
    assert.equal(dateKey(leap), '2028-02-29');
    assert.equal(monthDays(leap).length, 29);
    const march = monthDays(new Date(2027,2,25));
    assert.equal(march[0].getDay(), 1);
    assert.equal(march.length, 31);
    assert.equal(dateKey(march[30]), '2027-03-31');
});

test('the seasonal prayer link changes its icon, label and destination together', async () => {
    globalThis.document = {getElementById: () => ({textContent: '{}'})};
    const {renderSeason} = await import('../js/calendar-view.js').finally(() => {
        delete globalThis.document;
    });
    const span = {};
    const path = {setAttribute(name, value) { this[name] = value; }};
    const link = {querySelector: selector => ({span, path})[selector]};
    const seasons = new Set();
    for (let day = 1; day <= 365; day++) {
        seasons.add(calendarFor(new Date(2026, 0, day, 12)).season);
    }
    const icons = new Set();
    for (const season of seasons) {
        renderSeason(link, season);
        assert.equal(span.textContent, 'Prayers for ' + season);
        assert.equal(link.href, '/tag/' + encodeURIComponent(season) + '/');
        assert.match(path.d, /^M/, season);
        icons.add(path.d);
    }
    assert.equal(icons.size, seasons.size);
});

test('daily collect choice is explicit, persistent and falls back by language', async t => {
    const {preferredCollect, setupPreference} = await import('../js/collect-preference.js');
    const traditional = 'tec1979collects-traditional';
    const contemporary = 'tec1979collects-contemporary';
    const versions = {
        [traditional]: {url: traditional + '/36.html'},
        [contemporary]: {url: contemporary + '/36.html'}
    };
    const entry = {title: 'Easter Day', versions};
    const current = () => preferredCollect(entry, 37).url;
    const saved = new Map();
    const status = {};
    const globals = {
        localStorage: {getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value)},
        document: {getElementById: () => status},
        window: new EventTarget()
    };
    for (const [name, value] of Object.entries(globals)) {
        const original = Object.getOwnPropertyDescriptor(globalThis, name);
        Object.defineProperty(globalThis, name, {value, configurable: true});
        t.after(() => {
            if (original) Object.defineProperty(globalThis, name, original);
            else delete globalThis[name];
        });
    }
    const button = Object.assign(new EventTarget(), {tagName: 'BUTTON', value: traditional});
    setupPreference(button);
    assert.equal(current(), 'acna2019collects/37.html');
    button.dispatchEvent(new Event('click'));
    assert.equal(current(), traditional + '/36.html');
    assert.equal(button.hidden, true);
    const picker = Object.assign(new EventTarget(), {tagName: 'SELECT'});
    setupPreference(picker);
    assert.equal(picker.value, traditional);
    picker.value = contemporary;
    picker.dispatchEvent(new Event('change'));
    assert.equal(current(), contemporary + '/36.html');
    delete versions[contemporary];
    assert.equal(current(), traditional + '/36.html');
    delete versions[traditional];
    assert.equal(current(), 'acna2019collects/37.html');
});
