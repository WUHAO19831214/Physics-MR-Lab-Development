export interface Point {
  x: number;
  y: number;
}

export interface AnalysisData {
  shape_type: string;
  shape_data?: ShapeData | null;
  vertex_count: number;
  vertices: Point[];
  refractive_index: number;
  incident_angle: number;
  refracted_angle: number;
  incident_ray: Point[];
  refracted_ray: Point[];
}

export type MediaMode = 'image' | 'video' | 'camera';

export interface ExperimentLog {
  id: number;
  image: string | null;
  incidentAngle: number;
  refractedAngle: number;
  refractiveIndex: number;
}

export interface ShapeData {
  id: string;
  type: 'rectangle' | 'semicircle' | 'quadrilateral' | 'line' | 'label' | 'angle' | 'interface_normal';
  cx: number;
  cy: number;
  rotation: number;
  width?: number;
  height?: number;
  radius?: number;
  vertices?: Point[];
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  lineType?: 'incident_ray' | 'refracted_ray' | 'normal' | 'interface';
  text?: string;
  angleType?: 'angle_i' | 'angle_r';
  arcPath?: string;
  sourceIds?: string[]; // IDs of parent shapes for auto-updating angles
  labelX?: number;
  labelY?: number;
  angleValue?: number;
}
