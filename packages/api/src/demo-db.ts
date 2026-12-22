// Loads the real migrations and seed into an in-process Postgres (PGlite) for tests and the browser demo.
// Order matters: the stub stands in for Supabase's auth schema and roles; it is never applied to Supabase.
export const DEMO_SQL_FILES = [
  'test-support/supabase_stub.sql',
  'migrations/0001_init.sql',
  'migrations/0002_discovery.sql',
  'migrations/0003_ops_tables.sql',
  'migrations/0004_order_transitions.sql',
  'migrations/0005_auth_hooks.sql',
  'migrations/0006_slots.sql',
  'migrations/0007_place_order.sql',
  'migrations/0008_set_order_status.sql',
  'migrations/0009_save_address.sql',
  'migrations/0010_record_bill.sql',
  'migrations/0011_record_pick.sql',
  'migrations/0012_rider_cash_supplier.sql',
  'migrations/0013_zone_for_pin.sql',
  'migrations/0014_my_addresses.sql',
  'migrations/0015_my_orders.sql',
  'migrations/0016_order_detail.sql',
  'migrations/0017_edit_order.sql',
  'migrations/0018_order_detail_bill.sql',
  'migrations/0019_rate_order.sql',
  'migrations/0020_hook_security_definer.sql',
  'migrations/0021_profile_phone_format.sql',
  'migrations/0023_failed_delivery.sql',
  'migrations/0024_rider_stop.sql',
  'migrations/0025_rider_cash_day.sql',
  'migrations/0026_board_day.sql',
  'migrations/0027_assign_riders.sql',
  'migrations/0028_pick_order.sql',
  'migrations/0029_pick_undo.sql',
  'migrations/0030_stock_rules.sql',
  'migrations/0031_answer_missing.sql',
  'migrations/0032_staff_order_detail.sql',
  'migrations/0033_phone_order.sql',
  'migrations/0034_list_orders.sql',
  'migrations/0036_lists_to_bill.sql',
  'migrations/0037_order_detail_list.sql',
  'migrations/0038_cleanup_lists.sql',
  'migrations/0039_saved_lists.sql',
  'migrations/0040_notify.sql',
  'migrations/0041_monthly_reminder.sql',
  'migrations/0042_catalogue_admin.sql',
  'migrations/0043_catalogue_reads.sql',
  'migrations/0044_product_images.sql',
  'migrations/0045_photo_count.sql',
  'migrations/0046_stock_alert_rpc.sql',
  'migrations/0047_merch_admin.sql',
  'migrations/0048_manage_addresses.sql',
  'migrations/0049_my_account.sql',
  'migrations/0050_shop_contact.sql',
  'migrations/0051_product_detail_more.sql',
  'migrations/0052_cart_quote_stale.sql',
  'migrations/0053_page_limits.sql',
  'migrations/0054_line_caps.sql',
  'migrations/0055_audit_fixes.sql',
  'migrations/0056_shop_location.sql',
  'migrations/0057_rider_tracking.sql',
  'seed.sql',
] as const;

interface ExecLike { exec(sql: string): Promise<unknown> }

/** readFile gets a path from DEMO_SQL_FILES (relative to supabase/) and returns its text. */
export async function loadDemoDatabase(db: ExecLike, readFile: (path: string) => Promise<string>, onStep?: (path: string) => void) {
  for (const f of DEMO_SQL_FILES) {
    onStep?.(f);
    let sql = await readFile(f);
    // gen_random_uuid() is built into Postgres 13+, so the demo skips the pgcrypto extension (saves 1.1 MB in the browser).
    sql = sql.replace(/create extension if not exists pgcrypto;/gi, '');
    await db.exec(sql);
  }
}
