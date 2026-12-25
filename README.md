# 长江大学东校区 · 3D 校园模型与漫游工具

长江大学东校区三维校园模型与漫游工具集。仓库包含可直接离线打开的东校区 3D 模型（网页预览、GLB、Blender 源文件），以及一套基于 Three.js 与 Blender Python 的轻量化漫游前端、程序化建模脚本和原创庭院示例。

> 项目由个人维护，校名与地标名称仅作辨识之用，未获校方背书。

## 快速开始

下载 [源码压缩包](https://github.com/wzh0312/yangtze-campus-3d/archive/refs/heads/main.zip) 并解压（或 `git clone` 本仓库）：

1. **离线浏览东校区 3D 校园**：直接用最新版 Chrome 或 Edge 双击打开 `campus/preview.html`（单文件内嵌模型与网页资源，无需搭建本地服务或配置地图密钥，支持航拍、步行模式、地标跳转与全校巡游）。
2. **查看或二次编辑模型**：
   - `campus/yangtze_east_campus.glb`（78.54 MB，glTF 2.0，可直接导入各类 3D 查看器与引擎）
   - `campus/yangtze_east_campus.blend`（13.11 MB，Blender 可编辑工程文件）

## 仓库结构

| 目录 | 说明 |
| --- | --- |
| `campus/` | 东校区主模型与离线漫游页（`preview.html`、`yangtze_east_campus.glb`、`yangtze_east_campus.blend`） |
| `web_explorer/` | 轻量化 Three.js 校园漫游前端与虚构庭院示例（默认加载 `assets/courtyard.glb`） |
| `blender/` | Blender 程序化建模、PBR 材质生成、GLB 导出与几何质检脚本 |
| `tests/` | 资源完整性、机位配置、公开范围与浏览器交互测试 |

## 运行轻量化漫游前端（`web_explorer/`）

`web_explorer/` 内置了一座程序生成的虚构庭院校园示例，适合学习或二次开发自定义 3D 校园漫游页。因 ES Module 加载限制，需通过本地静态服务打开（需要 Python 3 和支持 WebGL 2 的浏览器）：

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory web_explorer
```

启动后访问 [http://127.0.0.1:8000/](http://127.0.0.1:8000/)（或直接定位到 [水景机位](http://127.0.0.1:8000/?view=pool)）：

- **视角控制**：左键旋转、滚轮缩放、右键平移；底部地标栏支持一键飞行定位。
- **步行模式**：`WASD` 移动、`Shift` 加速、`Space` 跳跃；移动端可点右上角控制面板开启虚拟摇杆。
- **环境调节**：支持清晨、正午、黄金时段、黄昏切换以及远雾滑块调节。

![程序生成的庭院校园示例，中央水池和金属圆环](docs/courtyard.png)

### 接入自定义场景

- 若要在 `web_explorer/` 中加载东校区模型，可将 `campus/yangtze_east_campus.glb` 复制为 `web_explorer/assets/yangtze_east_campus_v15.glb`，再访问 [http://127.0.0.1:8000/?campus=east](http://127.0.0.1:8000/?campus=east) 启用 16 个预设地标机位。
- 若要替换为其他校园或建筑模型，直接修改 `web_explorer/courtyard.js` 中的模型路径、地点和相机参数。Blender 坐标 `(x, y, z)`（单位：米）对应网页坐标 `(x, z, -y)`；草叶仅在名为 `FIELD_South_Pasture` 的网格朝上三角面上生成，普通模型可省略。

## Blender 程序化建模（`blender/`）

以下流程已在 Blender 5.3.1 验证，仅依赖 Blender 自带 Python，在仓库根目录依次执行：

```sh
blender --background --factory-startup --python-exit-code 1 --python blender/build_demo.py
blender --background --factory-startup --python-exit-code 1 --python blender/export_campus_glb.py -- --forbid-sat-tex
```

第一条命令生成可编辑的 `build/campus.blend`，第二条导出 `web_explorer/assets/courtyard.glb`（重新运行前请先备份你的修改）。

- `build_demo.py`：定义庭院示例的 `BLOCKS` 布局（15 个建筑体块与 178 棵树）。
- `buildings.py`、`mesh.py`、`campus_props.py`：教学楼、宿舍、连廊及公共设施生成器。
- `campus_materials.py`、`export_campus_glb.py`：程序化材质、贴图烘焙与 GLB 导出。
- `qa.py`、`levels.py`：连通分量悬空检测、支撑校验与分层楼层识别。

## 校验与测试

需要 Python 3 与 Node.js 22+：

```sh
python -m pip install Pillow
python -m unittest discover -s tests -v
node --check web_explorer/app.js
node tests/cameras.mjs
```

如需验证实际浏览器渲染与交互，可安装 Playwright（配合东校区模式可加 `--east`）：

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
python tests/browser.py --mobile
```

## 许可与数据说明

- 原创代码、程序化示例几何与示例截图采用 [MIT + NO CLAUDE (MITNC-1.0)](LICENSE) 许可（源码可见，非 OSI 开源协议）。
- `web_explorer/vendor/` 随附的 Three.js r170 采用 [MIT 许可](web_explorer/vendor/LICENSE)。
- `campus/preview.html` 未包含商业卫星原图；其中用于校界与道路对照的参考轮廓源自 OpenStreetMap（© OpenStreetMap contributors，[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)）。
- 完整来源与适用范围见 [NOTICE.md](NOTICE.md)。提交改动请只包含有权公开的文件。
