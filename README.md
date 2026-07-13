# Physics MR Lab —— 混合现实物理光学实验平台

[![React](https://img.shields.io/badge/React-19.0-blue.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue.svg)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-r183-black.svg)](https://threejs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.128-green.svg)](https://fastapi.tiangolo.com/)
[![OpenCV](https://img.shields.io/badge/OpenCV-4.13-orange.svg)](https://opencv.org/)

**Physics MR Lab** 是一款针对高中物理光学实验设计的混合现实（MR）辅助教学与探究平台。平台结合**计算机视觉（OpenCV）**与**三维数字孪生（Three.js）**技术，旨在帮助学生高精度测量玻璃砖的折射率，并直观探索光的折射与全反射规律。

---

## 🌟 核心特色

1. **真实实验视觉解析**：支持直接上传实验照片或调用摄像头，通过后端 CV 算法自动提取玻璃砖物理轮廓与红色激光入射、折射轨迹。
2. **高自由度交互式标注**：提供所见即所得的 2D 交互画布，支持手动调整/绘制玻璃砖、光线和法线分界面，并实时解算几何角度。
3. **三维混合现实孪生**：实时将 2D 画布的标注和识别结果等比例拉伸重建为 3D 模型场景，通过物理材质渲染与 Bloom 滤镜展示逼真的发光折射光束。
4. **科学严谨的虚实分离**：坚守**“无实物不模拟”**的原则，严格区分实测物理线条与算法生成的模拟理论光线，确保实验的学术可信度。

---

## 🛠️ 技术栈

* **前端**：`React 19` + `TypeScript` + `Vite 6` + `Three.js (@react-three/fiber / @react-three/drei)` + `Tailwind CSS 4` + `Framer Motion`
* **后端**：`Python 3.10+` + `FastAPI` + `OpenCV (opencv-python-headless)` + `NumPy`

---

## 📂 项目文档指南

为了便于整理和学术查询，项目包含以下完善的说明文档：

1. ⚖️ **[虚实隔离与学术可信度原则](docs/REAL_VS_SIMULATED.md)**：详细记录平台如何坚守虚实物理隔离的原则，以及如何区分实测与理论仿真。**（核心学术记录文件）**
2. 🎯 **[项目功能范围说明书](docs/PROJECT_SCOPE.md)**：列明了当前版本（v1.0）已包含的模块与未来的功能边界。
3. 🗺️ **[模块关系与代码地图](docs/MODULE_MAP.md)**：梳理了前后端关键代码文件的职责，并提供了自动识别及教学仿真的数据流向图。
4. 📐 **[空间标定与坐标转换算法](docs/SPATIAL_REGISTRATION.md)**：详细推导了从二维 SVG 像素坐标到三维 WebGL 世界坐标的等比映射防变形公式。
5. 🚀 **[项目发展路线图](docs/ROADMAP.md)**：规划了近期（算法优化）、中期（组件库拓展）与远期（真 WebXR 头显适配）的开发计划。

---

## 🚀 快速启动指南

### 1. 启动后端 (API Server)

需要 Python 3.10+ 环境。

```bash
# 1. 进入后端目录
cd backend

# 2. 创建并激活虚拟环境 (可选但推荐)
python3 -m venv venv
source venv/bin/activate  # macOS / Linux
# venv\Scripts\activate   # Windows

# 3. 安装依赖
pip install -r requirements.txt

# 4. 启动 FastAPI 服务
uvicorn main:app --reload --port 8000
```
服务将在 `http://127.0.0.1:8000` 启动。

### 2. 启动前端 (Web Client)

需要 Node.js (推荐 v18+) 环境。

```bash
# 1. 安装项目依赖
npm install

# 2. 复制环境变量并配置 (若有 API Key 需求)
cp .env.example .env.local

# 3. 启动开发服务器
npm run dev
```
前端界面可在浏览器中访问 `http://localhost:3000`。
