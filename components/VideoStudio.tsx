
import React, { useState, useEffect, useRef } from 'react';
import { generateVideo, getVideosOperationStatus } from '../services/geminiService';
import LoadingSpinner from './LoadingSpinner';

type Mode = 'text-to-video' | 'image-to-video';
type AspectRatio = "16:9" | "9:16";

const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = (error) => reject(error);
    });
};

const loadingMessages = [
    "Initializing video generation...",
    "Warming up the AI model...",
    "Composing the visual narrative...",
    "Rendering frames, this may take a few minutes...",
    "Applying cinematic touches...",
    "Finalizing your video, almost there!",
];

const VideoStudio: React.FC = () => {
    const [mode, setMode] = useState<Mode>('text-to-video');
    const [prompt, setPrompt] = useState('');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [resultUrl, setResultUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [apiKeySelected, setApiKeySelected] = useState(false);
    const pollIntervalRef = useRef<number | null>(null);

    useEffect(() => {
        const checkApiKey = async () => {
            if (window.aistudio && await window.aistudio.hasSelectedApiKey()) {
                setApiKeySelected(true);
            }
        };
        checkApiKey();

        return () => {
            if (pollIntervalRef.current) {
                clearInterval(pollIntervalRef.current);
            }
        };
    }, []);

    const handleSelectKey = async () => {
        if (window.aistudio) {
            await window.aistudio.openSelectKey();
            // Assume success after dialog opens
            setApiKeySelected(true);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setImageFile(file);
            setPreviewUrl(URL.createObjectURL(file));
        }
    };
    
    const pollForResult = (operation: any) => {
        pollIntervalRef.current = window.setInterval(async () => {
            try {
                const updatedOperation = await getVideosOperationStatus(operation);
                if (updatedOperation.done) {
                    clearInterval(pollIntervalRef.current!);
                    const downloadLink = updatedOperation.response?.generatedVideos?.[0]?.video?.uri;
                    if (downloadLink) {
                        const videoUrl = `${downloadLink}&key=${process.env.API_KEY}`;
                        setResultUrl(videoUrl);
                    } else {
                        setError("Video generation finished, but no video URL was found.");
                    }
                    setIsLoading(false);
                }
            } catch (e) {
                clearInterval(pollIntervalRef.current!);
                setError(e instanceof Error ? e.message : "An error occurred while polling for results.");
                setIsLoading(false);
            }
        }, 10000);
    };

    const handleSubmit = async () => {
        setIsLoading(true);
        setResultUrl(null);
        setError(null);
        let messageIndex = 0;
        setLoadingMessage(loadingMessages[messageIndex]);
        const messageInterval = setInterval(() => {
            messageIndex = (messageIndex + 1) % loadingMessages.length;
            setLoadingMessage(loadingMessages[messageIndex]);
        }, 5000);

        try {
            let imagePayload: { imageBytes: string, mimeType: string } | undefined = undefined;
            if (mode === 'image-to-video') {
                if (!imageFile) { setError("Image is required for this mode."); return; }
                const base64Image = await fileToBase64(imageFile);
                imagePayload = { imageBytes: base64Image, mimeType: imageFile.type };
            }
            if (!prompt && mode === 'text-to-video') {
                setError('Prompt is required for text-to-video generation.');
                return;
            }

            const operation = await generateVideo(prompt, aspectRatio, imagePayload);
            pollForResult(operation);

        } catch (e) {
            if (e instanceof Error && e.message.includes("Requested entity was not found")) {
                setError("Your API Key is invalid. Please select a valid key.");
                setApiKeySelected(false);
            } else {
                setError(e instanceof Error ? e.message : "An unknown error occurred.");
            }
            setIsLoading(false);
        } finally {
            if (!isLoading) clearInterval(messageInterval);
        }
    };

    if (!apiKeySelected) {
        return (
            <div className="max-w-xl mx-auto p-8 text-center bg-white rounded-lg shadow-md mt-10">
                <h2 className="text-2xl font-bold text-gray-800">API Key Required</h2>
                <p className="mt-2 text-gray-600">Video generation with Veo is a billable service. Please select a project with billing enabled to proceed.</p>
                <p className="mt-2 text-sm text-gray-500">For more information, visit the <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">billing documentation</a>.</p>
                <button onClick={handleSelectKey} className="mt-6 inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                    Select Project API Key
                </button>
                {error && <div className="mt-4 bg-red-100 text-red-700 p-3 rounded-md">{error}</div>}
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
            <div className="text-center">
                <h1 className="text-3xl font-bold text-gray-800">Video Studio</h1>
                <p className="text-md text-gray-600 mt-1">Generate stunning videos from text or images.</p>
            </div>

            <div className="bg-white p-4 rounded-lg shadow-md">
                {/* ... UI for prompt, file upload, aspect ratio, etc. ... */}
                 <div className="mt-6 space-y-4">
                     <div>
                        <label className="block text-sm font-medium text-gray-700">Mode</label>
                        <div className="mt-2 flex rounded-md shadow-sm">
                            <button onClick={() => setMode('text-to-video')} className={`px-4 py-2 text-sm font-medium border ${mode === 'text-to-video' ? 'bg-blue-600 text-white border-blue-600 z-10' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'} rounded-l-md`}>
                                Text-to-Video
                            </button>
                             <button onClick={() => setMode('image-to-video')} className={`-ml-px px-4 py-2 text-sm font-medium border ${mode === 'image-to-video' ? 'bg-blue-600 text-white border-blue-600 z-10' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'} rounded-r-md`}>
                                Image-to-Video
                            </button>
                        </div>
                    </div>
                    {mode === 'image-to-video' && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Upload Image</label>
                            <input type="file" accept="image/*" onChange={handleFileChange} className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" />
                            {previewUrl && <img src={previewUrl} alt="Preview" className="mt-4 rounded-lg max-h-60 mx-auto" />}
                        </div>
                    )}
                    <div>
                        <label htmlFor="prompt" className="block text-sm font-medium text-gray-700">Prompt <span className="text-gray-400 font-normal">{mode === 'image-to-video' ? '(optional)' : ''}</span></label>
                        <textarea id="prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                            placeholder="A majestic dragon flying over a mountain range..."
                        />
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-gray-700">Aspect Ratio</label>
                        <div className="mt-2 flex rounded-md shadow-sm">
                            <button onClick={() => setAspectRatio('16:9')} className={`px-4 py-2 text-sm font-medium border ${aspectRatio === '16:9' ? 'bg-blue-600 text-white border-blue-600 z-10' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'} rounded-l-md`}>
                                16:9 (Landscape)
                            </button>
                             <button onClick={() => setAspectRatio('9:16')} className={`-ml-px px-4 py-2 text-sm font-medium border ${aspectRatio === '9:16' ? 'bg-blue-600 text-white border-blue-600 z-10' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'} rounded-r-md`}>
                                9:16 (Portrait)
                            </button>
                        </div>
                    </div>
                    <button onClick={handleSubmit} disabled={isLoading}
                        className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                        {isLoading ? 'Generating...' : 'Generate Video'}
                    </button>
                </div>
            </div>

            {error && <div className="bg-red-100 text-red-700 p-3 rounded-md">{error}</div>}
            
            <div className="bg-white p-4 rounded-lg shadow-md min-h-[300px] flex items-center justify-center">
                {isLoading ? (
                    <div className="text-center">
                        <LoadingSpinner />
                        <p className="mt-4 text-gray-600">{loadingMessage}</p>
                    </div>
                ) : (
                    resultUrl ? (
                       <video src={resultUrl} controls autoPlay loop className="rounded-lg max-h-96" />
                    ) : <p className="text-gray-500">Your generated video will appear here.</p>
                )}
            </div>
        </div>
    );
};

export default VideoStudio;
