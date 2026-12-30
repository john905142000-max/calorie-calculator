import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ClipboardList,
  HelpCircle,
  History,
  Settings,
  Target,
} from 'lucide-react';
import { BehaviorTab } from './components/BehaviorTab';
import { CardPreviewModal } from './components/CardPreviewModal';
import { DailyGoalsModal } from './components/DailyGoalsModal';
import { DailyLedger } from './components/DailyLedger';
import { FoodLookupModal } from './components/FoodLookupModal';
import { HelpModal } from './components/HelpModal';
import { HistoryTab } from './components/HistoryTab';
import { MealsTab } from './components/MealsTab';
import { OnboardingTour, TOUR_STEPS } from './components/OnboardingTour';
import { SettingsModal } from './components/SettingsModal';
import {
  MEAL_SLOTS,
  type ActiveTab,
  type BehaviorRecord,
  type CycleTrackingConfig,
  type DailyGoals,
  type DiningFoodItem,
  type FavoriteMeal,
  type FoodItemEntry,
  type GeneratedCard,
  type MealMode,
  type MealRecord,
  type UILevel,
  type VipFoodItem,
} from './types';
import { formatDateDisplay, getCyclePhaseLabel, getNowTimeStr, getTodayStr } from './utils/calculations';
import {
  renderBehaviorCard,
  renderMealCards,
  renderWeeklySummaryCard,
} from './utils/canvasCards';
import {
  deleteBehaviorById,
  deleteMealById,
  getAllBehaviors,
  getAllMeals,
  getCycleConfig,
  getDailyGoals,
  getExercisePresets,
  getFavorites,
  getFontScale,
  getMealMode,
  getSupplementPresets,
  getUILevel,
  isTourDone,
  saveBehavior,
  saveMeal,
  setCycleConfig as persistCycleConfig,
  setDailyGoals as persistDailyGoals,
  setExercisePresets as persistExercisePresets,
  setFavorites as persistFavorites,
  setFontScale as persistFontScale,
  setMealMode as persistMealMode,
  setSupplementPresets as persistSupplementPresets,
  setTourDone,
  setUILevel as persistUILevel,
} from './utils/storage';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('meals');
  const [uiLevel, setUiLevel] = useState<UILevel>(() => getUILevel());
  const [mealMode, setMealMode] = useState<MealMode>(() => getMealMode());
  const [fontScale, setFontScale] = useState<number>(() => getFontScale());
  const [cycleConfig, setCycleConfig] = useState<CycleTrackingConfig>(() => getCycleConfig());
  const [dailyGoals, setDailyGoals] = useState<DailyGoals>(() => getDailyGoals());
  const [favorites, setFavorites] = useState<FavoriteMeal[]>(() => getFavorites());
  const [exercisePresets, setExercisePresets] = useState<string[]>(() => getExercisePresets());
  const [supplementPresets, setSupplementPresets] = useState<string[]>(() =>
    getSupplementPresets()
  );

  const [meals, setMeals] = useState<MealRecord[]>([]);
  const [behaviors, setBehaviors] = useState<BehaviorRecord[]>([]);
  const [editingMeal, setEditingMeal] = useState<MealRecord | null>(null);

  // Modals
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [lookupState, setLookupState] = useState<{ open: boolean; targetIndex: number }>({
    open: false,
    targetIndex: 0,
  });
  const [lookupSelection, setLookupSelection] = useState<{
    targetIndex: number;
    dining?: DiningFoodItem;
    vip?: VipFoodItem;
    customGrams?: number;
    seq: number;
  } | null>(null);

  const [cardPreview, setCardPreview] = useState<{
    open: boolean;
    title: string;
    cards: GeneratedCard[];
    lastMeal?: MealRecord;
  }>({
    open: false,
    title: '',
    cards: [],
  });

  // 19-Step Onboarding Tour
  const [tourActive, setTourActive] = useState<boolean>(() => !isTourDone());
  const [tourStep, setTourStep] = useState<number>(0);

  const shellRef = useRef<HTMLDivElement>(null);

  const loadRecords = useCallback(async () => {
    const [m, b] = await Promise.all([getAllMeals(), getAllBehaviors()]);
    setMeals(m);
    setBehaviors(b);
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    document.documentElement.style.setProperty('--font-scale', String(fontScale));
  }, [fontScale]);

  const anyModalOpen = settingsOpen || helpOpen || goalsOpen || lookupState.open || cardPreview.open;

  useEffect(() => {
    if (shellRef.current) {
      if (anyModalOpen) shellRef.current.setAttribute('inert', '');
      else shellRef.current.removeAttribute('inert');
    }
  }, [anyModalOpen]);

  useEffect(() => {
    if (!anyModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (cardPreview.open) setCardPreview((c) => ({ ...c, open: false }));
      else if (lookupState.open) setLookupState((s) => ({ ...s, open: false }));
      else if (goalsOpen) setGoalsOpen(false);
      else if (helpOpen) setHelpOpen(false);
      else if (settingsOpen) setSettingsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [anyModalOpen, cardPreview.open, lookupState.open, goalsOpen, helpOpen, settingsOpen]);

  const today = getTodayStr();
  const todayMeals = useMemo(
    () => meals.filter((m) => m.date === today && !m.isDemo),
    [meals, today]
  );
  const todayMealsCount = todayMeals.length;
  const todayBehaviorDone = useMemo(
    () => behaviors.some((b) => b.date === today),
    [behaviors, today]
  );

  const handleToggleFontScale = () => {
    const next = fontScale > 1 ? 1 : 1.18;
    setFontScale(next);
    persistFontScale(next);
  };

  const handleChangeUiLevel = (lvl: UILevel) => {
    setUiLevel(lvl);
    persistUILevel(lvl);
  };

  const handleChangeMealMode = (m: MealMode) => {
    setMealMode(m);
    persistMealMode(m);
  };

  const handleChangeCycleConfig = (cfg: CycleTrackingConfig) => {
    setCycleConfig(cfg);
    persistCycleConfig(cfg);
  };

  const handleSaveFavorite = (fav: FavoriteMeal) => {
    const next = [fav, ...favorites];
    setFavorites(next);
    persistFavorites(next);
  };

  const handleDeleteFavorite = (id: string) => {
    const next = favorites.filter((f) => f.id !== id);
    setFavorites(next);
    persistFavorites(next);
  };

  const handleInsertConvertedFood = (newItem: FoodItemEntry) => {
    setActiveTab('meals');
    if (editingMeal) {
      const hasOnlyBlank =
        editingMeal.items.length === 1 && !editingMeal.items[0].name.trim();
      setEditingMeal({
        ...editingMeal,
        id: editingMeal.id,
        items: hasOnlyBlank ? [newItem] : [...editingMeal.items, newItem],
      });
    } else {
      const used = new Set(todayMeals.map((m) => m.slot));
      const slot = MEAL_SLOTS.find((s) => !used.has(s)) || '第一餐';
      setEditingMeal({
        id: `meal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: today,
        time: getNowTimeStr(),
        slot,
        photos: [],
        items: [newItem],
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
  };

  const handleSaveMealAndExport = async (meal: MealRecord) => {
    await saveMeal(meal);
    await loadRecords();
    const cards = await renderMealCards(meal);
    setCardPreview({
      open: true,
      title: `${meal.slot} 飲食紀錄卡`,
      cards,
      lastMeal: meal,
    });
  };

  const handleSaveBehaviorAndExport = async (
    record: BehaviorRecord,
    cycleBadge: string | null
  ) => {
    await saveBehavior(record);
    await loadRecords();
    const dayMeals = meals.filter((m) => m.date === record.date);
    const dataUrl = await renderBehaviorCard(record, dayMeals, cycleBadge);
    setCardPreview({
      open: true,
      title: '每日行為指標紀錄卡',
      cards: [
        {
          id: `behavior-${record.date}`,
          label: '行為指標卡',
          dataUrl,
          filename: `calorie-system-behavior-${record.date}.png`,
        },
      ],
    });
  };

  const handleExportMealCard = async (meal: MealRecord) => {
    const cards = await renderMealCards(meal);
    setCardPreview({
      open: true,
      title: `${meal.slot} 飲食紀錄卡`,
      cards,
      lastMeal: meal,
    });
  };

  const handleExportBehaviorCard = async (behavior: BehaviorRecord) => {
    const dayMeals = meals.filter((m) => m.date === behavior.date);
    const cycleBadge = getCyclePhaseLabel(behavior.date, cycleConfig, behavior);
    const dataUrl = await renderBehaviorCard(behavior, dayMeals, cycleBadge);
    setCardPreview({
      open: true,
      title: '每日行為指標紀錄卡',
      cards: [
        {
          id: `behavior-${behavior.date}`,
          label: '行為指標卡',
          dataUrl,
          filename: `calorie-system-behavior-${behavior.date}.png`,
        },
      ],
    });
  };

  const handleExportWeeklyCard = async (
    start: string,
    end: string,
    weekMeals: MealRecord[],
    weekBehaviors: BehaviorRecord[]
  ) => {
    const dataUrl = await renderWeeklySummaryCard(start, end, weekMeals, weekBehaviors);
    setCardPreview({
      open: true,
      title: '本週飲食與行為總結卡',
      cards: [
        {
          id: `weekly-${start}-${end}`,
          label: '本週總結卡',
          dataUrl,
          filename: `calorie-system-weekly-${start}-${end}.png`,
        },
      ],
    });
  };

  const handleDeleteMeal = async (id: string) => {
    await deleteMealById(id);
    await loadRecords();
  };

  const handleDeleteBehavior = async (id: string) => {
    await deleteBehaviorById(id);
    await loadRecords();
  };

  const currentTourTarget = tourActive ? TOUR_STEPS[tourStep]?.target : undefined;

  // Sync tour tab switches smoothly
  useEffect(() => {
    if (!tourActive) return;
    const t = TOUR_STEPS[tourStep]?.target;
    if (t === 'tab-meals' || t === 'mode-switch' || t === 'meal-entry-box') {
      setActiveTab('meals');
    } else if (t === 'tab-behavior') {
      setActiveTab('behavior');
    } else if (t === 'tab-history') {
      setActiveTab('history');
    }
  }, [tourActive, tourStep]);

  return (
    <>
      <div className="app-shell" ref={shellRef}>
        {/* Top Editorial Masthead + Horizontal Underline Navigation */}
        <header className="masthead-wrapper">
          <div className="masthead-wrap-border">
            <div className="masthead-bar">
              <div className="brand-lockup">
                <span className="brand-mark">熱量計算系統</span>
                <span className="brand-divider">|</span>
                <span className="brand-sub">飲食與行為手札</span>
              </div>

              <div className="header-actions">
                <button
                  type="button"
                  className={`pill-btn ${fontScale > 1 ? 'active' : ''}`}
                  onClick={handleToggleFontScale}
                  aria-label="切換大字模式"
                >
                  A+
                </button>
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => setGoalsOpen(true)}
                  aria-label="每日目標"
                >
                  <Target size={15} strokeWidth={1.5} />
                  目標
                </button>
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => setSettingsOpen(true)}
                  aria-label="設定"
                >
                  <Settings size={15} strokeWidth={1.5} />
                  設定
                </button>
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => setHelpOpen(true)}
                  aria-label="說明"
                >
                  <HelpCircle size={15} strokeWidth={1.5} />
                  說明
                </button>
              </div>
            </div>
          </div>

          <div className="subnav-wrap">
            <nav className="subnav-bar" aria-label="主導覽列">
              <div className="underline-tabs">
                <button
                  type="button"
                  className={`underline-tab ${activeTab === 'meals' ? 'active' : ''} ${
                    currentTourTarget === 'tab-meals' ? 'tour-spotlight' : ''
                  }`}
                  onClick={() => setActiveTab('meals')}
                >
                  <Camera size={16} strokeWidth={1.5} />
                  <span>飲食紀錄</span>
                </button>

                <button
                  type="button"
                  className={`underline-tab ${activeTab === 'behavior' ? 'active' : ''} ${
                    currentTourTarget === 'tab-behavior' ? 'tour-spotlight' : ''
                  }`}
                  onClick={() => setActiveTab('behavior')}
                >
                  <ClipboardList size={16} strokeWidth={1.5} />
                  <span>行為指標</span>
                </button>

                <button
                  type="button"
                  className={`underline-tab ${activeTab === 'history' ? 'active' : ''} ${
                    currentTourTarget === 'tab-history' ? 'tour-spotlight' : ''
                  }`}
                  onClick={() => setActiveTab('history')}
                >
                  <History size={16} strokeWidth={1.5} />
                  <span>歷史紀錄</span>
                </button>
              </div>

              <div className="subnav-status tabular-nums">
                <span>
                  {formatDateDisplay(today)} · 已記 {todayMealsCount} 餐 · 行為
                  {todayBehaviorDone ? '已記' : '未記'}
                </span>
              </div>
            </nav>
          </div>
        </header>

        {/* Main Editorial Workspace (2-Column on Desktop >=960px, Single Column + Collapsible Ledger on Mobile) */}
        <div className="editorial-workspace">
          <main className="workspace-main">
            {/* Mobile At-a-Glance 2x3 Target Grid & Quick Converter */}
            <DailyLedger
              variant="mobile"
              todayMealsCount={todayMealsCount}
              todayBehaviorDone={todayBehaviorDone}
              mealsForDate={todayMeals}
              dailyGoals={dailyGoals}
              onOpenGoals={() => setGoalsOpen(true)}
              onGoBehavior={() => setActiveTab('behavior')}
              onInsertConvertedFood={handleInsertConvertedFood}
            />

            {activeTab === 'meals' && (
              <MealsTab
                meals={meals}
                mealMode={mealMode}
                onChangeMealMode={handleChangeMealMode}
                uiLevel={uiLevel}
                favorites={favorites}
                onOpenSettings={() => setSettingsOpen(true)}
                onOpenLookup={(idx) => setLookupState({ open: true, targetIndex: idx })}
                onSaveFavorite={handleSaveFavorite}
                onDeleteFavorite={handleDeleteFavorite}
                onSaveMealAndExport={handleSaveMealAndExport}
                editingMeal={editingMeal}
                onSetEditingMeal={setEditingMeal}
                lookupSelection={lookupSelection}
                tourTarget={currentTourTarget}
              />
            )}

            {activeTab === 'behavior' && (
              <BehaviorTab
                meals={meals}
                behaviors={behaviors}
                exercisePresets={exercisePresets}
                supplementPresets={supplementPresets}
                cycleConfig={cycleConfig}
                onUpdateExercisePresets={(list) => {
                  setExercisePresets(list);
                  persistExercisePresets(list);
                }}
                onUpdateSupplementPresets={(list) => {
                  setSupplementPresets(list);
                  persistSupplementPresets(list);
                }}
                onSaveBehaviorAndExport={handleSaveBehaviorAndExport}
              />
            )}

            {activeTab === 'history' && (
              <HistoryTab
                meals={meals}
                behaviors={behaviors}
                onEditMeal={(meal) => {
                  setEditingMeal(meal);
                  setActiveTab('meals');
                }}
                onExportMealCard={handleExportMealCard}
                onDeleteMeal={handleDeleteMeal}
                onExportBehaviorCard={handleExportBehaviorCard}
                onDeleteBehavior={handleDeleteBehavior}
                onExportWeeklyCard={handleExportWeeklyCard}
              />
            )}
          </main>

          {/* Desktop Right Sticky Daily Ledger & Quick Converter */}
          <aside className="workspace-aside-desktop" aria-label="今日六大類代換總帳">
            <DailyLedger
              variant="desktop"
              todayMealsCount={todayMealsCount}
              todayBehaviorDone={todayBehaviorDone}
              mealsForDate={todayMeals}
              dailyGoals={dailyGoals}
              onOpenGoals={() => setGoalsOpen(true)}
              onGoBehavior={() => setActiveTab('behavior')}
              onInsertConvertedFood={handleInsertConvertedFood}
            />
          </aside>
        </div>

        {/* Mobile Floating Bottom Pill Dock (< 960px only) */}
        <nav className="floating-pill-dock" aria-label="手機主導覽列">
          <button
            type="button"
            className={`dock-tab ${activeTab === 'meals' ? 'active' : ''}`}
            onClick={() => setActiveTab('meals')}
          >
            <Camera size={16} strokeWidth={1.5} />
            <span>紀錄</span>
          </button>
          <button
            type="button"
            className={`dock-tab ${activeTab === 'behavior' ? 'active' : ''}`}
            onClick={() => setActiveTab('behavior')}
          >
            <ClipboardList size={16} strokeWidth={1.5} />
            <span>指標</span>
          </button>
          <button
            type="button"
            className={`dock-tab ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            <History size={16} strokeWidth={1.5} />
            <span>歷史</span>
          </button>
        </nav>
      </div>

      {/* Modals */}
      <DailyGoalsModal
        open={goalsOpen}
        goals={dailyGoals}
        onClose={() => setGoalsOpen(false)}
        onSave={(nextGoals) => {
          setDailyGoals(nextGoals);
          persistDailyGoals(nextGoals);
        }}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        uiLevel={uiLevel}
        onChangeUiLevel={handleChangeUiLevel}
        cycleConfig={cycleConfig}
        onChangeCycleConfig={handleChangeCycleConfig}
        onOpenGoals={() => setGoalsOpen(true)}
        onDataRestored={async () => {
          setDailyGoals(getDailyGoals());
          await loadRecords();
        }}
      />

      <HelpModal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        onRestartTour={() => {
          setTourDone(false);
          setTourStep(0);
          setTourActive(true);
        }}
      />

      <FoodLookupModal
        open={lookupState.open}
        targetIndex={lookupState.targetIndex}
        onClose={() => setLookupState((s) => ({ ...s, open: false }))}
        onSelectDining={(item) =>
          setLookupSelection((prev) => ({
            targetIndex: lookupState.targetIndex,
            dining: item,
            seq: (prev?.seq ?? 0) + 1,
          }))
        }
        onSelectVip={(item, customGrams) =>
          setLookupSelection((prev) => ({
            targetIndex: lookupState.targetIndex,
            vip: item,
            customGrams,
            seq: (prev?.seq ?? 0) + 1,
          }))
        }
      />

      <CardPreviewModal
        open={cardPreview.open}
        title={cardPreview.title}
        cards={cardPreview.cards}
        onClose={() => setCardPreview((c) => ({ ...c, open: false }))}
        onEditBack={
          cardPreview.lastMeal
            ? () => {
                const m = cardPreview.lastMeal!;
                setCardPreview((c) => ({ ...c, open: false }));
                setEditingMeal(m);
                setActiveTab('meals');
              }
            : undefined
        }
        onRecordAnother={
          cardPreview.lastMeal
            ? () => {
                setCardPreview((c) => ({ ...c, open: false }));
                setEditingMeal(null);
                setActiveTab('meals');
              }
            : undefined
        }
      />

      {/* 19-Step Onboarding Tour */}
      <OnboardingTour
        active={tourActive}
        stepIndex={tourStep}
        onPrev={() => setTourStep((s) => Math.max(0, s - 1))}
        onNext={() => setTourStep((s) => Math.min(TOUR_STEPS.length - 1, s + 1))}
        onFinish={() => {
          setTourActive(false);
          setTourDone(true);
        }}
      />
    </>
  );
}

export default App;
