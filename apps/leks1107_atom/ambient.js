'use strict';

const LIGHT = 'de.bmw.infotainment.misc.ComfortFunctionIuK';
const STATUS = 'statusAmbientLightInteriorColour';
const SET = 'ambientLightInteriorColour';
const GAP_MS = 1500;
const CONFIRM_MS = 2500;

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
    constructor(signals, log, canShow, report = () => {}, now = Date.now, trace = () => {}) {
        this.signals = signals;
        this.log = log;
        this.canShow = canShow;
        this.report = report;
        this.now = now;
        this.trace = trace;
        this.proxy = null;
        this.writable = true;
        this.current = null;
        this.lastWrite = -Infinity;
        this.cue = null;
        this.busy = false;
        this.confirmation = null;
    }

    async start() {
        try {
            const watch = await this.signals.watch(LIGHT, '1', {
                [STATUS]: (v) => this.observe(v),
            }, this.log, { pollMs: 2000 });
            this.proxy = watch.proxy || null;
            if (!this.proxy) this.log.warn('ATOM ambient: factory lighting unavailable');
            if (this.proxy && this.signals.loadConfig) {
                const config = this.signals.loadConfig(LIGHT);
                const field = config.fields && config.fields[SET];
                this.writable = !!(field && field.setter);
            }
            this.trace(!this.proxy ? 'BMW lighting interface unavailable' :
                this.writable ? 'BMW lighting interface ready' : 'BMW interface has colour read access only');
        } catch (e) {
            this.log.warn('ATOM ambient: ' + e.message);
            this.trace('BMW lighting setup failed', true);
        }
    }

    observe(value) {
        const n = profileOf(value);
        const cue = this.cue;
        // A colour selected in iDrive while ATOM owns the effect takes priority.
        if (cue && cue.requested !== null && n !== null && n !== this.current &&
            n !== cue.requested && n !== cue.applied) {
            this.cue = null;
            this.confirmation = null;
            this.trace('BMW selected another profile. ATOM released the colour.');
        }
        if (cue && cue.phase === 'settled' && n === cue.original) this.cue = null;
        if (this.confirmation && n === this.confirmation.target) {
            this.log.info('ATOM ambient: confirmed profile ' + n);
            this.trace('BMW confirmed ' + this.confirmation.label + ' profile #' + n);
            this.confirmation = null;
        } else if (n !== this.current) {
            this.trace(n === null ? 'BMW colour profile unavailable' : 'BMW reported profile #' + n);
        }
        this.current = n;
    }

    profile() {
        return this.proxy ? this.current : null;
    }

    spin(blue, gold) {
        if (!this.canShow()) { this.trace('SPIN lighting skipped. Sync off or game screen inactive.'); return; }
        if (!isProfile(blue)) { this.report('Save a SPIN colour in ATOM Settings.'); return; }
        if (!this.writable) { this.report('BMW colour command is unavailable.'); return; }
        const original = this.cue ? this.cue.original : this.profile();
        if (!isProfile(original)) { this.report('Waiting for the BMW ambient colour.'); return; }
        if (!this.cue) {
            this.cue = { original, applied: original, requested: null, restoreFailures: 0 };
            if (blue === original) this.report('SPIN already matches the BMW colour.');
        }
        Object.assign(this.cue, { target: blue, gold, phase: 'spin', until: null });
        this.tick();
    }

    result(won) {
        const cue = this.cue;
        if (!cue || cue.phase !== 'spin') return;
        if (won && isProfile(cue.gold) && this.canShow()) {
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
        const now = this.now();
        if (this.confirmation && now >= this.confirmation.until) {
            this.log.warn('ATOM ambient: BMW did not report profile ' + this.confirmation.target);
            if (this.canShow()) this.report('BMW did not confirm the ' + this.confirmation.label + ' colour.');
            this.confirmation = null;
        }
        const cue = this.cue;
        if (!cue || this.busy || cue.phase === 'settled') return;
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
        const label = phase === 'win' ? 'WIN' : 'SPIN';
        const confirmation = phase === 'restore' ? null : { target, label, until: now + CONFIRM_MS };
        if (confirmation) this.confirmation = confirmation;
        const command = phase === 'restore' ? 'RESTORE' : label;
        this.trace('Sending ' + command + ' profile #' + target);
        Promise.resolve().then(() => this.signals.set(this.proxy, SET, profileRequest(target)))
            .then(() => {
                this.trace(command + ' request returned OK');
                cue.applied = target;
                if (cue.target !== target || cue.phase !== phase) return;
                if (phase === 'win') cue.until = this.now() + GAP_MS;
                if (phase === 'restore' && this.cue === cue) {
                    if (this.current === target) this.cue = null;
                    else cue.phase = 'settled';
                }
            }, (err) => {
                const detail = String(err && (err.message || err) || 'Unknown error')
                    .replace(/[^\x20-\x7e]+/g, ' ').slice(0, 95);
                this.log.warn('ATOM ambient: profile ' + target + ': ' + detail);
                this.trace(command + ' error: ' + detail, true);
                if (confirmation && this.confirmation === confirmation) {
                    this.confirmation = null;
                    if (this.canShow()) this.report('BMW colour command failed (' + label + ').');
                }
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
