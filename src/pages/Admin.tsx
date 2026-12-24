import { useState, useEffect, useMemo, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Users, BarChart3, Crown, Mail, Eye, Calendar, CreditCard, Trash2, ChevronLeft, ChevronRight, MessageCircle, MousePointerClick, Send, X, Search, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { loadAllPages } from "@/lib/load-all-pages";
import { loadAdminProfiles } from "@/lib/admin-users";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import SiteNoteAdmin from "@/components/SiteNoteAdmin";
import PaywallCustomizationsAdmin from "@/components/PaywallCustomizationsAdmin";
import SocialLinksAdmin from "@/components/SocialLinksAdmin";
import TitleRequestsAdmin from "@/components/TitleRequestsAdmin";
import OldTitlesAdmin from "@/pages/OldTitlesAdmin";
import CanceledSubscriptionsSection from "@/components/CanceledSubscriptionsSection";
import ReferralsSection from "@/components/ReferralsSection";
import { fetchTopContentRanking } from "@/lib/top-content";
import SubtitleRequestsAdmin from "@/components/SubtitleRequestsAdmin";
import PartnershipRequestsAdmin from "@/components/PartnershipRequestsAdmin";
import AdminSignIn from "@/components/AdminSignIn";
import { SP_TIMEZONE, spDayKey, formatSpDateTime, formatSpDate } from "@/lib/sp-time";
import { getCancellationReasonLabels } from "@/lib/cancellation-survey";
import { revokeSupporterByEmail } from "@/lib/revoke-supporter";


interface Profile {
  id: string;
  user_id: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  is_premium: boolean;
  premium_plan: string | null;
  premium_expires_at: string | null;
  created_at: string;
}

interface PendingSupporter {
  id: string;
  email: string;
  plan: string;
  premium_expires_at: string;
  status: string;
}

interface ClickStat {
  title: string;
  clicks: number;
}

interface AggregatedUserClick {
  user_name: string;
  user_email: string;
  content_title: string;
  episode_label: string;
  click_count: number;
  last_clicked_at: string;
}


const AdminStatsCards = ({ totalUsers, premiumUsers, totalClicks }: { totalUsers: number; premiumUsers: number; totalClicks: number }) => {
  const items = [
    { value: totalUsers, label: "Total users", color: "#ec4899" }, // pink
    { value: premiumUsers, label: "Supporters", color: "#2dd4bf" }, // teal
    { value: totalClicks, label: "Clicks", color: "#f59e0b" }, // amber
  ];
  return (
    <div className="grid grid-cols-3 gap-3 sm:gap-4">
      {items.map((it, idx) => (
        <motion.div key={it.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.08 }}>
          <Card className="bg-card border-border">
            <CardContent className="p-4 sm:p-5">
              <p
                className="font-extrabold leading-none tracking-tight"
                style={{ color: it.color, fontSize: "clamp(28px, 6vw, 40px)", fontFamily: "'Sora', system-ui, sans-serif" }}
              >
                {it.value}
              </p>
              <p className="text-xs text-muted-foreground mt-1.5">{it.label}</p>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  );
};

const Admin = () => {
  const { user, isAdmin, loading, signIn, signOut } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");
  const [pinChecking, setPinChecking] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setPinUnlocked(false);
    if (!user || !isAdmin) return;
    supabase.rpc("admin_pin_verified" as any).then(({ data }) => {
      if (!cancelled) setPinUnlocked(data === true);
    });
    return () => { cancelled = true; };
  }, [user?.id, isAdmin]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [pendingSupporters, setPendingSupporters] = useState<PendingSupporter[]>([]);
  const [activeSupporterCount, setActiveSupporterCount] = useState<number | null>(null);
  const [clickStats, setClickStats] = useState<ClickStat[]>([]);
  const [aggregatedClicks, setAggregatedClicks] = useState<AggregatedUserClick[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const dataFetchRunning = useRef(false);
  const [expandedUser, setExpandedUser] = useState<string | null>(null);
  const [premiumEmail, setPremiumEmail] = useState("");
  const [premiumPlan, setPremiumPlan] = useState("monthly");
  const [premiumUntil, setPremiumUntil] = useState("");
  const [addingPremium, setAddingPremium] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [userSearch, setUserSearch] = useState("");
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [clicksPage, setClicksPage] = useState(1);
  const [supporterEvents, setSupporterEvents] = useState<Array<{ id: string; event_type: string; source: string | null; user_id: string | null; content_id: string | null; created_at: string; metadata: any }>>([]);
  const [eventsPage, setEventsPage] = useState(1);
  const [deletions, setDeletions] = useState<Array<{ id: string; deleted_user_id: string; email: string | null; first_name: string | null; last_name: string | null; was_premium: boolean; premium_plan: string | null; premium_expires_at: string | null; deleted_by: string; created_at: string }>>([]);
  const [deletionsPage, setDeletionsPage] = useState(1);
  const DELETIONS_PER_PAGE = 10;
  const [deletionSearch, setDeletionSearch] = useState("");
  const [managingDeletion, setManagingDeletion] = useState<string | null>(null);
  const [managePlan, setManagePlan] = useState("monthly");
  const [manageUntil, setManageUntil] = useState("");
  const [managing, setManaging] = useState(false);
  // Independent signup timestamps for the "last 14 days" chart. Kept separate from
  // the paginated `profiles` list so realtime re-fetch races cannot truncate it.
  const [recentSignupDates, setRecentSignupDates] = useState<string[]>([]);
  // Every visit signal (click or paywall/funnel event) used to count daily site accesses.
  const [accessSignals, setAccessSignals] = useState<Array<{ ts: string; key: string }>>([]);

  const EVENTS_PER_PAGE = 15;

  const USERS_PER_PAGE = 20;
  const CLICKS_PER_PAGE = 20;

  useEffect(() => {
    if (!isAdmin || !pinUnlocked) return;
    fetchData();
    // Poll every 30s so the "today" bar keeps growing even if a realtime
    // event is missed (WebSocket drops, tab throttling, RLS delays, etc.).
    const t = window.setInterval(() => { fetchData(false); }, 30_000);
    return () => window.clearInterval(t);
  }, [isAdmin, pinUnlocked]);

  // Realtime for new clicks
  useEffect(() => {
    if (!isAdmin || !pinUnlocked) return;

    const clicksChannel = supabase
      .channel("admin-clicks-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "content_clicks",
        },
        () => {
          fetchData(false);
        }
      )
      .subscribe();

    const profilesChannel = supabase
      .channel("admin-profiles-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profiles" },
        () => {
          fetchData(false);
        }
      )
      .subscribe();

    const supporterEventsChannel = supabase
      .channel("admin-supporter-events-realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "supporter_events" },
        (payload) => {
          const newEvent = payload.new as { id: string; event_type: string; source: string | null; user_id: string | null; content_id: string | null; created_at: string; metadata: any };
          setSupporterEvents((current) => {
            if (current.some((event) => event.id === newEvent.id)) return current;
            return [newEvent, ...current].slice(0, 4000);
          });
          setAccessSignals((current) => [
            { ts: newEvent.created_at, key: String(newEvent.user_id || newEvent.metadata?.visitor_id || `evt-${newEvent.id}`) },
            ...current,
          ]);
          // Anonymous title views only exist as events — refresh the click table.
          if (!newEvent.user_id && newEvent.content_id) fetchData(false);
        }

      )
      .subscribe();

    const pendingSupportersChannel = supabase
      .channel("admin-pending-supporters-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "pending_supporters" },
        () => {
          fetchData(false);
        }
      )
      .subscribe();

    // Fallback refresh: if the realtime socket drops (unstable network, device
    // clock skew breaking the connection), the dashboard still updates.
    const poll = setInterval(() => fetchData(false), 60_000);

    return () => {
      clearInterval(poll);
      supabase.removeChannel(clicksChannel);
      supabase.removeChannel(profilesChannel);
      supabase.removeChannel(supporterEventsChannel);
      supabase.removeChannel(pendingSupportersChannel);
    };
  }, [isAdmin, pinUnlocked]);


  const fetchData = async (showLoading = true) => {
    if (dataFetchRunning.current) return;
    dataFetchRunning.current = true;
    try {
    if (showLoading) setLoadingData(true);

    // The total must not depend on how many profile pages have loaded, and
    // includes confirmed payments that have not yet been linked to an account.
    const { data: supporterTotal, error: supporterTotalError } = await supabase.rpc("get_active_supporter_count");
    if (!supporterTotalError && typeof supporterTotal === "number") {
      setActiveSupporterCount(supporterTotal);
    }

    // Dedicated fetch for the "last 14 days" chart. Paginated to bypass the
    // 1000-row PostgREST cap and independent of the full `profiles` list so
    // realtime re-fetches never truncate the chart.
    // Use a 16-day cutoff so viewers in any timezone always include the full
    // local "today" bucket even when the browser is ahead of/behind UTC.
    const since14 = new Date();
    since14.setUTCDate(since14.getUTCDate() - 16);
    since14.setUTCHours(0, 0, 0, 0);
    const signupDates: string[] = [];
    const SIGNUP_PAGE = 500;
    for (let from = 0; ; from += SIGNUP_PAGE) {
      const { data, error } = await supabase
        .from("profiles")
        .select("created_at")
        .gte("created_at", since14.toISOString())
        .order("created_at", { ascending: false })
        .range(from, from + SIGNUP_PAGE - 1);
      if (error) { console.error("recent signups fetch error", error); break; }
      if (!data || data.length === 0) break;
      signupDates.push(...data.map((r: { created_at: string }) => r.created_at));
      if (data.length < SIGNUP_PAGE) break;
    }
    setRecentSignupDates(signupDates);

    let allProfiles: Profile[];
    try {
      allProfiles = await loadAdminProfiles<Profile>(supabase);
      setProfiles(allProfiles);
    } catch (error) {
      console.error("complete admin profiles fetch failed", error);
      throw error;
    }

    const { data: pendingRows, error: pendingError } = await (supabase as any)
      .from("pending_supporters")
      .select("id,email,plan,premium_expires_at,status")
      .in("status", ["pending", "paid", "claimed"])
      .gt("premium_expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });
    if (pendingError) {
      console.error("pending supporters fetch error", pendingError);
    } else {
      setPendingSupporters((pendingRows as PendingSupporter[]) || []);
    }

    // The chart must always be sourced from the canonical Top 10 RPC. Clear
    // any previous client-calculated values first, then rebuild it exclusively
    // from the ranked response used by Landing and Browse.
    setClickStats([]);
    try {
      const ranking = await fetchTopContentRanking(10);
      const rankedIds = ranking.map((row) => row.content_id);
      const { data: rankedContents, error: rankedContentsError } = rankedIds.length > 0
        ? await supabase.from("contents").select("id, title").in("id", rankedIds)
        : { data: [], error: null };

      if (rankedContentsError) throw rankedContentsError;

      const rankedTitleById = new Map((rankedContents || []).map((item) => [item.id, item.title]));
      setClickStats(ranking.flatMap((row) => {
        const title = rankedTitleById.get(row.content_id);
        if (!title) return [];
        return [{
          title: title.length > 15 ? `${title.slice(0, 15)}…` : title,
          clicks: Number(row.clicks),
        }];
      }));
    } catch (error) {
      console.error("official Top 10 fetch error", error);
    }

    // Supporter events (paywall analytics + anonymous visitor activity).
    // Paginated so anonymous clicks and daily access counts aren't truncated.
    const allEvents: any[] = [];
    const EVT_PAGE = 500;
    for (let from = 0; from < 4000; from += EVT_PAGE) {
      const { data, error } = await supabase
        .from("supporter_events" as any)
        .select("*")
        .order("created_at", { ascending: false })
        .range(from, from + EVT_PAGE - 1) as any;
      if (error || !data || data.length === 0) break;
      allEvents.push(...data);
      if (data.length < EVT_PAGE) break;
    }
    // Cancellation feedback and portal openings are rare compared to the ~77k
    // view events, so fetch them separately from the capped general event list.
    const { data: portalEventsData } = await supabase
      .from("supporter_events" as any)
      .select("*")
      .in("event_type", ["billing_portal_opened", "cancellation_survey_submitted"])
      .order("created_at", { ascending: false })
      .limit(1000) as any;
    const knownIds = new Set(allEvents.map((e) => e.id));
    const mergedEvents = [
      ...allEvents,
      ...((portalEventsData || []) as any[]).filter((e) => !knownIds.has(e.id)),
    ];
    setSupporterEvents(mergedEvents as any);

    // Every click row — paginated to bypass the 1000-row PostgREST cap so
    // "User Click Details" shows every user, not just the most recent page.
    const clicks: any[] = [];
    const CLICK_PAGE = 500;
    for (let from = 0; from < 20000; from += CLICK_PAGE) {
      const { data, error } = await supabase
        .from("content_clicks")
        .select("content_id, user_id, clicked_at, episode_id")
        .order("clicked_at", { ascending: false })
        .range(from, from + CLICK_PAGE - 1);
      if (error || !data || data.length === 0) break;
      clicks.push(...data);
      if (data.length < CLICK_PAGE) break;
    }

    // Anonymous (signed-out) title views, taken from supporter_events.
    const anonEvents = allEvents.filter(
      (e) => !e.user_id && e.content_id && (e.event_type === "locked_content_view" || e.event_type === "paywall_view" || e.event_type === "become_supporter_click")
    );

    setAccessSignals([
      ...clicks.map((c: any) => ({ ts: c.clicked_at, key: c.user_id as string })),
      ...allEvents.map((e: any) => ({
        ts: e.created_at as string,
        key: (e.user_id || e.metadata?.visitor_id || `evt-${e.id}`) as string,
      })),
    ]);

    if (clicks.length > 0 || anonEvents.length > 0) {
      // Most Clicked Content uses the same window as the public Top 10:
      // clicks from the last 30 days, grouped by title (duplicates merged).
      const since30 = Date.now() - 30 * 24 * 60 * 60 * 1000;
      const countMap: Record<string, number> = {};
      clicks.forEach((c: any) => {
        if (new Date(c.clicked_at).getTime() < since30) return;
        countMap[c.content_id] = (countMap[c.content_id] || 0) + 1;
      });
      const contentIds = [...new Set([...clicks.map((c: any) => c.content_id), ...anonEvents.map((e: any) => e.content_id)])];
      const episodeIds = [...new Set(clicks.map((c: any) => c.episode_id).filter(Boolean))];
      const { data: contents } = await supabase
        .from("contents")
        .select("id, title")
        .in("id", contentIds);

      const contentMap: Record<string, string> = {};
      (contents || []).forEach((c: any) => { contentMap[c.id] = c.title; });

      let episodeMap: Record<string, { title: string; episode_number: number; season: number }> = {};
      if (episodeIds.length > 0) {
        const eps = await loadAllPages((from, to) => supabase
          .from("episodes")
          .select("id, title, episode_number, season")
          .in("id", episodeIds as string[]).order("id").range(from, to));
        (eps || []).forEach((e: any) => { episodeMap[e.id] = { title: e.title, episode_number: e.episode_number, season: e.season || 1 }; });
      }

      const profileMap: Record<string, { email: string; name: string }> = {};
      allProfiles.forEach((p) => {
        const entry = {
          email: p.email || "No email",
          name: [p.first_name, p.last_name].filter(Boolean).join(" ") || "No name",
        };
        profileMap[p.user_id] = entry;
        profileMap[p.id] = entry;
      });
      // Fallback emails captured in funnel events for users without a profile row.
      allEvents.forEach((e: any) => {
        const uid = e.user_id;
        const mail = e.metadata?.email;
        if (uid && mail && !profileMap[uid]) {
          profileMap[uid] = { email: String(mail), name: String(mail).split("@")[0] };
        }
      });

      // Aggregate clicks: group by user + content + episode, count occurrences
      const aggMap: Record<string, AggregatedUserClick> = {};
      clicks.forEach((c: any) => {
        const epKey = c.episode_id || "main";
        const key = `${c.user_id}__${c.content_id}__${epKey}`;
        const ep = c.episode_id ? episodeMap[c.episode_id] : null;
        const epLabel = ep ? `S${ep.season} · E${ep.episode_number} — ${ep.title}` : "—";
        if (!aggMap[key]) {
          aggMap[key] = {
            user_name: profileMap[c.user_id]?.name || `Deleted user · ${String(c.user_id).slice(0, 8)}`,
            user_email: profileMap[c.user_id]?.email || "—",
            content_title: contentMap[c.content_id] || "Deleted content",
            episode_label: epLabel,
            click_count: 0,
            last_clicked_at: c.clicked_at,
          };
        }
        aggMap[key].click_count += 1;
        if (c.clicked_at > aggMap[key].last_clicked_at) {
          aggMap[key].last_clicked_at = c.clicked_at;
        }
      });

      // Anonymous visitors: grouped by visitor id so you can see which titles
      // signed-out people clicked on.
      anonEvents.forEach((e: any) => {
        const visitor = String(e.metadata?.visitor_id || "unknown");
        const key = `anon-${visitor}__${e.content_id}`;
        if (!aggMap[key]) {
          aggMap[key] = {
            user_name: `Anonymous · ${visitor.slice(0, 8)}`,
            user_email: e.metadata?.ref_code ? `@${e.metadata.ref_code}` : "Not signed in",
            content_title: contentMap[e.content_id] || "Deleted content",
            episode_label: "—",
            click_count: 0,
            last_clicked_at: e.created_at,
          };
        }
        aggMap[key].click_count += 1;
        if (e.created_at > aggMap[key].last_clicked_at) {
          aggMap[key].last_clicked_at = e.created_at;
        }
      });

      const aggregated = Object.values(aggMap).sort((a, b) => new Date(b.last_clicked_at).getTime() - new Date(a.last_clicked_at).getTime());
      setAggregatedClicks(aggregated);

    }



    // Fetch account deletion log
    const { data: dels } = await supabase
      .from("account_deletions" as any)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500) as any;
    setDeletions((dels as any) || []);

    setLoadError(false);
    } catch (error) {
      console.error("admin dashboard fetch failed", error);
      setLoadError(true);
    } finally {
      dataFetchRunning.current = false;
      setLoadingData(false);
    }
  };

  const applyPremiumUpdate = async (
    profile: Profile,
    isPremium: boolean,
    premiumPlan: string | null,
    premiumExpiresAt: string | null
  ) => {
    const { data, error } = await (supabase.rpc as any)("admin_set_profile_premium", {
      _profile_id: profile.id,
      _is_premium: isPremium,
      _premium_plan: premiumPlan,
      _premium_expires_at: premiumExpiresAt,
    });

    if (error) {
      if ((error.message || "").includes("not authorized")) {
        setPinUnlocked(false);
        throw new Error("Your admin session expired. Enter the admin password again and retry.");
      }
      throw new Error(error.message || "Error updating");
    }
    const updated = Array.isArray(data) ? data[0] : data;
    if (!updated) throw new Error("Profile not found");

    setProfiles((current) => current.map((p) => p.id === profile.id ? { ...p, ...updated } : p));
    return updated as Profile;
  };


  const togglePremium = async (profile: Profile) => {
    const newPremium = !profile.is_premium;
    try {
      const storedExpiration = profile.premium_expires_at ? new Date(profile.premium_expires_at) : null;
      const needsNewExpiration = newPremium && (!storedExpiration || storedExpiration <= new Date());
      const defaultExpiration = needsNewExpiration
        ? new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString()
        : profile.premium_expires_at;
      const supportedPlan = ["monthly", "quarterly", "annual", "yearly"].includes(profile.premium_plan || "")
        ? profile.premium_plan
        : "monthly";
      await applyPremiumUpdate(
        profile,
        newPremium,
        newPremium ? supportedPlan : null,
        newPremium ? defaultExpiration : null
      );
      toast.success(newPremium ? "Supporter activated" : "Supporter removed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error updating");
    }
  };

  const updatePremiumPlan = async (profile: Profile, plan: string) => {
    const now = new Date();
    let expiresAt: Date;
    if (plan === "monthly") {
      expiresAt = new Date(now.getFullYear(), now.getMonth() + 1, now.getDate());
    } else if (plan === "quarterly") {
      expiresAt = new Date(now.getFullYear(), now.getMonth() + 3, now.getDate());
    } else {
      expiresAt = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());
    }
    try {
      await applyPremiumUpdate(profile, true, plan, expiresAt.toISOString());
      const planLabels: Record<string, string> = { monthly: "Monthly €11.90", quarterly: "Quarterly €29.90", annual: "Annual €106.90" };
      toast.success(`Plan set to ${planLabels[plan] || plan}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error updating plan");
    }
  };

  // Turns "YYYY-MM-DD" into that day's local end-of-day ISO string, so the plan
  // stays active for the whole selected day in the admin's timezone.
  const dateInputToIso = (dateStr: string) => {
    const [y, m, d] = dateStr.split("-").map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d, 23, 59, 59).toISOString();
  };

  // Renders an ISO timestamp back into the "YYYY-MM-DD" the date input expects,
  // using local time so the day shown matches the day that was picked.
  const isoToDateInput = (iso: string | null) => {
    if (!iso) return "";
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  };

  const updateExpirationDate = async (profile: Profile, dateStr: string) => {
    const iso = dateStr ? dateInputToIso(dateStr) : null;
    if (!iso) {
      toast.error("An expiration date is required");
      return;
    }
    try {
      await applyPremiumUpdate(profile, true, profile.premium_plan || "monthly", iso);
      toast.success("Expiration date updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error updating date");
    }
  };

  const grantPremiumByEmail = async () => {
    const emailTrimmed = premiumEmail.trim().toLowerCase();
    if (!emailTrimmed) { toast.error("Please enter an email address"); return; }
    const expiresIso = premiumUntil ? dateInputToIso(premiumUntil) : null;
    if (!expiresIso) { toast.error("Please select an expiration date"); return; }
    setAddingPremium(true);
    try {
      const { data, error } = await supabase.rpc("admin_grant_supporter_by_email" as never, {
        _email: emailTrimmed,
        _plan: premiumPlan,
        _expires_at: expiresIso,
      } as never);
      if (error) {
        if (/not authorized/i.test(error.message)) {
          setPinUnlocked(false);
          throw new Error("Your admin session expired. Enter the admin password again and retry.");
        }
        throw error;
      }
      const status = (data as { status?: string } | null)?.status;
      const until = ` until ${formatSpDate(expiresIso)}`;
      if (status === "active") {
        toast.success(`Supporter access is active for ${emailTrimmed}${until}. The account will link automatically at login.`);
      } else {
        toast.success(`Supporter access granted to ${emailTrimmed}${until}!`);
      }
      setPremiumEmail("");
      setPremiumUntil("");
      fetchData(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error granting premium");
    } finally {
      setAddingPremium(false);
    }
  };

  const grantSupporterForEmail = async (email: string) => {
    const emailTrimmed = (email || "").trim().toLowerCase();
    if (!emailTrimmed) { toast.error("This deletion has no email on record"); return; }
    const expiresIso = manageUntil ? dateInputToIso(manageUntil) : null;
    if (!expiresIso) { toast.error("Please select an expiration date"); return; }
    setManaging(true);
    try {
      const { error } = await supabase.rpc("admin_grant_supporter_by_email" as never, {
        _email: emailTrimmed,
        _plan: managePlan,
        _expires_at: expiresIso,
      } as never);
      if (error) {
        if (/not authorized/i.test(error.message)) {
          setPinUnlocked(false);
          throw new Error("Your admin session expired. Enter the admin password again and retry.");
        }
        throw error;
      }
      toast.success(`Supporter access saved for ${emailTrimmed}. It applies as soon as they sign up again.`);
      setManagingDeletion(null);
      setManageUntil("");
      fetchData(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error saving supporter access");
    } finally {
      setManaging(false);
    }
  };

  const revokeSupporterForEmail = async (email: string) => {
    const emailTrimmed = (email || "").trim().toLowerCase();
    if (!emailTrimmed) { toast.error("This deletion has no email on record"); return; }
    setManaging(true);
    try {
      await revokeSupporterByEmail(emailTrimmed);
      toast.success(`Supporter access revoked for ${emailTrimmed}`);
      setManagingDeletion(null);
      fetchData(false);
    } catch (error) {
      if (/not authorized/i.test((error as { message?: string })?.message || "")) {
        setPinUnlocked(false);
      }
      toast.error(error instanceof Error ? error.message : "Error revoking access");
    } finally {
      setManaging(false);
    }
  };

  const deleteUser = async (profile: Profile) => {
    setDeletingUserId(profile.user_id);
    try {
      const { data, error } = await supabase.functions.invoke("delete-user", { body: { user_id: profile.user_id } });
      if (error) { toast.error(error.message || "Error deleting user"); return; }
      if (data?.error) { toast.error(data.error); return; }
      toast.success(`User ${profile.email || "unknown"} deleted`);
      setProfiles((current) => current.filter((p) => p.user_id !== profile.user_id));
      setExpandedUser(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error deleting user");
    } finally {
      setDeletingUserId(null);
    }
  };

  
  const sortedProfiles = useMemo(() => {
    // Priority: 2 = expired supporter (top), 1 = active supporter, 0 = free
    const supporterPriority = (p: Profile) => {
      if (!p.is_premium) return 0;
      if (!p.premium_expires_at) return 0;
      return new Date(p.premium_expires_at) > new Date() ? 1 : 2;
    };
    return [...profiles].sort((a, b) => {
      const aP = supporterPriority(a);
      const bP = supporterPriority(b);
      if (aP !== bP) return bP - aP;
      // Within expired group: most recently expired first
      if (aP === 2 && a.premium_expires_at && b.premium_expires_at) {
        return new Date(b.premium_expires_at).getTime() - new Date(a.premium_expires_at).getTime();
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [profiles]);

  const filteredProfiles = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return sortedProfiles;
    return sortedProfiles.filter((p) => {
      const name = `${p.first_name || ""} ${p.last_name || ""}`.toLowerCase();
      return (p.email || "").toLowerCase().includes(q) || name.includes(q);
    });
  }, [sortedProfiles, userSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredProfiles.length / USERS_PER_PAGE));

  useEffect(() => { setCurrentPage(1); }, [userSearch]);

  const paginatedProfiles = useMemo(() => {
    const start = (currentPage - 1) * USERS_PER_PAGE;
    return filteredProfiles.slice(start, start + USERS_PER_PAGE);
  }, [filteredProfiles, currentPage]);


  const totalClickPages = Math.max(1, Math.ceil(aggregatedClicks.length / CLICKS_PER_PAGE));
  const paginatedClicks = useMemo(() => {
    const start = (clicksPage - 1) * CLICKS_PER_PAGE;
    return aggregatedClicks.slice(start, start + CLICKS_PER_PAGE);
  }, [aggregatedClicks, clicksPage]);

  const chartConfig = {
    clicks: { label: "Clicks", color: "hsl(var(--primary))" },
  };

  if (!loading && !user) return <AdminSignIn signIn={signIn} />;

  if (!loading && user && !isAdmin) {
    return <main className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-bold">Admin access unavailable</h1>
      <p className="text-muted-foreground">Signed in as {user.email}. This account could not be verified as an administrator.</p>
      <Button onClick={() => window.location.reload()}>Try again</Button>
      <Button variant="outline" onClick={() => void signOut()}>Sign in with another account</Button>
    </main>;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!pinUnlocked) {
    const submitPin = async (e: React.FormEvent) => {
      e.preventDefault();
      setPinChecking(true);
      setPinError("");
      try {
        const { data, error } = await supabase.functions.invoke("verify-admin-pin", { body: { pin: pinInput } });
        if (error) {
          setPinError("Unable to verify access right now. Please wait a moment and try again.");
        } else if (data?.verified === true) {
          setPinInput("");
          setPinUnlocked(true);
        } else {
          setPinError("Incorrect password");
          setPinInput("");
        }
      } catch {
        setPinError("Unable to verify access right now. Please wait a moment and try again.");
      } finally {
        setPinChecking(false);
      }
    };
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <form onSubmit={submitPin} className="w-full max-w-xs space-y-4 rounded-2xl border border-border bg-card p-6">
          <h1 className="text-lg font-bold text-foreground text-center">Admin password</h1>
          <Input type="password" autoComplete="current-password" maxLength={256} autoFocus value={pinInput} onChange={(e) => setPinInput(e.target.value)} placeholder="Password" />
          {pinError && <p className="text-sm text-destructive text-center">{pinError}</p>}
          <Button type="submit" className="w-full" disabled={pinChecking || !pinInput}>
            {pinChecking ? "Checking..." : "Enter"}
          </Button>
        </form>
      </div>
    );
  }

  if (searchParams.get("view") === "old-titles") {
    return <OldTitlesAdmin />;
  }

  if (loadingData) {
    return <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="animate-pulse text-muted-foreground">Loading dashboard...</div>
    </div>;
  }

  if (loadError) {
    return <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-sm space-y-4 text-center">
        <h1 className="text-lg font-bold text-foreground">Dashboard could not load</h1>
        <p className="text-sm text-muted-foreground">Your users and subscriptions have not been deleted. The request took too long or was interrupted. Please try again.</p>
        <Button onClick={() => fetchData()}>Retry loading dashboard</Button>
      </div>
    </div>;
  }

  const totalUsers = profiles.length;
  const premiumUsers = activeSupporterCount ?? profiles.filter(
    (p) =>
      p.is_premium &&
      Boolean(p.premium_expires_at && new Date(p.premium_expires_at).getTime() > Date.now())
  ).length;
  const totalClicks = clickStats.reduce((a, b) => a + b.clicks, 0);

  // New users per day — last 14 days. Days are pinned to São Paulo so the
  // chart is identical on every device, even when the computer's clock or
  // timezone is misconfigured.
  const localDayKey = spDayKey;
  const newUsersByDay = (() => {
    const days: { key: string; label: string; count: number; visits: number }[] = [];
    const DAY_MS = 24 * 60 * 60 * 1000;
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * DAY_MS);
      days.push({
        key: localDayKey(d),
        label: d.toLocaleDateString("en-US", { timeZone: SP_TIMEZONE, month: "short", day: "2-digit" }),
        count: 0,
        visits: 0,
      });
    }
    const idx: Record<string, number> = {};
    days.forEach((d, i) => { idx[d.key] = i; });
    recentSignupDates.forEach((createdAt) => {
      const k = localDayKey(new Date(createdAt));
      if (k in idx) days[idx[k]].count += 1;
    });
    // Unique visitors (signed in or anonymous) that touched the site each day.
    const seen: Record<string, Set<string>> = {};
    accessSignals.forEach((s) => {
      const k = localDayKey(new Date(s.ts));
      if (!(k in idx)) return;
      (seen[k] ||= new Set<string>()).add(s.key);
    });
    Object.entries(seen).forEach(([k, set]) => { days[idx[k]].visits = set.size; });
    return days;
  })();
  const maxNewUsers = Math.max(1, ...newUsersByDay.map((d) => d.count));
  const maxVisits = Math.max(1, ...newUsersByDay.map((d) => d.visits));
  const newUsersTotal14d = newUsersByDay.reduce((a, b) => a + b.count, 0);
  const visitsTotal14d = newUsersByDay.reduce((a, b) => a + b.visits, 0);



  const isExpired = (date: string | null) => {
    if (!date) return false;
    return new Date(date) < new Date();
  };

  

  return (
    <div className="min-h-screen bg-background">
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-xl border-b border-border">
        <div className="max-w-7xl mx-auto px-4 h-14 sm:h-16 flex items-center gap-3">
          <button onClick={() => navigate("/browse")} className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-muted transition-colors">
            <ArrowLeft className="w-5 h-5 text-foreground" />
          </button>
          <h1 className="text-lg font-bold neon-text-purple" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            Admin Panel
          </h1>
          <Button variant="outline" size="sm" className="ml-auto" asChild><Link to="/admin?view=old-titles">Atualizar títulos antigos</Link></Button>
        </div>
      </header>

      <main className="pt-20 px-4 pb-12 max-w-7xl mx-auto space-y-8">
        <AdminStatsCards totalUsers={totalUsers} premiumUsers={premiumUsers} totalClicks={totalClicks} />



        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center justify-between gap-2 text-foreground">
              <span className="flex items-center gap-2">
                <Calendar className="w-5 h-5" style={{ color: "#2dd4bf" }} />
                Site accesses — last 14 days
              </span>
              <span className="text-xs font-normal text-muted-foreground">
                {visitsTotal14d} total accesses
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              {newUsersByDay.map((d) => (
                <div key={d.key} className="flex items-center gap-3 text-xs">
                  <span className="w-14 shrink-0 text-muted-foreground tabular-nums">{d.label}</span>
                  <div className="flex-1 h-5 rounded-md bg-muted/40 overflow-hidden">
                    <div
                      className="h-full rounded-md transition-all"
                      style={{
                        width: `${(d.visits / maxVisits) * 100}%`,
                        background: "linear-gradient(90deg, #ec4899, #a855f7, #2dd4bf)",
                        minWidth: d.visits > 0 ? "6px" : "0",
                      }}
                    />
                  </div>
                  <span
                    className="w-10 shrink-0 text-right font-semibold tabular-nums"
                    style={{ color: d.visits > 0 ? "#2dd4bf" : "hsl(var(--muted-foreground))" }}
                    title="Total accesses (signed in + anonymous)"
                  >
                    {d.visits}
                  </span>
                </div>
              ))}
            </div>

          </CardContent>
        </Card>


        <SiteNoteAdmin />
        <PaywallCustomizationsAdmin />
        <SocialLinksAdmin />
        <TitleRequestsAdmin />
        <SubtitleRequestsAdmin />
        <PartnershipRequestsAdmin />


        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-foreground">
              <BarChart3 className="w-5 h-5 text-primary" />
              Most Clicked Content
            </CardTitle>
          </CardHeader>
          <CardContent>
            {clickStats.length > 0 ? (
              <ChartContainer config={chartConfig} className="h-[300px] w-full">
                <BarChart key={clickStats.map((item) => `${item.title}:${item.clicks}`).join("|")} data={clickStats}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="title" className="text-xs" tick={{ fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fill: "hsl(var(--muted-foreground))" }} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="clicks" fill="var(--color-clicks)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ChartContainer>
            ) : (
              <p className="text-muted-foreground text-center py-12 text-sm">No clicks recorded yet.</p>
            )}
          </CardContent>
        </Card>

        <div className="mb-6">
          <ReferralsSection />
        </div>

        {(() => {
          const profileById = new Map(profiles.map((profile) => [profile.user_id, profile]));
          const cancellationEvents = supporterEvents
            .filter((event) => ["billing_portal_opened", "cancellation_survey_submitted"].includes(event.event_type))
            .sort((a, b) => b.created_at.localeCompare(a.created_at));
          return (
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-foreground">
                  <UserMinus className="h-5 w-5 text-destructive" />
                  Subscription cancellation activity
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Cancellation feedback and Stripe portal openings. Opening the portal does not confirm a completed cancellation.
                </p>
              </CardHeader>
              <CardContent>
                {cancellationEvents.length > 0 ? (
                  <div className="space-y-1">
                    <div className="hidden sm:grid grid-cols-[1fr_1.4fr_100px_150px] gap-3 border-b border-border px-3 py-2 text-xs font-medium text-muted-foreground">
                      <span>Name</span>
                      <span>Email</span>
                      <span>Plan</span>
                      <span className="text-right">Latest activity</span>
                    </div>
                    {cancellationEvents.map((event) => {
                      const profile = event.user_id ? profileById.get(event.user_id) : null;
                      const name = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ");
                      const plan = profile?.premium_plan || event.metadata?.plan || "—";
                      const isSurvey = event.event_type === "cancellation_survey_submitted";
                      const reasons = getCancellationReasonLabels(event.metadata?.reasons);
                      return (
                        <div key={event.id} className="grid grid-cols-1 gap-1 border-b border-border/30 px-3 py-2.5 last:border-0 sm:grid-cols-[1fr_1.4fr_100px_150px] sm:gap-3">
                          <span className="text-sm font-semibold text-foreground">{name || "Account holder"}</span>
                          <span className="truncate text-sm text-muted-foreground">{profile?.email || (event.user_id ? `User ${event.user_id.slice(0, 8)}` : "Not signed in")}</span>
                          <span className="text-xs capitalize text-muted-foreground">{String(plan)}</span>
                          <span className="text-xs text-muted-foreground sm:text-right">
                            <span className="mb-1 block font-semibold text-foreground">{isSurvey ? "Survey sent" : "Portal opened"}</span>
                            {formatSpDateTime(event.created_at, "numeric")}
                          </span>
                          {isSurvey && (
                            <div className="col-span-full mt-2 rounded-md bg-muted/40 px-3 py-2">
                              <p className="text-xs font-semibold text-foreground">Cancellation reasons</p>
                              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{reasons.join(" • ") || "No reasons recorded"}</p>
                              {event.metadata?.other_reason && (
                                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                  <span className="font-semibold text-foreground">Their comment:</span> {String(event.metadata.other_reason)}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="py-6 text-center text-sm text-muted-foreground">No cancellation feedback or portal activity yet.</p>
                )}
              </CardContent>
            </Card>
          );
        })()}

        {/* Supporter Conversion Events */}
        {(() => {
          const totals = supporterEvents.reduce<Record<string, number>>((acc, e) => {
            acc[e.event_type] = (acc[e.event_type] || 0) + 1;
            return acc;
          }, {});
          const totalEventPages = Math.max(1, Math.ceil(supporterEvents.length / EVENTS_PER_PAGE));
          const start = (eventsPage - 1) * EVENTS_PER_PAGE;
          const pageEvents = supporterEvents.slice(start, start + EVENTS_PER_PAGE);
         const profileById: Record<string, Profile> = {};
         profiles.forEach((p) => { profileById[p.user_id] = p; profileById[p.id] = p; });
          return (
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-foreground">
                  <Crown className="w-5 h-5 text-primary" />
                  Supporter Paywall Analytics
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3 mb-4">
                  {(() => {
                    const lockedCount = totals["locked_content_view"] || 0;
                    const paywallCount = totals["paywall_view"] || 0;
                    const combinedPaywall = lockedCount + paywallCount;
                    return [
                      { key: "combined_paywall", value: combinedPaywall, sub: `Paywall opened: ${paywallCount}`, label: "Locked title viewed", color: "#2dd4bf" },
                      { key: "become_supporter_click", label: "Plan clicked", color: "#ec4899" },
                      { key: "paywall_signup_submit", label: "New signups", color: "#d946ef" },
                    ].map((item) => (
                      <div key={item.key} className="rounded-xl border border-border bg-card px-4 py-3">
                        <p
                          className="font-extrabold leading-none tracking-tight"
                          style={{ color: item.color, fontSize: "clamp(24px, 5vw, 34px)", fontFamily: "'Sora', system-ui, sans-serif" }}
                        >
                          {item.value !== undefined ? item.value : (totals[item.key] || 0)}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1.5">{item.label}</p>
                        {item.sub ? <p className="text-[10px] text-muted-foreground/70 mt-0.5">{item.sub}</p> : null}
                      </div>
                    ));
                  })()}
                </div>
                {(() => {
                  const byInfluencer: Record<string, { views: number; clicks: number; checkouts: number; visitors: Set<string>; emails: Set<string> }> = {};
                  supporterEvents.forEach((e) => {
                    const code = (e.metadata?.ref_code || "").toString().trim().toLowerCase();
                    if (!code) return; // only real influencer traffic
                    const bucket = (byInfluencer[code] ||= { views: 0, clicks: 0, checkouts: 0, visitors: new Set<string>(), emails: new Set<string>() });
                    if (e.event_type === "paywall_view" || e.event_type === "locked_content_view") bucket.views += 1;
                    if (e.event_type === "become_supporter_click") bucket.clicks += 1;
                    if (e.event_type === "checkout_completed") bucket.checkouts += 1;
                    const visitor = e.user_id || e.metadata?.visitor_id;
                    if (visitor) bucket.visitors.add(String(visitor));
                    const email = e.metadata?.email || (e.user_id ? profileById[e.user_id]?.email : null);
                    if (email) bucket.emails.add(String(email).toLowerCase());
                  });
                  const rows = Object.entries(byInfluencer).sort((a, b) => b[1].views - a[1].views);
                  if (rows.length === 0) return null;
                  return (
                    <div className="mb-5 rounded-xl border border-border bg-background/40 p-3 sm:p-4">
                      <p className="text-xs font-semibold text-muted-foreground mb-3">Traffic by influencer</p>
                      <div className="space-y-2">
                        {rows.map(([code, s]) => (
                          <div key={code} className="rounded-lg bg-muted/40 px-3 py-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className="text-sm font-black"
                                style={{ color: "#2dd4bf", fontFamily: "'Sora', system-ui, sans-serif" }}
                              >
                                {`@${code}`}
                              </span>
                              <span className="text-[11px] text-muted-foreground">
                                Entries: <b className="text-foreground">{s.visitors.size}</b> · Paywall: <b className="text-foreground">{s.views}</b> · Plan clicks: <b className="text-foreground">{s.clicks}</b> · Checkouts: <b className="text-foreground">{s.checkouts}</b>
                              </span>
                            </div>

                            {s.emails.size > 0 && (
                              <p className="mt-1 text-[11px] text-muted-foreground break-all">
                                {Array.from(s.emails).slice(0, 12).join(", ")}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
                {supporterEvents.length > 0 ? (
                  <div className="space-y-1">
                    <div className="hidden sm:grid grid-cols-[1.2fr_1fr_1fr_1fr_1fr_140px] gap-3 px-3 py-2 text-xs text-muted-foreground font-medium border-b border-border">
                      <span>Event</span>
                      <span>Source</span>
                      <span>Influencer</span>
                      <span>User</span>
                      <span>Content ID</span>
                      <span className="text-right">When</span>
                    </div>
                    {pageEvents.map((ev) => {
                      const prof = ev.user_id ? profileById[ev.user_id] : null;
                      const refCode = (ev.metadata?.ref_code || "").toString().trim().toLowerCase();
                      return (
                        <div key={ev.id} className="grid grid-cols-1 sm:grid-cols-[1.2fr_1fr_1fr_1fr_1fr_140px] gap-1 sm:gap-3 px-3 py-2 rounded-lg hover:bg-muted/30 border-b border-border/30 last:border-0">
                          <span className="text-xs sm:text-sm font-semibold text-primary">{({
                            paywall_view: "Locked title viewed",
                            locked_content_view: "Locked title viewed",
                            become_supporter_click: "Supporter plan clicked",
                            supporter_player_click: "Supporter player clicked",
                            paywall_signup_click: "Signup button clicked",
                            paywall_signup_submit: "Signup submitted",
                            checkout_session_created: "Checkout started",
                            checkout_completed: "Checkout completed",
                            watch_free_fallback_click: "Watch free fallback",
                            billing_portal_opened: "Billing portal opened",
                            cancellation_survey_submitted: "Cancellation survey submitted",
                          } as Record<string, string>)[ev.event_type] || ev.event_type}</span>
                          <span className="text-xs sm:text-sm text-foreground truncate">{ev.source || "—"}</span>
                          <span className="text-xs sm:text-sm truncate" style={{ color: refCode ? "#2dd4bf" : undefined }}>
                            {refCode ? `@${refCode}` : "—"}
                          </span>
                          <span className="text-xs sm:text-sm text-muted-foreground truncate">{prof?.email || ev.metadata?.email || (ev.user_id ? ev.user_id.slice(0, 8) : "anon")}</span>
                          <span className="text-[11px] sm:text-xs text-muted-foreground truncate">{ev.content_id?.slice(0, 8) || "—"}</span>
                          <span className="text-xs text-muted-foreground text-right">{formatSpDateTime(ev.created_at)}</span>
                        </div>
                      );
                    })}

                    {totalEventPages > 1 && (
                      <div className="flex items-center justify-between pt-4 border-t border-border mt-2">
                        <span className="text-xs text-muted-foreground">
                          Page {eventsPage} of {totalEventPages} ({supporterEvents.length} events)
                        </span>
                        <div className="flex items-center gap-2">
                          <Button variant="outline" size="sm" disabled={eventsPage <= 1} onClick={() => setEventsPage((p) => Math.max(1, p - 1))}>
                            <ChevronLeft className="w-4 h-4" />
                          </Button>
                          <Button variant="outline" size="sm" disabled={eventsPage >= totalEventPages} onClick={() => setEventsPage((p) => Math.min(totalEventPages, p + 1))}>
                            <ChevronRight className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-6 text-sm">No paywall events yet.</p>
                )}
              </CardContent>
            </Card>
          );
        })()}

        {/* User Click Details - Aggregated */}



        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-foreground">
              <MousePointerClick className="w-5 h-5 text-primary" />
              User Click Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            {aggregatedClicks.length > 0 ? (
              <div className="space-y-1">
                <div className="hidden sm:grid grid-cols-[1fr_1fr_1.2fr_1.2fr_70px_120px] gap-3 px-3 py-2 text-xs text-muted-foreground font-medium border-b border-border">
                  <span>User</span>
                  <span>Email</span>
                  <span>Content</span>
                  <span>Episode</span>
                  <span className="text-center">Clicks</span>
                  <span className="text-right">Last Click</span>
                </div>
                {paginatedClicks.map((click, i) => (
                  <div key={i} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1.2fr_1.2fr_70px_120px] gap-1 sm:gap-3 px-3 py-2.5 rounded-lg hover:bg-muted/30 transition-colors border-b border-border/30 last:border-0">
                    <span className="text-sm text-foreground font-medium truncate">{click.user_name}</span>
                    <span className="text-xs sm:text-sm text-muted-foreground truncate">{click.user_email}</span>
                    <span className="text-xs sm:text-sm text-foreground truncate">{click.content_title}</span>
                    <span className="text-xs sm:text-sm text-muted-foreground truncate" title={click.episode_label}>{click.episode_label}</span>
                    <span className="text-sm font-semibold text-center text-primary">{click.click_count}×</span>
                    <span className="text-xs text-muted-foreground text-right">{formatSpDateTime(click.last_clicked_at)}</span>
                  </div>
                ))}
                {totalClickPages > 1 && (
                  <div className="flex items-center justify-between pt-4 border-t border-border mt-2">
                    <span className="text-xs text-muted-foreground">
                      Page {clicksPage} of {totalClickPages} ({aggregatedClicks.length} entries)
                    </span>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" disabled={clicksPage <= 1} onClick={() => setClicksPage((p) => Math.max(1, p - 1))}>
                        <ChevronLeft className="w-4 h-4" />
                      </Button>
                      <Button variant="outline" size="sm" disabled={clicksPage >= totalClickPages} onClick={() => setClicksPage((p) => Math.min(totalClickPages, p + 1))}>
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-muted-foreground text-center py-8 text-sm">No clicks recorded yet.</p>
            )}
          </CardContent>
        </Card>

        {/* Support: Telegram */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-foreground">
              <MessageCircle className="w-5 h-5 text-secondary" />
              Support
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Support requests now go directly to your Telegram. Users see a Reply button on every message that opens
              this same chat.
            </p>
            <a
              href="https://t.me/L7kznr"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/90 transition-colors text-sm font-medium"
            >
              <Send className="w-4 h-4" />
              Open @L7kznr on Telegram
            </a>
          </CardContent>
        </Card>

        {/* Grant Supporter Access by Email */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-foreground">
              <Mail className="w-5 h-5 text-secondary" />
              Grant Supporter Access by Email
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3 items-end">
              <div className="flex-1 min-w-[200px] space-y-1.5">
                <label className="text-xs text-muted-foreground">User email</label>
                <Input type="email" placeholder="user@email.com" value={premiumEmail} onChange={(e) => setPremiumEmail(e.target.value)} className="bg-muted border-border" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Plan</label>
                <Select value={premiumPlan} onValueChange={setPremiumPlan}>
                  <SelectTrigger className="bg-muted border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                    <SelectItem value="annual">Annual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Active until</label>
                <Input type="date" value={premiumUntil} onChange={(e) => setPremiumUntil(e.target.value)} className="bg-muted border-border" />
              </div>
              <Button onClick={grantPremiumByEmail} disabled={addingPremium} className="bg-secondary text-secondary-foreground hover:bg-secondary/90">
                <Crown className="w-4 h-4 mr-1" />
                {addingPremium ? "Granting..." : "Grant Supporter"}
              </Button>
            </div>
            {pendingSupporters.filter((pending) => !profiles.some((profile) => profile.email?.trim().toLowerCase() === pending.email.trim().toLowerCase())).length > 0 && (
              <div className="mt-4 border-t border-border pt-4">
                <p className="mb-2 text-xs font-medium text-muted-foreground">Active supporters without a linked account</p>
                <div className="space-y-2">
                  {pendingSupporters
                    .filter((pending) => !profiles.some((profile) => profile.email?.trim().toLowerCase() === pending.email.trim().toLowerCase()))
                    .map((pending) => (
                      <div key={pending.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/30 px-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">{pending.email}</p>
                          <p className="text-xs text-muted-foreground">
                            {pending.plan} · active by email and links automatically at login
                          </p>
                        </div>
                        <span className="qs-badge-supporter">ACTIVE</span>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-foreground">
              <CreditCard className="w-5 h-5 text-secondary" />
              Manage Users & Supporters
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <Input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search supporters by name or email..."
                className="pl-9"
              />
            </div>
            {(() => {
              const q = userSearch.trim().toLowerCase();
              if (!q) return null;
              const matches = pendingSupporters.filter((pending) =>
                !profiles.some((profile) => profile.email?.trim().toLowerCase() === pending.email.trim().toLowerCase()) &&
                pending.email.trim().toLowerCase().includes(q)
              );
              if (matches.length === 0) return null;
              return (
                <div className="mb-4 space-y-2 rounded-md border border-border bg-muted/20 p-3">
                  <p className="text-xs font-medium text-muted-foreground">Supporters without a linked account (not signed up yet)</p>
                  {matches.map((pending) => (
                    <div key={pending.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/30 px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{pending.email}</p>
                        <p className="text-xs text-muted-foreground">
                          {pending.plan} · active by email and links automatically at login
                        </p>
                      </div>
                      <span className="qs-badge-supporter">ACTIVE</span>
                    </div>
                  ))}
                </div>
              );
            })()}
            {profiles.length > 0 ? (
              <div className="space-y-1">

                <div className="hidden sm:grid grid-cols-[1fr_120px_80px_80px_50px] gap-4 px-3 py-2 text-xs text-muted-foreground font-medium border-b border-border">
                  <span>User</span>
                  <span>Plan</span>
                  <span>Supporter</span>
                  <span>Date</span>
                  <span></span>
                </div>
                {paginatedProfiles.map((p) => {
                  const expired = isExpired(p.premium_expires_at);
                  const isExpanded = expandedUser === p.id;
                  return (
                    <div key={p.id} className="border-b border-border/50 last:border-0">
                      <div
                        className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_120px_80px_80px_50px] gap-3 sm:gap-4 items-center px-3 py-3 rounded-lg hover:bg-muted/30 transition-colors cursor-pointer"
                        onClick={() => setExpandedUser(isExpanded ? null : p.id)}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-foreground truncate font-medium">
                              {p.first_name || p.last_name ? `${p.first_name || ""} ${p.last_name || ""}`.trim() : "No name"}
                            </span>
                            {p.is_premium && (
                              <span className={expired ? "qs-badge-expired inline-flex items-center gap-1" : "qs-badge-supporter"}>
                                <Crown className="w-2.5 h-2.5" />
                                {expired ? "EXPIRED" : "SUPPORTER"}
                              </span>
                            )}

                          </div>
                          <span className="text-xs text-muted-foreground truncate block">{p.email || "No email"}</span>
                        </div>
                        <span className="text-xs text-muted-foreground hidden sm:block">
                          {p.premium_plan === "monthly" ? "Monthly €11.90" : p.premium_plan === "quarterly" ? "Quarterly €29.90" : p.premium_plan === "annual" ? "Annual €106.90" : "—"}
                        </span>
                        <div className="hidden sm:block">
                          <Switch checked={p.is_premium} onCheckedChange={() => togglePremium(p)} onClick={(e) => e.stopPropagation()} />
                        </div>
                        <span className="text-xs text-muted-foreground hidden sm:block">{formatSpDate(p.created_at)}</span>
                        <div className="hidden sm:flex justify-center">
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <button onClick={(e) => e.stopPropagation()} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete user?</AlertDialogTitle>
                                <AlertDialogDescription>This will permanently delete <strong>{p.email || "this user"}</strong> and all their data.</AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={() => deleteUser(p)} disabled={deletingUserId === p.user_id} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                  {deletingUserId === p.user_id ? "Deleting..." : "Delete"}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                        <div className="sm:hidden flex items-center gap-2">
                          <Switch checked={p.is_premium} onCheckedChange={() => togglePremium(p)} onClick={(e) => e.stopPropagation()} />
                        </div>
                      </div>
                      {isExpanded && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="px-3 pb-4 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-muted/30">
                            <div className="space-y-1.5">
                              <label className="text-xs text-muted-foreground flex items-center gap-1"><CreditCard className="w-3 h-3" /> Plan</label>
                              <Select value={p.premium_plan || "none"} onValueChange={(val) => { if (val === "none") return; updatePremiumPlan(p, val); }}>
                                <SelectTrigger className="h-9 text-xs bg-background"><SelectValue placeholder="Select plan" /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">No plan</SelectItem>
                                  <SelectItem value="monthly" style={{ color: 'hsl(330, 85%, 55%)' }}>Monthly — €11.90</SelectItem>
                                  <SelectItem value="quarterly" style={{ color: 'hsl(280, 80%, 55%)' }}>Quarterly — €29.90</SelectItem>
                                  <SelectItem value="annual">Annual — €106.90</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-xs text-muted-foreground flex items-center gap-1"><Calendar className="w-3 h-3" /> Expires at</label>
                              <Input type="date" className="h-9 text-xs bg-background" value={isoToDateInput(p.premium_expires_at)} onChange={(e) => updateExpirationDate(p, e.target.value)} />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-xs text-muted-foreground">Status</label>
                              <div className={`h-9 flex items-center px-3 rounded-md text-xs font-medium ${!p.is_premium ? 'bg-muted text-muted-foreground' : expired ? 'bg-destructive/10 text-destructive' : 'bg-secondary/10 text-secondary'}`}>
                                {!p.is_premium ? "Free" : expired ? "Expired" : p.premium_expires_at ? `Active until ${formatSpDate(p.premium_expires_at)}` : "Expiration date missing"}
                              </div>
                            </div>
                          </div>
                          <div className="sm:hidden">
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="destructive" size="sm" className="w-full"><Trash2 className="w-3.5 h-3.5 mr-1" /> Delete User</Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete user?</AlertDialogTitle>
                                  <AlertDialogDescription>This will permanently delete <strong>{p.email || "this user"}</strong> and all their data.</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => deleteUser(p)} disabled={deletingUserId === p.user_id} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                    {deletingUserId === p.user_id ? "Deleting..." : "Delete"}
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  );
                })}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between pt-4 border-t border-border mt-2">
                    <span className="text-xs text-muted-foreground">Page {currentPage} of {totalPages} ({filteredProfiles.length} {userSearch ? `of ${profiles.length}` : ""} users)</span>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}><ChevronLeft className="w-4 h-4" /></Button>
                      <Button variant="outline" size="sm" disabled={currentPage >= totalPages} onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}><ChevronRight className="w-4 h-4" /></Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-muted-foreground text-center py-8 text-sm">No users registered yet.</p>
            )}
          </CardContent>
        </Card>

        {/* Account Deletions Log */}
        {(() => {
          const q = deletionSearch.trim().toLowerCase();
          const filteredDels = q
            ? deletions.filter((d) =>
                (d.email || "").toLowerCase().includes(q) ||
                `${d.first_name || ""} ${d.last_name || ""}`.toLowerCase().includes(q) ||
                (d.premium_plan || "").toLowerCase().includes(q)
              )
            : deletions;
          const totalDelPages = Math.max(1, Math.ceil(filteredDels.length / DELETIONS_PER_PAGE));
          const page = Math.min(deletionsPage, totalDelPages);
          const start = (page - 1) * DELETIONS_PER_PAGE;
          const pageDels = filteredDels.slice(start, start + DELETIONS_PER_PAGE);
          return (
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-foreground">
                  <Trash2 className="w-5 h-5 text-destructive" />
                  Account Deletions
                </CardTitle>
                <div className="relative mt-3">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={deletionSearch}
                    onChange={(e) => { setDeletionSearch(e.target.value); setDeletionsPage(1); }}
                    placeholder="Search deleted accounts by email, name or plan..."
                    className="pl-9 bg-background"
                  />
                </div>
              </CardHeader>
              <CardContent>
                {filteredDels.length > 0 ? (
                  <div className="space-y-1">
                    <div className="hidden sm:grid grid-cols-[1.5fr_1fr_110px_110px_150px_90px] gap-3 px-3 py-2 text-xs text-muted-foreground font-medium border-b border-border">
                      <span>Email</span>
                      <span>Name</span>
                      <span>Was supporter</span>
                      <span>Deleted by</span>
                      <span className="text-right">When</span>
                      <span />
                    </div>
                    {pageDels.map((d) => {
                      const name = [d.first_name, d.last_name].filter(Boolean).join(" ") || "—";
                      return (
                        <div key={d.id} className="grid grid-cols-1 sm:grid-cols-[1.5fr_1fr_110px_110px_150px_90px] gap-1 sm:gap-3 px-3 py-2.5 rounded-lg hover:bg-muted/30 transition-colors border-b border-border/30 last:border-0 items-center">
                          <span className="text-sm text-foreground truncate">{d.email || "—"}</span>
                          <span className="text-sm text-muted-foreground truncate">{name}</span>
                          <span className={`text-xs font-medium ${d.was_premium ? "text-secondary" : "text-muted-foreground"}`}>
                            {d.was_premium ? `Yes${d.premium_plan ? ` · ${d.premium_plan}` : ""}` : "No"}
                          </span>
                          <span className="text-xs text-muted-foreground capitalize">{d.deleted_by}</span>
                          <span className="text-xs text-muted-foreground sm:text-right">
                            {formatSpDateTime(d.created_at)}
                          </span>
                          <div className="sm:justify-self-end">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs"
                              onClick={() => {
                                setManagingDeletion(managingDeletion === d.id ? null : d.id);
                                setManagePlan(["monthly", "quarterly", "annual"].includes(d.premium_plan || "") ? (d.premium_plan as string) : "monthly");
                                setManageUntil("");
                              }}
                            >
                              <Crown className="w-3.5 h-3.5 mr-1 text-amber-400" />
                              Plan
                            </Button>
                          </div>
                          {managingDeletion === d.id && (
                            <div className="col-span-full mt-2 rounded-lg border border-border/60 bg-muted/20 p-3 space-y-3">
                              <p className="text-[11px] text-muted-foreground">
                                Manage the supporter access tied to <span className="text-foreground">{d.email || "—"}</span>. It is restored automatically if they sign up again with this email.
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                  <label className="text-xs text-muted-foreground">Plan</label>
                                  <Select value={managePlan} onValueChange={setManagePlan}>
                                    <SelectTrigger className="bg-background h-9"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="monthly">Monthly</SelectItem>
                                      <SelectItem value="quarterly">Quarterly</SelectItem>
                                      <SelectItem value="annual">Annual</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                                <div className="space-y-1.5">
                                  <label className="text-xs text-muted-foreground">Active until</label>
                                  <Input type="date" value={manageUntil} onChange={(e) => setManageUntil(e.target.value)} className="bg-background h-9" />
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Button size="sm" className="h-8" disabled={managing} onClick={() => grantSupporterForEmail(d.email || "")}>
                                  {managing ? "Saving..." : "Save supporter access"}
                                </Button>
                                <Button size="sm" variant="outline" className="h-8 border-destructive/40 text-destructive hover:bg-destructive/10" disabled={managing} onClick={() => revokeSupporterForEmail(d.email || "")}>
                                  Revoke access
                                </Button>
                                <Button size="sm" variant="ghost" className="h-8" onClick={() => setManagingDeletion(null)}>Close</Button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {totalDelPages > 1 && (
                      <div className="flex items-center justify-between pt-4 border-t border-border mt-2">
                        <span className="text-xs text-muted-foreground">
                          Page {page} of {totalDelPages} ({filteredDels.length}{q ? ` of ${deletions.length}` : ""} deletions)
                        </span>
                        <div className="flex items-center gap-2">
                          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setDeletionsPage(Math.max(1, page - 1))}>
                            <ChevronLeft className="w-4 h-4" />
                          </Button>
                          <Button variant="outline" size="sm" disabled={page >= totalDelPages} onClick={() => setDeletionsPage(Math.min(totalDelPages, page + 1))}>
                            <ChevronRight className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-6 text-sm">{q ? "No deleted accounts match your search." : "No account deletions yet."}</p>
                )}
              </CardContent>
            </Card>
          );
        })()}

        <CanceledSubscriptionsSection />
      </main>

    </div>
  );
};

export default Admin;
