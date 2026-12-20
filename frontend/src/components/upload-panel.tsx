"use client"

import * as React from "react"
import { toast } from "sonner"

import { LiveRecorder } from "@/components/live-recorder"
import { MemoDropzone } from "@/components/memo-dropzone"
import { validateAudioFile } from "@/lib/audio"
import { PipelineStatus } from "@/components/pipeline-status"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

type UploadResponse = { memoId: string } | { error: string }

export function UploadPanel() {
  const [file, setFile] = React.useState<File | null>(null)
  const [keyterms, setKeyterms] = React.useState("")
  const [memoId, setMemoId] = React.useState<string | null>(null)
  const [isUploading, setIsUploading] = React.useState(false)
  const [fileError, setFileError] = React.useState<string | null>(null)

  function handleFileChange(next: File | null) {
    setFile(next)
    setFileError(next ? validateAudioFile(next) : null)
  }

  async function submit() {
    if (!file || fileError) return
    setIsUploading(true)

    const form = new FormData()
    form.append("file", file)
    if (keyterms.trim()) form.append("keyterms", keyterms.trim())

    try {
      const response = await fetch("/api/memos", { method: "POST", body: form })
      const data = (await response.json()) as UploadResponse

      if (!response.ok || "error" in data) {
        const message = "error" in data ? data.error : "Upload failed"
        setFileError(message)
        toast.error(message)
        setIsUploading(false)
        return
      }

      toast.success("Memo received, transcribing now")
      setMemoId(data.memoId)
      setIsUploading(false)
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Upload failed unexpectedly"
      setFileError(message)
      toast.error(message)
      setIsUploading(false)
    }
  }

  function startAnother() {
    setMemoId(null)
    setFile(null)
    setKeyterms("")
    setFileError(null)
  }

  async function trySample() {
    setIsUploading(true)
    setFileError(null)
    try {
      const response = await fetch("/api/memos/sample", { method: "POST" })
      const data = (await response.json()) as UploadResponse
      if (!response.ok || "error" in data) throw new Error("error" in data ? data.error : "Could not start sample")
      setMemoId(data.memoId)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not start sample"
      setFileError(message)
      toast.error(message)
    } finally { setIsUploading(false) }
  }

  if (memoId) {
    return (
      <div className="space-y-6">
        <PipelineStatus key={memoId} memoId={memoId} />
        <Button variant="ghost" onClick={startAnother}>
          Add another memo
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#dfe6ef] bg-[#eef7e3] p-4">
        <h2 className="font-semibold text-[#334155]">Try a sample Dadi memo</h2>
        <p className="mt-1 text-sm text-[#3d4a5c]">Run a bundled synthetic Hinglish recording through transcription and recipe extraction.</p>
        <Button type="button" className="mt-3" onClick={() => void trySample()} disabled={isUploading}>
          {isUploading ? "Starting…" : "Try Sample Memo"}
        </Button>
      </div>
      <Tabs defaultValue="record">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="record">Record Live</TabsTrigger>
          <TabsTrigger value="upload">Upload Audio or Video</TabsTrigger>
        </TabsList>
        <TabsContent value="record" className="mt-4 space-y-3">
          <LiveRecorder
            onRecorded={handleFileChange}
            disabled={isUploading}
          />
          {file ? (
            <p className="text-xs text-muted-foreground">
              Recorded: <span className="font-medium text-foreground">{file.name}</span> ({(file.size / 1024).toFixed(0)} KB), ready to submit below.
            </p>
          ) : null}
        </TabsContent>
        <TabsContent value="upload" className="mt-4">
          <MemoDropzone
            file={file}
            onFileChange={handleFileChange}
            disabled={isUploading}
          />
        </TabsContent>
      </Tabs>

      {fileError ? (
        <Alert variant="destructive">
          <AlertTitle>That file will not work</AlertTitle>
          <AlertDescription>{fileError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="keyterms">
          Dish name hints{" "}
          <span className="text-muted-foreground">(optional)</span>
        </Label>
        <Input
          id="keyterms"
          value={keyterms}
          onChange={(event) => setKeyterms(event.target.value)}
          placeholder="e.g. paneer bhurji, upma"
          disabled={isUploading}
        />
        <p className="text-xs text-muted-foreground">
          Comma-separated. Helps speech-to-text spell the dish the way your
          family says it.
        </p>
      </div>

      <Button
        size="lg"
        onClick={submit}
        disabled={!file || Boolean(fileError) || isUploading}
        className="w-full sm:w-auto"
      >
        {isUploading ? "Uploading…" : "Turn this into a recipe"}
      </Button>
    </div>
  )
}
