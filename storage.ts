import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

function client() {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const region = process.env.AWS_REGION || "us-east-2";
  if (!endpoint || !accessKeyId || !secretAccessKey) throw new Error("Faltan credenciales de almacenamiento.");
  return new S3Client({ endpoint, region, forcePathStyle: true, credentials: { accessKeyId, secretAccessKey } });
}

export async function createUploadUrl(key: string, contentType: string) {
  const bucket = process.env.STORAGE_BUCKET || "netoco-documentos";
  const command = new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType });
  return getSignedUrl(client(), command, { expiresIn: 600 });
}

export async function createDownloadUrl(key: string) {
  const bucket = process.env.STORAGE_BUCKET || "netoco-documentos";
  const command = new GetObjectCommand({ Bucket: bucket, Key: key });
  return getSignedUrl(client(), command, { expiresIn: 300 });
}
