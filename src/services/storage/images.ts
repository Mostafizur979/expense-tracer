import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import type { Database } from '@/database/database';
import type { StagedImage } from '@/database/repositories/attachments';

const MAX_SIDE = 1600;
const root = () => new Directory(Paths.document, 'attachments');
let owner = 'shared';

/** Each user's images are in a separate folder, so cleaning up can never touch another user's files. */
export const setImageOwner = (name: string) => {
  owner = name;
};

/** The place for an image and its name relative to the common folder. */
export function newImageFile(id: string) {
  const folder = new Directory(root(), owner);
  folder.create({ intermediates: true, idempotent: true });
  const name = `${id}.jpg`;
  return { file: new File(folder, name), fileName: `${owner}/${name}` };
}

export type PickResult = { ok: true; image: StagedImage } | { ok: false; reason: 'cancelled' | 'denied' | 'failed' };

/** Picks one image, shrinks it, and copies it into the app's private folder. */
export async function pickImage(source: 'camera' | 'library'): Promise<PickResult> {
  try {
    if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return { ok: false, reason: 'denied' };
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const picked = await (source === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
    if (picked.canceled) return { ok: false, reason: 'cancelled' };
    return { ok: true, image: await store(picked.assets[0]) };
  } catch (error) {
    console.error('Image could not be added', error);
    return { ok: false, reason: 'failed' };
  }
}

async function store({ uri, width, height }: ImagePicker.ImagePickerAsset): Promise<StagedImage> {
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX_SIDE) context.resize(width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  const web = Platform.OS === 'web';
  const saved = await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: web });
  const id = Crypto.randomUUID();

  if (web) {
    // The browser preview has no app folder, so the image itself takes the place of the file name.
    const text = saved.base64 ?? '';
    const fileName = `data:image/jpeg;base64,${text}`;
    const sha256 = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text);
    return { id, fileName, mimeType: 'image/jpeg', byteSize: Math.max(1, Math.floor(text.length * 0.75)), sha256 };
  }

  const file = new File(saved.uri);
  const { file: target, fileName } = newImageFile(id);
  await file.move(target);
  const bytes = await file.bytes();
  const digest = new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes));
  const sha256 = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
  return { id, fileName, mimeType: 'image/jpeg', byteSize: bytes.length, sha256 };
}

export const imageUri = (fileName: string) => (Platform.OS === 'web' ? fileName : new File(root(), fileName).uri);

/** For an image that was picked but never saved with a record. */
export function discardImage({ fileName }: StagedImage): void {
  if (Platform.OS === 'web') return;
  const file = new File(root(), fileName);
  if (file.exists) file.delete();
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Removes images that belong to no record. Recent ones stay, because a form may still be open. */
export async function cleanUpImages(db: Database): Promise<void> {
  if (Platform.OS === 'web') return;
  const folder = new Directory(root(), owner);
  if (!folder.exists) return;
  const used = new Set((await db.all<{ local_path: string }>('SELECT local_path FROM attachments WHERE local_path IS NOT NULL')).map((r) => r.local_path));
  for (const file of folder.list()) {
    if (!(file instanceof File) || used.has(`${owner}/${file.name}`)) continue;
    const changed = file.modificationTime;
    if (changed && Date.now() - changed > DAY_MS) file.delete();
  }
}

export function deleteImagesOf(name: string): void {
  if (Platform.OS === 'web') return;
  const folder = new Directory(root(), name);
  if (folder.exists) folder.delete();
}
