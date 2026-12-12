// Render the displayed version locally, including language and pronoun choices.
async function prayerCards(passage, title, credit) {
    const width = 1200;
    const margin = 90;
    const measure = width - 2 * margin;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    const ctx = canvas.getContext('2d');
    const book = 'Newsreader, Georgia, serif';
    const body = '58px ' + book;
    const heading = '500 68px ' + book;
    const source = 'italic 44px ' + book;
    const logo = new Image();
    logo.src = '/images/share-logo.png';
    await logo.decode();
    await Promise.all([heading, body, source, 'bold ' + body].map(font => document.fonts.load(font).catch(() => [])));

    // Keep punctuation attached across inline emphasis boundaries.
    function wrap(runs, font) {
        const lines = [];
        let words = [], word = [];
        for (const run of runs) {
            if (run.break) {
                if (word.length) words.push(word);
                words.push(null);
                word = [];
                continue;
            }
            ctx.font = run.font || font;
            for (const text of run.text.split(/(\s+)/)) {
                if (!text) continue;
                if (text.trim()) {
                    word.push({text, font: ctx.font, width: ctx.measureText(text).width});
                } else if (word.length) {
                    words.push(word);
                    word = [];
                }
            }
        }
        if (word.length) words.push(word);
        ctx.font = font;
        const space = ctx.measureText(' ').width;
        let line = {parts: [], width: 0};
        function end() {
            if (line.parts.length) lines.push(line);
            line = {parts: [], width: 0};
        }
        // Keep a closing Amen on the same line as the preceding word.
        const last = words.at(-1);
        if (words.at(-2) && last && /^amen[.!]?$/i.test(last.map(p => p.text).join(''))) {
            words.pop();
            words.at(-1).push({text: ' ', width: space, font}, ...last);
        }
        for (const parts of words) {
            if (!parts) { end(); continue; }
            const size = parts.reduce((sum, part) => sum + part.width, 0);
            if (line.width + space + size > measure) end();
            if (line.width) line.width += space;
            for (const part of parts) {
                line.parts.push({...part, x: line.width});
                line.width += part.width;
            }
        }
        end();
        return lines;
    }

    function runs(node) {
        if (node.nodeType === Node.TEXT_NODE) {
            const parent = node.parentElement;
            const style = (parent.closest('em') ? 'italic ' : '') + (parent.closest('strong') ? 'bold ' : '');
            return [{text: node.data, font: style + body}];
        }
        if (node.hidden) return [];
        if (node.tagName === 'BR') return [{break: true}];
        return Array.from(node.childNodes).flatMap(runs);
    }

    const titles = wrap([{text: title}], heading);
    const credits = wrap([{text: credit}], source);
    const lines = Array.from(passage.querySelectorAll('p')).flatMap(p =>
        wrap(runs(p), body).map((line, i) => ({...line, gap: i ? 0 : 30})));
    if (!lines.length) throw new Error('Empty prayer');
    const top = 238 + titles.length * 80;
    const footer = 202 + credits.length * 54;
    const leading = 78;
    const height = rows => rows.reduce((h, row, i) => h + leading + (i ? row.gap : 0), 0);
    const pages = paginatePrayer(lines, leading, 2200 - top - footer);
    const count = pages.length;
    const files = [];
    for (const [i, rows] of pages.entries()) {
        canvas.height = Math.max(1050, top + height(rows) + footer);
        ctx.fillStyle = '#faf8f3';
        ctx.fillRect(0, 0, width, canvas.height);
        ctx.strokeStyle = '#bc9d70';
        ctx.lineWidth = 2;
        ctx.strokeRect(32, 32, width - 64, canvas.height - 64);
        ctx.drawImage(logo, (width - 162) / 2, 52, 162, 162);
        ctx.textBaseline = 'middle';
        function draw(line, y, center = true) {
            const left = center ? (width - line.width) / 2 : margin;
            for (const part of line.parts) {
                ctx.font = part.font;
                ctx.fillText(part.text, left + part.x, y);
            }
        }
        ctx.fillStyle = '#792b3d';
        titles.forEach((line, j) => draw(line, 252 + j * 80));
        ctx.fillStyle = '#322923';
        let y = top + leading / 2 + (canvas.height - top - footer - height(rows)) / 2;
        rows.forEach((line, j) => {
            if (j) y += line.gap;
            draw(line, y, false);
            y += leading;
        });
        ctx.fillStyle = '#645953';
        credits.forEach((line, j) => draw(line, canvas.height - footer + 66 + j * 54));
        ctx.fillStyle = '#986e37';
        ctx.fillRect(516, canvas.height - 139, 168, 2);
        ctx.fillStyle = '#792b3d';
        ctx.font = '500 36px ' + book;
        ctx.textAlign = 'center';
        const signature = 'OCCASIONAL PRAYERS';
        const tracking = 5;
        const span = [...signature].reduce((w, ch) => w + ctx.measureText(ch).width + tracking, -tracking);
        let x = (width - span) / 2;
        for (const ch of signature) {
            const advance = ctx.measureText(ch).width;
            ctx.fillText(ch, x + advance / 2, canvas.height - 91);
            x += advance + tracking;
        }
        if (count > 1) ctx.fillText((i + 1) + ' / ' + count, width - 145, canvas.height - 91);
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (!blob) throw new Error('PNG unavailable');
        const name = title.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 72).replace(/-$/, '');
        files.push(new File([blob], name + (count > 1 ? '-' + (i + 1) : '') + '.png', {type: blob.type}));
    }
    return files;
}

// Choose the fewest cards, then balance their heights and favor natural pauses.
// A sentence boundary is worth moving a couple of lines from the midpoint.
function paginatePrayer(lines, leading, available) {
    const best = [];
    best[lines.length] = {count: 0, cost: 0};
    for (let start = lines.length - 1; start >= 0; start--) {
        let used = 0;
        for (let end = start + 1; end <= lines.length; end++) {
            const row = lines[end - 1];
            used += leading + (end === start + 1 ? 0 : row.gap);
            if (used > available && end > start + 1) break;
            const tail = best[end];
            const count = 1 + tail.count;
            const last = row.parts.at(-1).text;
            let penalty = 0;
            if (end < lines.length && !lines[end].gap) {
                if (/[.!?][”’)]?$/.test(last)) penalty = 3;
                else if (/[,;:—]$/.test(last)) penalty = 8;
                else penalty = 14;
            }
            if (end === start + 1) penalty += 100;
            const cost = tail.cost + (used / leading) ** 2 + penalty;
            if (!best[start] || count < best[start].count ||
                (count === best[start].count && cost < best[start].cost)) {
                best[start] = {count, cost, end};
            }
        }
    }
    const pages = [];
    for (let i = 0; i < lines.length; i = best[i].end) {
        pages.push(lines.slice(i, best[i].end));
    }
    return pages;
}
