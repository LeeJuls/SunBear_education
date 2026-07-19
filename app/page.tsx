"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useState } from "react";
import { createAnswerOptions, createMixedFactorSequence, createNearbyAnswerOptions, isPlanetUnlocked, migrateCompletionKeys } from "./game-engine.mjs";

type MissionId = "fuel" | "radar" | "landing";
type PlanetId = "mercury" | "venus" | "earth" | "mars" | "jupiter" | "saturn" | "uranus" | "neptune";
type MissionCompletionKey = `${PlanetId}:${MissionId}`;
type ProblemKind = "total" | "missingGroups";
type ProblemPattern = "cargo" | "trips" | "fleet" | "emergency" | "signal" | "missingGroups";

type Mission = {
  id: MissionId;
  titleKey: "learn" | "practice" | "land";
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
  options: number[];
  answer: number;
  prompt: string;
  visualLabel: string;
  problemKind: ProblemKind;
  symbol: string;
};

type Planet = {
  id: PlanetId;
  table: number;
  nameKey: keyof typeof copy.ko;
  featureKey: keyof typeof copy.ko;
  factKey: keyof typeof copy.ko;
  image: string;
  rewardKey: keyof typeof copy.ko;
  dialogueKey: keyof typeof copy.ko;
  goalKey: keyof typeof copy.ko;
};

type ContentPack = {
  id: string;
  table: number;
  factors: number[];
  missions: MissionId[];
};

type StoredProgress = {
  schemaVersion: 2;
  fuel: number;
  completed: MissionCompletionKey[];
  muted: boolean;
  reducedMotion: boolean;
};

const STORAGE_KEY = "sunbear-progress";
const LANDING_EVALUATED_COUNT = 10;
const LANDING_MINIMUM_CORRECT = 8;
const missionIds: MissionId[] = ["fuel", "radar", "landing"];

const copy = {
  ko: {
    appName: "선베어의 태양계 탐험",
    eyebrow: "태양계 구구단 임무",
    mapTitle: "수성으로 가는 궤도",
    mapLead: "별 연료를 모아 수성에 착륙해요.",
    fuel: "연료 별",
    missionReady: "임무 시작",
    missionDone: "완료! 다시 하기",
    learn: "묶음으로 배우기",
    practice: "레이더 연습",
    land: "최종 탐사",
    fuelDescription: "2개씩 묶인 별을 세며 2단을 만나 봐요.",
    radarDescription: "운석 레이더로 2단 답을 골라 봐요.",
    landingDescription: "섞여 나오는 문제를 풀고 수성에 착륙해요.",
    fuelReward: "별 연료 5개",
    radarReward: "별 연료 7개",
    landingReward: "수성 배지",
    shortMission: "3~5분",
    backToMap: "지도 보기",
    missionProgress: "임무 진행",
    chooseAnswer: "답 고르기",
    correct: "정답! 별 연료를 얻었어요.",
    tryAgain: "괜찮아! 묶음을 보면 답이 보여요.",
    explanation: "{addition} = {answer}",
    divisionExplanation: "{total} ÷ {table} = {answer}묶음",
    nextQuestion: "다음 별 찾기",
    continueAfterHint: "설명 확인하고 계속",
    seeMap: "지도에서 보기",
    missionComplete: "임무 완료!",
    completeLead: "{planet} 탐사 기록을 한 장 더 완성했어요.",
    earnedFuel: "이번 임무에서 얻은 연료",
    earnedBadge: "새 배지",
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
    landingReviewTitle: "{planet} 최종 탐사 연습",
    landingReviewLead: "조금 더 별을 모으면 {planet} 탐사 신호를 완성할 수 있어요. 같은 임무를 다시 해 볼까요?",
    landingReviewProgress: "이번 임무에서 맞힌 평가 문제: {score}/10",
    tryLandingAgain: "착륙 임무 다시 하기",
    planetExplorer: "행성 탐험 도감",
    planetExplorerLead: "행성을 고르고, 흥미로운 사실을 읽어 본 뒤 탐험을 시작해요.",
    activeMission: "도전 가능",
    nextMission: "아직 잠김",
    completeMission: "탐사 완료",
    planetTable: "{table}단 행성",
    planetFeature: "특징",
    planetFact: "흥미로운 사실",
    planetReward: "수집 보상",
    planetGoal: "탐험 목표",
    collectionProgress: "완료한 행성 {count}/8",
    collectionComplete: "한 행성의 최종 탐사를 끝내면 다음 행성이 열려요.",
    firstStep: "태양에서 가까운 실제 순서예요. 행성을 누르면 아래에서 특징과 도전을 볼 수 있어요.",
    solarOrder: "태양에서 가까운 행성 순서",
    sunName: "태양",
    previewStatus: "미리보기 · 이전 행성부터 완료",
    planetPreview: "행성 그림과 특징은 미리 볼 수 있어요. 바로 앞 행성의 최종 탐사를 완료하면 도전이 열려요.",
    observationLabel: "이번 미션의 행성 관찰",
    discoveryUnlocked: "새 탐사 기록 발견!",
    missionLocked: "앞 임무를 먼저 완료해요",
    nextPlanetUnlocked: "다음 행성 {planet}이(가) 열렸어요!",
    visitNextPlanet: "{planet} 탐험 준비하기",
    continueMission: "다음 임무: {mission}",
    mercuryName: "수성", venusName: "금성", earthName: "지구", marsName: "화성", jupiterName: "목성", saturnName: "토성", uranusName: "천왕성", neptuneName: "해왕성",
    mercuryFeature: "태양에 가장 가깝고, 태양계에서 가장 작은 행성이에요.", mercuryFact: "수성의 1년은 지구 시간으로 88일이에요.",
    venusFeature: "두꺼운 대기가 열을 가둬 태양계에서 가장 뜨거워요.", venusFact: "대부분 행성과 반대 방향으로 천천히 자전해요.",
    earthFeature: "우리가 아는 생명과 넓은 바다가 있는 우리의 고향이에요.", earthFact: "지구 표면의 약 71%는 바다예요.",
    marsFeature: "철이 산화한 먼지 때문에 붉게 보여요.", marsFact: "태양계에서 가장 큰 화산, 올림푸스 몬스가 있어요.",
    jupiterFeature: "태양계에서 가장 큰 행성이에요.", jupiterFact: "대적점은 지구보다 큰 거대 폭풍이에요.",
    saturnFeature: "얼음과 바위 조각으로 이루어진 고리가 있어요.", saturnFact: "토성은 태양계에서 두 번째로 큰 행성이에요.",
    uranusFeature: "옆으로 누운 듯 자전하는 얼음 거대 행성이에요.", uranusFact: "태양을 한 바퀴 도는 데 약 84년이 걸려요.",
    neptuneFeature: "태양에서 가장 먼 여덟 번째 행성이에요.", neptuneFact: "태양계에서 가장 강한 바람이 불어요.",
    mercuryReward: "수성 착륙 배지", venusReward: "금성 구름 조각", earthReward: "푸른 바다 스티커", marsReward: "붉은 먼지 스티커", jupiterReward: "대적점 망원경", saturnReward: "고리 탐사 배지", uranusReward: "기울어진 궤도 카드", neptuneReward: "바람 나침반",
    mercuryDialogue: "수성에 도착했어! 별을 2개씩 묶어 연료를 모아 보자.", venusDialogue: "금성의 구름은 아주 뜨거워. 다음 탐험에서 함께 만나자!", earthDialogue: "푸른 지구도 탐험 목록에 있어. 바다 이야기를 기억해 둬!", marsDialogue: "화성의 붉은 흙이 보이니? 다음 별 연료를 모으면 갈 수 있어.", jupiterDialogue: "목성의 거대한 폭풍은 망원경으로 보면 더 신기해!", saturnDialogue: "토성의 고리는 작은 얼음과 바위 조각으로 빛나고 있어.", uranusDialogue: "천왕성은 옆으로 기운 채 빙글빙글 돌아.", neptuneDialogue: "해왕성 바람은 아주 빨라. 언젠가 함께 탐험하자!",
    mercuryGoal: "2단 별 연료를 모아 수성에 착륙하기", venusGoal: "3단 구름 탐험 준비하기", earthGoal: "4단 바다 탐험 준비하기", marsGoal: "5단 붉은 먼지 탐험 준비하기", jupiterGoal: "6단 폭풍 관측 준비하기", saturnGoal: "7단 고리 탐사 준비하기", uranusGoal: "8단 기울어진 궤도 준비하기", neptuneGoal: "9단 바람 탐험 준비하기",
  },
} as const;

const problemCopy = {
  ko: {
    patterns: {
      cargo: "{planet}에서 {item}을 {table}개씩 {factor}개의 {container}에 담았어요. 모두 몇 개일까요?",
      trips: "선베어가 {item}을 한 번에 {table}개씩 {factor}번 옮겼어요. 모두 몇 개 옮겼을까요?",
      fleet: "{vehicle} {factor}대가 {item}을 {table}개씩 찾았어요. 모두 몇 개일까요?",
      emergency: "{event}을 해결하려면 {item}이 {table}개씩 {factor}묶음 필요해요. 모두 몇 개 준비할까요?",
      signal: "{planet} 탐사 기지에 한 번에 {table}번씩 {factor}차례 신호를 보냈어요. 신호는 모두 몇 번일까요?",
      missingGroups: "{planet}에서 모은 {item} {total}개를 {table}개씩 묶었어요. 몇 묶음이 되었을까요?",
    },
    visualTotal: "{item}을 {table}개씩 모은 {factor}묶음",
    visualMissingGroups: "{item} {total}개를 {table}개씩 나눈 모습",
    worlds: {
      mercury: { item: "분화구 돌 표본", container: "열 차단 상자", vehicle: "수성 탐사 로버", event: "뜨거운 낮과 차가운 밤의 장비 점검", symbol: "●" },
      venus: { item: "구름 관측 캡슐", container: "열 차폐 상자", vehicle: "금성 구름 탐사선", event: "두꺼운 구름 속 센서 고장", symbol: "◉" },
      earth: { item: "푸른 바다 표본", container: "해양 연구 상자", vehicle: "바다 탐사선", event: "넓은 바다의 구조 신호", symbol: "◆" },
      mars: { item: "붉은 돌", container: "화성 표본 상자", vehicle: "화성 로버", event: "붉은 모래폭풍 대비", symbol: "●" },
      jupiter: { item: "폭풍 센서", container: "구름 관측 상자", vehicle: "목성 궤도선", event: "대적점 관측 신호 끊김", symbol: "⌾" },
      saturn: { item: "고리 얼음 표본", container: "고리 연구 상자", vehicle: "토성 탐사선", event: "고리 주변 충돌 경보", symbol: "◇" },
      uranus: { item: "기울기 측정등", container: "얼음 구름 상자", vehicle: "천왕성 탐사선", event: "옆으로 기운 궤도 계산 오류", symbol: "✦" },
      neptune: { item: "바람 측정기", container: "푸른 구름 상자", vehicle: "해왕성 탐사선", event: "강한 바람으로 생긴 통신 장애", symbol: "◌" },
    } satisfies Record<PlanetId, { item: string; container: string; vehicle: string; event: string; symbol: string }>,
  },
} as const;

const multiplicationPacks = Object.fromEntries(
  Array.from({ length: 8 }, (_, index) => {
    const table = index + 2;
    const id = `table-${table}`;
    return [id, { id, table, factors: Array.from({ length: 9 }, (_, factor) => factor + 1), missions: missionIds }];
  }),
) as Record<string, ContentPack>;

const missionTemplates: Omit<Mission, "packId">[] = [
  { id: "fuel", titleKey: "learn", sequence: "01", factorRange: [1, 2, 3, 4, 5], icon: "✦", duration: "shortMission", reward: "fuelReward" },
  { id: "radar", titleKey: "practice", sequence: "02", factorRange: [3, 4, 5, 6, 7, 8, 9], icon: "⌁", duration: "shortMission", reward: "radarReward" },
  { id: "landing", titleKey: "land", sequence: "03", factorRange: [1, 2, 3, 4, 5, 6, 7, 8, 9, 5], icon: "◒", duration: "shortMission", reward: "landingReward" },
];

const planets: Planet[] = [
  { id: "mercury", table: 2, nameKey: "mercuryName", featureKey: "mercuryFeature", factKey: "mercuryFact", image: "/assets/planets/mercury.png", rewardKey: "mercuryReward", dialogueKey: "mercuryDialogue", goalKey: "mercuryGoal" },
  { id: "venus", table: 3, nameKey: "venusName", featureKey: "venusFeature", factKey: "venusFact", image: "/assets/planets/venus.png", rewardKey: "venusReward", dialogueKey: "venusDialogue", goalKey: "venusGoal" },
  { id: "earth", table: 4, nameKey: "earthName", featureKey: "earthFeature", factKey: "earthFact", image: "/assets/planets/earth.png", rewardKey: "earthReward", dialogueKey: "earthDialogue", goalKey: "earthGoal" },
  { id: "mars", table: 5, nameKey: "marsName", featureKey: "marsFeature", factKey: "marsFact", image: "/assets/planets/mars.png", rewardKey: "marsReward", dialogueKey: "marsDialogue", goalKey: "marsGoal" },
  { id: "jupiter", table: 6, nameKey: "jupiterName", featureKey: "jupiterFeature", factKey: "jupiterFact", image: "/assets/planets/jupiter.png", rewardKey: "jupiterReward", dialogueKey: "jupiterDialogue", goalKey: "jupiterGoal" },
  { id: "saturn", table: 7, nameKey: "saturnName", featureKey: "saturnFeature", factKey: "saturnFact", image: "/assets/planets/saturn.png", rewardKey: "saturnReward", dialogueKey: "saturnDialogue", goalKey: "saturnGoal" },
  { id: "uranus", table: 8, nameKey: "uranusName", featureKey: "uranusFeature", factKey: "uranusFact", image: "/assets/planets/uranus.png", rewardKey: "uranusReward", dialogueKey: "uranusDialogue", goalKey: "uranusGoal" },
  { id: "neptune", table: 9, nameKey: "neptuneName", featureKey: "neptuneFeature", factKey: "neptuneFact", image: "/assets/planets/neptune.png", rewardKey: "neptuneReward", dialogueKey: "neptuneDialogue", goalKey: "neptuneGoal" },
];

const planetIds = planets.map((planet) => planet.id);
const completionKeys = planets.flatMap((planet) => missionIds.map((missionId) => `${planet.id}:${missionId}` as MissionCompletionKey));

function missionsForPlanet(planet: Planet): Mission[] {
  return missionTemplates.map((mission) => ({ ...mission, packId: `table-${planet.table}` }));
}

function completionKey(planetId: PlanetId, missionId: MissionId): MissionCompletionKey {
  return `${planetId}:${missionId}`;
}

const initialProgress: StoredProgress = {
  schemaVersion: 2,
  fuel: 0,
  completed: [],
  muted: false,
  reducedMotion: false,
};

function fillProblemTemplate(template: string, tokens: Record<string, string>) {
  return Object.entries(tokens).reduce((result, [key, value]) => result.replaceAll(`{${key}}`, value), template);
}

function makeQuestion(mission: Mission, planet: Planet, factor: number, patternIndex: number, rng: () => number, evaluated = true): Question {
  const pack = multiplicationPacks[mission.packId];
  const world = problemCopy.ko.worlds[planet.id];
  const total = pack.table * factor;
  const totalPatterns: ProblemPattern[] = ["cargo", "trips", "fleet", "emergency", "signal"];
  const mixedPatterns: ProblemPattern[] = ["cargo", "missingGroups", "fleet", "emergency", "trips", "signal"];
  const patterns = mission.id === "fuel" ? totalPatterns : mixedPatterns;
  const pattern = patterns[patternIndex % patterns.length];
  const problemKind: ProblemKind = pattern === "missingGroups" ? "missingGroups" : "total";
  const answer = problemKind === "missingGroups" ? factor : total;
  const tokens = {
    planet: copy.ko[planet.nameKey],
    table: String(pack.table),
    factor: String(factor),
    total: String(total),
    item: world.item,
    container: world.container,
    vehicle: world.vehicle,
    event: world.event,
  };
  return {
    id: `${planet.id}-${mission.id}-${factor}-${patternIndex}`,
    table: pack.table,
    factor,
    evaluated,
    answer,
    prompt: fillProblemTemplate(problemCopy.ko.patterns[pattern], tokens),
    visualLabel: fillProblemTemplate(problemKind === "missingGroups" ? problemCopy.ko.visualMissingGroups : problemCopy.ko.visualTotal, tokens),
    problemKind,
    symbol: world.symbol,
    options: problemKind === "missingGroups" ? createNearbyAnswerOptions(answer, rng) : createAnswerOptions(pack.table, factor, rng),
  };
}

function makeQuestions(mission: Mission, planet: Planet, rng: () => number): Question[] {
  const pack = multiplicationPacks[mission.packId];
  const factors = mission.factorRange.filter((factor) => pack.factors.includes(factor));
  const sessionFactors = createMixedFactorSequence(factors.slice(0, mission.id === "landing" ? LANDING_EVALUATED_COUNT : factors.length), rng);
  const patternOffset = Math.floor(rng() * (mission.id === "fuel" ? 5 : 6));
  return sessionFactors.map((factor, index) => makeQuestion(mission, planet, factor, index + patternOffset, rng));
}

function restoreStoredProgress(value: unknown): StoredProgress | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  if (Object.hasOwn(data, "version")) return null;
  if (!Number.isFinite(data.fuel) || !Number.isInteger(data.fuel) || (data.fuel as number) < 0) return null;
  if (typeof data.muted !== "boolean" || typeof data.reducedMotion !== "boolean") return null;
  const migrated = migrateCompletionKeys(data.schemaVersion, data.completed);
  if (migrated && migrated.every((id) => completionKeys.includes(id as MissionCompletionKey))) {
    return { schemaVersion: 2, fuel: data.fuel as number, completed: migrated as MissionCompletionKey[], muted: data.muted, reducedMotion: data.reducedMotion };
  }
  return null;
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
  const [missionPlanetId, setMissionPlanetId] = useState<PlanetId>("mercury");
  const [selectedPlanetId, setSelectedPlanetId] = useState<PlanetId>("mercury");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);
  const [earned, setEarned] = useState(0);
  const [evaluatedCorrect, setEvaluatedCorrect] = useState(0);
  const [masteredFacts, setMasteredFacts] = useState<number[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [storageWritable, setStorageWritable] = useState(true);

  const missionPlanet = useMemo(() => planets.find((planet) => planet.id === missionPlanetId) ?? planets[0], [missionPlanetId]);
  const planetMissions = useMemo(() => missionsForPlanet(missionPlanet), [missionPlanet]);
  const mission = useMemo(() => planetMissions.find((item) => item.id === missionId) ?? planetMissions[0], [missionId, planetMissions]);
  const selectedPlanet = useMemo(() => planets.find((planet) => planet.id === selectedPlanetId) ?? planets[0], [selectedPlanetId]);
  const selectedPlanetIndex = planets.findIndex((planet) => planet.id === selectedPlanet.id);
  const selectedPlanetUnlocked = isPlanetUnlocked(planetIds, progress.completed, selectedPlanetIndex);
  const completedPlanetCount = planets.filter((planet) => progress.completed.includes(completionKey(planet.id, "landing"))).length;
  const nextPlanet = planets[planets.findIndex((planet) => planet.id === missionPlanet.id) + 1];
  const nextMission = planetMissions[planetMissions.findIndex((item) => item.id === mission.id) + 1];
  const observationKey = mission.id === "radar" ? missionPlanet.factKey : missionPlanet.featureKey;
  const question = questions[questionIndex];

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const hydrateTimer = window.setTimeout(() => {
      if (saved) {
        try {
          const parsed: unknown = JSON.parse(saved);
          const restored = restoreStoredProgress(parsed);
          if (!restored) {
            if (typeof parsed === "object" && parsed && "schemaVersion" in parsed && typeof parsed.schemaVersion === "number" && parsed.schemaVersion > 2) setStorageWritable(false);
            else window.localStorage.removeItem(STORAGE_KEY);
          } else setProgress(restored);
        } catch {
          window.localStorage.removeItem(STORAGE_KEY);
        }
      }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(hydrateTimer);
  }, []);

  useEffect(() => {
    if (!hydrated || !storageWritable) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  }, [hydrated, progress, storageWritable]);

  function updateProgress(change: Partial<StoredProgress>) {
    setProgress((current) => ({ ...current, ...change }));
  }

  function startMission(planetId: PlanetId, id: MissionId) {
    const planet = planets.find((item) => item.id === planetId) ?? planets[0];
    const planetIndex = planets.findIndex((item) => item.id === planet.id);
    if (!isPlanetUnlocked(planetIds, progress.completed, planetIndex)) return;
    const availableMissions = missionsForPlanet(planet);
    const missionIndex = availableMissions.findIndex((item) => item.id === id);
    if (missionIndex > 0 && !progress.completed.includes(completionKey(planet.id, availableMissions[missionIndex - 1].id))) return;
    const nextMission = availableMissions[missionIndex] ?? availableMissions[0];
    setMissionPlanetId(planet.id);
    setMissionId(id);
    setQuestions(makeQuestions(nextMission, planet, Math.random));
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
    const correct = value === question.answer;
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
    const retry = { ...question, id: `${question.id}-retry-${questionIndex}`, retry: true, retryCount: (question.retryCount ?? 0) + 1, evaluated: false, options: question.problemKind === "missingGroups" ? createNearbyAnswerOptions(question.answer, Math.random) : createAnswerOptions(question.table, question.factor, Math.random) };
    setQuestions((current) => {
      const insertAt = questionIndex + (question.factor % 2 === 0 ? 2 : 3);
      if (insertAt <= current.length) return [...current.slice(0, insertAt), retry, ...current.slice(insertAt)];
      const bridgeFactor = question.factor === 1 ? 2 : question.factor - 1;
      const bridge = makeQuestion(mission, missionPlanet, bridgeFactor, questionIndex + 1, Math.random, false);
      return [...current, { ...bridge, id: `${question.id}-bridge-${questionIndex}` }, retry];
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
      const completedKey = completionKey(missionPlanet.id, mission.id);
      setProgress((current) => ({
        ...current,
        completed: current.completed.includes(completedKey) ? current.completed : [...current.completed, completedKey],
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
            <h1 id="map-title">{t.planetExplorer}</h1>
            <p>{t.planetExplorerLead}</p>
          </div>
          <div className="collection-bar"><span>{t.collectionProgress.replace("{count}", String(completedPlanetCount))}</span><span>{t.collectionComplete}</span></div>
          <p className="first-step">{t.firstStep}</p>
          <div className="planet-hub">
            <div className="solar-route" aria-label={t.solarOrder}>
              <div className="sun-marker" aria-label={t.sunName}><span aria-hidden="true">☀</span><strong>{t.sunName}</strong></div>
              <ol className="planet-grid">
                {planets.map((planet, planetIndex) => {
                  const unlocked = isPlanetUnlocked(planetIds, progress.completed, planetIndex);
                  const completed = progress.completed.includes(completionKey(planet.id, "landing"));
                  const status = completed ? t.completeMission : unlocked ? t.activeMission : t.previewStatus;
                  return <li key={planet.id}><button type="button" className={`planet-card ${selectedPlanet.id === planet.id ? "is-selected" : ""} ${completed ? "is-complete" : ""} ${unlocked ? "" : "is-locked"}`} aria-pressed={selectedPlanet.id === planet.id} aria-current={selectedPlanet.id === planet.id ? "step" : undefined} aria-label={`${t[planet.nameKey]}, ${status}`} onClick={() => setSelectedPlanetId(planet.id)}>
                    <span className="planet-order" aria-hidden="true">{planetIndex + 1}</span><img src={planet.image} alt="" loading="lazy" decoding="async" /><strong>{t[planet.nameKey]}</strong><small>{status}</small><em>{t.planetTable.replace("{table}", String(planet.table))}</em>
                  </button></li>;
                })}
              </ol>
            </div>
            <article className="planet-profile" aria-live="polite">
              <div className="planet-portrait"><img src={selectedPlanet.image} alt={t[selectedPlanet.nameKey]} /></div>
              <div className="planet-profile-copy">
                <p className="eyebrow">{progress.completed.includes(completionKey(selectedPlanet.id, "landing")) ? t.completeMission : selectedPlanetUnlocked ? t.activeMission : t.nextMission}</p>
                <h2>{t[selectedPlanet.nameKey]} <span>{t.planetTable.replace("{table}", String(selectedPlanet.table))}</span></h2>
                <p className="sunbear-dialogue"><img src="/assets/sunbear.png" alt="" />{t[selectedPlanet.dialogueKey]}</p>
                <dl><div><dt>{t.planetFeature}</dt><dd>{t[selectedPlanet.featureKey]}</dd></div><div><dt>{t.planetFact}</dt><dd>{t[selectedPlanet.factKey]}</dd></div><div><dt>{t.planetGoal}</dt><dd>{t[selectedPlanet.goalKey]}</dd></div><div><dt>{t.planetReward}</dt><dd>{t[selectedPlanet.rewardKey]}</dd></div></dl>
                {selectedPlanetUnlocked ? <div className="mission-cards hub-missions" aria-label={t.missionProgress}>{missionsForPlanet(selectedPlanet).map((item, missionIndex) => {
                  const done = progress.completed.includes(completionKey(selectedPlanet.id, item.id));
                  const missionUnlocked = missionIndex === 0 || progress.completed.includes(completionKey(selectedPlanet.id, missionTemplates[missionIndex - 1].id));
                  return <button className={`mission-node ${done ? "is-done" : ""}`} type="button" key={item.id} disabled={!missionUnlocked} onClick={() => startMission(selectedPlanet.id, item.id)}><span className="node-sequence">{item.sequence}</span><span className="node-icon" aria-hidden="true">{done ? "✓" : missionUnlocked ? item.icon : "⌕"}</span><span>{t[item.titleKey]}</span><small>{done ? t.missionDone : missionUnlocked ? t.missionReady : t.missionLocked}</small></button>;
                })}</div> : <p className="planet-preview">{t.planetPreview}</p>}
              </div>
            </article>
          </div>
          <p className="setting-note">{t.settingHint}</p>
        </section>
      )}

      {screen === "mission" && question && (
        <section className="mission-view" aria-labelledby="question-title">
          <div className="mission-heading"><button className="text-button" type="button" onClick={() => setScreen("map")}>← {t.backToMap}</button><p>{mission.sequence} · {t[mission.titleKey]}</p></div>
          <div className="mission-planet-context"><img src={missionPlanet.image} alt="" /><div><strong>{t[missionPlanet.nameKey]}</strong><span>{t[missionPlanet.goalKey]}</span></div><small>{t[missionPlanet.rewardKey]}</small></div>
          <aside className="observation-strip"><span aria-hidden="true">⌕</span><div><small>{t.observationLabel}</small><strong>{t[observationKey]}</strong></div></aside>
          <div className="progress-line" aria-label={`${t.missionProgress} ${questionIndex + 1}/${questions.length}`}><span style={{ width: `${((questionIndex + 1) / questions.length) * 100}%` }} /></div>
          <div className="question-layout">
            <img className="sunbear-guide" src="/assets/sunbear.png" alt="" />
            <article className="question-card">
              <div className="question-topline"><span>{t.missionProgress} {questionIndex + 1}</span>{question.retry && <span className="retry-chip">↻ {t.retryChip}</span>}</div>
              <h1 className="story-question" id="question-title">{question.prompt}</h1>
              <div className={`star-groups planet-items planet-${missionPlanet.id}`} role="img" aria-label={question.visualLabel}>
                {Array.from({ length: question.factor }, (_, groupIndex) => <div className="star-pair" key={`${question.id}-${groupIndex}`}>{Array.from({ length: question.table }, (_, itemIndex) => <span key={itemIndex}>{question.symbol}</span>)}</div>)}
              </div>
              <p className="group-caption">{question.visualLabel}</p>
              <div className="answers" aria-label={t.chooseAnswer}>
                {question.options.map((option) => {
                  const answer = question.answer;
                  const isSelected = selected === option;
                  const state = selected === null ? "" : option === answer ? " is-correct" : isSelected ? " is-incorrect" : "";
                  return <button type="button" key={option} className={`answer-button${state}`} onClick={() => chooseAnswer(option)} disabled={selected !== null} aria-label={`${option}${selected !== null && option === answer ? `, ${t.correctMark}` : isSelected ? `, ${t.incorrectMark}` : ""}`}><span className="answer-symbol" aria-hidden="true">{selected !== null && option === answer ? "✓" : isSelected ? "↗" : ""}</span>{option}</button>;
                })}
              </div>
              {lastCorrect !== null && <div className={`feedback ${lastCorrect ? "feedback-good" : "feedback-try"}`} role="status"><strong>{lastCorrect ? "✓" : "↗"} {lastCorrect ? t.correct : t.tryAgain}</strong>{!lastCorrect && <span>{question.problemKind === "missingGroups" ? t.divisionExplanation.replace("{total}", String(question.table * question.factor)).replace("{table}", String(question.table)).replace("{answer}", String(question.answer)) : t.explanation.replace("{addition}", additionFor(question.table, question.factor)).replace("{answer}", String(question.answer))}</span>}<button className="primary-button" type="button" onClick={nextQuestion}>{questionIndex + 1 >= questions.length ? t.seeMap : lastCorrect ? t.nextQuestion : t.continueAfterHint}</button></div>}
            </article>
          </div>
        </section>
      )}

      {screen === "complete" && (
        <section className="complete-view" aria-labelledby="complete-title">
          <div className="complete-planet" aria-hidden="true"><span /><span /></div>
          <p className="eyebrow">{mission.sequence} · {t[mission.titleKey]}</p>
          <h1 id="complete-title">{t.missionComplete}</h1>
          <p>{t.completeLead.replace("{planet}", t[missionPlanet.nameKey])}</p>
          {mission.id === "landing" && nextPlanet && <p className="unlock-message">{t.nextPlanetUnlocked.replace("{planet}", t[nextPlanet.nameKey])}</p>}
          <div className="discovery-card"><img src={missionPlanet.image} alt="" /><div><small>{t.discoveryUnlocked}</small><strong>{t[observationKey]}</strong></div></div>
          <div className="reward-panel"><span aria-hidden="true">✦</span><div><small>{t.earnedFuel}</small><strong>+{earned}</strong></div>{mission.id === "landing" && <div className="badge-reward"><b>◒</b><span>{t[missionPlanet.rewardKey]}</span></div>}</div>
          <div className="complete-actions">{mission.id === "landing" && nextPlanet ? <button className="primary-button" type="button" onClick={() => { setSelectedPlanetId(nextPlanet.id); setScreen("map"); }}>{t.visitNextPlanet.replace("{planet}", t[nextPlanet.nameKey])}</button> : nextMission ? <button className="primary-button" type="button" onClick={() => startMission(missionPlanet.id, nextMission.id)}>{t.continueMission.replace("{mission}", t[nextMission.titleKey])}</button> : null}<button className="secondary-button" type="button" onClick={() => setScreen("map")}>{t.seeMap}</button></div>
        </section>
      )}

      {screen === "review" && (
        <section className="complete-view" aria-labelledby="review-title">
          <div className="complete-planet" aria-hidden="true"><span /><span /></div>
          <p className="eyebrow">{mission.sequence} · {t[mission.titleKey]}</p>
          <h1 id="review-title">{t.landingReviewTitle.replace("{planet}", t[missionPlanet.nameKey])}</h1>
          <p>{t.landingReviewLead.replace("{planet}", t[missionPlanet.nameKey])}</p>
          <p className="review-progress">{t.landingReviewProgress.replace("{score}", String(evaluatedCorrect))}</p>
          <div className="complete-actions"><button className="primary-button" type="button" onClick={() => startMission(missionPlanet.id, mission.id)}>{t.tryLandingAgain}</button><button className="secondary-button" type="button" onClick={() => setScreen("map")}>{t.seeMap}</button></div>
        </section>
      )}
    </main>
  );
}
