# 萤森造景 · 游戏资源

| 目录 | 场景 |
| --- | --- |
| 01-windvale | 风铃溪镇 |
| 02-rosekeep | 蔷薇山堡 |
| 03-ruins | 暮枫谷 · 断拱营地 |
| 04-harbor | 霜铃港 · 归潮清晨 |
| 05-mossbridge | 苔桥驿 |

每个目录包含三份文件。

- scene.glb 为可导入游戏引擎的静态场景。请使用支持顶点色的材质，添加灯光。建筑为外观模型。草地和水面为简化静态效果。程序化动态效果、角色与任务逻辑可在工坊源码包中接入。
- scene.json 是可编辑的源地图。在萤森造景工坊中通过右上角文件按钮载入，也可以交给 Codex 用 $grove-scene 修改。请保留游戏脚本引用的对象 ID。
- game.json 包含出生点、触发区、路标、碰撞体、桥、门洞和地形采样。坐标 +Y 向上，yaw 是角度，0 朝 +Z，90 朝 +X。地图原点在中心，at 为 [x,z]。

## 游戏侧读取

在 GLB 节点的 extras.id 和 game.json 的 markers 中按 ID 找到游戏对象。type 为 spawn 的记录提供出生坐标。进入 trigger 的判定为角色到该点的水平距离小于等于 radius。自定义任务信息位于 data，具体交互需要在游戏中实现。苔桥驿的 delivery 触发区包含交付春茶的示例事件。

interactions 保存交互目标的 id、类型、坐标、距离、标签和事件。角色在可见范围内靠近物件后，可用这些信息驱动宿主交互。colliders 中的 rail 为桥栏，需要阻挡角色横穿。

grid 是以 origin 为最小 X、Z 采样点的规则格网。每格 step 为 0.25。用 ix = round((x - origin[0])/step)、iz = round((z - origin[1])/step) 查最近的点。限定 0 ≤ ix < cols 且 0 ≤ iz < rows 后读取索引 iz * cols + ix。walkable 数组中 1 表示可通行，0 表示阻挡。height 数组记录地面或桥面高度。细窄通道请用工坊源码的实时查询函数复核。
