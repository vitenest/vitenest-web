import crypto from 'node:crypto';
import multer from 'multer';
import { S3Client, PutObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { HttpError, bad } from './validate.js';

const MB = 1024 * 1024;

/**
 * Identifies a file from its first bytes instead of trusting the name or type
 * the browser sent. SVG is left out on purpose: it can contain scripts.
 */
export function detectType(buffer) {
  const ascii = (start, end) => buffer.toString('latin1', start, end);
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (ascii(0, 8) === '\x89PNG\r\n\x1a\n') return { ext: 'png', mime: 'image/png' };
  if (ascii(0, 4) === 'GIF8') return { ext: 'gif', mime: 'image/gif' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { ext: 'webp', mime: 'image/webp' };
  if (ascii(4, 8) === 'ftyp') {
    return ascii(8, 11) === 'avi' ? { ext: 'avif', mime: 'image/avif' } : { ext: 'mp4', mime: 'video/mp4' };
  }
  if (buffer.readUInt32BE(0) === 0x1a45dfa3) return { ext: 'webm', mime: 'video/webm' };
  return null;
}

const receive = (maxBytes) =>
  multer({ storage: multer.memoryStorage(), limits: { fileSize: maxBytes, files: 1 } }).single('file');

export const receiveImage = receive(5 * MB);
export const receiveMedia = receive(50 * MB);

export function createStorage({ r2 }) {
  const isConfigured = Boolean(r2.accountId && r2.bucket && r2.accessKeyId && r2.secretAccessKey && r2.publicUrl);
  const client = isConfigured
    ? new S3Client({
        region: 'auto',
        endpoint: `https://${r2.accountId}.r2.cloudflarestorage.com`,
        credentials: { accessKeyId: r2.accessKeyId, secretAccessKey: r2.secretAccessKey },
      })
    : null;

  function ensureConfigured() {
    if (!client) throw new HttpError(503, 'File storage is not set up (R2 settings are missing). Paste a link instead.');
  }

  return {
    async save(file, { folder, allowVideo = false }) {
      if (!file) throw bad('Choose a file to upload');
      const type = detectType(file.buffer);
      if (!type || (!allowVideo && type.mime.startsWith('video/'))) {
        throw bad(allowVideo
          ? 'Upload a JPG, PNG, GIF, WebP, AVIF, MP4 or WebM file'
          : 'Upload a JPG, PNG, GIF, WebP or AVIF image');
      }
      ensureConfigured();
      const key = `${folder}/${crypto.randomUUID()}.${type.ext}`;
      await client.send(new PutObjectCommand({
        Bucket: r2.bucket,
        Key: key,
        Body: file.buffer,
        ContentType: type.mime,
        CacheControl: 'public, max-age=31536000, immutable',
      }));
      return { url: `${r2.publicUrl}/${key}`, kind: type.mime.split('/')[0] };
    },

    async list(folder) {
      ensureConfigured();
      const data = await client.send(new ListObjectsV2Command({ Bucket: r2.bucket, Prefix: `${folder}/` }));
      return (data.Contents ?? [])
        .map((item) => ({
          key: item.Key,
          url: `${r2.publicUrl}/${item.Key}`,
          lastModified: item.LastModified,
          size: item.Size,
        }))
        .sort((a, b) => new Date(b.lastModified) - new Date(a.lastModified));
    },
  };
}
