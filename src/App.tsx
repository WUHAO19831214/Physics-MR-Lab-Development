import React, { useState, useEffect, useRef } from 'react';
import LeftPanel from './components/LeftPanel';
import CenterCanvas from './components/CenterCanvas';
import RightPanel from './components/RightPanel';
import ThreeDCanvas from './components/ThreeDCanvas';
import { AnalysisData, MediaMode, ExperimentLog, ShapeData } from './types';
import { X } from 'lucide-react';

export default function App() {
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [isTeachingMode, setIsTeachingMode] = useState(false);
  const [recognitionMode, setRecognitionMode] = useState<'auto' | 'manual'>('auto');
  const [incidentAngle, setIncidentAngle] = useState(45);
  const [analysisData, setAnalysisData] = useState<AnalysisData | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeView, setActiveView] = useState<'3d' | '2d' | 'split'>('2d');
  const [isLeftPanelOpen, setIsLeftPanelOpen] = useState(true);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);

  // Auto-collapse / expand when view changes
  useEffect(() => {
    if (activeView === 'split') {
      setIsLeftPanelOpen(false);
      setIsRightPanelOpen(false);
    } else {
      setIsLeftPanelOpen(true);
      setIsRightPanelOpen(true);
    }
  }, [activeView]);

  // Lifted shapes state from manual markup for real-time 3D sync
  const [shapes, setShapes] = useState<ShapeData[]>([]);
  // Lifted svgSize for accurate 2D to 3D mapping
  const [svgSize, setSvgSize] = useState({ width: 0, height: 0 });
  const lockedManualN = useRef<number | null>(null);

  // New states for media
  const [mediaMode, setMediaMode] = useState<MediaMode>('image');
  const [images, setImages] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [isSampling, setIsSampling] = useState(false);

  // Modal and Logs
  const [isTableModalOpen, setIsTableModalOpen] = useState(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [experimentLogs, setExperimentLogs] = useState<ExperimentLog[]>([]);
  const [selectedLogIds, setSelectedLogIds] = useState<number[]>([]);

  // Cleanup camera stream
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [cameraStream]);

  // Stop sampling when switching modes
  useEffect(() => {
    setIsSampling(false);
  }, [mediaMode]);

  const handleModeChange = (mode: 'auto' | 'manual') => {
    if (mode === 'manual' && recognitionMode === 'auto') {
      if (analysisData) {
        setIsConfirmModalOpen(true);
      } else {
        setRecognitionMode('manual');
      }
    } else if (mode === 'auto' && recognitionMode === 'manual') {
      setRecognitionMode('auto');
      simulateAnalysis();
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const newImages = Array.from(files).map(file => URL.createObjectURL(file));
      setImages(prev => [...prev, ...newImages]);
      setCurrentIndex(images.length);
      simulateAnalysis(newImages[0]);
    }
  };

  const handleThumbnailClick = (index: number) => {
    setCurrentIndex(index);
    simulateAnalysis(images[index]);
  };

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setVideoSrc(url);
      if (!analysisData) simulateAnalysis();
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      setCameraStream(stream);
      if (!analysisData) simulateAnalysis();
    } catch (err) {
      console.error("Error accessing camera:", err);
      alert("无法访问摄像头，请检查权限设置。");
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setIsSampling(false);
  };

  const simulateAnalysis = async (imgUrl?: string) => {
    setIsAnalyzing(true);
    try {
      const targetImg = imgUrl || images[currentIndex];
      if (!targetImg) {
        setIsAnalyzing(false);
        return;
      }

      // Fetch the blob from the object URL
      const response = await fetch(targetImg);
      const blob = await response.blob();

      const formData = new FormData();
      formData.append("file", blob, "upload.jpg");

      const res = await fetch("http://127.0.0.1:8000/api/analyze", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("API failed");
      
      const json = await res.json();
      const payload = json.data;
      
      if (payload) {
        setAnalysisData(payload);
        if (payload.incident_angle != null) {
            setIncidentAngle(payload.incident_angle);
        }
        
        // Log the experiment data
        setExperimentLogs(prev => [
          ...prev,
          {
            id: prev.length + 1,
            image: images[currentIndex] || null, // Use current image if available
            incidentAngle: payload.incident_angle || 0,
            refractedAngle: payload.refracted_angle || 0,
            refractiveIndex: payload.refractive_index || 1.5
          }
        ]);
      } else {
        setAnalysisData(null);
      }
    } catch (e) {
      console.error("Backend error:", e);
      // Optional: Add a user notification here if needed
      setAnalysisData(null);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Local Physics Engine: Handle teaching mode slider changes and sampling
  useEffect(() => {
    if (isTeachingMode && recognitionMode === 'manual') {
      if (lockedManualN.current === null) {
        const angleIShape = shapes.find(s => s.type === 'angle' && s.angleType === 'angle_i');
        const angleRShape = shapes.find(s => s.type === 'angle' && s.angleType === 'angle_r');
        if (angleIShape?.angleValue != null && angleRShape?.angleValue != null && angleRShape?.angleValue !== 0) {
          lockedManualN.current = Math.sin(angleIShape.angleValue * Math.PI / 180) / Math.sin(angleRShape.angleValue * Math.PI / 180);
        } else {
          lockedManualN.current = 1.5;
        }
      }
    } else {
      lockedManualN.current = null;
    }
  }, [isTeachingMode, recognitionMode, shapes]);

  useEffect(() => {
    if ((isTeachingMode || isSampling)) {
      if (recognitionMode === 'auto' && analysisData) {
        const n1 = 1.0;
        const n2 = analysisData.refractive_index || 1.5;
        
        const rad1 = (incidentAngle * Math.PI) / 180;
        const sin2 = (n1 * Math.sin(rad1)) / n2;
        
        let rad2 = 0;
        let isTIR = false;
        if (sin2 > 1) {
          isTIR = true;
          rad2 = rad1; // Reflection
        } else {
          rad2 = Math.asin(sin2);
        }
        
        const deg2 = (rad2 * 180) / Math.PI;
        
        const cx = 0.5;
        const cy = 0.6;
        const L_inc = 0.5;
        const L_ref = 0.5;
        
        const incX = cx - L_inc * Math.sin(rad1);
        const incY = cy - L_inc * Math.cos(rad1);
        
        let refX, refY;
        if (isTIR) {
           refX = cx + L_ref * Math.sin(rad2);
           refY = cy - L_ref * Math.cos(rad2);
        } else {
           refX = cx + L_ref * Math.sin(rad2);
           refY = cy + L_ref * Math.cos(rad2);
        }
  
        setAnalysisData(prev => prev ? {
          ...prev,
          incident_angle: incidentAngle,
          refracted_angle: deg2,
          incident_ray: [{x: incX, y: incY}, {x: cx, y: cy}],
          refracted_ray: [{x: cx, y: cy}, {x: refX, y: refY}]
        } : null);
      } else if (recognitionMode === 'manual') {
        const n1 = 1.0;
        const n2 = lockedManualN.current || 1.5;
        const rad1 = (incidentAngle * Math.PI) / 180;
        const sin2 = (n1 * Math.sin(rad1)) / n2;

        let rad2 = 0;
        let isTIR = false;
        if (sin2 > 1) {
          isTIR = true;
          rad2 = rad1;
        } else {
          rad2 = Math.asin(sin2);
        }

        setShapes(prevShapes => {
           const normalShape = prevShapes.find(s => s.type === 'interface_normal');
           if (!normalShape) return prevShapes;
           
           const originalInc = prevShapes.find(s => s.lineType === 'incident_ray');
           
           const cx = normalShape.cx!;
           const cy = normalShape.cy!;
           const normalRotRad = (normalShape.rotation || 0) * Math.PI / 180;
           
           // Determine which half of the normal to use based on original incident ray position
           let A = normalRotRad - Math.PI / 2; // Default Top
           if (originalInc && originalInc.x1 !== undefined && originalInc.y1 !== undefined) {
               const vRay = { x: originalInc.x1 - cx, y: originalInc.y1 - cy };
               const vNorm = { x: Math.cos(A), y: Math.sin(A) };
               // If original ray is on the opposite side of our 'A' normal, flip A
               if (vRay.x * vNorm.x + vRay.y * vNorm.y < 0) {
                   A += Math.PI;
               }
           }
           
           const L = Math.hypot(svgSize.width, svgSize.height) * 0.4;
           
           // Incident ray is at angle rad1 relative to normal A
           const incAngleAbs = A + rad1;
           const incX = cx + L * Math.cos(incAngleAbs);
           const incY = cy + L * Math.sin(incAngleAbs);
           
           let refAngleAbs;
           if (isTIR) {
               // Reflection: opposite side of normal, same side of interface
               refAngleAbs = A - rad1; 
           } else {
               // Refraction: same side of normal (relative to extension), opposite side of interface
               // incident is at A + rad1, extension is at (A+PI) + rad1. 
               // Refracted should be at (A+PI) + rad2 to be on "same side" of the normal line
               refAngleAbs = A + Math.PI + rad2;
           }

           const refX = cx + L * Math.cos(refAngleAbs);
           const refY = cy + L * Math.sin(refAngleAbs);

           let updated = false;
           const newShapes = prevShapes.map(s => {
              if (s.lineType === 'incident_ray') {
                  updated = true;
                  return { ...s, x1: incX, y1: incY, x2: cx, y2: cy, cx: (incX+cx)/2, cy: (incY+cy)/2 };
              }
              if (s.lineType === 'refracted_ray') {
                  updated = true;
                  return { ...s, x1: cx, y1: cy, x2: refX, y2: refY, cx: (cx+refX)/2, cy: (cy+refY)/2 };
              }
              return s;
           });
           
           if (!updated) return prevShapes;
           
           // We also need to force recalculate angles after moving rays
           return newShapes.map(s => {
             // We can't easily call recalculateAngleShape here since it is inside CenterCanvas.
             // But wait! CenterCanvas auto-recalculates them during drag, but here we changed coords bypassing drag.
             // Best to nullify angle text or let RightPanel recompute it based on incidentAngle state.
             // Actually RightPanel reads angle.angleValue! We must update the angle shape.
             // Or simpler: let shape.angleValue explicitly equal to incidentAngle and deg2!
             if (s.type === 'angle' && s.angleType === 'angle_i') {
                return { ...s, angleValue: incidentAngle, text: `${incidentAngle.toFixed(1)}°` };
             }
             if (s.type === 'angle' && s.angleType === 'angle_r') {
                const deg2 = rad2 * 180 / Math.PI;
                return { ...s, angleValue: deg2, text: `${deg2.toFixed(1)}°` };
             }
             return s;
           });
        });
      }
    }
  }, [incidentAngle, isTeachingMode, isSampling, recognitionMode, svgSize]);

  // High-frequency sampling simulation loop
  useEffect(() => {
    let animationFrameId: number;
    const startAngle = 45;
    const amplitude = 15;
    const speed = 0.002; // rad/ms

    const animate = (time: number) => {
      if (isSampling) {
        // Oscillate incident angle smoothly
        const newAngle = startAngle + amplitude * Math.sin(time * speed);
        setIncidentAngle(newAngle);
        animationFrameId = requestAnimationFrame(animate);
      }
    };

    if (isSampling) {
      animationFrameId = requestAnimationFrame(animate);
    }

    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
    };
  }, [isSampling]);

  return (
    <div className={`${isDarkMode ? 'dark' : ''} w-full h-screen`}>
      <div className="flex h-full w-full bg-gray-50 dark:bg-zinc-950 text-gray-900 dark:text-gray-100 font-sans overflow-hidden transition-colors duration-300">
        <LeftPanel 
          isDarkMode={isDarkMode}
          setIsDarkMode={setIsDarkMode}
          isTeachingMode={isTeachingMode}
          setIsTeachingMode={setIsTeachingMode}
          images={images}
          currentIndex={currentIndex}
          handleThumbnailClick={handleThumbnailClick}
          handleImageUpload={handleImageUpload}
          isAnalyzing={isAnalyzing}
          recognitionMode={recognitionMode}
          setRecognitionMode={handleModeChange}
          incidentAngle={incidentAngle}
          setIncidentAngle={setIncidentAngle}
          mediaMode={mediaMode}
          setMediaMode={setMediaMode}
          videoSrc={videoSrc}
          handleVideoUpload={handleVideoUpload}
          cameraStream={cameraStream}
          startCamera={startCamera}
          stopCamera={stopCamera}
          isSampling={isSampling}
          setIsSampling={setIsSampling}
          isOpen={isLeftPanelOpen}
          setIsOpen={setIsLeftPanelOpen}
        />
        
        {/* Dynamic Center Multi-View Container */}
        <div className="flex-1 flex flex-row h-full relative overflow-hidden">
          
          {/* Floating View Tabs */}
          <div className="absolute top-6 left-1/2 -translate-x-1/2 z-40 transition-all duration-300">
            <div className="inline-flex bg-white/70 dark:bg-zinc-900/70 backdrop-blur-md p-1 rounded-full border border-gray-200/50 dark:border-zinc-700/50 text-xs font-medium shadow-xl">
              <button 
                onClick={() => setActiveView('3d')}
                className={`px-5 py-2 rounded-full transition-all duration-300 ${
                  activeView === '3d' 
                    ? 'bg-white dark:bg-zinc-800 text-cyan-600 dark:text-cyan-400 shadow-md' 
                    : 'text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-200'
                }`}
              >
                3D 视图
              </button>
              <button 
                onClick={() => setActiveView('2d')}
                className={`px-5 py-2 rounded-full transition-all duration-300 ${
                  activeView === '2d' 
                    ? 'bg-white dark:bg-zinc-800 text-cyan-600 dark:text-cyan-400 shadow-md' 
                    : 'text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-200'
                }`}
              >
                2D 光路
              </button>
              <button 
                onClick={() => setActiveView('split')}
                className={`px-5 py-2 rounded-full transition-all duration-300 ${
                  activeView === 'split' 
                    ? 'bg-white dark:bg-zinc-800 text-cyan-600 dark:text-cyan-400 shadow-md' 
                    : 'text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-200'
                }`}
              >
                分屏对照
              </button>
            </div>
          </div>
          {(activeView === '2d' || activeView === 'split') && (
            <div className={`h-full relative ${activeView === 'split' ? 'w-1/2 border-r border-gray-300 dark:border-zinc-800' : 'w-full'}`}>
              <CenterCanvas 
                imageSrc={images[currentIndex] || null}
                analysisData={analysisData}
                mediaMode={mediaMode}
                videoSrc={videoSrc}
                cameraStream={cameraStream}
                isSampling={isSampling}
                recognitionMode={recognitionMode}
                shapes={shapes}
                setShapes={setShapes}
                svgSize={svgSize}
                setSvgSize={setSvgSize}
                isTeachingMode={isTeachingMode}
              />
            </div>
          )}

          {(activeView === '3d' || activeView === 'split') && (
            <div className={`h-full relative ${activeView === 'split' ? 'w-1/2' : 'w-full'} bg-zinc-950`}>
              <ThreeDCanvas 
                analysisData={analysisData} 
                shapes={shapes}
                svgSize={svgSize}
              />
            </div>
          )}
        </div>

        <RightPanel 
          analysisData={analysisData}
          onOpenHistory={() => setIsTableModalOpen(true)}
          shapes={shapes}
          recognitionMode={recognitionMode}
          isOpen={isRightPanelOpen}
          setIsOpen={setIsRightPanelOpen}
          onRecordData={(data) => {
            setExperimentLogs(prev => [
              ...prev,
              {
                id: prev.length > 0 ? Math.max(...prev.map(l => l.id)) + 1 : 1,
                image: images[currentIndex] || null,
                incidentAngle: data.incidentAngle,
                refractedAngle: data.refractedAngle,
                refractiveIndex: data.refractiveIndex
              }
            ]);
          }}
        />
      </div>

      {/* Experiment Data Modal */}
      {isTableModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm transition-opacity">
          <div className="bg-gray-800 rounded-lg p-6 w-3/4 max-w-2xl shadow-2xl relative border border-gray-700">
            <button 
              onClick={() => setIsTableModalOpen(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors p-1"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                📊 历史实验数据
              </h2>
              <div className="flex gap-3 pr-8">
                <button 
                  onClick={() => {
                    const toExport = experimentLogs.filter(log => selectedLogIds.includes(log.id));
                    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(toExport, null, 2));
                    const downloadAnchorNode = document.createElement('a');
                    downloadAnchorNode.setAttribute("href", dataStr);
                    downloadAnchorNode.setAttribute("download", "experiment_data.json");
                    document.body.appendChild(downloadAnchorNode); // required for firefox
                    downloadAnchorNode.click();
                    downloadAnchorNode.remove();
                  }}
                  disabled={selectedLogIds.length === 0}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed rounded transition-colors"
                >
                  导出选定 ({selectedLogIds.length})
                </button>
                <button 
                  onClick={() => {
                    setExperimentLogs(prev => prev.filter(log => !selectedLogIds.includes(log.id)));
                    setSelectedLogIds([]);
                  }}
                  disabled={selectedLogIds.length === 0}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed rounded transition-colors"
                >
                  删除选定 ({selectedLogIds.length})
                </button>
              </div>
            </div>
            
            <div className="overflow-x-auto rounded-lg border border-gray-700 max-h-[60vh]">
              <table className="w-full text-sm text-left text-gray-300">
                <thead className="text-xs text-gray-400 uppercase bg-gray-900/50 border-b border-gray-700 sticky top-0">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      <input 
                        type="checkbox" 
                        className="rounded border-gray-500 text-cyan-500 focus:ring-cyan-500 bg-gray-700" 
                        checked={experimentLogs.length > 0 && selectedLogIds.length === experimentLogs.length}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedLogIds(experimentLogs.map(l => l.id));
                          } else {
                            setSelectedLogIds([]);
                          }
                        }}
                      />
                    </th>
                    <th scope="col" className="px-6 py-3 font-semibold">序号</th>
                    <th scope="col" className="px-6 py-3 font-semibold">图片缩略</th>
                    <th scope="col" className="px-6 py-3 font-semibold">入射角 <span className="font-serif italic font-bold">i</span></th>
                    <th scope="col" className="px-6 py-3 font-semibold">折射角 <span className="font-serif italic font-bold">r</span></th>
                    <th scope="col" className="px-6 py-3 font-semibold">折射率 n</th>
                  </tr>
                </thead>
                <tbody>
                  {experimentLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                        暂无实验数据，请先上传图片或进行识别。
                      </td>
                    </tr>
                  ) : (
                    experimentLogs.map((log, index) => (
                      <tr key={log.id} className={`border-b border-gray-700/50 hover:bg-gray-700/60 transition-colors ${index % 2 === 0 ? 'bg-gray-800/40' : 'bg-transparent'}`}>
                        <td className="px-4 py-4">
                          <input 
                            type="checkbox" 
                            className="rounded border-gray-500 text-cyan-500 focus:ring-cyan-500 bg-gray-700" 
                            checked={selectedLogIds.includes(log.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedLogIds(prev => [...prev, log.id]);
                              } else {
                                setSelectedLogIds(prev => prev.filter(id => id !== log.id));
                              }
                            }}
                          />
                        </td>
                        <td className="px-6 py-4 font-mono">{log.id}</td>
                        <td className="px-6 py-4">
                          {log.image ? (
                            <img src={log.image} alt={`Thumbnail ${log.id}`} className="w-10 h-10 object-cover rounded border border-gray-600" />
                          ) : (
                            <span className="text-gray-500 italic text-xs">无图片</span>
                          )}
                        </td>
                        <td className="px-6 py-4 font-mono text-cyan-400">{log.incidentAngle.toFixed(2)}°</td>
                        <td className="px-6 py-4 font-mono text-cyan-400">{log.refractedAngle.toFixed(2)}°</td>
                        <td className="px-6 py-4 font-mono font-bold text-white">{log.refractiveIndex.toFixed(2)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Mode Switch Modal */}
      {isConfirmModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm transition-opacity">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-80 shadow-2xl border border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">切换模式</h3>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
              确认切换到手动标记模式？此操作将清除当前的自动分析结果。
            </p>
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setIsConfirmModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md transition-colors"
              >
                取消
              </button>
              <button 
                onClick={() => {
                  setAnalysisData(null);
                  setRecognitionMode('manual');
                  setIsConfirmModalOpen(false);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-cyan-500 hover:bg-cyan-600 rounded-md transition-colors"
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
