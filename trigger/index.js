// Starts the warmup workflow on GitHub at exact times.
// GitHub's own `schedule` trigger is best-effort: under load it drops runs
// or starts them hours late, which defeats a predictable reset time.
// Cloudflare cron triggers fire on the minute, and a workflow_dispatch
// starts within seconds.

const WORKFLOW = 'warmup.yml';

async function dispatch(env) {
  const res = await fetch(
    `https://api.github.com/repos/${env.REPO}/actions/workflows/${WORKFLOW}/dispatches`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        'User-Agent': 'claude-warmup-trigger',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({ ref: 'main' }),
    },
  );
  if (res.status !== 204) {
    throw new Error(`GitHub answered ${res.status}: ${await res.text()}`);
  }
}

export default {
  async scheduled(_controller, env) {
    try {
      await dispatch(env);
    } catch (first) {
      // One retry covers a passing network or GitHub hiccup.
      await new Promise((r) => setTimeout(r, 15_000));
      await dispatch(env).catch((second) => {
        throw new Error(`Dispatch failed twice: ${first.message} / ${second.message}`);
      });
    }
  },
};
