/**
 * NoteRenderer.js
 * Handles all rendering logic for the game
 * Separated from game logic for better organization
 */

class NoteRenderer {
    /**
     * @param {CanvasRenderingContext2D} ctx - Canvas rendering context
     * @param {Object} config - Game configuration (GameConfig)
     */
    constructor(ctx, config = GameConfig) {
        this.ctx = ctx;
        this.config = config;
        this.canvas = ctx.canvas;
    }

    /**
     * Clear the entire canvas
     */
    clear() {
        this.ctx.fillStyle = 'black';
        this.ctx.fillRect(0, 0, this.config.CANVAS.WIDTH, this.config.CANVAS.HEIGHT);
    }

    /**
     * Draw lane separators
     * @param {number} laneStartX - X position where lanes start
     */
    drawLaneSeparators(laneStartX) {
        this.ctx.strokeStyle = this.config.COLORS.LANE_SEPARATOR;
        this.ctx.lineWidth = 2;

        const laneWidth = this.config.LANES.WIDTH;
        const laneCount = this.config.LANES.COUNT;

        // Draw lines between lanes (count + 1 lines for count lanes)
        for (let i = 0; i <= laneCount; i++) {
            const x = laneStartX + (i * laneWidth);
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.config.CANVAS.HEIGHT);
            this.ctx.stroke();
        }
    }

    /**
     * Draw hit zone circles for each lane
     * @param {Array} lanes - Array of lane objects
     * @param {Set} pressedKeys - Set of currently pressed keys
     */
    drawHitZones(lanes, pressedKeys) {
        const visualY = this.config.NOTE.VISUAL_HIT_ZONE_Y;
        const radius = this.config.NOTE.RADIUS;
        const laneWidth = this.config.LANES.WIDTH;

        lanes.forEach(lane => {
            const centerX = lane.x + (laneWidth / 2);

            // Draw outer circle
            this.ctx.strokeStyle = this.config.COLORS.HIT_ZONE;
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.arc(centerX, visualY, radius, 0, Math.PI * 2);
            this.ctx.stroke();

            // Fill if key is pressed
            if (pressedKeys.has(lane.key)) {
                this.ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
                this.ctx.fill();
            }
        });

        this.ctx.lineWidth = 1;
    }

    /**
     * Draw a single note
     * @param {Object} lane - Lane object
     * @param {number} y - Y position of the note
     */
    drawNote(lane, y) {
        const laneWidth = this.config.LANES.WIDTH;
        const radius = this.config.NOTE.RADIUS;
        const centerX = lane.x + (laneWidth / 2);

        // Draw note circle
        this.ctx.fillStyle = 'white';
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';

        this.ctx.beginPath();
        this.ctx.arc(centerX, y, radius, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.stroke();
    }

    /**
     * Draw all notes for all lanes
     * @param {Array} lanes - Array of lane objects
     * @param {TimingSystem} timingSystem - Timing system for calculating positions
     * @param {number} currentTime - Current audio time
     */
    drawAllNotes(lanes, timingSystem, currentTime) {
        this.ctx.fillStyle = 'white';
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';

        lanes.forEach(lane => {
            lane.notes.forEach(note => {
                // Calculate position from time
                const y = timingSystem.calculateNotePosition(note, currentTime);

                // Only draw if visible
                if (timingSystem.isNoteVisible(note, currentTime)) {
                    this.drawNote(lane, y);
                }
            });
        });
    }

    /**
     * Draw hit judgment text (PERFECT, GOOD, BAD, MISS)
     * @param {Array} lanes - Array of lane objects
     * @param {Map} hitTextAnimations - Map of lane key to animation data
     * @param {number} currentTime - Current timestamp from performance.now()
     */
    drawHitText(lanes, hitTextAnimations, currentTime) {
        this.ctx.textAlign = 'center';
        this.ctx.font = 'bold 24px nunito';

        const baseY = this.config.NOTE.HIT_ZONE_Y - 150;
        const duration = this.config.VISUAL.HIT_TEXT_DURATION;
        const laneWidth = this.config.LANES.WIDTH;

        lanes.forEach(lane => {
            if (!lane.hitText) return;

            const centerX = lane.x + (laneWidth / 2);
            const animation = hitTextAnimations.get(lane.key);

            if (!animation) return;

            // Calculate animation progress (0 to 1)
            const elapsed = currentTime - animation.startTime;
            const progress = Math.min(1.0, elapsed / duration);

            // Update animation properties
            const opacity = 1.0 - progress * 0.7;  // Fade to 30%
            const scale = 1.0 - progress * 0.2;    // Shrink to 80%
            const offsetY = -progress * 20;        // Move up 20px

            // Apply transformations
            this.ctx.save();
            this.ctx.translate(centerX, baseY + offsetY);
            this.ctx.scale(scale, scale);
            this.ctx.globalAlpha = opacity;

            // Set color based on judgment
            this.ctx.fillStyle = this.config.getJudgmentColor(lane.hitText);

            // Draw with shadow
            this.ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
            this.ctx.shadowBlur = 4;
            this.ctx.shadowOffsetX = 2;
            this.ctx.shadowOffsetY = 2;

            this.ctx.fillText(lane.hitText, 0, 0);

            // Reset
            this.ctx.shadowBlur = 0;
            this.ctx.shadowOffsetX = 0;
            this.ctx.shadowOffsetY = 0;
            this.ctx.restore();
        });

        this.ctx.textAlign = 'left';
        this.ctx.globalAlpha = 1.0;
    }

    /**
     * Draw timing lines (visual rhythm guides)
     * @param {Array} timingLines - Array of timing line objects
     * @param {TimingSystem} timingSystem - Timing system for calculating positions
     * @param {number} currentTime - Current audio time
     * @param {number} laneStartX - X position where lanes start
     */
    drawTimingLines(timingLines, timingSystem, currentTime, laneStartX) {
        this.ctx.strokeStyle = this.config.COLORS.TIMING_LINE;
        this.ctx.lineWidth = 2;

        const laneWidth = this.config.LANES.WIDTH;
        const laneCount = this.config.LANES.COUNT;
        const totalLaneWidth = laneWidth * laneCount;

        timingLines.forEach(line => {
            if (!line.active) return;

            const y = timingSystem.calculateTimingLinePosition(line.hitTime, currentTime);

            // Only draw if visible
            if (y >= this.config.NOTE.SPAWN_Y && y <= this.config.CANVAS.HEIGHT) {
                this.ctx.beginPath();
                this.ctx.moveTo(laneStartX, y);
                this.ctx.lineTo(laneStartX + totalLaneWidth, y);
                this.ctx.stroke();
            }
        });
    }

    /**
     * Draw centered text
     * @param {string} text - Text to draw
     * @param {number} y - Y position
     * @param {string} fontSize - Font size (e.g., '32px')
     * @param {string} color - Text color
     */
    drawCenteredText(text, y, fontSize = '20px', color = 'white') {
        this.ctx.font = `${fontSize} nunito`;
        this.ctx.fillStyle = color;
        this.ctx.textAlign = 'center';
        this.ctx.fillText(text, this.config.CANVAS.WIDTH / 2, y);
        this.ctx.textAlign = 'left';
    }

    /**
     * Draw the score at the top center
     * @param {number} score - Current score
     */
    drawScore(score) {
        this.drawCenteredText(`${score}`, 60, '32px');
    }

    /**
     * Draw the combo counter
     * @param {number} combo - Current combo
     */
    drawCombo(combo) {
        if (combo > 0) {
            this.drawCenteredText(combo.toString(), 400, '40px');
        }
    }

    /**
     * Draw accuracy percentage
     * @param {number} accuracy - Accuracy percentage (0-100)
     */
    drawAccuracy(accuracy) {
        this.ctx.textAlign = 'right';
        this.ctx.font = '24px nunito';

        // Color based on accuracy
        if (accuracy >= 95) {
            this.ctx.fillStyle = '#90EE90';  // Pastel green
        } else if (accuracy >= 85) {
            this.ctx.fillStyle = '#FFD700';  // Gold
        } else if (accuracy >= 70) {
            this.ctx.fillStyle = '#FFB6C1';  // Light pink
        } else {
            this.ctx.fillStyle = '#FF9B9B';  // Pastel coral/red
        }

        const formattedAccuracy = accuracy.toFixed(2);
        this.ctx.fillText(`${formattedAccuracy}%`, this.config.CANVAS.WIDTH - 20, 60);
        this.ctx.textAlign = 'left';
    }

    /**
     * Draw FPS counter
     * @param {number} fps - Current FPS
     */
    drawFPS(fps) {
        this.ctx.font = '16px nunito';
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        this.ctx.textAlign = 'right';
        this.ctx.fillText(`${fps} FPS`, this.config.CANVAS.WIDTH - 80, 90);
        this.ctx.textAlign = 'left';
    }

    /**
     * Draw key hints below hit zones
     * @param {Array} lanes - Array of lane objects
     */
    drawKeyHints(lanes) {
        this.ctx.font = '20px nunito';
        this.ctx.fillStyle = 'white';
        this.ctx.textAlign = 'center';

        const visualY = this.config.NOTE.VISUAL_HIT_ZONE_Y;
        const laneWidth = this.config.LANES.WIDTH;

        lanes.forEach(lane => {
            const centerX = lane.x + (laneWidth / 2);
            this.ctx.fillText(lane.key.toUpperCase(), centerX, visualY + 80);
        });

        this.ctx.textAlign = 'left';
    }

    /**
     * Draw restart progress bar
     * @param {number} progress - Progress from 0 to 1
     */
    drawRestartProgress(progress) {
        const barWidth = 200;
        const barHeight = 10;
        const x = (this.config.CANVAS.WIDTH - barWidth) / 2;
        const y = 80;

        // Background
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.fillRect(x, y, barWidth, barHeight);

        // Progress
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        this.ctx.fillRect(x, y, barWidth * progress, barHeight);

        // Text
        if (progress < 1) {
            this.ctx.fillStyle = 'white';
            this.ctx.font = '14px nunito';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('Hold R to restart', this.config.CANVAS.WIDTH / 2, y + 30);
            this.ctx.textAlign = 'left';
        }
    }

    /**
     * Draw song timer
     * @param {number} timeRemaining - Time remaining in seconds
     */
    drawTimer(timeRemaining) {
        if (timeRemaining <= 0) return;

        const minutes = Math.floor(timeRemaining / 60);
        const seconds = Math.floor(timeRemaining % 60);
        const timeText = `${minutes}:${seconds.toString().padStart(2, '0')}`;

        this.ctx.font = '24px nunito';
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        this.ctx.textAlign = 'right';
        this.ctx.fillText(timeText, this.config.CANVAS.WIDTH - 20, this.config.CANVAS.HEIGHT - 20);
        this.ctx.textAlign = 'left';
    }

    /**
     * Draw hit error meter (timing bar)
     * Shows timing accuracy for recent hits
     * @param {Array} hitMarkers - Array of hit timing markers {offset: ms, timestamp: ms, judgment: string}
     * @param {Object} timingWindows - Current timing windows from timing system
     */
    drawHitErrorMeter(hitMarkers, timingWindows) {
        const config = this.config.VISUAL.HIT_ERROR_METER;
        if (!config.ENABLED) return;

        const centerX = this.config.CANVAS.WIDTH / 2;
        const y = this.config.CANVAS.HEIGHT - config.Y_POSITION;
        const width = config.WIDTH;
        const height = config.HEIGHT;

        // Draw background bar
        this.ctx.fillStyle = 'rgba(40, 40, 40, 0.8)';
        this.ctx.fillRect(centerX - width/2, y - height/2, width, height);

        // Draw border
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(centerX - width/2, y - height/2, width, height);

        // Draw timing zones if enabled
        if (config.SHOW_TIMING_ZONES && timingWindows) {
            this.drawTimingZones(centerX, y, width, height, timingWindows, config);
        }

        // Draw center line (perfect timing)
        if (config.SHOW_CENTER_LINE) {
            this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.moveTo(centerX, y - height/2);
            this.ctx.lineTo(centerX, y + height/2);
            this.ctx.stroke();
        }

        // Draw hit markers
        const currentTime = performance.now();
        hitMarkers.forEach(marker => {
            const age = currentTime - marker.timestamp;
            if (age > config.MARKER_FADE_TIME) return;

            // Calculate opacity based on age
            const opacity = 1 - (age / config.MARKER_FADE_TIME);

            // Calculate X position based on offset
            const normalizedOffset = marker.offset / config.MAX_OFFSET_DISPLAY;
            const clampedOffset = Math.max(-1, Math.min(1, normalizedOffset));
            const markerX = centerX + (clampedOffset * width / 2);

            // Draw marker based on judgment
            const color = this.getMarkerColor(marker.judgment, opacity);
            this.ctx.fillStyle = color;

            // Draw as small circle
            this.ctx.beginPath();
            this.ctx.arc(markerX, y, 3, 0, Math.PI * 2);
            this.ctx.fill();

            // Add outline for visibility
            this.ctx.strokeStyle = `rgba(255, 255, 255, ${opacity * 0.5})`;
            this.ctx.lineWidth = 1;
            this.ctx.stroke();
        });

        // Draw labels
        this.ctx.font = '12px nunito';
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        this.ctx.textAlign = 'left';
        this.ctx.fillText('Early', centerX - width/2 - 40, y + 5);
        this.ctx.textAlign = 'right';
        this.ctx.fillText('Late', centerX + width/2 + 40, y + 5);
        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        this.ctx.fillText('Timing', centerX, y - height/2 - 10);
    }

    /**
     * Draw timing zones on hit error meter
     * @param {number} centerX - Center X position
     * @param {number} y - Y position
     * @param {number} width - Bar width
     * @param {number} height - Bar height
     * @param {Object} timingWindows - Timing windows
     * @param {Object} config - Hit error meter config
     */
    drawTimingZones(centerX, y, width, height, timingWindows, config) {
        const perfectWidth = (timingWindows.PERFECT / config.MAX_OFFSET_DISPLAY) * width / 2;
        const goodWidth = (timingWindows.GOOD / config.MAX_OFFSET_DISPLAY) * width / 2;
        const badWidth = (timingWindows.BAD / config.MAX_OFFSET_DISPLAY) * width / 2;

        // Draw BAD zone (outer)
        this.ctx.fillStyle = 'rgba(255, 102, 102, 0.15)';
        this.ctx.fillRect(centerX - badWidth, y - height/2, badWidth * 2, height);

        // Draw GOOD zone
        this.ctx.fillStyle = 'rgba(255, 255, 0, 0.15)';
        this.ctx.fillRect(centerX - goodWidth, y - height/2, goodWidth * 2, height);

        // Draw PERFECT zone (center)
        this.ctx.fillStyle = 'rgba(0, 255, 0, 0.15)';
        this.ctx.fillRect(centerX - perfectWidth, y - height/2, perfectWidth * 2, height);
    }

    /**
     * Get marker color based on judgment
     * @param {string} judgment - Hit judgment
     * @param {number} opacity - Opacity (0-1)
     * @returns {string} RGBA color string
     */
    getMarkerColor(judgment, opacity) {
        const alpha = Math.max(0, Math.min(1, opacity));
        switch (judgment) {
            case 'PERFECT':
                return `rgba(0, 255, 0, ${alpha})`;
            case 'GOOD':
                return `rgba(255, 255, 0, ${alpha})`;
            case 'BAD':
                return `rgba(255, 102, 102, ${alpha})`;
            default:
                return `rgba(255, 255, 255, ${alpha})`;
        }
    }

    /**
     * Draw debug information (for development)
     * @param {Object} debugInfo - Object containing debug data
     */
    drawDebugInfo(debugInfo) {
        // Draw background
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        this.ctx.fillRect(5, 300, 300, 200);

        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        this.ctx.font = '14px nunito';
        this.ctx.textAlign = 'left';

        const debugLines = [
            `Game Time: ${debugInfo.gameTime || 0}ms`,
            `FPS: ${debugInfo.fps?.toFixed(1) || 0}`,
            `Auto-Play: ${debugInfo.autoPlay ? 'ON' : 'OFF'}`,
            `Total Notes: ${debugInfo.totalNotes || 0}`,
            `Score: ${debugInfo.score || 0}`,
            `Combo: ${debugInfo.combo || 0}`,
            `Accuracy: ${debugInfo.accuracy?.toFixed(2) || 0}%`
        ];

        debugLines.forEach((text, index) => {
            this.ctx.fillText(text, 10, 320 + (index * 18));
        });
    }
}
