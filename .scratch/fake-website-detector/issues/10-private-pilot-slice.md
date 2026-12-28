# 10: Private pilot readiness slice

**What to build:** The owner can open the MVP to a small invited tester group and observe that the complete scan flow remains protected, private, understandable, and within the agreed false-alarm threshold.

**Blocked by:** 09: Evaluation and result UX slice

**Status:** completed locally; hosted DNS and credentials remain external deployment inputs

- [x] The pilot package defines explicitly invited tester access and a shared invite secret.
- [x] Web and worker endpoint protections and worker isolation are implemented and documented.
- [x] Pilot privacy checks confirm ephemeral cleanup and reject URL/screenshot feedback.
- [x] The fixture evaluation has a 0% false-positive pilot gate and reports missed detections.
- [x] Tester feedback is collected only as bounded, privacy-safe text without URLs or screenshots.
- [x] The pilot package documents known limitations and makes no public-launch promise.
