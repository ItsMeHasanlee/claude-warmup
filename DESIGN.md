# Design notes: one fixed timetable

WarmWindow is a plain cron: no stored state, no usage polling. This note explains the timetable.

## What a ping can do

The 5-hour limit of Claude Pro/Max is a window. It starts at your first message after the previous window has ended, and it ends 5 hours later. So a ping meets one of three situations:

1. **No window is running.** The ping opens one. This is the only case that matters.
2. **A window is running.** The ping spends about 450 tokens and changes nothing.
3. **The limit is used up.** The ping is refused, spends nothing and changes nothing. The run stays green.

A ping never adds quota. It only decides when a window starts, and so when it resets.

## Why every 5 hours, with one rest a day

The first version pinged every 6 hours. That left one hour after each window in which nothing was running. Whoever started to work in that hour opened a window of their own, the next ping landed inside it and did nothing, and the reset moved off the clock.

Pings exactly 5 hours apart leave no such hole. At the minute one window ends the next one starts, and it does not matter whether the ping or your own message comes first: the reset time is the same.

A day has 24 hours, not 25, so 4 hours are left over. They form a single rest, and it belongs where you are least likely to be working: in your sleep. When a day goes off the clock (you worked through the rest, or a limit was reset early), the rest ends the drift and the first ping of the morning starts the timetable again.

## Why a second ping 5 minutes later

It is the spare, for a failed download or a slow runner. The start of a window is rounded down to ten minutes (true for every reset time seen so far), so a window opened at minute 5 still resets on the hour. When the first ping has worked, the spare is situation 2.

## Why not every hour, or a ping that follows the real reset

Both keep a window running around the clock, but the resets wander: five windows take 25 hours, so every day they fall an hour later. A reset you can plan around is the whole point.

## When a run is red

Only when something needs you: the ping got no answer for a reason other than a used-up limit, or the trigger's GitHub token expires within two weeks. GitHub e-mails you about red runs.
