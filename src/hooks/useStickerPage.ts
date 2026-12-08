import { useCallback, useRef, useState } from 'react';
import { placeSticker } from '@/components/stickers/StickerCanvas';
import { DRAWER_HEIGHT } from '@/components/stickers/StickerDrawer';
import type { PlacedSticker } from '@/lib/types';

/**
 * Glue between a page's <StickerCanvas> and the <StickerDrawer>.
 * `save` persists the page's stickers wherever that page keeps them.
 */
export function useStickerPage(stickers: PlacedSticker[], save: (next: PlacedSticker[]) => void) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const onAdd = useCallback((stickerId: string, point?: { x: number; y: number }) => {
    if (!canvasRef.current) return;
    const placed = placeSticker(canvasRef.current, stickerId, point, DRAWER_HEIGHT);
    if (placed) save([...stickers, placed]);
  }, [stickers, save]);

  return { canvasRef, drawerOpen, setDrawerOpen, onAdd };
}
