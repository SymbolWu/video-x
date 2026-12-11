import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

export default {
  examples: [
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
    ["title", "string", '"暂无数据"', "主要说明"],
    ["description", "string", "—", "为空原因或后续操作提示"],
    ["action", "ReactNode", "—", "添加、清空等下一步"],
  ],
} satisfies ComponentReference;
