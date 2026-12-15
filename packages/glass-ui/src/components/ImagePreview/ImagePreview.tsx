import { Modal } from "../Modal/Modal";
import { Icon } from "../Icon/Icon";
import { Button } from "../Button/Button";

export function ImagePreview({
  title = "图片预览",
  images,
  index,
  onIndexChange,
  onClose,
  open,
}: {
  title?: string;
  images: readonly { src: string; alt: string }[];
  index: number;
  onIndexChange: (index: number) => void;
  open: boolean;
  onClose: () => void;
}) {
  const image = images[index];
  return (
    <Modal
      open={open && !!image}
      title={title}
      width={860}
      onClose={onClose}
      footer={
        <div className="glass-image-navigation">
          <Button
            aria-label="上一张"
            icon={<Icon name="chevronLeft" size={18} />}
            disabled={index <= 0}
            onClick={() => onIndexChange(index - 1)}
          />
          <span aria-live="polite">
            {index + 1} / {images.length}
          </span>
          <Button
            aria-label="下一张"
            icon={<Icon name="chevronRight" size={18} />}
            disabled={index >= images.length - 1}
            onClick={() => onIndexChange(index + 1)}
          />
          <Button onClick={onClose}>关闭预览</Button>
        </div>
      }
    >
      {image && (
        <img className="glass-image-preview" src={image.src} alt={image.alt} />
      )}
    </Modal>
  );
}
