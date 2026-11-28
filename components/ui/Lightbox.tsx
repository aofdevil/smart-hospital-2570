'use client';
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut, Download } from 'lucide-react';

export interface LightboxImage { src: string; title?: string; caption?: string }

/** ดูรูปขยายเต็มจอ — ปุ่มลูกศร/คีย์บอร์ด ←→ Esc, ซูมเข้า-ออก */
export function Lightbox({ images, index, onClose, onIndex }: { images: LightboxImage[]; index: number; onClose: () => void; onIndex: (i: number) => void }) {
  const [zoom, setZoom] = useState(1);
  const img = images[index];
  useEffect(() => setZoom(1), [index]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onIndex((index + 1) % images.length);
      if (e.key === 'ArrowLeft') onIndex((index - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [index, images.length, onClose, onIndex]);
  if (!img || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col bg-black/90 text-white" onClick={onClose}>
      <div className="flex items-center gap-3 px-4 py-3" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0">
          <div className="truncate font-medium">{img.title}</div>
          <div className="text-xs text-white/60">{index + 1} / {images.length}</div>
        </div>
        <div className="ml-auto flex gap-1">
          <button className="rounded-lg p-2 hover:bg-white/10" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}><ZoomOut size={20} /></button>
          <button className="rounded-lg p-2 hover:bg-white/10" onClick={() => setZoom((z) => Math.min(4, z + 0.25))}><ZoomIn size={20} /></button>
          <a className="rounded-lg p-2 hover:bg-white/10" href={img.src} download><Download size={20} /></a>
          <button className="rounded-lg p-2 hover:bg-white/10" onClick={onClose}><X size={22} /></button>
        </div>
      </div>
      <div className="relative flex flex-1 items-center justify-center overflow-auto">
        {images.length > 1 && (
          <button className="absolute left-3 z-10 rounded-full bg-white/10 p-3 hover:bg-white/20" onClick={(e) => { e.stopPropagation(); onIndex((index - 1 + images.length) % images.length); }}>
            <ChevronLeft size={26} />
          </button>
        )}
        <img src={img.src} alt={img.title} onClick={(e) => e.stopPropagation()} className="max-h-[80vh] max-w-[90vw] object-contain transition-transform" style={{ transform: `scale(${zoom})` }} />
        {images.length > 1 && (
          <button className="absolute right-3 z-10 rounded-full bg-white/10 p-3 hover:bg-white/20" onClick={(e) => { e.stopPropagation(); onIndex((index + 1) % images.length); }}>
            <ChevronRight size={26} />
          </button>
        )}
      </div>
      {img.caption && <div className="px-6 py-4 text-center text-sm text-white/85" onClick={(e) => e.stopPropagation()}>{img.caption}</div>}
    </div>,
    document.body,
  );
}
