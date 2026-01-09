
export interface LogEntry {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
}

export interface JarvisState {
  isListening: boolean;
  isProcessing: boolean;
  lastResponse: string;
  transcription: string;
}
