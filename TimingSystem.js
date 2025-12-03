/**
 * TimingSystem.js
 * Handles all timing calculations using audio time as the source of truth
 * This system is frame-rate independent and works correctly on any refresh rate
 */

class TimingSystem {
    /**
     * @param {AudioElement} audio - The audio element playing the song
     * @param {Object} config - Game configuration (GameConfig)
     * @param {number} approachRate - Approach rate (1-5, default from config)
     */
    constructor(audio, config = GameConfig, approachRate = null) {
        this.audio = audio;
        this.config = config;
        this.approachRate = approachRate !== null ? approachRate : config.APPROACH.RATE;

        // Calculate derived timing values
        this.approachDuration = config.calculateApproachDuration(this.approachRate); // in milliseconds
        this.travelDistance = config.getTravelDistance(); // in pixels

        // Get timing windows (dynamic or static based on config)
        const windows = config.getTimingWindows(this.approachRate);
        this.timingWindows = {
            PERFECT: windows.perfect,
            GOOD: windows.good,
            BAD: windows.bad,
            MISS_THRESHOLD: windows.missThreshold
        };
    }

    /**
     * Get the current game time from the audio
     * This is the source of truth for all timing calculations
     * @returns {number} Current time in seconds
     */
    getCurrentTime() {
        return this.audio.currentTime;
    }

    /**
     * Calculate the Y position of a note based on current audio time
     * This is the core of the time-based system - notes don't "move",
     * their position is calculated from time
     *
     * @param {Object} note - Note object with hitTime property
     * @param {number} currentTime - Current audio time in seconds (optional, uses audio.currentTime if not provided)
     * @returns {number} The Y position in pixels
     */
    calculateNotePosition(note, currentTime = null) {
        if (currentTime === null) {
            currentTime = this.getCurrentTime();
        }

        // How much time until this note should be hit
        const timeUntilHit = note.hitTime - currentTime;

        // Convert approach duration from ms to seconds
        const approachTimeSeconds = this.approachDuration / 1000;

        // Calculate progress from 0 (just spawned) to 1 (at hit line)
        // progress = 0: note at spawn Y
        // progress = 1: note at hit zone Y
        const progress = 1 - (timeUntilHit / approachTimeSeconds);

        // Calculate Y position based on progress
        const y = this.config.NOTE.SPAWN_Y + (this.travelDistance * progress);

        return y;
    }

    /**
     * Check if a note should be spawned based on current time
     * @param {number} noteHitTime - The time when the note should be hit (in seconds)
     * @param {number} currentTime - Current audio time in seconds
     * @returns {boolean} True if the note should be spawned now
     */
    shouldSpawnNote(noteHitTime, currentTime = null) {
        if (currentTime === null) {
            currentTime = this.getCurrentTime();
        }

        // Note should spawn X milliseconds before it needs to be hit
        const spawnTime = noteHitTime - (this.approachDuration / 1000);

        // Spawn if current time has passed spawn time
        return currentTime >= spawnTime;
    }

    /**
     * Check if a note is visible on screen
     * @param {Object} note - Note object with hitTime
     * @param {number} currentTime - Current audio time in seconds
     * @returns {boolean} True if note should be rendered
     */
    isNoteVisible(note, currentTime = null) {
        if (currentTime === null) {
            currentTime = this.getCurrentTime();
        }

        const y = this.calculateNotePosition(note, currentTime);

        // Note is visible if it's between spawn Y and below the screen
        return y >= this.config.NOTE.SPAWN_Y && y <= this.config.CANVAS.HEIGHT + 100;
    }

    /**
     * Check if a note should be considered missed
     * @param {Object} note - Note object with hitTime
     * @param {number} currentTime - Current audio time in seconds
     * @returns {boolean} True if note is past the miss threshold
     */
    isNoteMissed(note, currentTime = null) {
        if (currentTime === null) {
            currentTime = this.getCurrentTime();
        }

        // Convert miss threshold to seconds
        const missThreshold = this.timingWindows.MISS_THRESHOLD / 1000;

        // Note is missed if current time is past hit time + threshold
        return currentTime > (note.hitTime + missThreshold);
    }

    /**
     * Calculate the timing accuracy for a key press
     * @param {Object} note - Note object with hitTime
     * @param {number} pressTime - Time when key was pressed in seconds
     * @returns {Object} Object with judgment ('PERFECT', 'GOOD', 'BAD', 'MISS') and timeDiff in ms
     */
    calculateHitAccuracy(note, pressTime = null) {
        if (pressTime === null) {
            pressTime = this.getCurrentTime();
        }

        // Calculate time difference in milliseconds
        const timeDiff = Math.abs(pressTime - note.hitTime) * 1000;

        // Determine judgment based on timing windows
        let judgment = 'MISS';

        if (timeDiff <= this.timingWindows.PERFECT) {
            judgment = 'PERFECT';
        } else if (timeDiff <= this.timingWindows.GOOD) {
            judgment = 'GOOD';
        } else if (timeDiff <= this.timingWindows.BAD) {
            judgment = 'BAD';
        }

        return {
            judgment,
            timeDiff,
            score: this.config.getJudgmentScore(judgment),
            color: this.config.getJudgmentColor(judgment)
        };
    }

    /**
     * Check if a key press is within any timing window
     * @param {Object} note - Note object with hitTime
     * @param {number} pressTime - Time when key was pressed in seconds
     * @returns {boolean} True if the press is within BAD timing window
     */
    isHitValid(note, pressTime = null) {
        if (pressTime === null) {
            pressTime = this.getCurrentTime();
        }

        const timeDiff = Math.abs(pressTime - note.hitTime) * 1000;
        return timeDiff <= this.timingWindows.BAD;
    }

    /**
     * Calculate when a note should spawn
     * @param {number} hitTime - When the note should be hit (in seconds)
     * @returns {number} The spawn time in seconds
     */
    calculateSpawnTime(hitTime) {
        return hitTime - (this.approachDuration / 1000);
    }

    /**
     * Get timing statistics for display
     * @returns {Object} Timing configuration details
     */
    getTimingInfo() {
        return {
            approachDuration: this.approachDuration,
            approachRate: this.approachRate,
            travelDistance: this.travelDistance,
            timingWindows: this.timingWindows,
            perfectWindow: `±${this.timingWindows.PERFECT}ms`,
            goodWindow: `±${this.timingWindows.GOOD}ms`,
            badWindow: `±${this.timingWindows.BAD}ms`,
            dynamicWindows: this.config.TIMING.DYNAMIC_WINDOWS
        };
    }

    /**
     * Update approach rate (recalculates timing windows if dynamic)
     * @param {number} newRate - New approach rate (1-5)
     */
    updateApproachRate(newRate) {
        this.approachRate = Math.max(
            this.config.APPROACH.MIN_RATE,
            Math.min(this.config.APPROACH.MAX_RATE, newRate)
        );

        // Recalculate approach duration
        this.approachDuration = this.config.calculateApproachDuration(this.approachRate);

        // Recalculate timing windows
        const windows = this.config.getTimingWindows(this.approachRate);
        this.timingWindows = {
            PERFECT: windows.perfect,
            GOOD: windows.good,
            BAD: windows.bad,
            MISS_THRESHOLD: windows.missThreshold
        };
    }

    /**
     * Calculate timing line positions (for visual rhythm guides)
     * @param {number} lineHitTime - When the timing line should reach the hit zone
     * @param {number} currentTime - Current audio time in seconds
     * @returns {number} The Y position of the timing line
     */
    calculateTimingLinePosition(lineHitTime, currentTime = null) {
        if (currentTime === null) {
            currentTime = this.getCurrentTime();
        }

        // Timing lines use the same calculation as notes
        const line = { hitTime: lineHitTime };
        return this.calculateNotePosition(line, currentTime);
    }

    /**
     * Debug method to log timing information
     * @param {Object} note - Note to debug
     */
    debugNote(note) {
        const currentTime = this.getCurrentTime();
        const y = this.calculateNotePosition(note, currentTime);
        const timeUntilHit = (note.hitTime - currentTime) * 1000;

        console.log('Note Timing Debug:', {
            currentTime: currentTime.toFixed(3),
            noteHitTime: note.hitTime.toFixed(3),
            timeUntilHit: timeUntilHit.toFixed(1) + 'ms',
            yPosition: y.toFixed(1),
            isVisible: this.isNoteVisible(note, currentTime),
            isMissed: this.isNoteMissed(note, currentTime)
        });
    }
}

/**
 * Example usage:
 *
 * const timing = new TimingSystem(audioElement, GameConfig);
 *
 * // In render loop:
 * notes.forEach(note => {
 *     const y = timing.calculateNotePosition(note);
 *     drawNote(note, y);
 * });
 *
 * // On key press:
 * const result = timing.calculateHitAccuracy(note);
 * if (result.judgment !== 'MISS') {
 *     score += result.score;
 *     showJudgment(result.judgment, result.color);
 * }
 */
