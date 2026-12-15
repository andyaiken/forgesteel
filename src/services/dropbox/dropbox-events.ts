// What the Dropbox storage needs to tell the user about, passed from the storage service to the app:
//
// - Conflicts: a save found the file had been changed somewhere else (another device, another tab) since this copy of the app
//   read it. The save is held back rather than written over that change, and the user is asked which version to keep.
// - Status: whether Dropbox can be reached, and whether there are changes made while it couldn't that are still to be sent.
// - Problems: something went wrong that the user should know about, such as signing in to Dropbox failing.
//
// Any of these can happen before anything is listening (while the app is still loading, say), so conflicts and problems are
// kept until there's a listener, and a new status listener is told the current status straight away.

export interface DropboxConflict {
	// The file in Dropbox
	path: string;
	// What the file holds, for the user: 'Bellamy', 'your session', ...
	label: string;
	// Writes this app's version over the one in Dropbox
	keepMine: () => Promise<void>;
	// Drops this app's version, so the one in Dropbox is used when the app next loads
	useTheirs: () => Promise<void>;
}

export interface DropboxStatus {
	// Whether the last attempt to reach Dropbox failed
	offline: boolean;
	// How many changes are waiting to be sent to Dropbox
	pending: number;
}

export interface DropboxProblem {
	title: string;
	description: string;
}

type ConflictListener = (conflict: DropboxConflict) => void;
type ProblemListener = (problem: DropboxProblem) => void;
type StatusListener = (status: DropboxStatus) => void;

const conflictListeners = new Set<ConflictListener>();
const statusListeners = new Set<StatusListener>();
const problemListeners = new Set<ProblemListener>();

let unheardConflicts: DropboxConflict[] = [];
let unheardProblems: DropboxProblem[] = [];
let currentStatus: DropboxStatus = { offline: false, pending: 0 };

export class DropboxEvents {
	/**
	 * Calls the listener whenever a save runs into a conflict, starting with any that nothing has heard about yet;
	 * returns a function that stops it.
	 */
	static subscribeToConflicts = (listener: ConflictListener) => {
		conflictListeners.add(listener);
		const unheard = unheardConflicts;
		unheardConflicts = [];
		unheard.forEach(listener);
		return () => {
			conflictListeners.delete(listener);
		};
	};

	/**
	 * Calls the listener with the current status, and again whenever it changes; returns a function that stops it.
	 */
	static subscribeToStatus = (listener: StatusListener) => {
		statusListeners.add(listener);
		listener(currentStatus);
		return () => {
			statusListeners.delete(listener);
		};
	};

	/**
	 * Calls the listener whenever there's a problem to tell the user about, starting with any that nothing has heard about
	 * yet; returns a function that stops it.
	 */
	static subscribeToProblems = (listener: ProblemListener) => {
		problemListeners.add(listener);
		const unheard = unheardProblems;
		unheardProblems = [];
		unheard.forEach(listener);
		return () => {
			problemListeners.delete(listener);
		};
	};

	static reportProblem = (problem: DropboxProblem) => {
		if (problemListeners.size === 0) {
			unheardProblems.push(problem);
			return;
		}
		problemListeners.forEach(listener => listener(problem));
	};

	static reportConflict = (conflict: DropboxConflict) => {
		if (conflictListeners.size === 0) {
			unheardConflicts.push(conflict);
			return;
		}
		conflictListeners.forEach(listener => listener(conflict));
	};

	static reportStatus = (status: DropboxStatus) => {
		if ((status.offline === currentStatus.offline) && (status.pending === currentStatus.pending)) {
			return;
		}
		currentStatus = status;
		statusListeners.forEach(listener => listener(status));
	};

	static getStatus = () => {
		return currentStatus;
	};

	/**
	 * Forgets everything; for tests
	 */
	static reset = () => {
		conflictListeners.clear();
		statusListeners.clear();
		problemListeners.clear();
		unheardConflicts = [];
		unheardProblems = [];
		currentStatus = { offline: false, pending: 0 };
	};
};
