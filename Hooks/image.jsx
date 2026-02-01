// utils/image.js
const IMAGE_BASE_URL = 'https://7stars-events.com/storage';

/**
 * resolveImageUri(image)
 * supports: string path, { path }, { url }, { uri }
 */
export function resolveImageUri(image) {
  if (!image) return null;
  if (typeof image === 'string') {
    if (image.startsWith('http')) return image;
    if (image.startsWith('/storage')) return `${IMAGE_BASE_URL.replace('/storage','')}${image}`;
    return `${IMAGE_BASE_URL}/${image}`.replace(/([^:]\/)\/+/g, '$1');
  }
  const imagePath = image.path ?? image.url ?? image.uri ?? null;
  if (!imagePath) return null;
  if (typeof imagePath === 'string') {
    if (imagePath.startsWith('http')) return imagePath;
    if (imagePath.startsWith('/storage')) return `${IMAGE_BASE_URL.replace('/storage','')}${imagePath}`;
    return `${IMAGE_BASE_URL}/${imagePath}`.replace(/([^:]\/)\/+/g, '$1');
  }
  return null;
}
