import { MapStickerKind } from '@/models/tactical-map';

export const stickerKinds: { kind: MapStickerKind, label: string, color: string }[] = [
	{ kind: 'sigil', label: 'Arcane sigil', color: '7A5CFF' },
	{ kind: 'blood-smear', label: 'Blood smear', color: '7A0B10' },
	{ kind: 'blood-splatter', label: 'Blood splatter', color: '8A0F14' },
	{ kind: 'bones', label: 'Bones', color: 'DDD6C0' },
	{ kind: 'broken-glass', label: 'Broken glass', color: 'C8E0E8' },
	{ kind: 'claw-marks', label: 'Claw marks', color: '2A2018' },
	{ kind: 'coins', label: 'Coins', color: 'E0B040' },
	{ kind: 'cracks', label: 'Cracks', color: '1E1E1E' },
	{ kind: 'leaves', label: 'Fallen leaves', color: 'B05A20' },
	{ kind: 'flowers', label: 'Flowers', color: 'E05070' },
	{ kind: 'fog', label: 'Fog', color: 'D0D4DA' },
	{ kind: 'footprints', label: 'Footprints', color: '3B2A1C' },
	{ kind: 'frost', label: 'Frost', color: 'D8F0FF' },
	{ kind: 'grass-tufts', label: 'Grass tufts', color: '6A9A3A' },
	{ kind: 'moss', label: 'Moss', color: '5A7A2A' },
	{ kind: 'mushrooms', label: 'Mushrooms', color: 'B8A27A' },
	{ kind: 'oil-slick', label: 'Oil slick', color: '1A1612' },
	{ kind: 'portal', label: 'Portal', color: '6A5CFF' },
	{ kind: 'pressure-plate', label: 'Pressure plate', color: '8A8478' },
	{ kind: 'puddle', label: 'Puddle', color: '4A7A9A' },
	{ kind: 'roots', label: 'Roots', color: '4A3320' },
	{ kind: 'rubble', label: 'Rubble', color: '8C8C84' },
	{ kind: 'papers', label: 'Scattered papers', color: 'EDE4CC' },
	{ kind: 'scorch', label: 'Scorch mark', color: '121212' },
	{ kind: 'spikes', label: 'Spike trap', color: 'A0A0A8' },
	{ kind: 'summoning-circle', label: 'Summoning circle', color: 'C03030' },
	{ kind: 'trapdoor', label: 'Trapdoor', color: '7A5030' },
	{ kind: 'vines', label: 'Vines', color: '3A7A2A' },
	{ kind: 'webbing', label: 'Webbing', color: 'E8E8E8' },
	{ kind: 'wheel-ruts', label: 'Wheel ruts', color: '4A3420' }
];

export const getStickerLabel = (kind: MapStickerKind) => stickerKinds.find(k => k.kind === kind)?.label ?? kind;

export const getStickerDefaultColor = (kind: MapStickerKind) => stickerKinds.find(k => k.kind === kind)?.color ?? 'FFFFFF';
