import { useRef, useState } from "react";
import { Modal } from "../Modal/Modal";
import { Icon } from "../Icon/Icon";
import { Button } from "../Button/Button";

export function ImagePreview({
  variant = "default",
  title = variant === "stills" ? "剧照预览" : "图片预览",
  images,
  index,
  onIndexChange,
  onClose,
  open,
}: {
  variant?: "default" | "stills";
  title?: string;
  images: readonly { src: string; alt: string }[];
  index: number;
  onIndexChange: (index: number) => void;
  open: boolean;
  onClose: () => void;
}) {
  const stills = variant === "stills";
  const image = images[index];
  const [failed, setFailed] = useState<string>();
  const navigation = useRef<HTMLDivElement>(null);
  function move(offset: number) {
    const target = index + offset;
    if (!images[target]) return;
    // Disabling the focused arrow would send keyboard focus outside the modal.
    if (
      (target === 0 || target === images.length - 1) &&
      navigation.current?.contains(document.activeElement)
    )
      navigation.current
        .closest<HTMLElement>('[role="dialog"]')
        ?.focus({ preventScroll: true });
    onIndexChange(target);
  }
  const showArrows = !stills || images.length > 1;
  const controls = (
    <div ref={navigation} className="glass-image-navigation">
      {showArrows && (
        <Button
          size={stills ? "lg" : "md"}
          tooltip=""
          aria-label="上一张"
          icon={<Icon name="chevronLeft" size={18} />}
          disabled={index <= 0}
          onClick={() => move(-1)}
        />
      )}
      <span aria-live="polite">
        {stills && "剧照 "}
        {index + 1} / {images.length}
      </span>
      {showArrows && (
        <Button
          size={stills ? "lg" : "md"}
          tooltip=""
          aria-label="下一张"
          icon={<Icon name="chevronRight" size={18} />}
          disabled={index >= images.length - 1}
          onClick={() => move(1)}
        />
      )}
      {!stills && <Button onClick={onClose}>关闭预览</Button>}
    </div>
  );
  return (
    <Modal
      open={open && !!image}
      title={title}
      className={stills ? "glass-dialog-stills" : undefined}
      width={stills ? 920 : 860}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
          return;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        move(event.key === "ArrowLeft" ? -1 : 1);
      }}
      footer={stills ? undefined : controls}
    >
      {stills && controls}
      {image &&
        (image.src === failed ? (
          <div role="status">{image.alt} · 暂无图片</div>
        ) : (
          <img
            key={image.src}
            className="glass-image-preview"
            src={image.src}
            alt={image.alt}
            onError={() => setFailed(image.src)}
          />
        ))}
    </Modal>
  );
}
