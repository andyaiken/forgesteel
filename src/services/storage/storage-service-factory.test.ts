import { describe, expect, test } from 'vitest';
import { ConnectionSettings } from '@/models/connection-settings';
import { DropboxService } from '@/services/storage/dropbox-service';
import { LocalService } from '@/services/storage/local-service';
import { StorageServiceFactory } from '@/services/storage/storage-service-factory';
import { WarehouseService } from '@/services/storage/warehouse-service';

describe('StorageServiceFactory', () => {
	describe('fromConnectionSettings', () => {
		test('returns LocalService when appropriate', () => {
			const settings = {
				useManualWarehouse: false,
				usePatreonWarehouse: false
			} as ConnectionSettings;

			expect(StorageServiceFactory.fromConnectionSettings(settings)).toBeInstanceOf(LocalService);
		});

		test('returns WarehouseService when using manual warehouse', () => {
			const settings = {
				useManualWarehouse: true,
				usePatreonWarehouse: false
			} as ConnectionSettings;

			expect(StorageServiceFactory.fromConnectionSettings(settings)).toBeInstanceOf(WarehouseService);
		});

		test('returns WarehouseService when using patreon warehouse', () => {
			const settings = {
				useManualWarehouse: false,
				usePatreonWarehouse: true
			} as ConnectionSettings;

			expect(StorageServiceFactory.fromConnectionSettings(settings)).toBeInstanceOf(WarehouseService);
		});

		test('returns DropboxService when using Dropbox, even as a patron', () => {
			const settings = {
				useManualWarehouse: false,
				usePatreonWarehouse: true,
				useDropbox: true
			} as ConnectionSettings;

			expect(StorageServiceFactory.fromConnectionSettings(settings)).toBeInstanceOf(DropboxService);
		});

		test('returns WarehouseService when using a manual warehouse as well as Dropbox', () => {
			const settings = {
				useManualWarehouse: true,
				usePatreonWarehouse: false,
				useDropbox: true
			} as ConnectionSettings;

			expect(StorageServiceFactory.fromConnectionSettings(settings)).toBeInstanceOf(WarehouseService);
		});
	});
});
