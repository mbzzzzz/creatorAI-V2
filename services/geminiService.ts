




import { GoogleGenAI, GenerateContentResponse, Type } from "@google/genai";
import type { BrandProfile, CampaignIdea, VideoConcept, DesignElement, TextElement, ImageElement, ShapeElement } from '../types';

if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const handleApiError = (error: any, context: string): Error => {
    console.error(`Error during ${context}:`, error);

    let errorMessage = "An unknown error occurred.";
    if (typeof error === 'object' && error !== null) {
        if (error.message) {
            errorMessage = error.message;
        } else if (error.error && error.error.message) { 
            errorMessage = error.error.message;
        } else {
             try {
                errorMessage = JSON.stringify(error);
             } catch { /* ignore */ }
        }
    } else if (error) {
        errorMessage = String(error);
    }
    
    if (errorMessage.includes('429') || errorMessage.includes('RESOURCE_EXHAUSTED')) {
        return new Error("You've made too many requests. Please wait a moment and try again. This can happen during video generation, which is resource-intensive.");
    }
    if (errorMessage.includes('billing')) {
        return new Error("There may be an issue with billing for your Google AI account. Please check your account status.");
    }
    if (errorMessage.includes('API key not valid')) {
        return new Error("Your API key is not valid. Please check your configuration.");
    }
    if (errorMessage.includes('blocked') || errorMessage.includes('unsafe')) {
        return new Error(`The request for '${context}' was blocked for safety reasons. Please adjust your prompt and try again.`);
    }

    return new Error(`Failed to ${context}. Please try again.`);
};

const campaignIdeaSchema = {
    type: Type.OBJECT,
    properties: {
        title: { type: Type.STRING, description: 'A catchy, viral-worthy title for the campaign. Max 10 words.' },
        concept: { type: Type.STRING, description: 'A detailed, creative concept for the marketing campaign. Explain the core idea.' },
        platforms: {
            type: Type.ARRAY,
            description: 'A list of 2-3 social media platforms where this campaign would be most effective (e.g., Instagram, TikTok, X).',
            items: { type: Type.STRING }
        },
        formats: {
            type: Type.ARRAY,
            description: 'Suggested content formats (e.g., "Short-form video", "Image carousel", "Interactive poll").',
            items: { type: Type.STRING }
        }
    },
    required: ['title', 'concept', 'platforms', 'formats']
};

export const generateCampaignIdeas = async (profile: BrandProfile): Promise<CampaignIdea[]> => {
    const prompt = `
        Based on the following brand profile, generate 5 distinct and viral-worthy marketing campaign ideas.
        
        Brand Name: ${profile.name}
        Target Audience: ${profile.audience}
        Brand Tone: ${profile.tone}
        Product/Service: ${profile.product}
        Keywords: ${profile.keywords}
    `;

    try {
        const response: GenerateContentResponse = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        campaigns: {
                            type: Type.ARRAY,
                            items: campaignIdeaSchema
                        }
                    }
                },
                temperature: 0.8,
            }
        });

        const jsonResponse = JSON.parse(response.text);
        return jsonResponse.campaigns || [];
    } catch (error) {
        throw handleApiError(error, "generate campaign ideas");
    }
};

export const generateTopicalCampaignIdeas = async (profile: BrandProfile): Promise<{ ideas: CampaignIdea[], grounding: any[] }> => {
     const prompt = `Using the brand profile and current events/trends provided, generate exactly 3 highly creative and viral-worthy marketing campaign ideas.

Brand Profile:
- Name: ${profile.name}
- Target Audience: ${profile.audience}
- Product/Service: ${profile.product}

Requirements:
1. Each campaign must be unique, attention-grabbing, and culturally relevant.
2. Prioritize ideas that can spread organically on social media.
3. Incorporate current viral formats, trending TikTok/Reels audio, meme culture, challenges, or gamified user participation.
4. Ensure the campaign resonates emotionally with the target audience, encouraging shares, comments, and participation.
5. Platforms and formats must align with where the target audience is most active.
6. Titles must be short, catchy, and a maximum of 10 words.

Output Rules:
- Respond with ONLY a valid JSON object (no extra text, explanations, or markdown).
- JSON must be strictly valid and match the following structure:

{
  "campaigns": [
    {
      "title": "A catchy, viral-worthy title (max 10 words)",
      "concept": "A detailed, creative concept for the campaign (2-4 sentences) that clearly describes how it leverages trends, memes, or viral hooks.",
      "platforms": ["Platform1", "Platform2", "..."],
      "formats": ["Format1", "Format2", "..."]
    },
    {
      "title": "...",
      "concept": "...",
      "platforms": [...],
      "formats": [...]
    },
    {
      "title": "...",
      "concept": "...",
      "platforms": [...],
      "formats": [...]
    }
  ]
}
    `;

    try {
        const response: GenerateContentResponse = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                 tools: [{googleSearch: {}}],
            }
        });
        const jsonText = response.text.match(/\{[\s\S]*\}/)?.[0] || '{}';
        const jsonResponse = JSON.parse(jsonText);
        const grounding = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];

        return { ideas: jsonResponse.campaigns || [], grounding };
    } catch (error) {
        throw handleApiError(error, "generate topical campaign ideas");
    }
};


export const generatePostCaption = async (topic: string, platform: string, profile: BrandProfile): Promise<string> => {
    const prompt = `
       You are the social media manager for "${profile.name}".
Tone: ${profile.tone}

Task:
Write a concise, compelling, and highly engaging caption for a ${platform} post about: "${topic}".

Requirements:
1. Naturally incorporate these keywords: ${profile.keywords}.
2. Use a tone consistent with the brand voice.
3. Infuse the caption with elements proven to perform well on social media:
   - Hooks that grab attention in the first few words.
   - References to trending topics, memes, or viral formats when relevant.
   - Emotional triggers, curiosity, or FOMO to boost engagement.
4. End with a subtle call-to-action encouraging likes, shares, or comments.
5. Include exactly 2-3 relevant and popular hashtags that fit the topic and platform trends.
6. Keep it under 150 characters for high shareability.


    `;

    try {
        const response: GenerateContentResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                temperature: 0.7,
            }
        });
        return response.text;
    } catch (error) {
        throw handleApiError(error, "generate post caption");
    }
};

export const generatePostImage = async (prompt: string): Promise<string> => {
    const fullPrompt = `Create a high-quality, professional marketing photograph for a social media post.
Subject/Theme: ${prompt}

Requirements:

Aspect Ratio: 16:9, optimized for social media feeds and ads.

Photorealistic Authenticity: Must appear as if captured by a professional DSLR or mirrorless camera using premium lenses — no visible AI artifacts.

Color & Lighting: Vibrant yet natural, true-to-life tones with soft, realistic lighting and well-defined shadows. Avoid flat or overly perfect light.

Texture & Detail: Sharp, natural details with slight imperfections typical of real photos (e.g., subtle lens grain, slight background blur).

Depth & Composition: Realistic depth of field, clear subject separation from background, and professional framing. Allow space for optional text overlays in negative space.

Human Elements (if applicable): Natural skin tones, realistic facial expressions, and genuine human posture — no plastic-like textures or unnatural symmetry.

Brand Aesthetic: Style inspired by luxury and high-end lifestyle photography used in modern marketing campaigns.

Authenticity Cues: Include subtle imperfections (e.g., minor environmental dust, realistic bokeh, natural wrinkles in clothing) that occur in real photography.

No AI Tell-Tales: Avoid distorted objects, unrealistic reflections, over-saturation, or surreal smoothness.

Output Format: Ready-to-use image in 16:9 ratio, export quality suitable for commercial use on Instagram, Facebook, LinkedIn, and other major platforms.`;
    try {
        const response = await ai.models.generateImages({
            model: 'imagen-3.0-generate-002',
            prompt: fullPrompt,
            config: {
                numberOfImages: 1,
                outputMimeType: 'image/jpeg',
                aspectRatio: '16:9',
            },
        });

        if (response.generatedImages && response.generatedImages.length > 0) {
            const base64ImageBytes = response.generatedImages[0].image.imageBytes;
            return `data:image/jpeg;base64,${base64ImageBytes}`;
        }
        throw new Error("No image was generated. The prompt might have been blocked for safety reasons.");
    } catch (error) {
        throw handleApiError(error, "generate post image");
    }
};

export const getOptimalPostingTime = async (audience: string, platform: string): Promise<string> => {
    const prompt = `
        Based on general marketing performance data and engagement trends, determine the single most optimal day of the week and time of day to post on ${platform} in order to reach and engage the following audience: "${audience}".

Requirements:
1. Use aggregated industry research and platform-specific engagement data as reference.
2. Provide only ONE specific suggestion in the exact format: "Day at HH:MM AM/PM".
3. The time should be in the audience's local timezone if identifiable; otherwise, default to the most common timezone for the platform’s audience.
4. Do not include explanations, reasoning, or additional text.

Output format example:
"Wednesday at 2:00 PM"`;
     try {
        const response: GenerateContentResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                temperature: 0.2,
            }
        });
        return response.text;
    } catch (error) {
        console.error("Error getting optimal posting time:", error);
        return "Wednesday at 2:00 PM"; // Fallback
    }
};

export const generateVideoConcept = async (campaignConcept: string, profile: BrandProfile): Promise<VideoConcept> => {
    const prompt = `
        You are the creative director for the brand "${profile.name}".
Brand tone: ${profile.tone}
Campaign concept: "${campaignConcept}"

Task:
Generate a complete concept for a 15-30 second vertical video optimized for TikTok and Instagram Reels.

Requirements:
1. Must align with the brand's tone and campaign concept.
2. Designed to grab attention within the first 3 seconds.
3. Leverage trending formats, challenges, sounds, memes, or storytelling hooks where relevant.
4. Should be easy to produce while visually engaging.
5. Keep script conversational and suitable for short-form vertical video pacing.

Output Rules:
Respond with ONLY a valid JSON object (no extra text or explanations) using this structure:

{
  "title": "Catchy video title (max 10 words)",
  "hook": "Strong, scroll-stopping first 3 seconds of dialogue or action",
  "script": "Brief 15-30 second script, including dialogue and key beats",
  "visuals": [
    "Idea for scene 1 visuals",
    "Idea for scene 2 visuals",
    "Idea for scene 3 visuals"
  ]
}`;
    
    try {
        const response: GenerateContentResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        title: { type: Type.STRING, description: "Catchy title for the video" },
                        hook: { type: Type.STRING, description: "A hook to grab attention in the first 3 seconds." },
                        script: { type: Type.STRING, description: "A brief, punchy script for the video." },
                        visuals: { type: Type.STRING, description: "A description of the key visual elements and shots." }
                    },
                    required: ['title', 'hook', 'script', 'visuals']
                }
            }
        });

        return JSON.parse(response.text);
    } catch (error) {
        throw handleApiError(error, "generate video concept");
    }
};

export const generatePostVideo = async (concept: VideoConcept): Promise<string> => {
    const prompt = `Create a short, engaging vertical video based on this concept.
    Title: ${concept.title}
    Hook: ${concept.hook}
    Visuals: ${concept.visuals}
    
    This is a purely visual video with no speech or voiceover.
    The script is for visual cues only, do not include it as text on screen: "${concept.script}"
    `;

    try {
        let operation = await ai.models.generateVideos({
            model: 'veo-2.0-generate-001',
            prompt: prompt,
            config: {
                numberOfVideos: 1
            }
        });
        
        let attempts = 0;
        const maxAttempts = 30; // 30 attempts * 10s = 5 minutes of polling

        while (!operation.done && attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 10000)); // Wait 10 seconds
            attempts++;
            try {
                 operation = await ai.operations.getVideosOperation({ operation: operation });
            } catch (pollingError: any) {
                console.warn("Polling for video status failed, will retry...", pollingError);
                // If we are rate-limited during polling, stop and inform the user.
                let errorMessage = '';
                if (typeof pollingError === 'object' && pollingError !== null && pollingError.message) {
                    errorMessage = pollingError.message;
                } else if (pollingError) {
                    errorMessage = String(pollingError);
                }
                
                if (errorMessage.includes('429') || errorMessage.includes('RESOURCE_EXHAUSTED')) {
                    // Re-throw the error to be caught by the outer handler, which provides a user-friendly message.
                    throw pollingError;
                }
            }
        }
        
        if (!operation.done) {
             throw new Error("Video generation timed out after several minutes. The task may still be processing in the background.");
        }

        const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;

        if (!downloadLink) {
            throw new Error("Video generation finished, but no download link was provided. The result might have been flagged as unsafe.");
        }

        const videoResponse = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
        if (!videoResponse.ok) {
            throw new Error(`Failed to download the generated video. Status: ${videoResponse.statusText}`);
        }
        
        const videoBlob = await videoResponse.blob();
        return URL.createObjectURL(videoBlob);

    } catch (error) {
        throw handleApiError(error, "generate post video");
    }
};

const posterDesignSchema = {
    type: Type.OBJECT,
    properties: {
        backgroundColor: { type: Type.STRING, description: "A hex color code for the poster background (e.g., '#0F172A')." },
        elements: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    type: { type: Type.STRING, description: "Element type: 'text', 'image', or 'shape'." },
                    x: { type: Type.NUMBER, description: "X-coordinate (%) from left (0-90)." },
                    y: { type: Type.NUMBER, description: "Y-coordinate (%) from top (0-90)." },
                    width: { type: Type.NUMBER, description: "Width as % of canvas (10-80)." },
                    height: { type: Type.NUMBER, description: "Height as % of canvas (5-80)." },
                    rotation: { type: Type.NUMBER, description: "Rotation in degrees (-45 to 45)." },
                    zIndex: { type: Type.NUMBER, description: "Layer order (e.g., 0 for back, 10 for front)." },
                    // Text-specific
                    content: { type: Type.STRING, description: "Text content. For 'text' type." },
                    fontSize: { type: Type.NUMBER, description: "A value from 50 to 90 representing the percentage of the element's height the text's font size should occupy. For 'text' type." },
                    fontWeight: { type: Type.STRING, description: "'normal' or 'bold'. For 'text' type." },
                    fontFamily: { type: Type.STRING, description: "Web font like 'Arial', 'Impact'. For 'text' type." },
                    color: { type: Type.STRING, description: "Hex color code. For 'text' type." },
                    textAlign: { type: Type.STRING, description: "'left', 'center', or 'right'. For 'text' type." },
                    // Image-specific
                    imagePrompt: { type: Type.STRING, description: "Artistic prompt for image generation. For 'image' type." },
                    opacity: { type: Type.NUMBER, description: "Opacity from 0.0 to 1.0. For 'image' type." },
                    // Shape-specific
                    shapeType: { type: Type.STRING, description: "'rectangle' or 'ellipse'. For 'shape' type." },
                    fillColor: { type: Type.STRING, description: "Hex color code for shape fill. For 'shape' type." },
                },
                 required: ["type", "x", "y", "width", "height", "rotation", "zIndex"]
            }
        }
    },
    required: ["backgroundColor", "elements"]
};


export const generatePosterDesign = async (prompt: string): Promise<{ backgroundColor: string; elements: DesignElement[] }> => {
    const fullPrompt = `
       You are an expert graphic designer using a professional design tool. Create a visually appealing and well-composed poster layout based on the theme: "${prompt}".

Design Principles:
- Composition: Create a balanced and dynamic layout. Use the rule of thirds, leading lines, and negative space effectively.
- Hierarchy: Establish a clear visual hierarchy. The most important information should be the most prominent. Use size, weight, and color to guide the user's eye.
- Color Theory: Choose a harmonious and modern color palette that fits the theme. Ensure high contrast and readability.
- Layering: Use zIndex to create depth and overlap elements creatively. Background elements should have a lower zIndex than foreground elements.
- Element Variety: Use a mix of text, images, and shapes to create a rich design.

Layout Requirements:
- Create between 4 and 7 elements in total.
- Include at least one main headline (text), one body text block, one image, and one background shape.
- Position elements using percentage-based coordinates and dimensions for a responsive layout.
- Ensure elements are not clustered and have enough breathing room.
- Assign a unique zIndex to each element, starting from 0 for the background.

Element-Specific Instructions:
- Text:
    - Provide varied font sizes (as a percentage of element height) and weights.
    - Choose legible and stylish web-safe fonts (e.g., 'Impact', 'Georgia', 'Arial', 'Verdana').
- Images:
    - Write a detailed, artistic, and descriptive prompt for an image generation model. The prompt should specify the style, subject, and mood.
    - Set opacity to 1.0 unless a semi-transparent look is desired.
- Shapes:
    - Use shapes (rectangles, ellipses) as background panels, decorative elements, or frames.

Output ONLY a valid JSON object matching the required schema. Do not include any explanatory text or markdown formatting.
    `;
    
    try {
        const designResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: fullPrompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: posterDesignSchema
            }
        });

        const designLayout = JSON.parse(designResponse.text);

        const uniqueImagePrompts = [...(designLayout.elements || []).reduce((acc: Set<string>, el: any) => {
            if (el && el.type === 'image' && typeof el.imagePrompt === 'string' && el.imagePrompt) {
                acc.add(el.imagePrompt);
            }
            return acc;
        }, new Set<string>())];

        const imagePromises = uniqueImagePrompts.map(p =>
            generatePostImage(p).then(url => ({ prompt: p, url })).catch(err => {
                console.error(`Failed to generate image for prompt: ${p}`, err);
                return { prompt: p, url: null }; // Return null on failure
            })
        );
        const generatedImages = await Promise.all(imagePromises);
        const imageUrlMap = new Map(generatedImages.filter(item => item.url).map(item => [item.prompt, item.url as string]));

        const finalElements: DesignElement[] = [];
        for (const el of (designLayout.elements || [])) {
            const id = crypto.randomUUID();
            const baseProps = {
                id,
                x: el.x ?? 10,
                y: el.y ?? 10,
                width: el.width ?? 30,
                height: el.height ?? 10,
                rotation: el.rotation ?? 0,
                zIndex: el.zIndex ?? finalElements.length,
            };

            if (el.type === 'image') {
                const imageUrl = imageUrlMap.get(el.imagePrompt);
                finalElements.push({
                    ...baseProps,
                    type: 'image',
                    prompt: el.imagePrompt,
                    imageUrl: imageUrl || 'GENERATION_FAILED',
                    opacity: el.opacity ?? 1,
                });
            } else if (el.type === 'text') {
                finalElements.push({
                    ...baseProps,
                    type: 'text',
                    content: el.content ?? 'Sample Text',
                    fontSize: el.fontSize ?? 80,
                    fontWeight: el.fontWeight ?? 'normal',
                    fontFamily: el.fontFamily ?? 'Arial',
                    color: el.color ?? '#FFFFFF',
                    textAlign: el.textAlign ?? 'center',
                });
            } else if (el.type === 'shape') {
                 finalElements.push({
                    ...baseProps,
                    type: 'shape',
                    shapeType: el.shapeType ?? 'rectangle',
                    fillColor: el.fillColor ?? '#4f46e5',
                });
            }
        }

        return {
            backgroundColor: designLayout.backgroundColor || '#0F172A',
            elements: finalElements,
        };

    } catch (error) {
        if (error instanceof Error && (error.message.includes('JSON') || error.message.includes('Unexpected token'))) {
             throw new Error("The AI returned an invalid layout. Please try generating again.");
        }
        throw handleApiError(error, "generate poster design");
    }
};