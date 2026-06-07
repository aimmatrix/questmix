// QuestMix — API smoke test.
// Exercises every REST endpoint against a running server and verifies the
// responses are correctly shaped. Logs a ✓/✗ line per check and exits non-zero
// on any failure.
//
//   pnpm dev:server          # in one terminal
//   pnpm test:api            # in another  (-> tsx server/smoke-test.ts)
//
// NOTE: this performs a few writes (like/comment/vote/book/accept/etc.). Run
// `pnpm db:reset` afterwards to restore a pristine demo state.
import "./env";

const BASE = `http://localhost:${process.env.PORT || 3001}`;
let pass = 0;
let fail = 0;

const G = "\x1b[32m";
const R = "\x1b[31m";
const D = "\x1b[2m";
const X = "\x1b[0m";

function check(name: string, cond: boolean, detail = ""): void {
  if (cond) {
    pass++;
    console.log(`${G}✓${X} ${name}${detail ? ` ${D}${detail}${X}` : ""}`);
  } else {
    fail++;
    console.error(`${R}✗ ${name}${X}${detail ? ` ${D}${detail}${X}` : ""}`);
  }
}

async function getJson(path: string): Promise<any> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`GET ${path} -> ${res.status}`);
  return res.json();
}
async function send(method: string, path: string, body?: unknown): Promise<any> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${await res.text()}`);
  return res.json();
}
async function step(name: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
  } catch (err) {
    fail++;
    console.error(`${R}✗ ${name}${X} ${D}${err instanceof Error ? err.message : String(err)}${X}`);
  }
}

const isArr = (v: unknown) => Array.isArray(v);

async function main(): Promise<void> {
  // Wait for the server to be reachable.
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) break;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  console.log(`\n${D}QuestMix API smoke test → ${BASE}${X}\n`);

  await step("health", async () => {
    const h = await getJson("/api/health");
    check("GET /api/health", h.ok === true, `ai:${h.ai?.configured ? "live" : "mock"} db.users:${h.db?.users}`);
  });

  await step("profile", async () => {
    const p = await getJson("/api/profile");
    check("GET /api/profile", p.id === "u1" && typeof p.questScore === "number" && typeof p.streak === "number", `${p.displayName} L${p.level} ${p.questScore}pts`);
    const upd = await send("PUT", "/api/profile", { bio: "smoke-test bio" });
    check("PUT /api/profile", upd.bio === "smoke-test bio");
  });

  await step("quests", async () => {
    const quests = await getJson("/api/quests");
    check("GET /api/quests", isArr(quests) && quests.length >= 8, `${quests.length} quests`);
    const one = await getJson(`/api/quests/${quests[0].id}`);
    check("GET /api/quests/:id", one.id === quests[0].id);
    const acc = await send("POST", `/api/quests/${quests[0].id}/accept`, {});
    check("POST /api/quests/:id/accept", acc.success === true);
    const gen = await send("POST", "/api/quests/generate", { interests: ["food", "explore"] });
    check("POST /api/quests/generate", typeof gen.id === "string" && gen.aiGenerated === true, `"${gen.title}"`);
  });

  await step("feed + posts", async () => {
    const feed = await getJson("/api/feed");
    check("GET /api/feed", isArr(feed) && feed.length >= 10, `${feed.length} posts`);
    const completion = feed.find((p: any) => p.postType === "quest_completion");
    check("feed has AI-verified completions", !!completion && completion.aiVerified === true, completion ? `${completion.confidenceScore}% conf` : "");
    check("feed authors carry handle", typeof feed[0].author?.handle === "string", feed[0].author?.handle);
    const like = await send("POST", `/api/posts/${feed[0].id}/like`, {});
    check("POST /api/posts/:id/like", like.success === true && typeof like.likes === "number");
    const comment = await send("POST", `/api/posts/${feed[0].id}/comment`, { text: "smoke 🔥" });
    check("POST /api/posts/:id/comment", comment.text === "smoke 🔥" && !!comment.author);
  });

  await step("conversations + messages", async () => {
    const convos = await getJson("/api/conversations");
    check("GET /api/conversations", isArr(convos) && convos.length >= 3, `${convos.length} chats`);
    check("conversations carry unread + lastMessage", convos.every((c: any) => typeof c.unread === "number" && typeof c.lastMessage === "string"), `unread: ${convos.map((c: any) => c.unread).join(",")}`);
    const msgs = await getJson(`/api/messages/${convos[0].id}`);
    check("GET /api/messages/:id (enriched)", isArr(msgs) && msgs.every((m: any) => "senderName" in m && "isOwn" in m), `${msgs.length} msgs`);
    const sent = await send("POST", "/api/messages", { senderId: "u1", groupId: convos[0].id, content: "smoke test msg" });
    check("POST /api/messages", sent.message?.text === "smoke test msg" && sent.message?.isOwn === true);
  });

  await step("communities", async () => {
    const list = await getJson("/api/communities");
    check("GET /api/communities", isArr(list) && list.length >= 2, list.map((c: any) => c.name).join(", "));
    const detail = await getJson(`/api/communities/${list[0].id}`);
    check("GET /api/communities/:id", isArr(detail.members) && isArr(detail.leaderboard) && isArr(detail.posts), `${detail.members.length} members`);
  });

  await step("teams", async () => {
    const teams = await getJson("/api/teams");
    check("GET /api/teams", isArr(teams) && teams.length >= 3);
    const t = await getJson(`/api/teams/${teams[0].id}`);
    check("GET /api/teams/:id", t.id === teams[0].id && isArr(t.members));
    const created = await send("POST", "/api/teams", { name: "Smoke Squad", memberIds: ["u2"] });
    check("POST /api/teams", created.name === "Smoke Squad" && created.members.length >= 1);
  });

  await step("leaderboard", async () => {
    const weekly = await getJson("/api/leaderboard?timeframe=weekly");
    check("GET /api/leaderboard?timeframe=weekly", isArr(weekly) && weekly[0].rank === 1, `#1 ${weekly[0].name}`);
    check("leaderboard flags a daily winner", weekly.some((u: any) => u.isDailyWinner));
    const groups = await getJson("/api/leaderboard/groups");
    check("GET /api/leaderboard/groups", isArr(groups) && typeof groups[0].totalScore === "number");
  });

  await step("activities", async () => {
    const acts = await getJson("/api/activities/discover?groupId=1");
    check("GET /api/activities/discover", isArr(acts) && acts.length >= 3, `${acts.length} activities`);
    check("activities include a wildcard reveal", acts.some((a: any) => a.revealedActivity));
    const vote = await send("POST", `/api/activities/${acts[acts.length - 1].id}/vote`, {});
    check("POST /api/activities/:id/vote", vote.success === true && typeof vote.votes === "number");
    const book = await send("POST", `/api/activities/${acts[1].id}/book`, { teamId: "t1" });
    check("POST /api/activities/:id/book", book.success === true && !!book.calendarEvent?.id);
  });

  await step("calendar", async () => {
    const events = await getJson("/api/calendar/events");
    check("GET /api/calendar/events", isArr(events), `${events.length} events`);
    const avail = await getJson("/api/calendar/availability");
    check("GET /api/calendar/availability", isArr(avail) && avail.length >= 7 && isArr(avail[0].slots), `${avail.length} days`);
    const added = await send("POST", "/api/calendar/events", { teamId: "t1", title: "Smoke Event", date: "2026-06-30" });
    check("POST /api/calendar/events", added.title === "Smoke Event" && !!added.id);
  });

  await step("challenges", async () => {
    const active = await getJson("/api/challenges");
    check("GET /api/challenges", isArr(active) && active.length >= 1, `${active.length} active/pending`);
    check("challenges have challenger + opponent", active.every((c: any) => c.challenger?.name && c.opponent?.skillLevel));
    const history = await getJson("/api/challenges/history");
    check("GET /api/challenges/history", isArr(history) && history.length >= 1, `${history.length} past`);
    const found = await getJson("/api/challenges/find-opponents");
    check("GET /api/challenges/find-opponents", !!found.opponent?.id, found.opponent?.name);
    const accepted = await send("POST", `/api/challenges/${found.opponent.id}/accept`, {});
    check("POST /api/challenges/:id/accept", accepted.success === true && accepted.challenge?.status === "active");
    const stat = await getJson(`/api/challenges/${accepted.challenge.id}`);
    check("GET /api/challenges/:id (status)", stat.id === accepted.challenge.id);
  });

  await step("users", async () => {
    const users = await getJson("/api/users");
    check("GET /api/users", isArr(users) && users.length >= 5, `${users.length} users`);
    const completions = await getJson("/api/users/u1/completions");
    check("GET /api/users/:id/completions", isArr(completions));
  });

  console.log(`\n${pass + fail} checks — ${G}${pass} passed${X}${fail ? `, ${R}${fail} failed${X}` : ""}\n`);
  process.exit(fail ? 1 : 0);
}

main().catch((err) => {
  console.error(`${R}smoke test crashed:${X}`, err);
  process.exit(1);
});
