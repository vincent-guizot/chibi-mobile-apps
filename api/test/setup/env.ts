/** Environment untuk test e2e. Database terpisah: TEST_DATABASE_URL. */
import 'dotenv/config';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://chibi:chibi@localhost:5432/chibi_test';
process.env.JWT_ACCESS_SECRET = 'test-secret-yang-panjangnya-lebih-dari-32-karakter';
process.env.JWT_ACCESS_TTL = '15m';
process.env.MEDIA_DRIVER = 'local';
process.env.MEDIA_LOCAL_DIR = 'uploads-test/.private';
process.env.MAIL_DRIVER = 'log';
process.env.VAPID_PUBLIC_KEY = '';
process.env.VAPID_PRIVATE_KEY = '';
process.env.JOBS_ENABLED = 'false';
process.env.COOKIE_SECURE = 'false';
process.env.PUBLIC_API_URL = 'http://localhost:3100';
process.env.CORS_ORIGINS = 'http://localhost:3105';
