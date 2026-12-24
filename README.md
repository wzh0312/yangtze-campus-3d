# 长江大学东校区 · 三维校园漫游工具

这是从长江大学东校区 v15 工程整理出的开源代码和一座可运行的示例校园。浏览器用 Three.js 展示场景，Blender 脚本生成楼房、树木、材质和模型。项目由个人维护，未获校方背书。

**下载后默认打开虚构的庭院校园；最新的东校区 V38 实景模型归档位于 `v38/`。** 原有 `web_explorer/` 的 16 个地标视角示例仍保留兼容。

![程序生成的庭院校园示例，中央水池和金属圆环](docs/courtyard.png)

## 东校区 V38 最新模型（`v38/`）

`v38/` 收录了已验收的 V38（主教后道路与宝石花社区）归档，详见 [v38/README.md](v38/README.md)：

- **离线漫游**：直接用 Chrome 或 Edge 打开 `v38/preview_v38.html`（已内嵌模型和网页资源）。
- **模型文件**：`v38/yangtze_east_campus_v38.glb`（78.54 MB，Khronos glTF 校验 0 错误 0 警告）与 `v38/yangtze_east_campus_v38.blend`（13.11 MB，可编辑源文件）。
- **截图与校验**：含 3 张 3D 网页实拍截图、`v38/源代码/` 及 `v38/验收/`（含 SHA-256 校验清单 `文件校验.json`）。
- **说明**：未包含商业卫星原图；`preview_v38.html` 中的道路/建筑参考轮廓源自 OpenStreetMap（ODbL 1.0）。

## 在浏览器里打开

下载 [源码压缩包](https://github.com/wzh0312/yangtze-campus-3d/archive/refs/heads/main.zip) 并解压。在仓库根目录运行以下命令，需要 Python 3。

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory web_explorer
```

打开 [本机校园](http://127.0.0.1:8000/)。示例模型和网页依赖都已放在仓库中，无需密钥、账号或外部地图服务。浏览器需要支持 WebGL 2，直接双击 HTML 会受到模块加载限制。

- 选择底栏的 8 个地点可直接飞到目标。鼠标拖动旋转，滚轮缩放，右键拖动平移。
- 步行模式用 WASD 移动，按住 Shift 加速，空格跳跃。手机点开右上角的控制面板，用摇杆行走。
- 选择清晨、正午、黄金时段或黄昏，用远雾滑块观察光照和能见度。可用 [水景机位](http://127.0.0.1:8000/?view=pool) 直接开场。

## 接入自己的模型

若你已经有合法使用权限，把东校区 v15 模型放在 `web_explorer/assets/yangtze_east_campus_v15.glb`，用同一个服务打开 [本机东校区模式](http://127.0.0.1:8000/?campus=east)。模型只从当前站点读取。不要把包含私有文件的目录部署到公开服务器。库内的 `east.js` 只定义网格名称、地点名称与镜头相对偏移，加载时从你提供的模型读取实际位置，无法还原实景。此模式的院系及地标名称仅供辨识。

要改为自己的场景，请修改 `web_explorer/courtyard.js` 中的模型相对路径、地点和机位。Blender 使用米，坐标 `(x, y, z)` 对应网页 `(x, z, -y)`。草叶仅在名为 `FIELD_South_Pasture` 的网格朝上的三角形上生成，普通模型可以不提供这个网格。

## 重新建模

使用 Blender 5.3.1 验证过以下命令。从根目录启动两个独立后台进程，依次运行。可以把 `blender` 替换成可执行文件的路径。

```sh
blender --background --factory-startup --python-exit-code 1 --python blender/build_demo.py
blender --background --factory-startup --python-exit-code 1 --python blender/export_campus_glb.py -- --forbid-sat-tex
```

第一条命令把可编辑场景写到 `build/campus.blend`，第二条会重新生成 `web_explorer/assets/courtyard.glb`。两条命令都只需 Blender 自带的 Python。重新运行前请另存你改过的示例文件。

- 调整 `blender/build_demo.py` 的 `BLOCKS` 可改楼栋的位置、尺寸、楼层和屋顶。示例有 15 个建筑体块和 178 棵树，使用独立设计的庭院、林荫道、水景与门廊。
- `buildings.py`、`mesh.py` 和 `campus_props.py` 提供教学楼、宿舍、连廊和共享道具，`campus_materials.py` 和导出器负责程序材质和纹理生成。
- `qa.py` 用连通分量和包围盒检查支撑关系，`levels.py` 从分层几何识别楼层。示例构建检查楼栋平面和悬空部件。原工程专用的测绘校正、逐栋比对和部署脚本未包含在内。

## 检查

```sh
python -m pip install Pillow
python -m unittest discover -s tests -v
node --check web_explorer/app.js
node tests/cameras.mjs
```

使用 Node.js 22 或更新版本。要验证实际交互，可另装 Playwright，按顺序执行以下命令。已具备授权模型时可加 `--east`。

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
python tests/browser.py --mobile
```

## 使用与转载

原创程序、示例几何和示例截图使用 [GPL-3.0-or-later](LICENSE)。Three.js 使用原作者的 MIT 许可。另见[来源和适用范围](NOTICE.md)。提交改动请只包含有权公开的文件。
