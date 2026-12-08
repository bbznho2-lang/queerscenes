// Account identity comes only from Auth, never from caller-editable profiles.
export function deletionEmail(user: { email?: string | null; email_confirmed_at?: string | null }, requireVerified = false): string | null {
  if (requireVerified && !user.email_confirmed_at) return null;
  return user.email?.trim().toLowerCase() || null;
}

// Remove private messages and revoke already-issued bearer links. Shared files
// move to a new path so remaining recipients keep their attachment.
export async function cleanupAccountMedia(client: any, userId: string) {
  const paths = new Set<string>();
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await client.from("direct_messages")
      .select("id, media_url")
      .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
      .order("id").range(offset, offset + 499);
    if (error) throw error;
    for (const row of data || []) if (row.media_url) paths.add(row.media_url);
    if ((data || []).length < 500) break;
  }
  const bucket = client.storage.from("dm-media");
  for (const path of paths) {
    const { data: remaining, error } = await client.from("direct_messages")
      .select("id").eq("media_url", path)
      .neq("sender_id", userId).or(`recipient_id.neq.${userId},recipient_id.is.null`).limit(1);
    if (error) throw error;
    if (remaining?.length) {
      const nextPath = `retained/${crypto.randomUUID()}/${path.split("/").pop()}`;
      const { error: moveError } = await bucket.move(path, nextPath);
      if (moveError) throw moveError;
      const { error: updateError } = await client.from("direct_messages")
        .update({ media_url: nextPath }).eq("media_url", path);
      if (updateError) {
        await bucket.move(nextPath, path);
        throw updateError;
      }
    } else {
      const { error: removeError } = await bucket.remove([path]);
      if (removeError) throw removeError;
    }
  }
  const { error: deleteError } = await client.from("direct_messages").delete()
    .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`);
  if (deleteError) throw deleteError;
}