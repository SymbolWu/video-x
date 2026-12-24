import { useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Card,
  Empty,
  Icon,
  PageHeader,
  PageLayout,
  SearchField,
  SectionHeader,
  Skeleton,
  Tag,
} from "@video-x/glass-ui";
import { useDictionary } from "./useDictionary";
import {
  TagCategories,
  TagButton,
  normalizeSearch,
  compareTopics,
} from "./TagControls";
import { TagEditor, type TagAction } from "./TagEditor";
import "./tag-page.css";

type Category = Schemas["Category"];
type Entry = Schemas["DictionaryEntry"];
type Topic = Schemas["TagTopic"];

function groupTopics(
  topics: Topic[],
  entries: Entry[],
  category: string,
  term: string,
) {
  const search = normalizeSearch(term);
  const matches = (name: string) => normalizeSearch(name).includes(search);
  const members = new Map<string, Entry[]>();
  for (const item of entries) {
    if (item.kind !== "tag" || item.categoryId !== category || !item.topicId)
      continue;
    const rows = members.get(item.topicId) ?? [];
    rows.push(item);
    members.set(item.topicId, rows);
  }
  return topics
    .filter((topic) => topic.categoryId === category)
    .sort((a, b) => compareTopics(a.name, b.name))
    .flatMap((topic) => {
      const all = members.get(topic.id) ?? [];
      const match = matches(topic.name);
      const tags = match ? all : all.filter((item) => matches(item.name));
      return tags.length || match ? [{ topic, tags }] : [];
    });
}

export function TagPage({
  categories,
}: {
  categories: UseQueryResult<Category[]>;
}) {
  const dictionary = useDictionary();
  const topics = useQuery({
    queryKey: ["tag-topics"],
    queryFn: () => unwrap(api.GET("/api/tag-topics")),
  });
  const [selectedId, choose] = useState<string>();
  const [term, search] = useState("");
  const [action, open] = useState<TagAction>();
  const cats = categories.data ?? [];
  const active = cats.find((c) => c.id === selectedId) ?? cats[0];
  const category = active?.id ?? "";
  const results = groupTopics(
    topics.data ?? [],
    dictionary.data ?? [],
    category,
    term,
  );
  const count = results.reduce((sum, g) => sum + g.tags.length, 0);
  const error = categories.error ?? dictionary.error ?? topics.error;
  const loading =
    categories.isPending || dictionary.isPending || topics.isPending;
  function refresh() {
    if (categories.error) void categories.refetch();
    void topics.refetch();
    void dictionary.refetch();
  }

  return (
    <section className="tag-page glass-ui-controls">
      <PageLayout
        header={
          <PageHeader
            title="标签"
            description={
              !loading && !error
                ? results.length + " 个主题 · " + count + " 个标签"
                : undefined
            }
            actions={
              <Button
                variant="primary"
                icon={<Icon name="plus" size={16} />}
                disabled={!cats.length || loading || !!error}
                onClick={() => open({ kind: "topic", categoryId: category })}
              >
                新增主题
              </Button>
            }
          />
        }
        filters={
          <div className="tag-toolbar">
            {active && (
              <TagCategories
                options={cats.map((c) => ({ value: c.id, label: c.name }))}
                value={category}
                change={choose}
              />
            )}
            <SearchField
              label="搜索主题或标签"
              placeholder="搜索主题或标签"
              value={term}
              onValueChange={search}
              maxLength={120}
            />
          </div>
        }
      >
        {error ? (
          <Alert
            tone="danger"
            title="无法读取标签"
            action={<Button onClick={refresh}>重试</Button>}
          >
            {error.message}
          </Alert>
        ) : loading ? (
          <Skeleton rows={6} label="正在读取标签" />
        ) : !results.length ? (
          <Empty
            title={
              term.trim()
                ? "没有匹配的主题或标签"
                : cats.length
                  ? "暂无主题"
                  : "请先新增分类"
            }
            action={
              term.trim() ? (
                <Button onClick={() => search("")}>清除搜索</Button>
              ) : undefined
            }
          />
        ) : (
          <Card ariaLabel={active?.name}>
            {results.map(({ topic, tags }) => (
              <section
                className="tag-topic"
                key={topic.id}
                aria-label={topic.name}
                id={"topic-" + topic.id}
              >
                <SectionHeader
                  title={topic.name}
                  description={String(tags.length)}
                  actions={
                    <div className="topic-actions">
                      {!topic.isEnabled && <Tag variant="status">已禁用</Tag>}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="topic-edit"
                        aria-label={"编辑主题 " + topic.name}
                        icon={<Icon name="edit" size={14} />}
                        onClick={() =>
                          open({
                            kind: "topic",
                            categoryId: topic.categoryId,
                            topic,
                          })
                        }
                      >
                        编辑
                      </Button>
                      {topic.isEnabled && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="topic-add"
                          aria-label={"在" + topic.name + "下新增标签"}
                          icon={<Icon name="plus" size={15} />}
                          onClick={() => open({ kind: "tag", topic })}
                        >
                          新增标签
                        </Button>
                      )}
                    </div>
                  }
                />
                {tags.length ? (
                  <div className="topic-tags">
                    {tags.map((item) => (
                      <TagButton
                        key={item.id}
                        label={"编辑标签 " + item.name}
                        inactive={!item.isVisible || !topic.isEnabled}
                        onClick={() => open({ kind: "tag", topic, item })}
                      >
                        <span>{item.name}</span>
                        <small>
                          {!item.isVisible ? "已禁用" : item.workCount + " 部"}
                        </small>
                      </TagButton>
                    ))}
                  </div>
                ) : (
                  <span className="empty-topic">暂无标签</span>
                )}
              </section>
            ))}
          </Card>
        )}
      </PageLayout>
      {action && (
        <TagEditor
          action={action}
          categories={cats}
          topics={topics.data ?? []}
          close={() => open(undefined)}
          saved={(categoryId, topicId, names) => {
            choose(categoryId);
            if (
              !names.some((name) =>
                normalizeSearch(name).includes(normalizeSearch(term)),
              )
            )
              search("");
            open(undefined);
            requestAnimationFrame(() =>
              document
                .getElementById("topic-" + topicId)
                ?.scrollIntoView({ block: "nearest" }),
            );
          }}
        />
      )}
    </section>
  );
}
