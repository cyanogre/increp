/**
 * App start-up: open the database, run migrations, import the bundled
 * catalog when its version changed, seed defaults and restore any workout
 * left open (crash / killed app recovery).
 */
import { Platform } from 'react-native';
import * as Crypto from 'expo-crypto';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { CATALOG_ASSET, CATALOG_AVAILABLE, CATALOG_VERSION } from '@/catalog/generated';
import { getCatalogVersion, importCatalog, seedTaxonomy, type CatalogFile } from '@/data/catalog';
import { openAppDatabase } from '@/data/expoDb';
import { migrate } from '@/data/migrations';
import { seedDefaultProfiles } from '@/data/repos/equipment';
import { loadPreferences } from '@/data/repos/preferences';
import { getOpenSession } from '@/data/repos/sessions';
import { setIdGenerator } from '@/domain/ids';
import i18n, { currentLanguage, initI18n } from '@/i18n';
import { useApp } from './app';
import { useLibrary } from './library';
import { useWorkout } from './workout';

async function readAssetText(mod: number): Promise<string> {
  const asset = Asset.fromModule(mod);
  if (Platform.OS === 'web') return (await fetch(asset.uri)).text();
  await asset.downloadAsync();
  return new File(asset.localUri ?? asset.uri).text();
}

let booting: Promise<void> | null = null;

export function boot(): Promise<void> {
  booting ??= run().catch((e) => {
    booting = null;
    useApp.getState().setBoot({ status: 'error', error: e instanceof Error ? e.message : String(e) });
  });
  return booting;
}

async function run(): Promise<void> {
  const { setBoot } = useApp.getState();
  setIdGenerator(() => Crypto.randomUUID());
  const db = await openAppDatabase();
  await migrate(db);
  await seedTaxonomy(db);
  const prefs = await loadPreferences(db);
  initI18n(prefs.locale);
  setBoot({ db, prefs });

  if (CATALOG_AVAILABLE && CATALOG_ASSET != null) {
    const stored = await getCatalogVersion(db);
    if (stored !== CATALOG_VERSION) {
      setBoot({ status: 'importing' });
      const catalog = JSON.parse(await readAssetText(CATALOG_ASSET)) as CatalogFile;
      await importCatalog(db, catalog);
    }
  }
  const count = await db.first<{ n: number }>("SELECT COUNT(*) AS n FROM exercises WHERE source = 'repdb' AND deprecated = 0");
  const presetNames = i18n.t('settings.presetProfiles', { returnObjects: true }) as Record<string, string>;
  await seedDefaultProfiles(db, presetNames);

  await Promise.all([
    useApp.getState().refreshProfiles(),
    useApp.getState().refreshLists(),
    useLibrary.getState().load(db, currentLanguage()),
  ]);

  const open = await getOpenSession(db);
  if (open) useWorkout.getState().restore(open);

  setBoot({ status: 'ready', catalogVersion: await getCatalogVersion(db), catalogCount: count?.n ?? 0 });
}
