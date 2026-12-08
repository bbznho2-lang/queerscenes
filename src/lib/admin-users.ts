import { loadAllPages } from "./load-all-pages";

// Never publish a partial user list as if it were the complete dashboard.
export function loadAdminProfiles<T>(client: any): Promise<T[]> {
  return loadAllPages<T>((from, to) => client
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .range(from, to));
}