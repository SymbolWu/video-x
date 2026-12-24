export const categories = [
  {
    id: "general",
    label: "通用",
    components: [
      ["Button", "按钮", "主操作、图标按钮、链接按钮、禁用与加载"],
      ["Icon", "图标", "项目内全部线性图标"],
      ["Typography", "排版", "字号、标题与次要文字"],
    ],
  },
  {
    id: "layout",
    label: "布局",
    components: [
      ["PageLayout", "页面布局", "页头、工具栏和数据区"],
      ["PageHeader", "页头", "主标题与页面操作"],
      ["SectionHeader", "区块标题", "区块说明与操作"],
      ["Divider", "分割线", "横向与纵向分隔"],
    ],
  },
  {
    id: "navigation",
    label: "导航",
    components: [
      ["Breadcrumb", "面包屑", "层级路径"],
      ["DropdownMenu", "下拉菜单", "操作菜单和危险项"],
      ["Pagination", "分页", "完整与简洁分页"],
      ["SectionNav", "分区导航", "分区锚点"],
      ["Tabs", "标签页", "同一区域切换内容"],
    ],
  },
  {
    id: "entry",
    label: "数据录入",
    components: [
      ["Field", "表单字段", "标签、提示与错误"],
      ["Input", "输入框", "单行文本和无边框"],
      ["Textarea", "多行输入框", "多行文本和自动高度"],
      ["SearchField", "搜索框", "提交关键词与清空"],
      ["Checkbox", "复选框", "独立多选"],
      ["Radio", "单选框", "同组单选"],
      ["Switch", "开关", "立即切换开关状态"],
      ["ChoiceCard", "选项卡片", "带说明的单选"],
      ["Select", "选择器", "单选下拉、尺寸与关键词筛选"],
      ["DatePicker", "日期选择", "日历与键盘输入"],
      ["FilePicker", "文件选择", "从本机选择文件"],
      ["Slider", "滑动输入条", "数值范围、步长和进度"],
    ],
  },
  {
    id: "display",
    label: "数据展示",
    components: [
      ["Table", "表格", "固定列、选择和横向滚动"],
      ["Tree", "目录树", "展开、选中与勾选"],
      ["Card", "卡片", "带标题和操作的内容容器"],
      ["Avatar", "头像", "图片与名字首字"],
      ["Badge", "徽标", "数字计数、溢出上限和消息红点"],
      ["Tag", "标签", "语义色、状态圆点、媒体属性与可移除标签"],
      ["Descriptions", "描述列表", "查看资料字段"],
      ["Tooltip", "文字提示", "悬浮、焦点和方向"],
      ["Popover", "弹出层", "展示可操作内容"],
      ["Segmented", "分段选择", "切换列表和视图"],
      ["ImagePreview", "图片预览", "查看剧照组"],
      ["Collapse", "折叠面板", "展开次要信息"],
    ],
  },
  {
    id: "feedback",
    label: "反馈",
    components: [
      ["Modal", "弹窗", "表单、嵌套弹窗和确认对话框"],
      ["Drawer", "抽屉与底部面板", "从左右侧和底部打开"],
      ["Alert", "提示条", "提示、警告、失败与重试"],
      ["Empty", "空状态", "缺少数据与下一步"],
      ["Skeleton", "骨架屏", "等待内容加载"],
      ["Spinner", "加载指示器", "等待短时操作"],
      ["Progress", "进度条", "显示已知进度"],
      ["Toast", "全局提示", "操作结果、底部提示和重试"],
    ],
  },
  {
    id: "other",
    label: "其他",
    components: [
      ["AppearanceControls", "外观设置", "切换深浅主题和主色"],
      ["useSortable", "排序 Hook", "拖拽与按钮重排"],
    ],
  },
] as const;

export function componentHref(name: string) {
  const slug = name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
  return "#component-" + slug;
}

export const components = categories.flatMap(({ components }) => [
  ...components,
]);
export type ComponentName = (typeof components)[number][0];

export function resolvePreviewHash(hash: string) {
  if (hash === "#glass") return "#materials";
  if (hash === "#component-segmented-control")
    return componentHref("Segmented");
  if (hash === "#component-icon-button" || hash === "#component-button-link")
    return componentHref("Button");
  if (hash === "#component-combobox") return componentHref("Select");
  if (hash === "#component-confirm-dialog") return componentHref("Modal");
  if (!hash.startsWith("#components-")) return hash;
  const category = categories.find(({ id }) => hash === "#components-" + id);
  return category ? componentHref(category.components[0][0]) : "#components";
}
