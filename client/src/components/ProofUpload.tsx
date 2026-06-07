import { useRef, useState, useCallback } from "react";
import { Camera, X, Upload } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const PROOF_LABELS: Record<ProofUploadProps["questProofType"], string> = {
  photo: "photo",
  checkin: "check-in photo",
  video: "video",
  group_photo: "group photo",
};

export interface ProofUploadProps {
  onImageSelected: (file: File, previewUrl: string, imageDataUrl: string) => void;
  questProofType: "photo" | "checkin" | "video" | "group_photo";
  onImageRemoved?: () => void;
}

export default function ProofUpload({
  onImageSelected,
  questProofType,
  onImageRemoved,
}: ProofUploadProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const proofLabel = PROOF_LABELS[questProofType];
  const acceptAttr = ACCEPTED_TYPES.join(",");

  const validateAndSelect = useCallback(
    (file: File) => {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        toast.error("Please upload a JPEG, PNG, or WebP image");
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        toast.error("Image must be under 10MB");
        return;
      }
      if (previewUrl?.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
      const url = URL.createObjectURL(file);
      const reader = new FileReader();
      reader.onload = () => {
        const imageDataUrl = reader.result;
        if (typeof imageDataUrl !== "string") {
          URL.revokeObjectURL(url);
          toast.error("Could not read image");
          return;
        }
        setPreviewUrl(url);
        onImageSelected(file, url, imageDataUrl);
      };
      reader.onerror = () => {
        URL.revokeObjectURL(url);
        toast.error("Could not read image");
      };
      reader.readAsDataURL(file);
    },
    [onImageSelected, previewUrl]
  );

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) validateAndSelect(file);
    e.target.value = "";
  };

  const handleRemove = () => {
    if (previewUrl?.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    onImageRemoved?.();
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) validateAndSelect(file);
  };

  return (
    <div className="space-y-2">
      <input
        ref={cameraInputRef}
        type="file"
        accept={acceptAttr}
        capture="environment"
        className="hidden"
        onChange={handleInputChange}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept={acceptAttr}
        className="hidden"
        onChange={handleInputChange}
      />

      <p className="text-xs text-muted-foreground">
        This quest requires a <span className="font-medium text-foreground">{proofLabel}</span>
      </p>

      <AnimatePresence mode="wait">
        {!previewUrl ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`rounded-xl border-2 border-dashed p-5 transition-colors ${
              isDragging
                ? "border-[var(--qm-green)] bg-[var(--qm-green-light)]/50"
                : "border-[var(--qm-green)]/30 bg-[var(--qm-green-light)]/10"
            }`}
          >
            <motion.div
              animate={{ scale: [1, 1.01, 1] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
              className="text-center"
            >
              <div className="w-12 h-12 rounded-full bg-[var(--qm-green-light)] flex items-center justify-center mx-auto mb-3">
                <Upload size={22} className="text-[var(--qm-green)]" />
              </div>
              <p className="text-sm font-medium mb-1">Upload your proof</p>
              <p className="text-[10px] text-muted-foreground mb-4">
                Drag & drop or use the buttons below · Max 10MB
              </p>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-white border border-[var(--qm-green)]/25 hover:bg-[var(--qm-green-light)]/40 transition-spring active:scale-[0.97]"
                >
                  <span className="text-base">📷</span>
                  <span className="text-xs font-medium">Camera</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-white border border-border hover:bg-muted/40 transition-spring active:scale-[0.97]"
                >
                  <span className="text-base">🖼️</span>
                  <span className="text-xs font-medium">Gallery</span>
                </button>
              </div>

              <p className="text-[10px] text-muted-foreground mt-3">JPEG, PNG, or WebP</p>
            </motion.div>
          </motion.div>
        ) : (
          <motion.div
            key="preview"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            className="rounded-xl border-2 border-[var(--qm-green)] p-3 bg-[var(--qm-green-light)]/10"
          >
            <div className="relative rounded-xl overflow-hidden">
              <img
                src={previewUrl}
                alt="Proof preview"
                className="w-full h-48 object-cover rounded-lg"
              />
              <button
                type="button"
                onClick={handleRemove}
                className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center text-white active:scale-[0.95] transition-spring"
                aria-label="Remove image"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex items-center gap-2 mt-2.5 text-[10px] text-[var(--qm-green)]">
              <Camera size={12} />
              <span>Image ready for review</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
