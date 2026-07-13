# 样例数据与最小运行说明 (Examples & Quick Start)

本目录提供了一组用于测试和可复现性研究的样例数据，以及快速验证系统的最小运行说明。

---

## 1. 目录内容

* **`sample_input.jpg`**：从真实物理实验录像（`IMG_6536.mov`）中提取的匿名化单帧图像。画面中包含矩形玻璃砖、红色激光束及刻度纸背景。
* **`sample_output.json`**：使用系统后端对 `sample_input.jpg` 运行分析的**真实输出文件**。由于存在轻微的透视形变，后端目前将其识别为 `Unknown` 形状。
* **`sample_output_success.json`**：模拟一个无透视形变的标准垂直俯拍图像分析成功的 **JSON 格式样例**。展示了当矩形轮廓与光路同时被识别时的完整数据结构。
* **`run_screenshot.png`**：本平台运行时的系统界面截图，展示了 2D 标注与 3D 混合现实孪生仿真分屏对比效果。

---

## 2. 最小运行与验证说明

### 前期准备
确保本地安装了 `Node.js` (v18+) 和 `Python 3.10+`。

### 步骤一：启动后端 (FastAPI)
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
后端将在 `http://127.0.0.1:8000` 监听。可通过浏览器访问 `http://127.0.0.1:8000/` 验证，若返回 `{"message": "Welcome to Physics MR Lab API"}` 则启动成功。

### 步骤二：启动前端 (Vite)
打开新终端：
```bash
npm install
npm run dev
```
前端将在本地 `http://localhost:3000` 启动。

### 步骤三：验证自动分析功能 (CV Verification)
1. 在浏览器中打开 `http://localhost:3000`。
2. 点击左侧控制面板中的 **“上传照片”** 按钮。
3. 选择本目录下的 **`sample_input.jpg`** 进行上传。
4. 观察控制台网络请求，此时前端会向后端发送 `POST /api/analyze` 请求。
5. 后端返回的 JSON 结构与本目录下的 `sample_output.json` 一致。由于形状为 `Unknown`，系统会自动引导用户在 2D 画布上使用**手动标注模式**进行补足，此时右侧面板的角度数据将被激活。
