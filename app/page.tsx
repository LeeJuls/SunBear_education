"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useState } from "react";

type MissionId = "fuel" | "radar" | "landing";

type Mission = {
  id: MissionId;
  packId: string;
  sequence: string;
  factorRange: number[];
  icon: string;
  duration: string;
  reward: string;
};

type Question = {
  id: string;
  table: number;
  factor: number;
  retry?: boolean;
  retryCount?: number;
  evaluated: boolean;
};

type ContentPack = {
  id: string;
  table: number;
  factors: number[];
  missions: MissionId[];
};

type StoredProgress = {
  schemaVersion: 1;
  fuel: number;
  completed: MissionId[];
  muted: boolean;
  reducedMotion: boolean;
};

const STORAGE_KEY = "sunbear-progress";
const LANDING_EVALUATED_COUNT = 10;
const LANDING_MINIMUM_CORRECT = 8;
const missionIds: MissionId[] = ["fuel", "radar", "landing"];

const copy = {
  ko: {
    appName: "선베어의 수성 탐험",
    eyebrow: "태양계 구구단 임무",
    mapTitle: "수성으로 가는 궤도",
    mapLead: "별 연료를 모아 수성에 착륙해요.",
    fuel: "연료 별",
    missionReady: "임무 시작",
    missionDone: "완료! 다시 하기",
    missionLocked: "준비 중",
    learn: "묶음으로 배우기",
    practice: "레이더 연습",
    land: "수성 착륙",
    fuelDescription: "2개씩 묶인 별을 세며 2단을 만나 봐요.",
    radarDescription: "운석 레이더로 2단 답을 골라 봐요.",
    landingDescription: "섞여 나오는 문제를 풀고 수성에 착륙해요.",
    fuelReward: "별 연료 5개",
    radarReward: "별 연료 7개",
    landingReward: "수성 배지",
    shortMission: "3~5분",
    backToMap: "지도 보기",
    missionProgress: "임무 진행",
    questionPrompt: "{table} × {factor}은(는) 얼마일까요?",
    groupedStars: "{table}개씩 묶은 별 {factor}묶음",
    chooseAnswer: "답 고르기",
    correct: "정답! 별 연료를 얻었어요.",
    tryAgain: "괜찮아! 묶음을 보면 답이 보여요.",
    explanation: "{addition} = {answer}",
    nextQuestion: "다음 별 찾기",
    seeMap: "지도에서 보기",
    missionComplete: "임무 완료!",
    completeLead: "수성에 한 걸음 더 가까워졌어요.",
    earnedFuel: "이번 임무에서 얻은 연료",
    earnedBadge: "새 배지",
    mercuryBadge: "수성 착륙 배지",
    retryChip: "다시 만난 문제",
    mute: "소리 끄기",
    unmute: "소리 켜기",
    reduceMotion: "움직임 줄이기",
    restoreMotion: "움직임 켜기",
    settingHint: "설정은 이 컴퓨터에만 저장돼요.",
    orbitLabel: "수성 궤도",
    sunbearLabel: "우주비행사 선베어",
    correctMark: "정답 표시",
    incorrectMark: "다시 생각하기 표시",
    completeMark: "완료 표시",
    landingAssessment: "착륙 평가 정답 {score}/10",
    landingReviewTitle: "수성 착륙 연습",
    landingReviewLead: "조금 더 별을 모으면 수성에 닿을 수 있어요. 같은 임무를 다시 해 볼까요?",
    landingReviewProgress: "이번 임무에서 맞힌 평가 문제: {score}/10",
    tryLandingAgain: "착륙 임무 다시 하기",
  },
} as const;

const multiplicationPacks = Object.fromEntries(
  Array.from({ length: 8 }, (_, index) => {
    const table = index + 2;
    const id = `table-${table}`;
    return [id, { id, table, factors: Array.from({ length: 9 }, (_, factor) => factor + 1), missions: table === 2 ? missionIds : [] }];
  }),
) as Record<string, ContentPack>;

const missions: Mission[] = [
  { id: "fuel", packId: "table-2", sequence: "01", factorRange: [1, 2, 3, 4, 5], icon: "✦", duration: "shortMission", reward: "fuelReward" },
  { id: "radar", packId: "table-2", sequence: "02", factorRange: [3, 4, 5, 6, 7, 8, 9], icon: "⌁", duration: "shortMission", reward: "radarReward" },
  { id: "landing", packId: "table-2", sequence: "03", factorRange: [1, 2, 3, 4, 5, 6, 7, 8, 9, 5], icon: "◒", duration: "shortMission", reward: "landingReward" },
];

const initialProgress: StoredProgress = {
  schemaVersion: 1,
  fuel: 0,
  completed: [],
  muted: false,
  reducedMotion: false,
};

function makeQuestions(mission: Mission): Question[] {
  const pack = multiplicationPacks[mission.packId];
  const factors = mission.factorRange.filter((factor) => pack.factors.includes(factor));
  return factors.slice(0, mission.id === "landing" ? LANDING_EVALUATED_COUNT : factors.length).map((factor) => ({
    id: `${mission.id}-${factor}`,
    table: pack.table,
    factor,
    evaluated: true,
  }));
}

function isStoredProgress(value: unknown): value is StoredProgress {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const data = value as Record<string, unknown>;
  if (Object.hasOwn(data, "version") || data.schemaVersion !== 1) return false;
  if (!Number.isFinite(data.fuel) || !Number.isInteger(data.fuel) || (data.fuel as number) < 0) return false;
  if (typeof data.muted !== "boolean" || typeof data.reducedMotion !== "boolean" || !Array.isArray(data.completed)) return false;
  return data.completed.every((id): id is MissionId => typeof id === "string" && missionIds.includes(id as MissionId))
    && new Set(data.completed).size === data.completed.length;
}

function answerOptions(table: number, factor: number) {
  const answer = factor * table;
  const lowerNeighbor = factor > 1 ? answer - table : answer + table * 2;
  const options = Array.from(new Set([answer, answer + table, lowerNeighbor]));
  while (options.length < 3) options.push(answer + options.length + 2);
  return factor % 2 === 0 ? [options[1], options[0], options[2]] : [options[2], options[0], options[1]];
}

function additionFor(table: number, factor: number) {
  return Array.from({ length: factor }, () => String(table)).join(" + ");
}

function speakTone(kind: "good" | "try", muted: boolean) {
  if (muted || typeof window === "undefined") return;
  const Audio = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Audio) return;
  const context = new Audio();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = kind === "good" ? 660 : 280;
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.18);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.2);
}

export default function Home() {
  const t = copy.ko;
  const [progress, setProgress] = useState<StoredProgress>(initialProgress);
  const [screen, setScreen] = useState<"map" | "mission" | "complete" | "review">("map");
  const [missionId, setMissionId] = useState<MissionId>("fuel");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);
  const [earned, setEarned] = useState(0);
  const [evaluatedCorrect, setEvaluatedCorrect] = useState(0);
  const [masteredFacts, setMasteredFacts] = useState<number[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const mission = useMemo(() => missions.find((item) => item.id === missionId) ?? missions[0], [missionId]);
  const question = questions[questionIndex];

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const hydrateTimer = window.setTimeout(() => {
      if (saved) {
        try {
          const parsed: unknown = JSON.parse(saved);
          if (!isStoredProgress(parsed)) throw new Error("Invalid SunBear progress");
          setProgress(parsed);
        } catch {
          window.localStorage.removeItem(STORAGE_KEY);
        }
      }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(hydrateTimer);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  }, [hydrated, progress]);

  function updateProgress(change: Partial<StoredProgress>) {
    setProgress((current) => ({ ...current, ...change }));
  }

  function startMission(id: MissionId) {
    const nextMission = missions.find((item) => item.id === id) ?? missions[0];
    setMissionId(id);
    setQuestions(makeQuestions(nextMission));
    setQuestionIndex(0);
    setSelected(null);
    setLastCorrect(null);
    setEarned(0);
    setEvaluatedCorrect(0);
    setMasteredFacts([]);
    setScreen("mission");
  }

  function chooseAnswer(value: number) {
    if (!question || selected !== null) return;
    const correct = value === question.factor * question.table;
    setSelected(value);
    setLastCorrect(correct);
    speakTone(correct ? "good" : "try", progress.muted);
    if (correct) {
      setEarned((value) => value + 1);
      setProgress((current) => ({ ...current, fuel: current.fuel + 1 }));
      if (mission.id === "landing") {
        if (question.evaluated) setEvaluatedCorrect((value) => value + 1);
        setMasteredFacts((facts) => facts.includes(question.factor) ? facts : [...facts, question.factor]);
      }
      return;
    }
    if ((question.retryCount ?? 0) >= 1) return;
    const retry = { ...question, id: `${question.id}-retry-${questionIndex}`, retry: true, retryCount: (question.retryCount ?? 0) + 1, evaluated: false };
    setQuestions((current) => {
      const insertAt = questionIndex + (question.factor % 2 === 0 ? 2 : 3);
      if (insertAt <= current.length) return [...current.slice(0, insertAt), retry, ...current.slice(insertAt)];
      const bridgeFactor = question.factor === 1 ? 2 : question.factor - 1;
      return [...current, { id: `${question.id}-bridge-${questionIndex}`, table: question.table, factor: bridgeFactor, evaluated: false }, retry];
    });
  }

  function nextQuestion() {
    if (questionIndex + 1 >= questions.length) {
      const pack = multiplicationPacks[mission.packId];
      const landingQualified = evaluatedCorrect >= LANDING_MINIMUM_CORRECT || pack.factors.every((factor) => masteredFacts.includes(factor));
      if (mission.id === "landing" && !landingQualified) {
        setScreen("review");
        return;
      }
      setProgress((current) => ({
        ...current,
        completed: current.completed.includes(mission.id) ? current.completed : [...current.completed, mission.id],
      }));
      setScreen("complete");
      return;
    }
    setQuestionIndex((value) => value + 1);
    setSelected(null);
    setLastCorrect(null);
  }

  return (
    <main className={`app-shell ${progress.reducedMotion ? "motion-reduced" : ""}`}>
      <div className="starfield" aria-hidden="true"><i /><i /><i /><i /><i /></div>
      <header className="topbar">
        <button className="brand" type="button" onClick={() => setScreen("map")} aria-label={t.backToMap}>
          <span className="brand-orbit" aria-hidden="true">☼</span><span>{t.appName}</span>
        </button>
        <div className="topbar-actions">
          <span className="fuel-count"><span aria-hidden="true">✦</span> {t.fuel} <strong>{progress.fuel}</strong></span>
          <button className="icon-button" type="button" onClick={() => updateProgress({ muted: !progress.muted })} aria-label={progress.muted ? t.unmute : t.mute} aria-pressed={progress.muted}>
            {progress.muted ? "◌" : "♪"}
          </button>
          <button className="icon-button" type="button" onClick={() => updateProgress({ reducedMotion: !progress.reducedMotion })} aria-label={progress.reducedMotion ? t.restoreMotion : t.reduceMotion} aria-pressed={progress.reducedMotion}>
            {progress.reducedMotion ? "≋" : "⌁"}
          </button>
        </div>
      </header>

      {screen === "map" && (
        <section className="map-view" aria-labelledby="map-title">
          <div className="map-copy">
            <p className="eyebrow">{t.eyebrow}</p>
            <h1 id="map-title">{t.mapTitle}</h1>
            <p>{t.mapLead}</p>
          </div>
          <div className="map-stage">
            <div className="sun" aria-hidden="true" />
            <div className="orbit orbit-one" aria-hidden="true" />
            <div className="orbit orbit-two" aria-hidden="true" />
            <div className="mercury" aria-label={t.orbitLabel}><span /></div>
            <img className="sunbear-image" src="/assets/sunbear.png" alt={t.sunbearLabel} />
            <div className="mission-route" aria-label={t.missionProgress}>
              {missions.map((item) => {
                const done = progress.completed.includes(item.id);
                return <button key={item.id} type="button" className={`mission-node mission-${item.id} ${done ? "is-done" : ""}`} onClick={() => startMission(item.id)}>
                  <span className="node-sequence">{item.sequence}</span><span className="node-icon" aria-hidden="true">{done ? "✓" : item.icon}</span><span>{t[item.id]}</span>
                </button>;
              })}
            </div>
          </div>
          <div className="mission-cards" aria-label={t.missionProgress}>
            {missions.map((item) => {
              const done = progress.completed.includes(item.id);
              return <article className={`mission-card ${done ? "is-done" : ""}`} key={item.id}>
                <div className="card-heading"><span>{item.sequence}</span><h2>{t[item.id]}</h2><span className="status-mark" aria-label={done ? t.completeMark : undefined}>{done ? "✓" : item.icon}</span></div>
                <p>{t[`${item.id}Description` as "fuelDescription" | "radarDescription" | "landingDescription"]}</p>
                <div className="card-meta"><span>{t[item.duration]}</span><span>{t[item.reward]}</span></div>
                <button className="primary-button" type="button" onClick={() => startMission(item.id)}>{done ? t.missionDone : t.missionReady}</button>
              </article>;
            })}
          </div>
          <p className="setting-note">{t.settingHint}</p>
        </section>
      )}

      {screen === "mission" && question && (
        <section className="mission-view" aria-labelledby="question-title">
          <div className="mission-heading"><button className="text-button" type="button" onClick={() => setScreen("map")}>← {t.backToMap}</button><p>{mission.sequence} · {t[mission.id]}</p></div>
          <div className="progress-line" aria-label={`${t.missionProgress} ${questionIndex + 1}/${questions.length}`}><span style={{ width: `${((questionIndex + 1) / questions.length) * 100}%` }} /></div>
          <div className="question-layout">
            <img className="sunbear-guide" src="/assets/sunbear.png" alt="" />
            <article className="question-card">
              <div className="question-topline"><span>{t.missionProgress} {questionIndex + 1}</span>{question.retry && <span className="retry-chip">↻ {t.retryChip}</span>}</div>
              {mission.id === "landing" && question.evaluated && <p className="assessment-count">{t.landingAssessment.replace("{score}", String(evaluatedCorrect))}</p>}
              <h1 id="question-title">{t.questionPrompt.replace("{table}", String(question.table)).replace("{factor}", String(question.factor))}</h1>
              <div className="star-groups" role="img" aria-label={t.groupedStars.replace("{table}", String(question.table)).replace("{factor}", String(question.factor))}>
                {Array.from({ length: question.factor }, (_, groupIndex) => <div className="star-pair" key={`${question.id}-${groupIndex}`}>{Array.from({ length: question.table }, (_, starIndex) => <span key={starIndex}>✦</span>)}</div>)}
              </div>
              <p className="group-caption">{t.groupedStars.replace("{table}", String(question.table)).replace("{factor}", String(question.factor))}</p>
              <div className="answers" aria-label={t.chooseAnswer}>
                {answerOptions(question.table, question.factor).map((option) => {
                  const answer = question.factor * question.table;
                  const isSelected = selected === option;
                  const state = selected === null ? "" : option === answer ? " is-correct" : isSelected ? " is-incorrect" : "";
                  return <button type="button" key={option} className={`answer-button${state}`} onClick={() => chooseAnswer(option)} disabled={selected !== null} aria-label={`${option}${selected !== null && option === answer ? `, ${t.correctMark}` : isSelected ? `, ${t.incorrectMark}` : ""}`}><span className="answer-symbol" aria-hidden="true">{selected !== null && option === answer ? "✓" : isSelected ? "↗" : ""}</span>{option}</button>;
                })}
              </div>
              {lastCorrect !== null && <div className={`feedback ${lastCorrect ? "feedback-good" : "feedback-try"}`} role="status"><strong>{lastCorrect ? "✓" : "↗"} {lastCorrect ? t.correct : t.tryAgain}</strong>{!lastCorrect && <span>{t.explanation.replace("{addition}", additionFor(question.table, question.factor)).replace("{answer}", String(question.factor * question.table))}</span>}<button className="primary-button" type="button" onClick={nextQuestion}>{questionIndex + 1 >= questions.length ? t.seeMap : t.nextQuestion}</button></div>}
            </article>
          </div>
        </section>
      )}

      {screen === "complete" && (
        <section className="complete-view" aria-labelledby="complete-title">
          <div className="complete-planet" aria-hidden="true"><span /><span /></div>
          <p className="eyebrow">{mission.sequence} · {t[mission.id]}</p>
          <h1 id="complete-title">{t.missionComplete}</h1>
          <p>{t.completeLead}</p>
          <div className="reward-panel"><span aria-hidden="true">✦</span><div><small>{t.earnedFuel}</small><strong>+{earned}</strong></div>{mission.id === "landing" && <div className="badge-reward"><b>◒</b><span>{t.mercuryBadge}</span></div>}</div>
          <div className="complete-actions"><button className="primary-button" type="button" onClick={() => startMission(mission.id)}>{t.missionDone}</button><button className="secondary-button" type="button" onClick={() => setScreen("map")}>{t.seeMap}</button></div>
        </section>
      )}

      {screen === "review" && (
        <section className="complete-view" aria-labelledby="review-title">
          <div className="complete-planet" aria-hidden="true"><span /><span /></div>
          <p className="eyebrow">{mission.sequence} · {t[mission.id]}</p>
          <h1 id="review-title">{t.landingReviewTitle}</h1>
          <p>{t.landingReviewLead}</p>
          <p className="review-progress">{t.landingReviewProgress.replace("{score}", String(evaluatedCorrect))}</p>
          <div className="complete-actions"><button className="primary-button" type="button" onClick={() => startMission(mission.id)}>{t.tryLandingAgain}</button><button className="secondary-button" type="button" onClick={() => setScreen("map")}>{t.seeMap}</button></div>
        </section>
      )}
    </main>
  );
}
