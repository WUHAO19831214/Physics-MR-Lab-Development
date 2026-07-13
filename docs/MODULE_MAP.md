# 模块关系与代码地图 (Module Map)

本文件梳理了 **Physics MR Lab** 项目的目录结构、关键代码模块的职责分工，以及主要数据流向，供开发者理清代码逻辑。

---

## 1. 目录结构概览

```bash
mrlab/
├── backend/                  # 后端算法目录 (Python FastAPI + OpenCV)
│   ├── main.py               # API 路由、图像检测算法与光学几何解算
│   └── requirements.txt      # 依赖包列表
├── src/                      # 前端源码目录 (React + TypeScript)
│   ├── App.tsx               # 全局状态管理与核心分屏布局协调器
│   ├── main.tsx              # 前端入口文件
│   ├── types.ts              # 核心 TypeScript 接口声明 (图元与日志)
│   ├── index.css             # 全局基础样式及 Tailwind 引入
│   └── components/           # 组件目录
│       ├── LeftPanel.tsx     # 左侧控制面板 (模式切换、媒体输入、滑块)
│       ├── CenterCanvas.tsx  # 核心 2D 交互画布 (SVG 绘制与手动编辑)
│       ├── RightPanel.tsx    # 右侧数据面板 (实验结果比对、日志录入)
│       └── ThreeDCanvas.tsx  # 3D 混合现实孪生空间 (Three.js 渲染)
├── package.json              # 前端依赖配置与运行脚本
└── vite.config.ts            # Vite 构建配置
```

---

## 2. 关键模块职责描述

### A. 全局状态中心：[App.tsx](file:///Users/wuhao/Downloads/mrlab/src/App.tsx)
* **状态提升 (State Lifting)**：将手动编辑的图元列表 `shapes`、图像尺寸 `svgSize` 以及 CV 识别的数据 `analysisData` 提升至全局维护，实现 2D 画布与 3D 渲染层的**实时数字孪生同步**。
* **物理计算同步**：开启“教学模式”时，由 `App.tsx` 中的 `useEffect` 拦截滑块入射角变化，根据斯涅尔定律计算射线的端点坐标，分发更新至 2D 和 3D 组件。
* **状态机流转**：维护视图状态（2D / 3D / 分屏）以及模式状态（自动 CV 识别 / 手动几何标注）。

### B. 2D 绘图编辑器：[CenterCanvas.tsx](file:///Users/wuhao/Downloads/mrlab/src/components/CenterCanvas.tsx)
* **渲染底层**：以 SVG 为主要载体，叠加底图照片，并动态绘制各种图元（矩形、半圆、折线、角度环）。
* **几何变换解算**：监听鼠标的 `onMouseDown`, `onMouseMove` 和 `onMouseUp` 事件，解算图元的移动量、缩放因数及旋转矩阵。
* **法线正交性约束**：内部维护了“界面-法线”组合组件的移动公式，在转动界面线段时，实时修正法线终点，使其绝对垂直于分界面。

### C. 3D MR 投影器：[ThreeDCanvas.tsx](file:///Users/wuhao/Downloads/mrlab/src/components/ThreeDCanvas.tsx)
* **坐标转换**：将 2D 空间下的像素或百分比坐标 $(x, y)$ 转换为 3D 世界坐标 $(X, Y, Z)$。
* **3D 挤压建模 (Extrusion)**：读取 2D 图元顶点，使用 `THREE.ExtrudeGeometry` 将扁平多边形拉伸为具有厚度的三维实体。
* **光学材质仿真**：使用具有高度物理表现力的材质渲染玻璃，展现反光、折射折返与光线遮蔽。
* **霓虹后处理 (Bloom)**：通过滤镜让 3D 红色激光线产生逼真的发光特效。

### D. 后端 OpenCV 分析器：[main.py](file:///Users/wuhao/Downloads/mrlab/backend/main.py)
* **分析接口 `/api/analyze`**：接收前端发送的图片二进制流，解构为 NumPy 矩阵。
* **双通道提取器**：
  * 通道一（玻璃砖）：边缘检测 -> Hough 拟合 -> 轮廓凸性与角度筛选 -> 获取最佳矩形参数。
  * 通道二（激光）：HSV 颜色定位 -> Hough 提取线段 -> 根据玻璃质心确定入射方向。
* **数学几何库**：实现线段求交点（`line_intersection`）和三维折射向量解算（`snells_law_vector`）。

---

## 3. 主要数据流向图 (Data Flow)

### 自动识别流程 (Auto CV Flow)
```mermaid
graph TD
    A[用户上传照片] -->|POST FormData| B[FastAPI: main.py]
    B -->|OpenCV 解析| C[提取玻璃轮廓与激光线段]
    C -->|计算交点与折射率| D[生成 analysisData JSON]
    D -->|HTTP 响应| E[App.tsx]
    E -->|更新 State| F[CenterCanvas: 显示照片+2D拟合光路]
    E -->|更新 State| G[ThreeDCanvas: 重建3D玻璃砖+3D激光]
    E -->|更新 State| H[RightPanel: 显示角度与折射率数值]
```

### 教学仿真模式流程 (Teaching Simulation Flow)
```mermaid
graph TD
    A[用户拖动入射角滑块] -->|setIncidentAngle| B[App.tsx]
    B -->|教学模式 useEffect| C[斯涅尔定律解算折射角]
    C -->|更新 shapes / analysisData| D[全局广播]
    D -->|更新 2D SVG 坐标| E[CenterCanvas: 实时弯折光线并刷新 ∠i ∠r 文字]
    D -->|更新 3D Line 顶点| F[ThreeDCanvas: 3D 激光线倾角同步偏移]
```
