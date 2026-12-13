# Firestore và Dexie · bản nháp

Root users/{uid}, settings/main. Các collection dự kiến gồm decks, vocabulary, customWords, reviewCards, reviewHistory, grammarProgress, translationAttempts, mistakes, notes, bookmarks, dailyStats, studySessions, achievements, inventory, aiUsage. Bổ sung operationReceipts/{operationId}, syncChanges/{changeId}, contentDrafts, monthlyStats, devices và checkpoint theo UID. Giữ revision, schemaVersion, updatedAt từ server. Attempt/event giữ contentVersion, skill, rubric/generation version khi áp dụng. Tránh mảng tăng vô hạn.

Thẻ ôn dùng ID ổn định theo wordId + skill. Sự kiện ôn giữ rating, occurredAt và receivedAt, phiên bản thuật toán. Lịch server là chuẩn, lịch offline là tạm. Index dự kiến cho dueAt + ID, updatedAt + changeId, attempts theo item + thời gian. Kiểm index và chi phí tại emulator/console trước khi chốt.

Dexie có pack và manifest cho nội dung công khai, namespace riêng theo UID cho personal cache, outbox, cursors, conflicts và backup staging. Từ điển tĩnh mang source/snapshot/sense/license/reviewStatus. Mỗi phiên học ghim phiên bản nội dung.
