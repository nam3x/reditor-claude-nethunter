import React from 'react';
import { AbsoluteFill, Img, staticFile, useVideoConfig } from 'remotion';

export type WatermarkCfg = { file?: string; text?: string; pos?: string; width?: number; opacity?: number; margin?: number };

/** Watermark/logo konstan. pos: top | bottom | top-left | top-right | bottom-left | bottom-right; width = fraksi lebar video. */
export const Watermark: React.FC<{ cfg: WatermarkCfg }> = ({ cfg }) => {
  const { width, height } = useVideoConfig();
  const pos = cfg.pos ?? 'top';
  const w = (cfg.width ?? 0.16) * width;
  const m = (cfg.margin ?? 0.045) * height;
  const style: React.CSSProperties = { position: 'absolute', width: w, opacity: cfg.opacity ?? 0.92 };
  if (pos.startsWith('top')) style.top = m; else style.bottom = m * 2.6; // bawah: hindari UI Shorts/Reels
  if (pos.endsWith('left')) style.left = m * 0.6;
  else if (pos.endsWith('right')) style.right = m * 0.6;
  else style.left = (width - w) / 2;
  if (cfg.text) {
    // watermark teks (mis. "cetakinds"), kanan bawah di atas area progress bar YouTube
    return (
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <div style={{ ...style, width: 'auto', bottom: m * 0.9, fontFamily: 'Inter, sans-serif', fontWeight: 800, fontSize: Math.round(height * 0.03),
          color: '#FFFFFF', letterSpacing: 1, textShadow: '0 2px 8px rgba(0,0,0,0.5)' }}>{cfg.text}</div>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <Img src={staticFile(cfg.file ?? '')} style={{ ...style, filter: 'drop-shadow(0 2px 6px rgba(0,0,0,.25))' }} />
    </AbsoluteFill>
  );
};
