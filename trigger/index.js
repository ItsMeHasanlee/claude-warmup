// Starts the warmup workflow on GitHub at exact times (cron in wrangler.toml).
// GitHub's own `schedule` trigger is best-effort: under load it drops runs
// or starts them hours late, which defeats a predictable reset time.

const WARN_DAYS = 14;

// Returns the day the GitHub token expires, or null when it never does.
async function dispatch(env, inputs = {}) {
  const res = await fetch(
    `https://api.github.com/repos/${env.REPO}/actions/workflows/warmup.yml/dispatches`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        'User-Agent': 'claude-warmup-trigger',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({ ref: 'main', inputs }),
    },
  );
  if (res.status !== 204) {
    throw new Error(`GitHub answered ${res.status}: ${await res.text()}`);
  }
  return res.headers.get('github-authentication-token-expiration')?.slice(0, 10) ?? null;
}

export default {
  async scheduled(controller, env) {
    const expires = await dispatch(env);

    // An expired token would stop the pings without a sound. So in its last
    // two weeks one extra run a day fails on purpose, with the first ping,
    // and GitHub e-mails the owner about it.
    const now = new Date(controller.scheduledTime);
    const [minute, hour] = controller.cron.split(' ').map((field) => parseInt(field, 10));
    const firstPing = now.getUTCMinutes() === minute && now.getUTCHours() === hour;
    const daysLeft = (Date.parse(expires) - now) / 86_400_000;
    if (firstPing && daysLeft < WARN_DAYS) {
      await dispatch(env, {
        warning: `The GitHub token of the trigger expires on ${expires}. Store a new one before that day (README, step 5), or the pings stop.`,
      });
    }
  },
};
