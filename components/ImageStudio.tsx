
import React, { useState } from 'react';
import { generateImage, analyzeImage, editImage } from '../services/geminiService';
import LoadingSpinner from './LoadingSpinner';

type Mode = 'generate' | 'analyze' | 'edit';

const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = (error) => reject(error);
    });
};

const ImageStudio: React.FC = () => {
    const [mode, setMode] = useState<Mode>('generate');
    const [prompt, setPrompt] = useState('');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [aspectRatio, setAspectRatio] = useState('1:1');
    const [isLoading, setIsLoading] = useState(false);
    const [result, setResult] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setImageFile(file);
            setPreviewUrl(URL.createObjectURL(file));
        }
    };

    const handleSubmit = async () => {
        setIsLoading(true);
        setResult(null);
        setError(null);
        try {
            let res: string;
            if (mode === 'generate') {
                if (!prompt) { setError("Prompt is required."); return; }
                res = await generateImage(prompt, aspectRatio);
                setResult(`data:image/jpeg;base64,${res}`);
            } else if (mode === 'analyze' || mode === 'edit') {
                if (!imageFile) { setError("Image is required."); return; }
                if (!prompt) { setError("Prompt is required."); return; }
                const base64Image = await fileToBase64(imageFile);
                if (mode === 'analyze') {
                    res = await analyzeImage(prompt, base64Image, imageFile.type);
                    setResult(res);
                } else { // edit
                    res = await editImage(prompt, base64Image, imageFile.type);
                    setResult(`data:image/png;base64,${res}`);
                }
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : "An unknown error occurred.");
        } finally {
            setIsLoading(false);
        }
    };

    const modes = [
        { id: 'generate', name: 'Generate' },
        { id: 'edit', name: 'Edit' },
        { id: 'analyze', name: 'Analyze' },
    ];
    
    const aspectRatios = ["1:1", "16:9", "9:16", "4:3", "3:4"];

    return (
        <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
            <div className="text-center">
                <h1 className="text-3xl font-bold text-gray-800">Image Studio</h1>
                <p className="text-md text-gray-600 mt-1">Create, edit, and understand images with AI.</p>
            </div>

            <div className="bg-white p-4 rounded-lg shadow-md">
                <div className="border-b border-gray-200">
                    <nav className="-mb-px flex justify-center space-x-6" aria-label="Tabs">
                        {modes.map((m) => (
                            <button key={m.id} onClick={() => setMode(m.id as Mode)}
                                className={`${mode === m.id ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-200'} whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm transition-colors`}>
                                {m.name}
                            </button>
                        ))}
                    </nav>
                </div>
                
                <div className="mt-6 space-y-4">
                    {(mode === 'analyze' || mode === 'edit') && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Upload Image</label>
                            <input type="file" accept="image/*" onChange={handleFileChange} className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" />
                            {previewUrl && <img src={previewUrl} alt="Preview" className="mt-4 rounded-lg max-h-60 mx-auto" />}
                        </div>
                    )}

                    <div>
                        <label htmlFor="prompt" className="block text-sm font-medium text-gray-700">Prompt</label>
                        <textarea id="prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                            placeholder={mode === 'generate' ? "A futuristic cityscape at sunset..." : mode === 'edit' ? "Add a hat to the person..." : "What is in this image?"}
                        />
                    </div>

                    {mode === 'generate' && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Aspect Ratio</label>
                            <fieldset className="mt-2">
                                <div className="flex flex-wrap gap-3">
                                    {aspectRatios.map(ar => (
                                        <div key={ar}>
                                            <input type="radio" id={ar} name="aspectRatio" value={ar} checked={aspectRatio === ar} onChange={() => setAspectRatio(ar)} className="sr-only peer" />
                                            <label htmlFor={ar} className="px-3 py-1.5 border rounded-full text-sm cursor-pointer peer-checked:bg-blue-600 peer-checked:text-white peer-checked:border-blue-600 hover:bg-gray-50">{ar}</label>
                                        </div>
                                    ))}
                                </div>
                            </fieldset>
                        </div>
                    )}
                    
                    <button onClick={handleSubmit} disabled={isLoading}
                        className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                        {isLoading ? <LoadingSpinner /> : 'Submit'}
                    </button>
                </div>
            </div>

            {error && <div className="bg-red-100 text-red-700 p-3 rounded-md">{error}</div>}
            
            <div className="bg-white p-4 rounded-lg shadow-md min-h-[200px] flex items-center justify-center">
                {isLoading ? <LoadingSpinner /> : (
                    result ? (
                        mode === 'analyze' ? <p className="text-gray-700 prose">{result}</p> : <img src={result} alt="Generated result" className="rounded-lg max-h-96" />
                    ) : <p className="text-gray-500">Result will be displayed here.</p>
                )}
            </div>
        </div>
    );
};

export default ImageStudio;
