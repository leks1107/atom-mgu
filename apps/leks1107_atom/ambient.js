'use strict';

const LIGHT = 'de.bmw.infotainment.misc.ComfortFunctionIuK';
const STATUS = 'statusAmbientLightInteriorColour';
const SET = 'ambientLightInteriorColour';
const GAP_MS = 1500;
const PROFILE_AGE_MS = 6000;

const isProfile = (n) => Number.isInteger(n) && n >= 1 && n <= 12;

function profileOf(value) {
    const raw = value && value.statusMenuAmbientePanoramicRoofInteriorLighting;
    const match = /^FARBAUSWAHL_(\d+)$/.exec(String(raw));
    const n = Number(match ? match[1] : raw);
    return isProfile(n) ? n : null;
}

// Set the factory menu profile only. The other fields keep their current values.
function profileRequest(n) {
    return {
        controlMenuAmbientePanoramicRoofInteriorLighting: 'FARBAUSWAHL_' + n,
        controlModeAmbientePanoramicRoofInteriorLighting: 'SIGNAL_UNBEFUELLT',
        controlDynamicInteriorLighting: 'SIGNAL_UNBEFUELLT',
        controlDynamicAmbienteInteriorLighting: 'SIGNAL_UNBEFUELLT',
        controlHueInteriorLighting: 4095,
        controlHueValueLayer1IndividualGroup: 255,
        controlHueValueLayer2IndividualGroup: 255,
        controlHueValueLayer3IndividualGroup: 255,
        controlBrightnessValueBrightnessOffsetAmbientePanoramicRoofInteriorLighting: 255,
    };
}

class Ambient {
    constructor(signals, log, canShow, now = Date.now) {
        this.signals = signals;
        this.log = log;
        this.canShow = canShow;
        this.now = now;
        this.proxy = null;
        this.current = null;
        this.seenAt = -Infinity;
        this.lastWrite = -Infinity;
        this.cue = null;
        this.busy = false;
    }

    async start() {
        try {
            const watch = await this.signals.watch(LIGHT, '1', {
                [STATUS]: (v) => this.observe(v),
            }, this.log, { pollMs: 2000 });
            this.proxy = watch.proxy || null;
            if (!this.proxy) this.log.warn('ATOM ambient: factory lighting unavailable');
        } catch (e) {
            this.log.warn('ATOM ambient: ' + e.message);
        }
    }

    observe(value) {
        const n = profileOf(value);
        const cue = this.cue;
        // A colour selected in iDrive while ATOM owns the effect takes priority.
        if (cue && cue.requested !== null && n !== null && n !== this.current &&
            n !== cue.requested && n !== cue.applied) this.cue = null;
        if (cue && cue.phase === 'settled' && n === cue.original) this.cue = null;
        this.current = n;
        this.seenAt = this.now();
    }

    profile() {
        return this.proxy && this.now() - this.seenAt < PROFILE_AGE_MS ? this.current : null;
    }

    spin(blue, gold) {
        if (!this.canShow() || !isProfile(blue) || !isProfile(gold)) return;
        const original = this.cue ? this.cue.original : this.profile();
        if (!isProfile(original)) return;
        if (!this.cue) {
            this.cue = { original, applied: original, requested: null, restoreFailures: 0 };
        }
        Object.assign(this.cue, { target: blue, gold, phase: 'spin', until: null });
        this.tick();
    }

    result(won) {
        const cue = this.cue;
        if (!cue || cue.phase !== 'spin') return;
        if (won && this.canShow()) {
            Object.assign(cue, { target: cue.gold, phase: 'win', until: null });
            this.tick();
        } else this.restore();
    }

    restore() {
        if (!this.cue || this.cue.phase === 'settled') return;
        this.cue.phase = 'restore';
        this.cue.target = this.cue.original;
        this.tick();
    }

    tick() {
        const cue = this.cue;
        if (!cue || this.busy || cue.phase === 'settled') return;
        const now = this.now();
        if (cue.phase !== 'restore' &&
            (!this.canShow() || (cue.until !== null && now >= cue.until))) {
            cue.phase = 'restore';
            cue.target = cue.original;
        }
        if (cue.target === cue.applied &&
            (cue.phase !== 'restore' || cue.restoreFailures === 0)) {
            if (cue.phase === 'restore') this.cue = null;
            if (cue.phase === 'win' && cue.until === null) cue.until = now + GAP_MS;
            return;
        }
        if (now - this.lastWrite < GAP_MS) return;

        const target = cue.target;
        const phase = cue.phase;
        cue.requested = target;
        this.lastWrite = now;
        this.busy = true;
        Promise.resolve().then(() => this.signals.set(this.proxy, SET, profileRequest(target)))
            .then(() => {
                cue.applied = target;
                if (cue.target !== target || cue.phase !== phase) return;
                if (phase === 'win') cue.until = this.now() + GAP_MS;
                if (phase === 'restore' && this.cue === cue) {
                    if (this.current === target) this.cue = null;
                    else cue.phase = 'settled';
                }
            }, (err) => {
                this.log.warn('ATOM ambient: profile ' + target + ': ' + err.message);
                if (this.cue !== cue) return;
                if (phase === 'restore' && cue.restoreFailures) {
                    this.cue = null;
                    return;
                }
                // A failed reply can follow an applied command. Attempt to restore the original.
                cue.restoreFailures++;
                cue.phase = 'restore';
                cue.target = cue.original;
            }).then(() => {
                this.busy = false;
                this.tick();
            });
    }
}

module.exports = { Ambient };
