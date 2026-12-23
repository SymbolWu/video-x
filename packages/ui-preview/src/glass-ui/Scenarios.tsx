import { useState } from "react";
import * as UI from "@video-x/glass-ui";
import stillWide from "../design-system/assets/glass-panel.webp";
import stillClose from "../design-system/assets/glass-chrome.webp";

export const categoriesExample = [
  { value: "documentary", label: "纪录片" },
  { value: "drama", label: "剧情" },
  { value: "animation", label: "动画" },
  { value: "archive", label: "归档", disabled: true },
];
const directories: UI.TreeNode[] = [
  {
    key: "download",
    title: "Download",
    children: [
      {
        key: "documentary",
        title: "纪录片",
        children: [
          { key: "travel", title: "海岸线 / 第 01 集.mp4", isLeaf: true },
        ],
      },
      {
        key: "drama",
        title: "剧情",
        children: [{ key: "tide", title: "潮汐来信.mp4", isLeaf: true }],
      },
      { key: "animation", title: "动画", isLeaf: true },
    ],
  },
];

function foldersOnly(nodes: UI.TreeNode[]): UI.TreeNode[] {
  return nodes
    .filter((node) => node.key !== "travel" && node.key !== "tide")
    .map((node) => ({
      ...node,
      children: node.children && foldersOnly(node.children),
    }));
}

export function DirectoryExample({
  onSelect,
}: {
  onSelect?: (key: string) => void;
}) {
  const [expanded, setExpanded] = useState(["download"]);
  const [selected, setSelected] = useState<string>();
  const [checked, setChecked] = useState<string[]>([]);
  return (
    <UI.Tree
      label="示例目录"
      nodes={onSelect ? foldersOnly(directories) : directories}
      expandedKeys={expanded}
      onExpandedChange={setExpanded}
      selectedKey={selected}
      onSelect={(key) => {
        setSelected(key);
        onSelect?.(
          key === "download"
            ? "Download"
            : "Download / " +
                directories[0]?.children?.find((node) => node.key === key)
                  ?.title,
        );
      }}
      checkedKeys={checked}
      onCheckedChange={onSelect ? undefined : setChecked}
    />
  );
}

export function ModalExample({ kind }: { kind: "category" | "group" }) {
  const [open, setOpen] = useState(false);
  const [folder, setFolder] = useState(false);
  const [category, setCategory] = useState<string>();
  const [directory, setDirectory] = useState<string>();
  const [saved, setSaved] = useState(false);
  const title = kind === "category" ? "设置主分类" : "创建分集容器";
  const id = "preview-category-" + kind;
  return (
    <>
      <UI.Button
        onClick={() => {
          setOpen(true);
          setSaved(false);
        }}
      >
        {title}
      </UI.Button>
      {saved && (
        <UI.Tag variant="status" tone="success">
          已保存样例
        </UI.Tag>
      )}
      <UI.Modal
        open={open}
        title={title}
        onClose={() => setOpen(false)}
        footer={
          <div className="glass-actions">
            <UI.Button onClick={() => setOpen(false)}>取消</UI.Button>
            <UI.Button
              variant="primary"
              disabledReason={category ? undefined : "请先选择主分类"}
              onClick={() => {
                setSaved(true);
                setOpen(false);
              }}
            >
              保存样例
            </UI.Button>
          </div>
        }
      >
        <div className="glass-demo-form">
          {kind === "group" && (
            <UI.Field label="容器名称" htmlFor="glass-group-name">
              <UI.Input id="glass-group-name" defaultValue="海岸线" />
            </UI.Field>
          )}
          <UI.Field label="主分类" htmlFor={id}>
            <UI.Select
              id={id}
              label="主分类"
              value={category}
              options={categoriesExample}
              onValueChange={setCategory}
            />
          </UI.Field>
          {kind === "group" && (
            <div className="glass-demo-actions">
              <UI.Button onClick={() => setFolder(true)}>选择目录</UI.Button>
              {directory && <UI.Tag>{directory}</UI.Tag>}
            </div>
          )}
        </div>
        <UI.Modal
          title="选择整理目录"
          open={folder}
          onClose={() => setFolder(false)}
          footer={
            <div className="glass-actions">
              <UI.Button variant="primary" onClick={() => setFolder(false)}>
                确认目录
              </UI.Button>
            </div>
          }
        >
          <DirectoryExample onSelect={setDirectory} />
        </UI.Modal>
      </UI.Modal>
    </>
  );
}

type Draft = {
  id: string;
  title: string;
  status: "待核对" | "已确认";
  destination: string;
  resolution: string;
};
const draftRows: Draft[] = [
  {
    id: "VX-001",
    title: "潮汐来信",
    status: "待核对",
    destination: "Media/Library/沿海纪录/潮汐来信.mp4",
    resolution: "1080p",
  },
  {
    id: "VX-002",
    title: "灯塔档案 第 01 集",
    status: "已确认",
    destination: "Media/Library/沿海纪录/灯塔档案/第一季/01.mp4",
    resolution: "4K",
  },
  {
    id: "VX-003",
    title: "海岸线的四季与长标题换行验收",
    status: "待核对",
    destination: "Media/Library/沿海纪录/海岸线的四季.mp4",
    resolution: "1080p",
  },
  {
    id: "VX-004",
    title: "冬日末班车",
    status: "已确认",
    destination: "Media/Library/冬日末班车.mp4",
    resolution: "720p",
  },
];
export function TableExample({ viewer = false }: { viewer?: boolean }) {
  const [page, setPage] = useState(1);
  const [checked, setChecked] = useState<string[]>([]);
  const [detail, setDetail] = useState<Draft>();
  const pageSize = viewer ? 3 : 4;
  const columns: UI.TableColumn<Draft>[] = [
    {
      key: "title",
      width: 190,
      fixed: "left",
      title: "作品 / 编号",
      render: (row) => (
        <div className="glass-demo-file">
          {!viewer && (
            <UI.Checkbox
              label={<span className="glass-demo-sr">选择 {row.title}</span>}
              checked={checked.includes(row.id)}
              onCheckedChange={(next) =>
                setChecked((current) =>
                  next
                    ? [...current, row.id]
                    : current.filter((id) => id !== row.id),
                )
              }
            />
          )}
          <div>
            <strong>{row.title}</strong>
            <small>{row.id}</small>
          </div>
        </div>
      ),
    },
    {
      key: "status",
      width: 115,
      title: "状态",
      render: (row) => (
        <UI.Tag
          variant="status"
          tone={row.status === "已确认" ? "success" : "warning"}
          dot
        >
          {row.status}
        </UI.Tag>
      ),
    },
    {
      key: "resolution",
      width: 115,
      title: "分辨率",
      render: (row) => row.resolution,
    },
    {
      key: "destination",
      width: 245,
      title: "整理目标",
      render: (row) => row.destination,
    },
    {
      key: "actions",
      title: "操作",
      width: 70,
      fixed: "right",
      align: "center",
      render: (row) => (
        <UI.Button
          aria-label={"预览 " + row.title}
          icon={<UI.Icon name="eye" size={16} />}
          onClick={() => setDetail(row)}
        />
      ),
    },
  ];
  return (
    <div className="glass-demo-form">
      {!viewer && (
        <div className="glass-demo-actions" aria-live="polite">
          已选 {checked.length} 项
        </div>
      )}
      <UI.Table
        label={viewer ? "影片列表示例" : "录入列表示例"}
        columns={columns}
        rows={draftRows.slice((page - 1) * pageSize, page * pageSize)}
        rowKey={(row) => row.id}
        minWidth={735}
        isRowSelected={(row) => checked.includes(row.id)}
      />
      <UI.Pagination
        page={page}
        pageSize={pageSize}
        total={draftRows.length}
        onPageChange={setPage}
      />
      <UI.Modal
        open={!!detail}
        title={detail?.title ?? "行内预览"}
        onClose={() => setDetail(undefined)}
      >
        {detail && (
          <UI.Descriptions
            items={[
              { key: "number", label: "编号", value: detail.id },
              { key: "folder", label: "整理目标", value: detail.destination },
            ]}
          />
        )}
      </UI.Modal>
    </div>
  );
}

export function CollectionExample() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <>
      <UI.Button onClick={() => setOpen(true)}>加入收藏夹</UI.Button>
      <UI.Drawer
        title="加入收藏夹"
        placement="bottom"
        open={open}
        onClose={() => setOpen(false)}
        footer={
          <div className="glass-actions">
            <UI.Button onClick={() => setOpen(false)}>取消</UI.Button>
            <UI.Button
              variant="primary"
              disabled={!selected.length}
              onClick={() => setOpen(false)}
            >
              保存 {selected.length} 项
            </UI.Button>
          </div>
        }
      >
        <div className="glass-demo-form">
          {["周末想看", "纪录片收藏", "重温好片"].map((name) => (
            <UI.Checkbox
              key={name}
              label={name}
              checked={selected.includes(name)}
              onCheckedChange={(checked) =>
                setSelected((old) =>
                  checked
                    ? [...old, name]
                    : old.filter((item) => item !== name),
                )
              }
            />
          ))}
        </div>
      </UI.Drawer>
    </>
  );
}

const stills = [
  { src: stillWide, alt: "城市上空的桥梁" },
  { src: stillClose, alt: "影片剧照近景" },
];

export function MediaExample({ kind }: { kind: "images" | "files" | "queue" }) {
  const [files, setFiles] = useState<File[]>([]);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [position, setPosition] = useState(36);
  if (kind === "files")
    return (
      <>
        <UI.FilePicker
          accept="image/*"
          multiple
          label="选择封面图片"
          onFiles={setFiles}
        />
        {files.length > 0 && (
          <ul>
            {files.map((file) => (
              <li key={file.name + file.lastModified}>{file.name}</li>
            ))}
          </ul>
        )}
      </>
    );
  if (kind === "images")
    return (
      <>
        <UI.Button
          onClick={() => {
            setIndex(0);
            setOpen(true);
          }}
        >
          打开剧照
        </UI.Button>
        <UI.ImagePreview
          variant="stills"
          images={stills}
          index={index}
          onIndexChange={setIndex}
          open={open}
          onClose={() => setOpen(false)}
        />
      </>
    );
  return (
    <UI.Card title="播放队列">
      <div className="glass-demo-form">
        <UI.Descriptions
          items={[
            { key: "playing", label: "正在播放", value: "潮汐来信" },
            { key: "next", label: "下一部", value: "灯塔档案" },
          ]}
        />
        <UI.Slider
          label="播放进度"
          value={position}
          onValueChange={setPosition}
        />
        <small>{position}%</small>
      </div>
    </UI.Card>
  );
}

export function RetryExample() {
  const [status, setStatus] = useState<
    "pending" | "failure" | "ready" | "empty"
  >("failure");
  return (
    <div className="glass-demo-form">
      <UI.Segmented
        label="列表状态"
        options={[
          { value: "pending", label: "加载" },
          { value: "failure", label: "失败" },
          { value: "ready", label: "有数据" },
          { value: "empty", label: "空列表" },
        ]}
        value={status}
        onValueChange={setStatus}
      />
      {status === "pending" && <UI.Skeleton />}
      {status === "empty" && (
        <UI.Empty
          title="没有匹配影片"
          action={
            <UI.Button onClick={() => setStatus("ready")}>清除条件</UI.Button>
          }
        />
      )}
      {status === "failure" && (
        <UI.Alert
          title="影片加载失败"
          tone="danger"
          action={
            <UI.Button size="sm" onClick={() => setStatus("ready")}>
              重试
            </UI.Button>
          }
        >
          请求超时
        </UI.Alert>
      )}
      {status === "ready" && (
        <UI.Card title="潮汐来信">
          <UI.Tag variant="status" tone="success">
            已加载
          </UI.Tag>
        </UI.Card>
      )}
    </div>
  );
}

export function AppearanceExample({
  value,
  onChange,
}: {
  value: UI.AppearancePreferences;
  onChange: (value: UI.AppearancePreferences) => void;
}) {
  return (
    <UI.Popover
      label="外观设置"
      trigger={
        <UI.Button icon={<UI.Icon name="settings" size={16} />}>
          外观设置
        </UI.Button>
      }
    >
      <UI.AppearanceControls value={value} onChange={onChange} />
    </UI.Popover>
  );
}

export function SortExample() {
  const [items, setItems] = useState(["潮汐来信", "灯塔档案", "冬日末班车"]);
  function move(from: number, to: number) {
    setItems((previous) => {
      const next = [...previous];
      const [item] = next.splice(from, 1);
      if (item !== undefined) next.splice(to, 0, item);
      return next;
    });
  }
  const sortable = UI.useSortable({ onReorder: move });
  return (
    <ol className="glass-demo-sort">
      {items.map((title, index) => (
        <li key={title} {...sortable.getItemProps(index)}>
          <span>{title}</span>
          <UI.Button
            size="xs"
            disabled={index === 0}
            aria-label={title + "上移"}
            onClick={() => move(index, index - 1)}
          >
            上移
          </UI.Button>
        </li>
      ))}
    </ol>
  );
}

export function Scenarios({
  appearance,
  onAppearanceChange,
}: {
  appearance: UI.AppearancePreferences;
  onAppearanceChange: (appearance: UI.AppearancePreferences) => void;
}) {
  return (
    <div className="glass-docs">
      <UI.Card title="外观">
        <AppearanceExample value={appearance} onChange={onAppearanceChange} />
      </UI.Card>
      <UI.Card title="录入弹窗">
        <div className="glass-demo-actions">
          <ModalExample kind="category" />
          <ModalExample kind="group" />
        </div>
      </UI.Card>
      <UI.Card title="录入表格">
        <TableExample />
      </UI.Card>
      <UI.Card title="目录选择">
        <DirectoryExample />
      </UI.Card>
      <UI.Card title="影片筛选与列表">
        <div className="glass-demo-form">
          <UI.Select
            searchable
            label="筛选影片分类"
            options={categoriesExample}
          />
          <TableExample viewer />
        </div>
      </UI.Card>
      <UI.Card title="列表反馈">
        <RetryExample />
      </UI.Card>
      <UI.Card title="媒体与手机浮层">
        <div className="glass-demo-form">
          <div className="glass-demo-actions">
            <MediaExample kind="files" />
            <MediaExample kind="images" />
            <CollectionExample />
          </div>
          <MediaExample kind="queue" />
        </div>
      </UI.Card>
    </div>
  );
}
