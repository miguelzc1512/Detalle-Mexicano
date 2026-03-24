const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const Replicate = require("replicate");

// Definir secretos
const HUGGING_FACE_TOKEN = defineSecret("HUGGING_FACE_TOKEN");
const GOOGLE_API_KEY = defineSecret("GOOGLE_API_KEY");
const REPLICATE_API_TOKEN = defineSecret("REPLICATE_API_TOKEN");

/**
 * 1. Refinar el prompt usando Google Gemini
 */
exports.refinePrompt = onCall(
    {
        region: "us-central1",
        secrets: [GOOGLE_API_KEY],
        cors: true
    },
    async (request) => {
        const { prompt, aspectRatio } = request.data;
        console.log(`[refinePrompt] Recibido. Prompt: "${prompt}", AspectRatio: ${aspectRatio}`);

        if (!prompt) {
            throw new HttpsError("invalid-argument", "Prompt is required");
        }

        const aspectRatioGuide = {
            "16:9": "wide horizontal banner, panoramic composition",
            "1:1": "square format, centered composition",
            "4:5": "vertical portrait, elegant proportions"
        };

        const fullPrompt = `You are a professional photographer assistant. Create a detailed photography prompt for: ${prompt}. 
          
Requirements:
- Aspect ratio: ${aspectRatioGuide[aspectRatio] || aspectRatioGuide["16:9"]}
- Professional product photography style
- Cinematic lighting and shadows
- Variety of camera angles (eye-level, 45-degree, dynamic perspective) - AVOID repetitive flat lay/zenithal shots unless requested
- Products arranged elegantly on the edges
- Empty center space for text overlay
- 8k resolution, sharp focus
- Warm, inviting color palette
- Elegant and premium aesthetic

Output ONLY the refined prompt in English, no explanations or other text.`;

        try {
            console.log(`[refinePrompt] Llamando a Gemini...`);
            const genAI = new GoogleGenerativeAI(GOOGLE_API_KEY.value());
            // Nota: Si 2.5 da error, cambia a "gemini-1.5-flash"
            const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

            const result = await model.generateContent(fullPrompt);
            const response = await result.response;
            const refinedPrompt = response.text().trim();

            console.log(`[refinePrompt] Éxito. Resultado: ${refinedPrompt.substring(0, 50)}...`);

            return { refinedPrompt };
        } catch (error) {
            console.error("Error en refinePrompt:", error);
            throw new HttpsError("internal", `Falló al refinar prompt: ${error.message}`);
        }
    }
);

/**
 * 2. Generar imagen usando Replicate + FLUX (Modelo Oficial) + Tu LoRA
 */
exports.generateImage = onCall(
    {
        region: "us-central1",
        secrets: [REPLICATE_API_TOKEN],
        cors: true,
        timeoutSeconds: 300,
        memory: "1GiB"
    },
    async (request) => {
        const { prompt, loraUrl: customLoraUrl, triggerWord } = request.data;

        if (!prompt) {
            throw new HttpsError("invalid-argument", "Prompt is required");
        }

        console.log(`[generateImage] Iniciando. Prompt original: "${prompt.substring(0, 50)}..."`);
        if (customLoraUrl) console.log(`[generateImage] LoRA personalizado: ${customLoraUrl}`);
        if (triggerWord) console.log(`[generateImage] Trigger word: ${triggerWord}`);

        try {
            const replicate = new Replicate({
                auth: REPLICATE_API_TOKEN.value(),
            });

            // --- MODELO OFICIAL DE BLACK FOREST LABS (FLUX) ---
            const model = "black-forest-labs/flux-dev-lora";

            // MODELO FIJO: Munecanana (Hugging Face)
            // El usuario pidió "solo trigger word", así que ignoramos cualquier URL que venga del frontend
            // y usamos siempre la oficial de Hugging Face.
            const loraUrlToUse = "https://huggingface.co/Miguelzc1512/detalle-mexicano-ia/resolve/main/munecanana.safetensors";

            // (Opcional) Log para debug
            if (customLoraUrl) {
                console.log(`[generateImage] Ignorando URL personalizada (${customLoraUrl}) para usar la default de HF.`);
            }

            // Construct Final Prompt
            // If triggerWord is provided, PREPEND it (unless already in prompt)
            let finalPrompt = prompt;
            if (triggerWord && !prompt.includes(triggerWord)) {
                finalPrompt = `${triggerWord}, ${finalPrompt}`;
            } else if (!triggerWord && !customLoraUrl) {
                // FALLBACK: If using default LoRA
                if (!finalPrompt.includes("munecanana style")) {
                    finalPrompt = `munecanana style, ${finalPrompt}`;
                }
            }

            console.log(`[generateImage] Final Prompt: "${finalPrompt}"`);
            console.log(`[generateImage] Using LoRA URL: ${loraUrlToUse}`);

            const output = await replicate.run(
                model,
                {
                    input: {
                        prompt: finalPrompt,
                        lora_weights: loraUrlToUse,
                        lora_scale: 1.3, // Reverting to standard scale
                        aspect_ratio: "16:9",
                        output_format: "png",
                        guidance: 5.5,
                        num_inference_steps: 50,
                        go_fast: false,
                        megapixels: "1"
                    }
                }
            );

            console.log("[generateImage] Replicate éxito. Output:", output);

            // Replicate devuelve array de URLs
            const imageUrl = output[0];

            if (!imageUrl) {
                throw new Error("No se recibió URL de imagen de Replicate");
            }

            // Descargar y convertir a base64
            const response = await fetch(imageUrl);
            const arrayBuffer = await response.arrayBuffer();
            const base64Image = Buffer.from(arrayBuffer).toString("base64");

            return {
                imageData: base64Image,
                contentType: "image/png"
            };
        } catch (error) {
            console.error("Error en generateImage:", error);
            throw new HttpsError("internal", error.message || "Error generando imagen");
        }
    }
);