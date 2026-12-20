import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { GripVertical } from 'lucide-react';

interface SortableCardListProps<T extends { id: number; label: string }> {
  items: T[];
  gapPx?: number;
  onReorder: (orderedIds: number[]) => void;
  renderItem: (item: T, index: number, isDragging: boolean) => ReactNode;
}

interface DragSnapshot {
  id: number;
  startIndex: number;
  startY: number;
  draggedHeight: number;
  gapPx: number;
  pointerId: number;
  rects: { top: number; height: number; midY: number }[];
}

export function SortableCardList<T extends { id: number; label: string }>({
  items,
  gapPx = 12,
  onReorder,
  renderItem
}: SortableCardListProps<T>) {
  const rowRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const dragRef = useRef<DragSnapshot | null>(null);
  const [dragState, setDragState] = useState<{
    id: number;
    startIndex: number;
    targetIndex: number;
    dy: number;
    shiftAmount: number;
  } | null>(null);

  const computeTargetIndex = (snapshot: DragSnapshot, clientY: number) => {
    let target = snapshot.startIndex;
    if (clientY >= snapshot.startY) {
      for (let i = snapshot.startIndex + 1; i < snapshot.rects.length; i += 1) {
        if (clientY > snapshot.rects[i].midY) {
          target = i;
        }
      }
    } else {
      for (let i = snapshot.startIndex - 1; i >= 0; i -= 1) {
        if (clientY < snapshot.rects[i].midY) {
          target = i;
        }
      }
    }
    return target;
  };

  const handlePointerDown = (itemId: number, startIndex: number, e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || items.length < 2) return;
    e.preventDefault();

    const rects = items.map((item) => {
      const el = rowRefs.current.get(item.id);
      const rect = el ? el.getBoundingClientRect() : { top: 0, height: 0 };
      return { top: rect.top, height: rect.height, midY: rect.top + rect.height / 2 };
    });

    const draggedHeight = rects[startIndex]?.height || 0;
    let measuredGap = gapPx;
    if (rects.length > 1) {
      if (startIndex < rects.length - 1) {
        measuredGap = Math.max(0, rects[startIndex + 1].top - (rects[startIndex].top + rects[startIndex].height));
      } else {
        measuredGap = Math.max(0, rects[startIndex].top - (rects[startIndex - 1].top + rects[startIndex - 1].height));
      }
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      id: itemId,
      startIndex,
      startY: e.clientY,
      draggedHeight,
      gapPx: measuredGap,
      pointerId: e.pointerId,
      rects
    };
    setDragState({
      id: itemId,
      startIndex,
      targetIndex: startIndex,
      dy: 0,
      shiftAmount: draggedHeight + measuredGap
    });
  };

  const handlePointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const snap = dragRef.current;
    if (!snap || e.pointerId !== snap.pointerId) return;
    e.preventDefault();
    const dy = e.clientY - snap.startY;
    const targetIndex = computeTargetIndex(snap, e.clientY);
    setDragState({
      id: snap.id,
      startIndex: snap.startIndex,
      targetIndex,
      dy,
      shiftAmount: snap.draggedHeight + snap.gapPx
    });
  };

  const finishDrag = (e: PointerEvent<HTMLButtonElement>, cancelled = false) => {
    const snap = dragRef.current;
    if (!snap || e.pointerId !== snap.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // pointer capture may already be released
    }

    const finalTarget = cancelled ? snap.startIndex : computeTargetIndex(snap, e.clientY);
    dragRef.current = null;
    setDragState(null);

    if (!cancelled && finalTarget !== snap.startIndex) {
      const next = [...items];
      const [moved] = next.splice(snap.startIndex, 1);
      next.splice(finalTarget, 0, moved);
      onReorder(next.map((item) => item.id));
    }
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    const nextIdx = e.key === 'ArrowUp' ? index - 1 : index + 1;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    e.preventDefault();
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(nextIdx, 0, moved);
    onReorder(next.map((item) => item.id));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: `${gapPx}px` }}>
      {items.map((item, idx) => {
        const isDragging = dragState?.id === item.id;
        let transform = 'translate3d(0, 0, 0)';
        if (dragState) {
          if (isDragging) {
            transform = `translate3d(0, ${dragState.dy}px, 0) scale(1.012)`;
          } else if (dragState.startIndex < dragState.targetIndex && idx > dragState.startIndex && idx <= dragState.targetIndex) {
            transform = `translate3d(0, -${dragState.shiftAmount}px, 0)`;
          } else if (dragState.startIndex > dragState.targetIndex && idx >= dragState.targetIndex && idx < dragState.startIndex) {
            transform = `translate3d(0, ${dragState.shiftAmount}px, 0)`;
          }
        }

        return (
          <div
            key={item.id}
            ref={(el) => {
              if (el) rowRefs.current.set(item.id, el);
              else rowRefs.current.delete(item.id);
            }}
            className={`group flex items-stretch gap-1 ${isDragging ? 'relative z-20' : 'relative z-0'}`}
            style={{
              transform,
              transition: isDragging
                ? 'box-shadow 140ms ease, opacity 140ms ease'
                : dragState
                  ? 'transform 170ms cubic-bezier(0.2, 0.8, 0.2, 1)'
                  : 'none'
            }}
          >
            <button
              type="button"
              onPointerDown={(e) => handlePointerDown(item.id, idx, e)}
              onPointerMove={handlePointerMove}
              onPointerUp={(e) => finishDrag(e, false)}
              onPointerCancel={(e) => finishDrag(e, true)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              className={`-ml-1 flex w-6 shrink-0 cursor-grab items-center justify-center rounded-lg transition active:cursor-grabbing ${
                isDragging ? 'opacity-100' : 'opacity-45 hover:opacity-100 focus:opacity-100'
              }`}
              style={{
                touchAction: 'none',
                color: isDragging ? 'var(--accent)' : 'var(--text-muted)',
                backgroundColor: isDragging ? 'var(--accent-soft)' : 'transparent'
              }}
              aria-label={`Drag to reorder ${item.label}`}
              title="Drag to reorder (or use arrow keys)"
            >
              <GripVertical className="h-4 w-4" />
            </button>
            <div
              className="min-w-0 flex-1 rounded-2xl transition-shadow"
              style={{
                boxShadow: isDragging ? '0 14px 36px -12px rgba(0, 0, 0, 0.35), 0 0 0 1.5px var(--accent)' : undefined
              }}
            >
              {renderItem(item, idx, isDragging)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
