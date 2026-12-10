import {
  useLayoutEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  ActionMenu,
  AnchoredPopover,
  appearanceThemes,
  loadAppearancePreferences,
  saveAppearancePreferences,
  type AppearancePreferences,
  Avatar,
  Badge,
  Breadcrumb,
  Button,
  Card,
  Checkbox,
  Chip,
  ChipAdd,
  ChoiceChipGroup,
  DataTable,
  DatePicker,
  DescriptionList,
  Divider,
  DropdownMenu,
  EmptyState,
  ErrorNotice,
  Field,
  Icon,
  IconButton,
  iconNames,
  Input,
  Meter,
  Modal,
  OptionCard,
  PageHeader,
  Pager,
  Placeholder,
  Popover,
  Progress,
  PropertyRow,
  Radio,
  RadioCard,
  SearchField,
  SectionHeader,
  SectionNav,
  SegmentedControl,
  Select,
  Sheet,
  Skeleton,
  Spinner,
  Switch,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTrigger,
  Textarea,
  ToggleGroup,
  Tooltip,
  useSortable,
  useToast,
} from "@video-x/ui";
import { StudioIcon } from "../../shared/StudioIcon";
import glassChrome from "./assets/glass-chrome.webp";
import glassPanel from "./assets/glass-panel.webp";
import { PageLayoutExample } from "./PageLayoutExample";
import { TreeViewExample } from "./TreeViewExample";

const categoryOptions = [
  { value: "drama", label: "剧情" },
  { value: "comedy", label: "喜剧" },
  { value: "documentary", label: "纪录片" },
  { value: "animation", label: "动画" },
  { value: "unavailable", label: "暂不可选", disabled: true },
];

const navItems = [
  { id: "overview", label: "概览" },
  { id: "versions", label: "版本" },
  { id: "credits", label: "演员" },
  { id: "artwork", label: "封面" },
];

const specimens = [
  {
    image: glassChrome,
    title: "导航与工具条",
    note: "侧栏、顶栏与播放控件",
  },
  {
    image: glassPanel,
    title: "浮层、抽屉与弹窗",
    note: "下拉、菜单和底部面板",
  },
] as const;

const colorTokens = [
  { name: "背景", token: "--bg" },
  { name: "面板", token: "--panel" },
  { name: "浮起", token: "--raised" },
  { name: "描边", token: "--line" },
  { name: "正文", token: "--text" },
  { name: "次要", token: "--muted" },
  { name: "强调", token: "--accent" },
  { name: "成功", token: "--success" },
  { name: "警告", token: "--warning" },
  { name: "危险", token: "--danger" },
];

function Demo({
  label,
  children,
  wide,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={"ds-demo" + (wide ? " ds-demo-wide" : "")}>
      <span className="ds-demo-label">{label}</span>
      {children}
    </div>
  );
}

function DocsSection({
  id,
  kicker,
  title,
  description,
  children,
}: {
  id: string;
  kicker: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="ds-section">
      <header className="ds-section-head">
        <span className="ds-kicker">{kicker}</span>
        <h2>{title}</h2>
        <p>{description}</p>
      </header>
      {children}
    </section>
  );
}

function ToastDemo() {
  const { toast } = useToast();
  return (
    <div className="ds-row">
      <Button
        variant="primary"
        onClick={() =>
          toast({
            title: "已保存资料",
            description: "观看端会在下次刷新后读取新资料。",
            tone: "success",
          })
        }
      >
        保存成功
      </Button>
      <Button
        variant="danger"
        onClick={() =>
          toast({
            title: "文件不可用",
            description: "媒体盘离线，已保留现有登记和播放版本。",
            tone: "danger",
            duration: 6000,
          })
        }
      >
        失败通知
      </Button>
    </div>
  );
}

const versionRows = [
  { id: "one", name: "原版", resolution: "1080p", status: "online" as const },
  {
    id: "two",
    name: "4K UHD",
    resolution: "2160p",
    status: "pending" as const,
  },
];
const versionStatusLabels = { online: "在线", pending: "待检查" };
const chipLabels = { uhd: "4K UHD", hdr: "HDR10", checked: "已校对" };

function move<T>(items: T[], from: number, to: number) {
  const next = [...items];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}

function BorderlessFields() {
  const [search, setSearch] = useState("");
  const [date, setDate] = useState("2013-04-25");
  return (
    <Demo label="无边框 · borderless" wide>
      <div id="ds-borderless-fields" className="ds-grid">
        <Field label="影片名称" htmlFor="ds-borderless-title">
          <Input id="ds-borderless-title" defaultValue="冬日旅程" borderless />
        </Field>
        <Field label="影片分类">
          <Select
            label="影片分类"
            options={categoryOptions}
            defaultValue="drama"
            borderless
          />
        </Field>
        <Field label="搜索资料" htmlFor="ds-borderless-search">
          <SearchField
            id="ds-borderless-search"
            label="搜索资料"
            placeholder="搜索片名或编号"
            value={search}
            onValueChange={setSearch}
            borderless
          />
        </Field>
        <DatePicker
          label="上映日期"
          value={date}
          onChange={setDate}
          borderless
        />
        <Field label="编辑备注" htmlFor="ds-borderless-note">
          <Textarea
            id="ds-borderless-note"
            placeholder="记录待核对的资料"
            rows={2}
            borderless
          />
        </Field>
      </div>
    </Demo>
  );
}

export function Gallery() {
  useLayoutEffect(() => {
    const section = window.location.hash.slice(1);
    if (section.startsWith("ds-"))
      document.getElementById(section)?.scrollIntoView();
  }, []);

  const [preferences, setPreferences] = useState(() =>
    loadAppearancePreferences("gallery"),
  );
  const { appearance, theme: activeTheme } = preferences;
  function updateAppearance(next: AppearancePreferences) {
    saveAppearancePreferences("gallery", next);
    setPreferences(next);
  }
  const [category, setCategory] = useState("drama");
  const [note, setNote] = useState("");
  const [checked, setChecked] = useState(true);
  const [switchOn, setSwitchOn] = useState(true);
  const [radio, setRadio] = useState("standard");
  const [modal, setModal] = useState(false);
  const [page, setPage] = useState(1);
  const [date, setDate] = useState("2013-04-25");
  const [search, setSearch] = useState("");
  const [sheetSearch, setSheetSearch] = useState("");
  const [view, setView] = useState("poster");
  const [filter, setFilter] = useState("all");
  const [fields, setFields] = useState<string[]>(["rating"]);
  const [sheet, setSheet] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [anchor, setAnchor] = useState<DOMRect>();
  const [version, setVersion] = useState("standard");
  const [option, setOption] = useState("poster");
  const [nav, setNav] = useState("overview");
  const [chips, setChips] = useState<(keyof typeof chipLabels)[]>([
    "uhd",
    "hdr",
    "checked",
  ]);
  const [sortableItems, setSortableItems] = useState([
    "镜头 01",
    "镜头 02",
    "镜头 03",
    "镜头 04",
    "镜头 05",
  ]);
  const sortable = useSortable({
    onReorder: (from, to) => setSortableItems((items) => move(items, from, to)),
  });

  return (
    <div className="ds-app" data-accent={activeTheme.id}>
      <header className="ds-top">
        <a className="ds-brand" href="#ds-overview">
          video—x <span>DESIGN SYSTEM</span>
        </a>
        <div className="ds-top-actions">
          <span className="ds-version">UI + tokens · v0.1</span>
          <ChoiceChipGroup
            label="背景"
            className="vx-appearance-options"
            items={[
              { value: "dark", label: "深色" },
              { value: "light", label: "浅色" },
            ]}
            value={appearance}
            onValueChange={(value) =>
              updateAppearance({
                theme: activeTheme,
                appearance: value === "light" ? "light" : "dark",
              })
            }
          />
          <div className="ds-themes" role="group" aria-label="主题色">
            {appearanceThemes.map((theme) => (
              <button
                type="button"
                key={theme.id}
                className="ds-theme"
                aria-label={theme.label}
                aria-pressed={activeTheme.id === theme.id}
                style={{ "--theme-color": theme[appearance] } as CSSProperties}
                onClick={() => updateAppearance({ appearance, theme })}
              />
            ))}
          </div>
          <a
            className="vx-btn"
            data-variant="ghost"
            href={import.meta.env.DEV ? "/#media" : "/manage/#media"}
          >
            管理端
          </a>
        </div>
      </header>

      <div className="ds-body">
        <aside className="ds-side" aria-label="组件目录">
          <nav>
            <div className="ds-side-group">
              <span>基础</span>
              <a href="#ds-foundations">令牌与材质</a>
              <a href="#ds-icons">图标</a>
            </div>
            <div className="ds-side-group">
              <span>输入</span>
              <a href="#ds-buttons">按钮</a>
              <a href="#ds-fields">表单</a>
              <a href="#ds-choice">选择</a>
            </div>
            <div className="ds-side-group">
              <span>展示</span>
              <a href="#ds-page-layout">页面布局</a>
              <a href="#ds-data">数据展示</a>
              <a href="#ds-feedback">反馈</a>
            </div>
            <div className="ds-side-group">
              <span>交互</span>
              <a href="#ds-overlays">浮层</a>
              <a href="#ds-navigation">导航</a>
              <a href="#ds-sortable">拖拽排序</a>
            </div>
          </nav>
        </aside>

        <main className="ds-main">
          <section id="ds-overview" className="ds-hero">
            <span className="ds-kicker">video—x · design system</span>
            <h1>一套原语，两个客户端。</h1>
            <p>
              管理端与观看端共享同一套语义令牌、毛玻璃材质和交互原语。这里只放跨端的基础组件，业务区块留在各自应用里。
            </p>
            <div className="ds-row">
              <Badge tone="accent">@video-x/design-tokens</Badge>
              <Badge>@video-x/ui</Badge>
              <Badge>Headless + custom styles</Badge>
            </div>
          </section>

          <DocsSection
            id="ds-foundations"
            kicker="Foundations"
            title="令牌与材质"
            description="所有组件只从语义令牌取值；颜色、间距、圆角和玻璃材质不散落在组件内部。"
          >
            <div className="ds-grid ds-grid-wide">
              <Demo label="Color tokens" wide>
                <div className="ds-swatches">
                  {colorTokens.map((color) => (
                    <div className="ds-swatch" key={color.token}>
                      <i
                        style={{
                          background:
                            color.token === "--line"
                              ? "transparent"
                              : `var(${color.token})`,
                          border: "1px solid var(--line)",
                        }}
                      />
                      <strong>{color.name}</strong>
                      <code>{color.token}</code>
                    </div>
                  ))}
                </div>
              </Demo>
              <Demo label="Typography" wide>
                <div className="ds-type">
                  {[
                    ["22px", "页面标题 / Detail title"],
                    ["15px", "浮层标题 / Sheet title"],
                    ["13px", "正文 / Body"],
                    ["12px", "表格与控件 / Control"],
                    ["11px", "字段标签 / Label"],
                    ["10px", "辅助信息 / Caption"],
                  ].map(([size, label]) => (
                    <div key={size}>
                      <span style={{ fontSize: size }}>{label}</span>
                      <code>{size}</code>
                    </div>
                  ))}
                </div>
              </Demo>
              <Demo label="Spacing · 4px scale">
                <div className="ds-spacing">
                  {[4, 8, 12, 16, 24, 32, 48].map((value) => (
                    <div key={value}>
                      <i style={{ width: value * 2 }} />
                      <span>{value}</span>
                    </div>
                  ))}
                </div>
              </Demo>
              <Demo label="Radius">
                <div className="ds-radii">
                  {[
                    [6, "xs"],
                    [9, "md"],
                    [13, "lg"],
                    [18, "xl"],
                    [24, "sheet"],
                  ].map(([value, label]) => (
                    <div key={label}>
                      <i style={{ borderRadius: value }} />
                      <span>{label}</span>
                    </div>
                  ))}
                </div>
              </Demo>
            </div>
            <div className="ds-material-block">
              <div className="ds-material-head">
                <h3>材质</h3>
                <i className="ds-material-line" />
                <span>底色 60% · 模糊 18 px</span>
              </div>
              <div className="ds-specimens">
                {specimens.map((specimen) => (
                  <div className="ds-specimen" key={specimen.title}>
                    <span
                      className="ds-specimen-image"
                      style={
                        {
                          "--specimen-image": `url(${specimen.image})`,
                        } as CSSProperties
                      }
                    />
                    <div className="ds-specimen-glass">
                      <b>{specimen.title}</b>
                      <em>{specimen.note}</em>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </DocsSection>

          <DocsSection
            id="ds-icons"
            kicker="Foundations"
            title="图标"
            description="观看端与管理端共用一套 24 线性图标；统一 1.65 描边、currentColor 和键盘可读的 aria-hidden 处理。"
          >
            <div className="ds-icon-grid">
              {iconNames.map((name) => (
                <div className="ds-icon-cell" key={name}>
                  <Icon name={name} size={18} />
                  <code>{name}</code>
                </div>
              ))}
            </div>
          </DocsSection>

          <DocsSection
            id="ds-buttons"
            kicker="Components"
            title="按钮"
            description="主按钮、次按钮、透明按钮、链接按钮和危险按钮。"
          >
            <div className="ds-grid">
              <Demo label="Variants">
                <div className="ds-row">
                  <Button variant="primary">保存资料</Button>
                  <Button variant="secondary">预览</Button>
                  <Button variant="ghost">取消</Button>
                  <Button variant="link">查看详情</Button>
                  <Button variant="danger">归档</Button>
                </div>
              </Demo>
              <Demo label="Sizes">
                <div className="ds-row">
                  <Button size="sm">小号</Button>
                  <Button>默认</Button>
                  <Button size="lg">大号</Button>
                </div>
              </Demo>
              <Demo label="Icons · loading · disabled">
                <div className="ds-row">
                  <Button variant="primary" icon={<StudioIcon name="plus" />}>
                    添加版本
                  </Button>
                  <Button icon={<StudioIcon name="refresh" />}>刷新</Button>
                  <Button loading>保存中</Button>
                  <Button disabled>不可用</Button>
                  <IconButton
                    label="更多操作"
                    icon={<StudioIcon name="settings" />}
                  />
                </div>
              </Demo>
            </div>
          </DocsSection>

          <DocsSection
            id="ds-fields"
            kicker="Components"
            title="表单"
            description="表单控件支持有边框和无边框样式。错误提示显示在控件下方。"
          >
            <div className="ds-grid">
              <Demo label="Input · hint">
                <Field
                  label="主编号 / 番号"
                  htmlFor="ds-identifier"
                  hint="如 NSPS-194；用于检索和来源匹配。"
                >
                  <Input
                    id="ds-identifier"
                    placeholder="如 NSPS-194"
                    defaultValue="NSPS-194"
                  />
                </Field>
              </Demo>
              <Demo label="Input · error">
                <Field
                  label="发行日期"
                  htmlFor="ds-date"
                  required
                  error="请填写完整有效的发行日期。"
                >
                  <Input
                    id="ds-date"
                    defaultValue="2013-04-25"
                    aria-invalid="true"
                  />
                </Field>
              </Demo>
              <Demo label="Disabled">
                <Field
                  label="资料来源"
                  htmlFor="ds-source"
                  hint="由来源核对写入。"
                >
                  <Input id="ds-source" defaultValue="TMDB" disabled />
                </Field>
              </Demo>
              <Demo label="SearchField" wide>
                <SearchField
                  value={search}
                  onValueChange={setSearch}
                  label="搜索影片"
                  placeholder="搜索片名、编号或演员"
                  shortcut="⌘K"
                />
                <span className="ds-muted">
                  {search ? `正在搜索“${search}”` : "支持 ⌘K 快捷键聚焦。"}
                </span>
              </Demo>
              <Demo label="Select" wide>
                <Field label="主分类" hint="切换分类会保留本次已选关联。">
                  <Select
                    label="主分类"
                    value={category}
                    options={categoryOptions}
                    onValueChange={setCategory}
                  />
                </Field>
              </Demo>
              <Demo label="Select · XS">
                <Select
                  label="紧凑分类"
                  options={categoryOptions}
                  defaultValue="drama"
                  size="xs"
                  borderless
                />
              </Demo>
              <Demo label="Textarea" wide>
                <Field
                  label="我的资料备注"
                  htmlFor="ds-note"
                  hint="仅管理端可见。"
                >
                  <Textarea
                    id="ds-note"
                    rows={3}
                    value={note}
                    placeholder="记录来源、判断或待办。"
                    onChange={(event) => setNote(event.target.value)}
                  />
                </Field>
              </Demo>
              <Demo label="DatePicker" wide>
                <DatePicker
                  label="发行日期"
                  required
                  value={date}
                  hint="可输入完整年月日，或打开日历选择。"
                  onChange={setDate}
                />
              </Demo>
              <BorderlessFields />
            </div>
          </DocsSection>

          <DocsSection
            id="ds-choice"
            kicker="Components"
            title="选择"
            description="原生输入、可选中 chip、分段切换和富选项卡；焦点、选中、禁用都保留键盘可达。"
          >
            <div className="ds-grid">
              <Demo label="Checkbox">
                <div className="ds-stack">
                  <Checkbox
                    label="自动整理剧照顺序"
                    description="保存时按当前顺序写入。"
                    checked={checked}
                    onChange={(event) => setChecked(event.target.checked)}
                  />
                  <Checkbox label="禁用选项" disabled />
                </div>
              </Demo>
              <Demo label="Switch">
                <div className="ds-stack">
                  <Switch
                    label="允许回退到竖版海报"
                    description="横图缺失时在观看端使用海报。"
                    checked={switchOn}
                    onChange={(event) => setSwitchOn(event.target.checked)}
                  />
                  <Switch label="禁用开关" disabled />
                </div>
              </Demo>
              <Demo label="Radio group">
                <div className="ds-stack">
                  <Radio
                    name="ds-version"
                    value="standard"
                    label="原版"
                    description="1080p · H.264"
                    checked={radio === "standard"}
                    onChange={() => setRadio("standard")}
                  />
                  <Radio
                    name="ds-version"
                    value="uhd"
                    label="4K UHD"
                    description="2160p · HEVC 10bit"
                    checked={radio === "uhd"}
                    onChange={() => setRadio("uhd")}
                  />
                </div>
              </Demo>
              <Demo label="ChoiceChip" wide>
                <ChoiceChipGroup
                  label="分类筛选"
                  value={filter}
                  onValueChange={setFilter}
                  items={[
                    { value: "all", label: "全部" },
                    { value: "coded", label: "有码" },
                    { value: "uncoded", label: "无码" },
                    { value: "western", label: "欧美" },
                    { value: "anime", label: "动漫" },
                  ]}
                />
                <span className="ds-muted">单选 chip；也支持多选。</span>
              </Demo>
              <Demo label="SegmentedControl · view">
                <SegmentedControl
                  label="展示方式"
                  value={view}
                  onValueChange={setView}
                  items={[
                    {
                      value: "poster",
                      label: "海报",
                      icon: <Icon name="grid" size={14} />,
                    },
                    {
                      value: "list",
                      label: "列表",
                      icon: <Icon name="list" size={14} />,
                    },
                  ]}
                />
                <span className="ds-muted">
                  当前：{view === "poster" ? "海报" : "列表"}
                </span>
              </Demo>
              <Demo label="ToggleGroup · multiple">
                <ToggleGroup
                  multiple
                  label="额外字段"
                  value={fields}
                  onValueChange={setFields}
                  items={[
                    { value: "rating", label: "评分" },
                    { value: "duration", label: "时长" },
                    { value: "tags", label: "标签" },
                  ]}
                />
                <span className="ds-muted">已选 {fields.length} 项</span>
              </Demo>
              <Demo label="RadioCard · playback version" wide>
                <div className="ds-stack">
                  <RadioCard
                    name="ds-playback"
                    value="standard"
                    checked={version === "standard"}
                    onSelect={() => setVersion("standard")}
                    title="原版"
                    description="1920×1080 · H.264"
                    meta="默认"
                  />
                  <RadioCard
                    name="ds-playback"
                    value="uhd"
                    checked={version === "uhd"}
                    onSelect={() => setVersion("uhd")}
                    title="4K UHD"
                    description="3840×2160 · HEVC 10bit"
                    meta="4K"
                  />
                </div>
              </Demo>
              <Demo label="OptionCard" wide>
                <div className="ds-stack">
                  <OptionCard
                    title="海报视图"
                    description="以大图浏览片库。"
                    meta="推荐"
                    icon={<Icon name="grid" size={16} />}
                    selected={option === "poster"}
                    onSelect={() => setOption("poster")}
                  />
                  <OptionCard
                    title="列表视图"
                    description="按行展示更多字段。"
                    icon={<Icon name="list" size={16} />}
                    selected={option === "list"}
                    onSelect={() => setOption("list")}
                  />
                </div>
              </Demo>
            </div>
          </DocsSection>

          <DocsSection
            id="ds-page-layout"
            kicker="PageLayout"
            title="页面布局"
            description="页头、筛选区和数据区依次排列，相邻区域间距为 16 px。"
          >
            <PageLayoutExample />
          </DocsSection>

          <DocsSection
            id="ds-data"
            kicker="Components"
            title="数据展示"
            description="头像、徽标、表格、描述列表、进度和页头；数量用 tabular-nums，状态同时有文字。"
          >
            <div className="ds-grid">
              <Demo label="Avatar">
                <div className="ds-row">
                  <Avatar name="沙丘" size={56} />
                  <Avatar name="花宫" size={44} />
                  <Avatar name="丹尼斯" size={32} shape="square" />
                </div>
              </Demo>
              <Demo label="Badge">
                <div className="ds-row">
                  <Badge tone="success" dot>
                    已发布
                  </Badge>
                  <Badge tone="warning" dot>
                    待核对
                  </Badge>
                  <Badge tone="danger">失败</Badge>
                  <Badge tone="accent">4K UHD</Badge>
                  <Badge>1 个版本</Badge>
                </div>
              </Demo>
              <Demo label="Chip">
                <div className="ds-row">
                  {chips.map((chip) => (
                    <Chip
                      key={chip}
                      tone={chip === "checked" ? "neutral" : "accent"}
                      removeLabel={"移除 " + chipLabels[chip]}
                      onRemove={() =>
                        setChips((current) =>
                          current.filter((item) => item !== chip),
                        )
                      }
                    >
                      {chipLabels[chip]}
                    </Chip>
                  ))}
                  {!chips.includes("checked") && (
                    <ChipAdd
                      label="添加标签"
                      onClick={() =>
                        setChips((current) => [...current, "checked"])
                      }
                    >
                      标签
                    </ChipAdd>
                  )}
                </div>
              </Demo>
              <Demo label="Card" wide>
                <Card
                  title="影片资料"
                  description="基础资料完整度 82%"
                  actions={
                    <Button size="sm" variant="ghost">
                      编辑
                    </Button>
                  }
                >
                  <div className="ds-card-demo">
                    <Avatar name="沙丘" size={44} />
                    <div>
                      <strong>沙丘：第二部</strong>
                      <span>Dune: Part Two · 2024 · 科幻</span>
                    </div>
                    <Badge tone="success" dot>
                      已发布
                    </Badge>
                  </div>
                </Card>
              </Demo>
              <Demo label="DataTable · 左右固定" wide>
                <DataTable
                  className="ds-fixed-table"
                  minWidth={640}
                  rows={versionRows}
                  rowKey={(row) => row.id}
                  columns={[
                    {
                      key: "name",
                      header: "版本",
                      width: 112,
                      fixed: "left",
                      cell: (row) => row.name,
                    },
                    {
                      key: "resolution",
                      header: "清晰度",
                      cell: (row) => row.resolution,
                    },
                    {
                      key: "status",
                      header: "状态",
                      width: 108,
                      fixed: "right",
                      cell: (row) => (
                        <Badge
                          tone={row.status === "online" ? "success" : "warning"}
                          dot
                        >
                          {versionStatusLabels[row.status]}
                        </Badge>
                      ),
                    },
                  ]}
                />
              </Demo>
              <Demo label="TreeView · 目录树" wide>
                <TreeViewExample />
              </Demo>
              <Demo label="DescriptionList" wide>
                <DescriptionList
                  divided
                  items={[
                    { term: "编号", description: "NSFS-118" },
                    { term: "发行日期", description: "2022-08-23" },
                    { term: "主分类", description: "有码" },
                    { term: "中文资料", description: "不支持" },
                  ]}
                />
              </Demo>
              <Demo label="PropertyRow" wide>
                <div>
                  <PropertyRow
                    label="图片存储"
                    action={
                      <Badge tone="success" dot>
                        可写
                      </Badge>
                    }
                  >
                    3.91 GB
                  </PropertyRow>
                  <PropertyRow label="影片盘">未配置单独的影片盘</PropertyRow>
                </div>
              </Demo>
              <Demo label="Progress / Meter" wide>
                <div className="ds-stack">
                  <Progress label="图片存储" value={3.91} max={8} showValue />
                  <Meter label="影片盘已用" value={86} showValue />
                </div>
              </Demo>
              <Demo label="PageHeader" wide>
                <PageHeader
                  eyebrow="管理端"
                  title="影片资料库"
                  meta="3659 部影片"
                  description="按编号、系列或演员快速定位。"
                  actions={<Button size="sm">新建影片</Button>}
                />
              </Demo>
              <Demo label="SectionHeader" wide>
                <SectionHeader
                  title="演员"
                  count="全部 10 位"
                  action={
                    <Button size="sm" variant="ghost">
                      查看系列
                    </Button>
                  }
                />
              </Demo>
              <Demo label="Divider">
                <div className="ds-stack">
                  <code>horizontal</code>
                  <Divider />
                  <div className="ds-row">
                    <code>搜索与筛选</code>
                    <Divider orientation="vertical" />
                    <code>选择文件</code>
                  </div>
                </div>
              </Demo>
            </div>
          </DocsSection>

          <DocsSection
            id="ds-feedback"
            kicker="Components"
            title="反馈"
            description="加载、骨架、空态和错误都给出下一步；错误不会吞掉用户已经输入的内容。"
          >
            <div className="ds-grid">
              <Demo label="Spinner">
                <div className="ds-row">
                  <Spinner size="sm" />
                  <Spinner />
                  <Spinner size="lg" />
                  <span className="ds-muted">正在读取资料…</span>
                </div>
              </Demo>
              <Demo label="Placeholder">
                <Placeholder title="样片" />
              </Demo>
              <Demo label="Skeleton">
                <div className="ds-skeleton-stack">
                  <Skeleton width="62%" height={14} />
                  <Skeleton width="100%" height={32} />
                  <Skeleton width="48%" height={12} />
                </div>
              </Demo>
              <Demo label="EmptyState">
                <EmptyState
                  title="没有匹配的影片"
                  description="当前筛选条件已保留，可以清除筛选或新建作品。"
                  icon={<StudioIcon name="search" />}
                  action={
                    <Button size="sm" variant="secondary">
                      清除筛选
                    </Button>
                  }
                />
              </Demo>
              <Demo label="ErrorNotice">
                <ErrorNotice error="读取封面失败，请检查图片仓库或稍后重试。" />
                <div className="ds-row">
                  <Button size="sm">重试</Button>
                </div>
              </Demo>
            </div>
          </DocsSection>

          <DocsSection
            id="ds-overlays"
            kicker="Components"
            title="浮层"
            description="弹窗、锚定面板、底部/侧边面板、菜单和提示共用玻璃表面；关闭后焦点回到触发点。"
          >
            <div className="ds-grid">
              <Demo label="Modal">
                <Button onClick={() => setModal(true)}>打开核对弹窗</Button>
                <span className="ds-muted">Esc 或关闭按钮返回触发点。</span>
              </Demo>
              <Demo label="Tooltip">
                <div className="ds-row">
                  <Tooltip label="保存后会立即更新观看端">
                    <IconButton
                      label="保存"
                      variant="primary"
                      icon={<StudioIcon name="check" />}
                    />
                  </Tooltip>
                  <span className="ds-muted">悬停或聚焦显示。</span>
                </div>
              </Demo>
              <Demo label="Popover · anchored glass" wide>
                <Popover
                  title="筛选影片"
                  trigger={
                    <Button
                      variant="secondary"
                      icon={<StudioIcon name="settings" />}
                    >
                      筛选
                    </Button>
                  }
                >
                  <div className="ds-popover-demo">
                    <h3>观看状态</h3>
                    <div className="ds-picks">
                      <button type="button" className="selected">
                        全部
                      </button>
                      <button type="button">未看</button>
                      <button type="button">已看</button>
                    </div>
                    <h3>喜欢状态</h3>
                    <div className="ds-picks">
                      <button type="button" className="selected">
                        全部
                      </button>
                      <button type="button">已喜欢</button>
                      <button type="button">未喜欢</button>
                    </div>
                    <div className="ds-popover-footer">
                      <Button size="sm" variant="ghost">
                        重置
                      </Button>
                      <Button size="sm" variant="primary">
                        查看 3659 部影片
                      </Button>
                    </div>
                  </div>
                </Popover>
                <span className="ds-muted">
                  面板宽度和毛玻璃与观看端筛选一致。
                </span>
              </Demo>
              <Demo label="AnchoredPopover">
                <Button
                  aria-haspopup="dialog"
                  aria-expanded={Boolean(anchor)}
                  onClick={(event) =>
                    setAnchor(event.currentTarget.getBoundingClientRect())
                  }
                >
                  打开锚定面板
                </Button>
                {anchor && (
                  <AnchoredPopover
                    open
                    anchor={anchor}
                    align="start"
                    title="影片操作"
                    className="ds-anchored-demo"
                    onClose={() => setAnchor(undefined)}
                  >
                    <p>变更只应用于当前影片。</p>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => setAnchor(undefined)}
                    >
                      确定
                    </Button>
                  </AnchoredPopover>
                )}
              </Demo>
              <Demo label="Toast" wide>
                <ToastDemo />
                <span className="ds-muted">
                  右上角的通知列表由 ToastProvider 统一承载。
                </span>
              </Demo>
              <Demo label="Sheet · bottom" wide>
                <Button onClick={() => setSheet(true)}>打开筛选面板</Button>
                <span className="ds-muted">
                  底部面板从下方滑入。按 Esc、点关闭或点蒙层可收起。
                </span>
                {sheet && (
                  <Sheet
                    open
                    title="筛选影片"
                    onClose={() => setSheet(false)}
                    footer={
                      <>
                        <Button
                          variant="ghost"
                          onClick={() => {
                            setFilter("all");
                            setSheetSearch("");
                          }}
                        >
                          重置
                        </Button>
                        <Button
                          variant="primary"
                          onClick={() => setSheet(false)}
                        >
                          查看 3659 部影片
                        </Button>
                      </>
                    }
                  >
                    <div className="ds-stack">
                      <SearchField
                        value={sheetSearch}
                        onValueChange={setSheetSearch}
                        label="搜索筛选"
                        placeholder="搜索演员、系列"
                      />
                      <ChoiceChipGroup
                        label="观看状态"
                        shape="rounded"
                        value={filter}
                        onValueChange={setFilter}
                        items={[
                          { value: "all", label: "全部" },
                          { value: "unseen", label: "未看" },
                          { value: "seen", label: "已看" },
                        ]}
                      />
                    </div>
                  </Sheet>
                )}
              </Demo>
              <Demo label="Drawer · right" wide>
                <Button onClick={() => setDrawer(true)}>打开检视面板</Button>
                <span className="ds-muted">检视面板从右侧滑入。</span>
                {drawer && (
                  <Sheet
                    open
                    side="right"
                    title="检视面板"
                    onClose={() => setDrawer(false)}
                    footer={
                      <Button
                        variant="secondary"
                        onClick={() => setDrawer(false)}
                      >
                        关闭
                      </Button>
                    }
                  >
                    <DescriptionList
                      divided
                      items={[
                        { term: "编号", description: "NSFS-118" },
                        { term: "发行日期", description: "2022-08-23" },
                        { term: "主分类", description: "有码" },
                      ]}
                    />
                  </Sheet>
                )}
              </Demo>
              <Demo label="DropdownMenu / ActionMenu" wide>
                <div className="ds-row">
                  <DropdownMenu
                    label="排序"
                    trigger={
                      <Button
                        variant="secondary"
                        icon={<Icon name="sort" size={14} />}
                      >
                        添加时间
                      </Button>
                    }
                    items={[
                      { key: "added", label: "添加时间", onSelect: () => {} },
                      { key: "year", label: "发行年份", onSelect: () => {} },
                      { key: "rating", label: "我的评分", onSelect: () => {} },
                    ]}
                  />
                  <ActionMenu
                    items={[
                      {
                        key: "edit",
                        label: "编辑",
                        icon: <Icon name="edit" size={14} />,
                        onSelect: () => {},
                      },
                      {
                        key: "copy",
                        label: "复制编号",
                        icon: <Icon name="tag" size={14} />,
                        onSelect: () => {},
                      },
                      { key: "sep", label: "", separator: true },
                      {
                        key: "archive",
                        label: "归档",
                        icon: <Icon name="folder" size={14} />,
                        danger: true,
                        onSelect: () => {},
                      },
                    ]}
                  />
                </div>
                <span className="ds-muted">
                  键盘可上下移动；选中或 Esc 后把焦点还给触发按钮。
                </span>
              </Demo>
            </div>
          </DocsSection>

          <DocsSection
            id="ds-navigation"
            kicker="Components"
            title="导航"
            description="滑动下划线 Tabs、胶囊 Tabs、SectionNav、面包屑和 Pager。"
          >
            <div className="ds-grid">
              <Demo label="Breadcrumb" wide>
                <Breadcrumb
                  separator="›"
                  items={[
                    { label: "片库", href: "#ds-navigation" },
                    { label: "有码", href: "#ds-navigation" },
                    { label: "NSFS-118 不道德！…" },
                  ]}
                />
                <Breadcrumb
                  items={[
                    { label: "管理端", href: "#ds-navigation" },
                    { label: "影片资料库" },
                  ]}
                />
              </Demo>
              <Demo label="Tabs · underline" wide>
                <Tabs defaultValue="overview" variant="underline">
                  <TabsList label="影片视图">
                    <TabsTrigger value="overview">概览</TabsTrigger>
                    <TabsTrigger value="versions">版本</TabsTrigger>
                    <TabsTrigger value="credits">演员</TabsTrigger>
                  </TabsList>
                  <TabsPanel value="overview">
                    <p className="ds-muted">影片基础资料、简介与分类。</p>
                  </TabsPanel>
                  <TabsPanel value="versions">
                    <p className="ds-muted">播放版本与文件状态。</p>
                  </TabsPanel>
                  <TabsPanel value="credits">
                    <p className="ds-muted">演员、导演与系列关系。</p>
                  </TabsPanel>
                </Tabs>
              </Demo>
              <Demo label="Tabs · pill" wide>
                <Tabs defaultValue="all" variant="pill">
                  <TabsList label="筛选范围">
                    <TabsTrigger value="all">全部</TabsTrigger>
                    <TabsTrigger value="present">在线</TabsTrigger>
                    <TabsTrigger value="offline">离线</TabsTrigger>
                  </TabsList>
                  <TabsPanel value="all">
                    <p className="ds-muted">全部文件。</p>
                  </TabsPanel>
                  <TabsPanel value="present">
                    <p className="ds-muted">已核验在线。</p>
                  </TabsPanel>
                  <TabsPanel value="offline">
                    <p className="ds-muted">媒体盘离线。</p>
                  </TabsPanel>
                </Tabs>
              </Demo>
              <Demo label="SectionNav" wide>
                <SectionNav
                  className="ds-section-nav"
                  label="影片分区"
                  items={navItems}
                  active={nav}
                  onSelect={setNav}
                />
                <span className="ds-muted">
                  当前分区：{navItems.find((item) => item.id === nav)?.label}
                </span>
              </Demo>
              <Demo label="Pager" wide>
                <Pager
                  page={page}
                  pageSize={10}
                  total={42}
                  onChange={setPage}
                />
              </Demo>
            </div>
          </DocsSection>

          <DocsSection
            id="ds-sortable"
            kicker="Utilities"
            title="拖拽排序"
            description="useSortable 只负责 HTML5 拖拽状态；键盘排序和触屏替代仍由调用方保留。"
          >
            <Demo label="Sortable list" wide>
              <ul className="ds-sortable">
                {sortableItems.map((item, index) => (
                  <li key={item} {...sortable.getItemProps(index)}>
                    <span className="ds-drag" aria-hidden="true">
                      ⠿
                    </span>
                    <span>{item}</span>
                    <code>{String(index + 1).padStart(2, "0")}</code>
                  </li>
                ))}
              </ul>
            </Demo>
          </DocsSection>

          <section className="ds-next">
            <span className="ds-kicker">Next</span>
            <h2>下一步</h2>
            <p>
              P1 / P2 原语已经进入 <code>@video-x/ui</code>
              ；下一批是 props/用法表、视觉基线、按需 CSS
              和观看端迁移。业务区块保持在各端应用里。
            </p>
          </section>
        </main>
      </div>

      {modal && (
        <Modal
          className="viewer-create-folder"
          title="核对当前资料"
          close={() => setModal(false)}
        >
          <div className="ds-stack">
            <Field label="作品标题" htmlFor="ds-modal-title">
              <Input id="ds-modal-title" defaultValue="沙丘：第二部" />
            </Field>
            <p className="ds-muted">
              确认后会保存当前修改并返回详情。Esc 关闭不会丢失已输入内容。
            </p>
            <div className="ds-row ds-row-end">
              <Button variant="ghost" onClick={() => setModal(false)}>
                取消
              </Button>
              <Button variant="primary" onClick={() => setModal(false)}>
                保存
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
