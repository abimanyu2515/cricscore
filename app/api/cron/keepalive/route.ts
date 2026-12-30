import { handleSchedule } from '@vercel/schedules'
import { supabaseAdmin } from '@/lib/supabase'

// Private scheduled function (Vercel Schedules, `schedule/v1beta` trigger).
// Runs a tiny read query daily so the Supabase free-tier project is never
// considered inactive for 7 days and paused. Read-only and idempotent, so
// duplicate or overlapping deliveries are harmless.
export const POST = handleSchedule(async (metadata) => {
  const { error } = await supabaseAdmin.from('players').select('id').limit(1)

  if (error) {
    // Thrown errors show up as a 500 in the schedule's execution history.
    throw new Error(`Supabase keep-alive query failed: ${error.message}`)
  }

  console.log(
    `[keepalive] ${metadata.name} run ${metadata.executionId} ok (scheduled ${metadata.scheduledAt.toISOString()})`
  )
})
