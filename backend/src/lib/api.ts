import type { Response } from "express"
import type { ZodError } from "zod"

export function describeError(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }
  return String(error)
}

export function sendError(res: Response, message: string, status = 400) {
  return res.status(status).json({ error: message })
}

export function sendZodError(res: Response, error: ZodError, status = 400) {
  const issues = error.issues.map((issue) => {
    const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : ""
    return `${path}${issue.message}`
  })
  return res.status(status).json({
    error: issues[0] || "Invalid request payload",
    issues,
  })
}

