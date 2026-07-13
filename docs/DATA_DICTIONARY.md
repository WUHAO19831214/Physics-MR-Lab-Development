# 数据字典与变量清单 (Data Dictionary)

本文件定义了 **Physics MR Lab** 项目中前后端接口传输及本地存储的核心数据结构，明确了每个字段的物理性质、单位、采样源及计算方式，以支撑研究的学术严谨度。

---

## 一、 数据来源等级定义 (Data Provenance Levels)

字段中引用的数据来源被划分为以下五个等级：
1. **Level 1 (原始观测数据)**：未经修改的图像或视频帧像素矩阵。
2. **Level 2 (图像检测结果)**：OpenCV 图像处理算子（如边缘、霍夫线段）提取的几何形态估计值。
3. **Level 3 (计算测量结果)**：根据 Level 2 结果，套用物理公式（如折射率公式）解算出的数值。
4. **Level 4 (理论模拟结果)**：基于公式及设定参数计算得出的虚拟光路。
5. **Level 5 (手动标注结果)**：用户手动点击、拉伸画布生成的控制点坐标。

---

## 二、 API 图像分析响应数据结构 (`AnalysisData`)

执行自动图像识别 (`POST /api/analyze`) 时，后端向前端返回的数据字段描述如下：

| 字段名称 (Key) | 数据类型 (Type) | 物理单位 (Unit) | 数据更新方式 | 数据来源等级 | 描述 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `status` | String | 无 | 单次事件触发 | 无 | API 响应状态。取值：`"success"`, `"error"`。 |
| `data.shape_type` | String | 无 | 单次事件触发 | **Level 2 (图像检测结果)** | 玻璃砖轮廓类型估计。取值：`"Rectangle"`, `"Unknown"`。基于轮廓长宽比与直角余弦值判定。 |
| `data.shape_data.cx` | Float | 归一化比例 ($0 \sim 1$) | 单次事件触发 | **Level 2 (图像检测结果)** | 拟合玻璃砖矩形中心点在图像 X 轴方向的百分比坐标。基于轮廓矩（Moments）估计。 |
| `data.shape_data.cy` | Float | 归一化比例 ($0 \sim 1$) | 单次事件触发 | **Level 2 (图像检测结果)** | 拟合玻璃砖矩形中心点在图像 Y 轴方向的百分比坐标。基于轮廓矩估计。 |
| `data.shape_data.width` | Float | 归一化比例 ($0 \sim 1$) | 单次事件触发 | **Level 2 (图像检测结果)** | 拟合矩形的宽度估计值。基于最小外接矩形（minAreaRect）算法。 |
| `data.shape_data.height`| Float | 归一化比例 ($0 \sim 1$) | 单次事件触发 | **Level 2 (图像检测结果)** | 拟合矩形的高度估计值。基于最小外接矩形算法。 |
| `data.shape_data.rotation`|Float | 角度 ($^\circ$) | 单次事件触发 | **Level 2 (图像检测结果)** | 拟合矩形的偏转角度，范围为 $[-90, 0]$。 |
| `data.vertex_count` | Integer | 个数 | 单次事件触发 | **Level 2 (图像检测结果)** | 玻璃砖轮廓多边形拟合后的角点数（矩形应为 4）。 |
| `data.vertices` | Array | 归一化坐标对 | 单次事件触发 | **Level 2 (图像检测结果)** | 拟合轮廓角点百分比坐标数组。由 `approxPolyDP` 输出。 |
| `data.refractive_index`| Float | 无量纲 | 单次事件触发 | **Level 3 (计算测量结果)** | 计算得出的折射率。基于检测到的入射光线、界面法线以及折射光线，使用斯涅尔定律简化公式反推得到。默认缺省值为 $1.5$。 |
| `data.incident_angle` | Float | 角度 ($^\circ$) | 单次事件触发 | **Level 3 (计算测量结果)** | 入射角估计值。由霍夫提取的入射线方向向量与法向量计算夹角得出。 |
| `data.refracted_angle`| Float | 角度 ($^\circ$) | 单次事件触发 | **Level 3 (计算测量结果)** | 折射角估计值。由霍夫提取的折射光线向量与法线反向向量计算夹角得出。 |
| `data.incident_ray` | Array | 归一化坐标对 | 单次事件触发 | **Level 2 (图像检测结果)** | 霍夫变换提取的入射激光线段起点与终点百分比坐标对。 |
| `data.refracted_ray` | Array | 归一化坐标对 | 单次事件触发 | **Level 2 (图像检测结果)** | 霍夫变换提取的折射激光线段起点与终点百分比坐标对。 |

---

## 三、 前端交互状态数据结构 (`ShapeData`)

当切换到“手动标注模式”或“教学仿真模式”时，由 React 全局 State (`shapes`) 维护的图形要素字段描述：

| 字段名称 (Key) | 数据类型 (Type) | 物理单位 (Unit) | 采样更新频率 | 数据来源等级 | 说明 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | String | 无 | 静态唯一 | 无 | 图元唯一标识符。 |
| `type` | String | 无 | 静态唯一 | 无 | 图元类型：`"rectangle"`, `"semicircle"`, `"quadrilateral"`, `"line"`, `"angle"`, `"interface_normal"`。 |
| `x1`, `y1` | Float | 像素 (px) | 实时拖拽更新 (约 $60\text{Hz}$) | **Level 5 (手动标注结果)** | 绘制或拖拉线条的起点绝对像素坐标。 |
| `x2`, `y2` | Float | 像素 (px) | 实时拖拽更新 (约 $60\text{Hz}$) | **Level 4 (理论模拟结果)**<br>或 **Level 5** | 线条终点坐标。在“教学模式”下，折射线的终点是由斯涅尔定律计算得到的理论值；在手动调整时由用户指定。 |
| `angleType` | String | 无 | 静态唯一 | 无 | 角度类型：`"angle_i"`（入射角），`"angle_r"`（折射角）。 |
| `angleValue` | Float | 角度 ($^\circ$) | 实时解算更新 (约 $60\text{Hz}$) | **Level 3 (计算测量结果)**<br>或 **Level 4** | 动态计算出的角度数值。 |
| `text` | String | 无 | 实时生成 (约 $60\text{Hz}$) | **Level 3** 或 **Level 4** | 渲染在画布上的文字标签（如 `"45.0°"`）。 |

---

## 四、 实验历史日志格式 (`ExperimentLog`)

用户导出实验报告时，导出的 JSON 文件中的字段：

| 字段名称 | 数据类型 | 物理单位 | 数据来源等级 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | Number | 无 | 无 | 记录流水号。 |
| `image` | String | 无 | **Level 1 (原始观测数据)** | 实验快照的本地 URL 引用。 |
| `incidentAngle` | Float | 角度 ($^\circ$) | **Level 3** 或 **Level 5** | 记录时的入射角大小。 |
| `refractedAngle`| Float | 角度 ($^\circ$) | **Level 3** 或 **Level 4/5** | 记录时的折射角大小。 |
| `refractiveIndex`| Float | 无量纲 | **Level 3 (计算测量结果)** | 基于记录的角度，使用折射定律反推的折射率：$n = \sin i / \sin r$。 |
