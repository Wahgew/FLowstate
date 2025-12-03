/**
 * ViewportManager.js - Phase 2: Resolution Scaling System
 *
 * Handles dynamic canvas sizing and coordinate scaling for different resolutions.
 * Maintains the game's logical 1920x1080 coordinate space while adapting to any display size.
 *
 * KEY FEATURES:
 * - Viewport-aware scaling (works on 1080p, 1440p, 4K, ultrawide)
 * - Logical coordinate system (game thinks in 1920x1080)
 * - Physical coordinate transformation (renders at actual display size)
 * - Aspect ratio preservation (no stretching/distortion)
 * - Window resize handling
 */

class ViewportManager {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');

        // Logical game dimensions (virtual coordinate space)
        // All game code uses these dimensions
        this.LOGICAL_WIDTH = 1920;
        this.LOGICAL_HEIGHT = 1080;

        // Physical dimensions (actual canvas size in pixels)
        this.physicalWidth = 0;
        this.physicalHeight = 0;

        // Scale factors
        this.scale = 1.0;
        this.scaleX = 1.0;
        this.scaleY = 1.0;

        // Offsets for letterboxing/pillarboxing (black bars)
        this.offsetX = 0;
        this.offsetY = 0;

        // Device pixel ratio (for high-DPI displays)
        this.dpr = window.devicePixelRatio || 1;

        // Initialize
        this.updateViewport();

        // Handle window resize
        this.resizeHandler = () => this.updateViewport();
        window.addEventListener('resize', this.resizeHandler);
    }

    /**
     * Update viewport dimensions and scale factors
     */
    updateViewport() {
        // Get container dimensions (viewport size)
        const container = this.canvas.parentElement;
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        // Calculate scale factor to fit game in viewport while preserving aspect ratio
        const scaleX = viewportWidth / this.LOGICAL_WIDTH;
        const scaleY = viewportHeight / this.LOGICAL_HEIGHT;

        // Use the smaller scale to ensure the game fits in the viewport
        this.scale = Math.min(scaleX, scaleY);

        // Calculate physical canvas dimensions
        this.physicalWidth = this.LOGICAL_WIDTH * this.scale;
        this.physicalHeight = this.LOGICAL_HEIGHT * this.scale;

        // Calculate offsets for centering (letterboxing/pillarboxing)
        this.offsetX = (viewportWidth - this.physicalWidth) / 2;
        this.offsetY = (viewportHeight - this.physicalHeight) / 2;

        // Store scale factors
        this.scaleX = this.scale;
        this.scaleY = this.scale;

        // Update canvas size
        this.applyCanvasSize();

        // Update container position
        this.updateContainerStyle();

        console.log(`[ViewportManager] Viewport updated:`, {
            viewport: `${viewportWidth}x${viewportHeight}`,
            physical: `${Math.round(this.physicalWidth)}x${Math.round(this.physicalHeight)}`,
            logical: `${this.LOGICAL_WIDTH}x${this.LOGICAL_HEIGHT}`,
            scale: this.scale.toFixed(3),
            offset: `${Math.round(this.offsetX)}x${Math.round(this.offsetY)}`,
            dpr: this.dpr
        });
    }

    /**
     * Apply the calculated size to the canvas
     */
    applyCanvasSize() {
        // Account for device pixel ratio for crisp rendering on high-DPI displays
        const scaledWidth = this.physicalWidth * this.dpr;
        const scaledHeight = this.physicalHeight * this.dpr;

        // Set canvas buffer size (actual pixel count)
        this.canvas.width = scaledWidth;
        this.canvas.height = scaledHeight;

        // Set canvas display size (CSS size)
        this.canvas.style.width = `${this.physicalWidth}px`;
        this.canvas.style.height = `${this.physicalHeight}px`;

        // Scale the context to match logical coordinates
        this.ctx.setTransform(1, 0, 0, 1, 0, 0); // Reset transform
        this.ctx.scale(this.scale * this.dpr, this.scale * this.dpr);
    }

    /**
     * Update container styling for centering
     */
    updateContainerStyle() {
        const container = this.canvas.parentElement;
        if (container) {
            container.style.width = '100vw';
            container.style.height = '100vh';
            container.style.display = 'flex';
            container.style.justifyContent = 'center';
            container.style.alignItems = 'center';
        }
    }

    /**
     * Convert physical screen coordinates to logical game coordinates
     * Used for mouse input, etc.
     * @param {number} physicalX - Physical X coordinate (from mouse event)
     * @param {number} physicalY - Physical Y coordinate (from mouse event)
     * @returns {{x: number, y: number}} - Logical coordinates
     */
    screenToLogical(physicalX, physicalY) {
        const rect = this.canvas.getBoundingClientRect();

        // Get position relative to canvas display
        const canvasX = physicalX - rect.left;
        const canvasY = physicalY - rect.top;

        // Convert to logical coordinates
        // The canvas display size matches physicalWidth/Height, so we need to scale relative to that
        const logicalX = (canvasX / rect.width) * this.LOGICAL_WIDTH;
        const logicalY = (canvasY / rect.height) * this.LOGICAL_HEIGHT;

        return {
            x: logicalX,
            y: logicalY
        };
    }

    /**
     * Convert logical game coordinates to physical screen coordinates
     * Used for positioning UI elements outside the canvas
     * @param {number} logicalX - Logical X coordinate
     * @param {number} logicalY - Logical Y coordinate
     * @returns {{x: number, y: number}} - Physical screen coordinates
     */
    logicalToScreen(logicalX, logicalY) {
        const rect = this.canvas.getBoundingClientRect();

        const physicalX = rect.left + (logicalX * this.scale);
        const physicalY = rect.top + (logicalY * this.scale);

        return {
            x: physicalX,
            y: physicalY
        };
    }

    /**
     * Get the current scale factor
     * @returns {number} - Scale factor (physical / logical)
     */
    getScale() {
        return this.scale;
    }

    /**
     * Get logical dimensions
     * @returns {{width: number, height: number}}
     */
    getLogicalSize() {
        return {
            width: this.LOGICAL_WIDTH,
            height: this.LOGICAL_HEIGHT
        };
    }

    /**
     * Get physical dimensions
     * @returns {{width: number, height: number}}
     */
    getPhysicalSize() {
        return {
            width: this.physicalWidth,
            height: this.physicalHeight
        };
    }

    /**
     * Check if the viewport aspect ratio matches the game's aspect ratio
     * @returns {boolean}
     */
    isExactAspectRatio() {
        const viewportAspect = window.innerWidth / window.innerHeight;
        const gameAspect = this.LOGICAL_WIDTH / this.LOGICAL_HEIGHT;
        return Math.abs(viewportAspect - gameAspect) < 0.01;
    }

    /**
     * Get letterbox/pillarbox information
     * @returns {{hasLetterbox: boolean, hasPillarbox: boolean, offsetX: number, offsetY: number}}
     */
    getLetterboxInfo() {
        return {
            hasLetterbox: this.offsetY > 0,
            hasPillarbox: this.offsetX > 0,
            offsetX: this.offsetX,
            offsetY: this.offsetY
        };
    }

    /**
     * Cleanup event listeners
     */
    destroy() {
        window.removeEventListener('resize', this.resizeHandler);
    }
}
