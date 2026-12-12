export type FloatingAlign = "start" | "center" | "end";

export interface FloatingPositionInput {
  triggerRect: Pick<DOMRect, "top" | "bottom" | "left" | "right" | "width">;
  contentWidth: number;
  contentHeight: number;
  align?: FloatingAlign;
  sideOffset?: number;
  viewportPadding?: number;
  maxHeight?: number;
}

export interface FloatingPositionResult {
  top: number;
  left: number;
  maxHeight: number;
  placement: "top" | "bottom";
}

export function computeFloatingPosition({
  triggerRect,
  contentWidth,
  contentHeight,
  align = "start",
  sideOffset = 4,
  viewportPadding = 8,
  maxHeight = 288,
}: FloatingPositionInput): FloatingPositionResult {
  const winW = typeof window !== "undefined" ? window.innerWidth : 1280;
  const winH = typeof window !== "undefined" ? window.innerHeight : 800;

  const spaceBelow = winH - triggerRect.bottom - sideOffset - viewportPadding;
  const spaceAbove = triggerRect.top - sideOffset - viewportPadding;

  const placeBelow = contentHeight <= spaceBelow || spaceBelow >= spaceAbove;
  const availableSpace = Math.max(0, placeBelow ? spaceBelow : spaceAbove);
  const resolvedMaxHeight = Math.max(120, Math.min(maxHeight, availableSpace));
  const clampedContentHeight = Math.min(contentHeight, resolvedMaxHeight);

  let top = placeBelow
    ? triggerRect.bottom + sideOffset
    : triggerRect.top - sideOffset - clampedContentHeight;

  top = Math.max(
    viewportPadding,
    Math.min(top, Math.max(viewportPadding, winH - clampedContentHeight - viewportPadding)),
  );

  let left = triggerRect.left;
  if (align === "end") {
    left = triggerRect.right - contentWidth;
  } else if (align === "center") {
    left = triggerRect.left + triggerRect.width / 2 - contentWidth / 2;
  }

  const maxLeft = Math.max(viewportPadding, winW - contentWidth - viewportPadding);
  left = Math.max(viewportPadding, Math.min(left, maxLeft));

  return {
    top,
    left,
    maxHeight: resolvedMaxHeight,
    placement: placeBelow ? "bottom" : "top",
  };
}
