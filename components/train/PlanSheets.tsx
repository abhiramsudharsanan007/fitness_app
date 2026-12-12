// The planner's sheets: suggest a week (on the device), ask the coach (AI),
// see and edit the whole week, and change one day (every week or just once).
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Button, Field, Notice, Segmented, Sheet, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { coachPlan } from "@/lib/api";
import { coachContext } from "@/lib/coach";
import { fromKey, todayKey } from "@/lib/date";
import { BodyGoal, EXPERIENCE, Experience, GOALS } from "@/lib/physique";
import {
  cleanPlan,
  Equipment,
  EQUIPMENT,
  isWorkout,
  PlanDay,
  PlanExercise,
  planFor,
  setDay,
  suggestWeek,
  TrainingPlan,
  weekdayOf,
  weekDates,
  WEEKDAYS,
} from "@/lib/plan";
import { useStore } from "@/lib/store";

/** One line about a day: "Upper body, 6 exercises" or "Rest". */
const dayLine = (d: PlanDay | null | undefined) => (!d ? "Nothing planned" : d.rest ? "Rest" : `${d.title}, ${d.exercises.length} exercise${d.exercises.length === 1 ? "" : "s"}`);

/** The week as a list, Monday first. */
function WeekPreview({ plan, onPick }: { plan: TrainingPlan; onPick?: (wd: number) => void }) {
  const { c } = useTheme();
  return (
    <View style={[styles.preview, { backgroundColor: c.raised }]}>
      {WEEKDAYS.map((name, wd) => {
        const d = plan.week[wd as 0];
        const body = (
          <>
            <Txt variant="captionStrong" style={{ width: 92 }}>
              {name}
            </Txt>
            <View style={{ flex: 1 }}>
              <Txt variant="caption" tone={isWorkout(d) ? "ink" : "muted"}>
                {dayLine(d)}
              </Txt>
              {isWorkout(d) && (
                <Txt variant="footnote" tone="muted" numberOfLines={1}>
                  {d.exercises.map((e) => e.name).join(", ")}
                </Txt>
              )}
            </View>
            {onPick && <Ionicons name="chevron-forward" size={16} color={c.inkSubtle} />}
          </>
        );
        return onPick ? (
          <Pressable
            key={name}
            onPress={() => onPick(wd)}
            accessibilityRole="button"
            accessibilityLabel={`${name}: ${dayLine(d)}. Change`}
            style={({ pressed }) => [styles.previewRow, pressed && { opacity: 0.7 }]}
          >
            {body}
          </Pressable>
        ) : (
          <View key={name} style={styles.previewRow}>
            {body}
          </View>
        );
      })}
    </View>
  );
}

/** Keep ticks and one-off days; replace the repeating week. */
const replaceWeek = (old: TrainingPlan, next: TrainingPlan): TrainingPlan => ({ ...old, week: next.week, source: next.source });

function DraftDaySheet({ plan, weekday, onSave, onClose, title }: {
  plan: TrainingPlan;
  weekday: number;
  onSave: (plan: TrainingPlan) => void;
  onClose: () => void;
  title?: string;
}) {
  const date = weekDates(todayKey())[weekday];
  return <DaySheet date={date} scope="week" onClose={onClose} titleOverride={title} draft={{
    plan,
    onSave: (next) => onSave({ ...next, source: plan.source }),
  }} />;
}

export function SuggestSheet({ onClose }: { onClose: () => void }) {
  const physique = useStore((s) => s.health.physique);
  const hadPlan = useStore((s) => Object.keys(s.plan.week).length > 0);
  const setPlan = useStore((s) => s.setPlan);
  const [goal, setGoal] = useState<BodyGoal>(physique?.goal ?? "athletic");
  const [days, setDays] = useState(3);
  const [equipment, setEquipment] = useState<Equipment>("gym");
  const [experience, setExperience] = useState<Experience>(physique?.experience ?? "new");
  const suggested = useMemo(() => suggestWeek({ goal, days, equipment, experience }), [goal, days, equipment, experience]);
  const [edited, setEdited] = useState<TrainingPlan | null>(null);
  const [editingDay, setEditingDay] = useState<number | null>(null);
  const plan = edited ?? suggested;

  if (editingDay !== null) return <DraftDaySheet plan={plan} weekday={editingDay} onSave={setEdited} onClose={() => setEditingDay(null)} />;

  return (
    <Sheet
      visible
      onClose={onClose}
      title="Suggest a week"
      footer={
        <Button
          label="Use this plan"
          full
          onPress={() => {
            setPlan((p) => replaceWeek(p, plan));
            onClose();
          }}
        />
      }
    >
      <View style={{ gap: SPACE.md }}>
        <View style={{ gap: 6 }}>
          <Txt variant="captionStrong" tone="muted">
            Days a week
          </Txt>
          <Segmented fill value={days} onChange={(n) => { setDays(n); setEdited(null); }} options={[2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))} />
        </View>
        <View style={{ gap: 6 }}>
          <Txt variant="captionStrong" tone="muted">
            Equipment
          </Txt>
          <Segmented fill value={equipment} onChange={(e) => { setEquipment(e); setEdited(null); }} options={EQUIPMENT.map((e) => ({ value: e.key, label: e.label }))} />
        </View>
        <View style={{ gap: 6 }}>
          <Txt variant="captionStrong" tone="muted">
            Goal{physique ? " (from your body goal)" : ""}
          </Txt>
          <Segmented scroll value={goal} onChange={(g) => { setGoal(g); setEdited(null); }} options={GOALS.map((g) => ({ value: g.key, label: g.label }))} />
        </View>
        <View style={{ gap: 6 }}>
          <Txt variant="captionStrong" tone="muted">
            Lifting experience
          </Txt>
          <Segmented fill value={experience} onChange={(e) => { setExperience(e); setEdited(null); }} options={EXPERIENCE.map((e) => ({ value: e.key, label: e.label }))} />
        </View>
        <Txt variant="captionStrong">Choose a day to edit the suggestion</Txt>
        <WeekPreview plan={plan} onPick={setEditingDay} />
        {edited && <Button label="Reset plan edits" variant="plain" onPress={() => setEdited(null)} />}
        <Txt variant="caption" tone="muted">
          Weights come from the lifting coach once you start: it picks up from your last session of each exercise.
          {hadPlan ? " This replaces your current week; ticks and one-off days stay." : ""}
        </Txt>
      </View>
    </Sheet>
  );
}

export function CoachPlanSheet({ onClose, initialScope = "week" }: { onClose: () => void; initialScope?: "today" | "week" }) {
  const physique = useStore((s) => s.health.physique);
  const experience = physique?.experience ?? "new";
  const hasExistingWeek = useStore((s) => Object.keys(s.plan.week).length > 0);
  const setPlan = useStore((s) => s.setPlan);
  const [request, setRequest] = useState("");
  const [scope, setScope] = useState(initialScope);
  const [days, setDays] = useState(4);
  const [equipment, setEquipment] = useState<Equipment>("gym");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<TrainingPlan | null>(null);
  const [editingDay, setEditingDay] = useState<number | null>(null);
  const [localDraft, setLocalDraft] = useState(false);
  const [date] = useState(todayKey);
  const weekday = weekdayOf(date);
  const daily = scope === "today";
  const todayDraft = draft?.week[weekday];
  const useDevicePlan = () => {
    const suggestion = suggestWeek({ days, equipment, experience, goal: physique?.goal ?? "healthy" });
    if (!daily) setDraft(suggestion);
    else {
      const day = suggestion.week[weekday];
      const workout = isWorkout(day) ? day : Object.values(suggestion.week).find(isWorkout);
      if (workout) setDraft({ ...suggestion, week: { [weekday]: workout } });
    }
    setLocalDraft(true);
  };

  const ask = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await coachPlan({
        days: daily ? 1 : days,
        weekday: daily ? weekday : undefined,
        equipment,
        goal: physique?.goal,
        experience: physique?.experience,
        request: request.trim() || undefined,
        context: coachContext(),
      });
      if (!Array.isArray(res.days)) throw new Error("The AI service is unavailable. You can use a device suggestion.");
      const week: Record<number, unknown> = {};
      for (const d of res.days) week[d.weekday] = d.rest ? { rest: true } : { title: d.title, exercises: d.exercises };
      const plan = cleanPlan({ week, dates: {}, done: {}, source: "coach" });
      if (daily) {
        const day = plan.week[weekday];
        const workout = isWorkout(day) ? day : Object.values(plan.week).find(isWorkout);
        if (!workout) throw new Error("The coach did not return a workout for today. Try again or use a device suggestion.");
        plan.week = { [weekday]: workout };
      } else {
        for (let i = 0; i < 7; i++) if (!plan.week[i as 0]) plan.week[i as 0] = { rest: true };
      }
      setLocalDraft(false);
      setDraft(plan);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The coach couldn't make a plan. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (draft && editingDay !== null) return <DraftDaySheet plan={draft} weekday={editingDay} onSave={setDraft} onClose={() => setEditingDay(null)} title={daily ? "Edit today’s workout" : undefined} />;

  return (
    <Sheet
      visible
      onClose={onClose}
      title="Ask the coach for a plan"
      footer={
        draft ? (
          <View style={styles.footer}>
            <Button label="Try again" variant="pearl" onPress={() => setDraft(null)} />
            <Button
              label={daily ? "Save today's workout" : "Use this plan"}
              disabled={daily && !isWorkout(todayDraft)}
              style={{ flex: 1 }}
              onPress={() => {
                if (daily && !isWorkout(todayDraft)) return;
                setPlan((p) => daily ? setDay(p, date, todayDraft ?? null, "date") : replaceWeek(p, draft));
                onClose();
              }}
            />
          </View>
        ) : (
          <Button label={busy ? "Planning" : "Make my plan"} icon="sparkles" full loading={busy} onPress={ask} />
        )
      }
    >
      {draft ? (
        <View style={{ gap: SPACE.md }}>
          {localDraft && <Notice>Device suggestion</Notice>}
          {daily ? (
            <>
              <Txt variant="bodyStrong">{dayLine(todayDraft)}</Txt>
              {isWorkout(todayDraft) && todayDraft.exercises.map((exercise, index) => (
                <Txt key={index}>{exercise.name} · {exercise.sets} × {exercise.reps}</Txt>
              ))}
              <Button label="Edit today's draft" variant="secondary" onPress={() => setEditingDay(weekday)} />
            </>
          ) : <WeekPreview plan={draft} onPick={setEditingDay} />}
          <Txt variant="caption" tone="muted">
            Choose a day to change exercises, sets or reps before using this plan.
            {daily ? " This changes today's session only." : hasExistingWeek ? " Using this draft replaces your repeating week. Your one-off days and checkmarks are kept." : ""}
          </Txt>
        </View>
      ) : (
        <View style={{ gap: SPACE.md }}>
          <Segmented fill value={scope} onChange={(value) => { if (!busy) { setScope(value); setError(""); } }} options={[{ value: "today", label: "Today" }, { value: "week", label: "This week" }]} />
          {!daily && <View style={{ gap: 6 }}>
            <Txt variant="captionStrong" tone="muted">
              Days a week
            </Txt>
            <Segmented fill value={days} onChange={setDays} options={[2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))} />
          </View>}
          <View style={{ gap: 6 }}>
            <Txt variant="captionStrong" tone="muted">
              Equipment
            </Txt>
            <Segmented fill value={equipment} onChange={setEquipment} options={EQUIPMENT.map((e) => ({ value: e.key, label: e.label }))} />
          </View>
          <Field
            label="Anything to know? (optional)"
            value={request}
            onChangeText={setRequest}
            placeholder="e.g. bad knee, 45 minutes max, want bigger arms"
            maxLength={200}
            multiline
          />
          {error ? <Notice tone="danger">{error}</Notice> : null}
          <Button label="Use a device suggestion" variant="plain" disabled={busy} onPress={useDevicePlan} />
        </View>
      )}
    </Sheet>
  );
}

export function WeekSheet({ onClose }: { onClose: () => void }) {
  const plan = useStore((s) => s.plan);
  const [editing, setEditing] = useState<string | null>(null);
  const [draftType, setDraftType] = useState<"suggest" | "coach" | null>(null);
  const dates = weekDates(todayKey());

  if (editing) return <DaySheet date={editing} scope="week" onClose={() => setEditing(null)} />;
  if (draftType === "suggest") return <SuggestSheet onClose={onClose} />;
  if (draftType === "coach") return <CoachPlanSheet onClose={onClose} />;
  return (
    <Sheet visible onClose={onClose} title="Your week" footer={<Button label="Done" full onPress={onClose} />}>
      <View style={{ gap: SPACE.md }}>
        <Txt tone="muted">Tap a day to plan it. Each day repeats every week until you change it.</Txt>
        <WeekPreview plan={plan} onPick={(wd) => setEditing(dates[wd])} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACE.xs }}>
          <Button label="Start from a suggested week" icon="sparkles" variant="plain" onPress={() => setDraftType("suggest")} />
          <Button label="Ask the coach for a new week" icon="chatbubble-ellipses-outline" variant="secondary" onPress={() => setDraftType("coach")} />
        </View>
      </View>
    </Sheet>
  );
}

const asReps = (s: string) => s.replace(/-/g, "–").slice(0, 20);

/** Change one day: rest, nothing, or a workout with its exercises; for every such weekday or just this date. */
export function DaySheet({ date, scope: fixedScope, onClose, draft, titleOverride }: {
  date: string;
  scope?: "week" | "date";
  onClose: () => void;
  titleOverride?: string;
  draft?: { plan: TrainingPlan; onSave: (next: TrainingPlan) => void };
}) {
  const { c } = useTheme();
  const plan = useStore((s) => s.plan);
  const routines = useStore((s) => s.routines);
  const setPlan = useStore((s) => s.setPlan);
  const current = planFor(draft?.plan ?? plan, date);
  const [scope, setScope] = useState<"week" | "date">(fixedScope ?? "week");
  const [kind, setKind] = useState<"workout" | "rest" | "none">(!current ? "none" : current.rest ? "rest" : "workout");
  const [title, setTitle] = useState(isWorkout(current) ? current.title : "");
  const [exercises, setExercises] = useState<PlanExercise[]>(isWorkout(current) ? current.exercises : []);
  const [name, setName] = useState("");
  const wd = weekdayOf(date);
  const d = fromKey(date);
  const once = `Only ${WEEKDAYS[wd].slice(0, 3)} ${d.getDate()} ${d.toLocaleString("en", { month: "short" })}`;

  const add = () => {
    const n = name.trim();
    if (!n || exercises.length >= 20) return;
    setExercises([...exercises, { name: n, sets: 3, reps: "8–12" }]);
    setName("");
  };
  const edit = (i: number, patch: Partial<PlanExercise>) => setExercises(exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)));

  const save = () => {
    const day: PlanDay | null =
      kind === "none" ? null : kind === "rest" ? { rest: true } : {
        title: title.trim() || "Workout",
        exercises: exercises.filter((e) => e.name.trim()).map((e) => ({ ...e, name: e.name.trim(), reps: e.reps.trim() || "10" })),
      };
    if (draft) draft.onSave(setDay(draft.plan, date, day, "week"));
    else setPlan((p) => setDay(p, date, day, scope));
    onClose();
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title={titleOverride ?? (scope === "week" ? `Every ${WEEKDAYS[wd]}` : once)}
      footer={<Button label={draft ? "Apply day edits" : "Save"} full disabled={kind === "workout" && !exercises.some((e) => e.name.trim())} onPress={save} />}
    >
      <View style={{ gap: SPACE.md }}>
        {!fixedScope && (
          <Segmented
            fill
            value={scope}
            onChange={setScope}
            options={[
              { value: "week", label: `Every ${WEEKDAYS[wd]}` },
              { value: "date", label: "Just this day" },
            ]}
          />
        )}
        <Segmented
          fill
          value={kind}
          onChange={setKind}
          options={[
            { value: "workout", label: "Workout" },
            { value: "rest", label: "Rest" },
            { value: "none", label: "No plan" },
          ]}
        />
        {kind === "workout" && (
          <>
            <Field label="Name" value={title} onChangeText={setTitle} placeholder="e.g. Upper body" maxLength={60} />
            {routines.length > 0 && (
              <View style={{ gap: 6 }}>
                <Txt variant="captionStrong" tone="muted">
                  Fill from a routine
                </Txt>
                <View style={styles.chips}>
                  {routines.slice(0, 8).map((r) => (
                    <Button
                      key={r.id}
                      label={r.name}
                      variant="secondary"
                      size="sm"
                      onPress={() => {
                        setTitle(r.name);
                        setExercises(r.exercises.map((e) => ({ name: e.name, sets: Math.max(1, e.sets.length), reps: e.sets[0]?.durationSec !== undefined ? `${e.sets[0].durationSec} s` : String(e.sets[0]?.reps ?? 10) })));
                      }}
                    />
                  ))}
                </View>
              </View>
            )}
            <View style={[styles.list, { backgroundColor: c.raised }]}>
              {exercises.length === 0 && (
                <Txt variant="caption" tone="muted">
                  No exercises yet. Add one below.
                </Txt>
              )}
              {exercises.map((e, i) => (
                <View key={i} style={styles.exRow}>
                  <View style={{ flex: 1, minWidth: 90 }}>
                    <Field value={e.name} maxLength={80} onChangeText={(value) => edit(i, { name: value })} accessibilityLabel={`Exercise ${i + 1} name`} />
                  </View>
                  <View style={{ width: 64 }}>
                    <Field
                      value={String(e.sets)}
                      onChangeText={(t) => edit(i, { sets: Math.min(20, Math.max(1, parseInt(t, 10) || 1)) })}
                      keyboardType="number-pad"
                      label="Sets"
                      accessibilityLabel={`${e.name} sets`}
                    />
                  </View>
                  <View style={{ width: 92 }}>
                    <Field label="Reps" value={e.reps} onChangeText={(t) => edit(i, { reps: asReps(t) })} accessibilityLabel={`${e.name} reps`} />
                  </View>
                  <Pressable onPress={() => setExercises(exercises.filter((_, j) => j !== i))} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove ${e.name}`}>
                    <Ionicons name="close" size={18} color={c.inkSubtle} />
                  </Pressable>
                </View>
              ))}
            </View>
            <View style={styles.addRow}>
              <View style={{ flex: 1 }}>
                <Field label="Add an exercise" value={name} onChangeText={setName} placeholder="e.g. Bench press" onSubmitEditing={add} maxLength={80} />
              </View>
              <Button label="Add" icon="add" variant="secondary" onPress={add} disabled={!name.trim()} />
            </View>
          </>
        )}
        {kind === "rest" && (
          <Txt tone="muted">A planned rest day counts as on plan. Recovery is part of training.</Txt>
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  preview: { borderRadius: RADIUS.lg, paddingHorizontal: 12, paddingVertical: 4 },
  previewRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9 },
  footer: { flexDirection: "row", gap: 12 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  list: { borderRadius: RADIUS.lg, padding: 12, gap: 8 },
  exRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  addRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
});
