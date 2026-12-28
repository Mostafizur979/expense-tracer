import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

const folder = () => new Directory(Paths.cache, 'exports');

/** Removes earlier exports, which are readable text. The app that receives one may still be reading, so this happens at the next start or export. */
export function clearExports(): void {
  if (Platform.OS === 'web') return;
  try {
    if (folder().exists) folder().delete();
  } catch {
    // The system clears the cache folder by itself, too.
  }
}

/** Hands a text file to the system's share sheet. The browser preview downloads it. */
export async function shareText(name: string, text: string, mimeType: 'text/csv' | 'application/json'): Promise<void> {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([text], { type: mimeType }));
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    URL.revokeObjectURL(url);
    return;
  }
  clearExports();
  folder().create({ intermediates: true });
  const file = new File(folder(), name);
  file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name, UTI: mimeType === 'text/csv' ? 'public.comma-separated-values-text' : 'public.json' });
}
