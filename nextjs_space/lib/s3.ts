import {
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createS3Client, getBucketConfig } from './aws-config';

function shouldServeInline(contentType: string): boolean {
  // image/svg+xml excluded — SVGs can execute embedded scripts (XSS risk)
  return (
    (contentType.startsWith('image/') && contentType !== 'image/svg+xml') ||
    contentType.startsWith('video/') ||
    contentType.startsWith('audio/')
  );
}

export async function generatePresignedUploadUrl(
  fileName: string,
  contentType: string,
  isPublic = false,
): Promise<{ uploadUrl: string; cloud_storage_path: string }> {
  const s3 = createS3Client();
  const { bucketName, folderPrefix } = getBucketConfig();
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const cloud_storage_path = isPublic
    ? `${folderPrefix}public/uploads/${Date.now()}-${safeName}`
    : `${folderPrefix}uploads/${Date.now()}-${safeName}`;
  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: cloud_storage_path,
    ContentType: contentType,
  });
  const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 3600 });
  return { uploadUrl, cloud_storage_path };
}

/**
 * Server-side direct upload of in-memory bytes to private cloud storage.
 * Used for inbound email attachments (no browser presigned round-trip).
 */
export async function putObject(
  buffer: Buffer,
  cloud_storage_path: string,
  contentType = 'application/octet-stream',
): Promise<void> {
  const s3 = createS3Client();
  const { bucketName } = getBucketConfig();
  await s3.send(
    new PutObjectCommand({
      Bucket: bucketName,
      Key: cloud_storage_path,
      Body: buffer,
      ContentType: contentType,
    }),
  );
}

export async function getFileUrl(
  cloud_storage_path: string,
  contentType = 'application/octet-stream',
  isPublic = false,
): Promise<string> {
  const { bucketName } = getBucketConfig();
  const region = process.env.AWS_REGION ?? 'us-east-1';
  if (isPublic) {
    const encoded = cloud_storage_path.split('/').map(encodeURIComponent).join('/');
    return `https://${bucketName}.s3.${region}.amazonaws.com/${encoded}`;
  }
  const s3 = createS3Client();
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: cloud_storage_path,
    ResponseContentDisposition: shouldServeInline(contentType) ? 'inline' : 'attachment',
  });
  return getSignedUrl(s3, command, { expiresIn: 3600 });
}

/** The whole file, for work on the server. A photo is at most 25 MB. */
export async function readObject(cloud_storage_path: string, limit = 30 * 1024 * 1024): Promise<Buffer> {
  const response = await createS3Client().send(new GetObjectCommand({ Bucket: getBucketConfig().bucketName, Key: cloud_storage_path }));
  if (!response.Body || (response.ContentLength || 0) > limit) throw new Error('The file could not be read.');
  return Buffer.from(await response.Body.transformToByteArray());
}

export async function deleteFile(cloud_storage_path: string): Promise<void> {
  const s3 = createS3Client();
  const { bucketName } = getBucketConfig();
  await s3.send(new DeleteObjectCommand({ Bucket: bucketName, Key: cloud_storage_path }));
}
