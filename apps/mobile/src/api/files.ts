import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { launchImageLibraryAsync, UIImagePickerPreferredAssetRepresentationMode } from 'expo-image-picker';
import { shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';
import { fileTypeOf, MAX_UPLOAD_BYTES, safeFileName } from '@/lib/file-type';
import { api } from '.';
import type { RequestOptions } from './client';
import { ApiError } from './errors';

export interface PickedFile {
  uri: string;
  name: string;
  mimeType: string;
  size?: number;
}

export async function pickPdf(): Promise<PickedFile | null> {
  const { assets } = await getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
  const asset = assets?.[0];
  return asset ? { uri: asset.uri, name: asset.name, mimeType: 'application/pdf', size: asset.size } : null;
}

export async function pickPhoto(): Promise<PickedFile | null> {
  // Compressed, because a receipt photographed at full size can pass the 4 MB limit.
  const { assets } = await launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.7,
    // iPhones save photos as HEIC, which the API refuses. This asks for a JPEG.
    preferredAssetRepresentationMode: UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  const asset = assets?.[0];
  return asset
    ? {
        uri: asset.uri,
        name: asset.fileName ?? 'photo.jpg',
        mimeType: asset.mimeType ?? 'image/jpeg',
        size: asset.fileSize,
      }
    : null;
}

/** Uploads a file that belongs to the person, and returns its id. */
export async function uploadOwnFile({ uri, name, mimeType, size }: PickedFile): Promise<string> {
  const file = Platform.OS === 'web' ? null : new File(uri);
  if ((size ?? file?.size ?? 0) > MAX_UPLOAD_BYTES) {
    throw new ApiError(413, 'This file is larger than 4 MB. Choose a smaller one.');
  }
  const form = new FormData();
  if (file) {
    // Expo's fetch reads the file through bytes(); React Native's types do not know that.
    form.append('file', { name, type: mimeType, bytes: () => file.bytes() } as unknown as Blob);
  } else {
    form.append('file', await (await fetch(uri)).blob(), name);
  }
  return (await api.post<{ id: string }>('files/self', { body: form })).id;
}

/** Downloads a file with the person's own access, then shows it. */
export async function openFile(path: string, title: string, options?: RequestOptions): Promise<void> {
  const bytes = await api.bytes(path, options);
  const type = fileTypeOf(bytes);
  const name = safeFileName(title) + (type ? `.${type.extension}` : '');
  if (Platform.OS === 'web') {
    window.open(URL.createObjectURL(new Blob([bytes], { type: type?.mimeType })));
    return;
  }
  const file = new File(Paths.cache, name);
  await file.write(bytes);
  if (type && (await File.canPreview(file))) {
    await File.preview(file, { title, mimeType: type.mimeType });
  } else {
    await shareAsync(file.uri, { dialogTitle: title, mimeType: type?.mimeType, UTI: type?.uti });
  }
}
