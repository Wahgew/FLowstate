# Hit Error Meter (Timing Bar)

## What It Is

The **Hit Error Meter** (also called timing bar or hit offset display) is a visual feedback tool that shows your timing accuracy in real-time, just like in osu!

![Visual Reference - like the bar in the osu! screenshot you shared]

---

## How It Works

### The Bar:
```
Early ←──────────|──────────→ Late
         PERFECT (center)
```

- **Center line** = Perfect timing (0ms offset)
- **Left side** = You hit too early (negative offset)
- **Right side** = You hit too late (positive offset)

### Live Markers:
- Each hit creates a **colored dot** on the bar
- Dots show where your timing was
- Dots **fade out** after 2 seconds
- Recent 30 hits are displayed

### Color Coding:
- 🟢 **Green** = PERFECT hit
- 🟡 **Yellow** = GOOD hit
- 🔴 **Red** = BAD hit

### Timing Zones (Background):
- **Green zone** (center) = PERFECT window (±60ms)
- **Yellow zone** (middle) = GOOD window (±70ms)
- **Red zone** (outer) = BAD window (±100ms)

---

## What It Shows You

### Pattern Analysis:
- **Clustered left** = Consistently hitting early
- **Clustered right** = Consistently hitting late
- **Centered** = Good timing accuracy
- **Scattered** = Inconsistent timing

### Example Patterns:

```
Early ←──────────|──────────→ Late
      ● ● ●●●    |
```
**Problem:** Hitting too early
**Fix:** Try pressing slightly later

```
Early ←──────────|──────────→ Late
                 |    ●●● ● ●
```
**Problem:** Hitting too late
**Fix:** Try pressing slightly earlier

```
Early ←──────────|──────────→ Late
           ● ●  ●|●  ● ●
```
**Good!** Timing is centered, minor variations are normal

---

## Configuration

All settings in `GameConfig.js`:

```javascript
VISUAL: {
    HIT_ERROR_METER: {
        ENABLED: true,  // Show/hide the meter

        // Appearance
        WIDTH: 400,     // Bar width in pixels
        HEIGHT: 20,     // Bar height in pixels
        Y_POSITION: 100, // Distance from bottom of screen

        // Behavior
        MAX_OFFSET_DISPLAY: 150,  // Max ±ms to show (150ms)
        MARKER_FADE_TIME: 2000,   // How long markers stay (2 seconds)
        MAX_MARKERS: 30,          // Max number of markers

        // Visual options
        SHOW_CENTER_LINE: true,    // Show perfect timing line
        SHOW_TIMING_ZONES: true    // Show colored zones
    }
}
```

---

## Customization Options

### Disable the Meter:
```javascript
ENABLED: false,
```

### Make Bar Wider:
```javascript
WIDTH: 600,  // Increase from 400
```

### Show More Hits:
```javascript
MAX_MARKERS: 50,  // Increase from 30
```

### Keep Markers Longer:
```javascript
MARKER_FADE_TIME: 3000,  // 3 seconds instead of 2
```

### Hide Timing Zones:
```javascript
SHOW_TIMING_ZONES: false,
```
Only shows the bar and dots, no colored zones

### Change Position:
```javascript
Y_POSITION: 150,  // Higher number = closer to bottom
```

### Adjust Scale:
```javascript
MAX_OFFSET_DISPLAY: 100,  // Show ±100ms instead of ±150ms
```
This zooms in on the center for more precise reading

---

## How to Use It

### During Gameplay:

1. **Play a song**
2. **Watch the dots appear** as you hit notes
3. **Observe the pattern**:
   - All left? Hit earlier
   - All right? Hit later
   - Centered? You're good!

### For Practice:

1. **Pick a slow song** (AR 1-2)
2. **Focus on centering dots**
3. **Adjust your timing** based on feedback
4. **Gradually increase AR** as you improve

### For Calibration:

If the meter shows you're consistently off in one direction on ALL songs:
- You might have **display lag** or **audio lag**
- Could add an **offset setting** in future (Phase 1.5)

---

## Technical Details

### How Offsets are Calculated:

```javascript
// When you hit a note:
offset = (pressTime - noteHitTime) * 1000  // in milliseconds

// Negative offset = early
// Positive offset = late
// Zero offset = perfect
```

### Example:
- Note should be hit at **2.500** seconds
- You press at **2.485** seconds
- Offset = (2.485 - 2.500) * 1000 = **-15ms** (early)
- Dot appears **left of center**

### Marker Storage:
```javascript
{
    offset: -15,        // ms (negative = early)
    timestamp: 123456,  // when marker was created
    judgment: 'GOOD'    // hit quality
}
```

### Fading Effect:
- **Age** = current time - marker timestamp
- **Opacity** = 1 - (age / fade time)
- When age > fade time, marker is removed

---

## Benefits

### For Learning:
- **See** your timing mistakes immediately
- **Understand** if you're rushing or dragging
- **Improve** faster with visual feedback

### For Advanced Players:
- **Analyze** timing consistency
- **Identify** patterns in mistakes
- **Fine-tune** accuracy on hard songs

### For Testing:
- **Verify** hit detection is working
- **Check** for system lag/delay
- **Debug** timing issues

---

## Comparison to osu!

### Similar to osu!:
- ✅ Shows timing offset
- ✅ Live updates
- ✅ Fading markers
- ✅ Color coded by judgment
- ✅ Center line for perfect

### Differences:
- Simpler appearance (can be customized)
- No mean/variance statistics (can be added later)
- Fixed position (could make draggable in future)

---

## Future Enhancements

Could add later:

1. **Statistics Display**
   - Average offset
   - Standard deviation
   - Consistency score

2. **Unstable Rate** (osu! metric)
   - Measures timing consistency
   - Lower = more consistent

3. **Offset Calibration**
   - If consistently off, adjust global offset
   - Compensate for display/audio lag

4. **Position Options**
   - Top, bottom, left, right
   - Draggable/resizable

5. **Hit Distribution Graph**
   - Histogram of timing
   - Show most common offset

---

## Troubleshooting

### Meter Not Showing:
**Check:**
1. Is `ENABLED: true` in GameConfig.js?
2. Any console errors?
3. Is game loaded after changes?

**Fix:**
- Refresh browser (Ctrl+F5)
- Check GameConfig.js syntax

### Dots Off Screen:
**Check:**
- What's `MAX_OFFSET_DISPLAY`?
- Are you hitting very early/late?

**Fix:**
```javascript
MAX_OFFSET_DISPLAY: 200,  // Increase from 150
```

### Too Many Dots:
**Fix:**
```javascript
MAX_MARKERS: 15,  // Reduce from 30
```

### Dots Fade Too Fast:
**Fix:**
```javascript
MARKER_FADE_TIME: 3000,  // Increase from 2000
```

### Bar Too Small:
**Fix:**
```javascript
WIDTH: 600,   // Increase from 400
HEIGHT: 30,   // Increase from 20
```

---

## Testing Checklist

After enabling:

- [ ] Meter appears at bottom of screen
- [ ] Center line is visible
- [ ] Timing zones show (if enabled)
- [ ] Dots appear when hitting notes
- [ ] Dots are color-coded correctly
- [ ] Dots fade out after 2 seconds
- [ ] Early hits appear left of center
- [ ] Late hits appear right of center
- [ ] Perfect hits appear on center line

---

## Example Use Cases

### Case 1: Improving Accuracy
**Before:** 85% accuracy, don't know why
**With Meter:** See you're consistently hitting 20ms late
**Action:** Adjust timing, press earlier
**Result:** 92% accuracy

### Case 2: Learning New Song
**Before:** Missing lots of notes
**With Meter:** See you're hitting all over the place
**Action:** Slow down (use AR 1), focus on consistency
**Result:** Better pattern recognition

### Case 3: High AR Practice
**Before:** Can't react fast enough at AR 5
**With Meter:** See your timing is actually good when you do hit
**Action:** Keep practicing reactions, timing is fine
**Result:** Confidence boost, keep working on speed

---

## Summary

The **Hit Error Meter** gives you instant visual feedback on timing accuracy:

**Benefits:**
- ✅ See timing mistakes in real-time
- ✅ Identify patterns (early vs late)
- ✅ Improve faster with feedback
- ✅ Verify hit detection works
- ✅ Similar to osu! experience

**Customization:**
- Fully configurable in GameConfig.js
- Can be disabled if you don't want it
- Adjust size, position, behavior

**Usage:**
- Play normally
- Watch the dots
- Adjust your timing
- Get better!

---

**Status:** ✅ IMPLEMENTED AND READY
**Test It:** Load game and play any song
**Disable:** Set `ENABLED: false` in GameConfig.js
