/**
 * Builds the app state that screenshots are taken against, and writes it into the
 * browser's storage.
 *
 * The state is built by importing the app's own data and logic modules from the Vite
 * dev server, so screenshots always use real, current data rather than hand-maintained
 * fixtures. It's done in the page rather than in Node because the app's modules expect
 * a browser, and because it's the same environment the app itself loads them in.
 */

// Matches DataStorageKeys in src/services/storage/local-service.ts
export const StorageKeys = {
	Heroes: 'forgesteel-heroes',
	Sourcebooks: 'forgesteel-homebrew-settings',
	Session: 'forgesteel-session',
	HiddenSourcebookIDs: 'forgesteel-hidden-setting-ids',
	Options: 'forgesteel-options'
};

// localforage's IndexedDB defaults; see https://localforage.github.io/localForage/#settings-api-config.
// The version is deliberately not pinned here - localforage bumps it as it pleases, and we
// only ever want to join whatever database it has already created.
const LocalForageDb = { name: 'localforage', store: 'keyvaluepairs' };

// Pregens promoted to full heroes for screenshots, keyed by the name the manifest uses.
// Values are the pregen's `name` in src/data/pregen-data.ts.
const heroPicks = {
	tactician: 'The Earth Cries The Skies Divide',
	troubadour: 'Lliarion',
	fury: 'Keth'
};

// Sample content started into the session, keyed by the name the manifest uses.
// Values name a static on the matching data class.
const sessionPicks = {
	encounters: { goblinAmbush: 'goblinAmbush' },
	montages: { fightFire: 'fightFire' },
	negotiations: { banditChief: 'banditChief' }
};

/**
 * Returns { storage, heroes } - the payload to write into IndexedDB, plus a summary of
 * what's in it for the manifest to build routes from. The page must be on the app's origin.
 */
export const buildSeedState = async (page, keys = StorageKeys, heroes = heroPicks, session = sessionPicks) => {
	return page.evaluate(async ({ keys, heroPicks, sessionPicks }) => {
		const { PregenData } = await import('/src/data/pregen-data.ts');
		const { PregenLogic } = await import('/src/logic/pregen-logic.ts');
		const { SourcebookData } = await import('/src/data/sourcebook-data.ts');
		const { SourcebookLogic } = await import('/src/logic/sourcebook-logic.ts');
		const { SessionLogic } = await import('/src/logic/session-logic.ts');
		const { FactoryLogic } = await import('/src/logic/factory-logic.ts');
		const { EncounterData } = await import('/src/data/encounter-data.ts');
		const { MontageData } = await import('/src/data/montage-data.ts');
		const { NegotiationData } = await import('/src/data/negotiation-data.ts');
		const { ProjectData } = await import('/src/data/project-data.ts');
		const { MonsterData } = await import('/src/data/monster-data.ts');
		const { KitData } = await import('/src/data/kit-data.ts');
		const { AncestryData } = await import('/src/data/ancestry-data.ts');
		const { ClassData } = await import('/src/data/class-data.ts');
		const { TerrainData } = await import('/src/data/terrain-data.ts');
		const { TacticalMapLogic } = await import('/src/logic/tactical-map-logic.ts');
		const { ConditionEndType, ConditionType } = await import('/src/enums/condition-type.ts');
		const { Utils } = await import('/src/utils/utils.ts');

		// Built-in sourcebooks load asynchronously, and are then handed in to everything that needs them,
		// as the app does - nothing else here works without them
		const builtInSourcebooks = await SourcebookData.loadAll();

		// cookieConsent suppresses the footer banner, which would otherwise appear in every shot.
		// The party has to be set - and match the heroes' folder - or encounters start with no
		// heroes in them, and the session screens all show their empty state.
		// This shows on screen as the heroes' folder, so it wants to read like a real party name
		const party = 'Adventuring Party';
		const options = {
			...FactoryLogic.createOptions(),
			cookieConsent: true,
			party: party
		};
		const sourcebooks = SourcebookLogic.getSourcebooks(builtInSourcebooks);
		const pregens = PregenData.getPregens();

		const pick = (source, name, label) => {
			const found = source[name];
			if (!found) {
				throw new Error(`No ${label} called '${name}'. Available: ${Object.keys(source).join(', ')}`);
			}
			return found;
		};

		// #region Heroes

		const builtHeroes = {};
		Object.entries(heroPicks).forEach(([ key, name ]) => {
			const pregen = pregens.find(p => p.name === name);
			if (!pregen) {
				throw new Error(`No pregen named '${name}' (for hero '${key}'). Available: ${pregens.map(p => p.name).join(', ')}`);
			}

			const hero = PregenLogic.pregenToHero(pregen, sourcebooks, options);
			// Deterministic IDs keep routes - and therefore the manifest - stable between runs
			hero.id = `screenshot-hero-${key}`;
			// Encounters are populated from the active heroes in the party
			hero.isActive = true;
			hero.folder = party;
			builtHeroes[key] = hero;
		});

		// A pristine hero makes for dull screenshots: the vitals, inventory and project
		// panels would all be empty. Rough this one up a bit so those shots have content.
		const played = builtHeroes.troubadour;
		if (played) {
			played.state.staminaDamage = 11;
			played.state.conditions = [
				{ id: 'screenshot-condition-1', type: ConditionType.Bleeding, text: '', ends: ConditionEndType.UntilRemoved }
			];
			played.state.inventory = SourcebookLogic.getItems(sourcebooks).slice(0, 3);
			// Enough renown for a follower, so the Resources panel offers to add one
			played.state.renown = 3;
			played.state.projects = [ { ...ProjectData.discoverLore, progress: { prerequisites: true, source: true, followerID: null, points: 24 } } ];

			// The Retinue tab only appears once a hero has something in their retinue, so give
			// this one a summon. No pregen has companions, retainers or summons of its own.
			played.features.push(FactoryLogic.feature.createSummon({
				id: 'screenshot-summon',
				name: 'Summoned Allies',
				summons: [
					FactoryLogic.createSummon({ monster: Utils.copy(MonsterData.angulotl.monsters[0]), cost: 3, count: 1 })
				]
			}));
		}

		// #endregion

		// #region Session

		const heroList = Object.values(builtHeroes);
		const built = { encounters: {}, montages: {}, negotiations: {} };

		Object.entries(sessionPicks.encounters).forEach(([ key, name ]) => {
			const started = SessionLogic.startEncounter(pick(EncounterData, name, 'encounter'), sourcebooks, heroList, options);
			started.id = `screenshot-encounter-${key}`;
			built.encounters[key] = started;
		});
		Object.entries(sessionPicks.montages).forEach(([ key, name ]) => {
			const started = SessionLogic.startMontage(pick(MontageData, name, 'montage'));
			started.id = `screenshot-montage-${key}`;
			built.montages[key] = started;
		});
		Object.entries(sessionPicks.negotiations).forEach(([ key, name ]) => {
			const started = SessionLogic.startNegotiation(pick(NegotiationData, name, 'negotiation'));
			started.id = `screenshot-negotiation-${key}`;
			built.negotiations[key] = started;
		});

		const sessionState = {
			...FactoryLogic.createSession(),
			encounters: Object.values(built.encounters),
			montages: Object.values(built.montages),
			negotiations: Object.values(built.negotiations),
			counters: [ { id: 'screenshot-counter-1', name: 'Reinforcements', description: 'Arrive when this reaches 5', value: 2 } ]
		};

		// #endregion

		// #region Homebrew

		// The built-in sourcebooks carry no encounters, montages, negotiations or monster groups
		// of your own, so the Library's director sections and every homebrew editor would open
		// on an empty list. This gives them something real to show.
		// Built the same way the Library's own 'Generate a random map' button builds one
		const tacticalMap = FactoryLogic.createTacticalMap();
		TacticalMapLogic.generateDungeon(5, tacticalMap);
		tacticalMap.id = 'screenshot-library-map';
		tacticalMap.name = 'The Sunken Vault';

		// A regional map needs a picture, and there's no image file to load, so one is drawn here: coast,
		// forest, mountains, a river and roads on parchment. It uses its own fixed random sequence, so the
		// picture (and so the shot) is the same every run
		const drawRegionPicture = () => {
			let seed = 20261216;
			const rand = () => {
				seed = (seed + 0x6D2B79F5) | 0;
				let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
				t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
				return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
			};
			const w = 1600;
			const h = 1100;
			const canvas = document.createElement('canvas');
			canvas.width = w;
			canvas.height = h;
			const ctx = canvas.getContext('2d');

			// Parchment, darker towards the edges
			ctx.fillStyle = '#eadfbf';
			ctx.fillRect(0, 0, w, h);
			const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.7);
			vignette.addColorStop(0, 'rgba(120, 90, 40, 0)');
			vignette.addColorStop(1, 'rgba(120, 90, 40, 0.35)');
			ctx.fillStyle = vignette;
			ctx.fillRect(0, 0, w, h);

			// The sea, to the west and south, behind a ragged coastline
			const coast = [];
			for (let y = -20; y <= h + 20; y += 20) {
				const x = 260 + (Math.sin(y / 140) * 90) + (Math.sin(y / 37) * 18) + (rand() * 14) + (y > 750 ? (y - 750) * 0.9 : 0);
				coast.push([ x, y ]);
			}
			for (let x = 600; x <= w + 20; x += 20) {
				const y = 980 + (Math.sin(x / 120) * 40) + (Math.sin(x / 31) * 12) + (rand() * 12);
				coast.push([ x, y ]);
			}
			const sea = () => {
				ctx.beginPath();
				ctx.moveTo(-20, -20);
				coast.forEach(([ x, y ]) => ctx.lineTo(x, y));
				ctx.lineTo(w + 20, h + 20);
				ctx.lineTo(-20, h + 20);
				ctx.closePath();
			};
			sea();
			ctx.fillStyle = '#a9c8cc';
			ctx.fill();
			// Shallows along the shore, then the shoreline itself
			ctx.save();
			sea();
			ctx.clip();
			ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
			[ 26, 14 ].forEach(width => {
				ctx.lineWidth = width;
				ctx.beginPath();
				coast.forEach(([ x, y ], n) => n === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
				ctx.stroke();
			});
			ctx.restore();
			ctx.strokeStyle = '#5b4a2e';
			ctx.lineWidth = 3;
			ctx.beginPath();
			coast.forEach(([ x, y ], n) => n === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
			ctx.stroke();
			// Waves
			ctx.strokeStyle = 'rgba(70, 110, 120, 0.5)';
			ctx.lineWidth = 2;
			for (let n = 0; n < 40; n++) {
				const x = rand() * w;
				const y = rand() * h;
				ctx.save();
				sea();
				ctx.clip();
				ctx.beginPath();
				ctx.arc(x, y, 10, Math.PI * 1.15, Math.PI * 1.85);
				ctx.arc(x + 18, y, 10, Math.PI * 1.15, Math.PI * 1.85);
				ctx.stroke();
				ctx.restore();
			}

			// A lake
			ctx.beginPath();
			ctx.ellipse(1010, 560, 95, 55, -0.3, 0, Math.PI * 2);
			ctx.fillStyle = '#a9c8cc';
			ctx.fill();
			ctx.strokeStyle = '#5b4a2e';
			ctx.lineWidth = 3;
			ctx.stroke();

			// A river from the mountains, through the lake, down to the sea
			ctx.strokeStyle = '#6f9aa3';
			ctx.lineCap = 'round';
			ctx.lineWidth = 7;
			ctx.beginPath();
			ctx.moveTo(1240, 260);
			ctx.bezierCurveTo(1160, 360, 1120, 420, 1060, 520);
			ctx.stroke();
			ctx.lineWidth = 9;
			ctx.beginPath();
			ctx.moveTo(960, 600);
			ctx.bezierCurveTo(880, 700, 760, 760, 700, 860);
			ctx.bezierCurveTo(660, 920, 640, 960, 625, 1000);
			ctx.stroke();

			// Roads between the places pinned on the map, below
			ctx.strokeStyle = '#8a6a3c';
			ctx.lineWidth = 4;
			ctx.setLineDash([ 14, 10 ]);
			const road = points => {
				ctx.beginPath();
				points.forEach(([ x, y ], n) => n === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
				ctx.stroke();
			};
			road([ [ 500, 640 ], [ 640, 600 ], [ 800, 620 ], [ 900, 700 ] ]);
			road([ [ 800, 620 ], [ 820, 480 ], [ 760, 330 ] ]);
			road([ [ 900, 700 ], [ 1100, 760 ], [ 1300, 720 ] ]);
			ctx.setLineDash([]);

			// Mountains to the north-east, drawn back to front
			const mountains = [];
			for (let n = 0; n < 34; n++) {
				mountains.push([ 1060 + (rand() * 480), 90 + (rand() * 260), 40 + (rand() * 40) ]);
			}
			mountains.sort((a, b) => a[1] - b[1]).forEach(([ x, y, size ]) => {
				ctx.beginPath();
				ctx.moveTo(x - size, y + size * 0.6);
				ctx.lineTo(x, y - size);
				ctx.lineTo(x + size, y + size * 0.6);
				ctx.closePath();
				ctx.fillStyle = '#d6c9a4';
				ctx.fill();
				ctx.beginPath();
				ctx.moveTo(x, y - size);
				ctx.lineTo(x + size, y + size * 0.6);
				ctx.lineTo(x + size * 0.15, y + size * 0.6);
				ctx.closePath();
				ctx.fillStyle = 'rgba(110, 90, 55, 0.35)';
				ctx.fill();
				ctx.strokeStyle = '#5b4a2e';
				ctx.lineWidth = 2.5;
				ctx.beginPath();
				ctx.moveTo(x - size, y + size * 0.6);
				ctx.lineTo(x, y - size);
				ctx.lineTo(x + size, y + size * 0.6);
				ctx.stroke();
			});

			// Forests: one to the west, one in the south-east
			const forest = (cx, cy, rx, ry, count) => {
				const trees = [];
				for (let n = 0; n < count; n++) {
					const angle = rand() * Math.PI * 2;
					const r = Math.sqrt(rand());
					trees.push([ cx + (Math.cos(angle) * r * rx), cy + (Math.sin(angle) * r * ry), 10 + (rand() * 6) ]);
				}
				trees.sort((a, b) => a[1] - b[1]).forEach(([ x, y, size ]) => {
					ctx.fillStyle = '#5b4a2e';
					ctx.fillRect(x - 1.5, y, 3, size * 0.8);
					ctx.beginPath();
					ctx.arc(x, y, size, 0, Math.PI * 2);
					ctx.fillStyle = '#7f9a5a';
					ctx.fill();
					ctx.strokeStyle = '#4a5a32';
					ctx.lineWidth = 2;
					ctx.stroke();
				});
			};
			forest(560, 400, 150, 120, 110);
			forest(1260, 880, 170, 70, 80);

			// A compass rose
			ctx.save();
			ctx.translate(1460, 980);
			ctx.strokeStyle = '#5b4a2e';
			ctx.fillStyle = '#5b4a2e';
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.arc(0, 0, 46, 0, Math.PI * 2);
			ctx.stroke();
			for (let n = 0; n < 4; n++) {
				ctx.rotate(Math.PI / 2);
				ctx.beginPath();
				ctx.moveTo(0, -60);
				ctx.lineTo(10, 0);
				ctx.lineTo(-10, 0);
				ctx.closePath();
				ctx.fill();
			}
			ctx.font = 'bold 26px serif';
			ctx.textAlign = 'center';
			ctx.fillText('N', 0, -68);
			ctx.restore();

			// A border
			ctx.strokeStyle = '#5b4a2e';
			ctx.lineWidth = 6;
			ctx.strokeRect(12, 12, w - 24, h - 24);

			return { imageData: canvas.toDataURL('image/jpeg', 0.85), w: w, h: h };
		};
		const regionPicture = drawRegionPicture();
		const regionPin = (n, name, kind, x, y, notes, links = [], hidden = false) => ({
			...FactoryLogic.createRegionMapPin(x / regionPicture.w, y / regionPicture.h),
			id: `screenshot-region-pin-${n}`,
			name: name,
			kind: kind,
			notes: notes,
			hidden: hidden,
			links: links.map((l, i) => ({ id: `screenshot-region-pin-${n}-link-${i + 1}`, ...l }))
		});
		const regionMap = {
			...FactoryLogic.createRegionMap(),
			id: 'screenshot-library-region-map',
			name: 'The Saltmarch',
			description: 'The coast and hills around the city, where the adventure takes place.',
			imageData: regionPicture.imageData,
			pins: [
				regionPin(1, 'Harrowgate', 'city', 800, 620, 'The lower city, and the docks where the body was found.', [
					{ kind: 'plot-point', contentID: 'screenshot-plot-1', adventureID: 'screenshot-library-adventure' }
				]),
				regionPin(2, 'Thornwick', 'settlement', 500, 640, 'A fishing village. The informant has family here.', [
					{ kind: 'negotiation', contentID: 'screenshot-library-negotiation' }
				]),
				regionPin(3, 'Greyspire Keep', 'castle', 760, 330, 'Seat of the Lamplighters\' guildmaster.'),
				regionPin(4, 'The Old Warehouse', 'dungeon', 900, 700, 'Where the smugglers keep their goods.', [
					{ kind: 'tactical-map', contentID: 'screenshot-library-map' },
					{ kind: 'encounter', contentID: 'screenshot-library-encounter' }
				]),
				regionPin(5, 'Wyrmfang Peaks', 'landmark', 1300, 200, 'Nobody who climbs past the snow line comes back.'),
				regionPin(6, 'Lakeside Ruins', 'ruin', 1120, 520, 'An old shrine, half sunk in the lake.'),
				regionPin(7, 'Smugglers\' Camp', 'camp', 1300, 720, 'Hidden in the trees, off the east road.', [], true)
			]
		};

		const adventure = {
			...FactoryLogic.createAdventure(),
			id: 'screenshot-library-adventure',
			name: 'A Knife in the Dark',
			description: 'A short mystery for four heroes, set in the lower city.'
		};
		// createAdventure leaves Introduction and Hooks empty, which renders as 'No details'
		adventure.introduction[0].description = 'A dock worker is found dead with a guild seal clutched in one hand. Nobody will say whose.';
		adventure.introduction[1].description = 'A heroes\' contact asks them to look into it quietly, before the watch does.';
		// A plot with a fork in it and something at every plot point, so that the map has a shape to show
		// and each plot point shows what it holds
		const plotPoint = (n, name, content, links) => ({
			...FactoryLogic.createAdventurePlot(name),
			id: `screenshot-plot-${n}`,
			content: content.map((c, i) => ({ ...c, id: `screenshot-plot-${n}-content-${i + 1}` })),
			links: links.map((l, i) => ({ id: `screenshot-plot-${n}-link-${i + 1}`, plotID: `screenshot-plot-${l.to}`, label: l.label ?? '' }))
		});
		const plotText = (format, text) => ({ contentType: 'text', format: format, text: text });
		const plotReference = (type, contentID) => ({ contentType: 'reference', type: type, contentID: contentID });
		adventure.plot.plots = [
			plotPoint(1, 'The Body', [
				plotText('read-aloud', 'A body lies in the alley behind the Gilded Eel, one hand closed around a guild seal.'),
				plotText('director', 'The seal belongs to the Lamplighters. The watch will arrive within the hour.')
			], [ { to: 2 }, { to: 3, label: 'If the heroes ask around' } ]),
			plotPoint(2, 'The Warehouse', [
				plotReference('tactical-map', 'screenshot-library-map'),
				plotReference('encounter', 'screenshot-library-encounter')
			], [ { to: 4 } ]),
			plotPoint(3, 'The Informant', [
				plotReference('negotiation', 'screenshot-library-negotiation')
			], [ { to: 4 } ]),
			plotPoint(4, 'The Reckoning', [
				plotText('read-aloud', 'The killer is waiting on the roof of the guildhall, and has no intention of coming quietly.'),
				plotReference('montage', 'screenshot-library-montage')
			], [])
		];

		const homebrew = {
			...FactoryLogic.createSourcebook(),
			id: 'screenshot-sourcebook',
			// Shows on screen in the sourcebook lists, so it needs to read like a real one
			name: 'My Homebrew',
			description: 'Custom content for my campaign.',
			adventures: [ adventure ],
			tacticalMaps: [ tacticalMap ],
			regionMaps: [ regionMap ],
			// Re-IDed so they don't collide with the built-in copies they were taken from -
			// a collision resolves to the built-in one, which isn't editable
			encounters: [ { ...Utils.copy(EncounterData.goblinAmbush), id: 'screenshot-library-encounter' } ],
			montages: [ { ...Utils.copy(MontageData.fightFire), id: 'screenshot-library-montage' } ],
			negotiations: [ { ...Utils.copy(NegotiationData.banditChief), id: 'screenshot-library-negotiation' } ],
			// Renamed as well as re-IDed, so it doesn't show up as a second identical 'Angulotl'
			// next to the built-in group in monster pickers
			monsterGroups: [ { ...Utils.copy(MonsterData.angulotl), id: 'screenshot-library-monster-group', name: 'Angulotl Warband' } ],
			kits: [ { ...Utils.copy(KitData.battlemind), id: 'screenshot-library-kit' } ],
			// One of each of the bigger editors, for the help's homebrew topics - renamed, like the
			// monster group, so they don't sit next to an identical built-in copy in the Library
			ancestries: [ { ...Utils.copy(AncestryData.dwarf), id: 'screenshot-library-ancestry', name: 'Deep Dwarf' } ],
			classes: [ { ...Utils.copy(ClassData.fury), id: 'screenshot-library-class', name: 'Ravager' } ],
			items: [ { ...Utils.copy(SourcebookLogic.getItems(sourcebooks).find(i => i.id === 'item-authoritys-end')), id: 'screenshot-library-item', name: 'Oathkeeper' } ],
			terrain: [ { ...Utils.copy(TerrainData.angryBeehive), id: 'screenshot-library-terrain', name: 'Wasp Nest' } ]
		};

		// A map in the session, so the help can show minis and fog in play
		sessionState.tacticalMaps = [ { ...Utils.copy(tacticalMap), id: 'screenshot-session-map' } ];

		// #endregion

		const summarise = source => Object.fromEntries(Object.entries(source).map(([ key, value ]) => [ key, { id: value.id, name: value.name } ]));

		return {
			party: party,
			heroes: summarise(builtHeroes),
			encounters: summarise(built.encounters),
			montages: summarise(built.montages),
			negotiations: summarise(built.negotiations),
			homebrew: {
				id: homebrew.id,
				encounter: homebrew.encounters[0].id,
				montage: homebrew.montages[0].id,
				negotiation: homebrew.negotiations[0].id,
				monsterGroup: homebrew.monsterGroups[0].id,
				// The monster builder edits one monster within its group, so shots need its ID too
				monster: homebrew.monsterGroups[0].monsters[0].id,
				kit: homebrew.kits[0].id,
				ancestry: homebrew.ancestries[0].id,
				class: homebrew.classes[0].id,
				item: homebrew.items[0].id,
				terrain: homebrew.terrain[0].id,
				adventure: homebrew.adventures[0].id,
				map: homebrew.tacticalMaps[0].id,
				regionMap: homebrew.regionMaps[0].id
			},
			storage: {
				[keys.Options]: options,
				[keys.Heroes]: Object.values(builtHeroes),
				[keys.Session]: sessionState,
				[keys.Sourcebooks]: [ homebrew ],
				[keys.HiddenSourcebookIDs]: []
			}
		};
	}, { keys: keys, heroPicks: heroes, sessionPicks: session });
};

/**
 * Writes the seeded state into localforage's IndexedDB store, replacing whatever's there.
 *
 * The page must already be on the app's origin; caller is expected to navigate or reload
 * afterwards so the app boots with the data in place.
 */
export const writeSeedState = async (page, storage) => {
	await page.evaluate(async ({ storage, db }) => {
		const open = version => new Promise((resolve, reject) => {
			const request = version ? indexedDB.open(db.name, version) : indexedDB.open(db.name);
			request.onupgradeneeded = () => {
				if (!request.result.objectStoreNames.contains(db.store)) {
					request.result.createObjectStore(db.store);
				}
			};
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		});

		// Join whatever database localforage has already created; only force an upgrade
		// on the off-chance the app hasn't written anything yet and the store is missing
		let connection = await open();
		if (!connection.objectStoreNames.contains(db.store)) {
			const version = connection.version + 1;
			connection.close();
			connection = await open(version);
		}

		await new Promise((resolve, reject) => {
			const transaction = connection.transaction(db.store, 'readwrite');
			const store = transaction.objectStore(db.store);
			store.clear();
			Object.entries(storage).forEach(([ key, value ]) => store.put(value, key));
			transaction.oncomplete = () => resolve();
			transaction.onerror = () => reject(transaction.error);
		});

		connection.close();
	}, { storage: storage, db: LocalForageDb });
};
