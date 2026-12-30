# Understanding Section Studio

## The height control

Start with the first exercise at 140 cm. Focus the slider, press Tab, then Enter. Read 141 cm in the output and the source. Use the button to score the answer. Switch to Review, then Practice, and repeat the edit.

- In `app/HeightControl.tsx`, a slot is a placeholder in the shadow tree. It displays a child of the host without moving the real input. The label and form control stay in the document together. The open root allows inspection in developer tools.
- The browser implements bounds, a numeric step and keyboard actions for the range. A script calling stepUp or stepDown must also signal a change. The input listener passes the number into React. Trace the change through replaceToken in `app/page.tsx` and the reducer in `lib/workspace.ts`. A revision change invalidates the prior score.
- The adjacent buttons keep their place in the tab order at the endpoints. They announce unavailability. The native range clamps steps to its bounds. Reaching a limit produces no change event. Keep the disabled explanation and behavior consistent.
- An observer handles a change from the editor, which can update the value without moving the slider directly. Review and Practice remove and reconnect the control. The observer and input listener are released on disconnect.
- At a narrow width the readout sits beside the label, leaving the next row for the range. The tests check each target against a 24 CSS pixel floor. Review the [target size guidance](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) and the visible focus indicator in the screenshots.

### Practice and interview questions

**What goes wrong if the shadow tree creates its own input?** The old label would point at a different element and any pre-hydration focus or value could be lost. Show the input in the raw response, then locate the same input after the custom element registers.

**What does zero automated violations mean?** The scanner reported none on the selected row under four test conditions. It also reported two incomplete rules. Try magnification, a screen reader and forced colors before drawing broader conclusions. In particular, check spoken button names and whether updates to the readout are announced too frequently.

**How would you debug a step that changes the number but leaves the scene stale?** Compare the native value, emitted input event, source line and current revision. Temporarily disable the event dispatch. The production-browser test should fail when it waits for the new source line.

**What would you change next?** Add a five-centimeter step mode. Derive both accessible names from the step, test a starting value that falls between steps and preserve native arrow behavior. Run both test suites and describe the tradeoff between fast jumps and precision.

## Saving and reopening a cut

A bookmark describes where to look. A score describes what happened there. The archive preserves the bookmark so a user can try again after reloading. It deliberately leaves the score and solved flags out of the database.

1. Choose 141 cm in Overlap. A spans [20,175), B spans [125,260) and C ends at 110. A and B intersect. The same height is not a solution for all presets.
2. In [Saved.tsx](app/Saved.tsx), follow the saved check into an empty HTTP PUT. Inspect the request in a browser. Why send a preset and a height? The validator can enumerate three presets and 301 heights. Arbitrary source would create an unbounded input space and could contain personal text.
3. In [slices.ts](lib/slices.ts), read the host, origin, body and parameter checks. In [store.ts](lib/store.ts), step through the single-document upsert. The unique ID for this position is `v1:overlap:141`. See how a retry leaves the first save time unchanged.
4. Read the list from the database. The compound index supports sorting by time and breaking ties by ID. A matching single-position cache entry can avoid the document lookup for two minutes. The client still reconstructs a fresh draft. Editing invalidates the replay message by revision.

### Explain the evidence

**Why does concurrent saving create one record?** Every request targets the same indexed ID. A single-document write initializes the fields only on insertion. Compare the 201 and 200 responses with an independent document count. A duplicate-key race is treated as a repeat only after checking for the matching document.

**What did the experiment measure?** The [live test](tests/archive-live.ts) ran 16 simultaneous local requests for the same key with one temporary MongoDB process. It found one creation, 15 repeats and one stored document. That establishes the result for this workload. It does not establish high throughput, replication safety or exactly-once delivery.

**Would a cache always help?** For a catalog of 903 positions, a single indexed lookup may be simpler. A miss adds a round trip. Measure latency distributions and hit rate under representative read patterns before deciding. A stale cache is possible after resetting the database. Namespace it by instance and geometry edition in a larger system.

**What breaks if the cache stops?** Trace the connection error to the database fallback. Simulate a malformed entry in [the tests](tests/slices.test.ts). A cache miss with an unavailable database returns HTTP 503. Saved positions never replace a checked score. An unavailable local archive must not block the rest of the exercise.

### Practice before an interview

- Reproduce the browser exercise from the README and sketch both a cold and warm read. Show that a page refresh loses the tab history but preserves saved cuts.
- Set the wrong cache port and compare the replay status. Then disable the database port and verify that Review still works in memory. Explain why Next may expose an empty request body as a readable stream.
- Add pagination to the recent list. Test a tie in save times and verify that no keys are lost or repeated. Explain why a timestamp-only cursor is insufficient.
- Design a shared service on paper. Discuss authentication, authorization scoped by tenant, tenant-specific indexes, retention and how to keep cache entries isolated. Keep this exercise on loopback.

Read [MongoDB atomicity](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/), [Node driver indexes](https://www.mongodb.com/docs/drivers/node/current/indexes/), [Redis client connections](https://redis.io/docs/latest/develop/clients/nodejs/connect/) and [Garnet setup](https://microsoft.github.io/garnet/docs/getting-started).

## Practice and geometry

This example explores a problem in interactive software. How can a text editor, a graphical model and an asynchronous checker keep describing the same work? The activity uses invented blocks. It measures whether a plane intersects a requested set of blocks. It does not measure aptitude, diagnose anything or validate an assessment.

Before discussing it, run the exercise, change a rule yourself, explain the failure in a test and fix it. Describe your own contribution accurately.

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


## Comparing attempts

Start with a small question. What changed between two cuts of the same geometry? The right-hand result must still belong to that geometry even after you change exercises or filter the list.

1. Check the first example before editing. Change 90 cm to 141 cm and check again. Switch to Isolation and check its default height. Compare the first attempt. Expect a change of +51 cm, with B entering and C leaving.
2. In [app/page.tsx](app/page.tsx) follow the call to `makeStore`. It runs for each mounted studio. A module-level store could allow unrelated requests to share mutable session state during server rendering.
3. In [lib/session.ts](lib/session.ts) trace `practiceChanged` to the existing reducer. A late HTTP response must still match the pending revision, source and lesson. No controller, promise or WebGL resource goes into Redux.
4. Inspect the memoized `review` selector. A saved revision is a stable ID across inserts and filters. The displayed row number can change after eviction. The comparison uses the complete history before filtering and computes entered and exited blocks as set differences. The simple bounded scan checks at most 30 by 30 rows. For a larger history, index the latest revision by lesson on one pass.
5. In [app/History.tsx](app/History.tsx) press Enter on Compare. Switch filters and replay a failed attempt. Explain which state lives in the store and why focus and canvas handles stay with components. Bootstrap utilities handle layout here. No JavaScript widget dependency is needed.

**Debugging exercise.** Modify the selector to look at the first visible item. Run `node --test tests/session.test.ts`. Explain the failure when a successful result is filtered out. Restore the selector and check that the result clears after the 31st attempt evicts the original baseline.

**Modification exercise.** Add a filter for one lesson with a clear button. Keep comparison stable across unrelated edits, cover stale identifiers, run the type check and build, then repeat the keyboard and 375 px browser run.

**Interview question. Why move this data into Redux?** The editor, progress indicators and review panel all use the same versioned attempts. Redux Toolkit centralizes transitions and makes comparisons testable without mounting the WebGL renderer. Local state remains simpler for a single panel's transient controls.

**Follow-up. What do the measurements prove?** The tests verify 90 to 141 cm, replay at 90 cm, a hidden comparison target and isolation after reload in two browsers. These are functional checks. They do not measure network throughput or the rendering cost of Redux.

[Redux Toolkit in Next.js](https://redux.js.org/usage/nextjs) · [Reducer and store tests](https://redux.js.org/usage/writing-tests) · [Bootstrap CSS options](https://getbootstrap.com/docs/5.3/getting-started/contents/) · [Playwright locators](https://playwright.dev/docs/locators)
