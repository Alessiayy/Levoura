import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { HttpError } from "../../lib/errors.js";

export class StorageAdapter {
  async initializeUpload() {
    throw new Error("Not implemented");
  }
  async createPresignedUploadUrl() {
    throw new Error("Not implemented");
  }
  async completeUpload() {
    throw new Error("Not implemented");
  }
  async getVideoMetadata() {
    throw new Error("Not implemented");
  }
  async getPlaybackAuthorization() {
    throw new Error("Not implemented");
  }
  async getPlaybackUrl() {
    throw new Error("Not implemented");
  }
  async deleteVideo() {
    throw new Error("Not implemented");
  }
  async generateThumbnail() {
    return { supported: false };
  }
  async getProcessingStatus() {
    return { status: "ready" };
  }
}
export class UnconfiguredStorageAdapter extends StorageAdapter {
  fail() {
    throw new HttpError(503, "STORAGE_NOT_CONFIGURED", "Video storage is not configured. Add cloud storage credentials to enable uploads.");
  }
  async initializeUpload() {
    this.fail();
  }
  async createPresignedUploadUrl() {
    this.fail();
  }
  async completeUpload() {
    this.fail();
  }
  async getVideoMetadata() {
    this.fail();
  }
  async getPlaybackUrl() {
    this.fail();
  }
  async deleteVideo() {
    this.fail();
  }
}
export class S3StorageAdapter extends StorageAdapter {
  constructor(env = process.env) {
    super();
    this.bucket = env.CLOUD_STORAGE_BUCKET;
    this.cdn = env.VIDEO_CDN_URL?.replace(/\/$/, "");
    this.client = new S3Client({
      region: env.CLOUD_STORAGE_REGION || "auto",
      endpoint: env.CLOUD_STORAGE_ENDPOINT || undefined,
      forcePathStyle: Boolean(env.CLOUD_STORAGE_ENDPOINT),
      credentials: { accessKeyId: env.CLOUD_STORAGE_ACCESS_KEY, secretAccessKey: env.CLOUD_STORAGE_SECRET_KEY },
    });
  }
  async initializeUpload(input) {
    return { storageKey: `videos/${input.creatorId}/${input.videoId}/source` };
  }
  async createPresignedUploadUrl({ storageKey, mimeType }) {
    return {
      url: await getSignedUrl(this.client, new PutObjectCommand({ Bucket: this.bucket, Key: storageKey, ContentType: mimeType }), { expiresIn: 600 }),
      method: "PUT",
      headers: { "content-type": mimeType },
      expiresIn: 600,
    };
  }
  async completeUpload({ storageKey }) {
    const meta = await this.getVideoMetadata({ storageKey });
    return { storageKey, ...meta };
  }
  async getVideoMetadata({ storageKey }) {
    const h = await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: storageKey }));
    return { bytes: Number(h.ContentLength || 0), mimeType: h.ContentType };
  }
  async getPlaybackAuthorization() {
    return { authorized: true, expiresIn: 300 };
  }
  async getPlaybackUrl({ storageKey, privateMedia = false }) {
    if (this.cdn && !privateMedia) {
      return {
        url: `${this.cdn}/${storageKey}`,
        expiresIn: 300,
      };
    }

    return {
      url: await getSignedUrl(
        this.client,

        new GetObjectCommand({
          Bucket: this.bucket,
          Key: storageKey,
        }),

        { expiresIn: 300 },
      ),

      expiresIn: 300,
    };
  }
  async deleteVideo({ storageKey }) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: storageKey }));
  }
}
export function createStorageAdapter(env = process.env) {
  const name = env.CLOUD_STORAGE_PROVIDER?.toLowerCase();
  if (!name) return new UnconfiguredStorageAdapter();
  if (name === "s3" && env.CLOUD_STORAGE_BUCKET && env.CLOUD_STORAGE_ACCESS_KEY && env.CLOUD_STORAGE_SECRET_KEY) return new S3StorageAdapter(env);
  throw new Error(`Unsupported or incomplete CLOUD_STORAGE_PROVIDER: ${name}`);
}
