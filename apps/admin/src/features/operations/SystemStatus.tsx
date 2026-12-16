import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { api, unwrap } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Card,
  Icon,
  PageHeader,
  PageLayout,
  Progress,
  Skeleton,
  Tag,
  type Tone,
} from "@video-x/glass-ui";
import { QueueContext } from "../intake/QueueContext";
import { queueControls } from "../intake/QueueControls";
import "./system-status.css";
import { StoragePicker, useStorage } from "../storage/StoragePicker";
import { formatBytes as bytes } from "../../shared/formatBytes";
import { JavdbConnection } from "./JavdbConnection";

function Line({
  title,
  detail,
  tag,
  tone = "neutral",
}: {
  title: string;
  detail: string;
  tag: string;
  tone?: Tone;
}) {
  return (
    <div className="sys-line">
      <div>
        <strong>{title}</strong>
        <p>{detail}</p>
      </div>
      <Tag variant="status" tone={tone} dot>
        {tag}
      </Tag>
    </div>
  );
}
function Space({
  name,
  space,
}: {
  name: string;
  space: { used: number; total: number; available: number };
}) {
  return (
    <div className="sys-space">
      <Progress
        label={name + "已用空间"}
        value={Math.round((100 * space.used) / (space.total || 1))}
      />
      <div>
        <span>
          已用 {bytes(space.used)} / {bytes(space.total)}
        </span>
        <span>可用 {bytes(space.available)}</span>
      </div>
    </div>
  );
}
function StatusCard({
  name,
  icon,
  children,
}: {
  name: string;
  icon: "folder" | "activity" | "settings";
  children: ReactNode;
}) {
  return (
    <Card
      ariaLabel={name}
      title={
        <span className="sys-heading">
          <Icon name={icon} size={17} />
          {name}
        </span>
      }
    >
      {children}
    </Card>
  );
}
export function SystemStatus() {
  const storage = useStorage(),
    [picking, pick] = useState(false),
    [saved, notice] = useState("");
  const query = useQuery({
    queryKey: ["operations", "status"],
    refetchInterval: 15000,
    queryFn: async () => {
      const time = performance.now();
      const status = await unwrap(api.GET("/api/system/status"));
      return { status, latency: Math.round(performance.now() - time) };
    },
  });
  const s = query.data?.status;
  const usesWorkspaceInbox =
    !!s?.mediaRoots?.length && s.mediaRoots.every((disk) => disk.playbackOnly);
  const rootLabels: Record<string, string> = {
    online: "已连接",
    offline: "离线或缺少标识",
    mismatch: "盘标识不符",
    unregistered: "待登记",
  };
  return (
    <section className="sys-page glass-ui-controls">
      <PageLayout
        header={
          <PageHeader
            title="系统状态"
            description={
              s
                ? "最近检查 " +
                  new Date(s.checkedAt).toLocaleTimeString("zh-CN")
                : undefined
            }
            actions={
              <Button
                icon={<Icon name="refresh" size={16} />}
                disabled={query.isFetching}
                onClick={() => void query.refetch()}
              >
                刷新
              </Button>
            }
          />
        }
      >
        {query.error && (
          <Alert tone="danger" title="系统状态读取失败">
            {query.error.message}
          </Alert>
        )}
        {query.isPending && <Skeleton rows={6} label="正在读取系统状态" />}
        {s && (
          <div className="sys-grid">
            <div className="sys-column">
              <StatusCard name="媒体存储" icon="folder">
                <Line
                  title="录入工作区"
                  detail={s.media.path + " · 下载暂存与整理入库"}
                  tag={rootLabels[s.media.state] ?? "未知"}
                  tone={s.media.state === "online" ? "success" : "warning"}
                />
                <div className="sys-line">
                  <div>
                    <strong>下载目录</strong>
                    <p>
                      {storage.data?.inbox
                        ? [storage.data.volume, storage.data.inbox].join(" / ")
                        : "尚未选择"}
                    </p>
                    {usesWorkspaceInbox && (
                      <p>本环境从独立录入工作区选择下载目录。</p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    disabled={
                      !storage.data?.volume &&
                      !storage.data?.inboxVolumes?.length
                    }
                    onClick={() => {
                      notice("");
                      pick(true);
                    }}
                  >
                    选择下载目录
                  </Button>
                </div>
                {storage.error && (
                  <Alert
                    tone="danger"
                    action={
                      <Button size="sm" onClick={() => void storage.refetch()}>
                        重试
                      </Button>
                    }
                  >
                    {storage.error.message}
                  </Alert>
                )}
                {saved && <Alert tone="success">{saved}</Alert>}
                {picking && (
                  <QueueContext.Provider value={queueControls}>
                    <StoragePicker
                      configure
                      close={() => pick(false)}
                      finished={(msg) => {
                        pick(false);
                        notice(msg);
                      }}
                    />
                  </QueueContext.Provider>
                )}
                <Line
                  title="待发布草稿"
                  detail="已保存到录入工作台"
                  tag={s.pending + " 条"}
                />
                <Line
                  title="图片存储"
                  detail={
                    s.art.path +
                    " · 封面、剧照与头像等 · 已登记 " +
                    bytes(s.art.bytes)
                  }
                  tag={
                    s.art.state === "writable"
                      ? "可写"
                      : s.art.state === "readonly"
                        ? "只读"
                        : "目录不可用"
                  }
                  tone={s.art.state === "writable" ? "success" : "warning"}
                />
              </StatusCard>
              <StatusCard name="影片盘" icon="folder">
                <div className="sys-disks">
                  {s.mediaRoots === undefined ? (
                    <p>暂未获得影片盘状态。</p>
                  ) : s.mediaRoots.length === 0 ? (
                    <p>未配置单独的影片盘。</p>
                  ) : (
                    <ul>
                      {s.mediaRoots.map((disk) => (
                        <li key={disk.path}>
                          <Line
                            title={disk.name}
                            detail={
                              disk.path +
                              (disk.playbackOnly ? " · 仅供播放读取" : "")
                            }
                            tag={
                              disk.state === "online"
                                ? "可读取"
                                : (rootLabels[disk.state] ?? "未知")
                            }
                            tone={
                              disk.state === "online" ? "success" : "warning"
                            }
                          />
                          {disk.space ? (
                            <>
                              <Space name={disk.name} space={disk.space} />
                              {disk.capacityCheckedAt && (
                                <p>
                                  容量采样{" "}
                                  {new Date(
                                    disk.capacityCheckedAt,
                                  ).toLocaleTimeString("zh-CN")}
                                </p>
                              )}
                            </>
                          ) : disk.state === "online" ? (
                            <p>暂无可信的容量读数</p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </StatusCard>
            </div>
            <div className="sys-column">
              <StatusCard name="服务与恢复" icon="settings">
                <Line
                  title="API"
                  detail={"状态请求往返 " + query.data!.latency + " ms"}
                  tag={query.isError ? "上次读数" : "已响应"}
                  tone={query.isError ? "warning" : "success"}
                />
                <Line
                  title="后台 Worker"
                  detail={
                    s.worker?.lastSeen
                      ? "最近心跳 " +
                        new Date(s.worker.lastSeen).toLocaleTimeString("zh-CN")
                      : "等待队列消费者心跳"
                  }
                  tag={
                    s.worker === null
                      ? "未知"
                      : s.worker.count
                        ? s.worker.count + " 个在线"
                        : "未检测到"
                  }
                  tone={s.worker?.count ? "success" : "warning"}
                />
                <Line
                  title="PostgreSQL"
                  detail={s.postgres}
                  tag="查询成功"
                  tone="success"
                />
                <Line
                  title="FFprobe / FFmpeg"
                  detail={
                    "FFprobe " +
                    (s.ffprobe ?? "不可用") +
                    " · FFmpeg " +
                    (s.ffmpeg ?? "不可用")
                  }
                  tag={s.ffprobe && s.ffmpeg ? "可用" : "需检查"}
                  tone={s.ffprobe && s.ffmpeg ? "success" : "warning"}
                />
                <Line
                  title="在线抓取插件"
                  detail={s.sources.join("、") || "尚未注册抓取插件"}
                  tag={s.sources.length ? "已注册" : "未配置"}
                  tone={s.sources.length ? "neutral" : "warning"}
                />
                {s.sources.includes("JavDB") && <JavdbConnection />}
              </StatusCard>
              <StatusCard name="发布与运行" icon="activity">
                <Line
                  title="当前版本"
                  detail={"video-x " + s.version}
                  tag={s.compose ? "Docker Compose" : "Node.js"}
                />
                <Line
                  title="自动恢复"
                  detail={
                    s.compose
                      ? "项目容器策略 unless-stopped · Mac 登录启动需宿主验收"
                      : "Mac 登录后恢复需由宿主配置并验收"
                  }
                  tag="待验证"
                  tone="warning"
                />
                <Line
                  title="访问范围"
                  detail={
                    "API 监听 " +
                    s.listenHost +
                    " · 允许的 Web 来源 " +
                    (s.origins.join("、") || "无")
                  }
                  tag="当前配置"
                />
              </StatusCard>
            </div>
          </div>
        )}
      </PageLayout>
    </section>
  );
}
