import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";
import sampleImage from "../../design-system/assets/glass-chrome.webp";

export default {
  examples: [
    {
      title: "图片与名字首字",
      preview: (
        <div className="glass-demo-actions">
          <UI.Avatar name="样例头像" src={sampleImage} />
          <UI.Avatar name="陈小青" />
          <UI.Avatar name="图片加载失败" src="data:image/png;base64," />
        </div>
      ),
      code: '<Avatar name="样例头像" src={avatarUrl} />\n<Avatar name="陈小青" />',
    },
    {
      title: "不同尺寸",
      preview: (
        <div className="glass-demo-actions">
          <UI.Avatar name="陈小青" size={24} />
          <UI.Avatar name="陈小青" />
          <UI.Avatar name="陈小青" size={52} />
        </div>
      ),
      code: '<>\n  <Avatar name="陈小青" size={24} />\n  <Avatar name="陈小青" />\n  <Avatar name="陈小青" size={52} />\n</>',
    },
  ],
  props: [
    ["name", "string", "必填", "无障碍名称，缺图时显示名字首字"],
    ["src", "string", "—", "头像图片地址"],
    ["size", "number", "36", "直径，单位 px"],
  ],
} satisfies ComponentReference;
