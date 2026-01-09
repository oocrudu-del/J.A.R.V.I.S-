
import React, { useEffect, useState } from 'react';

interface JarvisOrbProps {
  isActive: boolean;
  isProcessing: boolean;
}

const JarvisOrb: React.FC<JarvisOrbProps> = ({ isActive, isProcessing }) => {
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    let frame: number;
    const animate = () => {
      setRotation(prev => (prev + (isActive ? 2 : 0.5)) % 360);
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [isActive]);

  return (
    <div className="relative flex items-center justify-center w-80 h-80">
      {/* Outer Rings */}
      <div 
        className={`absolute inset-0 border-2 border-cyan-500 rounded-full opacity-20 transform scale-110 ${isProcessing ? 'animate-pulse' : ''}`}
        style={{ transform: `rotate(${rotation}deg)` }}
      />
      <div 
        className="absolute inset-4 border border-cyan-400 rounded-full opacity-30 transform"
        style={{ transform: `rotate(${-rotation * 1.5}deg)` }}
      />
      <div 
        className="absolute inset-8 border-2 border-cyan-300 rounded-full opacity-40 transform"
        style={{ transform: `rotate(${rotation * 2}deg)` }}
      />
      
      {/* Dynamic Visualizer Rings */}
      <svg className="absolute w-full h-full" viewBox="0 0 100 100">
        <circle 
          cx="50" cy="50" r="45" 
          fill="none" 
          stroke="rgba(0, 255, 255, 0.2)" 
          strokeWidth="0.5" 
          strokeDasharray="1, 2" 
        />
        <circle 
          cx="50" cy="50" r="38" 
          fill="none" 
          stroke="rgba(0, 255, 255, 0.4)" 
          strokeWidth="1" 
          strokeDasharray="5, 5" 
          className={isActive ? 'animate-spin' : ''}
          style={{ animationDuration: '10s' }}
        />
      </svg>

      {/* Core */}
      <div className={`relative z-10 w-24 h-24 bg-cyan-500 rounded-full shadow-[0_0_50px_rgba(0,255,255,0.8)] flex flex-col items-center justify-center transition-all duration-500 ${isActive ? 'scale-110 shadow-[0_0_80px_rgba(0,255,255,1)]' : 'scale-100'}`}>
        <div className="text-[10px] font-bold text-[#061821] text-center leading-tight">
          KHEM<br/>AI<br/>BABY
        </div>
      </div>
      
      {/* Core Glow Effect */}
      <div className={`absolute w-32 h-32 bg-cyan-400 rounded-full opacity-20 blur-xl ${isActive ? 'animate-pulse' : ''}`} />
    </div>
  );
};

export default JarvisOrb;
