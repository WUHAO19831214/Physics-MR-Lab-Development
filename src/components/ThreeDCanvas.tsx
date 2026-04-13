import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Grid, Line, Center, Environment } from '@react-three/drei';
import * as THREE from 'three';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { AnalysisData, ShapeData, Point } from '../types';

interface ThreeDCanvasProps {
  analysisData: AnalysisData | null;
  shapes: ShapeData[];
  svgSize: { width: number, height: number };
}

// Convert 2D coordinates (SVG local or relative) to 3D world coords
const getScaledCoord = (pt: Point | {x: number, y: number}, svgSize: { width: number, height: number }) => {
  const isRelative = pt.x <= 1 && pt.y <= 1;
  const w = svgSize.width || 800; // fallback if zero
  const h = svgSize.height || 600;
  
  const rx = isRelative ? pt.x : pt.x / w;
  const ry = isRelative ? pt.y : pt.y / h;
  // Create proportional depth mapping based on screen aspect ratio
  const zScale = 10 * (h / w); 
  return new THREE.Vector3((rx - 0.5) * 10, 0.4, (ry - 0.5) * zScale);
};

const GlassMaterial = ({ n = 1.5, glareLevel = 'high', lightIntensity = 1 }: { n?: number, glareLevel?: string, lightIntensity?: number }) => {
  // Real glass is perfectly smooth. Blurry roughness causes the milky white blowout.
  // We control "glare" by adjusting the reflection intensity, not by making it rough/blurry.
  let clearcoat = 1.0;
  let envMapIntensity = 1.0;
  
  if (glareLevel === 'med') {
    clearcoat = 0.6;
    envMapIntensity = 0.6;
  } else if (glareLevel === 'low') {
    clearcoat = 0.3;
    envMapIntensity = 0.3;
  } else if (glareLevel === 'none') {
    clearcoat = 0.0;
    envMapIntensity = 0.05;
  }

  return (
    <meshPhysicalMaterial 
      transparent={true}
      opacity={0.15} // Very transparent head-on
      metalness={0.1}
      roughness={0.02} // Keep close to 0; real glass isn't frosted
      clearcoat={clearcoat}
      clearcoatRoughness={0.02}
      ior={n} 
      reflectivity={1.0}
      color="#88ccbb" // Classic silicate glass green/cyan tint
      envMapIntensity={envMapIntensity * lightIntensity}
      side={THREE.DoubleSide} 
      depthWrite={false} 
    />
  );
};

const ExtrudedQuad = ({ shape, widthScale, glareLevel, lightIntensity }: { shape: ShapeData, widthScale: number, glareLevel: string, lightIntensity: number }) => {
  const geo = useMemo(() => {
    if (!shape.vertices) return null;
    const s = new THREE.Shape();
    const scale = widthScale; // Dynamic scale instead of fixed 1/40
    shape.vertices.forEach((v, idx) => {
      if (idx === 0) s.moveTo(v.x * scale, v.y * scale);
      else s.lineTo(v.x * scale, v.y * scale);
    });
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.8, bevelEnabled: false });
  }, [shape.vertices, widthScale]);

  if (!geo) return null;
  return (
    <mesh geometry={geo} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.4, 0]}>
      <GlassMaterial n={1.5} glareLevel={glareLevel} lightIntensity={lightIntensity} />
    </mesh>
  );
};

export default function ThreeDCanvas({ analysisData, shapes, svgSize }: ThreeDCanvasProps) {
  const [glareLevel, setGlareLevel] = useState<string>('high');
  const [showManualNormal, setShowManualNormal] = useState<boolean>(true);
  
  // Default static light values
  const lightIntensity = 1.0;
  const lightPos2D = { x: 0.5, y: 0.5 };

  const widthScale = 10 / (svgSize.width || 800); // converting pixels to 3D units

  // Auto mode rays
  const incidentRayPath = useMemo(() => {
    if (!analysisData?.incident_ray || analysisData.incident_ray.length < 2) return null;
    return analysisData.incident_ray.map(pt => getScaledCoord(pt, svgSize));
  }, [analysisData, svgSize]);

  const refractedRayPath = useMemo(() => {
    if (!analysisData?.refracted_ray || analysisData.refracted_ray.length < 2) return null;
    return analysisData.refracted_ray.map(pt => getScaledCoord(pt, svgSize));
  }, [analysisData, svgSize]);

  // Manual mode rays
  const manualRays = useMemo(() => {
    const rays: THREE.Vector3[][] = [];
    shapes.forEach(s => {
      if (s.type === 'line' && (s.lineType === 'incident_ray' || s.lineType === 'refracted_ray')) {
        if (s.x1 != null && s.y1 != null && s.x2 != null && s.y2 != null) {
          rays.push([
            getScaledCoord({ x: s.x1, y: s.y1 }, svgSize),
            getScaledCoord({ x: s.x2, y: s.y2 }, svgSize)
          ]);
        }
      }
    });
    return rays;
  }, [shapes, svgSize]);

  // Extract interface and normal to 3D Lines
  const manualInterfaceNormal = useMemo(() => {
    const s = shapes.find(s => s.type === 'interface_normal');
    if (!s || s.cx == null || s.cy == null || s.width == null || s.height == null) return null;

    const rad = (s.rotation || 0) * Math.PI / 180;
    const cx = s.cx;
    const cy = s.cy;
    const w2 = s.width / 2;
    const h2 = s.height / 2;

    const iX1 = cx - w2 * Math.cos(rad);
    const iY1 = cy - w2 * Math.sin(rad);
    const iX2 = cx + w2 * Math.cos(rad);
    const iY2 = cy + w2 * Math.sin(rad);

    const nX1 = cx + h2 * Math.sin(rad);
    const nY1 = cy - h2 * Math.cos(rad);
    const nX2 = cx - h2 * Math.sin(rad);
    const nY2 = cy + h2 * Math.cos(rad);

    return {
      interface: [getScaledCoord({ x: iX1, y: iY1 }, svgSize), getScaledCoord({ x: iX2, y: iY2 }, svgSize)],
      normal: [getScaledCoord({ x: nX1, y: nY1 }, svgSize), getScaledCoord({ x: nX2, y: nY2 }, svgSize)]
    };
  }, [shapes, svgSize]);

  return (
    <div className="w-full h-full relative bg-zinc-950">
      <Canvas camera={{ position: [0, 8, 8], fov: 45 }}>
        <color attach="background" args={['#09090b']} />
        <ambientLight intensity={0.5 * lightIntensity} />
        {/* Dynamic Hemisphere Light Position */}
        <directionalLight 
          position={[
            lightPos2D.x * 10, 
            Math.max(0.1, Math.sqrt(1 - (lightPos2D.x**2 + lightPos2D.y**2))) * 10, 
            lightPos2D.y * 10
          ]} 
          intensity={lightIntensity * 1.5} 
          castShadow 
        />
        {lightIntensity > 0 && <Environment preset="studio" />}

        {/* Physics Base Plate (Grid) */}
        <Grid
          position={[0, -0.01, 0]}
          args={[20, 20]}
          cellSize={1} // cm scale
          cellThickness={1}
          cellColor="#555"
          sectionSize={5}
          sectionThickness={1.5}
          sectionColor="#999"
          fadeDistance={30}
          fadeStrength={1}
        />
        <axesHelper args={[2]} />


        {/* 3D Projection of Reference Normal & Interface */}
        {showManualNormal && manualInterfaceNormal && (
          <group>
            {/* Interface Line */}
            <Line 
              points={manualInterfaceNormal.interface as any}
              color="#eab308" // yellow-400 equivalent
              lineWidth={3} 
              transparent opacity={0.6}
              depthTest={false}
            />
            {/* Normal Line */}
            <Line 
              points={manualInterfaceNormal.normal as any}
              color="#3b82f6" // blue-500 equivalent
              lineWidth={1.5}
              dashed
              dashScale={5}
              dashSize={1}
              gapSize={0.5}
              transparent opacity={0.8}
              depthTest={false}
            />
          </group>
        )}

        {/* Render Auto Analysis Data Component (Semicircle / Glass) */}
        {analysisData && analysisData.shape_data && (
          <group 
            position={[getScaledCoord({x: analysisData.shape_data.cx! * svgSize.width, y: analysisData.shape_data.cy! * svgSize.height}, svgSize).x, 0.4, getScaledCoord({x: analysisData.shape_data.cx! * svgSize.width, y: analysisData.shape_data.cy! * svgSize.height}, svgSize).z]} 
            rotation={[0, -(analysisData.shape_data.rotation || 0) * Math.PI / 180, 0]}
          >
            {analysisData.shape_data.type === 'rectangle' ? (
              <mesh>
                <boxGeometry args={[analysisData.shape_data.width! * svgSize.width * widthScale, 0.8, analysisData.shape_data.height! * svgSize.height * widthScale]} />
                <GlassMaterial n={analysisData.refractive_index} glareLevel={glareLevel} lightIntensity={lightIntensity} />
              </mesh>
            ) : analysisData.shape_data.type === 'semicircle' ? (
              <mesh>
                <cylinderGeometry args={[analysisData.shape_data.radius! * svgSize.width * widthScale, analysisData.shape_data.radius! * svgSize.width * widthScale, 0.8, 32, 1, false, Math.PI / 2, Math.PI]} />
                <GlassMaterial n={analysisData.refractive_index} glareLevel={glareLevel} lightIntensity={lightIntensity} />
              </mesh>
            ) : null}
          </group>
        )}

        {/* Render Manual Mode Shapes (Semicircle / Rectangle / Quadrilateral glass blocks) */}
        {shapes.filter(s => s.type === 'rectangle' || s.type === 'semicircle' || s.type === 'quadrilateral').map((shape, i) => {
          const pt3 = getScaledCoord({ x: shape.cx, y: shape.cy }, svgSize);
          return (
            <group key={shape.id} position={[pt3.x, 0.4, pt3.z]} rotation={[0, -shape.rotation * Math.PI / 180, 0]}>
              {shape.type === 'rectangle' ? (
                <mesh>
                  <boxGeometry args={[shape.width ? shape.width * widthScale : 4, 0.8, shape.height ? shape.height * widthScale : 2]} />
                  <GlassMaterial n={1.5} glareLevel={glareLevel} lightIntensity={lightIntensity} />
                </mesh>
              ) : shape.type === 'semicircle' ? (
                <mesh>
                  <cylinderGeometry args={[shape.radius ? shape.radius * widthScale : 2, shape.radius ? shape.radius * widthScale : 2, 0.8, 32, 1, false, Math.PI / 2, Math.PI]} />
                  <GlassMaterial n={1.5} glareLevel={glareLevel} lightIntensity={lightIntensity} />
                </mesh>
              ) : (
                <ExtrudedQuad shape={shape} widthScale={widthScale} glareLevel={glareLevel} lightIntensity={lightIntensity} />
              )}
            </group>
          );
        })}

        {/* Lasers: Auto Incident Ray */}
        {incidentRayPath && (
          <Line
            points={incidentRayPath}
            color="#ff0000"
            lineWidth={4}
            transparent
            opacity={0.8}
            depthTest={false}
            renderOrder={1}
          />
        )}
        
        {/* Lasers: Auto Refracted Ray */}
        {refractedRayPath && (
          <Line
            points={refractedRayPath}
            color="#ff3333"
            lineWidth={3}
            transparent
            opacity={0.7}
            depthTest={false}
            renderOrder={1}
          />
        )}

        {/* Lasers: Manual Rays */}
        {manualRays.map((ray, i) => (
          <Line
            key={`mray-${i}`}
            points={ray}
            color="#ff1111"
            lineWidth={3.5}
            transparent
            opacity={0.85}
            depthTest={false}
            renderOrder={1}
          />
        ))}

        {/* Post-processing Bloom for Laser Glow */}
        {glareLevel !== 'none' && (
          <EffectComposer>
            <Bloom luminanceThreshold={0.8} mipmapBlur intensity={
              glareLevel === 'high' ? 1.5 :
              glareLevel === 'med' ? 1.0 : 0.5
            } />
          </EffectComposer>
        )}

        <OrbitControls 
          makeDefault 
          minPolarAngle={0} 
          maxPolarAngle={Math.PI / 2 + 0.1}
          enableDamping
          dampingFactor={0.05}
        />
      </Canvas>

      <div className="absolute top-4 left-4 z-10 pointer-events-none">
        <div className="bg-black/60 backdrop-blur-md px-4 py-3 rounded-lg border border-white/10 text-white font-mono text-xs flex flex-col gap-1 shadow-[0_0_20px_rgba(0,0,0,0.5)]">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            <span className="font-bold text-cyan-400 text-sm tracking-wide">3D LAB VIEW</span>
          </div>
          <span className="text-gray-300 flex items-center gap-2"><div className="w-1 h-1 bg-gray-500 rounded-full" /> Orbit: Left Click & Drag</span>
          <span className="text-gray-300 flex items-center gap-2"><div className="w-1 h-1 bg-gray-500 rounded-full" /> Pan: Right Click & Drag</span>
          <span className="text-gray-300 flex items-center gap-2"><div className="w-1 h-1 bg-gray-500 rounded-full" /> Zoom: Scroll</span>
          {analysisData && (
            <div className="mt-2 pt-2 border-t border-white/20 flex flex-col gap-1">
              <span className="text-emerald-400 font-bold">Material: Glass</span>
              <span>n = {analysisData.refractive_index.toFixed(2)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Light Control Panel */}
      <div className="absolute top-4 right-4 z-20">
        <div className="bg-black/60 backdrop-blur-md px-4 py-3 rounded-lg border border-white/10 text-white flex flex-col gap-2 shadow-[0_0_20px_rgba(0,0,0,0.5)] w-32 transition-colors duration-300">
          <div className="text-[10px] text-gray-400 mb-1">反射光泽 (高光)</div>
          <div className="flex bg-gray-800 rounded-md overflow-hidden text-xs flex-wrap">
            {['high', 'med', 'low', 'none'].map((level) => (
              <button 
                key={level}
                onClick={() => setGlareLevel(level)}
                className={`flex-[1_0_45%] py-1.5 text-[10px] text-center transition-colors border-r border-b border-white/5 last:border-r-0 ${
                  glareLevel === level 
                    ? 'bg-cyan-600 text-white font-bold' 
                    : 'text-gray-400 hover:bg-gray-700 hover:text-white'
                }`}
              >
                {level === 'high' ? '高' : level === 'med' ? '中' : level === 'low' ? '低' : '无'}
              </button>
            ))}
          </div>
          
          <div className="flex gap-2 border-t border-gray-700 pt-3">
            <label className="text-xs text-gray-400 flex items-center gap-2 cursor-pointer hover:text-white transition-colors">
              <input 
                type="checkbox" 
                checked={showManualNormal} 
                onChange={(e) => setShowManualNormal(e.target.checked)} 
                className="rounded border-gray-500 text-cyan-500 focus:ring-cyan-500 bg-zinc-800"
              />
              显示法线及分界面网格
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
