import { ConnectionSettings } from '@/models/connection-settings';
import { DropboxService } from '@/services/storage/dropbox-service';
import { LocalService } from '@/services/storage/local-service';
import { StorageService } from '@/services/storage/storage-service';
import { WarehouseService } from '@/services/storage/warehouse-service';

export class StorageServiceFactory {
	static fromConnectionSettings = (settings: ConnectionSettings): StorageService => {
		// Dropbox is something the user turns on themselves, so it takes priority over the automatic Patron Warehouse
		if (settings.useDropbox && !settings.useManualWarehouse) {
			return DropboxService.getShared();
		} else if (settings.useManualWarehouse || settings.usePatreonWarehouse) {
			return new WarehouseService(settings);
		} else {
			return new LocalService();
		}
	};
};
