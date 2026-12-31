# V11 verification
Desktop Chromium / software WebGL. V11 is an extension of the V10 codebase; this is targeted regression testing, not a complete campaign playthrough.

- 30 hull collision approaches on foot and in EVA.
- Earth terrain: 288,000 finite elevation samples across five landing normals.
- Mars base, solar, lab, analysis, drive and extra-galactic sample progression logic.
- V11 controlled browser test: fresh first orbit scan, interaction with Reyes even close to the ship, real dialogue acceptance via click, orbital vault progression, rejection of remote trade, physical merchant interaction, actual highlighted Buy Metal button purchase, real highlighted Workshop card and lamp installation button clicks, price deduction, and submerged environment.
- Economy test: local stock, finite quotas, sale price, rare-material distinction.
- V10 terrain, flight, missions, water and ship systems preserved. No hardware benchmark on the target Intel GPU, exhaustive generated-world test or full manual story playthrough.
- NPC pressure-suit meshes are original procedural models, not scan-quality realistic faces.
- Standalone HTML smoke test passed offline: opening audio, captions, real keyboard orbit scan, chart pin, movement, checkpoint and recovery after invalid autosave. Final changes after browser QA were small UI/text and market stock adjustments; full campaign has not been replayed.
