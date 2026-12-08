/**
 * Vocabify FX & Auto Background Study Music Engine
 * - Synthesized cozy Web Audio API study music (zero external MP3 dependency)
 * - Auto-starts on load or seamlessly on first user interaction
 * - Smooth scroll-reveal animations, confetti bursts, and UI micro-SFX
 */
(function () {
    'use strict';

    const LS_ON    = 'vocabify_music_on';
    const LS_TRACK = 'vocabify_music_track';
    const LS_VOL   = 'vocabify_music_vol';

    // Track definitions: warm pentatonic/jazz chord progressions & melodies
    const TRACKS = {
        cozy: {
            name: 'Cozy Lo-Fi',
            bpm: 74,
            wave: 'triangle',
            cutoff: 1250,
            chords: [
                [261.63, 329.63, 392.00, 493.88], // Cmaj7
                [220.00, 261.63, 329.63, 392.00], // Am7
                [174.61, 220.00, 261.63, 329.63], // Fmaj7
                [196.00, 246.94, 293.66, 329.63], // G6
            ],
            melody: [523.25, 659.25, 587.33, 493.88, 440.00, 523.25, 659.25, 783.99,
                     698.46, 659.25, 587.33, 523.25, 587.33, 659.25, 587.33, 493.88],
        },
        marimba: {
            name: 'Pastel Marimba',
            bpm: 90,
            wave: 'sine',
            cutoff: 1900,
            chords: [
                [174.61, 220.00, 261.63, 329.63], // Fmaj7
                [196.00, 246.94, 293.66, 349.23], // G7sus
                [220.00, 261.63, 329.63, 392.00], // Am7
                [261.63, 329.63, 392.00, 493.88], // Cmaj7
            ],
            melody: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440.00,
                     523.25, 659.25, 783.99, 880.00, 783.99, 659.25, 587.33, 523.25],
        },
        piano: {
            name: 'Calm Piano',
            bpm: 64,
            wave: 'sine',
            cutoff: 1100,
            chords: [
                [293.66, 349.23, 440.00, 523.25], // Dm7
                [196.00, 246.94, 293.66, 349.23], // G7
                [261.63, 329.63, 392.00, 493.88], // Cmaj7
                [220.00, 261.63, 329.63, 392.00], // Am7
            ],
            melody: [440.00, 523.25, 587.33, 659.25, 587.33, 523.25, 493.88, 440.00,
                     392.00, 440.00, 523.25, 659.25, 587.33, 523.25, 440.00, 392.00],
        },
    };

    const TRACK_KEYS = Object.keys(TRACKS);

    let ctx = null;
    let masterGain = null;
    let filterNode = null;
    let stepTimer = null;
    let stepIndex = 0;

    let musicOn = localStorage.getItem(LS_ON) !== 'false';
    let trackKey = TRACKS[localStorage.getItem(LS_TRACK)] ? localStorage.getItem(LS_TRACK) : 'cozy';
    let volume = parseFloat(localStorage.getItem(LS_VOL) || '0.28');
    if (isNaN(volume) || volume < 0 || volume > 1) volume = 0.28;

    let isPlayingNow = false;
    let waitingGesture = false;

    function ensureAudio() {
        if (!ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return false;
            ctx = new AudioCtx();
            filterNode = ctx.createBiquadFilter();
            filterNode.type = 'lowpass';
            filterNode.frequency.value = TRACKS[trackKey].cutoff;

            masterGain = ctx.createGain();
            masterGain.gain.value = 0.0001;

            filterNode.connect(masterGain);
            masterGain.connect(ctx.destination);
        }
        return true;
    }

    function playTone(freq, startTime, duration, vol, type) {
        if (!ctx || !filterNode) return;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(freq, startTime);

        env.gain.setValueAtTime(0.0001, startTime);
        env.gain.linearRampToValueAtTime(vol, startTime + 0.03);
        env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

        osc.connect(env);
        env.connect(filterNode);
        osc.start(startTime);
        osc.stop(startTime + duration + 0.05);
    }

    function tickSequencer() {
        if (!ctx || !isPlayingNow || ctx.state !== 'running') return;
        const track = TRACKS[trackKey];
        const beatSec = 60 / track.bpm;
        const eighth = beatSec / 2;
        const now = ctx.currentTime + 0.02;

        // Every 4 eighth-notes (half bar), play a warm soft chord pad
        if (stepIndex % 4 === 0) {
            const chordIdx = Math.floor(stepIndex / 4) % track.chords.length;
            const chord = track.chords[chordIdx];
            chord.forEach((f, idx) => {
                playTone(f, now + idx * 0.025, beatSec * 1.9, 0.09, 'sine');
            });
            // Soft warm bass root
            playTone(chord[0] / 2, now, beatSec * 1.8, 0.12, 'triangle');
        }

        // Play soft melody chime on gentle rhythm
        if (stepIndex % 2 === 0 || stepIndex % 8 === 5) {
            const melIdx = stepIndex % track.melody.length;
            const melFreq = track.melody[melIdx];
            playTone(melFreq, now, eighth * 1.6, 0.11, track.wave);
        }

        stepIndex = (stepIndex + 1) % 32;
        stepTimer = setTimeout(tickSequencer, eighth * 1000);
    }

    async function startMusic() {
        if (!ensureAudio()) return false;
        try {
            if (ctx.state === 'suspended') {
                await ctx.resume();
            }
        } catch (e) {
            // Autoplay blocked until gesture
        }

        if (ctx.state !== 'running') {
            waitingGesture = true;
            updateWidgetUI();
            return false;
        }

        waitingGesture = false;
        filterNode.frequency.setValueAtTime(TRACKS[trackKey].cutoff, ctx.currentTime);
        masterGain.gain.cancelScheduledValues(ctx.currentTime);
        masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), ctx.currentTime);
        masterGain.gain.linearRampToValueAtTime(Math.max(0.02, volume), ctx.currentTime + 0.6);

        if (!isPlayingNow) {
            isPlayingNow = true;
            tickSequencer();
        }
        updateWidgetUI();
        return true;
    }

    function stopMusic() {
        isPlayingNow = false;
        waitingGesture = false;
        clearTimeout(stepTimer);
        if (ctx && masterGain) {
            masterGain.gain.cancelScheduledValues(ctx.currentTime);
            masterGain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
        }
        updateWidgetUI();
    }

    function toggleMusic() {
        musicOn = !musicOn;
        localStorage.setItem(LS_ON, musicOn ? 'true' : 'false');
        if (musicOn) {
            startMusic();
        } else {
            stopMusic();
        }
    }

    function cycleTrack() {
        const idx = TRACK_KEYS.indexOf(trackKey);
        trackKey = TRACK_KEYS[(idx + 1) % TRACK_KEYS.length];
        localStorage.setItem(LS_TRACK, trackKey);
        if (filterNode && ctx) {
            filterNode.frequency.setValueAtTime(TRACKS[trackKey].cutoff, ctx.currentTime);
        }
        if (!musicOn) {
            musicOn = true;
            localStorage.setItem(LS_ON, 'true');
            startMusic();
        }
        updateWidgetUI();
    }

    // Gentle UI Sound Effects
    window.vocabifySFX = {
        playCorrect() {
            if (!musicOn && !ctx) return;
            if (!ensureAudio() || ctx.state !== 'running') return;
            const t = ctx.currentTime;
            playTone(523.25, t, 0.16, 0.16, 'triangle');
            playTone(659.25, t + 0.08, 0.18, 0.16, 'triangle');
            playTone(783.99, t + 0.16, 0.28, 0.18, 'sine');
        },
        playWrong() {
            if (!musicOn && !ctx) return;
            if (!ensureAudio() || ctx.state !== 'running') return;
            const t = ctx.currentTime;
            playTone(260, t, 0.18, 0.12, 'triangle');
            playTone(210, t + 0.11, 0.24, 0.12, 'triangle');
        },
        playFlip() {
            if (!musicOn && !ctx) return;
            if (!ensureAudio() || ctx.state !== 'running') return;
            const t = ctx.currentTime;
            playTone(440, t, 0.09, 0.08, 'sine');
            playTone(587.33, t + 0.04, 0.11, 0.08, 'sine');
        }
    };

    // Pastel Confetti Burst
    window.vocabifyConfetti = function (count = 34) {
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const colors = ['#ef8db3', '#c7e778', '#fceea8', '#b3e5fc', '#d3b5e5'];
        const wrap = document.createElement('div');
        wrap.className = 'vfx-confetti-layer';
        document.body.appendChild(wrap);

        for (let i = 0; i < count; i++) {
            const p = document.createElement('span');
            p.className = 'vfx-confetti-piece';
            const left = 15 + Math.random() * 70;
            const delay = Math.random() * 0.25;
            const dur = 1.2 + Math.random() * 0.9;
            const rot = (Math.random() - 0.5) * 540;
            const dx = (Math.random() - 0.5) * 260;

            p.style.left = left + 'vw';
            p.style.background = colors[i % colors.length];
            p.style.setProperty('--dx', dx + 'px');
            p.style.setProperty('--rot', rot + 'deg');
            p.style.animationDuration = dur + 's';
            p.style.animationDelay = delay + 's';
            wrap.appendChild(p);
        }

        setTimeout(() => wrap.remove(), 2500);
    };

    // Floating Music Player Widget
    let widgetEl = null;

    function updateWidgetUI() {
        if (!widgetEl) return;
        const toggleBtn = widgetEl.querySelector('.vfx-music-toggle');
        const eq = widgetEl.querySelector('.vfx-eq');
        const trackBtn = widgetEl.querySelector('.vfx-track-btn');
        const statusEl = widgetEl.querySelector('.vfx-music-status');

        const active = musicOn && isPlayingNow;
        widgetEl.classList.toggle('is-playing', active);
        eq.classList.toggle('paused', !active);
        toggleBtn.innerHTML = active ? '⏸' : '▶';
        toggleBtn.title = active ? 'Jeda musik' : 'Putar musik';
        trackBtn.textContent = TRACKS[trackKey].name;

        if (!musicOn) {
            statusEl.textContent = 'Musik: OFF';
        } else if (waitingGesture && !isPlayingNow) {
            statusEl.textContent = 'Klik layar / ▶ untuk mulai';
        } else {
            statusEl.textContent = 'Sedang diputar';
        }
    }

    function buildMusicWidget() {
        widgetEl = document.createElement('div');
        widgetEl.className = 'vfx-music-widget';
        widgetEl.innerHTML = `
            <button type="button" class="vfx-music-toggle" aria-label="Putar atau jeda musik">▶</button>
            <div class="vfx-eq paused" aria-hidden="true">
                <span></span><span></span><span></span><span></span>
            </div>
            <div class="vfx-music-info">
                <button type="button" class="vfx-track-btn" title="Ganti lagu belajar">${TRACKS[trackKey].name}</button>
                <div class="vfx-music-status">Musik belajar</div>
            </div>
            <input type="range" class="vfx-vol-slider" min="0.05" max="0.6" step="0.05" value="${volume}" title="Atur volume musik" aria-label="Volume musik">
        `;
        document.body.appendChild(widgetEl);

        widgetEl.querySelector('.vfx-music-toggle').addEventListener('click', (e) => {
            e.stopPropagation();
            if (musicOn && waitingGesture && !isPlayingNow) {
                startMusic();
            } else {
                toggleMusic();
            }
        });

        widgetEl.querySelector('.vfx-track-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            cycleTrack();
        });

        widgetEl.querySelector('.vfx-vol-slider').addEventListener('input', (e) => {
            volume = parseFloat(e.target.value);
            localStorage.setItem(LS_VOL, String(volume));
            if (masterGain && ctx && isPlayingNow) {
                masterGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.08);
            }
        });

        updateWidgetUI();
    }

    // Auto-start attempt + first-gesture unlock
    function initAutoplay() {
        if (!musicOn) {
            updateWidgetUI();
            return;
        }
        startMusic().then((started) => {
            if (!started) {
                const unlock = async () => {
                    if (!musicOn) return;
                    const ok = await startMusic();
                    if (ok) {
                        document.removeEventListener('pointerdown', unlock, true);
                        document.removeEventListener('keydown', unlock, true);
                        document.removeEventListener('touchstart', unlock, true);
                    }
                };
                document.addEventListener('pointerdown', unlock, true);
                document.addEventListener('keydown', unlock, true);
                document.addEventListener('touchstart', unlock, true);
            }
        });
    }

    // Page Entrance & Scroll Animations
    function initAnimations() {
        const targets = document.querySelectorAll(
            '.hero-inner, .module-card, .step-card, .playground-card, .cta-banner, ' +
            '.auth-left, .auth-card, .neo-banner-pink, .selected-feature-banner, ' +
            '.select-card, .question-card, .result-hero-card, .stat-card, .review-table-card, ' +
            '.kamus-hero-banner, .kamus-card, .vocab-list-card, .vocab-detail-card'
        );

        targets.forEach((el, idx) => {
            el.classList.add('vfx-reveal');
            el.style.setProperty('--vfx-delay', Math.min((idx % 6) * 70, 350) + 'ms');
        });

        if ('IntersectionObserver' in window) {
            const io = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('vfx-visible');
                        io.unobserve(entry.target);
                    }
                });
            }, { threshold: 0.08 });

            targets.forEach((el) => io.observe(el));
        } else {
            targets.forEach((el) => el.classList.add('vfx-visible'));
        }

        // Gentle floating motion on decorative elements
        document.querySelectorAll('.hero-star, .result-hero-card img, .amico-illustration').forEach((el) => {
            el.classList.add('vfx-float');
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        initAnimations();
        buildMusicWidget();
        initAutoplay();
    });
})();
