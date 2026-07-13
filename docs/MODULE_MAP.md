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

### A. 全局状态中心：[App.tsx](../src/App.tsx)
* **状态协调**：管理视图模式切换（2D / 3D / 分屏）以及数据模式（自动识别 / 手动标注）。提升手动编辑的图元列表 `shapes`、图像尺寸 `svgSize` 等状态，实现双侧视图实时数据流分发。
* **物理模型同步**：当开启“教学模式”时，由 `App.tsx` 里的 `useEffect` 统一调度滑块输入的夹角变化，按照光的折射定律重新计算出折射光线的理论端点，并广播至 2D 和 3D 渲染组件。

### B. 2D 绘图编辑器：[CenterCanvas.tsx](../src/components/CenterCanvas.tsx)
* **画布交互**：以 SVG 渲染上传的照片背景，绘制所有交互图元。
* **交互编辑操作**：监听鼠标与键盘事件，支持平移、边缘拉伸、旋转等常规图形编辑操作。在转动界面线段时，实时修正法线终点，使其绝对垂直于分界面。

### C. 3D 投影展示层：[ThreeDCanvas.tsx](../src/components/ThreeDCanvas.tsx)
* **视口配准**：利用 `getScaledCoord` 比例转换公式，将归一化的 2D 坐标转换为 3D 空间坐标。
* **三维拉伸重建**：使用 `ExtrudeGeometry` 将 2D 画布的二维多边形拉伸为具有固定渲染厚度的三维实体。
* **物理材质与光晕模拟**：配置 `meshPhysicalMaterial` 展现玻璃反射和折射效果，利用 Bloom 后处理对激光线段进行高光霓虹滤镜渲染。

### D. 后端 OpenCV 分析器：[main.py](../backend/main.py)
* **API 接口 `/api/analyze`**：接收图片二进制文件，使用 NumPy 进行图像矩阵解算。
* **矩形玻璃砖轮廓定位**：边缘检测 -> Hough 拟合 -> 凸性与直角约束过滤 -> 拟合矩形参数。
* **激光特征线段定位**：红光 HSV 阈值掩膜 -> HoughLinesP 过滤拟合，确定激光的入射起止点。
* **数学解算**：实现几何直线相交（`line_intersection`）和折射方向向量解算（`snells_law_vector`）。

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
