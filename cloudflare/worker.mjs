// Only scheduled events may dispatch. Never expose a public trigger.
export default {
  async scheduled(event, env) {
    const live = env.LIVE === "true";
    if (live && !["27 0 * * *", "55 3 * * *"].includes(event.cron))
      throw new Error("Unexpected production schedule");
    const age = Date.now() - event.scheduledTime;
    if (!Number.isFinite(age) || age < -60000 || age > 30 * 60000)
      throw new Error("Outside dispatch window");
    if (!env.GH_DISPATCH_TOKEN) throw new Error("Missing GH_DISPATCH_TOKEN");
    // Avoid replaying an ambiguous POST if the response is lost.
    event.noRetry?.();
    const res = await fetch("https://api.github.com/repos/yukitoketekita/xmSport/actions/workflows/xmsport.yml/dispatches", {
      method: "POST",
      redirect: "manual",
      headers: {
        "User-Agent": "xmsport-scheduler",
        Accept: "application/vnd.github+json",
        Authorization: "Bearer " + env.GH_DISPATCH_TOKEN,
        "X-GitHub-Api-Version": "2026-03-10",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ref: "main", inputs: {probe: !live}}),
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) throw new Error("GitHub HTTP " + res.status + " request " + res.headers.get("x-github-request-id"));
    console.log(JSON.stringify({cron: event.cron, probe: !live, status: res.status}));
  }
};
