import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3"

import { env } from "@/lib/env"

let client: S3Client | null = null

export function isS3Enabled(): boolean {
  return Boolean(env.awsS3Bucket())
}

function getS3Client(): S3Client {
  if (!client) {
    client = new S3Client({ region: env.awsRegion(), maxAttempts: 1 })
  }
  return client
}

export async function uploadToS3(params: {
  key: string
  body: Uint8Array
  contentType: string
}): Promise<string> {
  const bucket = env.awsS3Bucket()
  await getS3Client().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
    }), { abortSignal: AbortSignal.timeout(5000) }
  )
  return `s3://${bucket}/${params.key}`
}

export async function downloadFromS3(key: string): Promise<Buffer> {
  const bucket = env.awsS3Bucket()
  const response = await getS3Client().send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    }), { abortSignal: AbortSignal.timeout(5000) }
  )
  if (!response.Body) {
    throw new Error(`Empty S3 object body for ${key}`)
  }
  const bytes = await response.Body.transformToByteArray()
  return Buffer.from(bytes)
}

