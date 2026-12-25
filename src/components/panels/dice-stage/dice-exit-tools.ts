import { BufferGeometry, Color, Group, Mesh, MeshPhysicalMaterial, Object3D, OrthographicCamera, Scene, Texture, Vector3, WebGLRenderer } from 'three';
import type { DiceLook, DieStyle } from '@/components/panels/dice-stage/dice-scene';
import type { DieDefinition, TrayBounds } from '@/logic/dice-logic';

// What the exits that have files of their own share with the scene, which runs them

// A die on its way out
export interface LeavingDie {
	mesh: Mesh;
	// Its own material, which can be faded without changing any other die
	material: MeshPhysicalMaterial;
	definition: DieDefinition;
	// Its shape as it's drawn, which other dice may share
	geometry: BufferGeometry;
	scale: number;
	// Its colours, for what it turns into
	face: Color;
	ink: Color;
	// What it's made of, and how it's drawn (as it is now: gold, if it was marking a critical hit)
	look: DiceLook;
	style: DieStyle;
}

// An exit, once it's been set up: how long it takes, and what it looks like at each moment (k runs from 0 to 1; dt is the seconds since the last moment)
export interface ExitRun {
	duration: number;
	update: (k: number, dt: number) => void;
}

// What an exit has to work with
export interface ExitStage {
	dice: LeavingDie[];
	scene: Scene;
	camera: OrthographicCamera;
	renderer: WebGLRenderer;
	// The way to the sun, which casts the dice's shadows
	sunDirection: Vector3;
	// Whether the page the dice lie on is dark
	onDark: boolean;
	// The part of the table that's in view: its far side (the least z) is at the top of the screen
	view: TrayBounds;
	// How big things are drawn: this many pixels (the page's, not the screen's) to one unit of the table
	pixelsPerUnit: number;
	// Adds something to the scene (or to something that's in it); whatever is added to the scene is taken out of it when the exit ends
	add: <T extends Object3D>(object: T, parent?: Object3D) => T;
	// Whatever an exit makes (a material, a geometry, a texture) is thrown away when it ends
	keep: <T extends { dispose: () => void }>(thing: T) => T;
	// How dark the dice's shadows are, from 1 (as they were) to 0 (gone)
	setShadow: (amount: number) => void;
	// A soft round blur, for smoke and flashes; the scene keeps it
	getSoftDot: () => Texture;
	// Random values that tile (it repeats in both directions), a different pattern in each of its four channels; the scene keeps it
	getNoise: () => Texture;
	// The room that shiny things reflect; the scene keeps it
	getEnvironment: () => Texture;
}

// How far along a stretch of an exit things are: 0 before it, 1 after it
export const span = (k: number, from: number, to: number) => Math.min(Math.max((k - from) / (to - from), 0), 1);
export const easeOut = (t: number) => 1 - ((1 - t) ** 3);
export const easeIn = (t: number) => t ** 3;

// A die inside a group that stands square to the table, so that it can be squashed and stretched along the table and not along its own faces
export const standSquare = (stage: ExitStage, die: LeavingDie) => {
	const group = stage.add(new Group());
	group.position.copy(die.mesh.position);
	die.mesh.position.set(0, 0, 0);
	group.add(die.mesh);
	return group;
};
