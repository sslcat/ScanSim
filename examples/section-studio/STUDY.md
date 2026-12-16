# Understanding Section Studio

I built this example with Codex assistance to investigate a problem in interactive software. How can a text editor, a graphical model and an asynchronous checker keep describing the same work? The activity uses invented blocks. It measures whether a plane intersects a requested set of blocks. It does not measure aptitude, diagnose anything or validate an assessment.

Codex helped implement the example, collect local timings and design and run the checks. Before discussing it, run the exercise, change a rule yourself, explain the failure in a test and fix it. Describe your own contribution accurately.

## Start with a paper example

A block extending from 125 to 260 cm occupies heights at and above 125 but below 260. It intersects the plane at 125, and misses at 260. A horizontal cut can therefore be tested with two integer comparisons per block. Sorting or a graphics card is unnecessary for this test. Rendering the scene and deciding correctness are separate jobs.

Draw the three intervals from the Overlap source. A spans [20, 175), B spans [125, 260) and C spans [45, 110). The target is exactly A and B. Their common interval is [125, 175), which is already disjoint from C. Test 124, 125, 174 and 175. Look at the missing and extra labels in each case. Then put the lines in a different order. Should that change anything?

## Walk the code in order

1. Start at [the parser](lib/program.ts). A token is a word and its start and end offsets. A parsed block retains its ID and row. A valid draft gives a typed scene. An invalid one gives a line and diagnostic. The parser never evaluates JavaScript. The slider can replace just the number after `slice`, preserving spaces and comments.
2. Inspect [the reducer](lib/workspace.ts). A reducer is a pure function from current state and an action to the next state. A user edit, exercise switch or restore advances the revision and clears obsolete pending work. Choosing a solid only changes selection. Feedback and history are separate. Evicting a solved attempt from the 30-entry list must leave its solved flag intact.
3. Read [the page](app/page.tsx) and [editor bridge](app/Source.tsx). React owns one source draft per exercise. CodeMirror owns editor-specific state such as selection. Its listener reports edits and selection changes. When the slider moves, an effect compares the old and new text and dispatches only the different range. Equality checks prevent repeated updates. Selection transactions opt out of the undo history. A ref gives long-lived listeners access to current callbacks.
4. In [the scene](app/World.tsx), Three.js maps centimetres to metres. An orthographic camera keeps distant objects the same apparent size as nearby ones. A pointer inside the canvas becomes a pair of coordinates from −1 to 1. Use x = 2 × (clientX − left) / width − 1 and y = 1 − 2 × (clientY − top) / height. The y axis flips because screen coordinates grow down. The nearest intersected block mesh supplies the stable ID. The transparent plane is excluded from picking. Active camera motion and resizes redraw the model. Unmounting releases controls, observers, listeners and GPU resources.
5. Follow [the POST route](app/api/score/route.ts) into [the request reader](lib/handler.ts) and [the evaluator](lib/lessons.ts). The handler enforces the JSON type and counts bytes while reading. A malformed request, oversized body and invalid scene have distinct responses. The server reconstructs geometry and compares its canonical key to the initial arrangement. The learner controls the source and cannot supply their own result. The slice height is deliberately excluded from that key.
6. In the browser, a successful response must match the pending slug and revision, with the original draft still current. An abort signal saves client work, but a response may already be in flight. The reducer provides the final guarantee. A failed check leaves the draft available for a fresh attempt.

## What the measurements mean

[The benchmark](tests/benchmark.ts) first checks point-array equality. The cached version retains up to eight wall samples in a map keyed by bay count. The slice changes often, the walls rarely change, and spacing is fixed. Reusing the samples avoids regeneration but costs memory and still requires a scan of the points. If spacing becomes configurable it must be in the key, and the key space will need a limit.

Local medians for 120 input pairs were 2.0058 ms for regeneration plus clipping and 0.0376 ms when reusing samples. Chrome and Firefox saw p95 input-to-observed-text delays of 17.1 and 18 ms over 36 inputs each. A frame callback detects the DOM update. It cannot prove the pixels have reached a monitor. See the [method and hardware](README.md#verification-and-measurements) and [observations](results/benchmark.json). Inspect the timings on your hardware and explain why end-to-end work did not improve in proportion to the isolated function.

## Debugging exercises

- Add a comment and extra spaces before the slice value. Drag the slider. Break in `replaceToken`. Verify that unrelated characters survive. Try an invalid coordinate and restore it.
- Delay a score response in [the browser test](tests/browser.ts). Move to a second exercise, then switch back before releasing the response. Log only the slug and revision. Confirm that the counter and review list do not change. Explain why comparing source strings alone could accept a stale response.
- Temporarily make the top face inclusive. Run `npm test` and find the first failing boundary. Restore the rule. The 903 checks cover all integer heights for the supplied layouts, not all possible scenes.
- Disable WebGL locally and use the inspector to navigate. The elevation discards depth. Try a layout with the same x and distinct z positions. Identify what the fallback loses and propose a second view.
- Add a fourth activity with an independently derived answer interval, keep the same three IDs and test every integer height. Run the type check, the node suite, a fresh production build and both browsers. Check keyboard control and narrow screens.

## Interview rehearsal

**Why retain the text rather than regenerating it from the scene?** The source includes formatting and comments. It also represents useful intermediate states that do not parse yet. I preserve the draft and derive a scene when possible.

**Why keep a separate server check?** It gives a consistent rule regardless of how the user changes the UI. This local tool still exposes the answers and permits repeated tries. For a real assessment I would need domain review, validated scoring, access controls, explicit data handling rules and evidence of accessibility before making broader claims.

**What if the response is lost after the server processes the request?** The endpoint is a pure calculation with no stored attempt. Retrying repeats computation. Durable attempts would need an attempt identifier, a uniqueness constraint and a way to retrieve the previously saved outcome.

**What would change in a CAD editor?** Three block IDs and a linear raycast are enough here. Larger scenes would need profiling, stable entity IDs across edits, selective geometry invalidation, faster picking and careful numerical tolerances. This example does not implement a CAD geometry kernel.

**How would you investigate a slow drag?** Separate parsing, geometry, React work, buffer upload and paint with a trace. Compare long frames and allocation patterns before moving work into a worker. Account for transfer and synchronization overhead.

**Advanced follow-up.** Design a revision-aware worker protocol for expensive previews. Decide how to bound queued changes, release obsolete buffers and ensure only the latest result reaches the screen. Test delayed, missing and out-of-order replies. This is an exercise for further work.

## References

[CodeMirror changes](https://codemirror.net/examples/change/) · [CodeMirror guide](https://codemirror.net/docs/guide/) · [React effects](https://react.dev/reference/react/useEffect) · [Three.js raycasting](https://threejs.org/docs/pages/Raycaster.html) · [Next.js route handlers](https://nextjs.org/docs/app/getting-started/route-handlers) · [Playwright browsers](https://playwright.dev/docs/browsers)
