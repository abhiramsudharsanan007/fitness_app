// The Help screen's topics (app/help.tsx), in plain words. Keep these in step
// with what the app does when a feature changes. A topic's key can be linked
// to directly: /help?topic=food opens that one.
import { APP_NAME } from "@/constants/brand";

export interface HelpTopic {
  key: string;
  title: string;
  /** One line under the title. */
  summary: string;
  points: string[];
  /** Ionicons name. */
  icon: string;
}

export const HELP: HelpTopic[] = [
  {
    key: "start",
    title: "Getting started",
    icon: "sparkles",
    summary: "What the app does and how to begin",
    points: [
      `${APP_NAME} keeps food, training, steps, water, sleep, weight and health readings in one place. You type or pick what happened; nothing is read from phone sensors.`,
      "Start on Today: calories left, today's training and a checklist for the day. The purple card suggests the one most useful thing to do next; tap \"Not now\" to see another.",
      "The + button (Quick add) logs anything from any screen: a meal, water, a check-in, weight, steps or sleep.",
      "Everything is saved on your device first, so the app works offline. With an account it syncs to your other devices.",
    ],
  },
  {
    key: "today",
    title: "Today, tiles and rings",
    icon: "today",
    summary: "Reading the Today screen",
    points: [
      "The mountains at the top are your week: each day is as tall as the share of its checklist you did, and the sun climbs today’s as you go. A finished day gets a gold summit. Tap a past day to see its list, tick something you forgot, or open its food diary. Progress shows your range over a month or three.",
      "Today's checklist ticks training, water and sleep off as you log them. Sleep counts from half an hour below your goal, and rest days ask for no training. Medicines and your own habits you tick yourself.",
      "Edit the checklist (the sliders button on it) to add your own habits, up to 10, or switch goals on and off, like protein and steps.",
      "Three rings fill through the day: Exercise (active minutes), Move (steps) and Fuel (protein). Close all three for a complete day.",
      "Each tile shows one thing. Tap a full tile to see its history; tap an empty one to log it.",
      "Edit Today (at the bottom) hides and reorders tiles; Food, water, sleep, steps and medicines are off to begin with because the rest of Today covers them. Readiness shows on the Daily activity tile, and Fasting appears once you use it.",
      "Exercise this week counts from Monday, like the workout planner: exercise minutes, workouts and what you lifted.",
      "From Sunday evening to Monday, the purple card offers your week: how it went, what went well and one thing to try next. Progress → Trends has it any time.",
      "Your logging streak allows one missed day a week without breaking.",
    ],
  },
  {
    key: "food",
    title: "Logging food",
    icon: "restaurant",
    summary: "Six ways to log a meal",
    points: [
      "Describe it: type \"2 idli and sambar\" and the app estimates each item. Check the portions, then save.",
      "Camera: snap your plate for an estimate, or switch to Barcode to scan a packet (on an http address, take a photo of the barcode instead). \"Snap a meal\" in the + menu opens it from any screen.",
      "Check the estimate before you add it: set how many portions you ate, or say what's wrong (\"it was paneer, not chicken\") and tap Fix it.",
      "The photo is only used for the estimate. Zenith doesn't keep it, so it takes no space.",
      "Search: over 100 built-in foods plus Open Food Facts and USDA. Before you type, it shows your recent foods to log again in one tap.",
      "Your usual meals (eaten on 3+ of the last 14 days) appear first in Quick add.",
      "In the Coach chat, just say what you ate: \"had dal rice for lunch\". It shows the items and logs them when you tap Log.",
      "Meal ideas (Eat) suggest what and how much to eat for the meals left today, sized to your remaining calories and protein and filtered by your diet.",
    ],
  },
  {
    key: "coach",
    title: "The Coach",
    icon: "chatbubble-ellipses",
    summary: "Asking questions and logging by chat",
    points: [
      "Ask about your meals, training or progress. The coach sees a short summary of your goals and recent days, never your full history.",
      "Tell it what happened (\"drank 500 ml water\", \"weighed 78.4 kg\", \"walked 6000 steps\", \"slept 7 hours\") and it offers to log it. Nothing is saved until you tap Log, and Undo is there after.",
      "Training works the same way: \"bench press 3x10 at 60 kg, squats 5x5 100 kg\" logs a finished workout, \"ran 30 min\" or \"45 min yoga\" adds exercise minutes.",
      "When the coach suggests a meal or a workout, say \"add it to my tracker\". A suggested workout can be logged as done or started in Train.",
      "Before you log, Edit meal and macros or Edit workout lets you fix the amounts. The four tiles on an empty chat put an example in the message box for you to change and send.",
      "Exercise names in the coach's replies are links: tap one to open its form guide. Plan with AI and Exercise library at the top take you to Train.",
      "Water, weight, steps, sleep and training are read on your device; meals use the food reader on the server. Questions always go to the coach.",
      "Coach chats stay on this device. AI features have a daily limit.",
    ],
  },
  {
    key: "train",
    title: "Training and the lifting coach",
    icon: "barbell",
    summary: "Workouts, routines and progression",
    points: [
      "Start a workout in Train, add exercises and tick sets as you go. Save a workout as a routine to repeat it.",
      "While you train, what you did last time sits beside each set, so you know what to match or beat.",
      "The lifting coach suggests each set: work in 8–12 reps, then add weight (2.5 kg, 5 kg for legs). Under 8 reps it treats the lift as strength work.",
      "After three sessions with no progress it suggests a 10% lighter session to reset. Barbell lifts show warm-ups and plates per side.",
      "A set that beats your best estimated one-rep max earns a trophy.",
      "The exercise library has about 870 exercises. Browse by muscle on the body map or filter by equipment; each one has step-by-step form instructions and a mascot that shows the movement.",
      "Common lifts are saved under their everyday name: the library's \"Barbell Bench Press - Medium Grip\" becomes \"Bench press\", so your history, the lifting coach and your plan all count it.",
      "During a workout, Demo and rep counter paces each rep (2, 3 or 4 seconds) and can count out loud. Timed moves like a plank get a hold timer. Either way, you check the reps, weight or seconds before the set is saved.",
      "After you save a set, one panel shows it was saved (with Undo), counts down your rest and shows what's next. Start next set carries on; the rest timer survives a refresh.",
      "Routines can be built by hand, set by set. A routine rule shows a shortcut on Today at a time and on days you choose: a workout, the check-in or the food diary.",
    ],
  },
  {
    key: "plan",
    title: "Planning your training week",
    icon: "calendar",
    summary: "Plan days ahead and tick them off",
    points: [
      "Train → Plan your week. Suggest a week builds one from your days, equipment and body goal. Plan with AI writes today's workout or the whole week and can take requests like \"bad knee\". Build my own lets you write each day.",
      "Each weekday repeats every week. Change on a day can apply to every week or just that date.",
      "Tick exercises as you do them, or tap Start this workout at the top of Train: finishing it ticks them for you. Empty workout starts one with nothing in it.",
      "The dots show each day: green done, red missed, a ring for rest. A workout on a rest day shows green too, without changing your score. The header counts planned days done so far.",
      "Today's training on Today shows the session planned for today, and Start this workout opens it in one tap.",
    ],
  },
  {
    key: "goal",
    title: "Body goal and targets",
    icon: "body",
    summary: "From the look you want to daily numbers",
    points: [
      "Choose a look (lean, athletic, muscular, toned, strong or healthier) and how you look now. The app works out a goal weight range from your lean mass.",
      "The plan comes in phases: lose fat, build muscle, or both at once for new lifters. Pace sets how fast; it never plans below a healthy weight.",
      "Your daily calories, protein, carbs and fat follow from the current phase. Change them in Progress → Body → Daily targets.",
      "\"Update weekly by itself\" adjusts calories from your real weight trend (smoothed, so one heavy day doesn't count).",
    ],
  },
  {
    key: "progress",
    title: "Progress",
    icon: "stats-chart",
    summary: "Trends, Body and Health",
    points: [
      "Trends: your week or month at a glance, with averages, charts and a picture to share. Rings and more about your food opens your ring history, macros, meal times and top foods.",
      "Your level grows with points for logging, moving and sleeping 7 hours or more, each counted once a day. Eating less never earns points.",
      "Body: body goal, weight with its trend line, tape measurements, daily targets and profile.",
      "Health: readiness, blood pressure and other readings, medicines, sleep consistency, fasting, cycle, and \"what affects what\" once you have 30+ days.",
      "Doctor report: Health → Report makes a 30 or 90 day summary to print or save as a PDF.",
    ],
  },
  {
    key: "health",
    title: "Health readings, cycle and fasting",
    icon: "medkit",
    summary: "Vitals, medicines, cycle tracking",
    points: [
      "Log blood pressure, resting heart rate, glucose and SpO2 from the morning check-in or Progress → Health. Labels describe the reading; they're not a diagnosis.",
      "Medicines: add them once, then tick them off each day.",
      "Cycle: tap days on the calendar to mark a period. The app learns your average cycle and estimates the next period and fertile window (an estimate, not contraception).",
      "Fasting: start and stop a fast; past fasts are kept.",
    ],
  },
  {
    key: "reminders",
    title: "Reminders",
    icon: "notifications",
    summary: "Gentle nudges at the right time",
    points: [
      "Turn on reminders in Progress → Health: morning check-in, medicines, wind-down and water.",
      "In the phone app they're normal notifications. In a browser they only arrive while the tab is open.",
    ],
  },
  {
    key: "privacy",
    title: "Sync, privacy and backups",
    icon: "shield-checkmark",
    summary: "Where your data lives",
    points: [
      "Your data is saved on your device and, with an account, in your private space on the server. Nobody else's account can read it.",
      "AI features send only what each request needs. No ads, no trackers.",
      "Export a backup or a spreadsheet from Connections. Reset your data or delete your account from the account menu.",
    ],
  },
  {
    key: "install",
    title: "Install and offline",
    icon: "download-outline",
    summary: "Use it like an app",
    points: [
      "On a phone browser, use \"Add to Home screen\" (or Install) to open it like an app.",
      "Logging, charts and meal ideas work offline. AI, food search and barcode lookups need the internet.",
    ],
  },
  {
    key: "trouble",
    title: "Something not working?",
    icon: "information-circle",
    summary: "Quick fixes",
    points: [
      "AI or food search says it needs the server: check your internet. If it keeps happening, the server may be restarting; try again in a minute.",
      "The page looks out of date after an update: close the tab and open it again.",
      "The barcode camera doesn't open: the browser only allows a live camera on a secure (https) address. Use \"Scan from a photo\" instead.",
      "Forgot your password? Choose \"Forgot password?\" on the sign-in screen. Signed in already? Change it from the account menu. A reset link works once.",
      "Sync looks stuck: open the account menu and tap Sync now.",
    ],
  },
];

/** Topics matching a search, by title, summary or text. */
export function searchHelp(q: string, topics = HELP): HelpTopic[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return topics;
  return topics.filter((t) => {
    const hay = `${t.title} ${t.summary} ${t.points.join(" ")}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
