// Run against a local build served by a static server (see docs/installed-app.md).
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';

test('installed navigation and reading work with the offline library', async t => {
    const browser = await chromium.launch({executablePath: process.env.CHROMIUM || '/usr/bin/chromium'});
    t.after(() => browser.close());
    const context = await browser.newContext({
        baseURL: process.env.SITE_URL || 'http://127.0.0.1:4113',
        viewport: {width: 390, height: 800}, isMobile: true, hasTouch: true
    });
    await context.route('https://cloud.umami.is/**', route => route.abort());
    const page = await context.newPage();
    const find = selector => page.locator(selector);
    const click = selector => find(selector).click();
    const position = () => page.evaluate(() => scrollY);
    await page.goto('/acna2019/1.html');
    assert(await find('header').isVisible());
    assert(await find('#tabs').isHidden());
    assert(await find('#expand').isHidden());

    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'standalone', {value: true});
        window.locks = 0;
        Object.defineProperty(navigator, 'wakeLock', {value: {
            async request() {
                if (window.deny) throw Error('Denied');
                window.locks++;
                const lock = new EventTarget();
                lock.release = async () => {
                    window.locks--;
                    lock.dispatchEvent(new Event('release'));
                };
                return lock;
            }
        }});
    });
    await page.goto('/offline.html');
    await page.waitForFunction(() => sessionStorage.getItem('offline-checked'));
    await context.setOffline(true);

    await page.goto('/tec1979collects-traditional/');
    await click('.entry[href="/tec1979collects-traditional/115.html"]');
    await click('#toggleF');
    await click('#published-language a');
    assert.equal(await find('#published-language .current').innerText(), 'Contemporary');
    assert.equal(await find('#save').getAttribute('data-path'), '/tec1979collects-contemporary/115.html');
    assert.match(await find('.passage').innerText(), /your holy martyr Name.*remember her/);
    await click('#toggleM');
    await click('#published-language a');
    assert.match(await find('.passage').innerText(), /thy holy martyr Name.*remember him/);
    await click('#return');
    await page.waitForURL('**/tec1979collects-traditional/');

    await page.goto('/acna2019/1.html');
    assert.equal(await find('#return').getAttribute('href'), '/acna2019/');
    await click('#save');
    await click('#tabs a:last-child');
    await click('#saved .topics a');
    assert.equal(await find('#return').innerText(), 'Back to Saved');
    await click('#expand');
    assert(await find('#tabs').isHidden());
    assert(await find('#save').isHidden());
    await click('#larger');
    assert.equal(await page.evaluate(() => localStorage.getItem('prayer-size')), '1');
    assert.equal(await page.evaluate(() => window.locks), 0);
    await click('#awake');
    await page.waitForFunction(() => window.locks === 1);
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    assert.equal(await page.evaluate(() => window.locks), 0);
    await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
    await page.waitForFunction(() => window.locks === 1);
    await click('#exit-reader');
    assert.equal(await page.evaluate(() => window.locks), 0);
    await click('#return');
    await page.waitForURL('**/saved.html');

    await click('#tabs a:nth-child(3)');
    await page.fill('#search-query', 'grace');
    await click('#more');
    const result = find('#matches a').nth(14);
    await result.scrollIntoViewIfNeeded();
    const y = await position();
    await result.click();
    assert.equal(await find('#return').innerText(), 'Back to search');
    await click('#expand');
    await page.evaluate(() => { window.deny = true; });
    await click('#awake');
    await page.waitForFunction(() => document.querySelector('#awake-status').textContent.includes('Couldn’t'));
    await page.keyboard.press('Escape');
    await click('#return');
    await result.waitFor();
    assert.equal(await page.inputValue('#search-query'), 'grace');
    await page.waitForFunction(y => Math.abs(scrollY - y) < 3, y);

    await click('#tabs a:nth-child(2)');
    await click('#browse a[href="/tag/"]');
    await click('a[href="/tag/The Church/"]');
    await page.fill('.refine input', 'church');
    const topic = find('.topic-row:visible').nth(6);
    await topic.scrollIntoViewIfNeeded();
    const offset = await position();
    await topic.click();
    await click('#next');
    await click('#return');
    await topic.waitFor();
    assert.equal(await page.inputValue('.refine input'), 'church');
    await page.waitForFunction(y => Math.abs(scrollY - y) < 3, offset);

    await page.goto('/acna2019/');
    await page.selectOption('.listing-bar select', 'section-3');
    await find('#section-3 a').first().click();
    await find('#expand').waitFor();
    await page.goBack();
    await page.waitForFunction(() => document.querySelector('.listing-bar select')?.value === 'section-3');

    await page.goto('/');
    await page.fill('.finder input', 'grace');
    await find('.suggestions a').first().click();
    await click('#return');
    await find('.suggestions a').first().waitFor();
    assert.equal(await page.inputValue('.finder input'), 'grace');

    await page.emulateMedia({colorScheme: 'dark', reducedMotion: 'reduce'});
    await page.setViewportSize({width: 320, height: 540});
    await page.goto('/potec/103.html');
    await click('#expand');
    await page.evaluate(() => window.scrollTo(0, 750));
    const passageTop = () => find('.passage').evaluate(el => el.getBoundingClientRect().top);
    const top = await passageTop();
    await click('#exit-reader');
    assert(Math.abs(await passageTop() - top) < 2);
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    const session = await context.newCDPSession(page);
    await session.send('Emulation.setPageScaleFactor', {pageScaleFactor: 2});
    assert.equal(await page.evaluate(() => visualViewport.scale), 2);
});
