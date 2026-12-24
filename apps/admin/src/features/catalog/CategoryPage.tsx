import { CreatedAt } from "../../shared/CreatedAt";
import { useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Empty,
  Icon,
  PageHeader,
  PageLayout,
  Skeleton,
  Table,
  Tag,
} from "@video-x/glass-ui";
import { CategoryEditor, type CategoryAction } from "./CategoryEditor";
import "./category-page.css";

type Category = Schemas["Category"];

export function CategoryPage({ query }: { query: UseQueryResult<Category[]> }) {
  const [action, setAction] = useState<CategoryAction>();
  const rows = query.data ?? [];
  const names = new Map(rows.map((row) => [row.id, row.name]));
  return (
    <section className="category-page glass-ui-controls">
      <PageLayout
        header={
          <PageHeader
            title="分类"
            description={query.data && rows.length + " 个"}
            actions={
              <Button
                variant="primary"
                icon={<Icon name="plus" size={16} />}
                onClick={() => setAction({ kind: "create" })}
              >
                新增分类
              </Button>
            }
          />
        }
      >
        {query.error && (
          <Alert
            title="分类读取失败"
            tone="danger"
            action={
              <Button
                loading={query.isFetching}
                onClick={() => void query.refetch()}
              >
                重试
              </Button>
            }
          >
            {query.error.message}
          </Alert>
        )}
        {(query.data || query.isPending) && (
          <Table<Category>
            label="分类列表"
            rowKey={(row) => row.id}
            rows={rows}
            empty={
              query.isPending ? (
                <Skeleton rows={5} label="正在加载分类" />
              ) : (
                <Empty title="暂无分类" />
              )
            }
            columns={[
              {
                key: "name",
                title: "分类名称",
                render: (row) => {
                  const parent = row.parentId && names.get(row.parentId);
                  return (
                    <div className="category-name">
                      {parent && <span>{parent}</span>}
                      <strong>{row.name}</strong>
                    </div>
                  );
                },
              },
              {
                key: "visible",
                title: "状态",
                render: (row) => (
                  <Tag
                    variant="status"
                    tone={row.isVisible ? "success" : "neutral"}
                    dot
                  >
                    {row.isVisible ? "显示" : "隐藏"}
                  </Tag>
                ),
              },
              {
                key: "createdAt",
                title: "创建时间",
                render: (row) => <CreatedAt value={row.createdAt} />,
              },
              {
                key: "actions",
                title: "操作",
                align: "center",
                render: (row) => {
                  const toggle = row.isVisible ? "隐藏" : "显示";
                  return (
                    <div className="category-actions">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={"编辑分类名称 " + row.name}
                        icon={<Icon name="edit" size={15} />}
                        onClick={() => setAction({ kind: "edit", row })}
                      >
                        <span>编辑</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="category-visibility"
                        aria-label={toggle + "分类 " + row.name}
                        icon={
                          <Icon
                            name={row.isVisible ? "eyeOff" : "eye"}
                            size={16}
                          />
                        }
                        onClick={() => setAction({ kind: "visibility", row })}
                      >
                        <span>{toggle}</span>
                      </Button>
                    </div>
                  );
                },
              },
            ]}
          />
        )}
      </PageLayout>
      {action && (
        <CategoryEditor action={action} close={() => setAction(undefined)} />
      )}
    </section>
  );
}
