
import React, { useEffect, useRef } from 'react';
import { LogEntry } from '../types';

interface TerminalProps {
  logs: LogEntry[];
}

const Terminal: React.FC<TerminalProps> = ({ logs }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="w-full max-w-2xl h-48 bg-black/40 border border-cyan-900/50 rounded-lg p-4 font-mono text-sm overflow-hidden flex flex-col backdrop-blur-md">
      <div className="flex items-center gap-2 mb-2 border-b border-cyan-900/30 pb-1">
        <div className="w-2 h-2 rounded-full bg-red-500" />
        <div className="w-2 h-2 rounded-full bg-yellow-500" />
        <div className="w-2 h-2 rounded-full bg-green-500" />
        <span className="text-[10px] text-cyan-700 uppercase tracking-widest ml-2">System Diagnostics</span>
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-1 custom-scrollbar scroll-smooth">
        {logs.length === 0 && (
          <div className="text-cyan-800 animate-pulse">Initializing neural pathways... Waiting for input.</div>
        )}
        {logs.map((log) => (
          <div key={log.id} className="flex gap-2">
            <span className={`shrink-0 ${
              log.role === 'assistant' ? 'text-cyan-400' : 
              log.role === 'user' ? 'text-white' : 'text-gray-500'
            }`}>
              [{log.role.toUpperCase()}]
            </span>
            <span className="text-cyan-200/80 break-words">{log.content}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Terminal;
