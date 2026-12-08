import { createContext, useContext, useState, type ReactNode } from "react";
import { Card, SectionHeader, type IconName } from "@video-x/ui";
import { StudioIcon } from "../../shared/StudioIcon";

const SectionActionsContext = createContext<HTMLDivElement | null>(null);

/** 卡片头右侧的动作槽；分区正文可通过 portal 把动作放进卡片头。 */
export function useSectionActions() {
  return useContext(SectionActionsContext);
}

/**
 * 影片编辑页共用的小块结构：标题身份区、分区卡片和右栏卡片。
 * 视觉参数取 Ultra 管理端的 page-head / form-section / panel。
 */
export function EditorIdentity({
  title,
  identifier,
  metaDetail,
}: {
  title: string;
  identifier?: string | null;
  metaDetail?: string | null;
}) {
  return (
    <div className="editor-identity">
      <h1 title={title}>{title}</h1>
      {(identifier || metaDetail) && (
        <p>
          {identifier && <code>{identifier}</code>}
          {identifier && metaDetail && (
            <span className="editor-meta-sep" aria-hidden="true">
              ·
            </span>
          )}
          {metaDetail && <span>{metaDetail}</span>}
        </p>
      )}
    </div>
  );
}

export function EditorSection({
  id,
  label,
  icon,
  active,
  badge,
  children,
}: {
  id: string;
  label: string;
  icon: IconName;
  active?: boolean;
  badge?: ReactNode;
  children: ReactNode;
}) {
  const [actions, setActions] = useState<HTMLDivElement | null>(null);
  return (
    <section
      className="v2-section"
      id={id}
      aria-label={label}
      data-active={active || undefined}
    >
      <SectionHeader
        action={
          <div className="v2-section-actions" ref={setActions}>
            {badge}
          </div>
        }
        title={
          <>
            <StudioIcon name={icon} />
            <span>{label}</span>
          </>
        }
      />
      <SectionActionsContext.Provider value={actions}>
        <div className="v2-section-body">{children}</div>
      </SectionActionsContext.Provider>
    </section>
  );
}

export function EditorSideCard({
  title,
  icon,
  ariaLabel,
  className,
  children,
}: {
  title: string;
  icon: IconName;
  ariaLabel: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card
      className={className}
      ariaLabel={ariaLabel}
      title={
        <>
          <StudioIcon name={icon} />
          <span>{title}</span>
        </>
      }
    >
      {children}
    </Card>
  );
}
