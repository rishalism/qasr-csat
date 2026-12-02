import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { StaffRole } from "@/lib/types";

export interface Staff {
  id: string;
  email: string | null;
  fullName: string;
  role: StaffRole;
  /** null = all outlets */
  outletIds: string[] | null;
}

/** Current staff member, cached per request. Redirects to login when absent. */
export const getStaff = cache(async (): Promise<Staff> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) redirect("/admin/login");
  const { data: profile } = await supabase
    .from("profiles")
    .select("user_id, full_name, email, role")
    .eq("user_id", uid)
    .maybeSingle();
  if (!profile) redirect("/admin/login?error=no-access");
  let outletIds: string[] | null = null;
  if (profile.role === "outlet_manager") {
    const { data } = await supabase.from("outlet_managers").select("outlet_id").eq("user_id", uid);
    outletIds = (data ?? []).map((r) => r.outlet_id);
  }
  return { id: uid, email: profile.email, fullName: profile.full_name, role: profile.role, outletIds };
});

/** For route handlers: returns null instead of redirecting. */
export async function getStaffOrNull(): Promise<Staff | null> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return null;
  return getStaff();
}

export async function requireRole(...roles: StaffRole[]): Promise<Staff> {
  const staff = await getStaff();
  if (!roles.includes(staff.role)) redirect("/admin?error=forbidden");
  return staff;
}

export const canManage = (s: Staff) => s.role === "super_admin";
export const canSeeAllOutlets = (s: Staff) => s.role !== "outlet_manager";
