import React, { useRef } from 'react';
import { Upload, CheckCircle2, RefreshCw, GraduationCap, Sun, Moon, Image as ImageIcon, Video, Camera, Play, Square, ChevronRight, ChevronLeft } from 'lucide-react';
import { MediaMode } from '../types';

interface LeftPanelProps {
  isDarkMode: boolean;
  setIsDarkMode: (val: boolean) => void;
  isTeachingMode: boolean;
  setIsTeachingMode: (val: boolean) => void;
  images: string[];
  currentIndex: number;
  handleThumbnailClick: (index: number) => void;
  handleImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isAnalyzing: boolean;
  recognitionMode: 'auto' | 'manual';
  setRecognitionMode: (val: 'auto' | 'manual') => void;
  incidentAngle: number;
  setIncidentAngle: (val: number) => void;
  mediaMode: MediaMode;
  setMediaMode: (mode: MediaMode) => void;
  videoSrc: string | null;
  handleVideoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  cameraStream: MediaStream | null;
  startCamera: () => void;
  stopCamera: () => void;
  isSampling: boolean;
  setIsSampling: (val: boolean) => void;
  isOpen: boolean;
  setIsOpen: (val: boolean) => void;
}

export default function LeftPanel({
  isDarkMode,
  setIsDarkMode,
  isTeachingMode,
  setIsTeachingMode,
  images,
  currentIndex,
  handleThumbnailClick,
  handleImageUpload,
  isAnalyzing,
  recognitionMode,
  setRecognitionMode,
  incidentAngle,
  setIncidentAngle,
  mediaMode,
  setMediaMode,
  videoSrc,
  handleVideoUpload,
  cameraStream,
  startCamera,
  stopCamera,
  isSampling,
  setIsSampling,
  isOpen,
  setIsOpen,
}: LeftPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  return (
    <aside className={`bg-white dark:bg-zinc-900 border-r border-gray-200 dark:border-zinc-800 flex flex-col z-20 shrink-0 transition-all duration-300 relative ${isOpen ? 'w-64 lg:w-80 p-5' : 'w-12 p-2 items-center'}`}>
      {!isOpen ? (
        <button onClick={() => setIsOpen(true)} className="mt-4 p-2.5 rounded-md hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors text-gray-500 relative group" title="展开左侧面版">
          <ChevronRight className="w-5 h-5" />
        </button>
      ) : (
        <>
          <button onClick={() => setIsOpen(false)} className="absolute top-4 right-4 p-1 rounded-md hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors text-gray-400 dark:text-zinc-500" title="收起面版">
             <ChevronLeft className="w-4 h-4" />
          </button>
          
          {/* Header */}
      <div className="mb-8 flex justify-between items-start">
        <div>
          <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-500 to-blue-600 dark:from-cyan-400 dark:to-blue-500">
            MR 物理实验室
          </h1>
          <p className="text-[10px] text-gray-500 dark:text-zinc-500 tracking-widest mt-1 uppercase">Physics MR Virtual Lab</p>
        </div>
        <button 
          onClick={() => setIsDarkMode(!isDarkMode)}
          className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors text-gray-600 dark:text-zinc-400"
        >
          {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      {/* Teaching Mode Toggle */}
      <div className="flex items-center justify-between mb-8 p-3 rounded-lg bg-gray-50 dark:bg-zinc-950 border border-gray-200 dark:border-zinc-800 transition-colors duration-300">
        <div className="flex items-center gap-2">
          <GraduationCap className="w-4 h-4 text-gray-500 dark:text-zinc-400" />
          <span className="text-sm font-semibold text-gray-800 dark:text-gray-200">教学模式</span>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input type="checkbox" className="sr-only peer" checked={isTeachingMode} onChange={(e) => setIsTeachingMode(e.target.checked)} />
          <div className="w-9 h-5 bg-gray-300 dark:bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-500"></div>
        </label>
      </div>

      <nav className="space-y-8 overflow-y-auto flex-grow">
        {/* Step 1 */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-500 dark:text-zinc-500 uppercase tracking-wider font-semibold">Step 01 媒体源</span>
            {((mediaMode === 'image' && images.length > 0) || (mediaMode === 'video' && videoSrc) || (mediaMode === 'camera' && cameraStream)) && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
          </div>
          
          {/* Media Mode Tabs */}
          <div className="flex bg-gray-100 dark:bg-zinc-800 p-1 rounded-lg">
            <button
              onClick={() => setMediaMode('image')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-all ${mediaMode === 'image' ? 'bg-white dark:bg-zinc-700 shadow-sm text-cyan-600 dark:text-cyan-400' : 'text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-200'}`}
            >
              <ImageIcon className="w-3.5 h-3.5" /> 图片
            </button>
            <button
              onClick={() => setMediaMode('video')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-all ${mediaMode === 'video' ? 'bg-white dark:bg-zinc-700 shadow-sm text-cyan-600 dark:text-cyan-400' : 'text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-200'}`}
            >
              <Video className="w-3.5 h-3.5" /> 视频
            </button>
            <button
              onClick={() => setMediaMode('camera')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-all ${mediaMode === 'camera' ? 'bg-white dark:bg-zinc-700 shadow-sm text-cyan-600 dark:text-cyan-400' : 'text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-200'}`}
            >
              <Camera className="w-3.5 h-3.5" /> 摄像头
            </button>
          </div>

          {/* Media Controls based on Mode */}
          <div className="mt-3">
            {mediaMode === 'image' && (
              <>
                <input type="file" accept="image/*" multiple className="hidden" ref={fileInputRef} onChange={handleImageUpload} />
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2.5 px-4 bg-gray-100 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-md text-sm hover:bg-gray-200 dark:hover:bg-zinc-700 transition flex items-center justify-center gap-2 text-gray-700 dark:text-gray-200"
                >
                  {isAnalyzing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  <span>{isAnalyzing ? '正在识别...' : '上传实景底图'}</span>
                </button>
                
                {images.length > 0 && (
                  <div className="mt-3 flex gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-zinc-600">
                    {images.map((img, idx) => (
                      <img 
                        key={idx} 
                        src={img} 
                        alt={`Thumbnail ${idx}`}
                        onClick={() => handleThumbnailClick(idx)}
                        className={`w-12 h-12 object-cover rounded cursor-pointer border-2 shrink-0 transition-colors ${idx === currentIndex ? 'border-teal-400' : 'border-transparent opacity-70 hover:opacity-100'}`}
                      />
                    ))}
                  </div>
                )}
              </>
            )}

            {mediaMode === 'video' && (
              <>
                <input type="file" accept="video/*" className="hidden" ref={videoInputRef} onChange={handleVideoUpload} />
                <button 
                  onClick={() => videoInputRef.current?.click()}
                  className="w-full py-2.5 px-4 bg-gray-100 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-md text-sm hover:bg-gray-200 dark:hover:bg-zinc-700 transition flex items-center justify-center gap-2 text-gray-700 dark:text-gray-200 mb-2"
                >
                  <Upload className="w-4 h-4" />
                  <span>上传视频文件</span>
                </button>
                {videoSrc && (
                  <button
                    onClick={() => setIsSampling(!isSampling)}
                    className={`w-full py-2.5 px-4 border rounded-md text-sm transition flex items-center justify-center gap-2 ${isSampling ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40' : 'bg-cyan-50 dark:bg-cyan-900/20 border-cyan-200 dark:border-cyan-800 text-cyan-600 dark:text-cyan-400 hover:bg-cyan-100 dark:hover:bg-cyan-900/40'}`}
                  >
                    {isSampling ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    <span>{isSampling ? '停止采样' : '开始采样'}</span>
                  </button>
                )}
              </>
            )}

            {mediaMode === 'camera' && (
              <>
                <button 
                  onClick={cameraStream ? stopCamera : startCamera}
                  className={`w-full py-2.5 px-4 border rounded-md text-sm transition flex items-center justify-center gap-2 mb-2 ${cameraStream ? 'bg-gray-100 dark:bg-zinc-800 border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-zinc-700' : 'bg-cyan-50 dark:bg-cyan-900/20 border-cyan-200 dark:border-cyan-800 text-cyan-600 dark:text-cyan-400 hover:bg-cyan-100 dark:hover:bg-cyan-900/40'}`}
                >
                  <Camera className="w-4 h-4" />
                  <span>{cameraStream ? '关闭摄像头' : '开启摄像头'}</span>
                </button>
                {cameraStream && (
                  <button
                    onClick={() => setIsSampling(!isSampling)}
                    className={`w-full py-2.5 px-4 border rounded-md text-sm transition flex items-center justify-center gap-2 ${isSampling ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40' : 'bg-cyan-50 dark:bg-cyan-900/20 border-cyan-200 dark:border-cyan-800 text-cyan-600 dark:text-cyan-400 hover:bg-cyan-100 dark:hover:bg-cyan-900/40'}`}
                  >
                    {isSampling ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    <span>{isSampling ? '停止采样' : '开始采样'}</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Step 2 */}
        <div className="space-y-3">
          <span className="text-xs text-gray-500 dark:text-zinc-500 uppercase tracking-wider font-semibold">Step 02 识别配置</span>
          <div className="grid grid-cols-2 gap-1 bg-gray-50 dark:bg-zinc-950 p-1 rounded-md border border-gray-200 dark:border-zinc-800 transition-colors duration-300">
            <button 
              onClick={() => setRecognitionMode('auto')}
              className={`text-xs py-1.5 rounded font-medium transition ${recognitionMode === 'auto' ? 'bg-cyan-500 text-white dark:text-zinc-950 shadow-sm' : 'text-gray-500 dark:text-zinc-400 hover:text-gray-800 dark:hover:text-zinc-200'}`}
            >
              自动提取
            </button>
            <button 
              onClick={() => setRecognitionMode('manual')}
              className={`text-xs py-1.5 rounded font-medium transition ${recognitionMode === 'manual' ? 'bg-cyan-500 text-white dark:text-zinc-950 shadow-sm' : 'text-gray-500 dark:text-zinc-400 hover:text-gray-800 dark:hover:text-zinc-200'}`}
            >
              手动标记
            </button>
          </div>
          <p className="text-xs text-cyan-600 dark:text-cyan-400 flex items-center gap-2 mt-2">
            <span className="inline-block w-2 h-2 bg-cyan-500 dark:bg-cyan-400 rounded-full animate-pulse"></span>
            当前状态: {recognitionMode === 'auto' ? '自动跟踪光线 (Auto-Track ON)' : '手动标记模式'}
          </p>
        </div>

        {/* Step 3 */}
        <div className="space-y-3 pt-4 border-t border-gray-200 dark:border-zinc-800 transition-colors duration-300">
          <span className="text-xs text-gray-500 dark:text-zinc-500 uppercase tracking-wider font-semibold">Step 03 参数调节</span>
          <div className="bg-gray-50 dark:bg-zinc-950 p-4 rounded-lg border border-gray-200 dark:border-zinc-800 transition-colors duration-300">
            <label className="block text-sm mb-4 font-medium text-gray-700 dark:text-gray-200">模拟入射角 θ₁</label>
            <input 
              type="range" 
              min="0" max="90" step="0.1"
              value={incidentAngle}
              onChange={(e) => setIncidentAngle(parseFloat(e.target.value))}
              disabled={!isTeachingMode}
              className={`w-full h-1.5 bg-gray-300 dark:bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-cyan-500 ${!isTeachingMode ? 'opacity-50 cursor-not-allowed' : ''}`} 
            />
            <div className="flex justify-between text-xs mt-2 text-gray-500 dark:text-zinc-500">
              <span>0°</span>
              <span className="text-cyan-600 dark:text-cyan-400 font-mono">{incidentAngle.toFixed(1)}°</span>
              <span>90°</span>
            </div>
            <p className="text-xs text-amber-600 dark:text-amber-500/90 mt-4 leading-relaxed bg-amber-50 dark:bg-amber-500/10 p-2 rounded border border-amber-100 dark:border-transparent">
              ⚠️ 提示: 拖动滑块仅在「教学模式」下生效改变光路.
            </p>
          </div>
        </div>
      </nav>
      
      <div className="mt-auto pt-4 border-t border-gray-200 dark:border-zinc-800 transition-colors duration-300">
        <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-zinc-500">
          <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
          MR 硬件已连接: Vision Pro v1.2
        </div>
      </div>
      </>
      )}
    </aside>
  );
}
