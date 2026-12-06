import {createBackend as createLegacyBackend} from './api.mjs';
import {createSupabaseBackend,supabaseConfigured} from './supabase-api.mjs';
// Explicit configuration selects Supabase. A failed cloud connection never
// silently falls back to divergent local writes.
export function createBackend(options){return supabaseConfigured()?createSupabaseBackend(options):createLegacyBackend(options);}
