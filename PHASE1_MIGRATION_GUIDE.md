# Phase 1: Timing System Migration Guide

## Overview

This guide explains how to integrate the new time-based timing system into GameManager.js. The new system fixes hit detection issues and frame rate independence by using audio time as the source of truth instead of pixel-per-frame updates.

---

## What Changed

### Old System (Frame-Based)
```javascript
// Notes had a position that updated every frame
note.position.y += this.noteSpeed;  // WRONG: FPS dependent

// Speed was calculated assuming 60 FPS
this.noteSpeed = (distance / (approachTime / 1000)) / 60;  // WRONG
```

### New System (Time-Based)
```javascript
// Notes have a hit time, position is calculated
const y = timingSystem.calculateNotePosition(note);  // CORRECT: FPS independent

// No note speed needed - position comes from time
```

---

## Step-by-Step Migration

### Step 1: Initialize New Systems in Constructor

**Location:** GameManager.js constructor (around line 1-200)

**Remove These Lines:**
```javascript
// OLD - Remove these
this.targetFPS = 60;
this.frameInterval = 1000 / this.targetFPS;
this.noteSpeed = (this.distanceToHitLine / (this.approachDuration / 1000)) / this.targetFPS;
this.approachRate = 3;
this.approachDuration = 1200 - (150 * this.approachRate);
this.spawnY = -100;
this.hitZoneY = 1000;
this.visualHitZoneY = 950;
this.laneWidth = 130;
this.noteRadius = 50;
this.distanceToHitLine = this.hitZoneY - this.spawnY;
```

**Add These Lines:**
```javascript
// NEW - Add after line ~10 (after this.music is created)
this.config = GameConfig;

// Initialize timing system with audio element
this.timingSystem = new TimingSystem(this.music, this.config);

// Initialize renderer
this.renderer = new NoteRenderer(this.ctx, this.config);

// Store currentTime for convenience
this.currentTime = 0;
```

---

### Step 2: Modify Note Spawning

**Location:** GameManager.js `spawnNote()` method (around line 1203)

**OLD CODE:**
```javascript
spawnNote(lane, hitTime) {
    const spawnY = this.calculateSpawnY(hitTime);

    const note = {
        position: {
            x: lane.x,
            y: spawnY  // BAD: storing position
        },
        targetTime: hitTime,
        spawnTime: performance.now()
    };

    lane.notes.push(note);
}
```

**NEW CODE:**
```javascript
spawnNote(lane, hitTime) {
    // Note: hitTime should be in SECONDS, not milliseconds
    const note = {
        hitTime: hitTime,  // Store time, not position
        lane: lane,
        spawned: true
    };

    lane.notes.push(note);
}
```

**Also REMOVE:** The `calculateSpawnY()` method is no longer needed

---

### Step 3: Fix Note Spawning Logic

**Location:** GameManager.js `initialize()` method (around line 214-232)

**OLD CODE:**
```javascript
laneData.notes.forEach(note => {
    const spawnTime = (note.hitTime * 1000) - this.approachDuration;
    const timer = setTimeout(() => {
        this.spawnNote(lane, note.hitTime);
        this.noteCount++;
    }, Math.max(0, spawnTime));
    this.noteSpawnTimers.push(timer);
});
```

**NEW CODE:**
```javascript
laneData.notes.forEach(noteData => {
    // Just store the note data, we'll check spawn timing in update()
    const note = {
        hitTime: noteData.hitTime,  // in seconds
        spawned: false,
        lane: lane
    };

    // Store in a "pending notes" array
    if (!this.pendingNotes) this.pendingNotes = [];
    this.pendingNotes.push(note);
    this.noteCount++;
});
```

---

### Step 4: Update the Update Method

**Location:** GameManager.js `update()` method (around line 1016)

**Remove These Lines:**
```javascript
// OLD - Remove position updates
this.lanes.forEach(lane => {
    lane.notes.forEach(note => {
        note.position.y += this.noteSpeed;  // REMOVE THIS
    });
});
```

**Add This Logic:**
```javascript
update() {
    // Update current time from audio
    this.currentTime = this.timingSystem.getCurrentTime();

    // Check for notes that need to spawn
    if (this.pendingNotes) {
        this.pendingNotes.forEach((note, index) => {
            if (!note.spawned && this.timingSystem.shouldSpawnNote(note.hitTime, this.currentTime)) {
                note.spawned = true;
                note.lane.notes.push(note);
                this.pendingNotes.splice(index, 1);
            }
        });
    }

    // Check for missed notes
    this.lanes.forEach(lane => {
        for (let i = lane.notes.length - 1; i >= 0; i--) {
            const note = lane.notes[i];

            if (this.timingSystem.isNoteMissed(note, this.currentTime)) {
                this.showHitText(lane, 'MISS', '#ff0000');
                this.currentCombo = 0;
                this.stats.missCount++;
                lane.notes.splice(i, 1);
                this.playMissSound();

                // Update accuracy
                this.updateLiveAccuracy();
            }
        }
    });

    // Update time remaining
    if (this.music && this.music.duration > 0) {
        this.timeRemaining = Math.max(0, this.music.duration - this.currentTime);
    }

    // Cleanup old resources
    this.cleanupResources();

    // Auto-play handling
    if (this.autoPlay) {
        this.handleAutoPlay();
    }

    // Update timing lines
    this.updateTimingLines();
}
```

---

### Step 5: Fix Hit Detection

**Location:** GameManager.js `handleNoteHit()` method (around line 479)

**OLD CODE:**
```javascript
handleNoteHit(lane) {
    if (!lane.notes.length) return;

    const currentTime = (performance.now() - this.startTime) / 1000;  // INCONSISTENT
    let closestNote = null;
    let closestTimeDiff = Infinity;
    let closestIndex = -1;

    // Find closest note...
    lane.notes.forEach((note, index) => {
        const timeDiff = Math.abs(currentTime - note.targetTime);
        if (timeDiff < closestTimeDiff) {
            closestTimeDiff = timeDiff;
            closestNote = note;
            closestIndex = index;
        }
    });

    const timeDiffMs = closestTimeDiff * 1000;

    if (closestNote && timeDiffMs <= this.timingWindows.bad) {
        // ... scoring logic
    }
}
```

**NEW CODE:**
```javascript
handleNoteHit(lane) {
    if (!lane.notes.length) return;

    // Use audio time consistently
    const currentTime = this.currentTime;

    // Get the first note (they should be in order)
    const note = lane.notes[0];

    // Use timing system to calculate accuracy
    const result = this.timingSystem.calculateHitAccuracy(note, currentTime);

    // Only process if hit is valid
    if (result.judgment !== 'MISS') {
        this.showHitText(lane, result.judgment, result.color);
        this.score += result.score;
        this.currentCombo++;

        // Update stats
        if (result.judgment === 'PERFECT') this.stats.perfectCount++;
        else if (result.judgment === 'GOOD') this.stats.goodCount++;
        else if (result.judgment === 'BAD') this.stats.badCount++;

        // Update max combo and accuracy
        this.stats.maxCombo = Math.max(this.stats.maxCombo, this.currentCombo);
        this.updateLiveAccuracy();

        // Remove the note
        lane.notes.shift();
    }
}
```

---

### Step 6: Fix the Draw Method

**Location:** GameManager.js `draw()` method (around line 577)

**OLD CODE:**
```javascript
draw() {
    if (this.showingEndScreen) {
        this.drawEndScreen();
        return;
    }

    // Clear canvas
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.fillStyle = 'black';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw everything manually
    this.drawTimingLines();
    this.drawLaneSeparators();
    this.drawGameplayHitZones();
    this.drawNotes();  // OLD: used note.position.y
    this.drawHitText();
    // ... etc
}
```

**NEW CODE:**
```javascript
draw() {
    if (this.showingEndScreen) {
        this.drawEndScreen();
        return;
    }

    // Clear canvas
    this.renderer.clear();

    // Draw timing lines
    if (this.showTimingLines && this.timingLines) {
        this.renderer.drawTimingLines(
            this.timingLines,
            this.timingSystem,
            this.currentTime,
            this.laneStartX
        );
    }

    // Draw game elements using renderer
    this.renderer.drawLaneSeparators(this.laneStartX);
    this.renderer.drawHitZones(this.lanes, this.pressedKeys);

    // Draw notes with time-based positioning
    this.renderer.drawAllNotes(this.lanes, this.timingSystem, this.currentTime);

    // Draw hit text
    this.renderer.drawHitText(this.lanes, this.hitTextAnimations, performance.now());

    // Draw UI elements
    this.renderer.drawScore(this.score);
    this.renderer.drawCombo(this.currentCombo);
    this.renderer.drawAccuracy(this.liveAccuracy);
    this.renderer.drawKeyHints(this.lanes);
    this.renderer.drawTimer(this.timeRemaining);

    // Draw FPS if enabled
    if (this.showFps) {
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
```

**Also REMOVE these methods (now in NoteRenderer):**
- `drawNotes()`
- `drawLaneSeparators()`
- `drawGameplayHitZones()`
- `drawCenteredText()`
- `drawHitText()` - keep the logic for managing hit text, but use renderer to draw

---

### Step 7: Fix Game Loop

**Location:** GameManager.js `gameLoop()` method (around line 1148)

**OLD CODE:**
```javascript
gameLoop(timestamp) {
    if (!this.isRunning) return;

    const frameTime = timestamp - this.lastFrameTime;
    this.lastFrameTime = timestamp;

    this.accumulator += frameTime;

    // Fixed timestep accumulator - REMOVE THIS
    while (this.accumulator >= this.frameInterval) {
        this.update();
        this.accumulator -= this.frameInterval;
    }

    // Check for song end...

    this.draw();
    requestAnimationFrame((t) => this.gameLoop(t));
}
```

**NEW CODE:**
```javascript
gameLoop(timestamp) {
    if (!this.isRunning) return;

    // Calculate delta time (for FPS tracking only, not used in logic)
    const frameTime = timestamp - this.lastFrameTime;
    this.lastFrameTime = timestamp;

    // Update FPS tracking
    this.frameDeltas.push(frameTime);
    if (this.frameDeltas.length > 60) {
        this.frameDeltas.shift();
    }
    this.currentFPS = 1000 / (this.frameDeltas.reduce((a, b) => a + b, 0) / this.frameDeltas.length);

    // Update game logic (time-based, not frame-based)
    this.update();

    // Check for song end
    const songEnded = this.music.ended || (this.music.currentTime >= this.music.duration - 0.1);
    const noMoreNotes = this.lanes.every(lane => lane.notes.length === 0);
    const allNotesSpawned = this.pendingNotes.length === 0;

    if ((songEnded && noMoreNotes && allNotesSpawned)) {
        this.isRunning = false;
        this.showEndScreen();
        return;
    }

    // Draw at display refresh rate
    this.draw();

    requestAnimationFrame((t) => this.gameLoop(t));
}
```

---

### Step 8: Fix Auto-Play (if needed)

**Location:** GameManager.js `handleAutoPlay()` method (around line 1504)

**Change this line:**
```javascript
// OLD
const currentTime = (performance.now() - this.startTime) / 1000;

// NEW
const currentTime = this.currentTime;  // Use audio time
```

---

### Step 9: Fix Timing Lines

**Location:** GameManager.js `initializeTimingLines()` and timing line updates

**Add to constructor:**
```javascript
this.pendingNotes = [];  // Store notes waiting to spawn
```

**In update(), replace timing line logic:**
```javascript
updateTimingLines() {
    if (!this.showTimingLines || !this.timingLines) return;

    // Mark lines as inactive if they're off screen
    this.timingLines.forEach(line => {
        if (line.active) {
            const y = this.timingSystem.calculateTimingLinePosition(line.hitTime, this.currentTime);
            if (y > this.config.NOTE.HIT_ZONE_Y + 100) {
                line.active = false;
            }
        }
    });
}
```

---

## Configuration Access

Replace hardcoded values with config:

```javascript
// OLD
if (this.noteRadius === 50) { ... }
if (y > 1000) { ... }
if (timeDiff <= 60) { ... }

// NEW
if (this.config.NOTE.RADIUS === 50) { ... }
if (y > this.config.NOTE.HIT_ZONE_Y) { ... }
if (timeDiff <= this.config.TIMING.PERFECT) { ... }
```

---

## Testing Checklist

After making changes, test:

- [ ] Game loads without errors
- [ ] Notes spawn at correct times
- [ ] Notes appear to move smoothly
- [ ] Hit detection works accurately
- [ ] Timing is consistent with music
- [ ] Combos and scoring work
- [ ] Miss detection works
- [ ] Restart works
- [ ] End screen appears after song

### Multi-Refresh Rate Testing

- [ ] Test on 60Hz monitor
  - [ ] Notes sync with audio
  - [ ] No visual stuttering
  - [ ] Hit detection accurate (±10ms)

- [ ] Test on 144Hz+ monitor
  - [ ] Notes sync with audio
  - [ ] No visual stuttering
  - [ ] Hit detection accurate (±10ms)
  - [ ] Same timing as 60Hz

### Debug Mode

Enable FPS display and verify:
- FPS matches monitor refresh rate
- No frame drops during dense patterns
- Audio time matches game time

---

## Common Issues

### Issue: Notes spawn late or not at all
**Fix:** Check that `pendingNotes` array is initialized and checked in update()

### Issue: Hit detection still inaccurate
**Fix:** Make sure ALL timing checks use `this.currentTime` (audio time), not `performance.now()`

### Issue: Notes move too fast/slow
**Fix:** This should not happen with time-based system. If it does, check that `calculateNotePosition` is being used

### Issue: Visual stuttering
**Fix:** Ensure game loop doesn't use fixed timestep accumulator anymore

### Issue: Can't hit notes on high refresh rate
**Fix:** Verify timing windows in GameConfig.js are appropriate (60-100ms)

---

## Rollback Plan

If issues occur, you can rollback by:
1. Comment out new modules in index.html
2. Keep backup of old GameManager.js as `GameManager_old.js`
3. Restore old version if needed

---

## Next Steps After Migration

1. **Test extensively** on multiple refresh rates
2. **Tune timing windows** if needed (GameConfig.js)
3. **Add offset calibration** feature for user adjustment
4. **Profile performance** to ensure no regression
5. **Move to Phase 2** (Resolution Scaling)

---

## Questions?

If you encounter issues:
1. Check console for errors
2. Verify all modules are loaded (check DevTools Network tab)
3. Compare against this guide
4. Test individual components in isolation

Good luck with the migration!
