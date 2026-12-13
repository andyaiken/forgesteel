import { createContext, useContext, useState } from 'react';
import { SharedFile } from '@/models/session';
import { Utils } from '@/utils/utils';

export interface SharedFiles {
	/** The files the director has loaded, to show players; they last only while the app is open */
	files: SharedFile[];
	addFile: (name: string, type: SharedFile['type'], data: string) => SharedFile;
	removeFile: (id: string) => void;
}

/**
 * Director side: files (images and small PDFs) loaded to show players. They are kept in memory only, never saved.
 */
export const useSharedFiles = (): SharedFiles => {
	const [ files, setFiles ] = useState<SharedFile[]>([]);

	const addFile = (name: string, type: SharedFile['type'], data: string) => {
		const file: SharedFile = { id: Utils.guid(), name: name, type: type, data: data };
		setFiles(list => [ ...list, file ]);
		return file;
	};

	const removeFile = (id: string) => {
		setFiles(list => list.filter(f => f.id !== id));
	};

	return {
		files: files,
		addFile: addFile,
		removeFile: removeFile
	};
};

export const SharedFilesContext = createContext<SharedFiles | null>(null);

export const useSharedFilesContext = () => {
	const context = useContext(SharedFilesContext);
	if (!context) {
		throw new Error('useSharedFilesContext may only be used within <SharedFilesContext>');
	}
	return context;
};
