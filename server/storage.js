import crypto from 'node:crypto';
import fs from 'node:fs';
import multer from 'multer';
import { S3Client, PutObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { HttpError, bad, slugify } from './validate.js';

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

// What people can offer as a download. They are always saved to disk by the browser, never opened on our address.
const FILE_TYPES = {
  apk: 'application/vnd.android.package-archive',
  aab: 'application/octet-stream',
  xapk: 'application/octet-stream',
  ipa: 'application/octet-stream',
  exe: 'application/octet-stream',
  msi: 'application/octet-stream',
  dmg: 'application/octet-stream',
  pkg: 'application/octet-stream',
  deb: 'application/octet-stream',
  rpm: 'application/octet-stream',
  appimage: 'application/octet-stream',
  zip: 'application/zip',
  '7z': 'application/octet-stream',
  rar: 'application/octet-stream',
  pdf: 'application/pdf',
};

const receive = (storage, maxBytes) => multer({ storage, limits: { fileSize: maxBytes, files: 1 } }).single('file');

export const receiveMedia = receive(multer.memoryStorage(), 50 * MB);
// Large files wait on the disk instead of in memory. saveFile removes them.
export const receiveFile = receive(multer.diskStorage({}), 200 * MB);

// Where images and videos go inside a bucket.
const MEDIA_FOLDER = { products: 'media/' };

export function createStorage({ r2 }) {
  const hasKeys = Boolean(r2.endpoint && r2.accessKeyId && r2.secretAccessKey);
  const client = hasKeys && new S3Client({
    region: 'auto',
    endpoint: r2.endpoint,
    forcePathStyle: true,
    credentials: { accessKeyId: r2.accessKeyId, secretAccessKey: r2.secretAccessKey },
    // R2 does not need the extra checksums that newer versions of this library add.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });

  /** The bucket of one kind of upload. Without its own it gets a folder in the old shared bucket. */
  function bucketOf(area) {
    const own = r2.buckets[area];
    if (client && own.url) return { ...own, prefix: '' };
    if (client && r2.old.name && r2.old.url) return { ...r2.old, prefix: `${area}/` };
    const missing = client ? `R2_${area.toUpperCase()}_URL is missing` : 'the R2 keys are missing';
    throw new HttpError(503, `Uploads to the ${area} bucket are not set up: ${missing}. Paste a link instead.`);
  }

  async function put(area, path, options) {
    const { name, url, prefix } = bucketOf(area);
    const key = prefix + path;
    try {
      await client.send(new PutObjectCommand({
        Bucket: name, Key: key, CacheControl: 'public, max-age=31536000, immutable', ...options,
      }));
    } catch (err) {
      throw storageError(err, name);
    }
    return `${url}/${key}`;
  }

  function storageError(err, name) {
    console.error(`R2 bucket "${name}":`, err.name, err.message);
    if (err.name === 'NoSuchBucket') return new HttpError(502, `There is no R2 bucket called "${name}". Create it, or correct its name in the settings of your host.`);
    if (err.name === 'AccessDenied') return new HttpError(502, `The R2 key may not use the bucket "${name}". Give it "Object Read & Write" in Cloudflare.`);
    return new HttpError(502, `Cloudflare R2 did not accept the request for the bucket "${name}". Please try again.`);
  }

  return {
    /** An image or a video. */
    async saveMedia(file, area, { allowVideo = true } = {}) {
      if (!file) throw bad('Choose a file to upload');
      const type = detectType(file.buffer);
      const kind = type?.mime.split('/')[0];
      if (!type || (!allowVideo && kind === 'video')) {
        throw bad(allowVideo
          ? 'Upload a JPG, PNG, GIF, WebP, AVIF, MP4 or WebM file'
          : 'Upload a JPG, PNG, GIF, WebP or AVIF image');
      }
      if (kind === 'image' && file.size > 10 * MB) throw bad('Images can be up to 10 MB');
      const path = `${MEDIA_FOLDER[area] ?? ''}${crypto.randomUUID()}.${type.ext}`;
      return { url: await put(area, path, { Body: file.buffer, ContentType: type.mime }), kind };
    },

    /** A file that visitors can download with a product. */
    async saveFile(file) {
      if (!file) throw bad('Choose a file to upload');
      try {
        const [, base, ext] = /^(.*)\.([^.]+)$/.exec(file.originalname) ?? [];
        const type = Object.hasOwn(FILE_TYPES, ext?.toLowerCase() ?? '') && FILE_TYPES[ext.toLowerCase()];
        if (!type) throw bad(`Upload one of these files: ${Object.keys(FILE_TYPES).join(', ')}`);
        const name = `${slugify(base) || 'download'}.${ext.toLowerCase()}`;
        const url = await put('products', `files/${crypto.randomUUID()}/${name}`, {
          Body: fs.createReadStream(file.path),
          ContentLength: file.size,
          ContentType: type,
          ContentDisposition: `attachment; filename="${name}"`,
        });
        return { url, name, size: file.size };
      } finally {
        await fs.promises.rm(file.path, { force: true });
      }
    },

    /** Earlier images and videos, newest first. */
    async listMedia(area) {
      const { name, url, prefix } = bucketOf(area);
      // "icons/" has the images from before there were areas.
      const folders = [prefix + (MEDIA_FOLDER[area] ?? ''), ...(prefix ? ['icons/'] : [])];
      let pages;
      try {
        pages = await Promise.all(folders.map((folder) => client.send(new ListObjectsV2Command({ Bucket: name, Prefix: folder }))));
      } catch (err) {
        throw storageError(err, name);
      }
      return pages.flatMap((page) => page.Contents ?? [])
        .map((item) => ({ key: item.Key, url: `${url}/${item.Key}`, lastModified: item.LastModified }))
        .sort((a, b) => new Date(b.lastModified) - new Date(a.lastModified));
    },
  };
}
