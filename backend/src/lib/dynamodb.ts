import { DynamoDBClient } from "@aws-sdk/client-dynamodb"
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
} from "@aws-sdk/lib-dynamodb"

import { env } from "@/lib/env"

let docClient: DynamoDBDocumentClient | null = null

export function isDynamoEnabled(): boolean {
  return Boolean(env.awsDynamoMemosTable() && env.awsDynamoRecipesTable())
}

export function getDynamoClient(): DynamoDBDocumentClient {
  if (!docClient) {
    const raw = new DynamoDBClient({ region: env.awsRegion(), maxAttempts: 1 })
    docClient = DynamoDBDocumentClient.from(raw, {
      marshallOptions: { removeUndefinedValues: true },
    })
  }
  return docClient
}

export { DeleteCommand, GetCommand, PutCommand, ScanCommand }

