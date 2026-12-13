# PHASE 8 — Dashboard, Learning Map & Gamification

Bạn là Codex triển khai đúng một phase của DeutschQuest. Đọc AGENTS.md, docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md và docs/REQUIREMENTS.md, PROGRESS/TASKS/HANDOFF/DECISIONS và kiểm tra repo/git diff trước. Giữ nguyên stack, 0 VND service fee, dữ liệu và quy tắc security; báo cáo bằng tiếng Việt. Không tự chuyển sang phase sau; nếu prerequisite chưa đạt, xử lý phần độc lập và báo blocker. Không tự ý deploy/commit/push/billing/xóa dữ liệu.

## Objective
Cá nhân hóa hành trình học vui nhưng không cản trở người học.

## Prerequisites
Phases 3–7A/7B real events/content (live AI may be separately BLOCKED); Phase 2 design; reward and streak ADR.

## Scope
Dashboard, map A1–B2, learning path, recommendations and gamification.

## Implementation Tasks
Compute daily summary from idempotent events; continue learning, due review, weak grammar, accuracy, streak, quest, level; map Việt Nam→Frankfurt→Köln→Hamburg→München→Stuttgart→Leipzig→Dresden→Berlin→Ausbildung; free navigation; rewards XP/Münzen/achievement/inventory/shop/outfits/streak freeze with atomic event IDs; original Fritz poses, reduced-motion feedback; recommendation rules based on reviewed history.

## Technical Requirements
No real-money purchase, ads, forced lives or forced unlock; virtual rewards ledger atomic/no negative balance; timezone calendar explicit; no query full history for dashboard; summaries can reconcile from events with bounded job.

## Files/Modules
features/dashboard, learning, gamification, mascot; backend Stats/Rewards/Recommendations; assets.

## Data Requirements
Actual progression from completed learning; A2–B2 unfinished content labelled roadmap; no fabricated stats.

## UI/UX Requirements
Adventure map, mobile scroll, concise daily plan, clear resume CTA, positive supportive mascot, accessible status icons, dark mode.

## Acceptance Criteria
Dashboard reflects real review/translation; duplicate event no XP double; streak boundaries/freeze correct; shop purchase atomic; no locked lesson; screenshot review and measurable read/write costs.

## Testing Checklist
xUnit XP/quest/streak/timezone/reward ledger and concurrency, RTL states, Playwright journey and rewards, offline sync replay, accessibility and performance.

## Definition of Done
Working dashboard/map/rewards and recommendation evidence; unavailable content honest.

## Expected Output
Dashboard and map, reward ledger, cost model update, screenshots.

## Documentation Updates
DESIGN_SYSTEM, DATABASE_SCHEMA, API_SPECIFICATION, FREE_TIER_BUDGET, TESTING, PROGRESS, TASKS, HANDOFF

## V2 personalization and sessions
P08-01 LearningAnalytics/Mastery/Weakness, P08-02 Recommendation/DailyLearningPlan, P08-03 dashboard/map, P08-04 rewards, P08-05 Custom Study Session and retention summaries. Read 12_LEARNING_ALGORITHMS_PROMPT.md and 15_DATA_RETENTION_PROMPT.md. Separate skills, confidence, minimum evidence, trend, hints and confirmed outcomes; unknown not weak, no AI-only promotion. Normalized 35/30/20/15 baseline, cold start, mixed new/review/strong topics, current Kapitel, configurable weights, reason/override, no AI needed. Custom session duration/counts/topic/exclusions, pause/resume offline, results/time/errors/XP/mastery change/next recommendation. Idempotent stats and monthly summaries, safe archive preview. Acceptance: seeded weakness example, no two-success mastery, duplicate events no changes, chapter switch and filters, configurable weights, cold-start, balanced distribution, time/count conflicts, no forced listening, pause across reload and offline. Test all LA scenarios and retention budget; update LEARNING_ALGORITHMS, RECOMMENDATION_ENGINE, DATA_RETENTION and matrix.
## V2 task protocol
Read docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md, root AGENTS.md, current traceability and status; select one or more small task IDs with prerequisites met. Update implementation/verification status, test IDs/evidence and handoff after each task. Follow canonical precedence; independent work may proceed when a separate gate is blocked, but never mark dependent gate passed. No unapproved commit/push/deploy/billing/cloud changes. Report error categories and actual evidence.

## Gate & final report
Ghi rõ PASS/FAIL/NOT RUN/BLOCKED theo tiêu chí, lệnh test thực chạy, kết quả đo được, file thay đổi, screenshot/artifact path nếu có, chi phí/security/data impact, giới hạn và next task. Cập nhật docs trước khi kết thúc. Chỉ đánh dấu Done khi có bằng chứng; không tự chuyển phase.
