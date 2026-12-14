# 萤森造景 MoonlitGrove

请求建图、扩展地图或交付游戏资源时，先读 [技能说明](skills/grove-scene/SKILL.md) 和 [场景指南](docs/guide.md)。默认在地图 JSON 中完成，保留既有对象 ID、tag、data 和用户的其他修改。新地图可放在 maps/ 下；需要加入内置菜单才放进 scenes/。不要手改生成物 studio.html 或 docs/scene.schema.json。

- `node scripts/scene.mjs list` 查看模板。`node scripts/scene.mjs catalog 类型` 查合法参数。
- `node scripts/scene.mjs check 地图.json` 校验。游戏图再跑 `node scripts/scene.mjs routes 地图.json`，检查目标与出生点的连通性。
- `node scripts/scene.mjs build 地图.json 预览.html` 创建单图离线工坊。`node scripts/scene.mjs export 地图.json 导出目录` 交付静态 GLB 与游戏数据。交付给用户时附上可编辑源 JSON。
- 底层修改后运行 `npm test` 和 `npm run studio:build`。kit/catalog.js 统一控制对象属性，kit/plan.js 处理布局碰撞，kit/runtime.js 提供实时渲染，studio/ 是交互层。src/ 同时由旧版花园使用，修改时保留原接口默认参数。旧花园 index.html 用 npm run build 单独构建。

