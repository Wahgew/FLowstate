/**
 * GameManager.js - Refactored for Phase 1: Time-Based Timing System
 *
 * KEY CHANGES:
 * - Uses TimingSystem for all timing calculations (frame-rate independent)
 * - Uses NoteRenderer for all drawing (separated concerns)
 * - Uses GameConfig for all constants (no magic numbers)
 * - Notes position calculated from time, not updated per frame
 * - Simplified game loop (no fixed timestep accumulator)
 *
 * This version fixes hit detection issues on high refresh rate monitors (144Hz+)
 */

class GameManager {
    constructor(songInfo = null, playerData = null) {
        // Core data
        this.playerData = playerData;
        this.songData = songInfo?.data || null;
        this.songId = songInfo?.id || null;

        // Audio setup
        this.songFile = this.songData?.songPath;
        this.music = new Audio(this.songFile);
        this.music.loop = false;

        // Configuration
        this.config = GameConfig;

        // Canvas and rendering
        this.canvas = document.getElementById('gameWorld');
        this.ctx = this.canvas.getContext('2d');

        // Use global viewport manager (initialized in Main.js)
        this.viewportManager = window.viewportManager;

        // Initialize timing system with audio element
        this.timingSystem = new TimingSystem(this.music, this.config);

        // Initialize renderer
        this.renderer = new NoteRenderer(this.ctx, this.config);

        // Game state
        this.isRunning = false;
        this.gameStarted = false;
        this.showingEndScreen = false;
        this.startTime = 0;
        this.currentTime = 0;

        // Stats tracking
        this.stats = {
            perfectCount: 0,
            goodCount: 0,
            badCount: 0,
            missCount: 0,
            maxCombo: 0,
            totalNotes: 0
        };

        // Score and combo
        this.score = 0;
        this.currentCombo = 0;
        this.liveAccuracy = 0.00;

        // Lanes
        this.lanes = [];
        this.laneStartX = 0;
        this.keyBindings = {
            lane1: 's',
            lane2: 'd',
            lane3: 'k',
            lane4: 'l'
        };

        // Notes management
        this.pendingNotes = [];  // Notes waiting to spawn
        this.noteCount = 0;

        // Timing lines (visual rhythm guides)
        this.timingLines = [];
        this.showTimingLines = true;
        this.timingLineSpacing = this.config.VISUAL.TIMING_LINE_SPACING;

        // Timer display
        this.songLength = 0;
        this.timeRemaining = 0;

        // Input tracking
        this.pressedKeys = new Set();

        // Hit text management
        this.hitTextDuration = this.config.VISUAL.HIT_TEXT_DURATION;
        this.hitTextTimers = new Map();
        this.hitTextAnimations = new Map();

        // Hit error meter (timing bar)
        this.hitMarkers = [];  // Array of {offset: ms, timestamp: ms, judgment: string}

        // FPS tracking
        this.lastFrameTime = 0;
        this.frameDeltas = [];
        this.currentFPS = 60;
        this.fpsUpdateInterval = this.config.VISUAL.FPS_UPDATE_INTERVAL;
        this.lastFpsUpdate = 0;
        this.frameCount = 0;
        this.currentFps = 0;
        this.showFps = false;

        // Audio management
        this.hitSounds = new Map();
        this.hitSoundVolume = this.config.AUDIO.DEFAULT_HIT_SOUND_VOLUME;
        this.songVolume = this.config.AUDIO.DEFAULT_SONG_VOLUME;
        this.missSoundVolume = this.config.AUDIO.DEFAULT_MISS_SOUND_VOLUME;
        this.missSound = new Audio('./effects/miss.mp3');

        // Set initial song volume
        if (this.music) {
            this.music.volume = this.songVolume;
        }

        // Initialize hit sounds
        this.initializeHitSounds();

        // Restart tracking
        this.rKeyPressTime = 0;
        this.isRKeyPressed = false;
        this.restartHoldDuration = this.config.INPUT.RESTART_HOLD_DURATION;

        // Cleanup tracking
        this.lastCleanupTime = 0;
        this.cleanupThreshold = this.config.PERFORMANCE.CLEANUP_INTERVAL;

        // Debug and auto-play
        this.debugMode = false;
        this.autoPlay = false;
        this.devModeEnabled = false;
        this.devModeSequence = ['`', 'y', 'u', 'f', 'i'];
        this.currentSequenceIndex = 0;

        // Auto-play data
        this.allNoteTimings = [];
        this.autoPlayNextNoteIndex = 0;
        this.autoPlayHitPositions = [];
        this.lastHitPosition = null;

        // Preload timing data for auto-play
        if (this.songData) {
            this.preloadTimingData();
        }

        // Event listeners
        this.keydownListener = null;
        this.keyupListener = null;
        this.startClickListener = null;
        this.startKeyListener = null;
        this.endScreenKeyListener = null;
        this.endScreenClickListener = null;
        this.devModeListener = null;

        // Callback for returning to song select
        this.onSongSelect = null;

        // End screen UI
        this.endScreenUI = new EndScreenUI(this.canvas, this.ctx);

        // Initialize
        this.setupDevModeToggle();
        this.initializeStartMenu();
        this.initializeEventListeners();
    }

    /**
     * Initialize hit sounds for each lane
     */
    initializeHitSounds() {
        const keys = this.config.LANES.DEFAULT_KEYS;
        keys.forEach(key => {
            const audio = new Audio('./effects/hitsound.wav');
            audio.volume = this.hitSoundVolume;
            this.hitSounds.set(key, audio);
        });
    }

    /**
     * Initialize the game (called when song starts)
     */
    initialize() {
        // Calculate lane positions
        const totalLaneWidth = this.config.LANES.WIDTH * this.config.LANES.COUNT;
        const offsetX = (this.config.CANVAS.WIDTH - totalLaneWidth) / 2;
        this.laneStartX = offsetX;

        // Reset state
        this.autoPlayNextNoteIndex = 0;
        this.pendingNotes = [];
        this.lanes = [];

        // Get custom key bindings
        const laneKeys = [
            this.keyBindings.lane1,
            this.keyBindings.lane2,
            this.keyBindings.lane3,
            this.keyBindings.lane4
        ];

        // Initialize lanes
        this.songData.sheet.forEach((laneData, index) => {
            const lane = {
                x: offsetX + (index * this.config.LANES.WIDTH),
                y: 0,
                key: laneKeys[index],
                hitText: '',
                notes: []
            };
            this.lanes.push(lane);

            // Add notes to pending notes array (will spawn based on time)
            laneData.notes.forEach(noteData => {
                const note = {
                    hitTime: noteData.hitTime,  // in seconds
                    spawned: false,
                    lane: lane
                };
                this.pendingNotes.push(note);
                this.noteCount++;
            });
        });

        // Initialize timing lines
        this.initializeTimingLines();

        // Start game loop
        this.isRunning = true;
        this.lastFrameTime = performance.now();
        this.gameLoop(this.lastFrameTime);
    }

    /**
     * Initialize timing lines for visual rhythm guide
     */
    initializeTimingLines() {
        if (!this.music || !this.showTimingLines) return;

        this.timingLines = [];
        this.songLength = this.music.duration;
        this.timeRemaining = this.songLength;

        if (this.songLength <= 0) return;

        const lineCount = Math.floor(this.songLength / this.timingLineSpacing);

        for (let i = 0; i < lineCount; i++) {
            const hitTime = i * this.timingLineSpacing;
            this.timingLines.push({
                hitTime: hitTime,
                active: true
            });
        }
    }

    /**
     * Handle font loading and start menu initialization
     */
    async initializeStartMenu() {
        try {
            await document.fonts.load('20px Nunito');
            this.drawStartMenu();
        } catch (error) {
            console.error('Error loading font:', error);
            this.drawStartMenu();
        }
    }

    /**
     * Initialize all event listeners
     */
    initializeEventListeners() {
        // Remove existing listeners
        this.removeAllListeners();

        // Start screen listeners
        this.startClickListener = () => {
            if (!this.gameStarted) {
                this.startGame();
                this.canvas.removeEventListener('click', this.startClickListener);
                document.removeEventListener('keydown', this.startKeyListener);
            }
        };
        this.canvas.addEventListener('click', this.startClickListener);

        this.startKeyListener = (event) => {
            if ((event.key === ' ' || event.key === 'Enter') && !this.gameStarted) {
                this.startGame();
                this.canvas.removeEventListener('click', this.startClickListener);
                document.removeEventListener('keydown', this.startKeyListener);
            }
        };
        document.addEventListener('keydown', this.startKeyListener);

        // Gameplay listeners
        this.keydownListener = (event) => {
            if (this.showingEndScreen) return;

            // F2 for debug mode toggle
            if (event.key === 'F2') {
                if (!this.gameStarted) {
                    this.toggleDebugMode();
                }
                return;
            }

            // Gameplay keys (only if not in auto-play)
            if (!this.autoPlay) {
                const pressedLane = this.lanes.find(lane => lane.key === event.key);
                if (pressedLane && !this.pressedKeys.has(event.key)) {
                    this.pressedKeys.add(event.key);
                    this.playHitSound(event.key);
                    this.handleNoteHit(pressedLane);
                }
            }

            // R key for restart
            if (event.key.toLowerCase() === 'r' && !this.isRKeyPressed) {
                this.isRKeyPressed = true;
                this.rKeyPressTime = performance.now();
            }

            // ESC key to return to menu
            if (event.key === 'Escape') {
                this.handleReturnToMenu();
            }
        };

        this.keyupListener = (event) => {
            if (this.showingEndScreen) return;

            const pressedLane = this.lanes.find(lane => lane.key === event.key);
            if (pressedLane) {
                this.pressedKeys.delete(event.key);
            }

            // R key release
            if (event.key.toLowerCase() === 'r') {
                const holdDuration = performance.now() - this.rKeyPressTime;
                if (this.isRKeyPressed && holdDuration >= this.restartHoldDuration) {
                    this.handleRestart();
                }
                this.isRKeyPressed = false;
                this.rKeyPressTime = 0;
            }
        };

        document.addEventListener('keydown', this.keydownListener);
        document.addEventListener('keyup', this.keyupListener);
    }

    /**
     * Remove all event listeners
     */
    removeAllListeners() {
        if (this.keydownListener) {
            document.removeEventListener('keydown', this.keydownListener);
            this.keydownListener = null;
        }
        if (this.keyupListener) {
            document.removeEventListener('keyup', this.keyupListener);
            this.keyupListener = null;
        }
        if (this.startClickListener) {
            this.canvas.removeEventListener('click', this.startClickListener);
            this.startClickListener = null;
        }
        if (this.startKeyListener) {
            document.removeEventListener('keydown', this.startKeyListener);
            this.startKeyListener = null;
        }
        if (this.endScreenKeyListener) {
            document.removeEventListener('keydown', this.endScreenKeyListener);
            this.endScreenKeyListener = null;
        }
        if (this.endScreenClickListener) {
            this.canvas.removeEventListener('click', this.endScreenClickListener);
            this.endScreenClickListener = null;
        }
    }

    /**
     * Preload timing data for auto-play
     */
    preloadTimingData() {
        this.allNoteTimings = [];

        this.songData.sheet.forEach((laneData, laneIndex) => {
            laneData.notes.forEach(note => {
                this.allNoteTimings.push({
                    time: note.hitTime,  // in seconds
                    laneIndex: laneIndex
                });
            });
        });

        this.allNoteTimings.sort((a, b) => a.time - b.time);
    }

    /**
     * Toggle debug/auto-play mode
     */
    toggleDebugMode() {
        if (this.gameStarted) return;

        this.debugMode = !this.debugMode;
        this.autoPlay = this.debugMode;
        this.drawStartMenu();
    }

    /**
     * Toggle FPS display
     */
    toggleFpsDisplay() {
        this.showFps = !this.showFps;
        return this.showFps;
    }

    /**
     * Setup developer mode toggle (secret key sequence)
     */
    setupDevModeToggle() {
        this.devModeListener = (e) => {
            if (this.gameStarted) return;

            const key = e.key.toLowerCase();

            if (key === this.devModeSequence[this.currentSequenceIndex]) {
                this.currentSequenceIndex++;

                if (this.currentSequenceIndex === this.devModeSequence.length) {
                    this.devModeEnabled = !this.devModeEnabled;
                    this.currentSequenceIndex = 0;

                    if (!this.gameStarted) {
                        this.drawStartMenu();
                    }
                }
            } else {
                this.currentSequenceIndex = 0;
            }
        };

        document.addEventListener('keypress', this.devModeListener);
    }

    /**
     * Handle note hit from key press
     */
    handleNoteHit(lane) {
        if (!lane.notes.length) return;

        // Use timing system to calculate accuracy
        const note = lane.notes[0];  // Get first note (should be closest)
        const result = this.timingSystem.calculateHitAccuracy(note, this.currentTime);

        // Only process valid hits
        if (result.judgment !== 'MISS') {
            this.showHitText(lane, result.judgment, result.color);
            this.score += result.score;
            this.currentCombo++;

            // Update stats
            if (result.judgment === 'PERFECT') this.stats.perfectCount++;
            else if (result.judgment === 'GOOD') this.stats.goodCount++;
            else if (result.judgment === 'BAD') this.stats.badCount++;

            // Record timing offset for hit error meter
            // Negative = early, positive = late
            const offset = (this.currentTime - note.hitTime) * 1000;  // Convert to ms
            this.addHitMarker(offset, result.judgment);

            // Update max combo and accuracy
            this.stats.maxCombo = Math.max(this.stats.maxCombo, this.currentCombo);
            this.updateLiveAccuracy();

            // Remove the note
            lane.notes.shift();
        }
    }

    /**
     * Add a hit marker to the timing bar
     * @param {number} offset - Timing offset in ms (negative = early, positive = late)
     * @param {string} judgment - Hit judgment (PERFECT, GOOD, BAD)
     */
    addHitMarker(offset, judgment) {
        const config = this.config.VISUAL.HIT_ERROR_METER;
        if (!config.ENABLED) return;

        this.hitMarkers.push({
            offset: offset,
            timestamp: performance.now(),
            judgment: judgment
        });

        // Limit number of markers
        if (this.hitMarkers.length > config.MAX_MARKERS) {
            this.hitMarkers.shift();
        }
    }

    /**
     * Show hit judgment text with animation
     */
    showHitText(lane, text, color) {
        lane.hitText = text;
        lane.hitTextColor = color;

        // Clear existing timer
        if (this.hitTextTimers.has(lane.key)) {
            clearTimeout(this.hitTextTimers.get(lane.key));
            this.hitTextTimers.delete(lane.key);
        }

        // Initialize animation
        this.hitTextAnimations.set(lane.key, {
            startTime: performance.now(),
            opacity: 1.0,
            scale: 1.0,
            offsetY: 0
        });

        // Create timer to clear text
        const timer = setTimeout(() => {
            lane.hitText = '';
            lane.hitTextColor = '';
            this.hitTextAnimations.delete(lane.key);
            this.hitTextTimers.delete(lane.key);
        }, this.hitTextDuration);

        this.hitTextTimers.set(lane.key, timer);
    }

    /**
     * Update live accuracy calculation
     */
    updateLiveAccuracy() {
        const totalNotes = this.stats.perfectCount + this.stats.goodCount +
                          this.stats.badCount + this.stats.missCount;
        const totalPoints = this.stats.perfectCount * 300 +
                           this.stats.goodCount * 150 +
                           this.stats.badCount * 50;
        const maxPossiblePoints = totalNotes * 300;

        if (maxPossiblePoints > 0) {
            this.liveAccuracy = (totalPoints / maxPossiblePoints) * 100;
        } else {
            this.liveAccuracy = 0.00;
        }
    }

    /**
     * Main update loop (time-based logic)
     */
    update() {
        // Update current time from audio
        this.currentTime = this.timingSystem.getCurrentTime();

        // Spawn notes based on time
        for (let i = this.pendingNotes.length - 1; i >= 0; i--) {
            const note = this.pendingNotes[i];

            if (!note.spawned && this.timingSystem.shouldSpawnNote(note.hitTime, this.currentTime)) {
                note.spawned = true;
                note.lane.notes.push(note);
                this.pendingNotes.splice(i, 1);
            }
        }

        // Check for missed notes
        this.lanes.forEach(lane => {
            for (let i = lane.notes.length - 1; i >= 0; i--) {
                const note = lane.notes[i];

                if (this.timingSystem.isNoteMissed(note, this.currentTime)) {
                    this.showHitText(lane, 'MISS', this.config.COLORS.MISS);
                    this.currentCombo = 0;
                    this.stats.missCount++;
                    lane.notes.splice(i, 1);
                    this.playMissSound();
                    this.updateLiveAccuracy();
                }
            }
        });

        // Update time remaining
        if (this.music && this.music.duration > 0) {
            this.timeRemaining = Math.max(0, this.music.duration - this.currentTime);
        }

        // Update timing lines (mark inactive if off screen)
        if (this.showTimingLines) {
            this.timingLines.forEach(line => {
                if (line.active) {
                    const y = this.timingSystem.calculateTimingLinePosition(line.hitTime, this.currentTime);
                    if (y > this.config.NOTE.HIT_ZONE_Y + 100) {
                        line.active = false;
                    }
                }
            });
        }

        // Auto-play handling
        if (this.autoPlay) {
            this.handleAutoPlay();
        }

        // Cleanup resources periodically
        this.cleanupResources();
    }

    /**
     * Handle auto-play logic
     */
    handleAutoPlay() {
        while (this.autoPlayNextNoteIndex < this.allNoteTimings.length) {
            const nextNote = this.allNoteTimings[this.autoPlayNextNoteIndex];
            const lane = this.lanes[nextNote.laneIndex];

            if (!lane || lane.notes.length === 0) {
                if (this.currentTime > (nextNote.time + 1)) {
                    this.autoPlayNextNoteIndex++;
                }
                break;
            }

            const noteToHit = lane.notes[0];
            const timeDiff = Math.abs(this.currentTime - nextNote.time);

            if (timeDiff <= 0.020) {  // 20ms window
                this.lastHitPosition = this.timingSystem.calculateNotePosition(noteToHit, this.currentTime);
                this.autoPlayHitPositions.push(this.lastHitPosition);
                this.handleNoteHit(lane);
                this.autoPlayNextNoteIndex++;
            } else if (this.currentTime < nextNote.time) {
                break;
            } else if (timeDiff > 0.1) {
                this.autoPlayNextNoteIndex++;
            }
        }
    }

    /**
     * Main draw loop (rendering)
     */
    draw() {
        if (this.showingEndScreen) {
            this.drawEndScreen();
            return;
        }

        // Clear canvas
        this.renderer.clear();

        // Draw timing lines
        if (this.showTimingLines) {
            this.renderer.drawTimingLines(
                this.timingLines,
                this.timingSystem,
                this.currentTime,
                this.laneStartX
            );
        }

        // Draw game elements
        this.renderer.drawLaneSeparators(this.laneStartX);
        this.renderer.drawHitZones(this.lanes, this.pressedKeys);

        // Draw debug info if enabled
        if (this.debugMode && this.devModeEnabled) {
            this.drawDebugInfo();
        }

        // Draw notes (time-based positioning)
        this.renderer.drawAllNotes(this.lanes, this.timingSystem, this.currentTime);

        // Draw hit text
        this.renderer.drawHitText(this.lanes, this.hitTextAnimations, performance.now());

        // Draw UI elements
        this.renderer.drawScore(this.score);
        this.renderer.drawCombo(this.currentCombo);
        this.renderer.drawAccuracy(this.liveAccuracy);
        this.renderer.drawKeyHints(this.lanes);
        this.renderer.drawTimer(this.timeRemaining);

        // Draw hit error meter (timing bar)
        this.renderer.drawHitErrorMeter(this.hitMarkers, this.timingSystem.timingWindows);

        // Draw FPS if enabled
        if (this.showFps) {
            const currentTime = performance.now();
            this.frameCount++;

            if (currentTime - this.lastFpsUpdate >= this.fpsUpdateInterval) {
                this.currentFps = Math.round((this.frameCount * 1000) / (currentTime - this.lastFpsUpdate));
                this.frameCount = 0;
                this.lastFpsUpdate = currentTime;
            }

            this.renderer.drawFPS(this.currentFps);
        }

        // Draw restart progress if R is being held
        if (this.isRKeyPressed && this.rKeyPressTime > 0) {
            const currentTime = performance.now();
            const holdDuration = currentTime - this.rKeyPressTime;
            const progress = Math.min(holdDuration / this.restartHoldDuration, 1);
            this.renderer.drawRestartProgress(progress);
        }
    }

    /**
     * Draw debug information
     */
    drawDebugInfo() {
        const avgYPosition = this.autoPlayHitPositions.length > 0
            ? this.autoPlayHitPositions.reduce((a, b) => a + b, 0) / this.autoPlayHitPositions.length
            : this.config.NOTE.VISUAL_HIT_ZONE_Y;

        const debugInfo = {
            gameTime: this.currentTime * 1000,
            fps: this.currentFPS,
            autoPlay: this.autoPlay,
            totalNotes: this.allNoteTimings.length,
            score: this.score,
            combo: this.currentCombo,
            accuracy: this.liveAccuracy
        };

        this.renderer.drawDebugInfo(debugInfo);

        // Draw hit zone lines
        this.ctx.strokeStyle = 'rgba(0, 255, 0, 0.5)';
        this.ctx.setLineDash([5, 5]);
        this.ctx.beginPath();
        this.ctx.moveTo(0, this.config.NOTE.VISUAL_HIT_ZONE_Y);
        this.ctx.lineTo(this.config.CANVAS.WIDTH, this.config.NOTE.VISUAL_HIT_ZONE_Y);
        this.ctx.stroke();

        this.ctx.strokeStyle = 'rgba(255, 0, 0, 0.3)';
        this.ctx.beginPath();
        this.ctx.moveTo(0, this.config.NOTE.HIT_ZONE_Y);
        this.ctx.lineTo(this.config.CANVAS.WIDTH, this.config.NOTE.HIT_ZONE_Y);
        this.ctx.stroke();

        this.ctx.setLineDash([]);
    }

    /**
     * Main game loop
     */
    gameLoop(timestamp) {
        if (!this.isRunning) return;

        // Calculate frame delta
        const frameTime = timestamp - this.lastFrameTime;
        this.lastFrameTime = timestamp;

        // Track FPS
        this.frameDeltas.push(frameTime);
        if (this.frameDeltas.length > 60) {
            this.frameDeltas.shift();
        }
        this.currentFPS = 1000 / (this.frameDeltas.reduce((a, b) => a + b, 0) / this.frameDeltas.length);

        // Update game logic
        this.update();

        // Check for song end
        const songEnded = this.music.ended || (this.music.currentTime >= this.music.duration - 0.1);
        const noMoreNotes = this.lanes.every(lane => lane.notes.length === 0);
        const allNotesSpawned = this.pendingNotes.length === 0;

        if (songEnded && noMoreNotes && allNotesSpawned) {
            this.isRunning = false;
            this.showEndScreen();
            return;
        }

        // Render at display refresh rate
        this.draw();

        requestAnimationFrame((t) => this.gameLoop(t));
    }

    /**
     * Draw start menu
     */
    drawStartMenu() {
        this.canvas.style.cursor = 'pointer';
        this.ctx.fillStyle = 'black';
        this.ctx.fillRect(0, 0, this.config.CANVAS.WIDTH, this.config.CANVAS.HEIGHT);

        const centerX = this.config.CANVAS.WIDTH / 2;
        const centerY = this.config.CANVAS.HEIGHT / 2;

        // Song title
        if (this.songData && this.songData.title) {
            this.ctx.textAlign = 'center';
            this.ctx.font = 'bold 48px nunito';
            this.ctx.fillStyle = 'white';
            this.ctx.fillText(this.songData.title, centerX, centerY - 80);
        }

        // Start button
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        this.ctx.beginPath();
        this.ctx.roundRect(centerX - 150, centerY - 40, 300, 80, 10);
        this.ctx.fill();

        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.roundRect(centerX - 150, centerY - 40, 300, 80, 10);
        this.ctx.stroke();

        this.ctx.font = 'bold 40px nunito';
        this.ctx.fillStyle = 'white';
        this.ctx.fillText('START', centerX, centerY + 15);

        // Auto-play indicator
        if (this.autoPlay) {
            this.ctx.font = '24px nunito';
            this.ctx.fillStyle = '#ff9b9b';
            this.ctx.fillText('Auto-Play Mode Enabled', centerX, centerY + 70);
            this.ctx.font = '16px nunito';
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
            this.ctx.fillText('Scores in this mode will not be saved', centerX, centerY + 100);
        }

        // Instructions
        this.ctx.font = '16px nunito';
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        this.ctx.fillText('Press F2 to toggle Auto-Play', centerX, centerY + 160);
        this.ctx.fillText('Press SPACE or Click to start', centerX, centerY + 190);

        // Dev mode indicator
        if (this.debugMode && this.devModeEnabled) {
            this.ctx.font = '14px nunito';
            this.ctx.fillStyle = 'rgba(0, 255, 0, 0.5)';
            this.ctx.fillText('Developer Mode: Scores will be saved', centerX, this.config.CANVAS.HEIGHT - 20);
        }
    }

    /**
     * Start the game
     */
    startGame() {
        if (!this.songData) {
            console.error('No song data available');
            return;
        }

        this.gameStarted = true;
        this.canvas.style.cursor = 'default';

        // Initialize song length
        this.music.addEventListener('loadedmetadata', () => {
            this.songLength = this.music.duration;
            this.timeRemaining = this.songLength;
            this.initializeTimingLines();
        });

        this.music.play().then(() => {
            this.startTime = performance.now();
            this.initialize();
        }).catch((error) => {
            console.error('Error playing music:', error);
        });
    }

    /**
     * Show end screen
     */
    async showEndScreen() {
        if (this.showingEndScreen) return;

        this.showingEndScreen = true;

        // Clear hit text
        this.lanes.forEach(lane => {
            lane.hitText = '';
            lane.hitTextColor = '';
        });

        this.hitTextTimers.forEach((timer) => clearTimeout(timer));
        this.hitTextTimers.clear();

        // Remove gameplay listeners
        this.removeAllListeners();

        // Clear pressed keys
        this.pressedKeys.clear();

        // Calculate final stats
        this.stats.totalNotes = this.noteCount;
        const accuracy = (this.stats.perfectCount / this.stats.totalNotes) * 100;
        this.stats.accuracy = accuracy.toFixed(2);
        this.stats.isFullCombo = this.stats.maxCombo === this.stats.totalNotes;

        // Save record
        if (this.playerData && this.songId && (!this.autoPlay || this.devModeEnabled)) {
            try {
                await this.playerData.saveSongRecord(this.songId, {
                    score: this.score,
                    maxCombo: this.stats.maxCombo,
                    accuracy: this.stats.accuracy,
                    perfectCount: this.stats.perfectCount,
                    goodCount: this.stats.goodCount,
                    badCount: this.stats.badCount,
                    missCount: this.stats.missCount,
                    isFullCombo: this.stats.isFullCombo,
                    autoPlayUsed: this.autoPlay
                });
            } catch (error) {
                console.error('Error saving song record:', error);
            }
        }

        // Set up end screen controls
        this.setupEndScreenControls();

        // Show end screen
        this.endScreenUI.show({
            score: this.score,
            maxCombo: this.stats.maxCombo,
            accuracy: this.stats.accuracy,
            perfectCount: this.stats.perfectCount,
            goodCount: this.stats.goodCount,
            badCount: this.stats.badCount,
            missCount: this.stats.missCount,
            isFullCombo: this.stats.isFullCombo,
            autoPlayUsed: this.autoPlay
        });
    }

    /**
     * Draw end screen
     */
    drawEndScreen() {
        const stats = {
            score: this.score,
            maxCombo: this.stats.maxCombo,
            accuracy: this.stats.accuracy,
            perfectCount: this.stats.perfectCount,
            goodCount: this.stats.goodCount,
            badCount: this.stats.badCount,
            missCount: this.stats.missCount,
            isFullCombo: this.stats.isFullCombo
        };

        this.endScreenUI.drawEndScreen(stats);
    }

    /**
     * Setup end screen controls
     */
    setupEndScreenControls() {
        if (this.endScreenKeyListener) {
            document.removeEventListener('keydown', this.endScreenKeyListener);
        }
        if (this.endScreenClickListener) {
            this.canvas.removeEventListener('click', this.endScreenClickListener);
        }

        this.canvas.style.cursor = 'pointer';

        this.endScreenKeyListener = (event) => {
            if (event.key === 'Enter') {
                this.handleEndScreenExit();
            }
        };

        this.endScreenClickListener = () => {
            this.handleEndScreenExit();
        };

        document.addEventListener('keydown', this.endScreenKeyListener);
        this.canvas.addEventListener('click', this.endScreenClickListener);
    }

    /**
     * Handle end screen exit
     */
    handleEndScreenExit() {
        if (this.endScreenKeyListener) {
            document.removeEventListener('keydown', this.endScreenKeyListener);
            this.endScreenKeyListener = null;
        }

        if (this.endScreenClickListener) {
            this.canvas.removeEventListener('click', this.endScreenClickListener);
            this.endScreenClickListener = null;
        }

        if (this.endScreenUI && this.endScreenUI.handleInput({ key: 'Enter' })) {
            if (this.onSongSelect) {
                this.onSongSelect();
            } else {
                this.handleReturnToMenu();
            }
        }
    }

    /**
     * Handle restart - restarts the current song from the beginning
     */
    async handleRestart() {
        // Pause music and reset to beginning
        this.music.pause();
        this.music.currentTime = 0;

        // Clear hit text timers and animations
        this.hitTextTimers.forEach(timer => clearTimeout(timer));
        this.hitTextTimers.clear();
        this.hitTextAnimations.clear();

        // Reset all game state
        this.score = 0;
        this.currentCombo = 0;
        this.liveAccuracy = 0.00;
        this.showingEndScreen = false;
        this.pressedKeys.clear();
        this.lanes = [];
        this.pendingNotes = [];
        this.hitMarkers = [];  // Clear hit error meter
        this.noteCount = 0;

        // Reset stats
        this.stats = {
            perfectCount: 0,
            goodCount: 0,
            badCount: 0,
            missCount: 0,
            maxCombo: 0,
            totalNotes: 0
        };

        // Reset R key state
        this.isRKeyPressed = false;
        this.rKeyPressTime = 0;

        // Reinitialize the game
        this.initialize();

        // Start playing the song again
        this.music.play().catch((error) => {
            console.error('Error playing music after restart:', error);
        });
    }

    /**
     * Handle return to menu - goes back to song selection
     */
    async handleReturnToMenu() {
        this.isRunning = false;
        this.music.pause();
        this.music.currentTime = 0;

        this.removeAllListeners();

        if (this.devModeListener) {
            document.removeEventListener('keypress', this.devModeListener);
        }

        this.canvas.style.cursor = 'default';

        this.hitTextTimers.forEach(timer => clearTimeout(timer));
        this.hitTextTimers.clear();
        this.hitTextAnimations.clear();

        // Reset state
        this.score = 0;
        this.currentCombo = 0;
        this.gameStarted = false;
        this.showingEndScreen = false;
        this.pressedKeys.clear();
        this.lanes = [];
        this.pendingNotes = [];
        this.hitMarkers = [];  // Clear hit error meter

        if (this.debugMode) {
            this.debugMode = false;
            this.autoPlay = false;
        }

        this.ctx.clearRect(0, 0, this.config.CANVAS.WIDTH, this.config.CANVAS.HEIGHT);

        if (this.onSongSelect) {
            this.onSongSelect();
        } else {
            await this.initializeStartMenu();
            this.initializeEventListeners();
        }
    }

    /**
     * Cleanup resources
     */
    cleanupResources() {
        const currentTime = performance.now();

        if (currentTime - this.lastCleanupTime < this.cleanupThreshold) {
            return;
        }

        // Clear auto-play hit positions if too large
        if (this.autoPlayHitPositions.length > this.config.PERFORMANCE.MAX_AUTOPLAY_POSITIONS) {
            this.autoPlayHitPositions = this.autoPlayHitPositions.slice(-50);
        }

        this.lastCleanupTime = currentTime;
    }

    /**
     * Play hit sound
     */
    playHitSound(key) {
        const newSound = new Audio('./effects/hitsound.wav');
        newSound.volume = this.hitSoundVolume;
        newSound.play().catch(error => console.error('Error playing hit sound:', error));
        this.hitSounds.set(key, newSound);
    }

    /**
     * Play miss sound
     */
    playMissSound() {
        let soundVolume = this.missSoundVolume;

        if (window.volumeState && typeof window.volumeState.missSoundVolume === 'number') {
            soundVolume = window.volumeState.missSoundVolume;
        }

        if (soundVolume <= 0.01) return;

        const sound = new Audio('./effects/miss.mp3');
        sound.volume = soundVolume;
        sound.play().catch(error => console.error('Error playing miss sound:', error));
    }

    /**
     * Set hit sound volume
     */
    setHitSoundVolume(volume) {
        this.hitSoundVolume = Math.max(0, Math.min(1, volume));
        this.hitSounds.forEach(sound => {
            sound.volume = this.hitSoundVolume;
        });
    }

    /**
     * Set song volume
     */
    setSongVolume(volume) {
        this.songVolume = Math.max(0, Math.min(1, volume));
        if (this.music) {
            this.music.volume = this.songVolume;
        }
    }

    /**
     * Set miss sound volume
     */
    setMissSoundVolume(volume) {
        this.missSoundVolume = Math.max(0, Math.min(1, volume));
    }

    /**
     * Update key bindings
     */
    updateKeyBindings(newBindings) {
        this.keyBindings = { ...newBindings };

        if (this.lanes && this.lanes.length === 4) {
            this.lanes[0].key = this.keyBindings.lane1;
            this.lanes[1].key = this.keyBindings.lane2;
            this.lanes[2].key = this.keyBindings.lane3;
            this.lanes[3].key = this.keyBindings.lane4;
        }

        // Update hit sounds
        if (this.hitSounds) {
            this.hitSounds.clear();
            const laneKeys = [
                this.keyBindings.lane1,
                this.keyBindings.lane2,
                this.keyBindings.lane3,
                this.keyBindings.lane4
            ];
            laneKeys.forEach(key => {
                const audio = new Audio('./effects/hitsound.wav');
                audio.volume = this.hitSoundVolume;
                this.hitSounds.set(key, audio);
            });
        }
    }
}

// Compatibility: Keep window.onload for backward compatibility
window.onload = function() {
    window.gameManager = new GameManager();
    if (window.settingsUI) {
        const keyBindings = window.settingsUI.getKeyBindings();
        window.gameManager.updateKeyBindings(keyBindings);
    }
};
