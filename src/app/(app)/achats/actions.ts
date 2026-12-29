"use server";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { validate, type Purchase } from "@/lib/purchases";
export async function save(p: Purchase) {
  if (process.env.ASCO_PURCHASE_PREVIEW === "1")
    return "Aperçu local uniquement.";
  const error = validate(p);
  if (error) return error;
  const db = await createClient();
  const result = await db.rpc("save_material_purchase", {
    payload: p,
    expected: p.revision,
  });
  if (result.error)
    return result.error.code === "23505"
      ? "Cet achat ou ce justificatif existe déjà pour ce fournisseur."
      : result.error.message;
  for (const path of ["/achats", "/matiere-premiere", "/tresorerie", "/"])
    revalidatePath(path);
  return "";
}
