import { useEffect } from 'react';

import { requestImage } from '@/services/synchronization';

import { imageUri } from './images';

/** The address of an image on this device. Null while it still has to be fetched from another one. */
export function useLocalImage(id: string | null | undefined, fileName: string | null | undefined): string | null {
  useEffect(() => {
    if (id && !fileName) requestImage(id);
  }, [id, fileName]);
  return fileName ? imageUri(fileName) : null;
}
