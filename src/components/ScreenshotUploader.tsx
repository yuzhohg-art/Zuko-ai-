import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Loader2,
  Plus,
  X,
} from 'lucide-react';
import { compressImageFile } from '../lib/api';
import { getCopy } from '../lib/i18n';
import {
  PLATFORMS,
  type MessagingPlatform,
  type UiLanguage,
  type UploadedScreenshot,
} from '../types/zuko';

interface ScreenshotUploaderProps {
  screenshots: UploadedScreenshot[];
  onChange: (next: UploadedScreenshot[]) => void;
  platform: MessagingPlatform;
  onPlatformChange: (p: MessagingPlatform) => void;
  uiLanguage: UiLanguage;
  maxFiles?: number;
  showPlatformSelector?: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function ScreenshotUploader({
  screenshots,
  onChange,
  platform,
  onPlatformChange,
  uiLanguage,
  maxFiles = 5,
  showPlatformSelector = true,
}: ScreenshotUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [processingCount, setProcessingCount] = useState(0);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const t = getCopy(uiLanguage);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    const remaining = maxFiles - screenshots.length;
    if (remaining <= 0) {
      setUploadError(
        uiLanguage === 'so'
          ? `Ugu badnaan ${maxFiles} sawir ayaa mar la soo gelin karaa.`
          : `You can upload up to ${maxFiles} screenshots per analysis.`
      );
      return;
    }

    const files = Array.from(fileList).slice(0, remaining);
    setProcessingCount(files.length);
    try {
      const additions: UploadedScreenshot[] = [];
      for (const file of files) {
        if (file.size > 15 * 1024 * 1024) {
          throw new Error(`"${file.name}" is larger than 15 MB.`);
        }
        const compressed = await compressImageFile(file);
        additions.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          mimeType: compressed.mimeType,
          base64Data: compressed.base64Data,
          previewUrl: compressed.previewUrl,
          sizeBytes: compressed.sizeBytes,
        });
      }
      onChange([...screenshots, ...additions]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to process image.');
    } finally {
      setProcessingCount(0);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    void handleFiles(e.dataTransfer.files);
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    void handleFiles(e.target.files);
  };

  const removeShot = (id: string) => {
    setRemovingId(id);
    window.setTimeout(() => {
      onChange(screenshots.filter((s) => s.id !== id));
      setRemovingId(null);
      setUploadError(null);
    }, 160);
  };

  const moveShot = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= screenshots.length) return;
    const copy = [...screenshots];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onChange(copy);
  };

  const processing = processingCount > 0;

  return (
    <div className="space-y-4">
      {showPlatformSelector && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.045] dark:bg-white/[0.05] overflow-x-auto max-w-full">
            {PLATFORMS.map((item) => {
              const active = platform === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPlatformChange(item.id)}
                  className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#0B0B10] text-[#141417] dark:text-[#F6F3EC] shadow-xs'
                      : 'text-[#64636A] dark:text-[#9A99A1] hover:text-[#141417] dark:hover:text-[#F6F3EC]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          {screenshots.length > 0 && (
            <p className="text-xs text-[#64636A] dark:text-[#A39F97] tabular-nums">
              {screenshots.length} / {maxFiles} {uiLanguage === 'so' ? 'sawir' : 'images'}
            </p>
          )}
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        onChange={onFileChange}
        className="hidden"
        aria-label="Upload chat screenshots"
      />

      {screenshots.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`group relative overflow-hidden rounded-2xl border border-dashed px-6 py-10 text-center cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7B472] ${
            dragging
              ? 'border-[#D7B472] bg-[#D7B472]/10 scale-[1.005]'
              : 'border-black/15 dark:border-white/15 bg-black/[0.02] dark:bg-white/[0.025] hover:border-[#D7B472]/60'
          }`}
        >
          <div className="relative mx-auto w-14 h-14 rounded-2xl bg-white/85 dark:bg-[#14141D] border border-[#D7B472]/35 flex items-center justify-center mb-4 animate-zuko-float-soft overflow-hidden">
            <div
              className="absolute inset-x-1 h-[2px] animate-zuko-scanline"
              style={{
                background: 'linear-gradient(90deg, transparent, #F0CE91, transparent)',
              }}
              aria-hidden="true"
            />
            {processing ? (
              <Loader2 className="relative z-10 w-5 h-5 text-[#9E6828] dark:text-[#F0CE91] animate-spin" />
            ) : (
              <ImagePlus className="relative z-10 w-6 h-6 text-[#9E6828] dark:text-[#F0CE91]" />
            )}
          </div>
          <p className="font-display text-sm sm:text-base font-medium text-[#141417] dark:text-[#F6F3EC]">
            {processing
              ? uiLanguage === 'so'
                ? `${processingCount} sawir waa la diyaarinayaa...`
                : `Optimizing ${processingCount} image${processingCount > 1 ? 's' : ''}...`
              : t.uploadTitle}
          </p>
          <p className="text-xs text-[#64636A] dark:text-[#9A99A1] mt-1.5">{t.uploadHint}</p>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 rounded-2xl p-2 -m-2 transition-colors ${
            dragging ? 'bg-[#D7B472]/10' : ''
          }`}
        >
          {screenshots.map((shot, idx) => {
            const isRemoving = removingId === shot.id;
            return (
              <div
                key={shot.id}
                className={`group relative rounded-xl overflow-hidden bg-white/80 dark:bg-[#12121A] border border-black/[0.08] dark:border-white/[0.1] transition-all duration-150 ${
                  isRemoving ? 'opacity-0 scale-90' : 'animate-pop-in opacity-100 scale-100'
                }`}
              >
                <div className="aspect-[3/4] w-full overflow-hidden bg-black/5 dark:bg-black/40">
                  <img
                    src={shot.previewUrl}
                    alt={`Screenshot ${idx + 1}: ${shot.name}`}
                    className="w-full h-full object-cover"
                  />
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeShot(shot.id);
                  }}
                  aria-label={`Remove screenshot ${idx + 1}`}
                  className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-black/75 backdrop-blur-xs text-white flex items-center justify-center hover:bg-black active:scale-95 transition-all cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <div className="flex items-center justify-between px-2.5 py-2 text-[11px] text-[#64636A] dark:text-[#A39F97] border-t border-black/[0.07] dark:border-white/[0.07]">
                  <span className="font-mono tabular-nums">
                    #{idx + 1} · {formatBytes(shot.sizeBytes)}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveShot(idx, -1);
                        }}
                        className="w-6 h-6 rounded flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                        aria-label="Move earlier"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {idx < screenshots.length - 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveShot(idx, 1);
                        }}
                        className="w-6 h-6 rounded flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                        aria-label="Move later"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {screenshots.length < maxFiles && (
            <button
              type="button"
              disabled={processing}
              onClick={() => inputRef.current?.click()}
              className="aspect-[3/4] min-h-[140px] rounded-xl border border-dashed border-black/15 dark:border-white/15 bg-black/[0.02] dark:bg-white/[0.025] hover:border-[#D7B472]/60 flex flex-col items-center justify-center gap-2 text-xs font-medium text-[#5E5D58] dark:text-[#A39F97] hover:text-[#141417] dark:hover:text-[#F6F3EC] active:scale-[0.98] transition-all cursor-pointer"
            >
              {processing ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#9E6828] dark:text-[#F0CE91]" />
              ) : (
                <Plus className="w-5 h-5 text-[#9E6828] dark:text-[#F0CE91]" />
              )}
              <span>{uiLanguage === 'so' ? 'Ku dar sawir' : 'Add more'}</span>
            </button>
          )}
        </div>
      )}

      {uploadError && (
        <div className="flex items-start gap-2 text-xs text-red-600 dark:text-red-400">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{uploadError}</span>
        </div>
      )}
    </div>
  );
}
