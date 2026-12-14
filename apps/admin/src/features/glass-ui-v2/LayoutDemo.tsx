import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  Avatar,
  Breadcrumb,
  Button,
  Empty,
  Icon,
  Popover,
  SearchField,
  Segmented,
} from "@video-x/glass-ui";
import {
  AppShell,
  SideMenu,
  TopBar,
  type SideMenuProps,
  type TopBarProps,
} from "@video-x/glass-ui/v2";
import { LibrarySource, ShellBrand } from "../../shared/ShellBrand";
import { ActorTile, FilmTile, SampleDialog } from "./SampleCards";
import { ViewerTools } from "./ViewerTools";
import { PlayerDemo } from "./PlayerDemo";
import { useSamples } from "./useSamples";
import "./layout.css";

type Mode = "admin" | "viewer";

function useMenu(
  activeKey: string,
  onSelect: (key: string) => void,
): SideMenuProps {
  const { movies, actors, favorites, checkpoints } = useSamples();
  return {
    label: "管理端导航",
    activeKey,
    onSelect,
    brand: (collapsed) => <ShellBrand collapsed={collapsed} />,
    footer: (collapsed) => <LibrarySource collapsed={collapsed} />,
    groups: [
      {
        title: "资料管理",
        items: [
          {
            key: "films",
            label: "影片资料库",
            icon: "film",
            count: movies.length,
          },
          {
            key: "actors",
            label: "演员资料",
            icon: "users",
            count: actors.length,
          },
        ],
      },
      {
        title: "个人空间",
        items: [
          {
            key: "favorites",
            label: "我的收藏",
            icon: "heart",
            count: favorites.length,
          },
          {
            key: "history",
            label: "观看记录",
            icon: "queue",
            count: checkpoints.size,
          },
        ],
      },
    ],
  };
}

export function MenuDemo() {
  const [page, setPage] = useState("films");
  const menu = useMenu(page, setPage);
  return (
    <div className="layout-menus">
      <SideMenu {...menu} label="展开菜单" />
      <SideMenu {...menu} label="收起菜单" collapsed />
    </div>
  );
}

const destinations = [
  { key: "discover", label: "发现", icon: "discover" },
  { key: "films", label: "片库", icon: "library" },
  { key: "favorites", label: "收藏", icon: "heart" },
] as const;

function ViewerNav({ page, go }: { page: string; go: (key: string) => void }) {
  const activeIndex = destinations.findIndex(({ key }) => key === page);
  return (
    <nav
      className="layout-nav"
      aria-label="观看端导航"
      style={{ "--nav-index": activeIndex } as CSSProperties}
    >
      {destinations.map(({ key, label, icon }) => (
        <button
          type="button"
          key={key}
          aria-current={key === page ? "page" : undefined}
          onClick={() => go(key)}
        >
          <Icon name={icon} size={16} />
          {label}
        </button>
      ))}
    </nav>
  );
}

export function LayoutScene({
  mode,
  controls,
  standalone = false,
  barOnly = false,
}: {
  mode: Mode;
  controls: ReactNode;
  standalone?: boolean;
  barOnly?: boolean;
}) {
  const admin = mode === "admin";
  const stage = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(admin ? "films" : "discover");
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<"default" | "rating">("default");
  const {
    movies,
    actors,
    current,
    favorites,
    checkpoints,
    saved,
    setSaved,
    play,
    playInCinema,
  } = useSamples();
  const people = page === "actors";
  const discovery = page === "discover";
  function go(next: string) {
    setPage(next);
    setQuery("");
    setSaved(undefined);
  }
  function playHere(id: string) {
    if (barOnly) return playInCinema(id);
    go("discover");
    play(id);
    stage.current?.querySelector(".g2-app-content")?.scrollTo(0, 0);
  }
  const menu = useMenu(page, go);
  const group = menu.groups.find(({ items }) =>
    items.some((item) => item.key === page),
  );
  const title = admin
    ? group?.items.find((item) => item.key === page)?.label
    : destinations.find((item) => item.key === page)?.label;
  const keyword = query.trim().toLowerCase();
  const match = (name: string) => name.toLowerCase().includes(keyword);
  const films = movies.filter((item) => {
    if (!match(item.title)) return false;
    if (page === "favorites") return favorites.includes(item.id);
    if (page === "history") return checkpoints.has(item.id);
    return !discovery || item.id !== current.id;
  });
  if (order === "rating") films.sort((a, b) => b.rating - a.rating);
  const results = people
    ? actors
        .filter((item) => match(item.name))
        .map((item) => <ActorTile key={item.id} item={item} variant="admin" />)
    : films.map((item) => (
        <FilmTile
          key={item.id}
          item={item}
          variant={admin ? "admin" : "landscape"}
        />
      ));
  const topBar: TopBarProps = {
    leading: admin ? (
      <Breadcrumb items={[{ label: group?.title }, { label: title }]} />
    ) : (
      <ShellBrand />
    ),
    navigation: !admin && <ViewerNav page={page} go={go} />,
    actions: (
      <>
        {admin ? (
          <SearchField
            label="搜索当前资料"
            placeholder={people ? "搜索演员" : "搜索片名"}
            value={query}
            onValueChange={(value) => {
              setSaved(undefined);
              setQuery(value);
            }}
          />
        ) : (
          <ViewerTools standalone={standalone} onPlay={playHere} />
        )}
        <Popover
          label="预览外观"
          align="end"
          trigger={
            <Button
              aria-label="设置预览外观"
              tooltip=""
              icon={
                <Avatar name="本地用户" src={actors[0]?.portrait} size={28} />
              }
            />
          }
        >
          <div className="layout-appearance">
            <strong>预览外观</strong>
            {controls}
          </div>
        </Popover>
        {standalone && (
          <Button
            size="sm"
            href="#component-app-shell"
            aria-label="返回组件库"
            icon={<Icon name="close" size={17} />}
          />
        )}
      </>
    ),
  };
  const content = (
    <>
      {discovery && !barOnly && <PlayerDemo />}
      <section className="studio-section layout-results">
        <header>
          <h2>
            {discovery ? "更多影片" : title} <span>{results.length}</span>
          </h2>
          {!people && !discovery && (
            <Segmented
              label="影片排序"
              value={order}
              onValueChange={setOrder}
              options={[
                { value: "default", label: "默认" },
                { value: "rating", label: "高分优先" },
              ]}
            />
          )}
        </header>
        {admin && saved && <p role="status">已保存「{saved}」</p>}
        {results.length ? (
          <div className="layout-grid" data-featured={discovery || undefined}>
            {results}
          </div>
        ) : (
          <Empty
            title={keyword ? "没有匹配的资料" : "还没有收藏"}
            action={
              keyword ? (
                <Button onClick={() => setQuery("")}>清除搜索</Button>
              ) : (
                <Button onClick={() => go("films")}>浏览影片</Button>
              )
            }
          />
        )}
      </section>
    </>
  );
  return (
    <div
      ref={stage}
      className="layout-stage"
      data-standalone={standalone}
      data-mode={mode}
    >
      {barOnly ? (
        <>
          <TopBar {...topBar} />
          <div className="g2-app-content layout-bar-content">{content}</div>
        </>
      ) : (
        <AppShell sideMenu={admin ? menu : undefined} topBar={topBar}>
          {content}
        </AppShell>
      )}
      <SampleDialog onPlay={playHere} />
    </div>
  );
}

export function LayoutDemo({
  barOnly = false,
  controls,
}: {
  barOnly?: boolean;
  controls: ReactNode;
}) {
  const [mode, setMode] = useState<Mode>("admin");
  const [phone, setPhone] = useState(false);
  const { setSaved } = useSamples();
  return (
    <div className="layout-demo">
      <div className="layout-controls">
        <Segmented
          label="布局示例"
          value={mode}
          options={[
            { value: "admin", label: "管理端" },
            { value: "viewer", label: "观看端" },
          ]}
          onValueChange={(next) => {
            setSaved(undefined);
            setMode(next);
          }}
        />
        <div>
          <Button
            size="sm"
            variant="ghost"
            aria-pressed={phone}
            onClick={() => setPhone(!phone)}
          >
            {phone ? "自适应" : "窄屏预览"}
          </Button>
          <Button
            size="sm"
            href={"#layout-" + mode}
            icon={<Icon name="upRight" size={15} />}
          >
            独立预览
          </Button>
        </div>
      </div>
      <div className="layout-frame" data-phone={phone}>
        <LayoutScene
          key={mode}
          mode={mode}
          barOnly={barOnly}
          controls={controls}
        />
      </div>
    </div>
  );
}
