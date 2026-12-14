# 萤森造景 · 从一句话到可试走地图

体验角色互动可直接打开 [play.html](../play.html)。编辑地图时双击项目根目录的 [studio.html](../studio.html)，用开启 WebGL 2 的 Chrome 或 Edge 打开。它已包含五张涵盖四季的样图、模型生成器和编辑器。交给同伴时，单文件可直接用，源项目用于继续开发。

![编辑器的四张场景实景](../previews/gallery.jpg)

## 让 Codex 接手

在本项目中直接描述想要的地图。使用本机技能时可以这样写。

> 用 $grove-scene 以风铃溪镇为基础做一张傍晚的驿站，保留主路和出生点，把旅店换成梅紫屋面，添加带交付任务的触发区。检查能否从桥头走到旅店，给我 JSON 和能试走的独立网页。

Codex 通过 [建图技能](../skills/grove-scene/SKILL.md) 读写场景 JSON。技能未被当前会话发现时，可直接让它读该文件。编辑器内改过的地图，请从「场景文件」导出 JSON，并把文件路径给 Codex。浏览器中的草稿和磁盘源码是分开的。

## 编辑与试走

- 点左上角地图名换图或新建。下方分为建筑、构筑、地貌、自然、道具和游戏六组。先点缩略图，再在岛上点选位置。河流、小径、城墙、围栏、拱桥和残垣可以拖线或依次点两个端点。
- V 选择，用鼠标点选或拖动对象。右侧可改 ID、朝向、尺寸等参数。点「对象清单」按 ID、标签或类型定位。E 擦除，Delete 删除，Ctrl+D 复制，Ctrl+Z 撤销，Ctrl+Y 重做，Esc 退出当前操作。每张图保留最近 60 步操作，切换地图会清空撤销记录。
- 右键旋转，滚轮缩放，Shift 加拖动平移。R 重置视角，H 隐藏界面。右上角「场景设置」可调名字、时段、季节、风、岛屿大小和种子。改尺寸会保留原坐标，缩小后请看对象清单中的警告。
- 在「游戏」放出生点、路标点与触发区。点击「进入场景」，按 WASD 或方向键移动，Shift 跑步，鼠标拖动环视，滚轮缩放，V 切换俯瞰，Esc 返回。点地面自动寻路，按方向键可随时接管。
- 内置地图各有一个本地草稿，模板内容更新会启用新草稿。新建和导入的场景共用一个自定义草稿位。另开地图、换浏览器、清理缓存或交给 AI 前请导出 JSON。编辑器可导入最大 3 MB 的 JSON，另可保存无界面 PNG。

## 角色互动

打开「沿途互动」可查看动作、距离和已到访标记。选一行，角色会绕开障碍走到目标旁并执行动作。也可以点击实物、头顶标记，或按 E 使用屏幕下方的操作。行进时按 E 取消。查看其他地图，点「返回」，在编辑器左上角换图后再点「进入场景」。

- 长椅能坐下和起身，羊会跳起并冒爱心。路灯和营火支持开关，风车可以暂停。果摊和水井有对应手势和特效。点住宅会敲门，窗户短暂亮起。帐篷和右上角的时段按钮可切换昼夜。
- [苔桥驿](../examples/mossbridge.html) 中打开左上角清单选择「交付春茶」，可以看角色从南岸过桥、穿门到达客栈。再互动可查看签收回执。每次进入时重新开始计数，退出后恢复编辑器的灯光和镜头。交货是场景交互演示，不含经济或背包系统。
- 自动互动使用物件类型。点或区域对象可配置 `data.interaction`，例如 `{"id":"post","type":"sign","at":[1,2],"data":{"interaction":{"label":"读船期","message":"最后一班船在黄昏离岸。","event":"pier.read"}}}`。将 interaction 设为 false 可关闭该点。普通 trigger 走入时显示 tag，带 `data.event="delivery.arrive"` 的 trigger 可交付 data.cargo 指定的货物。
- 互动成功后，网页会分发 `grove:interact` 事件，detail 含 id、type、event、data 和 first（本次入场中首次触发）。自行接游戏时可组合 [寻路](../kit/navigation.js)、[互动](../kit/adventure.js)、[角色动画](../studio/walker.js) 和 [视觉反馈](../studio/effects.js)。完整的调用顺序见 [journey.js](../studio/journey.js) 和 [editor.js](../studio/editor.js)。使用透视相机时，给 map.update 的第二个参数传画布像素高度除以两倍垂直半视场角的正切值。

## 在源项目中工作

建议 Node.js 22 或更新版本。在项目根目录执行。初次获取源码时先执行 `npm ci`。直接使用离线网页不需要 Node。

```sh
node scripts/scene.mjs list
node scripts/scene.mjs catalog inn
node scripts/scene.mjs new maps/market.json scenes/01-windvale.json
node scripts/scene.mjs check maps/market.json
node scripts/scene.mjs inspect maps/market.json
node scripts/scene.mjs routes maps/market.json
node scripts/scene.mjs build maps/market.json out/market.html
node scripts/scene.mjs play maps/market.json out/play.html
node scripts/scene.mjs export maps/market.json out/market
```

- `new` 省略最后的模板路径会生成空岛，已存在的目标文件不会被覆盖。可以直接写入 UTF-8 JSON。独立网页内嵌单张地图。build 从编辑器开始，play 从角色模式开始。
- `check` 检查参数、重复 ID、部分地基重叠和越界等问题。注意警告也可能返回成功。`inspect` 返回补全默认值的对象、桥、门和标记。`routes` 用网格采样模拟角色通行，检查从各个出生点到目标的连通性。极窄通道可能需要实机检查。刻意隔离的区域可按玩法单独评估。
- 要把地图加入内置菜单，把 JSON 放进 `scenes/`，按文件名排序。运行 `npm run studio` 后打开 [本地工坊](http://127.0.0.1:48571/)，修改地图后刷新可重读。运行 `npm run studio:build` 重建离线 `studio.html`、`play.html` 和 [JSON Schema](scene.schema.json)。`npm test` 运行回归测试。
- 内置图分别是 [风铃溪镇](../scenes/01-windvale.json)、[蔷薇山堡](../scenes/02-rosekeep.json)、[暮枫谷](../scenes/03-ruins.json)、[霜铃港](../scenes/04-harbor.json) 和 [苔桥驿](../scenes/05-mossbridge.json)。[苔桥驿独立网页](../examples/mossbridge.html) 是 Codex 直接编写地图 JSON 的示例。从南岸出生点沿主路过桥、穿门，即可到达春茶交货区，左手支路通往河边长椅。原先的 [萤森小屿](../index.html) 保留独立入口和构建命令 `npm run build`。

### 最小可玩样例

将下列内容保存为 `maps/ferry.json`。小径从岛南侧穿河、过门，终点在旅店前。桥和开口会随小径更新。

```json
{
  "version": 1, "name": "渡口旅店", "size": [22,18],
  "season": "summer", "time": "sunset", "wind": 0.35, "seed": 108,
  "objects": [
    {"id":"water","type":"river","points":[[-11,2],[11,2]],"width":2},
    {"id":"road","type":"path","points":[[0,8],[0,-3]],"width":1.6},
    {"id":"rampart","type":"wall","points":[[-6,-1],[6,-1]]},
    {"id":"inn","type":"inn","at":[0,-5],"roof":"clay"},
    {"id":"start","type":"spawn","at":[0,6],"yaw":180},
    {"id":"door","type":"waypoint","at":[0,-3]},
    {"id":"welcome","type":"trigger","at":[0,-2.8],"radius":0.85,
      "tag":"已到达旅店","data":{"event":"inn.arrive","quest":7}}
  ]
}
```

### 按 ID 修改

把以下变更存为 `maps/update.json`，执行 `node scripts/scene.mjs patch maps/ferry.json maps/update.json maps/night.json`。同 ID 的 upsert 是完整替换，请保留仍需使用的参数、标签和自定义数据。允许输出指向原文件，写入前会检查格式。remove 接收现有 ID。同一次变更中不能对同一个 ID 操作两次。

```json
{
  "set":{"name":"灯火渡口","time":"night"},
  "remove":[],
  "upsert":[
    {"id":"inn","type":"inn","at":[0,-5],"roof":"plum","floors":3},
    {"id":"lamp","type":"lantern","at":[1.3,-3.1],"scale":1.1}
  ]
}
```

## 造景约定

每张图必填 `version: 1`、`name` 和 `objects`。默认 size 为 [28,22]，宽深各 12 至 64。原点在岛心，+Y 向上，+X 向右，+Z 朝默认镜头一侧。物件用 [x,z]，高度由地形采样。yaw 按度，0 朝 +Z，90 朝 +X。默认 seed 为 1，固定种子和对象 ID 可复现布局。调整树林周围的障碍可能改变树木采样结果。

| 组 | type | 放置方式 |
| --- | --- | --- |
| 建筑 | cottage、inn、tower、keep、mill | at，调整宽度、层数、屋面与朝向 |
| 构筑 | wall、fence、bridge、ruin | points，按顺序连接，每段至少 1.2 |
| 地貌 | path、river、hill、pond | 前两项用 points，山丘和池塘用 at 及 radius |
| 自然 | grove、flowers、rocks、fir、birch、bush、rock | at，前三项可批量散布 |
| 道具 | well、stall、cart、lantern、bench、sign、crates、hay、sheep、boat、tent、campfire | at，可调朝向和缩放 |
| 游戏 | spawn、trigger、waypoint | at，触发区用 radius，tag 显示名称，data 存游戏事件 |

每项需要独立 id、type 以及 at 或 points。ID 最多 64 字符，可用中英文、数字、下划线、点和连字符，开头用中英文或下划线。所有对象支持 tag 和 JSON 对象 data。季节有 spring、summer、autumn、winter，时段有 morning、day、sunset、night，风力 0 到 1。运行 `node scripts/scene.mjs catalog` 获取每种对象的完整参数范围。单图上限为 500 条记录、1200 段线，建筑和树灌木预算合计 350。

小径和河流的中心线相交时自动造桥，与城墙或围栏相交会留门。尽量垂直穿越，避开端点或接近平行的线段。池塘上请用 bridge 手工跨到两岸。把树群、花丛、乱石放在主路两侧，留出建筑正门和任务交互空间。出生点应在地面或桥面上。

## 接入游戏

Three.js 项目可通过打包器导入 [实时接口](../kit/runtime.js)。以下假设已创建 Three.js 场景 world、相机 camera 和 renderer，以及玩家对象 player。加载 JSON 时使用项目实际托管的文件地址。

```js
import { createScene } from './kit/runtime.js'

const spec = await (await fetch('/scenes/01-windvale.json')).json()
const map = createScene(spec)
world.add(map.root)
const start = map.plan.markers.find(o => o.type === 'spawn')
function moveTo(x, z) {
  if (!map.walkable(x, z, 0.17)) return false
  player.position.set(x, map.groundAt(x, z), z)
  return true
}
moveTo(...start.at)
let inside = new Set()
renderer.setAnimationLoop(ms => {
  map.update(ms / 1000)
  const { x, z } = player.position
  const hits = map.triggersAt(x, z)
  for (const o of hits) if (!inside.has(o.id)) console.log(o.tag, o.data)
  inside = new Set(hits.map(o => o.id))
  renderer.render(world, camera)
})
// 卸载关卡时先停掉渲染循环，再调用 map.dispose()
```

- `map.find(id)` 取对应的 Three.Group，`map.plan` 含标记、桥、门、碰撞体和地形查询。移动时分成短步检测，参考 [试走角色](../studio/walker.js)。只改变渲染节点的位置不会更新碰撞或路网，布局变化请重新编译 JSON。
- `map.update(累计秒数, 每世界单位像素数)` 的第二参数可省略。用 `map.setTime('night')` 或 `map.setWind(0.6)` 实时切换。自带环境包括光源、炊烟、萤火和风车等动态效果。传入 `{quality:'draft',environment:false}` 适合由宿主管理光源和动态效果的预览。无需渲染时直接使用 [compileScene](../kit/plan.js)。
- `export` 输出可继续编辑的 scene.json、静态顶点色模型 scene.glb、配套 game.json。静态模型简化了草丛和材质，实时水面、灯光、粒子和动画由宿主接管。引擎需支持顶点色并自行设置光照。碰撞和事件数据需由游戏读取。现有建筑是外观模型，未制作室内关卡。
- game.json 含 markers、colliders、gates、bridges、interactions 和 grid。interactions 提供每个交互目标的 ID、标签、事件、中心与距离，colliders 包含桥栏杆。网格从 origin=[minX,minZ] 起算，step 为 0.25，索引为 iz * cols + ix，walkable 为 0 或 1，height 为该点地表或桥面高度。查询前先检查 ix、iz 是否在 cols、rows 内。精确判定用运行时函数，网格适合寻路初筛。
