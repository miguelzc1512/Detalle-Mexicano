// src/features/admin/AIBannerGenerator.tsx
import React, { useState, useEffect } from 'react';
import { Sparkles, Download, RefreshCw, AlertCircle } from 'lucide-react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/firebase/firebase';
import { getFunctions, httpsCallable } from 'firebase/functions';

interface Product {
    id: string;
    nombre: string;
    aiModelName?: string;
    aiLoraUrl?: string; // Added to support custom LoRA URLs
    imagenes: string[];
}

interface BannerConfig {
    prompt: string;
    selectedProducts: string[]; // Product IDs
    aspectRatio: '16:9' | '1:1' | '4:5';
}

const AIBannerGenerator: React.FC = () => {
    const [config, setConfig] = useState<BannerConfig>({
        prompt: '',
        selectedProducts: [],
        aspectRatio: '16:9',
    });

    const [products, setProducts] = useState<Product[]>([]);
    const [loadingProducts, setLoadingProducts] = useState(true);

    const [loading, setLoading] = useState(false);
    const [step, setStep] = useState<'idle' | 'refining' | 'generating'>('idle');
    const [imagenUrl, setImagenUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [refinedPrompt, setRefinedPrompt] = useState<string>('');

    // Initialize Firebase Functions
    const functions = getFunctions();

    /**
     * Load products from Firestore on mount
     */
    useEffect(() => {
        const loadProducts = async () => {
            try {
                const productsRef = collection(db, 'productos');
                // Only load products that have AI model names configured
                const q = query(productsRef, where('aiModelName', '!=', ''));
                const snapshot = await getDocs(q);

                const loadedProducts: Product[] = snapshot.docs.map(doc => ({
                    id: doc.id,
                    nombre: doc.data().nombre || 'Sin nombre',
                    aiModelName: doc.data().aiModelName || '',
                    aiLoraUrl: doc.data().aiLoraUrl || '', // Extract URL from Firestore
                    imagenes: doc.data().imagenes || [],
                }));

                setProducts(loadedProducts);
            } catch (error) {
                console.error('Error loading products:', error);
            } finally {
                setLoadingProducts(false);
            }
        };

        loadProducts();
    }, []);

    /**
     * STEP 1: Refine the simple prompt using Cloud Function
     */
    const refinarPrompt = async (promptChafa: string): Promise<string> => {
        try {
            const refinePromptFn = httpsCallable(functions, 'refinePrompt');
            const result = await refinePromptFn({
                prompt: promptChafa,
                aspectRatio: config.aspectRatio
            });

            const data = result.data as { refinedPrompt: string };
            return data.refinedPrompt || promptChafa;
        } catch (error) {
            console.error('Error refining prompt:', error);
            throw new Error('Error al refinar el prompt');
        }
    };

    /**
     * STEP 2: Generate the final image using Cloud Function
     */
    const generarImagen = async (promptFinal: string, triggerWord: string, loraUrl?: string): Promise<string> => {
        try {
            const generateImageFn = httpsCallable(functions, 'generateImage');
            const result = await generateImageFn({
                prompt: promptFinal,
                triggerWord: triggerWord,
                loraUrl: loraUrl
            });

            const data = result.data as { imageData: string; contentType: string };
            // Convert base64 to blob URL
            const binaryString = atob(data.imageData);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
                bytes[i] = binaryString.charCodeAt(i);
            }
            const blob = new Blob([bytes], { type: data.contentType });
            return URL.createObjectURL(blob);
        } catch (error) {
            console.error('Error generating image:', error);
            throw new Error('Error al generar la imagen');
        }
    };

    /**
     * Main handler: orchestrates the two-step generation
     */
    // --- ACTIONS ---

    /**
     * Step 1: Refine Prompt (Optional)
     * Updates the text area so user can edit it.
     */
    const handleRefineOnly = async () => {
        if (!config.prompt.trim()) {
            setError('Escribe una idea básica primero (ej: "Zapatos en la playa")');
            return;
        }
        setLoading(true);
        setError(null);
        setStep('refining');
        try {
            // Get trigger words to include in refinement
            const selectedProductsData = products.filter(p => config.selectedProducts.includes(p.id));
            const triggerWords = selectedProductsData
                .map(p => p.aiModelName)
                .filter(Boolean)
                .join(', ');

            // Prepend trigger words so the AI knows these are required keywords
            const promptToSend = triggerWords
                ? `${triggerWords}, ${config.prompt}`
                : config.prompt;

            const refined = await refinarPrompt(promptToSend);
            setConfig(prev => ({ ...prev, prompt: refined }));
            setStep('idle');
        } catch (err) {
            console.error(err);
            setError('Error al refinar prompt');
            setStep('idle');
        } finally {
            setLoading(false);
        }
    };

    /**
     * Step 2: Generate Image
     * Sends the current prompt (edited or not) to generation.
     */
    const handleGenerateOnly = async () => {
        if (!config.prompt.trim()) {
            setError('El prompt no puede estar vacío');
            return;
        }

        setLoading(true);
        setError(null);
        setImagenUrl(null);
        setRefinedPrompt(''); // Reset previous debug info if any

        try {
            // Prepare params
            const selectedProductsData = products.filter(p => config.selectedProducts.includes(p.id));
            const triggerWords = selectedProductsData
                .map(p => p.aiModelName)
                .filter(Boolean)
                .join(', ');

            // We don't use frontend-URL anymore, backend has hardcoded Munecanana.
            // But if we ever needed it, it's here:
            // const loraUrl = ...

            setStep('generating');

            // Pass the CURRENT text in the input as the prompt
            // Trigger words are passed separately so backend can prepend them intelligently
            const imageUrl = await generarImagen(config.prompt, triggerWords);

            setImagenUrl(imageUrl);
            setStep('idle');
        } catch (err) {
            console.error('Error en generación:', err);
            setError(err instanceof Error ? err.message : 'Error desconocido al generar el banner');
            setStep('idle');
        } finally {
            setLoading(false);
        }
    };

    const handleDescargar = () => {
        if (!imagenUrl) return;

        const a = document.createElement('a');
        a.href = imagenUrl;
        a.download = `banner-${Date.now()}.png`;
        a.click();
    };

    const handleReset = () => {
        setImagenUrl(null);
        setRefinedPrompt('');
        setError(null);
        setConfig({ ...config, prompt: '', selectedProducts: [] });
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="border-b border-gray-100 pb-4">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#9acbee] to-[#579DD5] flex items-center justify-center">
                        <Sparkles className="w-6 h-6 text-white" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-[#181113]">Generador de Banners IA</h1>
                        <p className="text-sm text-gray-500">Crea banners profesionales con inteligencia artificial</p>
                    </div>
                </div>
            </div>

            {/* Configuration Section */}
            <div className="grid md:grid-cols-2 gap-6">
                {/* Left Column: Inputs */}
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-[#181113] mb-2">
                            Descripción del banner
                        </label>
                        <div className="relative">
                            <textarea
                                value={config.prompt}
                                onChange={(e) => setConfig({ ...config, prompt: e.target.value })}
                                placeholder="Ej: San Valentín cálido con artesanías mexicanas"
                                className="w-full h-32 rounded-xl border border-gray-200 p-4 text-[#181113] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#9acbee] focus:border-transparent resize-none"
                                disabled={loading}
                            />
                            <button
                                onClick={handleRefineOnly}
                                disabled={loading || !config.prompt.trim()}
                                className="absolute bottom-3 right-3 text-xs bg-white/80 backdrop-blur-sm border border-indigo-200 text-indigo-600 px-3 py-1.5 rounded-lg hover:bg-indigo-50 transition flex items-center gap-1 disabled:opacity-50 shadow-sm"
                            >
                                <Sparkles className="w-3 h-3" />
                                {step === 'refining' ? 'Mejorando...' : 'Mejorar Redacción'}
                            </button>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                            Describe el tema o concepto del banner de forma simple
                        </p>
                    </div>

                    {/* Product Selector */}
                    <div>
                        <label className="block text-sm font-medium text-[#181113] mb-2">
                            Productos a incluir
                        </label>
                        {loadingProducts ? (
                            <div className="w-full h-32 rounded-xl border border-gray-200 flex items-center justify-center text-gray-400">
                                <RefreshCw className="w-5 h-5 animate-spin" />
                            </div>
                        ) : products.length === 0 ? (
                            <div className="w-full h-32 rounded-xl border-2 border-dashed border-gray-200 flex items-center justify-center text-gray-400 text-sm">
                                No hay productos configurados con trigger words.<br />
                                Agrega "Palabra Clave del Modelo" en ProductEditor.
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 gap-2 p-4 rounded-xl border border-gray-200 max-h-48 overflow-y-auto">
                                {products.map((product) => {
                                    const isSelected = config.selectedProducts.includes(product.id);
                                    return (
                                        <button
                                            key={product.id}
                                            type="button"
                                            onClick={() => {
                                                setConfig(prev => ({
                                                    ...prev,
                                                    selectedProducts: isSelected
                                                        ? prev.selectedProducts.filter(id => id !== product.id)
                                                        : [...prev.selectedProducts, product.id]
                                                }));
                                            }}
                                            disabled={loading}
                                            className={`p-3 rounded-lg border-2 text-left text-sm transition-all ${isSelected
                                                ? 'border-[#9acbee] bg-blue-50 text-[#579DD5] font-medium'
                                                : 'border-gray-200 hover:border-gray-300 text-gray-700'
                                                }`}
                                        >
                                            <div className="font-medium truncate">{product.nombre}</div>
                                            <div className="text-xs text-gray-500 mt-0.5 truncate">
                                                {product.aiModelName}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                        <p className="text-xs text-gray-500 mt-1">
                            Selecciona uno o más productos para incluir en el banner
                        </p>
                    </div>

                    {/* Aspect Ratio */}
                    <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
                            Formato
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                            {(['16:9', '1:1', '4:5'] as const).map((ratio) => (
                                <button
                                    key={ratio}
                                    onClick={() => setConfig({ ...config, aspectRatio: ratio })}
                                    className={`py-3 rounded-xl text-sm font-medium transition border-2 ${config.aspectRatio === ratio
                                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 shadow-sm'
                                        : 'border-transparent bg-gray-50 text-gray-500 hover:bg-gray-100'
                                        }`}
                                >
                                    {ratio}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Refined Prompt Display */}
                    {refinedPrompt && (
                        <div className="p-4 rounded-xl bg-blue-50 border border-blue-100">
                            <p className="text-xs font-semibold text-blue-900 mb-1">Prompt Refinado:</p>
                            <p className="text-xs text-blue-700 leading-relaxed">{refinedPrompt}</p>
                        </div>
                    )}

                    {/* Error Display */}
                    {error && (
                        <div className="flex items-start gap-2 p-4 rounded-xl bg-red-50 border border-red-100">
                            <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                            <p className="text-sm text-red-700">{error}</p>
                        </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex gap-3">
                        {/* Generate Button (Main) */}
                        <button
                            onClick={handleGenerateOnly}
                            disabled={loading || !config.prompt || config.selectedProducts.length === 0}
                            className={`flex-1 h-12 rounded-full font-bold text-sm uppercase tracking-wide shadow-lg hover:shadow-xl transition flex items-center justify-center gap-2 transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed ${loading
                                ? 'bg-gray-100 text-gray-400'
                                : 'bg-gradient-to-r from-[#9acbee] to-[#579DD5] text-white'
                                }`}
                        >
                            {loading ? (
                                <>
                                    <RefreshCw className="w-4 h-4 animate-spin" />
                                    {step === 'refining' ? 'Refinando Prompt...' : 'Generando Imagen...'}
                                </>
                            ) : (
                                <>
                                    <Sparkles className="w-4 h-4" />
                                    Generar Imagen
                                </>
                            )}
                        </button>

                        {imagenUrl && (
                            <button
                                onClick={handleReset}
                                className="h-12 px-6 rounded-full border-2 border-gray-200 text-[#181113] font-medium text-sm hover:bg-gray-50 transition-all"
                            >
                                Nuevo
                            </button>
                        )}
                    </div>
                </div>

                {/* Right Column: Preview */}
                <div>
                    <label className="block text-sm font-medium text-[#181113] mb-2">
                        Vista previa
                    </label>
                    <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 overflow-hidden">
                        {imagenUrl ? (
                            <div className="relative group">
                                <img
                                    src={imagenUrl}
                                    alt="Banner generado"
                                    className="w-full h-auto"
                                />
                                <button
                                    onClick={handleDescargar}
                                    className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white shadow-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:scale-110"
                                >
                                    <Download className="w-5 h-5 text-[#579DD5]" />
                                </button>
                            </div>
                        ) : (
                            <div className="aspect-video flex items-center justify-center text-gray-400">
                                <div className="text-center">
                                    <Sparkles className="w-12 h-12 mx-auto mb-2 opacity-50" />
                                    <p className="text-sm">El banner aparecerá aquí</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Instructions */}
            <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
                <h3 className="text-sm font-semibold text-[#181113] mb-2">💡 Consejos para mejores resultados</h3>
                <ul className="text-xs text-gray-600 space-y-1">
                    <li>• <strong>Configura tus productos:</strong> Primero agrega la "Palabra Clave del Modelo" en ProductEditor para cada producto</li>
                    <li>• <strong>Selecciona productos:</strong> Elige qué productos quieres que aparezcan en el banner (puedes seleccionar varios)</li>
                    <li>• <strong>Descripción simple:</strong> "Navidad elegante", "Primavera floral", "Día de muertos tradicional"</li>
                    <li>• <strong>Refinamiento automático:</strong> El modelo optimizará tu prompt para resultados profesionales</li>
                    <li>• <strong>Trigger words combinados:</strong> Las palabras clave de los productos seleccionados se combinarán automáticamente</li>
                </ul>
            </div>
        </div>
    );
};

export default AIBannerGenerator;
