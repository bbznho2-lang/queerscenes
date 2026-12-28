import { useEffect, useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  content: { id: string; title: string; tag?: string | null; year?: number | null; synopsis?: string | null };
  onSaved?: () => void;
}

const EditDetailsDialog = ({ open, onOpenChange, content, onSaved }: Props) => {
  const [tag, setTag] = useState("");
  const [year, setYear] = useState("");
  const [synopsis, setSynopsis] = useState("");
  const [saving, setSaving] = useState(false);
  const currentContent = useRef(content);
  currentContent.current = content;

  useEffect(() => {
    if (!open) return;
    const content = currentContent.current;
    setTag(content.tag || "");
    setYear(content.year ? String(content.year) : "");
    setSynopsis(content.synopsis || "");
  }, [open, content.id]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await (supabase as any)
        .from("contents")
        .update({
          tag: tag.trim() || content.tag,
          year: year.trim() ? Number(year.trim()) : content.year,
          synopsis: synopsis.trim() || null,
        })
        .eq("id", content.id);
      if (error) throw error;
      toast.success("Details updated");
      onSaved?.();
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err.message || "Could not save details");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="qs-modal max-w-lg max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground">Edit details</DialogTitle>
          <DialogDescription>
            Genre, year and synopsis shown in the Details tab of <span className="font-semibold">{content.title}</span>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Genre</Label>
              <Input
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="Romance, Drama"
                className="qs-input"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Year</Label>
              <Input
                value={year}
                onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="2024"
                inputMode="numeric"
                className="qs-input"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Synopsis</Label>
            <Textarea
              value={synopsis}
              onChange={(e) => setSynopsis(e.target.value)}
              rows={5}
              placeholder="What is this title about?"
              className="qs-input"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button className="flex-1 qs-btn-primary" onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
              Save details
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default EditDetailsDialog;
