import { File } from 'expo-file-system';
import { type FirebaseStorage, getDownloadURL, getMetadata, ref, uploadBytes } from 'firebase/storage';
import { Platform } from 'react-native';

import { imageUri, newImageFile } from './images';
import type { RemoteFiles } from './transfer';

export function createFirebaseFiles(storage: FirebaseStorage, userId: string): RemoteFiles {
  const at = (id: string) => ref(storage, `users/${userId}/attachments/${id}`);
  return {
    async upload(id, fileName, mimeType) {
      // A blob from a file address is the form that works with this SDK on phones.
      const blob = await (await fetch(imageUri(fileName))).blob();
      try {
        await uploadBytes(at(id), blob, { contentType: mimeType });
      } catch (error) {
        // The rules allow each file to be written once, so a repeat is refused although the file is there.
        await getMetadata(at(id)).catch(() => {
          throw error;
        });
      }
    },
    async download(id) {
      const url = await getDownloadURL(at(id));
      if (Platform.OS === 'web') return url;
      const { file, fileName } = newImageFile(id);
      if (!file.exists) await File.downloadFileAsync(url, file);
      return fileName;
    },
  };
}
