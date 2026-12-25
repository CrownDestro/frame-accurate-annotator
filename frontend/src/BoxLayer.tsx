import { useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import type { Rect } from "./api";
import type { Box } from "./useBoxes";

const SMALLEST_BOX = 4;

type Point = { x: number; y: number };

// Drawing and resizing are the same action: one corner stays fixed and the other follows
// the pointer. key is null while a new box is being drawn.
type Drag =
  | { kind: "corner"; key: number | null; fixed: Point; rect: Rect }
  | { kind: "move"; key: number; start: Point; original: Rect; rect: Rect };

type Props = {
  width: number;
  height: number;
  boxes: Box[];
  selectedKey: number | null;
  colourOf: (label: string) => string;
  onSelect: (key: number | null) => void;
  onDraw: (rect: Rect) => void;
  onChange: (key: number, rect: Rect) => void;
};

function clamp(value: number, max: number) {
  return Math.min(Math.max(value, 0), max);
}

function rectBetween(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  };
}

// Each corner, paired with the opposite one that stays fixed when it is dragged.
function cornersOf({ x, y, w, h }: Rect) {
  const [left, top, right, bottom] = [x, y, x + w, y + h];
  return [
    { corner: { x: left, y: top }, opposite: { x: right, y: bottom } },
    { corner: { x: right, y: top }, opposite: { x: left, y: bottom } },
    { corner: { x: right, y: bottom }, opposite: { x: left, y: top } },
    { corner: { x: left, y: bottom }, opposite: { x: right, y: top } },
  ];
}

export default function BoxLayer(props: Props) {
  const { width, height, boxes, selectedKey, colourOf, onSelect, onDraw, onChange } = props;
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  // Handles and labels are sized for a 720-pixel-high picture, so they look the same on every clip.
  const unit = height / 720;
  const handleSize = 14 * unit;

  // Above the box, or below it if there is no room, so the label does not hide what is in the box.
  function labelTop({ y, h }: Rect) {
    const space = 32 * unit;
    if (y >= space) return y - space;
    return y + h + space <= height ? y + h + 6 * unit : y + 6 * unit;
  }

  // Screen position to whole video pixels, kept inside the picture.
  function videoPoint(event: PointerEvent): Point {
    const screenToVideo = svgRef.current!.getScreenCTM()!.inverse();
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(screenToVideo);
    return { x: clamp(Math.round(point.x), width), y: clamp(Math.round(point.y), height) };
  }

  function startDrag(event: PointerEvent, next: Drag) {
    if (event.button !== 0) return;
    event.stopPropagation();
    // Keeps the drag going when the pointer leaves the picture.
    svgRef.current!.setPointerCapture(event.pointerId);
    onSelect(next.key);
    setDrag(next);
  }

  function startDrawing(event: PointerEvent) {
    const fixed = videoPoint(event);
    startDrag(event, { kind: "corner", key: null, fixed, rect: rectBetween(fixed, fixed) });
  }

  function startMoving(event: PointerEvent, box: Box) {
    const { x, y, w, h } = box;
    const original = { x, y, w, h };
    const start = videoPoint(event);
    startDrag(event, { kind: "move", key: box.key, start, original, rect: original });
  }

  function continueDrag(event: PointerEvent) {
    if (!drag) return;
    const point = videoPoint(event);
    if (drag.kind === "corner") {
      setDrag({ ...drag, rect: rectBetween(drag.fixed, point) });
    } else {
      const { x, y, w, h } = drag.original;
      const moved = {
        x: clamp(x + point.x - drag.start.x, width - w),
        y: clamp(y + point.y - drag.start.y, height - h),
      };
      setDrag({ ...drag, rect: { ...moved, w, h } });
    }
  }

  function finishDrag() {
    if (!drag) return;
    const { key, rect } = drag;
    setDrag(null);
    // A tiny box is a stray click, not something to save.
    if (rect.w < SMALLEST_BOX || rect.h < SMALLEST_BOX) return;
    if (key === null) onDraw(rect);
    else if (drag.kind === "corner" || rect.x !== drag.original.x || rect.y !== drag.original.y) {
      onChange(key, rect);
    }
  }

  return (
    <svg
      ref={svgRef}
      className="box-layer"
      viewBox={`0 0 ${width} ${height}`}
      // Capture runs before the boxes get the event, so Shift draws even on top of a box.
      onPointerDownCapture={(event) => event.shiftKey && startDrawing(event)}
      onPointerDown={startDrawing}
      onPointerMove={continueDrag}
      onPointerUp={finishDrag}
      onPointerCancel={() => setDrag(null)}
    >
      {boxes.map((box) => {
        const rect = drag?.key === box.key ? drag.rect : box;
        const colour = colourOf(box.label);
        const isSelected = box.key === selectedKey;
        return (
          <g key={box.key} className={box.state === "failed" ? "box failed" : "box"}>
            <rect
              x={rect.x}
              y={rect.y}
              width={rect.w}
              height={rect.h}
              className={isSelected ? "selected" : ""}
              stroke={colour}
              onPointerDown={(event) => startMoving(event, box)}
            />
            {/* HTML inside the SVG, because an SVG background cannot fit itself to its text. */}
            <foreignObject x={rect.x} y={labelTop(rect)} width={1} height={1}>
              <span className="tag" style={{ "--c": colour, fontSize: 18 * unit } as CSSProperties}>
                {box.label}
              </span>
            </foreignObject>
            {isSelected &&
              cornersOf(rect).map(({ corner, opposite }, index) => (
                <rect
                  key={index}
                  className="handle"
                  x={corner.x - handleSize / 2}
                  y={corner.y - handleSize / 2}
                  width={handleSize}
                  height={handleSize}
                  onPointerDown={(event) =>
                    startDrag(event, { kind: "corner", key: box.key, fixed: opposite, rect })
                  }
                />
              ))}
          </g>
        );
      })}
      {drag?.key === null && (
        <rect className="new-box" x={drag.rect.x} y={drag.rect.y} width={drag.rect.w} height={drag.rect.h} />
      )}
    </svg>
  );
}
