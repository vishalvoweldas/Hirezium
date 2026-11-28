"use client";

import { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Download, Loader2, FileText, ExternalLink, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ResumePreviewModalProps {
  url?: string | null;
  publicId?: string | null;
  open?: boolean;
  onClose: () => void;
}

export default function ResumePreviewModal({
  url,
  publicId,
  open,
  onClose,
}: ResumePreviewModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [directViewUrl, setDirectViewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPdf, setIsPdf] = useState(true);
  const blobRef = useRef<string | null>(null);

  const targetIdentifier = url || publicId;
  const isOpen = open ?? !!targetIdentifier;

  useEffect(() => {
    if (!isOpen || !targetIdentifier) {
      if (blobRef.current) {
        URL.revokeObjectURL(blobRef.current);
        blobRef.current = null;
      }
      setBlobUrl(null);
      setDirectViewUrl(null);
      return;
    }

    fetchAndPreview();

    return () => {
      if (blobRef.current) {
        URL.revokeObjectURL(blobRef.current);
        blobRef.current = null;
      }
    };
  }, [targetIdentifier, isOpen]);

  async function fetchAndPreview() {
    if (!targetIdentifier) return;

    setLoading(true);
    setError(null);

    try {
      const lower = targetIdentifier.toLowerCase();
      const isPdfFile = !lower.includes(".doc") && !lower.includes(".docx");
      setIsPdf(isPdfFile);

      // The universal resume view URL on the local Next.js server
      const proxyUrl = `/api/resume/view?url=${encodeURIComponent(targetIdentifier)}`;
      setDirectViewUrl(proxyUrl);

      // Fetch the binary file through the proxy
      const res = await fetch(proxyUrl);

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `Server returned ${res.status}: Failed to load resume`);
      }

      const fileBlob = await res.blob();

      // Ensure Content-Type is application/pdf for PDFs so the browser iframe renders it
      const viewBlob = isPdfFile
        ? new Blob([fileBlob], { type: "application/pdf" })
        : fileBlob;

      const newBlobUrl = URL.createObjectURL(viewBlob);

      if (blobRef.current) URL.revokeObjectURL(blobRef.current);
      blobRef.current = newBlobUrl;
      setBlobUrl(newBlobUrl);
    } catch (err: any) {
      console.error("Resume preview failed:", err);
      setError(err.message || "Failed to load resume preview.");
    } finally {
      setLoading(false);
    }
  }

  function handleDownload() {
    if (!targetIdentifier) return;
    const downloadUrl = `/api/resume/view?url=${encodeURIComponent(targetIdentifier)}&download=true`;
    const a = document.createElement("a");
    a.href = downloadUrl;
    a.download = "Resume.pdf";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function handleOpenNewTab() {
    if (!targetIdentifier) return;
    window.open(`/api/resume/view?url=${encodeURIComponent(targetIdentifier)}`, "_blank");
  }

  if (!isOpen && !targetIdentifier) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl w-[95vw] h-[90vh] p-0 flex flex-col overflow-hidden bg-white border border-[#E6E2D6] rounded-xl shadow-2xl">
        <DialogHeader className="p-4 pr-12 border-b border-[#E6E2D6] flex justify-between flex-row items-center bg-[#FAF9F6]">
          <div>
            <DialogTitle className="text-base font-bold text-[#0B3048]">
              Resume Preview
            </DialogTitle>
            <DialogDescription className="sr-only">
              Document viewer for applicant resume
            </DialogDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleOpenNewTab}
              className="h-8 text-xs gap-1.5 border-[#E6E2D6] text-[#0B3048] hover:bg-[#F2F0E9]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open in Tab
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={handleDownload}
              className="h-8 text-xs gap-1.5 bg-[#0B3048] hover:bg-[#061A27] text-[#F2F0E9] font-semibold shadow-xs"
            >
              <Download className="w-3.5 h-3.5 text-[#B9F12F]" />
              Download
            </Button>
          </div>
        </DialogHeader>

        <div className="flex-1 bg-gray-100 relative">
          {loading ? (
            <div className="h-full flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#0B3048]" />
              <p className="text-sm text-[#4A463B] font-medium">Loading resume document…</p>
            </div>
          ) : error ? (
            <div className="h-full flex flex-col items-center justify-center gap-4 p-6 text-center">
              <div className="w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center text-rose-600">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <p className="text-base font-semibold text-[#0B3048]">Failed to load resume preview</p>
                <p className="text-xs text-rose-600 mt-1 max-w-md">{error}</p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={fetchAndPreview} className="gap-1.5 border-[#E6E2D6] text-[#0B3048]">
                  <RefreshCw className="w-3.5 h-3.5" /> Retry
                </Button>
                {directViewUrl && (
                  <Button size="sm" onClick={handleOpenNewTab} className="gap-1.5 bg-[#0B3048] text-[#F2F0E9] hover:bg-[#061A27]">
                    <ExternalLink className="w-3.5 h-3.5 text-[#B9F12F]" /> Open Direct Link
                  </Button>
                )}
              </div>
            </div>
          ) : !isPdf ? (
            <div className="h-full flex flex-col items-center justify-center gap-4 p-6 text-center">
              <FileText className="w-16 h-16 text-[#0B3048]" />
              <div>
                <p className="text-lg font-bold text-[#0B3048]">
                  Word Document (.docx / .doc)
                </p>
                <p className="text-sm text-[#4A463B] mt-1 max-w-sm">
                  Word documents cannot be previewed natively in the browser frame. Click Download to review the file.
                </p>
              </div>
              <Button onClick={handleDownload} className="bg-[#0B3048] hover:bg-[#061A27] text-[#F2F0E9] gap-2 font-semibold">
                <Download className="w-4 h-4 text-[#B9F12F]" />
                Download Document
              </Button>
            </div>
          ) : blobUrl ? (
            <iframe
              src={blobUrl}
              className="w-full h-full"
              style={{ border: "none" }}
              title="Resume Document Preview"
            />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
