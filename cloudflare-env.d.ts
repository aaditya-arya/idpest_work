declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    INITIAL_ADMIN_PASSWORD_HASH?: string;
    BUCKET?: R2Bucket;
  }
}
