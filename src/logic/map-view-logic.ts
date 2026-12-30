/**
 * How someone is looking at a tactical map. This is only about how the map is drawn for that person: it changes nothing in the map itself.
 */
export interface MapView {
	// How far the map is turned, in degrees clockwise
	rotation: number;
}

export interface MapViewVector {
	x: number;
	y: number;
}

/**
 * The map is drawn flat (as its own pixels, x across and y down) and then turned for the viewer.
 * Everything that needs to know how is here. (The 3D view is a scene of its own, with its own camera, and doesn't come through here.)
 */
export class MapViewLogic {
	static flat: MapView = { rotation: 0 };

	static normalizeRotation = (degrees: number) => {
		return ((degrees % 360) + 360) % 360;
	};

	static isFlat = (view: MapView) => {
		return MapViewLogic.normalizeRotation(view.rotation) === 0;
	};

	// A distance on the map, as it's seen on screen
	static toScreen = (view: MapView, vector: MapViewVector): MapViewVector => {
		const radians = (view.rotation * Math.PI) / 180;
		const cos = Math.cos(radians);
		const sin = Math.sin(radians);
		return {
			x: (vector.x * cos) - (vector.y * sin),
			y: (vector.x * sin) + (vector.y * cos)
		};
	};

	// A distance on screen (how far the pointer has moved, say), as it is on the map
	static toMap = (view: MapView, vector: MapViewVector): MapViewVector => {
		return MapViewLogic.toScreen({ ...view, rotation: -view.rotation }, vector);
	};

	// A step of one square in a direction on screen (up, down, across or diagonally), as the nearest such step on the map
	static toMapStep = (view: MapView, step: MapViewVector): MapViewVector => {
		if ((step.x === 0) && (step.y === 0)) {
			return { x: 0, y: 0 };
		}
		const onMap = MapViewLogic.toMap(view, step);
		const eighth = Math.PI / 4;
		const angle = Math.round(Math.atan2(onMap.y, onMap.x) / eighth) * eighth;
		// Adding zero turns -0 into 0
		return { x: Math.round(Math.cos(angle)) + 0, y: Math.round(Math.sin(angle)) + 0 };
	};

	// The space a map of this size takes up on screen
	static getScreenSize = (view: MapView, width: number, height: number) => {
		const across = MapViewLogic.toScreen(view, { x: width, y: 0 });
		const down = MapViewLogic.toScreen(view, { x: 0, y: height });
		// Rounded, so that a quarter turn of a map gives exactly its width and height swapped
		const round = (value: number) => Math.round(value * 1000) / 1000;
		return {
			width: round(Math.abs(across.x) + Math.abs(down.x)),
			height: round(Math.abs(across.y) + Math.abs(down.y))
		};
	};

	// Where a point on screen is on the map, in the map's own pixels from its top left corner.
	// The map is turned about its middle, so the middle of the space it takes up on screen is the middle of the map
	static getMapPoint = (view: MapView, screen: { left: number, top: number, width: number, height: number }, mapWidth: number, mapHeight: number, clientX: number, clientY: number): MapViewVector => {
		const fromMiddle = MapViewLogic.toMap(view, {
			x: clientX - (screen.left + (screen.width / 2)),
			y: clientY - (screen.top + (screen.height / 2))
		});
		return {
			x: fromMiddle.x + (mapWidth / 2),
			y: fromMiddle.y + (mapHeight / 2)
		};
	};

	// The CSS that turns the map for the viewer
	static getTransform = (view: MapView) => {
		return `rotate(${MapViewLogic.normalizeRotation(view.rotation)}deg)`;
	};

	// The CSS that undoes that for something on the map, so that it's upright for them
	static getUprightTransform = (view: MapView) => {
		return `rotate(${-MapViewLogic.normalizeRotation(view.rotation)}deg)`;
	};
}
