
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import JarvisOrb from './components/JarvisOrb';
import Terminal from './components/Terminal';
import { LogEntry } from './types';
import { decode, decodeAudioData, createPcmBlob } from './utils/audioUtils';

const App: React.FC = () => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);

  // Audio Contexts
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  // Transcription State
  const currentInputTranscription = useRef('');
  const currentOutputTranscription = useRef('');

  // Refs for cleanup
  const streamRef = useRef<MediaStream | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);

  const addLog = useCallback((role: LogEntry['role'], content: string) => {
    setLogs(prev => [
      ...prev,
      { id: Math.random().toString(36).substr(2, 9), role, content, timestamp: new Date() }
    ]);
  }, []);

  const stopAudio = useCallback(() => {
    sourcesRef.current.forEach(source => {
      try { source.stop(); } catch (e) {}
    });
    sourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  }, []);

  const handleGenerateImage = async (prompt: string) => {
    setIsProcessing(true);
    addLog('system', `Synthesizing visual data for: ${prompt}`);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [{ text: prompt }] },
      });

      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          const imageUrl = `data:image/png;base64,${part.inlineData.data}`;
          setGeneratedImageUrl(imageUrl);
          addLog('assistant', 'Image generation complete. Displaying result.');
          break;
        }
      }
    } catch (error) {
      addLog('system', `Neural error during image synthesis: ${error}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const startSession = async () => {
    if (isListening) {
      setIsListening(false);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }
      return;
    }

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            setIsListening(true);
            addLog('system', 'Neural uplink established. JARVIS online.');
            
            const source = inputAudioContextRef.current!.createMediaStreamSource(stream);
            const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current = scriptProcessor;

            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createPcmBlob(inputData);
              sessionPromise.then(session => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };

            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContextRef.current!.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle Transcriptions
            if (message.serverContent?.outputTranscription) {
              currentOutputTranscription.current += message.serverContent.outputTranscription.text;
            } else if (message.serverContent?.inputTranscription) {
              currentInputTranscription.current += message.serverContent.inputTranscription.text;
            }

            if (message.serverContent?.turnComplete) {
              if (currentInputTranscription.current) addLog('user', currentInputTranscription.current);
              if (currentOutputTranscription.current) addLog('assistant', currentOutputTranscription.current);
              
              // Check for commands (simulated triggers for image generation, etc)
              const text = currentOutputTranscription.current.toLowerCase();
              if (text.includes("generate image") || text.includes("show me an image")) {
                 // Trigger image generation logic if the model mentioned it
                 const promptMatch = text.match(/image of (.+)/i);
                 if (promptMatch) handleGenerateImage(promptMatch[1]);
              }

              currentInputTranscription.current = '';
              currentOutputTranscription.current = '';
            }

            // Handle Audio Data
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio && outputAudioContextRef.current) {
              setIsProcessing(true);
              const ctx = outputAudioContextRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              
              const audioBuffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
              const source = ctx.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(ctx.destination);
              
              source.onended = () => {
                sourcesRef.current.delete(source);
                if (sourcesRef.current.size === 0) setIsProcessing(false);
              };

              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              sourcesRef.current.add(source);
            }

            if (message.serverContent?.interrupted) {
              stopAudio();
            }
          },
          onerror: (e) => {
            addLog('system', `Uplink failure: ${e}`);
            setIsListening(false);
          },
          onclose: () => {
            addLog('system', 'Neural uplink terminated.');
            setIsListening(false);
          },
        },
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: 'You are JARVIS, a world-class AI assistant. You are witty, helpful, and sophisticated. You can help with tasks, answer questions, and generate images if asked. For image generation, describe the process and the system will handle the rest. Keep responses concise and human-like.',
          outputAudioTranscription: {},
          inputAudioTranscription: {},
        },
      });

    } catch (error) {
      addLog('system', `Fatal error initializing uplink: ${error}`);
    }
  };

  return (
    <div className="flex flex-col items-center justify-between min-h-screen p-8 bg-[#061821] relative overflow-hidden">
      {/* Background Decorative Elements */}
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-cyan-500 to-transparent opacity-50" />
      <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-cyan-500 to-transparent opacity-50" />
      <div className="absolute top-0 right-0 p-4 text-[10px] text-cyan-800 tracking-tighter text-right">
        UPLINK_STATUS: {isListening ? 'CONNECTED' : 'STANDBY'}<br/>
        ENCRYPTION: AES-256-GCM<br/>
        PROTO_VER: 2.5_FLASH
      </div>

      <header className="z-10 text-center">
        <h1 className="text-4xl font-extrabold tracking-[0.3em] text-cyan-400 drop-shadow-[0_0_15px_rgba(0,255,255,0.5)]">J.A.R.V.I.S.</h1>
        <p className="text-cyan-800 text-xs tracking-widest mt-2 uppercase font-mono">Neural Interface Nexus</p>
      </header>

      <main className="z-10 flex flex-col items-center gap-12 w-full max-w-4xl">
        <div className="relative">
          <JarvisOrb isActive={isListening} isProcessing={isProcessing} />
          {generatedImageUrl && (
            <div className="absolute -right-48 top-0 w-40 h-40 border border-cyan-500 rounded-lg overflow-hidden shadow-[0_0_20px_rgba(0,255,255,0.3)] animate-in fade-in slide-in-from-right-4">
              <img src={generatedImageUrl} alt="Generated" className="w-full h-full object-cover" />
              <button 
                onClick={() => setGeneratedImageUrl(null)}
                className="absolute top-1 right-1 bg-black/50 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs hover:bg-red-500 transition-colors"
              >
                ×
              </button>
            </div>
          )}
        </div>

        <Terminal logs={logs} />
      </main>

      <footer className="z-10 flex flex-col items-center gap-4 w-full">
        <button
          onClick={startSession}
          className={`group relative flex items-center justify-center w-20 h-20 rounded-full transition-all duration-300 transform active:scale-95 ${
            isListening 
              ? 'bg-red-500/20 border-2 border-red-500 shadow-[0_0_30px_rgba(239,68,68,0.4)]' 
              : 'bg-cyan-500/10 border-2 border-cyan-500 shadow-[0_0_30px_rgba(6,182,212,0.4)] hover:bg-cyan-500/20'
          }`}
        >
          <div className={`absolute inset-0 rounded-full ${isListening ? 'animate-ping bg-red-500/20' : ''}`} />
          {isListening ? (
            <i className="fa-solid fa-microphone-slash text-2xl text-red-500"></i>
          ) : (
            <i className="fa-solid fa-microphone text-2xl text-cyan-500 group-hover:scale-110 transition-transform"></i>
          )}
        </button>
        <div className="text-[10px] text-cyan-900 font-mono tracking-widest uppercase flex gap-4">
          <span>{isListening ? 'Terminate Uplink' : 'Initialize Command Loop'}</span>
          <span className="opacity-30">|</span>
          <button 
            onClick={() => handleGenerateImage(prompt('Enter image prompt: ') || '')}
            className="hover:text-cyan-400 transition-colors"
          >
            Manual Synthesis
          </button>
        </div>
      </footer>

      {/* Grid Overlay */}
      <div className="fixed inset-0 pointer-events-none opacity-[0.03]" 
           style={{ backgroundImage: 'radial-gradient(#00ffff 1px, transparent 1px)', backgroundSize: '30px 30px' }} 
      />
    </div>
  );
};

export default App;
