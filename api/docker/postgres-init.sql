-- Dijalankan sekali saat volume Postgres pertama kali dibuat.
-- Database terpisah untuk test e2e (di-reset otomatis oleh test/setup/global-setup.ts).
CREATE DATABASE chibi_test OWNER chibi;
