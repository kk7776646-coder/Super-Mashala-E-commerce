import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Upload, ZoomIn, ZoomOut, RotateCw, RefreshCw, Image as ImageIcon, Move } from 'lucide-react';

const EXPORT_SIZE = 600;
const JPEG_QUALITY = 0.84;

/**
 * Shared canvas draw routine so the interactive preview and saved JPEG Data URL match pixel-for-pixel.
 */
function drawFramedImage(canvas, imgEl, zoom, offset, rotation, fitMode) {
  if (!canvas || !imgEl) return false;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  ctx.fillStyle = '#FAF5EB';
  ctx.fillRect(0, 0, EXPORT_SIZE, EXPORT_SIZE);

  const isQuarterTurn = rotation % 180 !== 0;
  const natW = isQuarterTurn ? imgEl.naturalHeight : imgEl.naturalWidth;
  const natH = isQuarterTurn ? imgEl.naturalWidth : imgEl.naturalHeight;
  if (!natW || !natH) return false;

  const baseScale =
    fitMode === 'cover'
      ? Math.max(EXPORT_SIZE / natW, EXPORT_SIZE / natH)
      : Math.min(EXPORT_SIZE / natW, EXPORT_SIZE / natH);

  ctx.save();
  ctx.translate(EXPORT_SIZE / 2 + offset.x, EXPORT_SIZE / 2 + offset.y);
  ctx.rotate((rotation * Math.PI) / 180);
  const drawScale = baseScale * zoom;
  ctx.scale(drawScale, drawScale);
  ctx.drawImage(imgEl, -imgEl.naturalWidth / 2, -imgEl.naturalHeight / 2);
  ctx.restore();
  return true;
}

/**
 * Interactive adjustable product photo uploader.
 * Supports device upload/drag-drop, pan, zoom, 90-deg rotation, and fit/fill framing,
 * exporting a compressed square Data URL without exposing file paths or URLs in the UI.
 */
export const ProductImageUploader = ({ value, onChange }) => {
  const fileInputRef = useRef(null);
  const previewBoxRef = useRef(null);
  const canvasRef = useRef(null);
  const dragStartRef = useRef(null);

  const [sourceImage, setSourceImage] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);
  const [fitMode, setFitMode] = useState('contain'); // 'contain' | 'cover'
  const [isEditingFrame, setIsEditingFrame] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const loadImageElement = useCallback((src) => {
    return new Promise((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not load selected image file.'));
      img.src = src;
    });
  }, []);

  const exportFromOffscreen = useCallback(
    (imgEl, nextZoom, nextOffset, nextRotation, nextFitMode) => {
      try {
        const offscreen = document.createElement('canvas');
        offscreen.width = EXPORT_SIZE;
        offscreen.height = EXPORT_SIZE;
        if (!drawFramedImage(offscreen, imgEl, nextZoom, nextOffset, nextRotation, nextFitMode)) return;
        onChange(offscreen.toDataURL('image/jpeg', JPEG_QUALITY));
      } catch (err) {
        console.error('Image export failed:', err);
        setUploadError('Could not process this image. Please upload a JPG, PNG, or WebP photo.');
      }
    },
    [onChange]
  );

  // Draw live 60FPS preview onto visible canvas and debounce saving Data URL to parent form state
  useEffect(() => {
    if (!isEditingFrame || !sourceImage) return;
    if (canvasRef.current) {
      drawFramedImage(canvasRef.current, sourceImage, zoom, offset, rotation, fitMode);
    }
    const timer = setTimeout(() => {
      if (canvasRef.current) {
        try {
          onChange(canvasRef.current.toDataURL('image/jpeg', JPEG_QUALITY));
        } catch (err) {
          console.error('Canvas export error:', err);
        }
      } else {
        exportFromOffscreen(sourceImage, zoom, offset, rotation, fitMode);
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [isEditingFrame, sourceImage, zoom, offset, rotation, fitMode, onChange, exportFromOffscreen]);

  const handleFile = useCallback(
    (file) => {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        setUploadError('Please select a valid image file (JPG, PNG, or WebP).');
        return;
      }
      setUploadError('');

      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const imgEl = await loadImageElement(String(reader.result || ''));
          setSourceImage(imgEl);
          setZoom(1);
          setOffset({ x: 0, y: 0 });
          setRotation(0);
          setFitMode('contain');
          setIsEditingFrame(true);
          exportFromOffscreen(imgEl, 1, { x: 0, y: 0 }, 0, 'contain');
        } catch (err) {
          setUploadError(err.message || 'Unable to read image.');
        }
      };
      reader.onerror = () => setUploadError('Failed to read selected file.');
      reader.readAsDataURL(file);
    },
    [loadImageElement, exportFromOffscreen]
  );

  const enableAdjustmentOnCurrent = async () => {
    if (sourceImage) {
      setIsEditingFrame(true);
      return;
    }
    if (!value) return;
    try {
      setUploadError('');
      const imgEl = await loadImageElement(value);
      setSourceImage(imgEl);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setRotation(0);
      setFitMode('contain');
      setIsEditingFrame(true);
    } catch {
      setUploadError('Upload a new image to adjust framing.');
    }
  };

  // Map screen drag pixels directly into the 600x600 canvas coordinate space
  const handlePointerDown = (e) => {
    if (!isEditingFrame) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const boxWidth = previewBoxRef.current?.clientWidth || 230;
    setIsDragging(true);
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
      scaleFactor: EXPORT_SIZE / boxWidth,
    };
  };

  const handlePointerMove = (e) => {
    if (!isDragging || !dragStartRef.current) return;
    const { startX, startY, origX, origY, scaleFactor } = dragStartRef.current;
    const dx = (e.clientX - startX) * scaleFactor;
    const dy = (e.clientY - startY) * scaleFactor;
    const maxPan = EXPORT_SIZE * 0.75;
    setOffset({
      x: Math.max(-maxPan, Math.min(maxPan, origX + dx)),
      y: Math.max(-maxPan, Math.min(maxPan, origY + dy)),
    });
  };

  const handlePointerUp = (e) => {
    if (!isDragging) return;
    setIsDragging(false);
    dragStartRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer?.files?.[0];
    if (droppedFile) handleFile(droppedFile);
  };

  const resetAdjustments = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setRotation(0);
    setFitMode('contain');
  };

  const hasImage = Boolean(value && value !== '/assets/icons/spice-icon.svg');

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <label className="block text-gray-700 font-bold">Product Photograph</label>
        <div className="flex items-center gap-2">
          {hasImage && !isEditingFrame && (
            <button
              type="button"
              onClick={enableAdjustmentOnCurrent}
              className="px-2.5 py-1 rounded-lg border border-gray-200 text-[11px] font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer"
            >
              Adjust Photo
            </button>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-brand-primary text-white text-[11px] font-bold hover:bg-brand-primary-light cursor-pointer shadow-xs"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{hasImage ? 'Change Photo' : 'Upload Photo'}</span>
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) handleFile(picked);
          e.target.value = '';
        }}
      />

      {/* Interactive Preview / Drop Area */}
      <div
        ref={previewBoxRef}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={() => {
          if (!isEditingFrame && !hasImage) {
            fileInputRef.current?.click();
          }
        }}
        className={`relative mx-auto w-full max-w-[230px] aspect-square rounded-2xl overflow-hidden border-2 transition-colors flex items-center justify-center bg-[#FAF5EB] ${
          isEditingFrame
            ? 'border-brand-primary cursor-grab active:cursor-grabbing touch-none select-none'
            : 'border-dashed border-gray-300 cursor-pointer hover:border-brand-primary/60'
        }`}
      >
        {isEditingFrame && sourceImage ? (
          <canvas
            ref={canvasRef}
            width={EXPORT_SIZE}
            height={EXPORT_SIZE}
            className="w-full h-full block pointer-events-none"
          />
        ) : value ? (
          <img
            src={value}
            alt="Product preview"
            className="w-full h-full object-contain p-2 pointer-events-none"
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = '/assets/icons/spice-icon.svg';
            }}
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-center p-4 space-y-2 text-gray-500">
            <div className="w-11 h-11 rounded-full bg-white border border-gray-200 flex items-center justify-center shadow-xs">
              <ImageIcon className="w-5 h-5 text-brand-primary" />
            </div>
            <p className="text-xs font-bold text-gray-800">Upload Product Image</p>
            <p className="text-[11px] text-gray-500">Tap to choose photo or drag &amp; drop here</p>
          </div>
        )}

        {isEditingFrame && sourceImage && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-medium flex items-center gap-1 pointer-events-none whitespace-nowrap">
            <Move className="w-3 h-3" />
            <span>Drag to reposition</span>
          </div>
        )}
      </div>

      {/* Adjustable Image Controls */}
      {isEditingFrame && sourceImage && (
        <div className="bg-stone-50 border border-gray-200 rounded-xl p-3 space-y-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
              className="p-1.5 rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-100 cursor-pointer"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min="0.5"
              max="3"
              step="0.05"
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="flex-1 accent-brand-primary cursor-pointer"
              aria-label="Zoom product image"
            />
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.1).toFixed(2))))}
              className="p-1.5 rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-100 cursor-pointer"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono font-bold text-gray-600 w-10 text-right">
              {Math.round(zoom * 100)}%
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-gray-200/80">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFitMode((m) => (m === 'contain' ? 'cover' : 'contain'))}
                className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                {fitMode === 'contain' ? 'Fill Square' : 'Fit Full'}
              </button>
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                <RotateCw className="w-3 h-3" />
                <span>Rotate</span>
              </button>
              <button
                type="button"
                onClick={resetAdjustments}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsEditingFrame(false)}
              className="px-3 py-1 rounded-lg bg-gray-900 text-white text-[11px] font-bold hover:bg-gray-800 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {uploadError && (
        <p className="text-[11px] font-semibold text-red-600">{uploadError}</p>
      )}
    </div>
  );
};
