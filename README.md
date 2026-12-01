<div align="center">

# WarmWindow

### Predictable reset windows for Claude Code

*One tiny scheduled ping. Your usage window resets on a clock **you** choose, not whenever you happened to start.*

[![Warmup](https://github.com/ItsMeHasanlee/claude-warmup/actions/workflows/warmup.yml/badge.svg)](https://github.com/ItsMeHasanlee/claude-warmup/actions/workflows/warmup.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Cost $0](https://img.shields.io/badge/cost-%240-brightgreen)

[Quick start](#quick-start) · [How it works](#how-it-works) · [Configuration](#configuration) · [Security](#security) · [Responsible use](#compliance--responsible-use)

</div>

---

> **In one sentence:** WarmWindow is a free GitHub Action that sends Claude one tiny "hello" on a schedule you set, so your 5-hour usage limit always resets at a time you can count on. No servers, no extra cost, no magic.

**Who's it for?** Anyone on Claude Pro/Max who's tired of their usage window resetting at random times: students, indie hackers, and 9-to-5 engineers alike.

## What it is (and what it isn't)

Claude Pro/Max usage runs on a rolling **5-hour window**: it starts the moment you send your first message and resets 5 hours later. Because it's anchored to *when you started*, your reset time drifts day to day, and often lands right in the middle of your work.

**WarmWindow** sends one minimal message on a fixed schedule, so your window always opens at times *you* pick. No more guessing when the next reset hits.

> **The honest part. Read this first.**
> WarmWindow does **not** give you extra usage, raise your limits, or bypass anything. It only makes your reset times **predictable**. One ping per window is all it takes; more would simply be waste. If you're looking for "more quota," this isn't that tool, and no honest tool is.

## Why it's different

| | **WarmWindow** | Typical warmup scripts |
|---|---|---|
| Promise | Predictable resets, stated plainly | "Beat the limit / unlock hours" |
| Schedule | **Your choice**: 24/7 cadence *or* workday-anchored | Usually one fixed mode |
| Footprint | Leanest possible ping: Haiku, no session persisted | Often heavier prompts |
| Infra | GitHub Actions + a free Cloudflare cron that fires on the minute, **$0** | Sometimes an external host |
| Security | No workflow token permissions, no PR triggers, encrypted secrets | Varies |
| Stance | Transparent + compliance-first | Often silent on the terms |

## How it works

```
Cloudflare cron (your schedule, on the minute)
        |   starts the workflow through the GitHub API
        v
  throwaway runner  ->  installs the Claude Code CLI
        |
        v
  claude -p "hello world!" --model haiku --no-session-persistence
        |   (authenticates with YOUR OAuth token, stored as an encrypted secret)
        v
  your 5-hour window opens at a predictable time  ->  runner is destroyed
```

Nothing is stored. The runner is wiped after each run, so there is no chat history and no trace left behind.

## Quick start

1. **Get a long-lived token** (requires Claude Pro/Max):
   ```bash
   npm install -g @anthropic-ai/claude-code
   claude setup-token            # prints a token starting with sk-ant-oat...
   ```
2. **Use this template** to create your own repo (keep it private if you prefer).
3. **Add the token as a secret:** `Settings -> Secrets and variables -> Actions -> New repository secret`
   - **Name:** `CLAUDE_CODE_OAUTH_TOKEN`
   - **Value:** the token from step 1
4. **Test:** `Actions -> WarmWindow -> Run workflow`. A green check means the ping works.
5. **Set up the trigger** (free Cloudflare account), from the `trigger/` folder:
   - In `wrangler.toml`, set `REPO` to your repo and pick your `crons` (see [Configuration](#configuration); times are UTC).
   - Create a [fine-grained token](https://github.com/settings/personal-access-tokens/new) for this repo only, permission **Actions: Read and write**.
   ```bash
   npx wrangler login
   npx wrangler deploy
   npx wrangler secret put GITHUB_TOKEN    # paste the fine-grained token
   ```

## Configuration

The schedule lives in `trigger/wrangler.toml`. Cloudflare cron runs in **UTC only**, so you convert from your local time. Pick whichever mode fits how you work.

### Mode A: Predictable all day (default)

A ping every 6 hours, around the clock. Best if your hours are irregular or you just want resets you can rely on at any time.

```toml
[triggers]
crons = ["0 0,6,12,18 * * *"]   # 00:00 06:00 12:00 18:00 UTC
```

**Why 6 hours, not the 5-hour window length?** The extra hour is a deliberate **buffer**: it guarantees each ping lands *after* the previous window expired, so you always start a clean one. And 6 divides 24 evenly (4 equal slots a day), so the schedule stays locked to the same clock times forever, with **no drift**.

### Mode B: Anchored to your workday (great for 9-to-5)

One warmup a few hours before you start, so your window resets *into* your morning instead of at a random time. The window is **5 hours**, so:

> **reset time = warmup time + 5 hours**

Want to arrive at 09:00 and have your window refresh at 11:00? Warm up at **06:00 local** (`06:00 + 5h = 11:00`). You start on a nearly-full window, and your own work rolls the next one into the afternoon.

Convert your local warmup time to UTC for the cron:

| You start work | Warm up (local) | Timezone | cron (UTC) |
|---|---|---|---|
| 09:00 | 06:00 | London (UTC+0) | `0 6 * * 1-5` |
| 09:00 | 06:00 | New York (UTC-5) | `0 11 * * 1-5` |
| 09:00 | 06:00 | Baku (UTC+4) | `0 2 * * 1-5` |

> Rule of thumb: `UTC = local - your_offset`. The `1-5` means Monday to Friday (drop it for every day).

> Daylight saving shifts these: in summer **London** is UTC+1 (`0 5 * * 1-5`) and **New York** is UTC-4 (`0 10 * * 1-5`). **Baku** stays UTC+4 all year.

**Cover the afternoon too:** add a second ping six hours later. Baku `0 2,8 * * 1-5` warms 06:00 and 12:00 local, so fresh windows land at 11:00 and 17:00.

### Why not GitHub's own cron?

GitHub's `schedule` trigger is best-effort. In practice it skipped about half of the runs and started the rest **1 to 3 hours late**, so the reset time was anything but predictable. Cloudflare cron fires on the minute and a manual workflow start begins within seconds.

> **Tip:** check your current window any time with `/usage` in Claude Code, or at claude.ai/settings/usage.

> **Why so simple?** WarmWindow is intentionally stateless: no usage polling, no adaptive retries. See [DESIGN.md](DESIGN.md) for why a fixed schedule beats a "smarter" one, even when a ping lands at an awkward moment.

## Security

- Your token lives in an **encrypted GitHub Actions secret**: never in the code, never in git history.
- The workflow references it only as `${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}` and **never prints it**; GitHub masks secrets in logs.
- The workflow has **no `pull_request` trigger**, so a fork can never run it against your secret.
- The workflow's own GitHub token has **no permissions** at all.
- The Cloudflare Worker holds a fine-grained token that can only start workflows in this one repo. It has no public URL; only its cron runs it.
- If a token is ever exposed, revoke it and run `claude setup-token` again.

## Compliance & responsible use

WarmWindow is designed to be used **honestly and within the rules**:

- It uses **only** the official Claude Code CLI and **your own** account credentials.
- It sends **one minimal request** per window. It does not scrape, parallelize, share accounts, or attempt to exceed any limit.
- It grants **no extra quota**, only predictable timing.

**You are responsible** for ensuring your usage complies with [Anthropic's Consumer Terms](https://www.anthropic.com/legal/consumer-terms) and [Usage Policy](https://www.anthropic.com/legal/aup). Automated, scheduled requests against your own account are at your own discretion and risk. If those terms prohibit scheduled keep-alive requests, **do not use this tool.**

## FAQ

**Does this get me more usage?** No. Same limits, just predictable reset times.

**Will it clutter my chat history?** No. Each run happens quietly in the background on a throwaway machine. It never opens a real chat, so nothing shows up in claude.ai.

**Does it cost anything?** No servers and no API billing. It runs on free GitHub Actions and the free Cloudflare Workers plan, and the single Haiku ping sits inside your existing subscription.

**Is my token safe in a public repo?** Yes. Secrets are encrypted and never stored in files. See [Security](#security).

## Contributing

WarmWindow is deliberately tiny: basically one workflow file. If you can make it clearer or safer (a better doc, a new timezone recipe, a smarter default), open an issue or a pull request. To use it yourself, just hit **Use this template** and adapt it to your own routine.

## Credits

WarmWindow builds on a warmup technique the Claude developer community has explored in several open-source projects, with a focus on staying clean, honest, and security-first.

## Disclaimer

WarmWindow is an independent, community-maintained project. It is **not affiliated with, endorsed by, or sponsored by Anthropic**. "Claude" and "Claude Code" are trademarks of Anthropic, PBC, used here purely descriptively to indicate compatibility. The software is provided "as is", without warranty of any kind. See [LICENSE](LICENSE).

## License

[MIT](LICENSE) © 2026
