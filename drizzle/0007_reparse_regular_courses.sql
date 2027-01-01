-- 名單規則改變（排除停開的課）：清空 ETag，讓下次檢查重新解析來源檔
UPDATE `regular_courses_sync` SET `etag` = '', `checked_at` = '';
