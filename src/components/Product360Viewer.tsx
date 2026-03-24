
import React, { useEffect, useRef, useState } from "react";

interface Product360ViewerProps {
    images: string[];
    aspectRatio?: string; // Default "1/1" or "4/3"
    onReady?: () => void;
}

const Product360Viewer: React.FC<Product360ViewerProps> = ({
    images,
    aspectRatio = "1/1",
    onReady
}) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [loading, setLoading] = useState(true);
    const [progress, setProgress] = useState(0);

    // Preload images manually for better control and "zero-jank" start
    useEffect(() => {
        let mounted = true;
        let loadedCount = 0;
        const total = images.length;

        if (total === 0) {
            setLoading(false);
            return;
        }

        const preloadImages = async () => {
            const promises = images.map((src) => {
                return new Promise<void>((resolve) => {
                    const img = new Image();
                    img.src = src;
                    img.onload = () => {
                        if (mounted) {
                            loadedCount++;
                            setProgress(Math.round((loadedCount / total) * 100));
                            resolve();
                        }
                    };
                    img.onerror = () => {
                        // Resolve anyway to not block the viewer, but might show glitch
                        console.warn("Failed to load 360 image:", src);
                        loadedCount++;
                        if (mounted) setProgress(Math.round((loadedCount / total) * 100));
                        resolve();
                    };
                });
            });

            await Promise.all(promises);
            if (mounted) {
                setLoading(false);
                if (onReady) onReady();
            }
        };

        preloadImages();

        return () => {
            mounted = false;
        };
    }, [images, onReady]);

    // CUSTOM LOGIC replacing the library instantiation
    const [currentFrame, setCurrentFrame] = useState(0);
    const isDragging = useRef(false);
    const startX = useRef(0);
    const lastX = useRef(0);
    const velocity = useRef(0);
    const rafId = useRef<number>(0);

    const handlePointerDown = (e: React.PointerEvent) => {
        isDragging.current = true;
        startX.current = e.clientX;
        lastX.current = e.clientX;
        velocity.current = 0;
        cancelAnimationFrame(rafId.current);
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent) => {
        if (!isDragging.current) return;
        const delta = e.clientX - lastX.current;
        lastX.current = e.clientX;

        // Sensitivity factor (Lower = slower rotation)
        const sensitivity = 0.1;
        // Update velocity (simple moving average for smoothness)
        velocity.current = (delta * sensitivity); // pixels per frame

        // Update frame
        updateFrame(delta * sensitivity);
    };

    const handlePointerUp = (e: React.PointerEvent) => {
        isDragging.current = false;
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
        // Start inertia
        startInertia();
    };

    const updateFrame = (delta: number) => {
        setCurrentFrame(prev => {
            let next = prev - delta; // Invert direction for natural feel? Or direct? usually drag left -> rotate items left (index goes up or down depending on sequence)
            // Let's assume drag left (negative delta) moves to next frame (rotate object right)

            // Normalize to 0...total-1
            const total = images.length;

            // Handle wrapping
            if (next < 0) next = total + (next % total);
            if (next >= total) next = next % total;

            return next;
        });
    };

    const startInertia = () => {
        const friction = 0.92; // 0.95 is slippery, 0.9 is sticky

        const loop = () => {
            if (Math.abs(velocity.current) < 0.1) {
                velocity.current = 0;
                return;
            }

            updateFrame(velocity.current);
            velocity.current *= friction;
            rafId.current = requestAnimationFrame(loop);
        };
        rafId.current = requestAnimationFrame(loop);
    };

    // Render the current frame
    // Use Math.floor(currentFrame) to get integer index
    const frameIndex = Math.floor(currentFrame) % images.length;
    // Safety check for negative modulo in JS sometimes
    const safeIndex = frameIndex < 0 ? images.length + frameIndex : frameIndex;

    if (loading) {
        return (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gray-50 rounded-xl" style={{ aspectRatio }}>
                <div className="w-16 h-16 border-4 border-[#9acbee] border-t-transparent rounded-full animate-spin mb-4" />
                <p className="text-[#9acbee] font-medium text-sm">Cargando 360° ({progress}%)</p>
            </div>
        );
    }

    return (
        <div
            ref={containerRef}
            className="relative w-full overflow-hidden cursor-grab active:cursor-grabbing touch-none select-none rounded-xl bg-white"
            style={{ aspectRatio }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
        >
            {images.map((imgSrc, index) => (
                <img
                    key={index}
                    src={imgSrc}
                    alt={`Vista 360 frame ${index}`}
                    className="absolute top-0 left-0 w-full h-full object-contain pointer-events-none select-none"
                    style={{
                        display: index === safeIndex ? 'block' : 'none',
                        willChange: 'display' // Hint to browser
                    }}
                    draggable={false}
                />
            ))}

            {/* Instruction Overlay */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/50 text-white text-[10px] px-3 py-1 rounded-full pointer-events-none backdrop-blur-sm">
                ⟷ Desliza para girar
            </div>
        </div>
    );
};

export default Product360Viewer;
