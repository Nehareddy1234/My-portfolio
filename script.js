// Voice-to-code demo: each answer matches the phrase button in the same position
const answers = [
    'def add_up(numbers):\n    total = 0\n    for n in numbers:\n        total += n\n    return total',
    'def is_palindrome(word):\n    word = word.lower()\n    return word == word[::-1]',
    'def count_vowels(sentence):\n    return sum(\n        letter in "aeiou"\n        for letter in sentence.lower()\n    )'
];
const heights = [11, 21, 39, 25, 55, 75, 46, 29, 60, 88, 69, 36, 51, 88, 80, 44, 24, 58, 85, 63, 34, 48, 73, 40, 19, 36, 61, 45, 28, 54, 78, 56, 30, 16, 38, 26, 13];
const phrases = document.querySelectorAll('.phrase');
const wave = document.getElementById('wave');
const code = document.getElementById('code');

heights.forEach(() => wave.append(document.createElement('span')));

const calm = matchMedia('(prefers-reduced-motion: reduce)');
document.documentElement.classList.add('motion');

function drawWave(choice) {
    [...wave.children].forEach((bar, i) => {
        bar.style.height = heights[(i * (choice * 2 + 1) + choice * 7) % heights.length] + 'px';
    });
}

// Speak for a moment (the bars move), then type the answer. A new phrase replaces the one in progress.
const speakFor = 900;
const perLetter = 16;
let frame;

function play(choice) {
    const answer = answers[choice];
    cancelAnimationFrame(frame);
    drawWave(choice);
    if (calm.matches) {
        code.textContent = answer;
        [...wave.children].forEach((bar) => { bar.style.transform = ''; });
        return;
    }
    code.textContent = '';
    const start = performance.now();
    function step(now) {
        const time = Math.max(0, now - start);
        const loud = Math.max(0, 1 - time / speakFor);
        [...wave.children].forEach((bar, i) => {
            bar.style.transform = `scaleY(${1 - loud * 0.8 * Math.abs(Math.sin(time / 85 + i * 0.8))})`;
        });
        const letters = Math.floor((time - speakFor) / perLetter);
        code.textContent = letters > 0 ? answer.slice(0, letters) : '';
        if (letters < answer.length) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
}

// The gold highlight slides from one phrase to the next
const pill = document.createElement('div');
pill.className = 'pill';
phrases[0].before(pill);
pill.parentElement.classList.add('slides');

function movePill() {
    const chosen = [...phrases].find((phrase) => phrase.getAttribute('aria-pressed') === 'true');
    pill.style.width = chosen.offsetWidth + 'px';
    pill.style.height = chosen.offsetHeight + 'px';
    pill.style.transform = `translate(${chosen.offsetLeft}px, ${chosen.offsetTop}px)`;
}

const pillWatcher = new ResizeObserver(movePill);
phrases.forEach((phrase) => pillWatcher.observe(phrase));
requestAnimationFrame(() => requestAnimationFrame(() => pill.classList.add('ready')));

// Morphing shape. Every outline becomes the same number of points, so any one can flow into any other.
const shapes = [
    { front: 'white', paths: ['M70 50H250Q290 50 290 90V190Q290 230 250 230H150L90 285V230H70Q30 230 30 190V90Q30 50 70 50Z', 'M70 139L70 126L78 126L78 139L104 139L104 100L112 100L112 139L138 139L138 118L146 118L146 139L172 139L172 88L180 88L180 139L206 139L206 110L214 110L214 139L240 139L240 128L248 128L248 139L248 141L248 152L240 152L240 141L214 141L214 170L206 170L206 141L180 141L180 192L172 192L172 141L146 141L146 162L138 162L138 141L112 141L112 180L104 180L104 141L78 141L78 154L70 154L70 141Z'] },
    { front: 'violet', paths: ['M121 60L16 160L121 260L146 232L70 160L146 88Z', 'M199 60L304 160L199 260L174 232L250 160L174 88Z'] },
    { front: 'gold', paths: ['M20 160Q160 10 300 160Q160 310 20 160Z', 'M' + Array.from({ length: 48 }, (_, i) => `${160 - 48 * Math.cos(i * Math.PI / 24)} ${160 - 48 * Math.sin(i * Math.PI / 24)}`).join('L') + 'Z'] },
    { front: 'white', paths: ['M96 60H224Q260 60 260 96V224Q260 260 224 260H96Q60 260 60 224V96Q60 60 96 60Z', 'M102 164L121 145L146 170L199 116L218 135L146 208Z'] },
];
const pointCount = 180;
const morphFor = 1000;
const holdFor = 2200;
const layers = [document.getElementById('shapeBack'), document.getElementById('shapeFront')];

// Turn a path made of straight lines and Q curves into evenly spaced points.
// Doing the sums here is far quicker than asking the browser to measure the path.
function outline(path) {
    const corners = [];
    let x = 0;
    let y = 0;
    for (const [, type, rest] of path.matchAll(/([MLHVQ])([^MLHVQZ]*)/g)) {
        const n = rest.trim().split(/\s+/).map(Number);
        if (type === 'Q') {
            const [fromX, fromY] = [x, y];
            for (let t = 0.05; t < 1.01; t += 0.05) {
                x = (1 - t) ** 2 * fromX + 2 * (1 - t) * t * n[0] + t * t * n[2];
                y = (1 - t) ** 2 * fromY + 2 * (1 - t) * t * n[1] + t * t * n[3];
                corners.push([x, y]);
            }
            continue;
        }
        if (type === 'H') x = n[0];
        else if (type === 'V') y = n[0];
        else [x, y] = n;
        corners.push([x, y]);
    }
    corners.push(corners[0]);
    const along = [0];
    for (let i = 1; i < corners.length; i++) along.push(along[i - 1] + Math.hypot(corners[i][0] - corners[i - 1][0], corners[i][1] - corners[i - 1][1]));
    let side = 1;
    const points = Array.from({ length: pointCount }, (_, i) => {
        const distance = along.at(-1) * i / pointCount;
        while (along[side] < distance) side += 1;
        const part = (distance - along[side - 1]) / (along[side] - along[side - 1] || 1);
        return [0, 1].map((axis) => corners[side - 1][axis] + (corners[side][axis] - corners[side - 1][axis]) * part);
    });
    // Make every outline run the same way round
    const area = points.reduce((sum, [x, y], i) => {
        const [nextX, nextY] = points[(i + 1) % pointCount];
        return sum + x * nextY - nextX * y;
    }, 0);
    return area < 0 ? points.reverse() : points;
}

// Start the new outline at the point that gives the shortest journey, so shapes don't twist
function lineUp(from, to) {
    let best = 0;
    let shortest = Infinity;
    for (let shift = 0; shift < pointCount; shift += 2) {
        let distance = 0;
        for (let i = 0; i < pointCount; i += 3) {
            const [x, y] = to[(i + shift) % pointCount];
            distance += (x - from[i][0]) ** 2 + (y - from[i][1]) ** 2;
        }
        if (distance < shortest) { shortest = distance; best = shift; }
    }
    return [...to.slice(best), ...to.slice(0, best)];
}

const outlines = shapes.map((shape) => shape.paths.map(outline));
const floating = document.getElementById('floating');
let current = outlines[0];
let shapeNow = 0;
let morphFrame;
let nextMorph;
let shapeVisible = false;

function drawShape(points) {
    current = points;
    layers.forEach((layer, i) => layer.setAttribute('d', 'M' + points[i].map(([x, y]) => x.toFixed(1) + ' ' + y.toFixed(1)).join('L') + 'Z'));
}

function morphTo(index) {
    cancelAnimationFrame(morphFrame);
    clearTimeout(nextMorph);
    shapeNow = index % shapes.length;
    floating.style.setProperty('--front', `var(--${shapes[shapeNow].front})`);
    const from = current;
    const to = outlines[shapeNow].map((points, i) => lineUp(from[i], points));
    const start = performance.now();
    function step(now) {
        const time = Math.min(1, Math.max(0, (now - start) / morphFor));
        const eased = time < 0.5 ? 4 * time ** 3 : 1 - (2 - 2 * time) ** 3 / 2;
        drawShape(from.map((points, layer) => points.map(([x, y], i) => [x + (to[layer][i][0] - x) * eased, y + (to[layer][i][1] - y) * eased])));
        if (time < 1) morphFrame = requestAnimationFrame(step);
        else queueMorph();
    }
    morphFrame = requestAnimationFrame(step);
}

function queueMorph() {
    clearTimeout(nextMorph);
    if (shapeVisible && !calm.matches) nextMorph = setTimeout(() => morphTo(shapeNow + 1), holdFor);
}

new IntersectionObserver(([entry]) => { shapeVisible = entry.isIntersecting; queueMorph(); }).observe(floating);
calm.addEventListener('change', queueMorph);
floating.querySelector('.shape').addEventListener('click', () => { if (!calm.matches) morphTo(shapeNow + 1); });

// The shape leans gently towards the pointer
document.querySelector('.hero').addEventListener('pointermove', (event) => {
    if (calm.matches || event.pointerType === 'touch') return;
    floating.style.setProperty('--x', ((event.clientX / innerWidth - 0.5) * 24).toFixed(1) + 'px');
    floating.style.setProperty('--y', ((event.clientY / innerHeight - 0.5) * 24).toFixed(1) + 'px');
});

// Liquid edges between sections: they slosh while you scroll, then settle
const edges = [['#line', 'ink'], ['main', 'white'], ['#about', 'lilac'], ['#journey', 'violet'], ['#contact', 'ink']].map(([section, color]) => {
    const edge = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    edge.setAttribute('class', 'edge');
    edge.setAttribute('viewBox', '0 0 100 56');
    edge.setAttribute('preserveAspectRatio', 'none');
    edge.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.style.fill = `var(--${color})`;
    edge.append(path);
    document.querySelector(section).prepend(edge);
    return path;
});
let slosh = 0;
let phase = 0;
let lastScroll = 0;
let sloshing = false;

function drawEdges() {
    const height = 7 + slosh;
    edges.forEach((edge, n) => {
        let line = 'M0 56';
        for (let x = 0; x <= 100; x += 2) {
            const y = 28 + height * (0.65 * Math.sin(x * 0.09 + phase + n * 1.7) + 0.35 * Math.sin(x * 0.19 - phase * 1.4 + n));
            line += `L${x} ${y.toFixed(1)}`;
        }
        edge.setAttribute('d', line + 'L100 56Z');
    });
}

function sloshStep() {
    const moved = scrollY - lastScroll;
    lastScroll = scrollY;
    slosh = Math.min(20, slosh * 0.94 + Math.abs(moved) * 0.05);
    phase += moved * 0.003 + slosh * 0.004;
    drawEdges();
    sloshing = slosh > 0.05;
    if (sloshing) requestAnimationFrame(sloshStep);
}

addEventListener('scroll', () => {
    if (sloshing || calm.matches) return;
    sloshing = true;
    if (!lastScroll) lastScroll = scrollY;
    requestAnimationFrame(sloshStep);
}, { passive: true });
drawEdges();

phrases.forEach((phrase, choice) => {
    phrase.addEventListener('click', () => {
        phrases.forEach((other) => other.setAttribute('aria-pressed', String(other === phrase)));
        document.getElementById('codeStatus').textContent = answers[choice];
        movePill();
        if (!calm.matches) morphTo(choice + 1);
        play(choice);
    });
});
drawWave(0);

// Run something once, the first time an element scrolls into view
function whenSeen(element, amount, run) {
    new IntersectionObserver((entries, observer) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        run();
    }, { threshold: amount }).observe(element);
}

let touched = false;
phrases.forEach((phrase) => phrase.addEventListener('click', () => { touched = true; }));
whenSeen(document.querySelector('.demo'), 0.2, () => { if (!touched && !calm.matches) setTimeout(() => { if (!touched) play(0); }, 900); });
document.querySelectorAll('.glyph').forEach((glyph) => whenSeen(glyph, 0.6, () => glyph.classList.add('seen')));

// "listens." ripples again when the pointer passes over it
const voice = document.getElementById('voice');
voice.addEventListener('pointerenter', () => voice.classList.add('again'));
voice.lastElementChild.addEventListener('animationend', () => voice.classList.replace('again', 'rest'));

// The journey line draws itself as you scroll to each station
const stations = [...document.querySelectorAll('.journey li')];
const narrow = matchMedia('(max-width: 760px)');
let waiting = false;

function drawJourney() {
    waiting = false;
    const across = (innerHeight * 0.9 - stations[0].getBoundingClientRect().top) / (innerHeight * 0.45) * (stations.length - 1);
    stations.forEach((station, i) => {
        const box = station.getBoundingClientRect();
        const drawn = narrow.matches ? (innerHeight * 0.7 - box.top) / box.height : across - i;
        station.style.setProperty('--drawn', Math.min(1, Math.max(0, drawn)).toFixed(3));
        station.classList.toggle('reached', drawn >= 0);
    });
}

function queueJourney() {
    if (!waiting) requestAnimationFrame(drawJourney);
    waiting = true;
}

addEventListener('scroll', queueJourney, { passive: true });
addEventListener('resize', queueJourney);
queueJourney();

// DebateMate: pick a side, and the AI argues the other one
const debate = {
    for: {
        hint: "Try fairness. Who does a memory test reward?",
        points: [
            ['Real jobs let you look things up.', "At work you still need the basics ready. If you look up everything, you never get fast."],
            ['It tests understanding, not memory.', "Some memory is understanding. You can't reason about ideas you don't know."],
        ],
    },
    against: {
        hint: "Try time. Who runs out of it while searching the book?",
        points: [
            ['You need the basics in your head.', "Open book exams still need them. You can't find an answer you don't understand."],
            ['Good notes would beat good thinking.', "Then ask better questions. Notes won't solve a problem nobody has seen before."],
        ],
    },
};
const talk = document.getElementById('talk');
const argumentList = document.getElementById('arguments');
const sides = document.querySelectorAll('[data-side]');

function say(...lines) {
    talk.replaceChildren(...lines.map(([who, words]) => {
        const line = document.createElement('p');
        line.className = who;
        line.textContent = words;
        return line;
    }));
}

function takeSide(side) {
    sides.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.side === side)));
    const { points, hint } = debate[side];
    const options = [...points, ["I'm stuck", hint]];
    argumentList.replaceChildren(...options.map(([mine, reply]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = mine;
        button.addEventListener('click', () => { say(['me', mine], ['ai', reply]); if (document.getElementById('aloud').checked) speakAloud(reply); });
        return button;
    }));
    say(['ai', side === 'for' ? "Then I'll argue against it. Make your first point." : "Then I'll argue for it. Make your first point."]);
}

// Your own point: find its theme, then answer from the other side. [your side is for, your side is against]
const themes = [
    [/\b(stuck|help|hint)\b/, null],
    [/cheat|copy|copied|chat ?gpt|\bai\b/, ["If everyone can look things up, how will you tell who knows it?", "With books allowed, there's much less left to cheat with."]],
    [/stress|anxi|pressure|panic|nervous|fear/, ["Searching a book against the clock is stressful too.", "So why keep a format that rewards staying calm over knowing the subject?"]],
    [/\b(time|slow|slower|fast|faster|quick|quickly|hours?|minutes?)\b/, ["People who know it will finish. People who search will run out of time.", "Then give more time. The clock isn't a reason to ban the book."]],
    [/memor|remember|cram|recall|forget/, ["You can't look up something you don't know exists. Memory tells you where to look.", "Most of what you cram is gone in a week. What did the exam prove?"]],
    [/\b(jobs?|work|career|real|industry|office|doctors?|engineers?)\b/, ["Would you want a surgeon who needs to look it up mid-operation?", "Professionals check references every day. Why train people not to?"]],
    [/fair|equal|rich|poor|afford/, ["Not everyone can afford the best books. Is that fairer?", "Is it fair to reward a good memory over good reasoning?"]],
    [/lazy|easy|easier|effort|study|prepare/, ["If the book is always there, why would anyone prepare?", "Open book questions can be harder. You can't copy an answer that isn't in the book."]],
    [/understand|think|reason|creativ|learn|solve/, ["You think better with facts already in your head than on page 212.", "Then test thinking. Let the book hold the facts."]],
];

function answerPoint(mine) {
    const side = [...sides].find((button) => button.getAttribute('aria-pressed') === 'true').dataset.side;
    const theme = themes.find(([hear]) => hear.test(mine.toLowerCase()));
    const reply = !theme ? "That's a claim. Can you give me an example that proves it?" : theme[1] ? theme[1][side === 'for' ? 0 : 1] : debate[side].hint;
    say(['me', mine], ['ai', reply]);
    if (document.getElementById('aloud').checked) speakAloud(reply);
    return reply;
}

document.getElementById('pointForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const field = document.getElementById('point');
    if (!field.value.trim()) return;
    answerPoint(field.value.trim());
    field.value = '';
});
sides.forEach((button) => button.addEventListener('click', () => takeSide(button.dataset.side)));
takeSide('for');

// Sepsis: an illustration of explained risk. These weights are invented for the page.
const signs = [
    { id: 'temp', name: 'temperature', unit: ' °C', digits: 1, safe: 37, push: (v) => Math.max(0, v - 37.5) * 0.7 },
    { id: 'lactate', name: 'lactate', unit: ' mmol/L', digits: 1, safe: 1.2, push: (v) => (v - 1.5) * 0.55 },
    { id: 'pressure', name: 'blood pressure', unit: ' mmHg', digits: 0, safe: 85, push: (v) => (80 - v) * 0.06 },
    { id: 'heart', name: 'heart rate', unit: ' bpm', digits: 0, safe: 78, push: (v) => (v - 85) * 0.025 },
].map((sign) => ({ ...sign, input: document.getElementById(sign.id) }));
const lower = document.getElementById('lower');

function biggestRisk() {
    return signs.map((sign) => ({ sign, push: sign.push(Number(sign.input.value)) })).sort((a, b) => b.push - a.push)[0];
}

const riskOf = (values) => Math.min(99, 100 / (1 + Math.exp(2.2 - signs.reduce((sum, sign, i) => sum + sign.push(values[i]), 0))));

// Each hour moves the readings by the same steps as src/risk_timeline.py in the project
function drawForecast([temp, lactate, pressure, heart]) {
    const courses = { worse: [0.2, -1, 2], better: [-0.1, 1, -1] };
    const ends = Object.entries(courses).map(([name, [warmer, fuller, faster]]) => {
        const points = Array.from({ length: 7 }, (_, hour) => {
            const risk = riskOf([temp + warmer * hour, lactate, pressure + fuller * hour, heart + faster * hour]);
            return [40 + hour * 44, 160 - risk * 1.45, risk];
        });
        const [x, y, risk] = points[6];
        document.getElementById(name).setAttribute('d', 'M' + points.map((point) => `${point[0]} ${point[1].toFixed(1)}`).join('L'));
        document.getElementById(name + 'End').setAttribute('cx', x);
        document.getElementById(name + 'End').setAttribute('cy', y.toFixed(1));
        document.getElementById(name + 'Now').textContent = Math.round(risk) + '%';
        return Math.round(risk);
    });
    document.getElementById('forecast').setAttribute('aria-label', `Risk in six hours: ${ends[0]}% if nothing changes, ${ends[1]}% with treatment.`);
}

function showRisk() {
    const values = signs.map((sign) => Number(sign.input.value));
    signs.forEach((sign) => {
        const value = Number(sign.input.value);
        const push = sign.push(value);
        document.getElementById(sign.id + 'Now').textContent = value.toFixed(sign.digits) + sign.unit;
        sign.input.setAttribute('aria-valuetext', value.toFixed(sign.digits) + sign.unit);
        const bar = document.getElementById(sign.id + 'Push');
        bar.style.transform = `scaleX(${Math.max(-0.5, Math.min(0.5, push / 4))})`;
        bar.style.background = push > 0 ? 'var(--gold)' : 'var(--white)';
    });
    const risk = Math.round(riskOf(values));
    drawForecast(values);
    document.getElementById('risk').textContent = risk + '%';
    document.getElementById('riskWord').textContent = risk >= 60 ? 'high risk' : risk >= 25 ? 'moderate risk' : 'low risk';
    const top = biggestRisk();
    lower.disabled = top.push <= 0;
    const why = top.push > 0 ? `The ${top.sign.name} raises the risk most.` : 'Nothing here is raising the risk.';
    const line = document.getElementById('why');
    if (line.textContent !== why) line.textContent = why;
}

function glide(sign, target) {
    const from = Number(sign.input.value);
    if (calm.matches) { sign.input.value = target; showRisk(); return; }
    const start = performance.now();
    requestAnimationFrame(function step(now) {
        const time = Math.min(1, Math.max(0, (now - start) / 600));
        sign.input.value = from + (target - from) * (1 - (1 - time) ** 3);
        showRisk();
        if (time < 1) requestAnimationFrame(step);
    });
}

signs.forEach((sign) => sign.input.addEventListener('input', showRisk));
lower.addEventListener('click', () => { const { sign } = biggestRisk(); glide(sign, sign.safe); });
document.getElementById('resetPatient').addEventListener('click', () => signs.forEach((sign) => glide(sign, Number(sign.input.defaultValue))));
showRisk();

// VaastuGen: the scoring rules come from app/core/vastu_rules.py in the project
const corners = ['north-west', 'north-east', 'south-west', 'south-east'];
const rules = {
    Kitchen: { cost: 15, ok: ['south-east', 'north-west'], why: 'The kitchen belongs in the south-east or north-west.' },
    Bathroom: { cost: 20, ok: ['north-west', 'south-west', 'south-east'], why: "The bathroom shouldn't be in the north-east." },
    'Master bedroom': { cost: 10, ok: ['south-west'], why: 'The master bedroom belongs in the south-west.' },
};
const messy = ['Living room', 'Bathroom', 'Kitchen', 'Master bedroom'];
const tidy = ['Bathroom', 'Living room', 'Master bedroom', 'Kitchen'];
const plan = document.getElementById('plan');
const rooms = new Map(messy.map((name) => {
    const room = document.createElement('button');
    room.type = 'button';
    room.append(name, document.createElement('span'));
    room.addEventListener('click', () => pickRoom(name));
    return [name, room];
}));
let layout = [];
let picked = null;

function setLayout(next) {
    const focused = document.activeElement;
    const before = new Map([...rooms].map(([name, room]) => [name, room.getBoundingClientRect()]));
    const firstTime = !layout.length;
    layout = next;
    picked = null;
    let score = 100;
    const problems = [];
    layout.forEach((name, i) => {
        const room = rooms.get(name);
        const rule = rules[name];
        const wrong = Boolean(rule) && !rule.ok.includes(corners[i]);
        if (wrong) { score -= rule.cost; problems.push(rule.why); }
        room.classList.toggle('wrong', wrong);
        room.setAttribute('aria-pressed', 'false');
        room.lastChild.textContent = corners[i];
        plan.append(room);
    });
    if (plan.contains(focused) || rooms.has(focused.firstChild?.textContent)) focused.focus({ preventScroll: true });
    document.getElementById('score').textContent = score;
    document.getElementById('planWhy').textContent = problems[0] || 'Every room is in a good place.';
    if (firstTime || calm.matches) return;
    rooms.forEach((room, name) => {
        const was = before.get(name);
        const is = room.getBoundingClientRect();
        room.animate([{ transform: `translate(${was.left - is.left}px, ${was.top - is.top}px)` }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(0.3, 1.2, 0.4, 1)' });
    });
}

function pickRoom(name) {
    if (picked && picked !== name) {
        const other = picked;
        setLayout(layout.map((room) => (room === name ? other : room === other ? name : room)));
        return;
    }
    picked = picked ? null : name;
    rooms.get(name).setAttribute('aria-pressed', String(picked === name));
}

document.getElementById('fixPlan').addEventListener('click', () => setLayout(tidy));
document.getElementById('resetPlan').addEventListener('click', () => setLayout(messy));
setLayout(messy);

// PhotoVault: match words in the description
const photoWords = {
    beach: 'beach sunset sun sea ocean water sand holiday evening orange warm travel summer outdoors nature',
    hills: 'mountain mountains hills snow snowy cold winter ice trek hike travel outdoors nature',
    cake: 'cake birthday party candle candles sweet dessert food eat celebration',
    dog: 'dog puppy pet animal cute friend',
    city: 'city night dark lights buildings moon skyline evening travel',
    chai: 'chai tea coffee cup drink hot warm evening break',
};
const search = document.getElementById('photoSearch');
const shots = document.querySelectorAll('[data-photo]');

function findPhotos() {
    const words = search.value.toLowerCase().match(/[a-z]{3,}/g) || [];
    const typed = search.value.trim();
    let found = 0;
    shots.forEach((shot) => {
        const tags = photoWords[shot.dataset.photo].split(' ');
        const hit = words.some((word) => tags.some((tag) => tag.startsWith(word) || word === tag + 's'));
        if (hit) found += 1;
        shot.classList.toggle('hit', Boolean(typed) && hit);
        shot.classList.toggle('miss', Boolean(typed) && !hit);
    });
    document.getElementById('photoWhy').textContent = !typed ? 'Six photos. Which one are you thinking of?'
        : found ? `${found} ${found === 1 ? 'photo matches' : 'photos match'} "${typed}".`
        : `Nothing matches "${typed}". Try beach, pet or party.`;
}

search.addEventListener('input', findPhotos);
document.querySelectorAll('#photoIdeas button').forEach((idea) => idea.addEventListener('click', () => { search.value = idea.textContent; findPhotos(); }));
findPhotos();

// Restaurant: dishes, prices and order steps come from the app
const dishes = [['Chicken Curry', 260], ['Samosa (4 pcs)', 80], ['Masala Chai', 30]];
const stages = ['Send to kitchen', 'Mark as ready', 'Take payment', 'Start a new order'];
const stageNews = ['New order for table T3.', 'The kitchen is preparing the order.', 'The order is ready to serve.', 'Paid. Table T3 is free again.'];
const nextStep = document.getElementById('nextStep');
let order = new Map([['Chicken Curry', 1]]);
let stage = 0;

const dishButtons = dishes.map(([dish, price]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `Add ${dish}, ₹${price}`;
    button.addEventListener('click', () => { order.set(dish, (order.get(dish) || 0) + 1); showOrder(); });
    return button;
});
document.getElementById('menu').append(...dishButtons);

function showOrder() {
    const rows = document.getElementById('ticket');
    let total = 0;
    const lines = [...order].map(([dish, count]) => {
        const cost = count * dishes.find(([name]) => name === dish)[1];
        total += cost;
        const row = [...rows.children].find((old) => old.dataset.dish === dish) || document.createElement('li');
        row.dataset.dish = dish;
        row.replaceChildren(Object.assign(document.createElement('span'), { textContent: `${dish} x${count}` }), Object.assign(document.createElement('span'), { textContent: '₹' + cost }));
        return row;
    });
    [...rows.children].forEach((row) => { if (!lines.includes(row)) row.remove(); });
    lines.forEach((row) => { if (!row.isConnected) rows.append(row); });
    document.getElementById('total').textContent = '₹' + total;
    dishButtons.forEach((button) => { button.disabled = stage > 0; });
    nextStep.textContent = stages[stage];
    nextStep.disabled = total === 0;
    [...document.getElementById('steps').children].forEach((step, i) => {
        step.className = i < stage ? 'past' : i === stage ? 'now' : '';
        if (i === stage) step.setAttribute('aria-current', 'step');
        else step.removeAttribute('aria-current');
    });
}

nextStep.addEventListener('click', () => {
    stage = (stage + 1) % stages.length;
    if (stage === 0) order = new Map([['Chicken Curry', 1]]);
    document.getElementById('orderStatus').textContent = stageNews[stage];
    showOrder();
});
showOrder();

if (narrow.matches) document.querySelectorAll('.how[open]').forEach((how) => { how.open = false; });
document.querySelectorAll('.how ol').forEach((list) => [...list.children].forEach((step, i) => step.style.setProperty('--i', i)));

// Talk to this page. It matches words against the rules below; it isn't a chatbot and sends nothing anywhere.
const get = (id) => document.getElementById(id);
const ask = get('ask');
const dock = get('dock');
const speak = get('speak');
const askText = get('askText');
const micNote = get('micNote');
const Recognizer = window.SpeechRecognition || window.webkitSpeechRecognition;
const canSpeak = 'speechSynthesis' in window;
get('aloudRow').hidden = !canSpeak;

function speakAloud(words) {
    if (!canSpeak) return;
    speechSynthesis.cancel();
    const line = new SpeechSynthesisUtterance(words);
    line.lang = 'en-IN';
    speechSynthesis.speak(line);
}
get('aloud').addEventListener('change', (event) => { if (!event.target.checked && canSpeak) speechSynthesis.cancel(); });

const projects = [
    { id: 'debatemate', name: 'DebateMate', hear: /debate/, tech: 'python javascript react fastapi langgraph websocket three gemini deepgram voice speech ai llm', line: 'DebateMate is an AI coach you argue with out loud. It always takes the other side.' },
    { id: 'voxcoder', name: 'VoxCoder', hear: /(vox|box|fox|voice)[ -]?(to[ -]code|coder|code)/, tech: 'python javascript next react flask whisper llama codemirror sql voice speech ai llm typescript', line: 'VoxCoder lets you write, run and debug code by speaking.' },
    { id: 'sepsis', name: 'Early Sepsis Prediction', hear: /sepsis|icu|patient|hospital|medical|health/, tech: 'python xgboost shap streamlit pandas scikit machine ml ai explainable', line: "It predicts a patient's sepsis risk, shows why, and forecasts the next six hours." },
    { id: 'vaastugen', name: 'VaastuGen', hear: /vaa?stu|floor ?plan/, tech: 'python numpy pillow rules', line: 'VaastuGen picks a floor plan, scores it against Vastu rules and fixes it.' },
    { id: 'photovault', name: 'PhotoVault', hear: /photo ?(vault|wallet|gallery|app|project)/, tech: 'javascript react aws amplify cognito s3 lambda claude cloud serverless ai llm', line: 'PhotoVault finds your photos from a description.' },
    { id: 'restaurant', name: 'Restaurant Management System', hear: /restaurant/, tech: 'javascript react vite vercel capacitor android', line: 'It takes an order from the table to the kitchen to the bill.' },
];
const techNames = [[/\bpython\b/, 'python', 'Python'], [/\breact\b/, 'react', 'React'], [/java ?script/, 'javascript', 'JavaScript'], [/typescript/, 'typescript', 'TypeScript'], [/\b(aws|amazon|cloud|serverless|lambda)\b/, 'aws', 'AWS'], [/\bflask\b/, 'flask', 'Flask'], [/\bsql(ite)?\b/, 'sql', 'SQL'], [/fast ?api/, 'fastapi', 'FastAPI'], [/lang ?graph/, 'langgraph', 'LangGraph'], [/xg ?boost|machine learning|\bml\b/, 'xgboost', 'machine learning'], [/\b(llms?|language models?|gen(erative)? ?ai)\b/, 'llm', 'language models'], [/\bai\b|artificial intelligence/, 'ai', 'AI'], [/speech|\bvoice\b/, 'speech', 'speech'], [/android|mobile/, 'android', 'Android']];
const usedIn = (tech) => projects.filter((project) => project.tech.split(' ').includes(tech));

// Skill finder: press a skill to see the projects that use it
const skillList = [['Python', 'python'], ['JavaScript', 'javascript'], ['React', 'react'], ['Flask', 'flask'], ['FastAPI', 'fastapi'], ['SQL', 'sql'], ['AWS', 'aws'], ['Machine learning', 'xgboost'], ['Language models', 'llm']];

function showSkill(tech) {
    [...get('skills').children].forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.tech === tech)));
    const links = usedIn(tech).flatMap(({ id, name }, i) => {
        const link = document.createElement('a');
        link.href = '#' + id;
        link.textContent = name;
        return i ? [', ', link] : [link];
    });
    get('skillUse').replaceChildren(...links);
}
get('skills').append(...skillList.map(([name, tech]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.tech = tech;
    button.textContent = name;
    button.addEventListener('click', () => showSkill(tech));
    return button;
}));
showSkill('python');

document.querySelectorAll('.print').forEach((button) => {
    button.addEventListener('click', () => print());
});

const counts = { a: 1, an: 1, one: 1, two: 2, to: 2, three: 3, four: 4, five: 5 };
const roomWords = { kitchen: 'Kitchen', bathroom: 'Bathroom', bath: 'Bathroom', bedroom: 'Master bedroom', living: 'Living room' };

// A quick scroll of our own: browsers can take seconds over a long smooth scroll. Scrolling by hand stops it.
let travelling;
let arriving;
function stopTravel() {
    cancelAnimationFrame(travelling);
    clearTimeout(arriving);
}
function travelTo(target) {
    stopTravel();
    const from = scrollY;
    const start = performance.now();
    const gap = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    function place(time) {
        const eased = time < 0.5 ? 4 * time ** 3 : 1 - (2 - 2 * time) ** 3 / 2;
        const end = target.getBoundingClientRect().top + scrollY - gap;
        scrollTo({ top: from + (end - from) * eased, behavior: 'instant' });
    }
    if (calm.matches) { place(1); return; }
    travelling = requestAnimationFrame(function step() {
        place(Math.min(1, (performance.now() - start) / 800));
        travelling = requestAnimationFrame(step);
    });
    // Arrive on time even if the browser is saving power and skipping frames
    arriving = setTimeout(() => { stopTravel(); place(1); }, 820);
}
['wheel', 'touchstart'].forEach((move) => addEventListener(move, stopTravel, { passive: true }));

function goTo(id, reading) {
    const target = narrow.matches && !reading ? get(id).querySelector('.panel') || get(id) : get(id);
    travelTo(target);
    const spot = id === 'demo' ? target : get(id).querySelector('.panel');
    if (!spot) return;
    document.querySelectorAll('.spot').forEach((old) => old.classList.remove('spot'));
    spot.classList.add('spot');
    setTimeout(() => spot.classList.remove('spot'), 1800);
}

const list = (names) => (names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0]);

// Each rule: what it hears, and what it does. The first match wins. An action returns the reply, or nothing to pass.
const commands = [
    [/\b(add|sum|total)\b.*\b(numbers?|list)\b/, () => { goTo('demo'); phrases[0].click(); return "Here's a function that adds up a list."; }],
    [/palindrome/, () => { goTo('demo'); phrases[1].click(); return "Here's a palindrome check."; }],
    [/vowels?/, () => { goTo('demo'); phrases[2].click(); return "Here's a function that counts vowels."; }],
    [/(lower|reduce|decrease|bring down|cut).*(risk|sepsis)/, () => {
        goTo('sepsis');
        if (lower.disabled) return 'Nothing is raising the risk now. Say "reset the patient" to start again.';
        const { sign } = biggestRisk();
        lower.click();
        return `I brought the ${sign.name} back to normal, because it was raising the risk most.`;
    }],
    [/reset.*patient/, () => { goTo('sepsis'); get('resetPatient').click(); return 'The patient is back to the starting readings.'; }],
    [/(temperature|lactate|pressure|heart ?rate)\D*(\d+(\.\d+)?)/, (said) => {
        const sign = signs.find(({ id }) => said[1].startsWith(id));
        const value = Math.min(Number(sign.input.max), Math.max(Number(sign.input.min), Number(said[2])));
        goTo('sepsis');
        glide(sign, value);
        const values = signs.map((other) => (other === sign ? value : Number(other.input.value)));
        return `With ${sign.name} at ${value}${sign.unit}, the risk is ${Math.round(riskOf(values))}%.`;
    }],
    [/\b(fix|improve|correct)\b.*(plan|layout|house|home|rooms?|vaa?stu)/, () => { goTo('vaastugen'); get('fixPlan').click(); return 'Fixed. Every room is in a good place, so the plan scores 100.'; }],
    [/\b(swap|switch|move)\b/, (said, text) => {
        const named = [...new Set(Object.keys(roomWords).filter((word) => new RegExp(`\\b${word}\\b`).test(text)).map((word) => roomWords[word]))];
        if (named.length !== 2) return '';
        goTo('vaastugen');
        setLayout(layout.map((room) => (room === named[0] ? named[1] : room === named[1] ? named[0] : room)));
        return `Swapped. The plan now scores ${get('score').textContent} out of 100.`;
    }],
    [/\b(find|search|show|see|look for)\b.*\b(photos?|pictures?|images?|pics?)\b(?! ?(vault|gallery))/, (said, text) => {
        const wanted = text.replace(/\b(can|could|you|please|find|search|show|see|look|me|my|for|the|all|some|any|a|an|of|with|in|from|photos?|pictures?|images?|pics?)\b/g, ' ').replace(/\s+/g, ' ').trim();
        goTo('photovault');
        search.value = wanted;
        findPhotos();
        return get('photoWhy').textContent;
    }],
    [/\b(order|add|get me|i('d| would) like|i want|bring)\b.*(chicken|curry|samosas?|chai|tea)/, (said, text) => {
        if (stage > 0) { stage = 0; order = new Map(); }
        const wanted = [['Chicken Curry', /(?:(\w+) )?(?:chicken(?: curr(?:y|ies))?|curr(?:y|ies))/], ['Samosa (4 pcs)', /(?:(\w+) )?samosas?/], ['Masala Chai', /(?:(\w+) )?(?:masala )?(?:chais?|teas?)\b/]];
        wanted.forEach(([dish, pattern]) => {
            const match = text.match(pattern);
            if (match) order.set(dish, (order.get(dish) || 0) + Math.min(9, counts[match[1]] || Number(match[1]) || 1));
        });
        goTo('restaurant');
        showOrder();
        return `Added. The total is ${get('total').textContent}. Say "send it to the kitchen" when you're ready.`;
    }],
    [/kitchen|mark.*ready|(take|make).*payment|\bpay\b|new order|order.*ready/, (said, text) => {
        const wanted = /new order/.test(text) ? 3 : /pay/.test(text) ? 2 : /ready/.test(text) ? 1 : 0;
        goTo('restaurant');
        if (wanted !== stage) return `The next step for this order is "${stages[stage]}".`;
        nextStep.click();
        return stageNews[stage];
    }],
    [/\bi('m| am) stuck\b/, () => { goTo('debatemate'); argumentList.lastElementChild.click(); return talk.lastElementChild.textContent; }],
    [/^(?:argue(?: that)?|my point is(?: that)?|i think(?: that)?|because)\s+(.{6,})/, (said) => { goTo('debatemate'); return answerPoint(said[1][0].toUpperCase() + said[1].slice(1)); }],
    [/\bi (dis)?agree\b/, (said) => { goTo('debatemate'); takeSide(said[1] ? 'against' : 'for'); return talk.lastElementChild.textContent; }],
    [/\b(resume|résumé|cv)\b/, () => { goTo('contact'); return "My full resume isn't on this page, but the One-page summary button at the top prints the key facts. Email me for the full version."; }],
    [/\b(hire|hiring|available|availability|open to|looking for|internships?)\b/, (said, text) => {
        if (/(past|previous|did|done|experience)/.test(text)) return '';
        goTo('contact');
        return "Yes. I'm interning at Stellantis now, and I'm looking for my next software engineering internship. You can write to me here.";
    }],
    [/git ?hub/, () => { goTo('contact'); return 'My GitHub is Nehareddy1234. The link is right here.'; }],
    [/linked ?in/, () => { goTo('contact'); return 'The link to my LinkedIn is right here.'; }],
    [/\b(contact|e-?mail|message|reach|hello neha|write to)\b/, () => { goTo('contact'); return 'You can send me a message here, or email nehareddy1104@gmail.com.'; }],
    [/stellantis|experience|\bintern(ed|ing|ship)?\b|worked|where (do|are) you work(ing)?|current(ly)? (work|role|job|doing)|pramaha|\bjobs?\b/, () => { goTo('journey'); return "I'm interning at Stellantis now. Before that I interned at PramahaSoft, from May to June 2025, working on RAD tools and ERP systems with Infor LN."; }],
    [/stud(y|ies|ying|ent)|college|university|degree|education|\bvit\b|cgpa|gpa|grades?|marks/, () => { goTo('journey'); return "I'm studying B.Tech CSE (AI/ML) at VIT Chennai. I started in 2023 and my CGPA is 8.51."; }],
    [/\bjava\b(?! ?script)|c\+\+|postgres|tensor ?flow/, (said, text) => { goTo('about'); return /vox/.test(text) ? projects.find(({ id }) => id === 'voxcoder').line : "Yes, I work with Java, C/C++, PostgreSQL and TensorFlow, though none of them has a demo here."; }],
    [/skills?|tech stack|(languages?|tools?) (do|can|does)|what can (you|neha) (do|use)/, () => { goTo('about'); return 'I work with Python, Java, C/C++, JavaScript, React, Flask, SQL, PostgreSQL and TensorFlow.'; }],
    [/./, (said, text) => {
        const project = projects.find(({ hear }) => hear.test(text));
        if (!project) return '';
        if (/\b(how|explain|works?|built|made)\b/.test(text)) get(project.id).querySelector('.how').open = true;
        goTo(project.id, true);
        return project.line;
    }],
    [/./, (said, text) => {
        const tech = techNames.find(([hear]) => hear.test(text));
        if (!tech) return '';
        const matches = usedIn(tech[1]);
        goTo(matches[0].id, true);
        return `${list(matches.map(({ name }) => name))} ${matches.length > 1 ? 'use' : 'uses'} ${tech[2]}.`;
    }],
    [/who (are you|is (this|neha))|about (you|neha|yourself)|introduce/, () => { goTo('about'); return "I'm Neha, a B.Tech CSE (AI/ML) student at VIT Chennai. I like connecting AI to interfaces people can use."; }],
    [/\b(projects?|work|portfolio|built|made)\b/, () => { goTo('work'); return 'I have six projects here, and you can try every one.'; }],
    [/journey|timeline|story/, () => { goTo('journey'); return 'This is my journey so far.'; }],
    [/\b(top|start|beginning|home)\b/, () => { travelTo(document.body); return 'Back at the top.'; }],
    [/\b(stop|quiet|close|bye|thank(s| you))\b/, () => 'Any time. Close this whenever you like.'],
    [/\b(hi|hello|hey|namaste)\b/, () => 'Hi! Ask me about my projects, or tell a demo what to do.'],
];

function answerTo(said) {
    const text = said.toLowerCase().replace(/[’]/g, "'").replace(/[?!,]/g, ' ').replace(/\s+/g, ' ').trim();
    for (const [pattern, action] of commands) {
        const match = text.match(pattern);
        const reply = match && action(match, text);
        if (reply) return reply;
    }
    return "I only know what's on this page, and I didn't catch that. Try one of these.";
}

const tries = ['Lower the sepsis risk', 'Order two samosas', 'Fix the floor plan', 'Which projects use Python?', 'Find photos of a dog', 'How does DebateMate work?', 'Are you looking for an internship?', 'Swap the kitchen and the bathroom'];
let tryFrom = 0;

function offerTries(count) {
    get('tries').replaceChildren(...Array.from({ length: count }, (_, n) => n).map((i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = tries[(tryFrom + i) % tries.length];
        button.addEventListener('click', () => { respond(button.textContent, false); askText.focus({ preventScroll: true }); });
        return button;
    }));
    tryFrom = (tryFrom + count) % tries.length;
}

function respond(said, aloud) {
    get('heard').textContent = `You said "${said}"`;
    const reply = answerTo(said);
    get('answer').textContent = reply;
    if (aloud) speakAloud(reply);
    micNote.hidden = true;
    offerTries(narrow.matches ? 1 : 2);
}

// Listening: one sentence for each press
const levels = get('levels');
levels.append(...Array.from({ length: 32 }, () => document.createElement('span')));
const micTrouble = {
    'not-allowed': 'The microphone is blocked for this page. You can type instead.',
    'service-not-allowed': "This browser doesn't allow speech recognition here. You can type instead.",
    'audio-capture': "I can't find a microphone. You can type instead.",
    'no-speech': "I didn't hear anything. Press the button and try again.",
    network: "Your browser couldn't reach its speech service. You can type instead.",
};
let recognizer = null;
let meter = null;

async function startMeter() {
    // Only desktop Chrome and Edge can share the microphone with speech recognition
    if (!navigator.userAgentData || navigator.userAgentData.mobile || !navigator.mediaDevices) return;
    const mine = meter = { stop() { this.ended = true; } };
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const audio = new AudioContext();
        mine.stop = () => { mine.ended = true; stream.getTracks().forEach((track) => track.stop()); audio.close(); };
        if (mine.ended) { mine.stop(); return; }
        const analyser = audio.createAnalyser();
        analyser.fftSize = 128;
        audio.createMediaStreamSource(stream).connect(analyser);
        const sound = new Uint8Array(analyser.frequencyBinCount);
        (function draw() {
            if (mine.ended) return;
            analyser.getByteFrequencyData(sound);
            [...levels.children].forEach((bar, i) => { bar.style.transform = `scaleY(${Math.max(0.08, sound[Math.abs(i - 16) + 1] / 255)})`; });
            requestAnimationFrame(draw);
        })();
    } catch (error) {
        // Recognition reports microphone problems itself
    }
}

function stopListening() {
    if (recognizer) recognizer.abort();
    finishListening();
}

function finishListening() {
    recognizer = null;
    if (meter) meter.stop();
    meter = null;
    ask.classList.remove('listening');
    speak.lastElementChild.textContent = 'Talk';
}

function startListening() {
    if (canSpeak) speechSynthesis.cancel();
    const mine = recognizer = new Recognizer();
    let trouble = '';
    let heardText = '';
    mine.lang = 'en-IN';
    mine.interimResults = true;
    mine.onresult = (event) => {
        heardText = [...event.results].map((result) => result[0].transcript).join(' ').trim();
        get('heard').textContent = heardText;
    };
    mine.onerror = (event) => { trouble = micTrouble[event.error] || 'Something went wrong with the microphone. You can type instead.'; };
    mine.onend = () => {
        if (recognizer !== mine) return;
        finishListening();
        if (heardText) respond(heardText, true);
        else get('answer').textContent = trouble || micTrouble['no-speech'];
    };
    get('heard').textContent = '';
    get('answer').textContent = "I'm listening.";
    ask.classList.add('listening');
    speak.lastElementChild.textContent = 'Stop';
    try {
        mine.start();
        startMeter();
    } catch (error) {
        finishListening();
        get('answer').textContent = micTrouble['service-not-allowed'];
    }
}

speak.hidden = !Recognizer;
if (!Recognizer) {
    micNote.textContent = "This browser can't turn speech into text, so type instead. Chrome, Edge and Safari can.";
    askText.placeholder = 'Type it here';
}
speak.addEventListener('click', () => { if (recognizer) recognizer.stop(); else startListening(); });

let opener = dock;
function openAsk(event) {
    opener = event.currentTarget;
    if (ask.hidden) {
        ask.hidden = false;
        dock.hidden = true;
        get('heard').textContent = '';
        get('answer').textContent = 'Ask about my work, or tell a demo what to do.';
        offerTries(3);
    }
    (Recognizer ? speak : askText).focus({ preventScroll: true });
}

function closeAsk() {
    stopListening();
    if (canSpeak) speechSynthesis.cancel();
    ask.hidden = true;
    dock.hidden = false;
    (dock.classList.contains('away') ? opener : dock).focus({ preventScroll: true });
}

document.querySelectorAll('.talk-button').forEach((button) => button.addEventListener('click', openAsk));
get('closeAsk').addEventListener('click', closeAsk);
ask.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeAsk(); });
get('askForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const said = askText.value.trim();
    if (!said) return;
    stopListening();
    respond(said, false);
    askText.value = '';
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stopListening(); });
// The dock waits until the button at the top has scrolled away, and steps aside for the contact form
const inView = new Set();
const dockWatcher = new IntersectionObserver((entries) => {
    entries.forEach((entry) => (entry.isIntersecting ? inView.add(entry.target) : inView.delete(entry.target)));
    dock.classList.toggle('away', inView.size > 0);
});
[document.querySelector('.start .talk-button'), document.getElementById('contactForm')].forEach((element) => dockWatcher.observe(element));

// Contact form, sent through EmailJS. If it can't send, the message stays in the form.
const form = document.getElementById('contactForm');
const status = document.getElementById('formStatus');
const send = form.querySelector('.send');

function showEmailInstead() {
    const link = document.createElement('a');
    const subject = form.subject.value || 'Your portfolio';
    link.href = 'mailto:nehareddy1104@gmail.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(form.message.value);
    link.textContent = 'Send it from your email app';
    status.replaceChildren("Your message wasn't sent. ", link, ' or try again.');
}

// The email library loads when someone starts the form. The exact version is pinned and checked.
let sender;
function loadSender() {
    sender = sender || new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/@emailjs/browser@3.12.1/dist/email.min.js';
        script.integrity = 'sha384-VDbnsk/qjpIVHPQMkJiROI+vW/7cw0k8TFYVLUabm7EWoLEDwcXh09XQ6gQ86Y0B';
        script.crossOrigin = 'anonymous';
        script.onload = resolve;
        script.onerror = () => { sender = null; reject(new Error('The email library did not load')); };
        document.head.append(script);
    });
    return sender;
}
form.addEventListener('focusin', () => loadSender().catch(() => {}), { once: true });

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (form.website.value) return;
    send.disabled = true;
    send.textContent = 'Sending';
    status.textContent = '';
    try {
        await loadSender();
        await window.emailjs.sendForm('service_vewdang', 'template_s3y3ff7', form, '9sgjEJrQqeh2HmBOq');
        form.reset();
        status.textContent = "Message sent. I'll get back to you soon.";
    } catch (error) {
        showEmailInstead();
    }
    send.disabled = false;
    send.textContent = 'Send message';
});

// Follow the line: six strands of light start as a sound wave and become each project as you scroll
const line = get('line');
const filmStage = line.querySelector('.stage');
const art = get('lineArt');
const pen = art.getContext('2d');
const chapterList = [...line.querySelectorAll('.chapter')];
const strandCount = 6;
const dots = 110;
const goldLight = [255, 194, 60];
const violetLight = [178, 116, 255];
const paleLight = [243, 234, 248];

// Spread points evenly along a run of corners
function along(...corners) {
    const lengths = corners.slice(1).map(([x, y], i) => Math.hypot(x - corners[i][0], y - corners[i][1]));
    const total = lengths.reduce((sum, length) => sum + length, 0);
    return Array.from({ length: dots }, (_, i) => {
        let left = total * i / (dots - 1);
        let side = 0;
        while (side < lengths.length - 1 && left > lengths[side]) left -= lengths[side++];
        const part = lengths[side] ? Math.min(1, left / lengths[side]) : 0;
        return [0, 1].map((axis) => corners[side][axis] + (corners[side + 1][axis] - corners[side][axis]) * part);
    });
}
const curve = (at) => Array.from({ length: dots }, (_, i) => at(i / (dots - 1)));
const box = (x, y, w, h) => along([x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]);
const sound = (x, y, w, h, turns, shift) => curve((t) => [x + w * t, y + h * Math.sin(Math.PI * t) * Math.sin(t * turns + shift)]);
const beat = [[-3, 0], [-1.35, 0], [-1.25, -0.1], [-1.15, 0], [-1.02, 0], [-0.94, 0.14], [-0.82, -0.62], [-0.7, 0.36], [-0.62, 0], [-0.45, 0], [-0.35, -0.13], [-0.24, 0], [-0.1, 0]];

// Each scene: six strands and their colors. x and y are measured from the middle of the picture.
const scenes = [
    { colors: [goldLight, goldLight, violetLight, goldLight, violetLight, paleLight],
        strands: Array.from({ length: 6 }, (_, k) => curve((t) => { const x = -3 + 6 * t; return [x, Math.exp(-x * x * 0.9) * (0.66 - k * 0.09) * Math.sin(x * (7 + k * 1.1) + k * 0.7)]; })) },
    { colors: [goldLight, goldLight, goldLight, violetLight, violetLight, violetLight],
        strands: [
            along([-1.15, -0.72], [0.05, -0.72], [0.05, -0.02], [-0.72, -0.02], [-0.98, 0.24], [-0.98, -0.02], [-1.15, -0.02], [-1.15, -0.72]),
            sound(-1, -0.37, 0.9, 0.24, 26, 0), sound(-1, -0.37, 0.9, 0.15, 17, 1),
            along([1.15, 0.02], [0.2, 0.02], [0.2, 0.68], [0.76, 0.68], [0.98, 0.92], [0.98, 0.68], [1.15, 0.68], [1.15, 0.02]),
            sound(0.32, 0.35, 0.7, 0.22, 22, 2), sound(0.32, 0.35, 0.7, 0.13, 14, 0)] },
    { colors: [violetLight, goldLight, goldLight, paleLight, goldLight, violetLight],
        strands: [[0, 0.95], [0.18, 0.62], [0.18, 0.98], [0.36, 0.9], [0.36, 1.1], [0.18, 0.7]].map(([indent, end], k) => {
            const row = -0.62 + k * 0.25;
            return curve((t) => {
                if (t > 0.6) return [indent + (end + 0.25 - indent) * (t - 0.6) / 0.4, row];
                const s = t / 0.6;
                const join = Math.max(0, (s - 0.62) / 0.38);
                return [-3 + (3 + indent) * s, row * join * join * (3 - 2 * join) + 0.42 * Math.exp(-((s - 0.62) ** 2) * 60) * Math.sin(s * 62 + k * 0.5)];
            });
        }) },
    { colors: [goldLight, goldLight, goldLight, violetLight, violetLight, paleLight],
        strands: Array.from({ length: 6 }, (_, k) => along(...beat, ...Array.from({ length: 12 }, (_, i) => {
            const t = (i + 1) / 12;
            const end = [-0.78, -0.7, -0.6, 0.5, 0.6, 0.68][k];
            return [-0.1 + 1.3 * t, end * (1 - (1 - t) ** 2)];
        }))) },
    { colors: [goldLight, paleLight, paleLight, violetLight, violetLight, goldLight],
        strands: [
            box(-1, -0.75, 2, 1.5), along([0.1, -0.75], [0.1, -0.2], [0.1, 0.02]), along([-1, 0.02], [-0.45, 0.02], [0.1, 0.02], [1, 0.02]),
            along([-0.25, 0.75], [-0.25, 0.4], ...Array.from({ length: 10 }, (_, i) => [-0.25 + 0.35 * Math.sin((i + 1) * Math.PI / 20), 0.75 - 0.35 * Math.cos((i + 1) * Math.PI / 20)])),
            box(0.38, -0.55, 0.42, 0.34), box(-0.72, -0.53, 0.5, 0.32)] },
    { colors: [violetLight, violetLight, goldLight, violetLight, violetLight, paleLight],
        strands: [box(-1.15, -0.72, 0.66, 0.56), box(-0.33, -0.72, 0.66, 0.56), box(-0.36, 0.04, 0.72, 0.62), box(0.49, -0.72, 0.66, 0.56), box(-1.27, 0.08, 0.66, 0.56),
            curve((t) => (t < 0.85 ? [0.56 * Math.cos(0.8 + t / 0.85 * 2 * Math.PI), 0.35 + 0.56 * Math.sin(0.8 + t / 0.85 * 2 * Math.PI)] : [0.39 + (t - 0.85) * 3, 0.752 + (t - 0.85) * 2.6]))] },
    { colors: [paleLight, goldLight, goldLight, goldLight, violetLight, violetLight],
        strands: [
            along([-0.62, -0.95], [0.62, -0.95], [0.62, 0.9], [0.41, 0.76], [0.2, 0.9], [0, 0.76], [-0.2, 0.9], [-0.41, 0.76], [-0.62, 0.9], [-0.62, -0.95]),
            along([-0.4, -0.64], [0.4, -0.64]), along([-0.4, -0.4], [0.22, -0.4]), along([-0.4, -0.16], [0.32, -0.16]),
            along([-0.4, 0.1], [0.4, 0.1]), along([-0.26, 0.42], [-0.06, 0.6], [0.34, 0.26])] },
];

let artWidth = 0;
let artHeight = 0;
let filmFrame;
let filmSeen = false;
let story = 0;
let hum = 0;
let pull = 0;
const pointer = [0, 0];
const ease = (t) => t * t * (3 - 2 * t);
const limit = (value) => Math.min(1, Math.max(0, value));

const stopMarks = chapterList.map((_, i) => {
    const mark = document.createElement('span');
    mark.className = 'stop';
    mark.style.top = `calc(${i} * var(--step))`;
    return mark;
});
const stopLinks = chapterList.slice(1).map((chapter, i) => {
    const link = document.createElement('a');
    const from = chapter.querySelector('.try').getAttribute('href').slice(1);
    link.href = '#line';
    link.textContent = projects.find(({ id }) => id === from).name.replace(' Management System', '').replace(' Prediction', '');
    link.addEventListener('click', (event) => { event.preventDefault(); travelTo(stopMarks[i + 1]); });
    return link;
});
get('stops').append(...stopLinks);

function sizeArt() {
    const sharp = Math.min(devicePixelRatio || 1, 1.5);
    artWidth = filmStage.clientWidth;
    artHeight = filmStage.clientHeight;
    art.width = artWidth * sharp;
    art.height = artHeight * sharp;
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    pen.lineCap = pen.lineJoin = 'round';
}

function trace(points, from, to) {
    pen.beginPath();
    for (let i = from; i <= to; i++) pen.lineTo(points[i][0], points[i][1]);
    pen.stroke();
}

function drawLine(now) {
    const steps = scenes.length - 1;
    const room = line.offsetHeight - filmStage.offsetHeight;
    const target = limit(-line.getBoundingClientRect().top / room) * steps;
    const moved = target - story;
    // Follow the scroll closely, with a little softness
    story = Math.abs(moved) > 1.5 ? target : story + moved * 0.22;
    hum = Math.min(1, hum * 0.93 + Math.abs(moved) * 0.12);
    const scene = Math.min(steps - 1, Math.floor(story));
    const change = limit((story - scene - 0.22) / 0.56);
    const [before, after] = [scenes[scene], scenes[scene + 1]];

    chapterList.forEach((chapter, i) => {
        const away = story - i;
        const shown = limit(1 - (Math.abs(away) - 0.26) / 0.2);
        chapter.style.opacity = shown.toFixed(3);
        chapter.style.transform = `translateY(${(-away * 90).toFixed(1)}px)`;
        chapter.classList.toggle('on', shown > 0.5);
    });
    const here = Math.round(story) - 1;
    stopLinks.forEach((link, i) => { if (i === here) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current'); });

    const wide = artWidth > 900;
    const size = wide ? Math.min(artWidth * 0.17, artHeight * 0.34, 270) : Math.min(artWidth * 0.36, artHeight * 0.22);
    const middleX = artWidth * (wide ? 0.53 : 0.5);
    const middleY = artHeight * (wide ? 0.39 : 0.3);

    // Strands that run off the picture always reach the edge of the screen
    const reach = (x) => (x < -2.9 ? Math.min(x, -(middleX + 40) / size) : x > 2.9 ? Math.max(x, (artWidth - middleX + 40) / size) : x);

    pen.clearRect(0, 0, artWidth, artHeight);
    const halo = pen.createRadialGradient(middleX, middleY, 0, middleX, middleY, size * 2.2);
    halo.addColorStop(0, `rgba(107, 47, 179, ${0.5 + hum * 0.3})`);
    halo.addColorStop(1, 'rgba(107, 47, 179, 0)');
    pen.fillStyle = halo;
    pen.fillRect(0, 0, artWidth, artHeight);

    pen.globalCompositeOperation = 'lighter';
    for (let k = 0; k < strandCount; k++) {
        const turn = ease(limit(change * 1.5 - k * 0.1));
        // While it changes, the line loosens and hums like a voice
        const loose = Math.sin(Math.PI * turn) * 0.16 + hum * 0.03 + 0.006;
        const points = before.strands[k].map(([x, y], i) => {
            const [nextX, nextY] = after.strands[k][i];
            const wobble = loose * Math.sin(i * 0.33 + now * 0.005 + k * 1.3);
            let px = middleX + (reach(x) + (reach(nextX) - reach(x)) * turn + wobble * 0.3) * size;
            let py = middleY + (y + (nextY - y) * turn + wobble) * size;
            const near = pull * 26 * Math.exp(-((px - pointer[0]) ** 2 + (py - pointer[1]) ** 2) / 9000);
            if (near > 0.3) {
                const far = Math.hypot(px - pointer[0], py - pointer[1]) || 1;
                px += (px - pointer[0]) / far * near;
                py += (py - pointer[1]) / far * near;
            }
            return [px, py];
        });
        const color = before.colors[k].map((part, i) => Math.round(part + (after.colors[k][i] - part) * turn)).join(',');
        [[22, 0.07], [9, 0.16], [2.6, 0.95]].forEach(([width, strength]) => {
            pen.lineWidth = width;
            pen.strokeStyle = `rgba(${color},${strength})`;
            trace(points, 0, dots - 1);
        });
        // A bright spark runs along each strand
        const spark = Math.floor((now * 0.022 + k * 23) % (dots + 24)) - 12;
        const [from, to] = [Math.max(0, spark - 7), Math.min(dots - 1, spark + 7)];
        if (to > from) {
            pen.lineWidth = 12;
            pen.strokeStyle = `rgba(${color},0.28)`;
            trace(points, from, to);
            pen.lineWidth = 3.4;
            pen.strokeStyle = 'rgba(255,255,255,0.95)';
            trace(points, from, to);
        }
    }
    pen.globalCompositeOperation = 'source-over';
    filmFrame = filmSeen ? requestAnimationFrame(drawLine) : 0;
}

function setFilm() {
    const on = !calm.matches;
    line.classList.toggle('film', on);
    get('stops').hidden = !on;
    stopMarks.forEach((mark) => (on ? line.append(mark) : mark.remove()));
    cancelAnimationFrame(filmFrame);
    filmFrame = 0;
    if (!on) { chapterList.forEach((chapter) => chapter.removeAttribute('style')); return; }
    sizeArt();
    if (filmSeen) filmFrame = requestAnimationFrame(drawLine);
}

new IntersectionObserver(([entry]) => {
    filmSeen = entry.isIntersecting;
    if (filmSeen && !filmFrame && !calm.matches) filmFrame = requestAnimationFrame(drawLine);
}).observe(filmStage);
new ResizeObserver(() => { if (!calm.matches) sizeArt(); }).observe(filmStage);
calm.addEventListener('change', setFilm);
filmStage.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    const place = filmStage.getBoundingClientRect();
    pointer[0] = event.clientX - place.left;
    pointer[1] = event.clientY - place.top;
    pull = 1;
});
filmStage.addEventListener('pointerleave', () => { pull = 0; });
// Tabbing to a chapter's link brings that chapter on screen
chapterList.forEach((chapter, i) => chapter.addEventListener('focusin', () => {
    if (!calm.matches && !chapter.classList.contains('on')) travelTo(stopMarks[i]);
}));
setFilm();
