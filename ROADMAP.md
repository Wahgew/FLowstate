# Flowstate Development Roadmap

## Executive Summary

This document outlines the technical roadmap for improving Flowstate's core gameplay, performance, and content pipeline. Issues are prioritized based on impact and dependencies.

---

## Critical Issues Analysis

### Issue #1: Hit Detection & Timing Sync (CRITICAL - P0)
**Status:** Blocking issues #2 and #5

**Current Problems:**
1. **FPS-Dependent Note Speed** (GameManager.js:159)
   ```javascript
   this.noteSpeed = (this.distanceToHitLine / (this.approachDuration / 1000)) / this.targetFPS;
   ```
   - Note speed is calculated assuming 60 FPS
   - On 144Hz monitors, notes move faster visually but timing checks remain the same
   - Causes visual/audio desync

2. **Mixed Timing Systems**
   - Hit detection uses `performance.now()` (GameManager.js:482)
   - Note position uses pixel-per-frame updates (GameManager.js:1089)
   - These two systems drift apart on non-60Hz displays

3. **setTimeout-Based Note Spawning** (GameManager.js:226-231)
   - Not frame-accurate
   - Can cause notes to spawn late under load

**Impact:** Players on high refresh rate monitors (120Hz+) experience inaccurate hit detection

**Solution:** Implement time-based positioning instead of frame-based

---

### Issue #2: Frame Rate Independence (CRITICAL - P0)
**Status:** Directly related to #1

**Current Problems:**
1. **Hardcoded 60 FPS Target** (GameManager.js:34)
   ```javascript
   this.targetFPS = 60;
   ```
2. **Fixed Timestep Accumulator** (GameManager.js:1166-1169)
   - Updates at 60 FPS regardless of display refresh rate
   - Draws at display refresh rate
   - Creates stuttering on high-refresh displays

3. **Frame Delta Inconsistencies**
   - Game logic runs at 60 Hz
   - Rendering runs at monitor Hz
   - Input polling happens at unpredictable times

**Impact:**
- Poor experience on 120Hz/144Hz/240Hz monitors
- Input lag varies by display
- Visual stuttering

**Solution:** Decouple game logic from rendering, use delta time for all updates

---

### Issue #3: Resolution Scaling (HIGH - P1)
**Status:** Affects user experience on non-1080p displays

**Current Problems:**
1. **Hardcoded Canvas Size** (index.html:13)
   ```html
   <canvas id="gameWorld" width="1920" height="1080">
   ```
2. **Absolute Pixel Positioning**
   - All positions use raw pixel values
   - No relative/percentage-based positioning
   - GameManager.js:90-107 has hardcoded positions

3. **CSS Scaling Issues** (styles.css:15-21)
   - Container set to fixed 1920x1080
   - Doesn't adapt to viewport

**Impact:**
- On 2K/4K: Tiny game window or blurry upscaling
- On <1080p: Clipping or forced scrolling
- Inconsistent hit detection on scaled displays

**Solution:** Implement viewport-aware scaling system

---

### Issue #4: Song Automation Pipeline (MEDIUM - P2)
**Status:** Development velocity issue

**Current Problems:**
1. **Manual Process**
   - Download .osu beatmap ZIP
   - Extract .osu file and audio
   - Rename audio file to match .osu filename
   - Edit .osu file to update AudioFilename field
   - Manually add entry to SongLoader.js:12-77

2. **Error-Prone**
   - Easy to make naming mistakes
   - Typos in song list
   - Missing metadata

3. **Time-Consuming**
   - 5-10 minutes per song
   - Repetitive manual edits

**Impact:** Slow content addition, high error rate

**Solution:** Create automated CLI tool for beatmap processing

---

### Issue #5: Hold Notes Implementation (MEDIUM - P2)
**Status:** Blocked by #1 and #2

**Current Problems:**
1. **Not Implemented**
   - OsuParse.js only handles hit circles
   - No long note (LN) rendering
   - No sustain timing logic

2. **Dependencies**
   - Requires accurate timing system (#1)
   - Requires frame-independent updates (#2)

**Impact:** Limited beatmap support, less gameplay variety

**Solution:** Implement after timing fixes are complete

---

### Issue #6: Documentation (LOW - P3)
**Current State:**
- No developer documentation
- No architecture overview
- Minimal code comments
- No contribution guide

**Solution:** Create comprehensive docs after major refactoring

---

### Issue #7: Bug Fixes (ONGOING)
**Known Issues:**
- Memory leaks in audio handling (GameManager.js:1366)
- Race conditions in volume updates (Main.js:161-204)
- Event listener cleanup issues
- Commented-out dead code

**Solution:** Address during refactoring phases

---

## Implementation Phases

### Phase 1: Core Timing Overhaul (CRITICAL - 2-3 weeks)
**Goal:** Fix hit detection and frame rate independence

**Dependencies:** None (foundational work)

**Tasks:**
1. **Refactor Note Positioning to Time-Based System**
   - Remove pixel-per-frame updates
   - Calculate note Y position from elapsed time
   - Store note spawn time, not position

2. **Implement Delta Time System**
   - Remove fixed timestep accumulator
   - Use actual frame delta for interpolation
   - Decouple update rate from render rate

3. **Fix Note Spawning**
   - Replace setTimeout with time-based checks
   - Spawn notes based on music.currentTime

4. **Recalibrate Timing Windows**
   - Test on multiple refresh rates
   - Adjust PERFECT/GOOD/BAD windows
   - Add offset calibration tool

**Files to Modify:**
- `GameManager.js` (major refactor)
- Create new `TimingSystem.js`
- Create new `NoteRenderer.js`

**Testing Requirements:**
- Test on 60Hz, 120Hz, 144Hz, 240Hz monitors
- Verify timing accuracy with audio sync tests
- Measure input latency across refresh rates

**Success Criteria:**
- ✓ Hit detection accurate within ±10ms on all refresh rates
- ✓ No visual stuttering on high-refresh displays
- ✓ Note position calculated from time, not frames

---

### Phase 2: Resolution Scaling System (HIGH - 1-2 weeks)
**Goal:** Support all common display resolutions

**Dependencies:** Phase 1 (timing must be resolution-independent)

**Tasks:**
1. **Dynamic Canvas Sizing**
   - Detect window/viewport dimensions
   - Calculate scaling factor
   - Resize canvas to fit viewport

2. **Create Coordinate System**
   - Define logical coordinate space (0-1 or virtual pixels)
   - Convert all hardcoded positions to logical coordinates
   - Implement screen-to-logical coordinate transforms

3. **Test Across Resolutions**
   - 1080p (baseline)
   - 1440p (2K)
   - 2160p (4K)
   - Ultrawide (21:9, 32:9)

**Files to Modify:**
- `GameManager.js` (coordinate system)
- Create new `ViewportManager.js`
- `styles.css` (responsive scaling)
- `index.html` (remove hardcoded dimensions)

**Configuration Example:**
```javascript
// Logical game space (virtual pixels)
const GAME_WIDTH = 1920;
const GAME_HEIGHT = 1080;

// Actual viewport
const viewportWidth = window.innerWidth;
const viewportHeight = window.innerHeight;

// Scale factor
const scale = Math.min(
    viewportWidth / GAME_WIDTH,
    viewportHeight / GAME_HEIGHT
);
```

**Success Criteria:**
- ✓ Game displays correctly on 1080p, 1440p, 4K
- ✓ Hit detection remains accurate across resolutions
- ✓ UI elements scale proportionally
- ✓ No aspect ratio distortion

---

### Phase 3: Song Automation Tool (MEDIUM - 1 week)
**Goal:** Automate beatmap import process

**Dependencies:** None (independent tooling)

**Tasks:**
1. **Create CLI Tool** (`tools/import-beatmap.js`)
   ```bash
   node tools/import-beatmap.js path/to/beatmap.zip
   ```

2. **Features:**
   - Extract .osz/.zip files
   - Parse .osu file metadata
   - Locate audio file
   - Rename and organize files
   - Generate song list entry
   - Update manifest.json

3. **Validation:**
   - Check for required fields
   - Verify audio file exists
   - Detect song ID conflicts
   - Validate note data

**Files to Create:**
- `tools/import-beatmap.js`
- `tools/validate-beatmap.js`
- `songs/manifest.json` (replace hardcoded array)

**Workflow:**
```bash
# Import a beatmap
node tools/import-beatmap.js path/to/song.osz

# Output:
# ✓ Extracted beatmap
# ✓ Found audio: audio.mp3
# ✓ Parsed metadata: "Song Title" by Artist
# ✓ Copied files to songs/song_title/
# ✓ Updated manifest.json
# ✓ Song ID: song_title
```

**Success Criteria:**
- ✓ Import song in <30 seconds
- ✓ Zero manual file editing required
- ✓ Automatic error detection
- ✓ Batch import support

---

### Phase 4: Hold Notes Implementation (MEDIUM - 2 weeks)
**Goal:** Support long notes (LN/holds) from osu!mania beatmaps

**Dependencies:** Phase 1 (requires accurate timing system)

**Tasks:**
1. **Parser Updates** (OsuParse.js)
   - Detect hold note type (type & 128)
   - Parse hold duration from hit object data
   - Store end time for each hold note

2. **Rendering System**
   - Draw hold note body (rectangle from start to end)
   - Draw hold note head (circle at start)
   - Draw hold note tail (circle at end)
   - Handle visual during sustain

3. **Timing Logic**
   - Check key press at note start
   - Track key hold state
   - Check key release at note end
   - Calculate hold accuracy

4. **Scoring System**
   - Award points for successful hold start
   - Award points for maintaining hold
   - Award points for releasing at correct time
   - Penalize early/late release

**Files to Modify:**
- `OsuParse.js` (parse LN data)
- `NoteRenderer.js` (draw holds)
- `TimingSystem.js` (hold timing logic)
- `GameManager.js` (hold state tracking)

**Hold Note States:**
```javascript
HoldNote {
    type: 'hold',
    startTime: 2.5,    // seconds
    endTime: 3.2,      // seconds
    duration: 0.7,     // seconds
    lane: 2,
    hitHead: false,    // has player hit the start?
    holding: false,    // is player holding?
    released: false,   // has player released?
    accuracy: null     // calculated on release
}
```

**Success Criteria:**
- ✓ Hold notes render correctly
- ✓ Accurate hit detection for hold start
- ✓ Accurate detection for hold duration
- ✓ Correct scoring for holds
- ✓ Visual feedback during sustain

---

### Phase 5: Architecture Refactor (ONGOING)
**Goal:** Break up GameManager.js god class

**Dependencies:** Phases 1-4 (do during implementation)

**Tasks:**
1. **Extract Modules:**
   ```
   GameManager.js (1669 lines) →
   ├── GameManager.js (300 lines) - core orchestration
   ├── NoteRenderer.js (200 lines) - drawing
   ├── TimingSystem.js (250 lines) - note timing
   ├── AudioManager.js (150 lines) - sound handling
   ├── InputHandler.js (150 lines) - keyboard input
   ├── ScoreManager.js (150 lines) - scoring logic
   └── AutoPlaySystem.js (150 lines) - debug mode
   ```

2. **Create Configuration System:**
   ```javascript
   // config/game-config.js
   export const GAME_CONFIG = {
       TIMING: {
           PERFECT_WINDOW: 60,
           GOOD_WINDOW: 70,
           BAD_WINDOW: 100
       },
       VISUAL: {
           LANE_WIDTH: 130,
           NOTE_RADIUS: 50,
           HIT_ZONE_Y: 950
       },
       APPROACH: {
           RATE: 3,
           DURATION: 750  // calculated
       }
   };
   ```

3. **Add JSDoc Comments**
4. **Remove Console.log Statements**
5. **Clean Up Dead Code**

**Success Criteria:**
- ✓ No file over 500 lines
- ✓ Clear separation of concerns
- ✓ All magic numbers in config
- ✓ 80%+ JSDoc coverage

---

### Phase 6: Documentation (LOW - 1 week)
**Goal:** Comprehensive developer documentation

**Dependencies:** Phase 5 (after refactoring)

**Documents to Create:**
1. **ARCHITECTURE.md**
   - System overview
   - Module responsibilities
   - Data flow diagrams
   - Class relationships

2. **CONTRIBUTING.md**
   - Development setup
   - Coding standards
   - Pull request process
   - Testing guidelines

3. **API.md**
   - Public API reference
   - Configuration options
   - Event system
   - Extension points

4. **TIMING.md**
   - Timing system explanation
   - Frame rate independence
   - Hit detection algorithm
   - Calibration guide

5. **ADDING-SONGS.md**
   - Using import tool
   - Manual process (if needed)
   - Beatmap requirements
   - Troubleshooting

**Success Criteria:**
- ✓ New developer can set up in <15 minutes
- ✓ Clear explanation of all systems
- ✓ Example code for common tasks

---

### Phase 7: Bug Fixes & Polish (ONGOING)
**Goal:** Address technical debt and known issues

**High Priority Bugs:**
1. Memory leaks in audio handling
2. Event listener cleanup issues
3. Race conditions in volume updates
4. Auto-play hit position averaging

**Medium Priority:**
1. Excessive console.log statements
2. Commented-out dead code
3. Duplicate accuracy calculation logic
4. Global state pollution

**Low Priority:**
1. Code style inconsistencies
2. Missing error messages
3. Performance optimizations

**Success Criteria:**
- ✓ No memory leaks after 30 minute session
- ✓ Clean console (no debug logs)
- ✓ No race conditions
- ✓ Proper error handling

---

## Technical Details: Phase 1 Implementation

### Time-Based Note Positioning

**Current System (Frame-Based):**
```javascript
// GameManager.js:159 - WRONG
this.noteSpeed = (this.distanceToHitLine / (this.approachDuration / 1000)) / this.targetFPS;

// GameManager.js:1089 - WRONG
note.position.y += this.noteSpeed;  // Moves by fixed pixels per frame
```

**New System (Time-Based):**
```javascript
// Store note timing data, not position
const note = {
    spawnTime: 0.0,      // seconds (music time when note spawns)
    hitTime: 2.5,        // seconds (music time when note should be hit)
    lane: 1
};

// Calculate Y position based on current time
function calculateNoteY(note, currentTime, config) {
    const timeUntilHit = note.hitTime - currentTime;
    const totalTravelTime = config.APPROACH_DURATION / 1000; // seconds

    // Progress: 0 at spawn, 1 at hit line
    const progress = 1 - (timeUntilHit / totalTravelTime);

    // Calculate Y position
    const y = config.SPAWN_Y + (config.TRAVEL_DISTANCE * progress);

    return y;
}

// In render loop:
notes.forEach(note => {
    const currentTime = audio.currentTime;  // Use actual audio time
    const y = calculateNoteY(note, currentTime, config);
    drawNote(note.lane, y);
});
```

**Benefits:**
- Frame rate independent
- Always synced with audio
- No accumulating error
- Works on any refresh rate

---

### Delta Time Implementation

**Current System (Fixed Timestep):**
```javascript
// GameManager.js:1166-1169 - PROBLEMATIC
while (this.accumulator >= this.frameInterval) {
    this.update();
    this.accumulator -= this.frameInterval;
}
```

**New System (Variable Delta Time):**
```javascript
gameLoop(timestamp) {
    if (!this.isRunning) return;

    // Calculate delta time in seconds
    const deltaTime = (timestamp - this.lastFrameTime) / 1000;
    this.lastFrameTime = timestamp;

    // Update game logic with delta time
    this.update(deltaTime);

    // Render at display refresh rate
    this.render();

    requestAnimationFrame((t) => this.gameLoop(t));
}

update(deltaTime) {
    // Use audio.currentTime for all timing
    const currentTime = this.music.currentTime;

    // Check for missed notes
    this.lanes.forEach(lane => {
        lane.notes.forEach((note, index) => {
            if (currentTime > note.hitTime + MISS_WINDOW) {
                this.handleMiss(note);
                lane.notes.splice(index, 1);
            }
        });
    });

    // No position updates needed - calculated in render
}
```

---

### Input Timing Fix

**Current System (Uses performance.now):**
```javascript
// GameManager.js:482 - INCONSISTENT
const currentTime = (performance.now() - this.startTime) / 1000;
```

**New System (Uses audio time):**
```javascript
handleKeyPress(key) {
    // Use audio time for consistency
    const currentTime = this.music.currentTime;

    const lane = this.lanes.find(l => l.key === key);
    if (!lane || !lane.notes.length) return;

    const note = lane.notes[0];  // Closest note
    const timeDiff = Math.abs(currentTime - note.hitTime);

    if (timeDiff <= TIMING_WINDOWS.BAD) {
        this.handleHit(note, timeDiff);
    }
}
```

---

## Testing Strategy

### Phase 1 Testing Requirements

**Hardware Testing Matrix:**
| Display | Resolution | Refresh Rate | Priority |
|---------|-----------|--------------|----------|
| Standard | 1920x1080 | 60Hz | P0 - Baseline |
| Gaming | 1920x1080 | 144Hz | P0 - Critical |
| High-end | 2560x1440 | 165Hz | P1 |
| 4K | 3840x2160 | 60Hz | P1 |
| Ultrawide | 3440x1440 | 120Hz | P2 |

**Test Cases:**
1. **Timing Accuracy Test**
   - Play song with metronome
   - Measure hit timing offset
   - Target: <10ms variance

2. **Visual Sync Test**
   - Record gameplay at high FPS
   - Verify note reaches hit line at correct audio time
   - Check for visual stuttering

3. **Input Latency Test**
   - Measure time from key press to registered hit
   - Target: <20ms total latency

4. **Stress Test**
   - Play dense beatmap (1000+ notes)
   - Monitor FPS stability
   - Check for timing drift

**Automated Tests:**
```javascript
// test/timing-accuracy.test.js
describe('Note Positioning', () => {
    it('calculates correct Y position from time', () => {
        const note = { hitTime: 2.5 };
        const currentTime = 1.0;
        const y = calculateNoteY(note, currentTime, config);
        expect(y).toBeCloseTo(expectedY, 1);
    });

    it('remains consistent across frame rates', () => {
        // Test at 60, 120, 144 FPS
    });
});
```

---

## Risk Assessment

### High Risk Items
1. **Phase 1 Timing Refactor**
   - Risk: Breaking existing gameplay feel
   - Mitigation: A/B testing, gradual rollout
   - Contingency: Feature flag to toggle systems

2. **Resolution Scaling**
   - Risk: Performance degradation on low-end hardware
   - Mitigation: Performance profiling, optimization
   - Contingency: Quality settings (low/medium/high)

### Medium Risk Items
3. **Hold Notes**
   - Risk: Complex edge cases
   - Mitigation: Extensive testing
   - Contingency: Optional feature flag

### Low Risk Items
4. **Song Automation**
   - Risk: Minimal (tooling only)
   - Mitigation: Keep manual process as backup

---

## Timeline Estimate

| Phase | Duration | Priority | Can Start |
|-------|----------|----------|-----------|
| Phase 1: Timing | 2-3 weeks | P0 | Immediately |
| Phase 2: Resolution | 1-2 weeks | P1 | After Phase 1 |
| Phase 3: Song Tool | 1 week | P2 | Any time |
| Phase 4: Hold Notes | 2 weeks | P2 | After Phase 1 |
| Phase 5: Refactor | Ongoing | P1 | During all phases |
| Phase 6: Docs | 1 week | P3 | After Phase 5 |
| Phase 7: Bugs | Ongoing | P1 | During all phases |

**Total Estimated Time:** 6-8 weeks for Phases 1-4

**Parallel Work Opportunities:**
- Phase 3 (Song Tool) can be developed independently
- Phase 5 (Refactor) happens during other phases
- Phase 7 (Bug Fixes) ongoing throughout

---

## Success Metrics

### Phase 1 Success Criteria
- [ ] Hit detection accurate to ±10ms on 60Hz monitors
- [ ] Hit detection accurate to ±10ms on 144Hz monitors
- [ ] No visual stuttering on any refresh rate
- [ ] Audio sync maintained throughout song
- [ ] Input latency <20ms
- [ ] FPS stable at display refresh rate

### Phase 2 Success Criteria
- [ ] Game runs correctly on 1080p, 1440p, 4K
- [ ] Hit zones scale proportionally
- [ ] No aspect ratio distortion
- [ ] Performance maintained across resolutions

### Phase 3 Success Criteria
- [ ] Import beatmap in <30 seconds
- [ ] Zero manual editing required
- [ ] Successful import rate >95%

### Phase 4 Success Criteria
- [ ] Hold notes render correctly
- [ ] Hold timing accurate to ±10ms
- [ ] Scoring works for all hold scenarios

---

## Recommended Approach

### Start Here (Week 1-2):
1. **Set up testing environment**
   - Document current timing on different refresh rates
   - Create benchmark beatmap for testing
   - Set up screen recording for visual verification

2. **Begin Phase 1 - Timing Refactor**
   - Create new branch: `feature/time-based-positioning`
   - Extract timing code into `TimingSystem.js`
   - Implement time-based note positioning
   - Test on multiple refresh rates

### Immediate Actions:
- [ ] Create `TECHNICAL_DEBT.md` tracking known issues
- [ ] Set up test environment with multiple refresh rates
- [ ] Create benchmark beatmap for timing tests
- [ ] Start Phase 1 implementation
- [ ] Build Phase 3 (Song Tool) in parallel

---

## Questions to Resolve

1. **Timing System:**
   - What is acceptable timing variance? (current: ±10ms target)
   - Should we add user-configurable offset?
   - Should we add automatic offset calibration?

2. **Resolution Scaling:**
   - Should we support mobile/tablet resolutions?
   - What's the minimum supported resolution?
   - Should we support custom aspect ratios?

3. **Hold Notes:**
   - How should we score partial holds?
   - Should we show hold accuracy separately?
   - What visual feedback for hold state?

4. **Performance:**
   - What's the target minimum FPS?
   - Should we add graphics quality settings?
   - Should we optimize for integrated graphics?

---

## Next Steps

1. Review this roadmap with team/stakeholders
2. Set up multi-monitor test environment
3. Create GitHub issues for each phase
4. Start Phase 1 implementation
5. Begin Phase 3 (Song Tool) in parallel

---

**Document Version:** 1.0
**Last Updated:** 2025-12-01
**Author:** Development Team
**Status:** Ready for Implementation
