import { Platform } from 'react-native';
import { DocumentFile } from '../store/useDriverStore';

/**
 * Cross-platform file, gallery, and camera picker utility.
 * - On Web: Uses hidden <input type="file"> dialogs.
 * - On Native (Android / iOS): Uses react-native-image-picker (lazy-required so web builds stay clean).
 */
export interface MediaPickerResult extends DocumentFile {
  mediaType: 'image' | 'video';
  sizeBytes: number;
}

const getNativeImagePicker = (): any => {
  try {
    // Lazy require avoids bundling native module in Vite web builds
    return require('react-native-image-picker');
  } catch {
    return null;
  }
};

const assetToDocumentFile = (asset: any, fallbackName: string): DocumentFile | null => {
  if (!asset?.uri) return null;
  const sizeBytes = typeof asset.fileSize === 'number' ? asset.fileSize : 0;
  return {
    uri: asset.uri,
    name: asset.fileName || fallbackName,
    size: sizeBytes > 0 ? `${(sizeBytes / 1024 / 1024).toFixed(2)} MB` : '0.00 MB',
    type: asset.type || 'image/jpeg',
  };
};

export const pickSupportMedia = async (
  acceptKind: 'image' | 'video' | 'any' = 'any',
): Promise<MediaPickerResult | null> => {
  if (Platform.OS !== 'web') {
    const picker = getNativeImagePicker();
    if (!picker?.launchImageLibrary) return null;
    try {
      const mediaType =
        acceptKind === 'image' ? 'photo' : acceptKind === 'video' ? 'video' : 'mixed';
      const result = await picker.launchImageLibrary({
        mediaType,
        selectionLimit: 1,
        quality: 0.85,
      });
      if (result?.didCancel || result?.errorCode || !result?.assets?.length) {
        return null;
      }
      const asset = result.assets[0];
      const mime = (asset.type || '').toLowerCase();
      const isVideo =
        mime.startsWith('video/') ||
        /\.(mp4|mov|webm|3gp|m4v)$/i.test(asset.fileName || '');
      const doc = assetToDocumentFile(
        asset,
        isVideo ? `screen-recording_${Date.now()}.mp4` : `screenshot_${Date.now()}.jpg`,
      );
      if (!doc) return null;
      return {
        ...doc,
        mediaType: isVideo ? 'video' : 'image',
        sizeBytes: typeof asset.fileSize === 'number' ? asset.fileSize : 0,
      };
    } catch {
      return null;
    }
  }
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept =
      acceptKind === 'image'
        ? 'image/jpeg,image/png,image/webp'
        : acceptKind === 'video'
          ? 'video/mp4,video/quicktime,video/webm,video/3gpp'
          : 'image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm,video/3gpp,application/pdf';
    input.onchange = (e: any) => {
      const file = e.target?.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const uri = URL.createObjectURL(file);
      const mime = (file.type || '').toLowerCase();
      const isVideo =
        mime.startsWith('video/') || /\.(mp4|mov|webm|3gp|m4v)$/i.test(file.name || '');
      resolve({
        uri,
        name: file.name || (isVideo ? 'screen-recording.mp4' : 'screenshot.jpg'),
        size: `${(file.size / 1024 / 1024).toFixed(2)} MB`,
        type: mime || (isVideo ? 'video/mp4' : 'image/jpeg'),
        mediaType: isVideo ? 'video' : 'image',
        sizeBytes: file.size || 0,
      });
    };
    input.style.display = 'none';
    document.body.appendChild(input);
    input.click();
    setTimeout(() => {
      if (document.body.contains(input)) {
        document.body.removeChild(input);
      }
    }, 1000);
  });
};

export const pickFile = async (): Promise<DocumentFile | null> => {
  if (Platform.OS === 'web') {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*,application/pdf';
      input.onchange = (e: any) => {
        const file = e.target.files[0];
        if (file) {
          const uri = URL.createObjectURL(file);
          resolve({
            uri,
            name: file.name,
            size: (file.size / 1024 / 1024).toFixed(2) + 'MB',
            type: file.type,
          });
        } else {
          resolve(null);
        }
      };
      input.style.display = 'none';
      document.body.appendChild(input);
      input.click();

      setTimeout(() => {
        if (document.body.contains(input)) {
          document.body.removeChild(input);
        }
      }, 1000);
    });
  }

  const picker = getNativeImagePicker();
  if (!picker?.launchImageLibrary) return null;
  try {
    const result = await picker.launchImageLibrary({
      mediaType: 'photo',
      selectionLimit: 1,
      quality: 0.9,
      maxWidth: 1920,
      maxHeight: 1920,
    });
    if (result?.didCancel || result?.errorCode || !result?.assets?.length) {
      return null;
    }
    return assetToDocumentFile(result.assets[0], `document_${Date.now()}.jpg`);
  } catch {
    return null;
  }
};

/**
 * Cross-platform camera capture utility.
 * - On Web/Mobile Browser: Uses hidden <input type="file" capture="...">.
 * - On Native (Android / iOS): Uses react-native-image-picker launchCamera.
 */
export const captureCameraFile = async (
  facingMode: 'user' | 'environment' = 'environment',
): Promise<DocumentFile | null> => {
  if (Platform.OS === 'web') {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.setAttribute('capture', facingMode);
      input.onchange = (e: any) => {
        const file = e.target.files?.[0];
        if (file) {
          const uri = URL.createObjectURL(file);
          resolve({
            uri,
            name: file.name || (facingMode === 'user' ? 'selfie.jpg' : 'document.jpg'),
            size: (file.size / 1024 / 1024).toFixed(2) + ' MB',
            type: file.type || 'image/jpeg',
          });
        } else {
          resolve(null);
        }
      };
      input.style.display = 'none';
      document.body.appendChild(input);
      input.click();

      setTimeout(() => {
        if (document.body.contains(input)) {
          document.body.removeChild(input);
        }
      }, 1000);
    });
  }

  const picker = getNativeImagePicker();
  if (!picker?.launchCamera) return null;
  try {
    const result = await picker.launchCamera({
      mediaType: 'photo',
      cameraType: facingMode === 'user' ? 'front' : 'back',
      quality: 0.9,
      maxWidth: facingMode === 'user' ? 1080 : 1920,
      maxHeight: facingMode === 'user' ? 1080 : 1920,
      saveToPhotos: false,
    });
    if (result?.didCancel || result?.errorCode || !result?.assets?.length) {
      return null;
    }
    const fallbackName =
      facingMode === 'user' ? `selfie_${Date.now()}.jpg` : `document_${Date.now()}.jpg`;
    return assetToDocumentFile(result.assets[0], fallbackName);
  } catch {
    return null;
  }
};
