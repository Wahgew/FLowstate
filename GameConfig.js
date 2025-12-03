/**
 * GameConfig.js
 * Centralized configuration for game constants and settings
 * This replaces all magic numbers scattered throughout the codebase
 */

const GameConfig = {
    // Canvas dimensions (logical coordinate space)
    CANVAS: {
        WIDTH: 1920,
        HEIGHT: 1080
    },

    // Lane configuration
    LANES: {
        COUNT: 4,
        WIDTH: 130,
        DEFAULT_KEYS: ['s', 'd', 'k', 'l']
    },

    // Note appearance
    NOTE: {
        RADIUS: 50,
        SPAWN_Y: -100,  // Y position where notes spawn (off-screen)
        HIT_ZONE_Y: 1000,  // Y position for hit detection (mechanics)
        VISUAL_HIT_ZONE_Y: 950  // Y position for visual feedback
    },

    // Timing windows (in milliseconds)
    // These define how accurate the player needs to be
    // Windows scale with approach rate for balanced difficulty
    TIMING: {
        // Base timing windows (at AR 3)
        PERFECT: 60,   // ±60ms for PERFECT rating
        GOOD: 70,      // ±70ms for GOOD rating
        BAD: 100,      // ±100ms for BAD rating
        MISS_THRESHOLD: 150,  // After this, note is considered missed

        // Dynamic scaling (set to false to disable, true to enable)
        DYNAMIC_WINDOWS: true,
        // Slower AR = tighter windows (notes are easier to see, harder to time)
        // Faster AR = looser windows (notes are harder to see, easier to time)
        // Scale factor: ~10ms per AR level difference from AR 3
        SCALE_PER_AR: 10  // ms adjustment per AR level
    },

    // Approach rate configuration
    // Higher AR = faster note speed (less time to react)
    APPROACH: {
        RATE: 3,  // Default approach rate (1-5 recommended)
        MIN_RATE: 1,  // Minimum AR (prevents too-slow gameplay)
        MAX_RATE: 5,  // Maximum AR (prevents inhuman speeds)
        // Formula: approachTime = BASE_TIME - (RATE_MULTIPLIER * AR)
        // AR 1 = 1050ms (easy, slow)
        // AR 3 = 750ms (medium, balanced)
        // AR 5 = 450ms (hard, fast)
        BASE_TIME: 1200,  // Base approach time in ms
        RATE_MULTIPLIER: 150,  // Time reduction per AR level
        MIN_APPROACH_TIME: 450,  // Absolute minimum (AR 5)
        MAX_APPROACH_TIME: 1050  // Absolute maximum (AR 1)
    },

    // Scoring system
    SCORING: {
        PERFECT: 300,
        GOOD: 150,
        BAD: 50,
        MISS: 0
    },

    // Visual settings
    VISUAL: {
        HIT_TEXT_DURATION: 500,  // How long hit judgment text displays (ms)
        TIMING_LINE_SPACING: 2.0,  // Spacing between timing lines (seconds)
        FPS_UPDATE_INTERVAL: 500,  // How often to update FPS counter (ms)

        // Hit error meter (timing bar like osu!)
        HIT_ERROR_METER: {
            ENABLED: true,  // Show timing bar
            WIDTH: 400,  // Width of the bar in pixels
            HEIGHT: 10,  // Height of the bar
            Y_POSITION: 20,  // Distance from bottom of screen (increased to avoid overlap)
            MAX_OFFSET_DISPLAY: 150,  // Max ms offset to display (±150ms)
            MARKER_FADE_TIME: 2000,  // How long markers stay visible (ms)
            MAX_MARKERS: 30,  // Maximum number of markers to show
            SHOW_CENTER_LINE: true,  // Show perfect timing line
            SHOW_TIMING_ZONES: true  // Show colored zones for timing windows
        }
    },

    // Audio settings
    AUDIO: {
        DEFAULT_SONG_VOLUME: 0.5,
        DEFAULT_HIT_SOUND_VOLUME: 0.4,
        DEFAULT_MISS_SOUND_VOLUME: 0.8,
        DEFAULT_SCROLL_SOUND_VOLUME: 0.1,
        DEFAULT_APPLAUSE_SOUND_VOLUME: 0.3
    },

    // Performance settings
    PERFORMANCE: {
        CLEANUP_INTERVAL: 5000,  // How often to clean up old objects (ms)
        MAX_AUTOPLAY_POSITIONS: 100  // Max stored auto-play hit positions
    },

    // Input settings
    INPUT: {
        RESTART_HOLD_DURATION: 1000  // How long to hold R to restart (ms)
    },

    // Colors (for consistent styling)
    COLORS: {
        PERFECT: '#00ff00',  // Bright green
        GOOD: '#ffff00',     // Yellow
        BAD: '#ff6666',      // Light red
        MISS: '#ff0000',     // Red
        LANE_SEPARATOR: 'rgba(200, 200, 200, 0.3)',
        HIT_ZONE: 'rgba(255, 255, 255, 0.6)',
        TIMING_LINE: 'rgba(255, 255, 255, 0.3)'
    },

    /**
     * Calculate the approach duration based on approach rate
     * @param {number} approachRate - The approach rate (1-5)
     * @returns {number} The approach duration in milliseconds
     */
    calculateApproachDuration(approachRate = this.APPROACH.RATE) {
        // Clamp AR to valid range
        const clampedAR = Math.max(
            this.APPROACH.MIN_RATE,
            Math.min(this.APPROACH.MAX_RATE, approachRate)
        );

        // Calculate approach duration
        const duration = this.APPROACH.BASE_TIME - (this.APPROACH.RATE_MULTIPLIER * clampedAR);

        // Clamp to min/max times
        return Math.max(
            Math.min(duration, this.APPROACH.MAX_APPROACH_TIME),
            this.APPROACH.MIN_APPROACH_TIME
        );
    },

    /**
     * Get timing windows for a given approach rate
     * If DYNAMIC_WINDOWS is enabled, windows scale with AR
     * @param {number} approachRate - The approach rate (1-5)
     * @returns {Object} Object with perfect, good, bad, and missThreshold in ms
     */
    getTimingWindows(approachRate = this.APPROACH.RATE) {
        if (!this.TIMING.DYNAMIC_WINDOWS) {
            // Static windows (original behavior)
            return {
                perfect: this.TIMING.PERFECT,
                good: this.TIMING.GOOD,
                bad: this.TIMING.BAD,
                missThreshold: this.TIMING.MISS_THRESHOLD
            };
        }

        // Dynamic windows: scale with AR
        // AR 1 (slow): Tighter windows (harder timing, but easier to see)
        // AR 3 (medium): Base windows
        // AR 5 (fast): Looser windows (easier timing, but harder to see)
        const baseAR = 3;  // Reference AR
        const arDiff = approachRate - baseAR;
        const adjustment = arDiff * this.TIMING.SCALE_PER_AR;

        return {
            perfect: Math.max(30, this.TIMING.PERFECT + adjustment),  // Min 30ms
            good: Math.max(40, this.TIMING.GOOD + adjustment),        // Min 40ms
            bad: Math.max(60, this.TIMING.BAD + adjustment),          // Min 60ms
            missThreshold: Math.max(100, this.TIMING.MISS_THRESHOLD + adjustment)  // Min 100ms
        };
    },

    /**
     * Calculate the distance notes need to travel
     * @returns {number} The distance in pixels
     */
    getTravelDistance() {
        return this.NOTE.HIT_ZONE_Y - this.NOTE.SPAWN_Y;
    },

    /**
     * Get the color for a hit judgment
     * @param {string} judgment - 'PERFECT', 'GOOD', 'BAD', or 'MISS'
     * @returns {string} The color hex code
     */
    getJudgmentColor(judgment) {
        return this.COLORS[judgment] || '#ffffff';
    },

    /**
     * Get the score for a hit judgment
     * @param {string} judgment - 'PERFECT', 'GOOD', 'BAD', or 'MISS'
     * @returns {number} The score value
     */
    getJudgmentScore(judgment) {
        return this.SCORING[judgment] || 0;
    }
};

// Freeze the config to prevent accidental modification
Object.freeze(GameConfig);
Object.freeze(GameConfig.CANVAS);
Object.freeze(GameConfig.LANES);
Object.freeze(GameConfig.NOTE);
Object.freeze(GameConfig.TIMING);
Object.freeze(GameConfig.APPROACH);
Object.freeze(GameConfig.SCORING);
Object.freeze(GameConfig.VISUAL);
Object.freeze(GameConfig.AUDIO);
Object.freeze(GameConfig.PERFORMANCE);
Object.freeze(GameConfig.INPUT);
Object.freeze(GameConfig.COLORS);
