import { useState, type DragEvent } from "react";

/**
 * 轻量 HTML5 拖拽排序。调用方保留键盘/按钮排序作为可访问性补充。
 * 返回的属性直接展开到被排序的元素上。
 */
export function useSortable({
  onReorder,
}: {
  onReorder: (from: number, to: number) => void;
}) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  function reset() {
    setDragIndex(null);
    setOverIndex(null);
  }

  function getItemProps(index: number) {
    return {
      draggable: true,
      "data-dragging": dragIndex === index || undefined,
      "data-drop": (overIndex === index && dragIndex !== index) || undefined,
      onDragStart(event: DragEvent<HTMLElement>) {
        setDragIndex(index);
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", String(index));
        }
      },
      onDragOver(event: DragEvent<HTMLElement>) {
        if (dragIndex === null) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
        setOverIndex(index);
      },
      onDragLeave() {
        setOverIndex((current) => (current === index ? null : current));
      },
      onDrop(event: DragEvent<HTMLElement>) {
        event.preventDefault();
        if (dragIndex !== null && dragIndex !== index) {
          onReorder(dragIndex, index);
        }
        reset();
      },
      onDragEnd: reset,
    };
  }

  return { dragIndex, overIndex, getItemProps };
}
