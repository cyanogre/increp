/**
 * Cross-platform file helpers. Files only leave the device when the user
 * explicitly exports or shares them.
 */
import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { Directory, File, Paths } from 'expo-file-system';
import { newId } from '@/domain/ids';

const isWeb = Platform.OS === 'web';

/** Saves `content` and opens the share sheet (native) or downloads it (web). */
export async function exportTextFile(fileName: string, content: string, mimeType: string): Promise<void> {
  if (isWeb) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const dir = new Directory(Paths.cache, 'exports');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const file = new File(dir, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(content);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: fileName });
  }
}

/** Lets the user pick a text/JSON file and returns its content (null if cancelled). */
export async function pickTextFile(types: string[] = ['application/json', 'text/plain', '*/*']): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: types, copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  if (isWeb) {
    if (asset.file) return asset.file.text();
    return (await fetch(asset.uri)).text();
  }
  return new File(asset.uri).text();
}

/** Copies a picked image into app storage so it survives cache clean-ups. */
export async function persistImage(uri: string): Promise<string> {
  if (isWeb) return uri;
  const dir = new Directory(Paths.document, 'custom-images');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const ext = (uri.split('?')[0].split('.').pop() ?? 'jpg').slice(0, 5).toLowerCase();
  const dest = new File(dir, `${newId()}.${ext || 'jpg'}`);
  await new File(uri).copy(dest);
  return dest.uri;
}

export function timestampForFile(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}`;
}
