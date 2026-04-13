import React from 'react';
import { Activity, Lightbulb, ChevronRight, BarChart2, ChevronLeft } from 'lucide-react';
import { AnalysisData, ShapeData } from '../types';

interface RightPanelProps {
  analysisData: AnalysisData | null;
  onOpenHistory: () => void;
  shapes: ShapeData[];
  recognitionMode: 'auto' | 'manual';
  onRecordData: (data: { incidentAngle: number, refractedAngle: number, refractiveIndex: number }) => void;
  isOpen: boolean;
  setIsOpen: (val: boolean) => void;
}

export default function RightPanel({ analysisData, onOpenHistory, shapes, recognitionMode, onRecordData, isOpen, setIsOpen }: RightPanelProps) {
  
  let dispIncidentAngle: number | undefined = analysisData?.incident_angle;
  let dispRefractedAngle: number | undefined = analysisData?.refracted_angle;
  let dispRefractiveIndex: number | undefined = analysisData?.refractive_index;

  if (recognitionMode === 'manual') {
    const angleIShape = shapes.find(s => s.type === 'angle' && s.angleType === 'angle_i');
    const angleRShape = shapes.find(s => s.type === 'angle' && s.angleType === 'angle_r');
    
    if (angleIShape?.angleValue != null) dispIncidentAngle = angleIShape.angleValue;
    if (angleRShape?.angleValue != null) dispRefractedAngle = angleRShape.angleValue;
    
    if (dispIncidentAngle != null && dispRefractedAngle != null && dispRefractedAngle !== 0) {
      dispRefractiveIndex = Math.sin(dispIncidentAngle * Math.PI / 180) / Math.sin(dispRefractedAngle * Math.PI / 180);
    } else {
      dispRefractiveIndex = undefined;
    }
  }

  return (
    <aside className={`bg-white dark:bg-zinc-900 border-l border-gray-200 dark:border-zinc-800 flex flex-col z-20 shrink-0 transition-all duration-300 relative ${isOpen ? 'w-72 lg:w-80 p-5' : 'w-12 items-center p-2'}`}>
      {!isOpen ? (
        <button onClick={() => setIsOpen(true)} className="mt-4 p-2.5 rounded-md hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors text-gray-500 relative group" title="展开右侧面版">
          <ChevronLeft className="w-5 h-5" />
        </button>
      ) : (
        <>
          <button onClick={() => setIsOpen(false)} className="absolute top-4 left-4 p-1 rounded-md hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors text-gray-400 dark:text-zinc-500" title="收起面版">
             <ChevronRight className="w-4 h-4" />
          </button>
          
          <div className="mt-6 space-y-6 flex-grow overflow-y-auto pr-1">
        {/* Real-time Data Card */}
        <section className="bg-gray-50 dark:bg-zinc-950 border border-gray-200 dark:border-zinc-800 rounded-xl p-5 transition-colors duration-300">
          <h3 className="text-sm font-bold text-gray-700 dark:text-zinc-400 mb-5 flex justify-between items-center">
            实时观测数据
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse"></span>
          </h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center py-4 border-b border-gray-200 dark:border-zinc-800">
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-500 dark:text-zinc-500">入射角 <span className="font-serif italic font-bold text-sm">i</span></span>
              </div>
              <span className="text-xl font-mono font-bold text-cyan-600 dark:text-cyan-400">
                {dispIncidentAngle != null ? `${dispIncidentAngle.toFixed(2)}°` : '--'}
              </span>
            </div>

            <div className="flex justify-between items-center py-4 border-b border-gray-200 dark:border-zinc-800">
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-500 dark:text-zinc-500">折射角 <span className="font-serif italic font-bold text-sm">r</span></span>
              </div>
              <span className="text-xl font-mono font-bold text-cyan-600 dark:text-cyan-400">
                {dispRefractedAngle != null ? `${dispRefractedAngle.toFixed(2)}°` : '--'}
              </span>
            </div>

            <div className="flex justify-between items-center py-4 border-b border-gray-200 dark:border-zinc-800">
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-500 dark:text-zinc-500">sin <span className="font-serif italic">i</span> / sin <span className="font-serif italic">r</span></span>
              </div>
              <span className="text-base font-mono text-gray-900 dark:text-white">
                {dispIncidentAngle != null && dispRefractedAngle != null && dispRefractedAngle !== 0
                  ? (Math.sin(dispIncidentAngle * Math.PI / 180) / Math.sin(dispRefractedAngle * Math.PI / 180)).toFixed(2) 
                  : '--'}
              </span>
            </div>
            <div className="flex justify-between items-center bg-cyan-50 dark:bg-cyan-500/10 p-3 rounded-lg mt-4 border border-cyan-100 dark:border-cyan-500/20">
              <span className="text-xs font-bold text-cyan-700 dark:text-cyan-400">折射率 n</span>
              <span className="text-xl font-mono text-cyan-700 dark:text-cyan-400 font-bold">
                {dispRefractiveIndex != null ? dispRefractiveIndex.toFixed(2) : '--'}
              </span>
            </div>
          </div>
        </section>



        {/* Record Data Button */}
        <button 
          onClick={() => {
            if (dispIncidentAngle != null && dispRefractedAngle != null && dispRefractiveIndex != null) {
              onRecordData({
                incidentAngle: dispIncidentAngle,
                refractedAngle: dispRefractedAngle,
                refractiveIndex: dispRefractiveIndex
              });
            }
          }}
          disabled={dispIncidentAngle == null || dispRefractedAngle == null || dispRefractiveIndex == null}
          className="w-full mt-4 py-2 border border-teal-500 rounded-md text-xs font-semibold hover:bg-teal-500 hover:text-white transition-colors text-teal-600 dark:text-teal-400 dark:border-teal-400 dark:hover:bg-teal-500 dark:hover:text-zinc-900 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          <Activity className="w-4 h-4" /> 记录本次数据
        </button>

      </div>

      {/* Footer Actions */}
      <div className="mt-6 flex flex-col gap-3">
        <button 
          onClick={onOpenHistory}
          className="w-full py-2.5 bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/30 rounded-md text-xs font-medium hover:bg-cyan-100 dark:hover:bg-cyan-500/20 transition text-cyan-700 dark:text-cyan-400 flex items-center justify-center gap-2"
        >
          <BarChart2 className="w-4 h-4" /> 📊 查看历史数据
        </button>
        <div className="flex gap-3">
          <button className="flex-1 py-2.5 border border-gray-200 dark:border-zinc-700 rounded-md text-xs font-medium hover:bg-gray-50 dark:hover:bg-zinc-800 transition text-gray-600 dark:text-zinc-300">导出数据</button>
          <button className="flex-1 py-2.5 border border-gray-200 dark:border-zinc-700 rounded-md text-xs font-medium hover:bg-gray-50 dark:hover:bg-zinc-800 transition text-gray-600 dark:text-zinc-300">实验报告</button>
        </div>
      </div>
      </>
      )}
    </aside>
  );
}
