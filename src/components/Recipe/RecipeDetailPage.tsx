/*
 * 추천 레시피 한 개의 상세 화면이다.
 * 주소의 id로 레시피를 불러와 왼쪽에 조리 순서와 활용 팁, 오른쪽에 재료·요리 완료와 영양 정보를 보여 준다.
 * 재료는 냉장고에 있는 재료·그 밖의 재료·기본 양념·없는 재료로 나눠 지금 냉장고 기준으로 표시하고, 냉장고 재료에는 가장 빠른 유통기한을 붙인다.
 * 없는 재료는 확인 모달에서 골라 장보기 목록에 담는다. 방금 만든 레시피면 모달을 한 번 먼저 띄운다.
 * 요리를 마치면 쓴 재료를 확인 모달에서 골라 냉장고에서 뺀다. 잘못 뺐으면 안내 옆 버튼이나 활동 기록에서 되돌린다.
 */
import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import styled from "@emotion/styled";
import {
  Check,
  CheckCircle2,
  ChefHat,
  ChevronLeft,
  Clock3,
  Flame,
  Lightbulb,
  ShoppingCart,
  Undo2,
  Users,
} from "lucide-react";
import { Link, useParams } from "react-router";
import { ApiError } from "../../api/client";
import { undoCooking } from "../../api/cooking";
import { getRecipe, type Recipe, type RecipeIngredient } from "../../api/recipe";
import { useRecipeStore } from "../../store/recipeStore";
import { formatCalories, formatCookTime, formatDifficulty, formatServings } from "./recipeFormat";
import { getShareErrorMessage } from "../Share/shareFormat";
import CookingModal from "./CookingModal";
import MissingIngredientModal from "./MissingIngredientModal";
import { getHoldings, type Holdings } from "./recipeHoldings";
import { getRecipeTone } from "./recipeTone";
import { URGENT_DAYS, formatDaysLeft, getDaysLeft } from "./urgentItems";
import { playSound } from "../../sound/soundEffects";

type DetailView =
  | { status: "loading" }
  | { status: "success"; recipe: Recipe }
  | { status: "notFound" }
  | { status: "error"; message: string };

// 다시 시도를 누르거나 주소의 id가 바뀌면 requestKey가 바뀌어, 이전 결과 대신 로딩을 보여 준다.
type DetailResult = { requestKey: string } & Exclude<DetailView, { status: "loading" }>;

type CookedState = {
  count: number;
  cookingLogId: number;
  undo: "idle" | "undoing" | "undone";
  error: string;
};

// 뺀 재료 없이 요리만 기록할 수도 있어 그때는 재료 수를 말하지 않는다.
function getCookedMessage({ count, undo }: CookedState) {
  if (undo === "undone") {
    return count === 0
      ? "요리 기록을 되돌렸어요."
      : `요리 전으로 되돌렸어요. 뺀 재료 ${count}개를 냉장고에 다시 넣었어요.`;
  }
  return count === 0 ? "요리를 기록했어요. 냉장고에서 뺀 재료는 없어요." : `재료 ${count}개를 냉장고에서 뺐어요.`;
}

// AI가 같은 재료를 두 번 줄 수 있어 이름이 같으면 하나로 합친다. 한 번이라도 필수로 나오면 필수로 본다.
function getMissingIngredients(ingredients: RecipeIngredient[]) {
  const missing = ingredients.filter((item) => item.source === "MISSING");
  return missing
    .filter((item, index) => missing.findIndex((other) => other.name === item.name) === index)
    .map((item) => ({
      ...item,
      required: missing.some((other) => other.name === item.name && other.required),
    }));
}

type Freshness = "urgent" | "soon" | "safe";

// 냉장고 화면의 재료 카드(IngredientItem)와 같은 기준으로 남은 날을 나눈다. 지난 재료는 없는 재료로 빠져 여기 오지 않는다.
function getFreshness(daysLeft: number): Freshness {
  if (daysLeft <= 3) return "urgent";
  if (daysLeft <= 6) return "soon";
  return "safe";
}

const freshnessColor: Record<Freshness, string> = {
  urgent: "var(--danger)",
  soon: "var(--warning)",
  safe: "var(--success)",
};

// 서버 값은 소수 둘째 자리까지 와서 소수 한 자리로 보여 준다.
function formatGram(value: number | null) {
  return value === null ? "-" : `${Math.round(value * 10) / 10}g`;
}

// "12abc"나 "1e3"처럼 Number()가 받아 주는 값까지 서버로 보내지 않게 숫자만 받는다.
function parseRecipeId(value: string | undefined) {
  if (!value || !/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

function RecipeDetailPage() {
  const recipeId = parseRecipeId(useParams().recipeId);
  const stepsTitleId = useId();
  const tipsTitleId = useId();
  const ingredientsTitleId = useId();
  const basicTitleId = useId();
  const nutritionTitleId = useId();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<DetailResult | null>(null);
  const [isShoppingOpen, setIsShoppingOpen] = useState(false);
  const [isCookingOpen, setIsCookingOpen] = useState(false);
  // 방금 마친 요리. 안내 문구와 바로 되돌리기에 쓴다.
  const [cooked, setCooked] = useState<CookedState | null>(null);
  const shoppingButtonRef = useRef<HTMLButtonElement>(null);
  // 되돌리면 버튼이 사라져 키보드 초점을 잃으므로 바뀐 안내로 옮긴다.
  const cookedNoticeRef = useRef<HTMLParagraphElement>(null);
  // 레시피의 source·fridgeMatches는 만든 시점 값이라 요리 완료·되돌리기 뒤에도 바뀌지 않는다.
  // 그래서 지금 냉장고를 읽는 요리 재료 후보로 "냉장고 보유" 표시를 맞춘다.
  const [holdings, setHoldings] = useState<Holdings | null>(null);
  const holdingsRequestRef = useRef(0);
  const requestKey = `${recipeId}-${attempt}`;

  useEffect(() => {
    if (recipeId === null) return;
    let ignore = false;
    const holdingsRequestId = ++holdingsRequestRef.current;
    getHoldings(recipeId).then(
      (next) => {
        if (!ignore && holdingsRequestId === holdingsRequestRef.current) setHoldings(next);
      },
      () => {
        // 후보를 못 받으면 레시피의 source 표시를 그대로 쓴다.
        if (!ignore && holdingsRequestId === holdingsRequestRef.current) setHoldings(null);
      },
    );
    getRecipe(recipeId).then(
      (recipe) => {
        if (ignore) return;
        setResult({ requestKey, status: "success", recipe });
        const { askShoppingRecipeId, setAskShoppingRecipeId } = useRecipeStore.getState();
        if (askShoppingRecipeId === recipe.id) {
          setAskShoppingRecipeId(null);
          if (recipe.ingredients.some((item) => item.source === "MISSING")) setIsShoppingOpen(true);
        }
      },
      (error: unknown) => {
        if (ignore) return;
        if (error instanceof ApiError && error.status === 404) {
          setResult({ requestKey, status: "notFound" });
          return;
        }
        const message =
          error instanceof ApiError ? error.message : "요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.";
        setResult({ requestKey, status: "error", message });
      },
    );
    return () => {
      ignore = true;
    };
  }, [recipeId, requestKey]);

  // 기존 표시는 그대로 두고 응답이 오면 바꿔 끼워 화면이 깜빡이지 않게 한다.
  const refreshHoldings = async (id: number) => {
    const requestId = ++holdingsRequestRef.current;
    try {
      const next = await getHoldings(id);
      // 요리 완료와 되돌리기를 잇달아 하면 늦게 온 이전 응답이 새 상태를 덮지 않게 마지막 요청만 반영한다.
      if (requestId === holdingsRequestRef.current) setHoldings(next);
    } catch {
      // 지금 냉장고를 알 수 없으면 레시피의 source 표시로 돌아간다. 요리 완료·되돌리기 결과 안내는 그대로 둔다.
      if (requestId === holdingsRequestRef.current) setHoldings(null);
    }
  };

  // 활동 기록은 최근 줄만 보여 줘서 밀려나면 되돌릴 수 없으므로, 요리를 마친 자리에서 바로 되돌리게 한다.
  const handleUndoCooking = async () => {
    if (!cooked || cooked.undo !== "idle") return;
    const { cookingLogId } = cooked;
    // 되돌리는 사이에 다시 요리하면 새 요리의 안내는 건드리지 않는다.
    const updateIfSame = (update: (prev: CookedState) => CookedState) =>
      setCooked((prev) => (prev?.cookingLogId === cookingLogId ? update(prev) : prev));
    updateIfSame((prev) => ({ ...prev, undo: "undoing", error: "" }));
    try {
      await undoCooking(cookingLogId);
    } catch (error) {
      // 다른 멤버가 활동 기록에서 먼저 되돌렸으면 되돌리려던 결과와 같으므로 그대로 넘어간다.
      if (!(error instanceof ApiError && error.code === "ALREADY_UNDONE")) {
        playSound("error");
        const message = getShareErrorMessage(error, "되돌리지 못했어요. 잠시 후 다시 시도해 주세요.");
        updateIfSame((prev) => ({ ...prev, undo: "idle", error: message }));
        return;
      }
    }
    playSound("delete");
    updateIfSame((prev) => ({ ...prev, undo: "undone", error: "" }));
    cookedNoticeRef.current?.focus();
    if (recipeId !== null) refreshHoldings(recipeId);
  };

  const view: DetailView =
    recipeId === null
      ? { status: "notFound" }
      : result?.requestKey === requestKey
        ? result
        : { status: "loading" };


  if (view.status !== "success") {
    return (
      <DetailWrap>
        <BackLink />
        {view.status === "notFound" && (
          <StatusLine role="alert">
            <strong>레시피를 찾을 수 없어요.</strong>
            <p>목록에서 다른 레시피를 골라 주세요.</p>
          </StatusLine>
        )}
        {view.status === "loading" && (
          <StatusLine role="status" aria-busy="true">
            <p>레시피를 불러오는 중이에요.</p>
          </StatusLine>
        )}
        {view.status === "error" && (
          <StatusLine role="alert">
            <strong>레시피를 불러오지 못했어요.</strong>
            <p>{view.message}</p>
            <PillButton type="button" onClick={() => setAttempt((prev) => prev + 1)}>
              다시 시도
            </PillButton>
          </StatusLine>
        )}
      </DetailWrap>
    );
  }

  const { recipe } = view;
  const owned = holdings?.recipeId === recipe.id ? holdings.owned : null;
  const expiresAt = holdings?.recipeId === recipe.id ? holdings.expiresAt : null;
  const ingredientEmoji = holdings?.recipeId === recipe.id ? holdings.emoji : null;
  // 있는 재료·없는 재료를 지금 냉장고 기준으로 맞춘다. 요리로 다 쓴 재료는 없는 재료로, 만든 뒤에 산 재료는 있는 재료로 바뀐다.
  // 기본 양념이나 후보 응답에 없는 재료, 후보를 못 받았을 때는 레시피의 source를 그대로 쓴다.
  const shownIngredients = recipe.ingredients.map((item): RecipeIngredient => {
    const hasNow = owned?.get(item.name);
    if (item.source === "BASIC" || hasNow === undefined) return item;
    return { ...item, source: hasNow ? "FRIDGE" : "MISSING" };
  });
  const getItemDaysLeft = (name: string) => {
    const date = expiresAt?.get(name);
    return date ? getDaysLeft(date) : null;
  };
  const fridgeIngredients = shownIngredients.filter((item) => item.source === "FRIDGE");
  // 출처를 모르는 예전 레시피 재료 중 지금 냉장고에 있는지 알 수 없는 재료
  const otherIngredients = shownIngredients.filter((item) => item.source === null);
  const basicIngredients = shownIngredients.filter((item) => item.source === "BASIC");
  const missingIngredients = getMissingIngredients(shownIngredients);
  const urgentCount = new Set(
    fridgeIngredients
      .filter((item) => {
        const daysLeft = getItemDaysLeft(item.name);
        return daysLeft !== null && daysLeft <= URGENT_DAYS;
      })
      .map((item) => item.name),
  ).size;
  const nutrition = [
    { label: "탄수화물", grams: recipe.nutrition.carbohydrateG, tone: "var(--block-cream)" },
    { label: "단백질", grams: recipe.nutrition.proteinG, tone: "var(--block-mint)" },
    { label: "지방", grams: recipe.nutrition.fatG, tone: "var(--block-coral)" },
  ];
  const hasNutrition = nutrition.some((item) => item.grams !== null);
  const isCookedShown = cooked !== null && cooked.undo !== "undone";

  return (
    <DetailWrap>
      <TitleBlock>
        <BackLink />
        <Hero>
          <HeroEmoji $tone={getRecipeTone(recipe.id)} aria-hidden="true">
            {recipe.emoji ?? recipe.name.slice(0, 1)}
          </HeroEmoji>
          <HeroText>
            <TitleLine>
              <h1>{recipe.name}</h1>
              {urgentCount > 0 && <Badge $tone="var(--block-cream)">임박 재료 {urgentCount}개</Badge>}
              {missingIngredients.length > 0 && (
                <Badge $tone="var(--block-pink)">재료 {missingIngredients.length}개 부족</Badge>
              )}
            </TitleLine>
            <MetaLine>
              {recipe.cookTimeMinutes !== null && (
                <MetaChip $tone="var(--block-mint)">
                  <Clock3 size={15} aria-hidden="true" />
                  {formatCookTime(recipe.cookTimeMinutes)}
                </MetaChip>
              )}
              {recipe.difficulty !== null && (
                <MetaChip $tone="var(--block-lilac)">
                  <ChefHat size={15} aria-hidden="true" />
                  난이도 {formatDifficulty(recipe.difficulty)}
                </MetaChip>
              )}
              {recipe.servings !== null && (
                <MetaChip $tone="var(--block-cream)">
                  <Users size={15} aria-hidden="true" />
                  {formatServings(recipe.servings)}
                </MetaChip>
              )}
              {recipe.caloriesKcal !== null && (
                <MetaChip $tone="var(--block-coral)">
                  <Flame size={15} aria-hidden="true" />
                  1인분 {formatCalories(recipe.caloriesKcal)}
                </MetaChip>
              )}
            </MetaLine>
          </HeroText>
        </Hero>
        {recipe.summary && <Summary>{recipe.summary}</Summary>}
      </TitleBlock>

      <Columns>
        <MainColumn>
          <Panel aria-labelledby={stepsTitleId}>
            <PanelHead>
              <h2 id={stepsTitleId}>조리 순서</h2>
              <span>{recipe.steps.length}단계</span>
            </PanelHead>
            <StepList>
              {/* AI가 같은 문장을 두 번 줄 수 있어 순서를 key에 넣는다. */}
              {recipe.steps.map((step, index) => (
                <li key={`${index}-${step}`}>
                  <StepNumber>{index + 1}</StepNumber>
                  <span>{step}</span>
                </li>
              ))}
            </StepList>
          </Panel>

          {recipe.tips.length > 0 && (
            <Panel aria-labelledby={tipsTitleId}>
              <PanelHead>
                <h2 id={tipsTitleId}>활용 팁</h2>
              </PanelHead>
              <TipList>
                {recipe.tips.map((tip, index) => (
                  <li key={`${index}-${tip}`}>
                    <Lightbulb size={16} aria-hidden="true" />
                    <span>{tip}</span>
                  </li>
                ))}
              </TipList>
            </Panel>
          )}
        </MainColumn>

        <SideColumn aria-label="재료와 요리 완료">
          <Panel aria-labelledby={ingredientsTitleId}>
            <PanelHead $divided>
              <h2 id={ingredientsTitleId}>재료</h2>
              {recipe.servings !== null && <span>{formatServings(recipe.servings)} 기준</span>}
            </PanelHead>

            <Blocks>
              {fridgeIngredients.length > 0 && (
                <IngredientGroup
                  title="냉장고에 있는 재료"
                  ingredients={fridgeIngredients}
                  emoji={ingredientEmoji}
                  tone="fridge"
                  renderEnd={(item) => {
                    const daysLeft = getItemDaysLeft(item.name);
                    if (daysLeft === null) return null;
                    return (
                      <DaysLeft $color={freshnessColor[getFreshness(daysLeft)]}>{formatDaysLeft(daysLeft)}</DaysLeft>
                    );
                  }}
                />
              )}

              {otherIngredients.length > 0 && (
                <IngredientGroup title="그 밖의 재료" ingredients={otherIngredients} emoji={ingredientEmoji} tone="other" />
              )}

              {basicIngredients.length > 0 && (
                <BasicBlock>
                  <GroupTitle id={basicTitleId}>
                    기본 양념 <span>{basicIngredients.length}</span>
                  </GroupTitle>
                  <BasicChips aria-labelledby={basicTitleId}>
                    {basicIngredients.map((item, index) => (
                      <li key={`${index}-${item.name}`}>
                        {item.name}
                        {item.amount && <span> {item.amount}</span>}
                      </li>
                    ))}
                  </BasicChips>
                </BasicBlock>
              )}

              {missingIngredients.length > 0 && (
                <div>
                  <IngredientGroup title="없는 재료" ingredients={missingIngredients} emoji={ingredientEmoji} tone="missing" />
                  <ShoppingButton ref={shoppingButtonRef} type="button" onClick={() => setIsShoppingOpen(true)}>
                    <ShoppingCart size={16} aria-hidden="true" />
                    장보기 목록에 담기
                  </ShoppingButton>
                  <MissingIngredientModal
                    recipeId={recipe.id}
                    ingredients={missingIngredients}
                    isOpen={isShoppingOpen}
                    onClose={() => setIsShoppingOpen(false)}
                    returnFocusRef={shoppingButtonRef}
                  />
                </div>
              )}

              <CookBlock>
                <CookedRow $visible={cooked !== null} $boxed={isCookedShown}>
                  {isCookedShown && <CookedIcon size={20} aria-hidden="true" />}
                  <CookedNotice ref={cookedNoticeRef} role="status" tabIndex={-1}>
                    {cooked && getCookedMessage(cooked)}
                  </CookedNotice>
                  {isCookedShown && (
                    <PillButton
                      type="button"
                      aria-disabled={cooked.undo === "undoing" || undefined}
                      onClick={handleUndoCooking}
                    >
                      <Undo2 size={14} aria-hidden="true" />
                      {cooked.undo === "undoing" ? "되돌리는 중" : "되돌리기"}
                    </PillButton>
                  )}
                </CookedRow>
                {cooked?.error && <UndoCookingError role="alert">{cooked.error}</UndoCookingError>}
                <CookButton type="button" onClick={() => setIsCookingOpen(true)}>
                  <Check size={18} aria-hidden="true" />
                  요리 완료
                </CookButton>
                <CookingModal
                  recipeId={recipe.id}
                  open={isCookingOpen}
                  onClose={() => setIsCookingOpen(false)}
                  onCooked={(count, cookingLogId) => {
                    setCooked({ count, cookingLogId, undo: "idle", error: "" });
                    refreshHoldings(recipe.id);
                  }}
                />
              </CookBlock>
            </Blocks>
          </Panel>

          <Panel aria-labelledby={nutritionTitleId}>
            <PanelHead>
              <h2 id={nutritionTitleId}>영양 정보</h2>
              <span>1인분</span>
            </PanelHead>
            {hasNutrition ? (
              <NutritionGrid>
                {nutrition.map((item) => (
                  <NutritionTile key={item.label} $tone={item.tone}>
                    <span>{item.label}</span>
                    <strong>{formatGram(item.grams)}</strong>
                  </NutritionTile>
                ))}
              </NutritionGrid>
            ) : (
              <EmptyText>영양 정보가 없어요.</EmptyText>
            )}
          </Panel>
        </SideColumn>
      </Columns>
    </DetailWrap>
  );
}

export default RecipeDetailPage;

function BackLink() {
  return (
    <BackAnchor to="/recipes">
      <ChevronLeft size={16} aria-hidden="true" />
      레시피 목록
    </BackAnchor>
  );
}

type IngredientTone = "fridge" | "other" | "missing";

type IngredientGroupProps = {
  title: string;
  ingredients: RecipeIngredient[];
  // 재료 이름별 냉장고 재료 이모지. 없으면 이름 첫 글자를 보여 준다.
  emoji: Map<string, string> | null;
  // fridge: 있는 재료(파스텔 칸), other: 있는지 모르는 재료(회색 칸), missing: 없는 재료(점선 칸)
  tone: IngredientTone;
  // 줄 오른쪽 끝에 붙일 표시 (유통기한 등)
  renderEnd?: (item: RecipeIngredient) => ReactNode;
};

function IngredientGroup({ title, ingredients, emoji, tone, renderEnd }: IngredientGroupProps) {
  const titleId = useId();
  return (
    <div>
      <GroupTitle id={titleId}>
        {title} <span>{ingredients.length}</span>
      </GroupTitle>
      <IngredientList aria-labelledby={titleId}>
        {ingredients.map((item, index) => (
          <li key={`${index}-${item.name}`}>
            <Initial aria-hidden="true" $tone={tone}>
              {emoji?.get(item.name) ?? item.name.slice(0, 1)}
            </Initial>
            <IngredientText $missing={tone === "missing"}>
              <strong>{item.name}</strong>
              {item.amount && <span>{item.amount}</span>}
            </IngredientText>
            <IngredientEnd>
              {!item.required && <Badge $tone="var(--surface-soft)">선택</Badge>}
              {renderEnd?.(item)}
            </IngredientEnd>
          </li>
        ))}
      </IngredientList>
    </div>
  );
}

const DetailWrap = styled.section`
  max-width: 1080px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 24px;
`;

const BackAnchor = styled(Link)`
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--text-muted);
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;

  &:hover {
    color: var(--text);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
    border-radius: 4px;
  }
`;

const StatusLine = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;

  strong {
    font-size: 18px;
    font-weight: 700;
  }

  p {
    font-size: 15px;
    line-height: 1.5;
    color: var(--text-muted);
  }
`;

const pillStyle = `
  height: 36px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: var(--surface);
  color: var(--text);
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &[aria-disabled="true"] {
    cursor: not-allowed;
    opacity: 0.45;
  }
`;

const PillButton = styled.button`
  ${pillStyle}
  flex: none;
`;

const TitleBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;

  & > a {
    margin-bottom: 6px;
  }
`;

// 레시피 이모지를 크게 두고 옆에 제목과 정보 칩을 둔다. 목록의 큰 카드와 같은 색을 써서 같은 레시피로 보이게 한다.
const Hero = styled.div`
  display: flex;
  align-items: center;
  gap: 20px;

  @media (max-width: 760px) {
    align-items: flex-start;
    gap: 14px;
  }
`;

const HeroEmoji = styled.span<{ $tone: string }>`
  flex: none;
  width: 96px;
  height: 96px;
  border-radius: 24px;
  background: ${(props) => props.$tone};
  color: var(--text);
  display: grid;
  place-items: center;
  font-size: 56px;
  font-weight: 700;
  line-height: 1;

  @media (max-width: 760px) {
    width: 72px;
    height: 72px;
    border-radius: 18px;
    font-size: 42px;
  }
`;

const HeroText = styled.div`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const TitleLine = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;

  h1 {
    font-size: 28px;
    font-weight: 700;
    letter-spacing: -0.6px;
    overflow-wrap: anywhere;
  }
`;

const Badge = styled.span<{ $tone: string }>`
  flex: none;
  height: 24px;
  border-radius: 6px;
  background: ${(props) => props.$tone};
  color: var(--text);
  padding: 0 8px;
  display: inline-flex;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
`;

const MetaLine = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;

  &:empty {
    display: none;
  }
`;

const MetaChip = styled.span<{ $tone: string }>`
  height: 30px;
  border-radius: 9999px;
  background: ${(props) => props.$tone};
  color: var(--text);
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
`;

const Summary = styled.p`
  max-width: 720px;
  font-size: 15px;
  line-height: 1.6;
  color: var(--text-muted);
`;

const Columns = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 24px;
`;

const MainColumn = styled.div`
  flex: 999 1 520px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const SideColumn = styled.aside`
  flex: 1 1 340px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const Panel = styled.section`
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;

  @media (max-width: 760px) {
    padding: 20px;
  }
`;

const PanelHead = styled.div<{ $divided?: boolean }>`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  ${(props) => props.$divided && "padding-bottom: 16px; border-bottom: 1px solid var(--border);"}

  h2 {
    font-size: 18px;
    font-weight: 700;
    letter-spacing: -0.3px;
  }

  span {
    font-size: 13px;
    color: var(--text-subtle);
  }
`;

const StepList = styled.ol`
  list-style: none;

  li {
    display: flex;
    align-items: flex-start;
    gap: 16px;
    padding: 16px 0;
    font-size: 16px;
    line-height: 1.6;
  }

  li + li {
    border-top: 1px solid var(--border);
  }

  li > span {
    padding-top: 4px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
`;

const StepNumber = styled.strong`
  flex: none;
  width: 32px;
  height: 32px;
  border-radius: 9999px;
  background: var(--block-lime);
  color: var(--text);
  display: grid;
  place-items: center;
  font-size: 15px;
  font-weight: 700;
`;

const TipList = styled.ul`
  list-style: none;
  border-radius: 12px;
  background: color-mix(in srgb, var(--block-cream) 70%, transparent);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;

  li {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    font-size: 15px;
    line-height: 1.6;
    color: var(--text);
  }

  li > span {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  svg {
    flex: none;
    margin-top: 4px;
    color: var(--warning);
  }
`;

// 블록 사이에만 구분선을 그어, 어떤 블록이 빠져도 선이 겹치거나 남지 않게 한다.
const Blocks = styled.div`
  display: flex;
  flex-direction: column;
  padding: 4px 4px 0;

  & > * + * {
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px solid var(--border);
  }
`;

const GroupTitle = styled.h3`
  font-size: 15px;
  font-weight: 700;

  span {
    color: var(--text-subtle);
    font-weight: 500;
  }
`;

const IngredientList = styled.ul`
  list-style: none;
  margin-top: 8px;

  li {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 0;
  }
`;

const initialBackground: Record<IngredientTone, string> = {
  fridge: "var(--block-mint)",
  other: "var(--surface-soft)",
  missing: "transparent",
};

// 재료 이모지 칸. 없는 재료는 점선 빈 칸으로 그려 냉장고에 있는 재료와 한눈에 갈리게 한다.
const Initial = styled.span<{ $tone: IngredientTone }>`
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  border: 1px ${(props) => (props.$tone === "missing" ? "dashed var(--text-subtle)" : "solid transparent")};
  background: ${(props) => initialBackground[props.$tone]};
  color: var(--text-muted);
  display: grid;
  place-items: center;
  font-size: ${(props) => (props.$tone === "missing" ? "14px" : "20px")};
  font-weight: 700;
  line-height: 1;
`;

const IngredientText = styled.span<{ $missing: boolean }>`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;

  strong {
    font-size: 15px;
    font-weight: 600;
    color: ${(props) => (props.$missing ? "var(--text-muted)" : "var(--text)")};
    overflow-wrap: anywhere;
  }

  span {
    font-size: 13px;
    color: var(--text-subtle);
  }
`;

const IngredientEnd = styled.span`
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;

  &:empty {
    display: none;
  }
`;

// 남은 날을 냉장고 재료 카드와 같은 기준의 색으로 칠한다. 옅은 바탕은 같은 색을 섞어 다크에서도 글자가 읽힌다.
const DaysLeft = styled.span<{ $color: string }>`
  height: 24px;
  border-radius: 6px;
  background: color-mix(in srgb, ${(props) => props.$color} 14%, transparent);
  color: ${(props) => props.$color};
  padding: 0 8px;
  display: inline-flex;
  align-items: center;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
`;

const BasicBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const BasicChips = styled.ul`
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;

  li {
    min-height: 28px;
    border-radius: 9999px;
    background: var(--surface-soft);
    padding: 4px 10px;
    display: inline-flex;
    align-items: center;
    font-size: 13px;
    font-weight: 600;
    color: var(--text-muted);
  }

  span {
    font-weight: 400;
    color: var(--text-subtle);
    white-space: pre;
  }
`;

const ShoppingButton = styled.button`
  ${pillStyle}
  width: 100%;
  height: 44px;
  margin-top: 8px;
  justify-content: center;
  font-size: 15px;
`;

const CookBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const CookedRow = styled.div<{ $visible: boolean; $boxed: boolean }>`
  display: ${(props) => (props.$visible ? "flex" : "none")};
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  ${(props) => props.$boxed && "border-radius: 12px; background: var(--surface-soft); padding: 12px 12px 12px 16px;"}
`;

const CookedIcon = styled(CheckCircle2)`
  flex: none;
  color: var(--success);
`;

const CookedNotice = styled.p`
  flex: 1 1 160px;
  min-width: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.5;
  word-break: keep-all;

  &:focus {
    outline: none;
  }
`;

const UndoCookingError = styled.p`
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--danger);
`;

const CookButton = styled.button`
  width: 100%;
  height: 48px;
  border: 0;
  border-radius: 9999px;
  background: var(--primary);
  color: var(--on-primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
`;

const NutritionGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
`;

// 영양소마다 다른 파스텔 칸을 쓴다. 다크에서는 같은 색의 짙은 톤이라 밝은 글자가 그대로 읽힌다.
const NutritionTile = styled.div<{ $tone: string }>`
  border-radius: 12px;
  background: ${(props) => props.$tone};
  padding: 14px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;

  span {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-muted);
  }

  strong {
    font-size: 22px;
    font-weight: 700;
    letter-spacing: -0.4px;
    color: var(--text);
  }
`;

const EmptyText = styled.p`
  font-size: 14px;
  color: var(--text-subtle);
`;
