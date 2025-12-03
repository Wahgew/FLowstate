# Phase 1: Timing System Testing Guide

## Overview

This guide explains how to test the new time-based timing system to verify it fixes hit detection and frame rate independence issues.

---

## Pre-Testing Checklist

Before testing, ensure:
- [ ] All new modules are created (GameConfig.js, TimingSystem.js, NoteRenderer.js)
- [ ] index.html loads the new modules
- [ ] GameManager.js has been migrated to use new system
- [ ] No console errors when loading the game
- [ ] Game starts and displays the song selection menu

---

## Test Environment Setup

### Required Hardware
You need access to monitors with different refresh rates to fully test:

**Minimum Required:**
- 60Hz display (baseline)
- 144Hz or 120Hz display (high refresh rate)

**Ideal:**
- 60Hz display
- 144Hz display
- 240Hz display

### How to Check Your Monitor's Refresh Rate

**Windows:**
1. Right-click desktop → Display settings
2. Scroll down → Advanced display settings
3. Look for "Refresh rate"

**Alternative (in browser):**
```javascript
// Open DevTools console and run:
console.log('Screen refresh rate:', screen.refreshRate || 'Unknown');

// Or test requestAnimationFrame rate:
let frames = 0;
let lastTime = performance.now();
function countFPS() {
    frames++;
    const now = performance.now();
    if (now - lastTime >= 1000) {
        console.log('Approximate refresh rate:', frames, 'Hz');
        frames = 0;
        lastTime = now;
    }
    requestAnimationFrame(countFPS);
}
countFPS();
```

---

## Test Suite

### Test 1: Basic Functionality (P0 - Critical)

**Purpose:** Verify game works with new system

**Steps:**
1. Load the game
2. Select any song
3. Play through at least 30 seconds
4. Try to hit notes

**Expected Results:**
- ✓ Game loads without errors
- ✓ Notes spawn and appear to move
- ✓ Hit detection registers hits
- ✓ Score increases on hits
- ✓ Combo works
- ✓ Misses are detected

**Failure Criteria:**
- Console errors
- Notes don't spawn
- Hit detection doesn't work
- Game crashes

---

### Test 2: Audio Sync (P0 - Critical)

**Purpose:** Verify notes are synced with music

**Steps:**
1. Select a song with clear rhythm (e.g., metronome-like beats)
2. Enable FPS display (F2 or settings)
3. Play the song
4. Watch notes reach the hit line
5. Listen for when the beat plays
6. Verify notes hit the line at the same time as the beat

**Expected Results:**
- ✓ Notes reach hit line exactly when beat plays
- ✓ Sync maintained throughout song
- ✓ No drift over time

**How to Measure:**
Record gameplay with phone/screen recorder:
1. Play at normal speed
2. Scrub through video frame by frame
3. Note when circle reaches hit line
4. Note when audio plays
5. These should match within 1-2 frames

**Failure Criteria:**
- Notes early/late compared to audio
- Sync drifts during song
- Different notes have different offsets

---

### Test 3: Frame Rate Independence (P0 - Critical)

**Purpose:** Verify timing is consistent across refresh rates

**Test 3A: 60Hz Display**

**Steps:**
1. Connect to 60Hz monitor
2. Set monitor to 60Hz refresh rate
3. Play a familiar song
4. Note the timing feel
5. Record score/accuracy/combo

**Expected Results:**
- ✓ FPS displays ~60
- ✓ Notes move smoothly
- ✓ Hit detection feels accurate
- ✓ No stuttering

**Test 3B: 144Hz Display**

**Steps:**
1. Connect to 144Hz monitor
2. Set monitor to 144Hz refresh rate
3. Play THE SAME song as 3A
4. Compare timing feel to 60Hz test
5. Record score/accuracy/combo

**Expected Results:**
- ✓ FPS displays ~144
- ✓ Notes move smoothly (smoother than 60Hz)
- ✓ Hit detection feels THE SAME as 60Hz
- ✓ No stuttering
- ✓ Achievable accuracy similar to 60Hz
- ✓ Note visual speed looks the same

**Critical Comparison:**
If timing is truly frame-independent:
- Same song should feel identical on both displays
- Achievable accuracy should be similar (±5%)
- Note travel speed should appear the same
- Audio sync should be identical

**Failure Criteria:**
- Notes move noticeably faster/slower on 144Hz
- Hit detection feels different
- Can't achieve similar accuracy
- Notes reach hit line at different times relative to audio

---

### Test 4: Timing Window Accuracy (P1 - High)

**Purpose:** Verify timing windows are appropriate

**Steps:**
1. Enable auto-play mode (F2 before starting song)
2. Let auto-play complete a song
3. Check end screen accuracy

**Expected Results:**
- ✓ Auto-play achieves 95%+ accuracy
- ✓ Majority of hits are PERFECT
- ✓ Few or no BAD/MISS judgments

**Manual Timing Test:**
1. Play a slow song
2. Try to hit notes at different times:
   - Right on the beat (should be PERFECT)
   - Slightly early/late (should be GOOD)
   - Very early/late (should be BAD)
   - Way too early/late (should be MISS)

**Failure Criteria:**
- Auto-play has <90% accuracy
- Timing windows feel too strict/lenient
- PERFECT window is too hard to hit consistently

---

### Test 5: Input Latency (P1 - High)

**Purpose:** Measure total system latency

**Method 1: Subjective Feel**
1. Play a song with clear rhythm
2. Try to hit notes "on the beat"
3. Note if you need to press early/late to get PERFECT

**Expected:**
- ✓ Pressing "on the beat" gives PERFECT or GOOD
- ✓ No need to compensate early/late

**Method 2: Objective Measurement**
1. Use auto-play to measure hit positions
2. Check where notes are when auto-play hits them
3. Should be very close to hit zone Y (950-1000)

**Method 3: External Measurement**
1. Set up phone camera recording screen + audio
2. Record gameplay
3. Measure frame difference between key press and hit registration
4. Calculate latency: (frames / FPS) * 1000 = ms

**Target:**
- Total system latency <50ms
- Input latency <20ms

**Failure Criteria:**
- Must press early/late to compensate
- Noticeable delay between press and registration

---

### Test 6: Dense Pattern Performance (P1 - High)

**Purpose:** Verify no performance degradation with many notes

**Steps:**
1. Find or create a song with dense patterns (10+ notes per second)
2. Enable FPS display
3. Play the song
4. Monitor FPS during dense sections

**Expected Results:**
- ✓ FPS remains stable
- ✓ No stuttering during dense patterns
- ✓ Hit detection remains accurate
- ✓ No missed frames

**Failure Criteria:**
- FPS drops below 90% of target (e.g., <54 FPS on 60Hz)
- Visible stuttering
- Hits not registering during dense patterns

---

### Test 7: Long Session Stability (P2 - Medium)

**Purpose:** Check for memory leaks or timing drift

**Steps:**
1. Play multiple songs back-to-back (5-10 songs)
2. Total playtime: 15-30 minutes
3. Monitor console for errors
4. Check if timing feels consistent throughout

**Expected Results:**
- ✓ No console errors
- ✓ No performance degradation over time
- ✓ Timing feels consistent in last song vs first
- ✓ No memory leaks (check DevTools Memory tab)

**Failure Criteria:**
- FPS degrades over time
- Timing drifts
- Memory usage grows continuously
- Game becomes unresponsive

---

### Test 8: Edge Cases (P2 - Medium)

**Test 8A: Song Start**
- First few notes should have accurate timing
- No spawn delay

**Test 8B: Song End**
- Last few notes should be hittable
- End screen appears after last note
- No stuck notes

**Test 8C: Restart**
- Hold R to restart
- Game should reset cleanly
- Timing should be accurate on restart

**Test 8D: Pause/Resume (if implemented)**
- Pause mid-song
- Resume
- Timing should remain accurate

---

## Automated Testing

### JavaScript Console Tests

Open DevTools console and run these tests:

**Test Timing System:**
```javascript
// Create mock audio element
const mockAudio = { currentTime: 0 };

// Create timing system
const timing = new TimingSystem(mockAudio, GameConfig);

// Test note position calculation
const testNote = { hitTime: 2.5 };  // Note hits at 2.5 seconds

// At 1.0 seconds (1.5s before hit)
mockAudio.currentTime = 1.0;
console.log('Position at 1.0s:', timing.calculateNotePosition(testNote));

// At 2.0 seconds (0.5s before hit)
mockAudio.currentTime = 2.0;
console.log('Position at 2.0s:', timing.calculateNotePosition(testNote));

// At 2.5 seconds (exactly at hit time)
mockAudio.currentTime = 2.5;
const yAtHit = timing.calculateNotePosition(testNote);
console.log('Position at 2.5s (hit time):', yAtHit);
console.log('Expected Y (hit zone):', GameConfig.NOTE.HIT_ZONE_Y);
console.log('Difference:', Math.abs(yAtHit - GameConfig.NOTE.HIT_ZONE_Y), 'pixels');

// Should be very close to HIT_ZONE_Y (within 5 pixels)
```

**Test Hit Accuracy:**
```javascript
const mockAudio = { currentTime: 2.5 };
const timing = new TimingSystem(mockAudio, GameConfig);
const note = { hitTime: 2.5 };

// Perfect hit
mockAudio.currentTime = 2.5;
console.log('Perfect hit:', timing.calculateHitAccuracy(note));

// Good hit (40ms late)
mockAudio.currentTime = 2.54;
console.log('Good hit (+40ms):', timing.calculateHitAccuracy(note));

// Bad hit (80ms early)
mockAudio.currentTime = 2.42;
console.log('Bad hit (-80ms):', timing.calculateHitAccuracy(note));

// Miss (200ms late)
mockAudio.currentTime = 2.7;
console.log('Miss (+200ms):', timing.calculateHitAccuracy(note));
```

---

## Test Results Template

Use this template to document test results:

```
# Test Results - Phase 1 Timing System

**Date:** YYYY-MM-DD
**Tester:** [Your Name]
**Game Version:** [Commit hash or version]

## Environment
- OS: Windows 10 / macOS / Linux
- Browser: Chrome 120 / Firefox / Edge
- Monitor 1: [Resolution], [Refresh Rate]Hz
- Monitor 2: [Resolution], [Refresh Rate]Hz (if applicable)

## Test Results

### Test 1: Basic Functionality
- Status: ✓ PASS / ✗ FAIL
- Notes:

### Test 2: Audio Sync
- Status: ✓ PASS / ✗ FAIL
- Notes:

### Test 3A: 60Hz Frame Rate
- Status: ✓ PASS / ✗ FAIL
- FPS: [Average FPS]
- Notes:

### Test 3B: 144Hz Frame Rate
- Status: ✓ PASS / ✗ FAIL
- FPS: [Average FPS]
- Comparison to 60Hz: SAME / DIFFERENT
- Notes:

### Test 4: Timing Windows
- Status: ✓ PASS / ✗ FAIL
- Auto-play accuracy: [XX.XX]%
- Notes:

### Test 5: Input Latency
- Status: ✓ PASS / ✗ FAIL
- Subjective feel: GOOD / NEEDS WORK
- Notes:

### Test 6: Dense Patterns
- Status: ✓ PASS / ✗ FAIL
- FPS during dense section: [Average FPS]
- Notes:

### Test 7: Long Session
- Status: ✓ PASS / ✗ FAIL
- Duration tested: [XX] minutes
- Notes:

### Test 8: Edge Cases
- Song Start: ✓ PASS / ✗ FAIL
- Song End: ✓ PASS / ✗ FAIL
- Restart: ✓ PASS / ✗ FAIL
- Notes:

## Overall Assessment
- Overall Status: ✓ PASS / ✗ FAIL / PARTIAL
- Critical Issues: [List any blockers]
- Notes: [General observations]

## Recommendations
- [Any suggested improvements]
- [Next steps]
```

---

## Success Criteria

Phase 1 is considered successful if:

### Must Pass (P0):
- ✓ All basic functionality works
- ✓ Notes are synced with audio
- ✓ Timing is identical on 60Hz and 144Hz
- ✓ No visual stuttering on any refresh rate

### Should Pass (P1):
- ✓ Timing windows feel appropriate
- ✓ Input latency <50ms total
- ✓ No performance issues with dense patterns

### Nice to Have (P2):
- ✓ No issues in long sessions
- ✓ All edge cases handled gracefully

---

## Troubleshooting

### Issue: Notes spawn but don't move
**Cause:** calculateNotePosition not being called
**Fix:** Check draw() method uses timing system

### Issue: Hit detection doesn't work
**Cause:** Using wrong time source
**Fix:** Ensure handleNoteHit uses this.currentTime (audio time)

### Issue: Notes move too fast on high refresh rate
**Cause:** Still using frame-based positioning somewhere
**Fix:** Search for `note.position.y +=` and remove

### Issue: FPS is low
**Cause:** Possible rendering performance issue
**Fix:** Profile with DevTools Performance tab

### Issue: Timing feels off
**Cause:** Audio lag or system latency
**Fix:** May need user-configurable offset (Phase 1.5)

---

## Next Steps After Testing

1. **Document results** using template above
2. **Fix any critical issues** found
3. **Tune timing windows** if needed (GameConfig.js)
4. **Consider offset calibration** tool if timing varies by system
5. **Proceed to Phase 2** (Resolution Scaling) once Phase 1 passes

---

## Additional Tools

### FPS Monitoring Tool
Add this to see detailed FPS info:
```javascript
// Add to GameManager
this.fpsHistory = [];
this.fpsStats = { min: 999, max: 0, avg: 0 };

// In gameLoop, after FPS calculation:
this.fpsHistory.push(this.currentFPS);
if (this.fpsHistory.length > 300) {  // Keep last 5 seconds at 60fps
    this.fpsHistory.shift();
}

this.fpsStats.min = Math.min(...this.fpsHistory);
this.fpsStats.max = Math.max(...this.fpsHistory);
this.fpsStats.avg = this.fpsHistory.reduce((a,b) => a+b) / this.fpsHistory.length;
```

### Timing Offset Test
Create a calibration beatmap with:
- Metronome clicks exactly on beat
- Simple 4/4 pattern
- Use to measure if player needs to hit early/late

---

Good luck with testing!
