import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("drizzle/migrations/0031_validate_comment_reply_title.sql", "utf8");
describe("comment reply database protection", () => {
  it("validates the parent title before creating a comment", () => {
    expect(sql).toContain("p.id = NEW.parent_id AND p.content_id = NEW.content_id");
    expect(sql).toContain("BEFORE INSERT ON public.content_comments");
    expect(sql).toContain("ERRCODE = '23514'");
  });
  it("scopes notification recipients to the same title independently", () => {
    expect(sql).toContain("WHERE id = NEW.parent_id AND content_id = NEW.content_id");
    expect(sql).toContain("v_parent_author <> NEW.user_id");
  });
  it("does not rewrite existing comments or delivered messages", () => {
    expect(sql).not.toMatch(/(?:UPDATE|DELETE FROM) public\.(content_comments|direct_messages)/i);
  });
});