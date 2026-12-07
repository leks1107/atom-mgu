'use strict';
/**
 * parked.js - "parked only" for games and anything else that mustn't run while driving.
 *
 *   const parked = require('./kit/parked').watch(ctx, log);
 *   parked.moving()   // true while the car drives (above MAX_KMH)
 *   parked.speed()    // recent speed in km/h, or null
 *
 * Needs "de.bmw.infotainment.vehicle.Vehicle2": { "statusCarSpeed2": "rs" } in app.json "signals".
 * The watch polls every 2 s, since standing still may not generate notifications.
 * A missing, invalid or expired speed reading does not establish a standstill.
 */
const MAX_KMH = 3;
const MAX_AGE_MS = 5000;

function watch(ctx, log) {
    let speed = null;
    let updated = 0;
    const recentSpeed = () => Date.now() - updated < MAX_AGE_MS ? speed : null;
    ctx.signals.watch('de.bmw.infotainment.vehicle.Vehicle2', '1', {
        statusCarSpeed2: (v) => {
            const k = v && v.speedVehicleCentreOfGravity;
            speed = Number.isFinite(k) && k >= 0 && k < 65535 ? k * 0.015625 : null;
            updated = Date.now();
        },
    }, log, { pollMs: 2000 }).then((s) => log && log.info('parked check: speed ' + (s.error ? 'error: ' + s.error : 'subscribed')));
    return {
        moving: () => recentSpeed() > MAX_KMH,
        speed: recentSpeed,
    };
}

module.exports = { watch, MAX_KMH };
