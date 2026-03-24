const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const GOOGLE_API_KEY = defineSecret("GOOGLE_API_KEY");

/**
 * Generate a product description from images using Google Gemini 1.5 Flash
 */
exports.generateProductDescription = onCall(
    {
        region: "us-central1",
        secrets: [GOOGLE_API_KEY],
        cors: true,
        timeoutSeconds: 60,
    },
    async (request) => {
        const { images, productName = "Este producto", context = "" } = request.data;

        if (!images || !Array.isArray(images) || images.length === 0) {
            throw new HttpsError("invalid-argument", "At least one image is required");
        }

        try {
            const genAI = new GoogleGenerativeAI(GOOGLE_API_KEY.value());
            const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

            // Prepare images
            // If images are URLs, we need to fetch them and convert to base64
            // OR if the client sends base64 directly (data:image/...)
            // Let's support both but assume client might send base64 for unsaved images or URLs for saved ones.
            // For simplicity and to avoid function timeout downloading large images:
            // Ideally client sends base64 for the *main* image or we fetch.
            // Let's implement fetching for URLs.

            const imageParts = await Promise.all(
                images.slice(0, 3).map(async (img) => {
                    if (img.startsWith("data:")) {
                        // Base64 provided
                        const [meta, data] = img.split(",");
                        const mimeType = meta.split(":")[1].split(";")[0];
                        return { inlineData: { data, mimeType } };
                    } else if (img.startsWith("http")) {
                        // URL provided - Fetch it
                        const response = await fetch(img);
                        const arrayBuffer = await response.arrayBuffer();
                        const buffer = Buffer.from(arrayBuffer);
                        return {
                            inlineData: {
                                data: buffer.toString("base64"),
                                mimeType: response.headers.get("content-type") || "image/jpeg",
                            },
                        };
                    } else {
                        return null;
                    }
                })
            );

            const validImageParts = imageParts.filter(p => p !== null);

            if (validImageParts.length === 0) {
                throw new HttpsError("invalid-argument", "No valid images could be processed.");
            }

            const prompt = `
            Actúa como un copywriter experto en e-commerce de productos artesanales.
            Escribe una descripción **directa, concisa y profesional** para este producto llamado "${productName}".
            ${context ? `Contexto: ${context}` : ""}
            ${request.data.instructions ? `Instrucciones específicas del usuario: ${request.data.instructions}` : ""}
            
            Observa las imágenes y describe objetivamente:
            1. Materiales y acabados visibles.
            2. La técnica artesanal (si es evidente).
            3. Funcionalidad o uso principal.
            
            El tono debe ser:
            - **Directo y claro** (evita lenguaje excesivamente florido o poético).
            - Enfocado en el valor y la calidad.
            - Persuasivo pero honesto.
            - **NO uses frases como "viaje de tradición", "susurro de los ancestros", etc.** Sé práctico.
            
            Formato: 
            - Un párrafo sólido de 3-4 oraciones.
            - Texto fluido, sin markdown ni listas.
            `;

            const result = await model.generateContent([prompt, ...validImageParts]);
            const response = await result.response;
            const text = response.text();

            return { description: text };

        } catch (error) {
            console.error("Error generating description:", error);
            throw new HttpsError("internal", `Failed to generate description: ${error.message}`);
        }
    }
);
