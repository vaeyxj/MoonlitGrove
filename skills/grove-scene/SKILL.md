---
name: grove-scene
description: 使用萤森造景 MoonlitGrove 搭建、扩展或检查可试走的 3D 游戏地图，编辑场景 JSON，导出 Three.js 场景、GLB 和通行数据。适用于用户指定萤森造景、grove-scene、萤森风格建图，或在该场景项目中请求建图。其他引擎的常规关卡工作沿用其自身工具。
---

在当前项目下定位同时有 `kit/catalog.js` 和 `scripts/scene.mjs` 的系统根目录。若当前项目是调用方，可使用本机的 `G:/gitprojects/MoonlitGrove`。以下命令从系统根目录执行，项目外的输入输出传绝对路径。新地图写入用户目标项目，内置地图仅在明确编辑它们时修改。缺依赖时在系统根执行 `npm ci`。

## 搭建与改图

1. 用 `node scripts/scene.mjs list` 选取接近的模板。用 `node scripts/scene.mjs catalog cottage` 查询一类的合法参数，省去 cottage 即返回全部。读取需要的模板和 `docs/guide.md`。全新小图可用 `node scripts/scene.mjs new map.json` 起稿，也可直接写 JSON。
2. 场景含 version 1、name、objects。size 是 [东西宽,南北深]，原点在中央，+Y 朝上，物件的 at 为 [x,z]，+Z 朝默认镜头。yaw 按度，0 朝 +Z，90 朝 +X。每项用稳定的 id 与 type。点和区域用 at，线用 points，后者按折线分段。用 seed 固定采样。改图保留无关项目、既有 ID、tag 和 data。批处理可用 `node scripts/scene.mjs patch base.json change.json out.json`，变更格式为 {"set":{},"remove":[],"upsert":[]}，upsert 每项是完整的对象。
3. 先定视线焦点和可走路线，再放建筑、体量变化和局部细节。适合把高塔放在负 Z 侧，入口前留一段路。小径 path 与 river 中心线尽量垂直交叉会自动架桥，穿墙或栅栏留门，不必重复造桥。池塘需要手放 bridge。树林会避开道路和已知占地。游戏场景给出可用 spawn、目标 waypoint 和带 tag 的 trigger，需要自定义事件字段时写入 data。
4. 运行 `node scripts/scene.mjs check map.json` 并处理报错。用 `node scripts/scene.mjs inspect map.json` 核对实际桥、门和标记。有出生点的地图，运行 `node scripts/scene.mjs routes map.json` 检查从各个出生点到触发区、路标、桥、门的连通性。也可调用 `kit/plan.js` 的 compileScene(input).walkable(x,z,0.17)，或参考 `tests/scenes.test.js` 做连通测试。check 只检验格式和部分放置问题。
5. 用户想进入地图体验时，用 `node scripts/scene.mjs play map.json play.html` 生成直接进入角色模式的页面。用 inspect 查看 interactions，字段与交互事件见指南的「角色互动」。灯、营火、羊、长椅、井、果摊、路牌、帐篷和建筑会自动提供动作。可设置 data.interaction 的 label、message 和 event，设为 false 关闭。角色能自动寻路，交互可达性测试见 tests/adventure.test.js。需要可交货触发区时设置 data.event 为 delivery.arrive 和 data.cargo 为货物名。
6. 用 `node scripts/scene.mjs build map.json preview.html` 生成可离线编辑和试走的单文件。需要静态游戏资源时运行 `node scripts/scene.mjs export map.json out`，返回 scene.glb、scene.json、game.json。实时游戏可直接 import {createScene} from './kit/runtime.js' 并按秒调用 update。默认编辑场景数据即可，只有新增对象类型或渲染规则才需修改引擎。多人复用时把 JSON 一起交付。
