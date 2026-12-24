import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

export default {
  examples: [
    {
      title: "页面空状态",
      description: "列表没有匹配结果时，居中显示原因和可执行的下一步。",
      preview: (
        <UI.Empty
          variant="page"
          icon={<UI.Icon name="search" size={28} />}
          title="没有符合条件的影片"
          action={
            <UI.Button href="#component-search-field">查看搜索示例</UI.Button>
          }
        />
      ),
      code: '<Empty variant="page" title="没有符合条件的影片" icon={<Icon name="search" size={28} />} action={<Button onClick={reset}>清除搜索与筛选</Button>} />',
    },
    { title: "基础空状态", preview: <UI.Empty />, code: "<Empty />" },
    {
      title: "说明与下一步",
      preview: (
        <UI.Empty
          title="暂无草稿"
          description="新建草稿后，可以在录入列表核对资料。"
          action={
            <UI.Button variant="primary" href="#scenarios">
              查看录入示例
            </UI.Button>
          }
        />
      ),
      code: '<Empty\n  title="暂无草稿"\n  description="新建草稿后，可以在录入列表核对资料。"\n  action={\n    <Button variant="primary" href="#scenarios">\n      查看录入示例\n    </Button>\n  }\n/>',
    },
  ],
  props: [
    [
      "variant",
      '"default" | "page"',
      '"default"',
      "页面模式居中排列，行距 8 px",
    ],
    ["icon", "ReactNode", "文件夹图标", "自定义图标，传 null 隐藏"],
    [
      "role",
      '"alert" | "status"',
      "—",
      "需要读屏播报时指定，加载指示器已有自身的状态语义",
    ],
    ["title", "ReactNode", '"暂无数据"', "主要说明"],
    ["description", "string", "—", "为空原因或后续操作提示"],
    ["action", "ReactNode", "—", "添加、清空等下一步"],
  ],
} satisfies ComponentReference;
