import { File } from 'expo-file-system';

import { apiRequestJson } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { classifyNetworkFailure } from '@/lib/network-failure';

// Overridable so the local E2E run can point uploads at a stub instead of the real Cloudinary.
const CLOUDINARY_BASE_URL = process.env.EXPO_PUBLIC_CLOUDINARY_URL ?? 'https://api.cloudinary.com';

export interface UploadSignature {
  signature: string;
  timestamp: number;
  apiKey: string;
  cloudName: string;
  uploadPreset: string;
}

// ADR-001: POST /uploads/recipe-image-signature (Core Interfaces).
export function requestSignature(): Promise<UploadSignature> {
  return apiRequestJson<UploadSignature>('/uploads/recipe-image-signature', { method: 'POST' });
}

/**
 * Cloudinary is not our API, so its failures never carry an API code: a response
 * becomes `IMAGE_UPLOAD_FAILED` and a missing one a network code (ADR-004).
 */
export async function uploadToCloudinary(signature: UploadSignature, localUri: string): Promise<string> {
  const form = new FormData();
  // The app's fetch (expo/fetch) rejects React Native's `{ uri, type, name }` part with
  // "Unsupported FormDataPart implementation"; it only accepts a Blob or an expo-file-system File.
  form.append('file', new File(localUri) as unknown as Blob);
  form.append('api_key', signature.apiKey);
  form.append('timestamp', String(signature.timestamp));
  form.append('signature', signature.signature);
  form.append('upload_preset', signature.uploadPreset);

  let response: Response;
  try {
    response = await fetch(`${CLOUDINARY_BASE_URL}/v1_1/${signature.cloudName}/image/upload`, {
      method: 'POST',
      body: form,
    });
  } catch {
    throw new ApiError(await classifyNetworkFailure(), null);
  }

  if (!response.ok) {
    throw new ApiError('IMAGE_UPLOAD_FAILED', response.status);
  }

  const body = (await response.json()) as { secure_url: string };
  return body.secure_url;
}
