
import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Blob, LiveSession } from '@google/genai';
import { MicIcon } from './IconComponents';

// --- Audio Helper Functions ---
function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}
// --- End Audio Helper Functions ---

const LiveConversation: React.FC = () => {
    const [isRecording, setIsRecording] = useState(false);
    const [transcriptionHistory, setTranscriptionHistory] = useState<{user: string, model: string}[]>([]);
    const [currentInput, setCurrentInput] = useState('');
    const [currentOutput, setCurrentOutput] = useState('');
    const [error, setError] = useState<string | null>(null);

    const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const inputAudioContextRef = useRef<AudioContext | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

    const nextStartTimeRef = useRef(0);
    const sourcesRef = useRef(new Set<AudioBufferSourceNode>());
    
    const stopConversation = () => {
        if (sessionPromiseRef.current) {
            sessionPromiseRef.current.then(session => session.close());
            sessionPromiseRef.current = null;
        }
        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach(track => track.stop());
            mediaStreamRef.current = null;
        }
        if (scriptProcessorRef.current) {
            scriptProcessorRef.current.disconnect();
            scriptProcessorRef.current = null;
        }
        if (mediaStreamSourceRef.current) {
            mediaStreamSourceRef.current.disconnect();
            mediaStreamSourceRef.current = null;
        }
        if (inputAudioContextRef.current && inputAudioContextRef.current.state !== 'closed') {
            inputAudioContextRef.current.close();
            inputAudioContextRef.current = null;
        }
        if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
            outputAudioContextRef.current.close();
            outputAudioContextRef.current = null;
        }
        sourcesRef.current.forEach(source => source.stop());
        sourcesRef.current.clear();
        setIsRecording(false);
    };

    const startConversation = async () => {
        setError(null);
        setIsRecording(true);

        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            
            let currentInputTranscription = '';
            let currentOutputTranscription = '';

            sessionPromiseRef.current = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                callbacks: {
                    onopen: async () => {
                        mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
                        const inputAudioContext = inputAudioContextRef.current!;
                        mediaStreamSourceRef.current = inputAudioContext.createMediaStreamSource(mediaStreamRef.current);
                        scriptProcessorRef.current = inputAudioContext.createScriptProcessor(4096, 1, 1);
                        
                        scriptProcessorRef.current.onaudioprocess = (audioProcessingEvent) => {
                            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                            const l = inputData.length;
                            const int16 = new Int16Array(l);
                            for (let i = 0; i < l; i++) int16[i] = inputData[i] * 32768;
                            const pcmBlob: Blob = { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' };
                            
                            if (sessionPromiseRef.current) {
                                sessionPromiseRef.current.then((session) => session.sendRealtimeInput({ media: pcmBlob }));
                            }
                        };
                        mediaStreamSourceRef.current.connect(scriptProcessorRef.current);
                        scriptProcessorRef.current.connect(inputAudioContext.destination);
                    },
                    onmessage: async (message: LiveServerMessage) => {
                        // Handle transcriptions
                        if (message.serverContent?.inputTranscription) {
                            currentInputTranscription += message.serverContent.inputTranscription.text;
                            setCurrentInput(currentInputTranscription);
                        }
                        if (message.serverContent?.outputTranscription) {
                            currentOutputTranscription += message.serverContent.outputTranscription.text;
                            setCurrentOutput(currentOutputTranscription);
                        }
                        if (message.serverContent?.turnComplete) {
                            setTranscriptionHistory(prev => [...prev, {user: currentInputTranscription, model: currentOutputTranscription}]);
                            currentInputTranscription = '';
                            currentOutputTranscription = '';
                            setCurrentInput('');
                            setCurrentOutput('');
                        }
                        
                        // Handle audio output
                        const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData.data;
                        if (base64Audio) {
                            const outputAudioContext = outputAudioContextRef.current!;
                            nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputAudioContext.currentTime);
                            const audioBuffer = await decodeAudioData(decode(base64Audio), outputAudioContext, 24000, 1);
                            const source = outputAudioContext.createBufferSource();
                            source.buffer = audioBuffer;
                            source.connect(outputAudioContext.destination);
                            source.addEventListener('ended', () => sourcesRef.current.delete(source));
                            source.start(nextStartTimeRef.current);
                            nextStartTimeRef.current += audioBuffer.duration;
                            sourcesRef.current.add(source);
                        }

                        // Handle interruptions
                        if (message.serverContent?.interrupted) {
                            sourcesRef.current.forEach(source => source.stop());
                            sourcesRef.current.clear();
                            nextStartTimeRef.current = 0;
                        }
                    },
                    onerror: (e: ErrorEvent) => {
                        console.error('Live API Error:', e);
                        setError(`An error occurred: ${e.message}`);
                        stopConversation();
                    },
                    onclose: (e: CloseEvent) => {
                        stopConversation();
                    },
                },
                config: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
                    inputAudioTranscription: {},
                    outputAudioTranscription: {},
                },
            });

        } catch (e) {
            setError(e instanceof Error ? `Failed to start: ${e.message}` : 'An unknown error occurred.');
            setIsRecording(false);
        }
    };
    
    useEffect(() => {
        // Cleanup on component unmount
        return () => stopConversation();
    }, []);

    return (
        <div className="max-w-4xl mx-auto p-4 sm:p-6 text-center">
            <h1 className="text-3xl font-bold text-gray-800">Live Conversation</h1>
            <p className="text-md text-gray-600 mt-1">Talk to Gemini in real-time.</p>
            
            <div className="mt-8">
                <button onClick={isRecording ? stopConversation : startConversation}
                    className={`px-8 py-4 rounded-full text-white font-bold transition-colors shadow-lg flex items-center justify-center mx-auto ${isRecording ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}>
                    <MicIcon className="w-6 h-6 mr-2" />
                    {isRecording ? 'Stop Conversation' : 'Start Conversation'}
                </button>
            </div>

            {error && <div className="mt-4 bg-red-100 text-red-700 p-3 rounded-md">{error}</div>}

            <div className="mt-8 bg-white p-4 rounded-lg shadow-md text-left space-y-4 min-h-[300px]">
                {transcriptionHistory.map((turn, index) => (
                    <div key={index}>
                        <p><span className="font-bold text-blue-600">You:</span> {turn.user}</p>
                        <p><span className="font-bold text-gray-700">Gemini:</span> {turn.model}</p>
                    </div>
                ))}
                 {(currentInput || currentOutput) && (
                    <div className="opacity-70">
                         {currentInput && <p><span className="font-bold text-blue-600">You:</span> {currentInput}</p>}
                         {currentOutput && <p><span className="font-bold text-gray-700">Gemini:</span> {currentOutput}</p>}
                    </div>
                 )}
                 {!isRecording && transcriptionHistory.length === 0 && <p className="text-gray-400 text-center pt-12">Press 'Start Conversation' to begin.</p>}
                 {isRecording && transcriptionHistory.length === 0 && !currentInput && !currentOutput && <p className="text-gray-400 text-center pt-12">Listening...</p>}
            </div>
        </div>
    );
};

export default LiveConversation;
