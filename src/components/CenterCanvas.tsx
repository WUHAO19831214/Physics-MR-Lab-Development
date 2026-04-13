import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Upload, RefreshCw, RotateCcw, ZoomIn, Video, Camera, MousePointer2, Eraser, Trash2, Undo, Redo, ArrowDownRight, ArrowUpRight, Crosshair, Minus, CircleDot, Type, Cloud, Droplet, Square, Circle, Hexagon } from 'lucide-react';
import { AnalysisData, MediaMode, ShapeData, Point } from '../types';

interface CenterCanvasProps {
  imageSrc: string | null;
  analysisData: AnalysisData | null;
  mediaMode: MediaMode;
  videoSrc: string | null;
  cameraStream: MediaStream | null;
  isSampling: boolean;
  recognitionMode: 'auto' | 'manual';
  shapes: ShapeData[];
  setShapes: React.Dispatch<React.SetStateAction<ShapeData[]>>;
  svgSize: { width: number, height: number };
  setSvgSize: React.Dispatch<React.SetStateAction<{ width: number, height: number }>>;
  isTeachingMode: boolean;
}

export default function CenterCanvas({ 
  imageSrc, 
  analysisData,
  mediaMode,
  videoSrc,
  cameraStream,
  isSampling,
  recognitionMode,
  shapes,
  setShapes,
  svgSize,
  setSvgSize,
  isTeachingMode
}: CenterCanvasProps) {
  const svgContainerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [activeTool, setActiveTool] = useState<string>('select');

  const [selectedShapeId, setSelectedShapeId] = useState<string | null>(null);
  const [draggingState, setDraggingState] = useState<{
    type: 'move' | 'rotate' | 'vertex' | 'resize' | 'resize_radius';
    shapeId: string;
    vertexIndex?: number;
    startX: number;
    startY: number;
    initialCx: number;
    initialCy: number;
    initialRotation: number;
    initialVertices?: Point[];
    initialWidth?: number;
    initialHeight?: number;
    initialRadius?: number;
  } | null>(null);

  const [drawingState, setDrawingState] = useState<{
    isDrawing: boolean;
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
  } | null>(null);
  
  const [selectedLinesForAngle, setSelectedLinesForAngle] = useState<string[]>([]);

  const addShape = (type: 'rectangle' | 'semicircle' | 'quadrilateral' | 'interface_normal') => {
    const cx = svgSize.width / 2;
    const cy = svgSize.height / 2;
    const newShape: ShapeData = {
      id: Date.now().toString(),
      type,
      cx,
      cy,
      rotation: 0,
    };

    if (type === 'rectangle') {
      newShape.width = 200;
      newShape.height = 100;
    } else if (type === 'semicircle') {
      newShape.radius = 100;
    } else if (type === 'quadrilateral') {
      newShape.vertices = [
        { x: -100, y: -50 },
        { x: 100, y: -50 },
        { x: 50, y: 50 },
        { x: -50, y: 50 },
      ];
    } else if (type === 'interface_normal') {
      newShape.width = 300;
      newShape.height = 300;
    }

    setShapes([...shapes, newShape]);
    setSelectedShapeId(newShape.id);
    setActiveTool('select');
  };

  const recalculateAngleShape = (angleShape: ShapeData, allShapes: ShapeData[]): ShapeData => {
    if (!angleShape.sourceIds || angleShape.sourceIds.length < 2) return angleShape;
    const s1 = allShapes.find(s => s.id === angleShape.sourceIds![0]);
    const s2 = allShapes.find(s => s.id === angleShape.sourceIds![1]);
    if (!s1 || !s2) return angleShape;

    const getLineCoords = (s: ShapeData) => {
      if (s.type === 'line') return { x1: s.x1!, y1: s.y1!, x2: s.x2!, y2: s.y2! };
      if (s.type === 'interface_normal') {
        const rad = s.rotation * Math.PI / 180;
        const h2 = s.height! / 2;
        // Normal line is local Y axis, Interface is local X axis. 
        // We want the Normal line for angle calculation.
        return {
          x1: s.cx + h2 * Math.sin(rad),
          y1: s.cy - h2 * Math.cos(rad),
          x2: s.cx - h2 * Math.sin(rad),
          y2: s.cy + h2 * Math.cos(rad)
        };
      }
      return null;
    };

    const l1 = getLineCoords(s1); // Normal (usually)
    const l2 = getLineCoords(s2); // Ray
    if (!l1 || !l2) return angleShape;

    const denom = (l1.x1 - l1.x2) * (l2.y1 - l2.y2) - (l1.y1 - l1.y2) * (l2.x1 - l2.x2);
    if (denom === 0) return angleShape;
    const px = ((l1.x1*l1.y2 - l1.y1*l1.x2)*(l2.x1 - l2.x2) - (l1.x1 - l1.x2)*(l2.x1*l2.y2 - l2.y1*l2.x2)) / denom;
    const py = ((l1.x1*l1.y2 - l1.y1*l1.x2)*(l2.y1 - l2.y2) - (l1.y1 - l1.y2)*(l2.x1*l2.y2 - l2.y1*l2.x2)) / denom;

    // Ray vector pointing AWAY from intersection
    const dist1 = Math.hypot(l2.x1 - px, l2.y1 - py);
    const dist2 = Math.hypot(l2.x2 - px, l2.y2 - py);
    let vRay = dist1 > dist2 ? { x: l2.x1 - px, y: l2.y1 - py } : { x: l2.x2 - px, y: l2.y2 - py };
    
    // Normal vector pointing TOWARDS the top half (which has the white circle)
    // (l1.x1, l1.y1) is the side with the rotation handle
    let vNormal = { x: l1.x1 - px, y: l1.y1 - py };
    
    // Normalize and orient
    const magRay = Math.sqrt(vRay.x**2 + vRay.y**2) || 1;
    vRay = { x: vRay.x/magRay, y: vRay.y/magRay };
    const magNorm = Math.sqrt(vNormal.x**2 + vNormal.y**2) || 1;
    vNormal = { x: vNormal.x/magNorm, y: vNormal.y/magNorm };

    // For angle_i, we want the angle with the normal side WITH the circle.
    // For angle_r, we want the angle with the normal side WITHOUT the circle.
    if (angleShape.angleType === 'angle_r') {
      vNormal = { x: -vNormal.x, y: -vNormal.y };
    }

    const dot = vRay.x * vNormal.x + vRay.y * vNormal.y;
    const angleRad = Math.acos(Math.max(-1, Math.min(1, dot)));
    const angleDeg = angleRad * (180 / Math.PI);

    // Dynamic Arc and Label Positioning
    const startAngle = Math.atan2(vNormal.y, vNormal.x);
    const endAngle = Math.atan2(vRay.y, vRay.x);
    
    // Determine the sweep direction (ensuring it's the smaller angle)
    let diff = endAngle - startAngle;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;

    const radius = 30;
    const xStart = px + radius * Math.cos(startAngle);
    const yStart = py + radius * Math.sin(startAngle);
    const xEnd = px + radius * Math.cos(startAngle + diff);
    const yEnd = py + radius * Math.sin(startAngle + diff);
    const largeArc = 0;
    const sweep = diff > 0 ? 1 : 0;

    const arcPath = `M ${xStart} ${yStart} A ${radius} ${radius} 0 ${largeArc} ${sweep} ${xEnd} ${yEnd}`;
    
    // Label position: middle of the arc, slightly further out
    const labelAngle = startAngle + diff / 2;
    const labelX = px + (radius + 15) * Math.cos(labelAngle);
    const labelY = py + (radius + 15) * Math.sin(labelAngle);

    return {
      ...angleShape,
      cx: px,
      cy: py,
      text: `${angleDeg.toFixed(1)}°`,
      arcPath,
      labelX,
      labelY,
      angleValue: angleDeg
    };
  };

  const autoAddAngle = (angleType: 'angle_i' | 'angle_r') => {
    const normalObj = shapes.find(s => s.type === 'interface_normal');
    if (!normalObj) return;

    const targetType = angleType === 'angle_i' ? 'incident_ray' : 'refracted_ray';
    const rays = shapes.filter(s => s.type === 'line' && s.lineType === targetType);
    if (rays.length === 0) return;

    // Find closest ray to normal center
    const closestRay = rays.reduce((prev, curr) => {
      const dPrev = Math.hypot(prev.cx - normalObj.cx, prev.cy - normalObj.cy);
      const dCurr = Math.hypot(curr.cx - normalObj.cx, curr.cy - normalObj.cy);
      return dCurr < dPrev ? curr : prev;
    });

    const newAngle: ShapeData = {
      id: `angle-${Date.now()}`,
      type: 'angle',
      angleType,
      sourceIds: [normalObj.id, closestRay.id],
      cx: 0, cy: 0, rotation: 0 // Will be calculated immediately
    };

    const finalizedAngle = recalculateAngleShape(newAngle, shapes);
    setShapes([...shapes, finalizedAngle]);
    setActiveTool('select');
  };

  const generateAngle = (id1: string, id2: string, angleType: string) => {
    // Legacy fallback for manual two-line selection
    const s1 = shapes.find(s => s.id === id1);
    const s2 = shapes.find(s => s.id === id2);
    if (!s1 || !s2) return;

    const newAngle: ShapeData = {
      id: Date.now().toString(),
      type: 'angle',
      angleType: angleType as any,
      sourceIds: [id1, id2],
      cx: 0, cy: 0, rotation: 0
    };
    const finalizedAngle = recalculateAngleShape(newAngle, shapes);
    setShapes(prev => [...prev, finalizedAngle]);
  };

  const getMousePosition = (clientX: number, clientY: number) => {
    const svg = svgContainerRef.current?.querySelector('svg');
    if (!svg) return { x: 0, y: 0 };
    let pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    return pt.matrixTransform(svg.getScreenCTM()!.inverse());
  };

  const handleSvgMouseDown = (e: React.MouseEvent) => {
    if (isTeachingMode) return;
    const pt = getMousePosition(e.clientX, e.clientY);
    const clickX = pt.x;
    const clickY = pt.y;

    if (e.target === e.currentTarget && activeTool === 'select') {
      setSelectedShapeId(null);
    } else if (['incident_ray', 'refracted_ray', 'normal', 'interface'].includes(activeTool)) {
      setDrawingState({ isDrawing: true, startX: clickX, startY: clickY, currentX: clickX, currentY: clickY });
    } else if (['label_air', 'label_water', 'label_glass'].includes(activeTool)) {
      const textMap: Record<string, string> = { 'label_air': '空气 (n≈1.0)', 'label_water': '水 (n≈1.33)', 'label_glass': '玻璃 (n≈1.5)' };
      setShapes(prev => [...prev, { id: Date.now().toString(), type: 'label', text: textMap[activeTool], cx: clickX, cy: clickY, rotation: 0 }]);
      setActiveTool('select');
    }
  };

  const handleSvgMouseMove = (e: React.MouseEvent) => {
    const pt = getMousePosition(e.clientX, e.clientY);
    const mouseX = pt.x;
    const mouseY = pt.y;

    if (drawingState && drawingState.isDrawing) {
      setDrawingState({ ...drawingState, currentX: mouseX, currentY: mouseY });
      return;
    }

    if (!draggingState) return;

    const startPt = getMousePosition(draggingState.startX, draggingState.startY);
    const dx = mouseX - startPt.x;
    const dy = mouseY - startPt.y;

    setShapes(prevShapes => {
      const newBaseShapes = prevShapes.map(shape => {
        if (shape.id !== draggingState.shapeId) return shape;

        if (draggingState.type === 'move') {
          return {
            ...shape,
            cx: draggingState.initialCx! + dx,
            cy: draggingState.initialCy! + dy,
          };
        } else if (draggingState.type === 'rotate') {
          const cx = shape.cx;
          const cy = shape.cy;
          const startAngle = Math.atan2(startPt.y - cy, startPt.x - cx);
          const currentAngle = Math.atan2(mouseY - cy, mouseX - cx);
          const angleDiff = (currentAngle - startAngle) * (180 / Math.PI);
          return {
            ...shape,
            rotation: draggingState.initialRotation! + angleDiff,
          };
        } else if (draggingState.type === 'vertex' && draggingState.vertexIndex !== undefined && shape.vertices && draggingState.initialVertices) {
          const angleRad = -shape.rotation * (Math.PI / 180);
          const localDx = dx * Math.cos(angleRad) - dy * Math.sin(angleRad);
          const localDy = dx * Math.sin(angleRad) + dy * Math.cos(angleRad);

          const newVertices = [...shape.vertices];
          newVertices[draggingState.vertexIndex] = {
            x: draggingState.initialVertices[draggingState.vertexIndex].x + localDx,
            y: draggingState.initialVertices[draggingState.vertexIndex].y + localDy,
          };
          return { ...shape, vertices: newVertices };
        } else if (draggingState.type === 'resize' && shape.width !== undefined && shape.height !== undefined && draggingState.initialWidth !== undefined && draggingState.initialHeight !== undefined) {
          const angleRad = -shape.rotation * (Math.PI / 180);
          const localDx = dx * Math.cos(angleRad) - dy * Math.sin(angleRad);
          const localDy = dx * Math.sin(angleRad) + dy * Math.cos(angleRad);
          return { 
            ...shape, 
            width: Math.max(20, draggingState.initialWidth + localDx * 2), 
            height: Math.max(20, draggingState.initialHeight + localDy * 2) 
          };
        } else if (draggingState.type === 'resize_radius' && shape.radius !== undefined && draggingState.initialRadius !== undefined) {
          const angleRad = -shape.rotation * (Math.PI / 180);
          const localDx = dx * Math.cos(angleRad) - dy * Math.sin(angleRad);
          return { 
            ...shape, 
            radius: Math.max(10, draggingState.initialRadius + localDx) 
          };
        }
        return shape;
      });

      // Part 2: Recalculate any dependent angles in real-time
      return newBaseShapes.map(s => {
          if (s.type === 'angle' && s.sourceIds && s.sourceIds.includes(draggingState.shapeId)) {
              return recalculateAngleShape(s, newBaseShapes);
          }
          return s;
      });
    });
  };

  const handleSvgMouseUp = () => {
    if (drawingState && drawingState.isDrawing) {
      if (Math.abs(drawingState.startX - drawingState.currentX) > 5 || Math.abs(drawingState.startY - drawingState.currentY) > 5) {
        setShapes(prev => [...prev, {
          id: Date.now().toString(),
          type: 'line',
          lineType: activeTool as any,
          x1: drawingState.startX, y1: drawingState.startY,
          x2: drawingState.currentX, y2: drawingState.currentY,
          rotation: 0,
          cx: (drawingState.startX + drawingState.currentX) / 2,
          cy: (drawingState.startY + drawingState.currentY) / 2,
        }]);
      }
      setDrawingState(null);
    }
    setDraggingState(null);
  };

  useEffect(() => {
    if (!svgContainerRef.current) return;
    const rect = svgContainerRef.current.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && svgSize.width === 0) {
      setSvgSize({ width: rect.width || 1000, height: rect.height || 750 });
    }
  }, [svgSize, setSvgSize]);

  // Handle camera stream attachment
  useEffect(() => {
    if (mediaMode === 'camera' && videoRef.current) {
      if (cameraStream) {
        videoRef.current.srcObject = cameraStream;
      } else {
        videoRef.current.srcObject = null;
      }
    }
  }, [mediaMode, cameraStream]);

  const mapCoord = useCallback((x: number, y: number) => {
    return {
      x: x * svgSize.width,
      y: y * svgSize.height
    };
  }, [svgSize]);

  const drawAutoSVG = () => {
    if (!analysisData || svgSize.width === 0) return null;

    const sW = svgSize.width;
    const sH = svgSize.height;

    const renderAutoGlassBlock = () => {
      const shape = analysisData.shape_data;
      if (!shape) {
        // Fallback polygon if no strict shape recognized
        if (analysisData.vertices && analysisData.vertices.length > 0) {
          const pts = analysisData.vertices.map(v => `${v.x * sW},${v.y * sH}`).join(' ');
          return (
            <polygon 
              points={pts}
              fill="rgba(6, 182, 212, 0.1)" stroke="#06b6d4" strokeWidth="2" strokeDasharray="8,4"
              className="animate-[pulse_3s_ease-in-out_infinite]"
            />
          );
        }
        return null;
      }

      if (shape.type === 'rectangle') {
         const w = shape.width! * sW;
         const h = shape.height! * sH;
         return (
           <rect 
             x={(shape.cx! * sW) - w/2} 
             y={(shape.cy! * sH) - h/2} 
             width={w} 
             height={h}
             transform={`rotate(${shape.rotation || 0} ${shape.cx! * sW} ${shape.cy! * sH})`}
             fill="rgba(6, 182, 212, 0.1)" stroke="#06b6d4" strokeWidth="2" strokeDasharray="8,4"
             className="animate-[pulse_3s_ease-in-out_infinite]"
           />
         );
      } else if (shape.type === 'semicircle') {
         const r = shape.radius! * sW;
         const cx = shape.cx! * sW;
         const cy = shape.cy! * sH;
         return (
           <path
             d={`M ${-r} 0 A ${r} ${r} 0 0 1 ${r} 0 Z`}
             transform={`translate(${cx}, ${cy}) rotate(${shape.rotation || 0})`}
             fill="rgba(6, 182, 212, 0.1)" stroke="#06b6d4" strokeWidth="2" strokeDasharray="8,4"
             className="animate-[pulse_3s_ease-in-out_infinite]"
           />
         );
      }
      return null;
    };

    const incStart = analysisData.incident_ray && analysisData.incident_ray.length >= 2 ? mapCoord(analysisData.incident_ray[0].x, analysisData.incident_ray[0].y) : null;
    const incEnd = analysisData.incident_ray && analysisData.incident_ray.length >= 2 ? mapCoord(analysisData.incident_ray[1].x, analysisData.incident_ray[1].y) : null;
    
    const refStart = analysisData.refracted_ray && analysisData.refracted_ray.length >= 2 ? mapCoord(analysisData.refracted_ray[0].x, analysisData.refracted_ray[0].y) : null;
    const refEnd = analysisData.refracted_ray && analysisData.refracted_ray.length >= 2 ? mapCoord(analysisData.refracted_ray[1].x, analysisData.refracted_ray[1].y) : null;

    return (
      <g className="pointer-events-none">
        {/* Glass Block Layer */}
        {renderAutoGlassBlock()}

        {/* Incident Ray */}
        {incStart && incEnd && (
          <line 
            x1={incStart.x} y1={incStart.y} 
            x2={incEnd.x} y2={incEnd.y} 
            stroke="#ef4444" 
            strokeWidth="4" 
          />
        )}
        
        {/* Refracted Ray */}
        {refStart && refEnd && (
          <line 
            x1={refStart.x} y1={refStart.y} 
            x2={refEnd.x} y2={refEnd.y} 
            stroke="#3b82f6" 
            strokeWidth="4" 
          />
        )}
      </g>
    );
  };

  const drawManualShapes = () => {
    return shapes.map(shape => {
      const isSelected = shape.id === selectedShapeId;
      const handleY = shape.type === 'rectangle' ? -shape.height! / 2 - 30 
                    : shape.type === 'semicircle' ? -shape.radius! - 30 
                    : shape.vertices ? Math.min(...shape.vertices.map(v => v.y)) - 30 : -50;

      return (
        <g 
          key={shape.id} 
          transform={`translate(${shape.cx}, ${shape.cy}) rotate(${shape.rotation})`}
          onMouseDown={(e) => {
            if (isTeachingMode) return;
            if (activeTool === 'select') {
              e.stopPropagation();
              setSelectedShapeId(shape.id);
              setDraggingState({
                type: 'move',
                shapeId: shape.id,
                startX: e.clientX,
                startY: e.clientY,
                initialCx: shape.cx,
                initialCy: shape.cy,
                initialRotation: shape.rotation,
              });
            } else if (activeTool === 'erase') {
              e.stopPropagation();
              setShapes(prev => prev.filter(s => s.id !== shape.id));
              if (selectedShapeId === shape.id) setSelectedShapeId(null);
            } else if (activeTool === 'normal' && shape.lineType === 'interface') {
               e.stopPropagation();
               const pt = getMousePosition(e.clientX, e.clientY);
               const dx = shape.x2! - shape.x1!;
               const dy = shape.y2! - shape.y1!;
               const len = Math.hypot(dx, dy);
               const normalLen = 150;
               
               setShapes(prev => [...prev, {
                 id: Date.now().toString(), type: 'line', lineType: 'normal',
                 x1: pt.x - (-dy/len) * normalLen, y1: pt.y - (dx/len) * normalLen,
                 x2: pt.x + (-dy/len) * normalLen, y2: pt.y + (dx/len) * normalLen,
                 cx: pt.x, cy: pt.y, rotation: 0
               }]);
               setActiveTool('select');
            } else if (activeTool === 'angle_i' || activeTool === 'angle_r') {
               // Selection logic for angle 
               e.stopPropagation();
               if (shape.type !== 'line' && shape.type !== 'interface_normal') return;
               const newSelection = [...selectedLinesForAngle, shape.id];
               if (newSelection.length === 2) {
                 generateAngle(newSelection[0], newSelection[1], activeTool);
                 setSelectedLinesForAngle([]);
                 setActiveTool('select');
               } else {
                 setSelectedLinesForAngle(newSelection);
               }
            }
          }}
          className={activeTool === 'select' ? 'cursor-move' : activeTool === 'erase' ? 'cursor-not-allowed' : ''}
        >
          {/* Shape Path */}
          {shape.type === 'rectangle' && (
            <rect 
              x={-shape.width! / 2} 
              y={-shape.height! / 2} 
              width={shape.width} 
              height={shape.height} 
              className="stroke-teal-400 fill-teal-500/10"
              strokeWidth="2"
            />
          )}
          {shape.type === 'semicircle' && (
            <path 
              d={`M ${-shape.radius!} 0 A ${shape.radius} ${shape.radius} 0 0 1 ${shape.radius!} 0 Z`} 
              className="stroke-teal-400 fill-teal-500/10"
              strokeWidth="2"
            />
          )}
          {shape.type === 'quadrilateral' && shape.vertices && (
            <polygon 
              points={shape.vertices.map(v => `${v.x},${v.y}`).join(' ')}
              className="stroke-teal-400 fill-teal-500/10"
              strokeWidth="2"
            />
          )}

          {shape.type === 'line' && (
            <line 
              x1={shape.x1! - shape.cx!} y1={shape.y1! - shape.cy!} 
              x2={shape.x2! - shape.cx!} y2={shape.y2! - shape.cy!} 
              className={`stroke-2 transition cursor-pointer hover:stroke-4 ${selectedShapeId === shape.id ? 'stroke-teal-400' : 
                shape.lineType === 'incident_ray' ? 'stroke-red-500' :
                shape.lineType === 'refracted_ray' ? 'stroke-blue-500' :
                shape.lineType === 'normal' ? 'stroke-gray-500 stroke-dasharray-[5,5]' :
                'stroke-zinc-800 dark:stroke-zinc-300'
              }`}
            />
          )}

          {shape.type === 'interface_normal' && (
            <g>
              {/* Interface: Yellow Solid Line */}
              <line 
                x1={-shape.width! / 2} y1={0} 
                x2={shape.width! / 2} y2={0} 
                className="stroke-yellow-400" 
                strokeWidth="3" 
              />
              {/* Normal: Blue Dashed Line */}
              <line 
                x1={0} y1={-shape.height! / 2} 
                x2={0} y2={shape.height! / 2} 
                className="stroke-blue-500" 
                strokeWidth="2" 
                strokeDasharray="6,6" 
              />
              {/* Perpendicular Symbol (Right Angle Mark) */}
              <path 
                d="M 0 -12 L 12 -12 L 12 0" 
                fill="none" 
                className="stroke-gray-400 dark:stroke-gray-600" 
                strokeWidth="1.5" 
              />
            </g>
          )}

          {shape.type === 'label' && (
            <text x={0} y={0} className="text-sm font-bold fill-gray-800 dark:fill-gray-200 pointer-events-none" textAnchor="middle" dominantBaseline="middle">
              {shape.text}
            </text>
          )}

          {shape.type === 'angle' && (
            <g>
              <path d={shape.arcPath} fill="none" className="text-cyan-500 stroke-cyan-500 stroke-2" />
              <text 
                x={shape.labelX! - shape.cx!} 
                y={shape.labelY! - shape.cy!} 
                className="text-lg font-bold fill-cyan-500 pointer-events-none" 
                textAnchor="middle" 
                dominantBaseline="middle"
                fontFamily="'Times New Roman', serif"
                fontStyle="italic"
              >
                {shape.angleType === 'angle_i' ? 'i' : 'r'}
              </text>
            </g>
          )}

          {/* Selection UI */}
          {isSelected && (
            <>
              {/* Rotation Handle */}
              <line 
                x1="0" y1={0} 
                x2="0" y2={handleY} 
                stroke="#2dd4bf" strokeWidth="1" strokeDasharray="2,2" 
              />
              <circle 
                cx="0" 
                cy={handleY} 
                r="6" 
                fill="#fff" stroke="#2dd4bf" strokeWidth="2"
                className="cursor-crosshair"
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setDraggingState({
                    type: 'rotate',
                    shapeId: shape.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    initialCx: shape.cx,
                    initialCy: shape.cy,
                    initialRotation: shape.rotation,
                  });
                }}
              />

              {/* Vertices for Quadrilateral */}
              {shape.type === 'quadrilateral' && shape.vertices && shape.vertices.map((v, idx) => (
                <circle 
                  key={idx}
                  cx={v.x} cy={v.y} r="5" 
                  fill="#fff" stroke="#2dd4bf" strokeWidth="2"
                  className="cursor-pointer"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    setDraggingState({
                      type: 'vertex',
                      shapeId: shape.id,
                      vertexIndex: idx,
                      startX: e.clientX,
                      startY: e.clientY,
                      initialCx: shape.cx,
                      initialCy: shape.cy,
                      initialRotation: shape.rotation,
                      initialVertices: shape.vertices ? [...shape.vertices] : undefined,
                    });
                  }}
                />
              ))}

              {/* Rectangle Resize Handle */}
              {shape.type === 'rectangle' && (
                <circle 
                  cx={shape.width! / 2} cy={shape.height! / 2} 
                  r="6" fill="#fff" stroke="#2dd4bf" strokeWidth="2" 
                  className="cursor-nwse-resize"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    setDraggingState({
                      type: 'resize', shapeId: shape.id,
                      startX: e.clientX, startY: e.clientY,
                      initialCx: shape.cx, initialCy: shape.cy, initialRotation: shape.rotation,
                      initialWidth: shape.width, initialHeight: shape.height
                    });
                  }}
                />
              )}

              {/* Semicircle Resize Handle */}
              {shape.type === 'semicircle' && (
                <circle 
                  cx={shape.radius!} cy={0} 
                  r="6" fill="#fff" stroke="#2dd4bf" strokeWidth="2" 
                  className="cursor-ew-resize"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    setDraggingState({
                      type: 'resize_radius', shapeId: shape.id,
                      startX: e.clientX, startY: e.clientY,
                      initialCx: shape.cx, initialCy: shape.cy, initialRotation: shape.rotation,
                      initialRadius: shape.radius
                    });
                  }}
                />
              )}

              {/* Interface Normal Resize Handle */}
              {shape.type === 'interface_normal' && (
                <circle 
                  cx={shape.width! / 2} cy={shape.height! / 2} 
                  r="6" fill="#fff" stroke="#2dd4bf" strokeWidth="2" 
                  className="cursor-nwse-resize"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    setDraggingState({
                      type: 'resize', shapeId: shape.id,
                      startX: e.clientX, startY: e.clientY,
                      initialCx: shape.cx, initialCy: shape.cy, initialRotation: shape.rotation,
                      initialWidth: shape.width, initialHeight: shape.height
                    });
                  }}
                />
              )}
            </>
          )}
        </g>
      );
    });
  };

  const getToolName = (id: string) => {
    const names: Record<string, string> = {
      'incident_ray': '绘制入射光',
      'refracted_ray': '绘制折射光',
      'interface_normal': '分界面和法线',
      'point': '标记点',
      'angle_i': '标注入射角',
      'angle_r': '标注折射角',
      'label_air': '放置空气标签',
      'label_water': '放置水标签',
      'label_glass': '放置玻璃标签',
      'erase': '橡皮擦'
    };
    return names[id] || id;
  };

  return (
    <main ref={svgContainerRef} className="relative flex-grow h-full overflow-hidden bg-gray-100 dark:bg-zinc-950 flex items-center justify-center transition-colors duration-300">
      {/* Background Media handled via logic. For images, we embed inside SVG to lock aspect ratio scale together. */}
      {mediaMode === 'image' && !imageSrc && (
        <div className="absolute inset-0 flex items-center justify-center text-gray-400 dark:text-zinc-700 flex-col gap-4">
          <Upload className="w-12 h-12 opacity-50 dark:opacity-20" />
          <p>请上传实景底图以开始实验</p>
        </div>
      )}

      {mediaMode === 'video' && (
        videoSrc ? (
          <video 
            src={videoSrc} 
            className="absolute inset-0 w-full h-full object-contain opacity-90 dark:opacity-80"
            controls={false}
            autoPlay
            loop
            muted
            playsInline
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-gray-400 dark:text-zinc-700 flex-col gap-4">
            <Video className="w-12 h-12 opacity-50 dark:opacity-20" />
            <p>请上传视频文件以开始实验</p>
          </div>
        )
      )}

      {mediaMode === 'camera' && (
        cameraStream ? (
          <video 
            ref={videoRef}
            className="absolute inset-0 w-full h-full object-contain opacity-90 dark:opacity-80 transform scale-x-[-1]"
            autoPlay
            playsInline
            muted
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-gray-400 dark:text-zinc-700 flex-col gap-4">
            <Camera className="w-12 h-12 opacity-50 dark:opacity-20" />
            <p>请开启摄像头以开始实验</p>
          </div>
        )
      )}

      <svg 
        className="absolute inset-0 w-full h-full" 
        viewBox={`0 0 ${svgSize.width || 1000} ${svgSize.height || 750}`}
        preserveAspectRatio="xMidYMid meet"
        onMouseDown={handleSvgMouseDown} 
        onMouseMove={handleSvgMouseMove} 
        onMouseUp={handleSvgMouseUp} 
        onMouseLeave={handleSvgMouseUp}
        style={{ pointerEvents: recognitionMode === 'manual' || activeTool !== 'select' ? 'auto' : 'none' }}
      >
        {mediaMode === 'image' && imageSrc && (
          <image href={imageSrc} width={svgSize.width || 1000} height={svgSize.height || 750} preserveAspectRatio="xMidYMid meet" opacity={0.9} />
        )}
        {recognitionMode === 'auto' && drawAutoSVG()}
        {recognitionMode === 'manual' && drawManualShapes()}

        {drawingState && drawingState.isDrawing && (
          <line
            x1={drawingState.startX} y1={drawingState.startY}
            x2={drawingState.currentX} y2={drawingState.currentY}
            className={`stroke-2 ${
              activeTool === 'incident_ray' ? 'stroke-red-500' :
              activeTool === 'refracted_ray' ? 'stroke-blue-500' :
              activeTool === 'normal' ? 'stroke-gray-500 stroke-dasharray-[5,5]' :
              'stroke-zinc-800 dark:stroke-zinc-300'
            }`}
          />
        )}
      </svg>

      {/* Dynamic Manual Marking Toolbar */}
      {recognitionMode === 'manual' && activeTool !== 'select' && !isTeachingMode && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30">
          <button 
            onClick={() => setActiveTool('select')}
            className="backdrop-blur-md bg-cyan-600/90 text-white px-5 py-2.5 rounded-full shadow-lg hover:shadow-cyan-500/20 flex items-center gap-3 transition hover:bg-cyan-500"
          >
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-40"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
            </span>
            <span className="font-medium text-sm">当前工具: {getToolName(activeTool)} (点击完成)</span>
          </button>
        </div>
      )}

      {recognitionMode === 'manual' && activeTool === 'select' && !isTeachingMode && (
        <div className="absolute top-20 left-0 right-0 z-30 flex justify-center pointer-events-none">
          <div className="backdrop-blur-md bg-white/85 dark:bg-zinc-900/85 py-1.5 px-3 rounded-xl border border-gray-200 dark:border-zinc-700/50 shadow-xl flex flex-row items-center gap-4 transition-colors duration-300 pointer-events-auto overflow-x-auto max-w-[95%]">
            
            {/* 1. 器材 */}
            <div className="flex items-center gap-1 border-r border-gray-300 dark:border-zinc-700 pr-3">
              <span className="text-[10px] font-bold text-gray-400 mr-1 hidden sm:block">器材</span>
              <ToolButton id="add_rect" icon={<Square size={14} />} label="长方形" active={false} onClick={() => addShape('rectangle')} />
              <ToolButton id="add_semi" icon={<Circle size={14} />} label="半圆形" active={false} onClick={() => addShape('semicircle')} />
              <ToolButton id="add_quad" icon={<Hexagon size={14} />} label="四边形" active={false} onClick={() => addShape('quadrilateral')} />
            </div>

            {/* 2. 光线/几何 */}
            <div className="flex items-center gap-1 border-r border-gray-300 dark:border-zinc-700 pr-3">
              <span className="text-[10px] font-bold text-gray-400 mr-1 hidden sm:block">绘图</span>
              <ToolButton id="interface_normal" icon={<Crosshair size={14} />} label="分界面和法线" active={false} onClick={() => addShape('interface_normal')} />
              <ToolButton id="incident_ray" icon={<ArrowDownRight size={14} />} label="入射光" active={false} onClick={() => setActiveTool('incident_ray')} />
              <ToolButton id="refracted_ray" icon={<ArrowUpRight size={14} />} label="折射光" active={false} onClick={() => setActiveTool('refracted_ray')} />
            </div>

            {/* 3. 标注与介质 */}
            <div className="flex items-center gap-1 border-r border-gray-300 dark:border-zinc-700 pr-3">
              <span className="text-[10px] font-bold text-gray-400 mr-1 hidden sm:block">标注</span>
              <ToolButton id="angle_i" icon={<Type size={14} />} label="∠i" active={false} onClick={() => autoAddAngle('angle_i')} />
              <ToolButton id="angle_r" icon={<Type size={14} />} label="∠r" active={false} onClick={() => autoAddAngle('angle_r')} />
              <div className="w-px h-4 bg-gray-200 dark:bg-zinc-700 mx-1"></div>
              <ToolButton id="label_air" icon={<Cloud size={14} />} label="空气" active={false} onClick={() => setActiveTool('label_air')} />
              <ToolButton id="label_water" icon={<Droplet size={14} />} label="水" active={false} onClick={() => setActiveTool('label_water')} />
              <ToolButton id="label_glass" icon={<Square size={14} />} label="玻璃" active={false} onClick={() => setActiveTool('label_glass')} />
            </div>

            {/* 4. 操作控制组 */}
            <div className="flex items-center gap-1 pl-1">
              <IconButton id="select" icon={<MousePointer2 size={16} />} active={activeTool === 'select'} onClick={() => setActiveTool('select')} title="游标选取" />
              <IconButton 
                id="erase" 
                icon={<Eraser size={16} />} 
                active={(activeTool as string) === 'erase'} 
                onClick={() => {
                  if (selectedShapeId) {
                    setShapes(prev => prev.filter(s => s.id !== selectedShapeId));
                    setSelectedShapeId(null);
                  } else {
                    setActiveTool('erase');
                  }
                }} 
                title="擦除" 
              />
              <IconButton 
                id="clear" 
                icon={<Trash2 size={16} />} 
                active={false} 
                onClick={() => { setShapes([]); setSelectedShapeId(null); }} 
                title="清空画布" 
                className="text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10" 
              />
            </div>

          </div>
        </div>
      )}

      {/* View Controls */}
      <div className="absolute bottom-6 left-6 z-20 flex gap-2">
        <div className="backdrop-blur-md bg-white/80 dark:bg-zinc-900/70 p-1.5 rounded-lg border border-gray-200 dark:border-zinc-700/50 flex flex-col gap-1 transition-colors duration-300">
          <button className="p-2 hover:bg-gray-100 dark:hover:bg-zinc-800 rounded transition text-gray-600 dark:text-zinc-300" title="Rotation">
            <RotateCcw className="w-5 h-5" />
          </button>
          <button className="p-2 hover:bg-gray-100 dark:hover:bg-zinc-800 rounded transition text-gray-600 dark:text-zinc-300" title="Zoom">
            <ZoomIn className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Top Right Status */}
      <div className="absolute top-6 right-6 z-20">
        <div className={`px-4 py-2 backdrop-blur-md border rounded-md text-xs font-mono transition-colors duration-300 flex items-center gap-2 ${isSampling ? 'bg-red-500/10 border-red-500/50 text-red-600 dark:text-red-400' : 'bg-white/80 dark:bg-zinc-900/70 border-gray-200 dark:border-zinc-700/50 text-gray-600 dark:text-zinc-400'}`}>
          {isSampling && <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>}
          Raw Capture Mode: {isSampling ? '实时采样中 60Hz' : '等待采样'}
        </div>
      </div>
    </main>
  );
}

const ToolButton = ({ icon, label, active, onClick }: any) => (
  <button
    onClick={onClick}
    className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-md transition-colors ${
      active 
        ? 'bg-cyan-500 text-white shadow-sm' 
        : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800'
    }`}
  >
    {icon}
    <span className="text-[9px] font-medium">{label}</span>
  </button>
);

const IconButton = ({ icon, active, onClick, title, className = '' }: any) => (
  <button
    onClick={onClick}
    title={title}
    className={`flex items-center justify-center p-2 rounded-md transition-colors ${
      active 
        ? 'bg-cyan-500 text-white shadow-sm' 
        : `text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 ${className}`
    }`}
  >
    {icon}
  </button>
);
