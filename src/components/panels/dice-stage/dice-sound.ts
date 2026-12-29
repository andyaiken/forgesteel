import type { DiceLook } from '@/components/panels/dice-stage/dice-look';
import type { DieBounce } from '@/logic/dice-logic';
import { getBounceStrength } from '@/components/panels/dice-stage/dice-effects';

// The sound of dice, made from scratch: each knock is a click of noise with a few notes ringing in it, which are what tell one material from another.
// Every bounce is known before the throw is shown, so all of them are booked on the sound card's own clock at once, and none is late if drawing is held up

interface Voice {
	// The notes it rings with, how long they last in seconds, and how loud they are beside the click
	notes: number[];
	ring: number;
	tone: number;
	// The pitch of the click, and how long it is
	click: number;
	length: number;
	// Something that doesn't ring true: its notes are knocked out of noise, and are only roughly notes at all
	dry?: boolean;
	// How muffled it is, as the highest pitch that gets through: for the gentlest knock, and for the hardest. Not at all, if not given
	muffle?: [ number, number ];
	// The thud the table gives under it: a light die barely moves the table, and a heavy one does
	thud: { level: number, pitch: number, length: number };
}

const LIGHT_THUD = { level: 0.6, pitch: 170, length: 0.06 };

const VOICES: Record<DiceLook, Voice> = {
	// Light and hollow: a warm clack that's over at once
	plastic: { notes: [ 780, 1340, 2250 ], ring: 0.04, tone: 0.5, click: 1900, length: 0.016, dry: true, muffle: [ 1800, 5200 ], thud: { level: 0.4, pitch: 210, length: 0.045 } },
	// Solid and heavy: it rings longest, but well below glass
	metal: { notes: [ 690, 1580, 2740 ], ring: 0.24, tone: 0.32, click: 2300, length: 0.016, thud: { level: 0.75, pitch: 130, length: 0.08 } },
	// Dense and heavy: a low, gritty knock with the weight of the table under it
	stone: { notes: [ 430, 690, 1120 ], ring: 0.05, tone: 0.7, click: 900, length: 0.035, dry: true, muffle: [ 1000, 3000 ], thud: { level: 0.5, pitch: 135, length: 0.07 } },
	// Harder and closer-grained than stone, and polished: a little higher and cleaner
	marble: { notes: [ 560, 910, 1480 ], ring: 0.055, tone: 0.65, click: 1300, length: 0.022, dry: true, muffle: [ 1400, 3900 ], thud: { level: 0.5, pitch: 145, length: 0.065 } },
	gem: { notes: [ 3150, 5200 ], ring: 0.09, tone: 0.3, click: 4800, length: 0.014, thud: LIGHT_THUD },
	glass: { notes: [ 2650, 4480, 7100 ], ring: 0.14, tone: 0.32, click: 5200, length: 0.012, thud: LIGHT_THUD },
	// Smooth and close-grained, like a polished shell: a rounder clack than plastic, with nothing sharp in it
	pearl: { notes: [ 980, 1610, 2480 ], ring: 0.055, tone: 0.6, click: 1500, length: 0.012, dry: true, muffle: [ 1600, 4200 ], thud: { level: 0.5, pitch: 180, length: 0.055 } },
	// Solid resin: heavier than hollow plastic, with a trace of grit from the flakes
	glitter: { notes: [ 640, 1120, 3600 ], ring: 0.045, tone: 0.5, click: 2600, length: 0.022, dry: true, muffle: [ 2200, 6200 ], thud: { level: 0.5, pitch: 165, length: 0.055 } },
	// A lighter metal than steel, such as titanium: a little higher, and it doesn't ring as long
	iridescent: { notes: [ 840, 1870, 3050 ], ring: 0.16, tone: 0.3, click: 2500, length: 0.014, thud: { level: 0.6, pitch: 150, length: 0.07 } },
	// Wrapped in cloth: a soft, low knock with nothing bright in it, and most of what's heard is the table
	velvet: { notes: [ 310, 520, 860 ], ring: 0.03, tone: 0.35, click: 650, length: 0.03, dry: true, muffle: [ 600, 1700 ], thud: { level: 0.6, pitch: 150, length: 0.065 } },
	// Solid plastic with liquid in it: heavier and duller than a hollow die, with a low knock from what's inside
	liquid: { notes: [ 520, 930, 1700 ], ring: 0.035, tone: 0.5, click: 1500, length: 0.02, dry: true, muffle: [ 1300, 4200 ], thud: { level: 0.6, pitch: 155, length: 0.065 } }
};

const VOLUME = 0.5;

export class DiceSound {
	private context: AudioContext | null = null;
	private noise: AudioBuffer | null = null;
	// Everything in the current throw goes through this, so that it can be silenced all at once
	private output: GainNode | null = null;

	// Plays a throw that's starting now. `getPan` gives where a bounce is across the window, from -1 to 1
	play = (bounces: DieBounce[], look: DiceLook, getPan: (bounce: DieBounce) => number) => {
		this.stop();

		try {
			const context = this.context || new AudioContext();
			this.context = context;
			const output = context.createGain();
			output.gain.value = VOLUME;
			output.connect(context.destination);
			this.output = output;

			const started = performance.now();
			const book = () => {
				if (this.output !== output) {
					// There's been another throw since, or these dice have gone
					return;
				}
				// What's booked is heard a little later than its time
				const start = context.currentTime - ((performance.now() - started) / 1000) - (context.outputLatency || 0);
				bounces.forEach(bounce => {
					const at = start + bounce.time;
					if (at > context.currentTime - 0.03) {
						this.knock(context, output, bounce, VOICES[look], Math.max(at, context.currentTime), getPan(bounce));
					}
				});
			};

			if (context.state === 'running') {
				book();
			} else {
				// A browser keeps a page quiet until it's been clicked; if that's not happened, the dice are silent
				context.resume().then(book).catch(() => undefined);
			}
		} catch (err) {
			// Dice that can't be heard can still be seen
			console.error(err);
		}
	};

	// Silences whatever is still to come
	stop = () => {
		if (this.context && this.output) {
			const output = this.output;
			output.gain.setTargetAtTime(0, this.context.currentTime, 0.015);
			window.setTimeout(() => output.disconnect(), 150);
		}
		this.output = null;
	};

	dispose = () => {
		this.stop();
		void this.context?.close();
		this.context = null;
	};

	private getNoise = (context: AudioContext) => {
		if (!this.noise) {
			this.noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.2), context.sampleRate);
			const samples = this.noise.getChannelData(0);
			samples.forEach((_, n) => samples[n] = (Math.random() * 2) - 1);
		}

		return this.noise;
	};

	private knock = (context: AudioContext, output: AudioNode, bounce: DieBounce, voice: Voice, at: number, pan: number) => {
		const strength = getBounceStrength(bounce);
		// The edges of the page aren't there to be seen, so what's heard of them is faint
		const volume = (0.06 + (0.94 * (strength ** 1.4))) * ((bounce.against === 'wall') ? 0.35 : 1);
		// No two knocks are quite the same
		const pitch = 0.92 + (Math.random() * 0.16);

		const panner = context.createStereoPanner();
		panner.pan.value = Math.min(Math.max(pan, -1), 1) * 0.6;
		if (voice.muffle) {
			const muffle = context.createBiquadFilter();
			muffle.type = 'lowpass';
			muffle.frequency.value = voice.muffle[0] + ((voice.muffle[1] - voice.muffle[0]) * strength);
			panner.connect(muffle);
			muffle.connect(output);
		} else {
			panner.connect(output);
		}

		// Something that's struck and dies away
		const strike = (level: number, length: number) => {
			const gain = context.createGain();
			gain.gain.setValueAtTime(0, at);
			gain.gain.linearRampToValueAtTime(level * volume, at + 0.001);
			gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.001 + length);
			gain.connect(panner);
			return gain;
		};
		const sing = (frequency: number, level: number, length: number) => {
			const note = context.createOscillator();
			note.frequency.setValueAtTime(frequency, at);
			note.connect(strike(level, length));
			note.start(at);
			note.stop(at + length + 0.01);
			return note;
		};

		// Noise with only the part around one pitch let through: the narrower that is, the more it's a note
		const rattle = (frequency: number, narrowness: number, level: number, length: number) => {
			const source = context.createBufferSource();
			source.buffer = this.getNoise(context);
			const filter = context.createBiquadFilter();
			filter.type = 'bandpass';
			filter.frequency.value = frequency;
			filter.Q.value = narrowness;
			source.connect(filter);
			filter.connect(strike(level, length));
			source.start(at, Math.random() * 0.1);
			source.stop(at + length + 0.01);
		};

		rattle(voice.click * pitch, 0.9, 1, voice.length);

		voice.notes.forEach((note, n) => {
			const level = voice.tone / (n + 1);
			const length = voice.ring / (1 + (n * 0.5));
			if (voice.dry) {
				// The less of the noise that's let through, the quieter it is: this makes up for it
				const narrowness = 7;
				rattle(note * pitch, narrowness, level * Math.sqrt((context.sampleRate / 2) / ((note * pitch) / narrowness)), length);
			} else {
				sing(note * pitch, level, length);
			}
		});

		if (bounce.against === 'table') {
			// The table gives a dull thud of its own
			const thud = voice.thud;
			sing(thud.pitch * pitch, thud.level, thud.length).frequency.exponentialRampToValueAtTime(thud.pitch * 0.53, at + thud.length);
		}

		// The last thing to be heard of it is its longest note
		window.setTimeout(() => panner.disconnect(), ((at - context.currentTime) + voice.ring + 0.3) * 1000);
	};
}
