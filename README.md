# 萤森造景 · 3D 游戏场景工坊

双击 **[play.html](play.html)** 直接体验角色互动。点击地面移动，点小羊或路灯触发互动，左上角清单可选择目标并自动寻路。E 互动，V 切换俯瞰，Esc 返回编辑。

双击 **[studio.html](studio.html)** 进入四季场景编辑器，选择模板、搭建地图，点「进入场景」体验。查阅 [建图和游戏接入指南](docs/guide.md) 与 [Codex 建图技能](skills/grove-scene/SKILL.md)。首次开发执行 `npm ci`，再运行 `npm run studio`。

![内置场景](previews/gallery.jpg)

第五张地图 [苔桥驿](scenes/05-mossbridge.json) 由 Codex 通过建图技能完成。可直接打开 [单图示例](examples/mossbridge.html)，从左上角清单选择「交付春茶」，角色会从南岸过桥、穿门到客栈交货。视频重建脚本见 [短片说明](promo/README.md)。

![苔桥驿](previews/mossbridge.jpg)

---

## 萤森小屿 · 初版花园

这是一个 Three.js 实时造景小样。所有树木、野花、岩壁、草叶和水面均由程序生成。界面图标为内嵌 SVG。参考了 [B 站短片](https://www.bilibili.com/video/BV1aCyozLErR/) 中展示的笔刷交互和微缩景观氛围。

## 打开

双击 `index.html`，用支持 WebGL 2 的 Chrome 或 Edge 打开。文件已包含运行所需的脚本和资源，可以单独复制。点左上角的「造景演示」能看 21 秒的自动造景，随时可以退出，当前花园会恢复。

- `Grove.mp4` 是初版花园另行生成的 1600 × 900、30 帧每秒静音预览。
- `preview.jpg` 是 1920 × 1080 的实景渲染。
- 浏览器会尝试在本地保存编辑和风力、时段。请使用同一浏览器和打开地址继续编辑。直接打开文件和使用本地服务器有各自的存档，浏览器隐私模式或存储限制可能影响保存。相机按钮可另存 PNG。

## 操作

| 操作 | 效果 |
| --- | --- |
| 单击工具图标 | 选择笔刷，展开或收起参数 |
| 左键点击或拖动 | 放置、涂画。沿途按固定间距种植 |
| 右键拖动，或从岛外拖动 | 旋转视角 |
| 滚轮 | 以鼠标位置为中心缩放 |
| Shift + 拖动，或中键拖动 | 平移视角 |
| 双指手势 | 缩放、平移、旋转 |
| 1 到 9 和 0 | 按从左到右的顺序选择十种工具 |
| Ctrl + Z / Ctrl + Y | 按整次笔画撤销或重做 |
| D / W / R | 切换时段、切换风力、复位视角 |
| Esc | 关闭面板或退出造景演示 |

「更多选项」里可以从空草地开始或恢复示范花园，这两步都能撤销。野花画到水中会生成睡莲，草丛能覆盖小径和水面。橡皮移除种植物和石块时，请对准它们与地面接触的位置。提灯可以拖动暖光，范围和亮度分别可调。

## 修改源码

安装 Node.js 后，在本目录运行 `npm ci`，然后执行 `npm run build` 重新生成单文件。运行 `npm run dev` 可在 [本地预览](http://127.0.0.1:48570/) 中调试，修改源码后刷新页面即可。

- `src/world.js` 管理地形、笔刷图层和水面着色器。
- `src/meadow.js`、`src/trees.js`、`src/stone.js` 生成几何体。
- `src/atmosphere.js` 控制时段、灯光和萤火虫。
- `src/garden.js` 定义初始布局及可重放的操作。
- `src/main.js` 处理镜头、演示、输入和本地存档。
- `src/controls.js`、`src/icons.js`、`src/style.css` 和 `src/shell.html` 定义界面。

开发时若已安装 FFmpeg，可在关闭普通开发服务器后运行 `node build.mjs --serve --capture`。访问本地的 `/preview` 会重新生成 preview.jpg，访问 `/preview?movie` 会重新生成 Grove.mp4。渲染会覆盖同名文件。普通单文件运行不需要 FFmpeg。

Three.js 采用 MIT 许可，许可声明已嵌入单文件。
