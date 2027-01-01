"use server";

import { cookies } from "next/headers";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase/config";
import { recoveryClient } from "@/lib/supabase/recovery";

async function recovery() {
  return recoveryClient(SUPABASE_URL, SUPABASE_ANON_KEY, await cookies());
}

export async function requestReset(email: string) {
  return (await recovery()).request(email);
}

export async function verifyReset(code: string) {
  return (await recovery()).verify(code);
}

export async function changePassword(id: string, password: string, confirm: string) {
  return (await recovery()).change(id, password, confirm);
}

export async function cancelReset() {
  (await recovery()).clear();
}
