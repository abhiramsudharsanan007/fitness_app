# Private beta: staging test before inviting testers

Run this on the hosted server (https://zenith-fit.duckdns.org) after deploying the
`codex/guided-workouts` branch. Use one **test account** (not your real one) on
**two devices**: device A = your Android phone (APK or Chrome), device B = a laptop browser.
Tick each box; anything that fails is a beta blocker.

## 1. Workout flow on a real phone (device A)
- [ ] Train → the top card shows today's planned session; **Start this workout** opens it.
- [ ] Open set 1 → **Log manually** (or count reps) → **Save set**.
- [ ] One panel shows: **Set saved** (with Undo), the rest countdown (+30 s, Skip rest), and **Up next**.
- [ ] While resting, pull to refresh / reload the page. The panel comes back and the countdown has kept going.
- [ ] Lock the phone for 30 s mid-rest, unlock: countdown is still right.
- [ ] **Undo** puts you back on the same set; save it again.
- [ ] **Start next set** opens the next set (same exercise first, then the next exercise).
- [ ] After the last set the panel says **All planned sets done** with **Finish workout**; saving shows the workout in History.
- [ ] Train → Workout plan → **Plan with AI**: both **Today** and **This week** produce a draft; saving Today doesn't change the repeating week.

## 2. Two devices, offline sets, no duplicates
- [ ] Sign in with the test account on A and B. Both show the same plan, meals and history.
- [ ] On A: turn on airplane mode. Start a workout, save 3 sets, finish it. Log a meal and water too.
- [ ] Still offline: Today shows "Offline. Changes are saved on this device."
- [ ] Reconnect A. Within a minute the notice clears (or tap **Retry sync**).
- [ ] On B: reload. The workout appears **once**, with each set **once** (count them in History), and the meal and water appear once.
- [ ] On B: edit that meal. On A: reload; the edit shows and nothing is duplicated.
- [ ] Sign out on A and sign in again: everything is still there once.
- [ ] In Supabase (Table editor → `workouts`): one row for that workout for this user.

## 2b. Photo logging (device A, then B)
The server needs this branch's backend too: "Fix it" uses the new `/api/food/fix`.
- [ ] + menu → **Snap a meal** opens the camera; allow it. The whole plate fits and the shutter works.
- [ ] The estimate appears with your photo. Change the portions; calories follow.
- [ ] **Something not right?** → type a correction → **Fix it** changes only that food. **Undo** restores it.
- [ ] Add it. The meal shows once in Meals (without the photo, which is never kept).
- [ ] Switch to **Barcode**: a packet is read by itself. **Type the number** works too.
- [ ] On B the meal appears once, with the same numbers.

## 3. Opening the app after a web update (the blank-screen issue)
- [ ] With the app open on B (and installed as a PWA if you use that), deploy a new build to the server.
- [ ] On B: switch back to the open tab and navigate between tabs. No blank screen; if a part of the app fails to load, the **"Zenith couldn't finish loading"** screen appears with a working Reload button.
- [ ] Close the tab, reopen the site: the new version loads (check a small visible change, or the version in Account → bottom).
- [ ] Same on A, including opening the installed app from the home screen after the deploy.
- [ ] Repeat once with a slow connection (Chrome DevTools → Network → Slow 4G) on first load.

## After the test
- Delete the test account's data, or keep the account just for future staging runs.
- Note anything odd (time, device, what you tapped) so it can be reproduced.
