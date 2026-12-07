'use strict';

const assert = require('assert');
const { Ambient } = require('../apps/leks1107_atom/ambient');

async function setup(writable = true) {
    let time = 0, allowed = true, status, fail = false;
    const writes = [], messages = [], events = [];
    const proxy = {};
    const signals = {
        loadConfig() {
            return { fields: { ambientLightInteriorColour: writable ? { setter: {} } : {} } };
        },
        async watch(_iface, _instance, handlers) {
            status = handlers.statusAmbientLightInteriorColour;
            return { proxy };
        },
        async set(p, field, value) {
            assert.strictEqual(p, proxy);
            assert.strictEqual(field, 'ambientLightInteriorColour');
            assert.strictEqual(value.controlBrightnessValueBrightnessOffsetAmbientePanoramicRoofInteriorLighting, 255);
            writes.push(Number(value.controlMenuAmbientePanoramicRoofInteriorLighting.split('_')[1]));
            if (fail) { fail = false; throw new Error('test timeout'); }
        },
    };
    const ambient = new Ambient(signals, { info() {}, warn() {} }, () => allowed,
        (message) => messages.push(message), () => time, (event) => events.push(event));
    await ambient.start();
    return {
        ambient, writes, messages, events,
        read: (n) => status({ statusMenuAmbientePanoramicRoofInteriorLighting: n }),
        failNext: () => { fail = true; },
        block: () => { allowed = false; },
        wait: async (ms = 0) => {
            time += ms;
            ambient.tick();
            await new Promise((resolve) => setImmediate(resolve));
        },
    };
}

(async () => {
    const win = await setup();
    win.ambient.spin(3, 5);
    await win.wait();
    assert.deepStrictEqual(win.writes, []);
    win.read('FARBAUSWAHL_1');
    win.ambient.spin(3, 5);
    await win.wait();
    win.read(3);
    win.ambient.result(true);
    await win.wait(1499);
    assert.deepStrictEqual(win.writes, [3]);
    await win.wait(1);
    win.read(5);
    assert.deepStrictEqual(win.writes, [3, 5]);
    await win.wait(1499);
    assert.deepStrictEqual(win.writes, [3, 5]);
    await win.wait(1);
    assert.deepStrictEqual(win.writes, [3, 5, 1]);
    assert.ok(win.events.includes('Sending SPIN profile #3'));
    assert.ok(win.events.includes('BMW confirmed WIN profile #5'));
    assert.ok(win.events.includes('RESTORE request returned OK'));

    const loss = await setup();
    loss.read(1);
    loss.ambient.spin(3, 5);
    await loss.wait();
    loss.read(3);
    loss.ambient.result(false);
    await loss.wait(2300);
    assert.deepStrictEqual(loss.writes, [3, 1]);

    const leaving = await setup();
    leaving.read(1);
    leaving.ambient.spin(3, 5);
    await leaving.wait();
    leaving.read(3);
    leaving.ambient.result(true);
    leaving.block();
    await leaving.wait(1500);
    assert.deepStrictEqual(leaving.writes, [3, 1]);

    const manual = await setup();
    manual.read(1);
    manual.ambient.spin(3, 5);
    await manual.wait();
    manual.read(3);
    manual.read(7);
    manual.ambient.result(true);
    await manual.wait(4000);
    assert.deepStrictEqual(manual.writes, [3]);

    const failure = await setup();
    failure.read(1);
    failure.failNext();
    failure.ambient.spin(3, 5);
    await failure.wait();
    await failure.wait(1500);
    assert.deepStrictEqual(failure.writes, [3, 1]);

    const queued = await setup();
    queued.read(1);
    queued.ambient.spin(3, 5);
    await queued.wait();
    queued.read(3);
    queued.ambient.result(false);
    await queued.wait(1500);
    queued.ambient.spin(3, 5);
    queued.read(1);
    await queued.wait(1500);
    queued.read(3);
    queued.ambient.result(false);
    await queued.wait(1500);
    assert.deepStrictEqual(queued.writes, [3, 1, 3, 1]);

    const spinOnly = await setup();
    spinOnly.read(1);
    await spinOnly.wait(30000);
    spinOnly.ambient.spin(3, 0);
    await spinOnly.wait();
    spinOnly.read(3);
    spinOnly.ambient.result(true);
    await spinOnly.wait(1500);
    assert.deepStrictEqual(spinOnly.writes, [3, 1]);
    assert.deepStrictEqual(spinOnly.messages, []);

    const noSetter = await setup(false);
    noSetter.read(1);
    assert.strictEqual(noSetter.ambient.profile(), 1);
    noSetter.ambient.spin(3, 5);
    await noSetter.wait();
    assert.deepStrictEqual(noSetter.writes, []);
    assert.deepStrictEqual(noSetter.messages, ['BMW colour command is unavailable.']);

    const noStatus = await setup();
    noStatus.read(1);
    noStatus.ambient.spin(3, 5);
    await noStatus.wait(2501);
    assert.deepStrictEqual(noStatus.writes, [3]);
    assert.deepStrictEqual(noStatus.messages, ['BMW did not confirm the SPIN colour.']);
    assert.deepStrictEqual(failure.messages, ['BMW colour command failed (SPIN).']);
    assert.ok(failure.events.includes('SPIN error: test timeout'));

    console.log('Ambient: restored colours, independent SPIN, stable profiles and command diagnostics passed.');
})().catch((err) => {
    console.error(err);
    process.exitCode = 1;
});
