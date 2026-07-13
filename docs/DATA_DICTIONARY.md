# 数据字典与变量清单 (Data Dictionary)

本文件定义了 **Physics MR Lab** 项目中前后端接口传输及本地存储的核心数据结构，明确了每个字段的物理性质、单位、采样源及计算方式，以支撑研究的学术严谨度。

---

## 1. API 图像分析响应数据结构 (`AnalysisData`)

当执行自动图像识别 (`POST /api/analyze`) 时，后端向前端返回的数据字段描述如下：

| 字段名称 (Key) | 数据类型 (Type) | 物理单位 (Unit) | 数据采样频率 (Frequency) | 是否实测 (Measured) | 是否计算 (Calculated) | 是否插值 (Interpolated) | 是否AI/CV估计 (AI Estimated) | 字段来源与描述 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `status` | String | 无 | 单次/事件触发 | 否 | 否 | 否 | 否 | API 请求状态，通常为 `"success"` 或 `"error"`。 |
| `data.shape_type` | String | 无 | 单次/事件触发 | **是** | 否 | 否 | **是** | 玻璃砖轮廓类型。取值：`"Rectangle"`, `"Semicircle"`, `"Unknown"`。基于 Canny 边缘轮廓多边形拟合估计。 |
| `data.shape_data.cx` | Float | 比例值 ($0 \sim 1$) | 单次/事件触发 | **是** | **是** | 否 | **是** | 玻璃砖质心在图像 X 轴方向的百分比坐标。由图像矩（Moments）计算得出。 |
| `data.shape_data.cy` | Float | 比例值 ($0 \sim 1$) | 单次/事件触发 | **是** | **是** | 否 | **是** | 玻璃砖质心在图像 Y 轴方向的百分比坐标。由图像矩计算得出。 |
| `data.shape_data.width` | Float | 比例值 ($0 \sim 1$) | 单次/事件触发 | **是** | **是** | 否 | **是** | 玻璃砖拟合矩形的归一化物理宽度。由外接最小矩形（minAreaRect）计算。 |
| `data.shape_data.height`| Float | 比例值 ($0 \sim 1$) | 单次/事件触发 | **是** | **是** | 否 | **是** | 玻璃砖拟合矩形的归一化物理高度。由外接最小矩形计算。 |
| `data.shape_data.rotation`|Float | 角度 ($^\circ$) | 单次/事件触发 | **是** | **是** | 否 | **是** | 玻璃砖在二维平面上的倾斜旋转角度，范围为 $[-90, 0]$。 |
| `data.vertex_count` | Integer | 个数 | 单次/事件触发 | **是** | **是** | 否 | 否 | 玻璃砖轮廓检测到的角点个数（矩形为 4）。 |
| `data.vertices` | Array | 比例坐标对 | 单次/事件触发 | **是** | 否 | 否 | **是** | 角点像素坐标映射数组：`[{"x": x1, "y": y1}, ...]`。 |
| `data.refractive_index`| Float | 无（无量纲） | 单次/事件触发 | 否 | **是** | 否 | 否 | 测算得出的折射率。基于 $\sin i / \sin r$ 在真光线交点处计算所得，默认缺省为 $1.5$。 |
| `data.incident_angle` | Float | 角度 ($^\circ$) | 单次/事件触发 | **是** | **是** | 否 | **是** | 入射光线与法线的夹角。利用霍夫激光射线向量与界面法向量的点乘夹角计算所得。 |
| `data.refracted_angle`| Float | 角度 ($^\circ$) | 单次/事件触发 | **是** | **是** | 否 | **是** | 折射光线与法线的夹角。若为模拟状态，则由斯涅尔定律计算；若为实测，则由折射光线像素向量与法线点乘。 |
| `data.incident_ray` | Array | 比例坐标对 | 单次/事件触发 | **是** | 否 | 否 | **是** | 包含 2 个点坐标的数组，代表入射光线的起点与入射落点坐标对。 |
| `data.refracted_ray` | Array | 比例坐标对 | 单次/事件触发 | **是** | **是** | 否 | **是** | 包含 2 个点坐标的数组，代表折射光线的入射点与射出点坐标对。 |

---

## 2. 前端交互状态数据结构 (`ShapeData`)

当切换到“手动标注模式”或“教学仿真模式”时，由 React 全局 State (`shapes`) 维护的图形要素字段描述：

| 字段名称 (Key) | 数据类型 (Type) | 物理单位 (Unit) | 采样更新频率 (Frequency) | 是否实测 (Measured) | 是否计算 (Calculated) | 是否插值 (Interpolated) | 是否AI估计 (AI Estimated) | 说明 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | Number | 无 | 静态唯一 | 否 | 否 | 否 | 否 | 图元的唯一 ID 编号。 |
| `type` | String | 无 | 静态唯一 | 否 | 否 | 否 | 否 | 图元分类：`"rectangle"`, `"semicircle"`, `"line"`, `"angle"`, `"interface_normal"` 等。 |
| `x1`, `y1` | Float | 像素 (px) | 拖拽时即时更新 (约 $60\text{Hz}$) | 否 | **是** | 否 | 否 | 射线起点的画布绝对坐标。用户拖拉时即时改变。 |
| `x2`, `y2` | Float | 像素 (px) | 拖拽时即时更新 (约 $60\text{Hz}$) | 否 | **是** | 否 | 否 | 射线终点的画布绝对坐标。在“教学模式”下根据斯涅尔定律公式自动计算得出。 |
| `angleType` | String | 无 | 静态唯一 | 否 | 否 | 否 | 否 | 角度分类：`"angle_i"`（入射角环），`"angle_r"`（折射角环）。 |
| `angleValue` | Float | 角度 ($^\circ$) | 即时更新 (约 $60\text{Hz}$) | 否 | **是** | 否 | 否 | 2D 交互时动态计算出的角度浮点数值。 |
| `text` | String | 无 | 即时更新 (约 $60\text{Hz}$) | 否 | **是** | 否 | 否 | 渲染在画布上的夹角文字标签（例如 `"45.0°"`）。 |

---

## 3. 实验历史日志格式 (`ExperimentLog`)

用户导出实验报告时，导出的 JSON 文件中的字段：

| 字段名称 | 数据类型 | 物理单位 | 采样方式 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | Number | 无 | 自增序号 | 实验日志记录的流水号。 |
| `image` | String | 无（Base64/URL） | 静态快照 | 上传实验底图的本地存储临时对象 URL。 |
| `incidentAngle` | Float | 角度 ($^\circ$) | 采集记录快照 | 记录时的入射角大小。 |
| `refractedAngle`| Float | 角度 ($^\circ$) | 采集记录快照 | 记录时的折射角大小。 |
| `refractiveIndex`| Float | 无（无量纲） | 采集记录计算值| 根据公式计算得到的最终测定折射率：$n = \sin(\text{incidentAngle}) / \sin(\text{refractedAngle})$。 |
