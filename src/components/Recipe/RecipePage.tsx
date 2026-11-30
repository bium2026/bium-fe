/*
 * 냉장고 재료로 AI 레시피를 추천받는 화면이다.
 * 내 냉장고를 불러온 뒤 맨 위에 두 가지 주요 행동(냉장고 재료로 추천받기, 먹고 싶은 음식으로 레시피 만들기)을 나란히 두고,
 * 그 아래 이 냉장고의 최근 레시피 4개(추천 한 번에 생기는 수)를 큰 카드로 보여 주고, 지난 레시피는 펼쳐서 목록으로 본다.
 * 레시피 목록은 서버에서 최신순으로 받아, 추천받은 레시피와 만들고 싶은 음식 레시피를 다른 기기·멤버도 함께 본다.
 */
import { useEffect, useId, useState } from "react";
import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";
import { ChefHat, ChevronDown, CircleAlert, LoaderCircle, RefreshCw, Sparkles } from "lucide-react";
import { Link } from "react-router";
import { ApiError } from "../../api/client";
import { getMyFridge } from "../../api/fridge";
import { deleteRecipe, getRecipes, recommendRecipes, type Recipe } from "../../api/recipe";
import { useAuthStore } from "../../store/authStore";
import { useRecipeStore } from "../../store/recipeStore";
import RecipeCard from "./RecipeCard";
import RecipeSkeletonCard from "./RecipeSkeletonCard";
import TargetRecipeForm from "./TargetRecipeForm";
import UrgentIngredientList from "./UrgentIngredientList";
import { useFridgeItems } from "./urgentItems";
import { playSound } from "../../sound/soundEffects";

type FridgeState =
  | { status: "loading" }
  | { status: "success"; fridgeId: number; name: string }
  | { status: "error"; message: string };

// 냉장고·다시 시도·새 레시피 저장마다 requestKey가 바뀌어, 그 요청의 결과인지 구분한다.
type ListResult = { requestKey: string; fridgeId: number } & (
  | { status: "success"; recipes: Recipe[]; nextCursor: number | null }
  | { status: "error"; code: string; message: string }
);

// 더 보기 요청 상태. 목록을 새로 받으면 이전 목록의 더 보기 상태는 쓰지 않는다.
type MoreState = { requestKey: string; status: "loading" } | { requestKey: string; status: "error"; message: string };

const skeletonKeys = ["s1", "s2", "s3", "s4"];
// 추천 한 번에 레시피 4개가 생기므로 최근 4개를 큰 카드로 보여 준다.
const LATEST_COUNT = 4;

function getErrorInfo(error: unknown) {
  if (error instanceof ApiError) return { code: error.code, message: error.message };
  return { code: "UNKNOWN_ERROR", message: "요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요." };
}

function RecipePage() {
  const resultTitleId = useId();
  const urgentLabelId = useId();
  const recommendTitleId = useId();
  const targetTitleId = useId();
  const olderListId = useId();
  const [showOlder, setShowOlder] = useState(false);
  const [fridge, setFridge] = useState<FridgeState>({ status: "loading" });
  const [fridgeAttempt, setFridgeAttempt] = useState(0);
  const [prioritizeUrgent, setPrioritizeUrgent] = useState(true);
  const [listAttempt, setListAttempt] = useState(0);
  const [listResult, setListResult] = useState<ListResult | null>(null);
  const [more, setMore] = useState<MoreState | null>(null);
  const listVersion = useRecipeStore((state) => state.listVersion);
  const refreshList = useRecipeStore((state) => state.refreshList);
  const recommend = useRecipeStore((state) => state.recommend);
  const setRecommend = useRecipeStore((state) => state.setRecommend);

  useEffect(() => {
    let ignore = false;
    getMyFridge().then(
      (myFridge) => {
        if (ignore) return;
        setFridge(
          myFridge
            ? { status: "success", fridgeId: myFridge.id, name: myFridge.name }
            : { status: "error", message: "연결된 냉장고가 없어요." },
        );
      },
      (error: unknown) => {
        if (!ignore) setFridge({ status: "error", message: getErrorInfo(error).message });
      },
    );
    return () => {
      ignore = true;
    };
  }, [fridgeAttempt]);

  const fridgeId = fridge.status === "success" ? fridge.fridgeId : null;
  // 곧 먹어야 할 재료는 칩 줄과 추천 목록 배지가 함께 쓰므로 여기서 한 번만 불러온다.
  const { view: itemsView, reload: reloadItems } = useFridgeItems(fridgeId);
  const listKey = `${fridgeId}-${listVersion}-${listAttempt}`;

  useEffect(() => {
    if (fridgeId === null) return;
    let ignore = false;
    getRecipes(fridgeId).then(
      (page) => {
        if (!ignore) setListResult({ requestKey: listKey, fridgeId, status: "success", ...page });
      },
      (error: unknown) => {
        if (!ignore) setListResult({ requestKey: listKey, fridgeId, status: "error", ...getErrorInfo(error) });
      },
    );
    return () => {
      ignore = true;
    };
  }, [fridgeId, listKey]);

  const sameFridgeList = listResult !== null && listResult.fridgeId === fridgeId ? listResult : null;
  const isListFresh = sameFridgeList?.requestKey === listKey;
  // 새 레시피가 생겨 목록을 다시 받는 동안에는 같은 냉장고의 이전 목록을 그대로 보여 줘 화면이 깜빡이지 않게 한다.
  const shownList = sameFridgeList && (isListFresh || sameFridgeList.status === "success") ? sameFridgeList : null;
  const recipes = shownList?.status === "success" ? shownList.recipes : [];
  const nextCursor = shownList?.status === "success" ? shownList.nextCursor : null;
  const listError = shownList?.status === "error" ? shownList : null;
  const moreState = more !== null && more.requestKey === shownList?.requestKey ? more : null;
  // 추천은 한 번에 하나만 보내므로 버튼은 어느 냉장고의 요청이든 기다리는 동안 막는다.
  const isGenerating = recommend.status === "loading";
  // 기다림·오류는 요청한 냉장고 화면에서만 보여 준다. 다른 냉장고의 결과는 이 냉장고의 추천이 아니다.
  const isGeneratingHere = isGenerating && recommend.fridgeId === fridgeId;
  const recommendError = recommend.status === "error" && recommend.fridgeId === fridgeId ? recommend : null;
  const isListLoading = fridge.status === "loading" || (fridgeId !== null && shownList === null);
  const isLoading = isListLoading || isGeneratingHere;
  // 새 추천을 기다리는 동안에는 카드 자리에 스켈레톤을 두고, 지금 카드들은 곧 지난 레시피가 되므로 지난 목록으로 보낸다.
  const latestRecipes = isLoading ? [] : recipes.slice(0, LATEST_COUNT);
  const olderRecipes = isGeneratingHere ? recipes : recipes.slice(LATEST_COUNT);
  // 다음 페이지가 남아 있으면 받은 개수가 전체 개수가 아니라서 세지 않는다.
  const hasOlder = !isListLoading && (olderRecipes.length > 0 || nextCursor !== null);

  // 같은 재료가 여러 개면 목록이 가까운 순서라 가장 급한 것만 남긴다.
  const urgentDays = new Map<string, number>();
  if (itemsView.status === "success") {
    for (const item of itemsView.urgentItems) {
      if (!urgentDays.has(item.name)) urgentDays.set(item.name, item.daysLeft);
    }
  }

  const reloadFridge = () => {
    setFridge({ status: "loading" });
    setFridgeAttempt((prev) => prev + 1);
    // 냉장고를 다시 불러오면 fridgeId가 같아도 재료를 새로 받는다.
    reloadItems();
  };

  const handleFridgeRetry = () => {
    // 오류만 지운다. 기다리던 추천까지 지우면 버튼이 다시 열려 같은 요청을 또 보낼 수 있다.
    if (useRecipeStore.getState().recommend.status === "error") setRecommend({ status: "idle" });
    reloadFridge();
  };

  const handleGenerate = async () => {
    // 다른 화면에 다녀오는 사이 시작된 요청도 막도록 화면 상태 대신 스토어 값을 바로 확인한다.
    if (fridgeId === null || useRecipeStore.getState().recommend.status === "loading") return;
    setRecommend({ status: "loading", fridgeId });
    const requestSession = useAuthStore.getState().sessionId;
    // 응답을 기다리는 사이 로그아웃·로그인 만료·다른 계정 로그인이 있었다면 늦게 온 결과는 버린다. 토큰 갱신은 같은 로그인이라 그대로 쓴다.
    // 로그인이 바뀌면 스토어가 목록과 요청 상태를 비우므로, 그 뒤 새 계정이 보낸 요청의 상태를 지우지 않게 아무것도 바꾸지 않는다.
    const isStale = () => useAuthStore.getState().sessionId !== requestSession;
    try {
      await recommendRecipes(fridgeId, prioritizeUrgent);
      if (isStale()) return;
      // 추천받은 레시피는 서버 목록에 저장되므로 목록을 다시 받는다. 그사이 화면을 떠났어도 돌아오면 새 목록을 받는다.
      refreshList();
      playSound("success");
      setRecommend({ status: "idle" });
    } catch (error) {
      if (isStale()) return;
      playSound("error");
      setRecommend({ status: "error", fridgeId, ...getErrorInfo(error) });
    }
  };

  const handleLoadMore = async () => {
    if (fridgeId === null || shownList?.status !== "success" || nextCursor === null || moreState?.status === "loading") {
      return;
    }
    const { requestKey } = shownList;
    setMore({ requestKey, status: "loading" });
    try {
      const page = await getRecipes(fridgeId, nextCursor);
      // 기다리는 사이 목록을 새로 받았으면 이어 붙이지 않는다. 새 목록은 처음부터 다시 받는다.
      setListResult((prev) =>
        prev?.status === "success" && prev.requestKey === requestKey
          ? {
              ...prev,
              recipes: [...prev.recipes, ...page.recipes.filter((recipe) => !prev.recipes.some((item) => item.id === recipe.id))],
              nextCursor: page.nextCursor,
            }
          : prev,
      );
      setMore(null);
    } catch (error) {
      setMore({ requestKey, status: "error", message: getErrorInfo(error).message });
    }
  };

  // 카드가 확인·오류 표시를 맡고, 지운 뒤에만 목록에서 뺀다. 다른 멤버가 먼저 지웠으면 지운 것과 같으므로 그대로 뺀다.
  const handleDelete = async (recipe: Recipe) => {
    try {
      await deleteRecipe(recipe.id);
    } catch (error) {
      if (!(error instanceof ApiError && error.code === "RECIPE_NOT_FOUND")) throw error;
    }
    setListResult((prev) =>
      prev?.status === "success" ? { ...prev, recipes: prev.recipes.filter((item) => item.id !== recipe.id) } : prev,
    );
  };

  return (
    <Wrapper>
      <TitleRow>
        <Title>오늘 뭐 먹지?</Title>
        {fridge.status === "success" && (
          <FridgeMeta>
            {fridge.name}
            {itemsView.status === "success" && ` · 재료 ${itemsView.itemCount}개`}
          </FridgeMeta>
        )}
      </TitleRow>

      <ActionGrid>
        <ActionCard aria-labelledby={recommendTitleId}>
          <CardHead>
            <CardIcon $tone="lime" aria-hidden="true">
              <Sparkles size={20} />
            </CardIcon>
            <div>
              <CardTitle id={recommendTitleId}>냉장고 재료로 추천받기</CardTitle>
              <CardHint>지금 있는 재료로 만들 수 있는 레시피를 골라 드려요.</CardHint>
            </div>
          </CardHead>

          <UrgentBlock>
            <UrgentLabel id={urgentLabelId}>곧 먹어야 할 재료</UrgentLabel>
            {fridgeId !== null ? (
              <UrgentIngredientList
                view={itemsView}
                labelId={urgentLabelId}
                onReload={reloadItems}
                onFridgeRetry={reloadFridge}
              />
            ) : (
              <UrgentEmpty>
                {fridge.status === "loading" ? "곧 먹어야 할 재료를 불러오는 중이에요." : "냉장고 정보가 없어요."}
              </UrgentEmpty>
            )}
          </UrgentBlock>

          <ToggleLabel>
            <ToggleInput
              type="checkbox"
              role="switch"
              checked={prioritizeUrgent}
              onChange={(event) => setPrioritizeUrgent(event.target.checked)}
            />
            <ToggleTrack aria-hidden="true" $on={prioritizeUrgent} />
            곧 먹어야 할 재료 먼저
          </ToggleLabel>

          <GenerateButton type="button" onClick={handleGenerate} disabled={fridgeId === null || isGenerating}>
            {isGeneratingHere ? (
              <Spinner size={18} aria-hidden="true" />
            ) : (
              <RefreshCw size={18} aria-hidden="true" />
            )}
            {isGeneratingHere
              ? "추천 생성 중"
              : isGenerating
                ? "다른 냉장고 추천 생성 중"
                : recipes.length > 0
                  ? "새로 추천받기"
                  : "추천받기"}
          </GenerateButton>

          {recommendError && (
            <CardStatus role="alert">
              <strong>
                <CircleAlert size={16} aria-hidden="true" />
                레시피를 추천하지 못했어요.
              </strong>
              <p>{recommendError.message}</p>
              {recommendError.code === "NO_USABLE_INGREDIENT" ? (
                <RetryLink to="/fridge">냉장고 확인하기</RetryLink>
              ) : recommendError.code === "FRIDGE_NOT_FOUND" ? (
                // 화면을 연 뒤 냉장고에서 나가졌으면 같은 fridgeId로는 계속 실패해서 냉장고부터 다시 불러온다.
                <RetryButton type="button" onClick={handleFridgeRetry}>
                  냉장고 다시 불러오기
                </RetryButton>
              ) : (
                <RetryButton type="button" onClick={handleGenerate}>
                  다시 시도
                </RetryButton>
              )}
            </CardStatus>
          )}
        </ActionCard>

        <ActionCard aria-labelledby={targetTitleId}>
          <CardHead>
            <CardIcon $tone="lilac" aria-hidden="true">
              <ChefHat size={20} />
            </CardIcon>
            <div>
              <CardTitle id={targetTitleId}>먹고 싶은 음식으로 레시피 만들기</CardTitle>
              <CardHint>음식 이름을 적으면 냉장고 재료와 비교해 레시피를 만들어 드려요.</CardHint>
            </div>
          </CardHead>
          <TargetRecipeForm fridgeId={fridgeId} onFridgeRetry={reloadFridge} />
        </ActionCard>
      </ActionGrid>

      <ResultPanel aria-labelledby={resultTitleId}>
        <PanelHeader>
          <PanelTitle>
            <h2 id={resultTitleId}>최근 레시피</h2>
          </PanelTitle>
        </PanelHeader>

        {fridge.status === "error" && (
          <StatusLine role="alert">
            <strong>
              <CircleAlert size={16} aria-hidden="true" />
              냉장고 정보를 불러오지 못했어요.
            </strong>
            <p>{fridge.message}</p>
            <RetryButton type="button" onClick={handleFridgeRetry}>
              다시 시도
            </RetryButton>
          </StatusLine>
        )}

        {listError && (
          <StatusLine role="alert">
            <strong>
              <CircleAlert size={16} aria-hidden="true" />
              레시피 목록을 불러오지 못했어요.
            </strong>
            <p>{listError.message}</p>
            {listError.code === "FRIDGE_NOT_FOUND" ? (
              <RetryButton type="button" onClick={handleFridgeRetry}>
                냉장고 다시 불러오기
              </RetryButton>
            ) : (
              <RetryButton type="button" onClick={() => setListAttempt((prev) => prev + 1)}>
                다시 시도
              </RetryButton>
            )}
          </StatusLine>
        )}

        {/* 받은 레시피를 모두 지워도 다음 페이지가 남아 있으면 빈 목록이 아니다. */}
        {shownList?.status === "success" && !isGeneratingHere && recipes.length === 0 && nextCursor === null && (
          <EmptyLine>아직 레시피가 없어요. 추천받기를 누르거나 만들고 싶은 음식을 입력해 보세요.</EmptyLine>
        )}

        <CardGrid aria-busy={isLoading}>
          {isLoading && skeletonKeys.map((key) => <RecipeSkeletonCard key={key} layout="card" />)}
          {latestRecipes.map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} urgentDays={urgentDays} onDelete={handleDelete} layout="card" />
          ))}
        </CardGrid>

        {hasOlder && (
          <OlderArea>
            <OlderToggle
              type="button"
              aria-expanded={showOlder}
              aria-controls={olderListId}
              onClick={() => setShowOlder((prev) => !prev)}
              $open={showOlder}
            >
              {showOlder
                ? "지난 레시피 접기"
                : nextCursor === null
                  ? `지난 레시피 ${olderRecipes.length}개 보기`
                  : "지난 레시피 보기"}
              <ChevronDown size={16} aria-hidden="true" />
            </OlderToggle>

            <div id={olderListId} hidden={!showOlder}>
              <RecipeList>
                {olderRecipes.map((recipe) => (
                  <RecipeCard key={recipe.id} recipe={recipe} urgentDays={urgentDays} onDelete={handleDelete} />
                ))}
              </RecipeList>

              {nextCursor !== null && (
                <MoreArea>
                  {moreState?.status === "error" && <MoreError role="alert">{moreState.message}</MoreError>}
                  <RetryButton
                    type="button"
                    onClick={handleLoadMore}
                    aria-disabled={moreState?.status === "loading" || undefined}
                  >
                    {moreState?.status === "loading"
                      ? "불러오는 중"
                      : moreState?.status === "error"
                        ? "다시 시도"
                        : "레시피 더 보기"}
                  </RetryButton>
                </MoreArea>
              )}
            </div>
          </OlderArea>
        )}
      </ResultPanel>
    </Wrapper>
  );
}

export default RecipePage;

const Wrapper = styled.section`
  max-width: 1080px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 24px;
`;

const TitleRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px 16px;
`;

const Title = styled.h1`
  font-size: 28px;
  font-weight: 700;
  letter-spacing: -0.6px;
`;

const FridgeMeta = styled.span`
  font-size: 14px;
  color: var(--text-subtle);
`;

// 이 화면의 두 가지 주요 행동. 큰 화면에서는 나란히, 760px 이하에서는 위아래로 쌓는다.
const ActionGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;

  @media (max-width: 760px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
`;

const ActionCard = styled.section`
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;

  @media (max-width: 760px) {
    padding: 20px;
    gap: 16px;
  }
`;

const CardHead = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 14px;

  > div {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
`;

// 파스텔은 작은 타일에만 쓴다(DESIGN.md 원칙 6).
const CardIcon = styled.span<{ $tone: "lime" | "lilac" }>`
  flex: none;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: ${(props) => (props.$tone === "lime" ? "var(--block-lime)" : "var(--block-lilac)")};
  color: var(--text);
  display: inline-flex;
  align-items: center;
  justify-content: center;
`;

const CardTitle = styled.h2`
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.4px;
  line-height: 1.35;
  word-break: keep-all;

  @media (max-width: 760px) {
    font-size: 18px;
  }
`;

const CardHint = styled.p`
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-subtle);
  word-break: keep-all;
`;

const UrgentBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;

  /* 칩 줄과 안내 문구는 가로 줄에 맞춘 flex-basis를 가지고 있어 세로로 쌓을 때는 풀어 준다. */
  > ul,
  > p {
    flex: none;
  }
`;

const UrgentLabel = styled.span`
  font-size: 14px;
  font-weight: 600;
  color: var(--text-muted);
`;

const UrgentEmpty = styled.p`
  font-size: 14px;
  color: var(--text-subtle);
`;

const ToggleLabel = styled.label`
  position: relative;
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  user-select: none;
`;

// display: none 대신 화면에서만 숨겨서 키보드로도 토글할 수 있게 한다.
const ToggleInput = styled.input`
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;

  &:focus-visible + span {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;

const ToggleTrack = styled.span<{ $on: boolean }>`
  flex: none;
  width: 40px;
  height: 24px;
  border-radius: 9999px;
  background: ${(props) => (props.$on ? "var(--primary)" : "var(--text-subtle)")};
  position: relative;
  transition: background 0.24s ease;

  &::after {
    content: "";
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: ${(props) => (props.$on ? "var(--on-primary)" : "var(--bg)")};
    position: absolute;
    top: 2px;
    left: ${(props) => (props.$on ? "18px" : "2px")};
    transition: left 0.24s ease;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;

    &::after {
      transition: none;
    }
  }
`;

const ResultPanel = styled.section`
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  padding: 4px 24px 8px;

  @media (max-width: 760px) {
    padding: 4px 16px 8px;
  }
`;

const PanelHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 0;
`;

const PanelTitle = styled.div`
  display: flex;
  align-items: baseline;
  gap: 8px;

  h2 {
    font-size: 18px;
    font-weight: 700;
    letter-spacing: -0.3px;
  }

  span {
    font-size: 14px;
    color: var(--text-subtle);
  }
`;

// 카드의 주요 버튼. 막혀 있을 때도 버튼 모양이 보이도록 흐리게 하지 않고 바탕을 옅게 섞는다.
const GenerateButton = styled.button`
  margin-top: auto;
  width: 100%;
  height: 52px;
  border: 0;
  border-radius: 9999px;
  background: var(--primary);
  color: var(--on-primary);
  padding: 0 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: transform 0.12s ease;

  &:not(:disabled):active {
    transform: scale(0.98);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 3px;
  }

  &:disabled {
    cursor: not-allowed;
    background: color-mix(in srgb, var(--primary) 50%, var(--surface));
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const spin = keyframes`
  to { transform: rotate(360deg); }
`;

const Spinner = styled(LoaderCircle)`
  flex: none;
  animation: ${spin} 1s linear infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

// 추천 오류는 버튼 바로 아래에서 알려 준다.
const CardStatus = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;

  strong {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 15px;
    font-weight: 700;
  }

  svg {
    flex: none;
    color: var(--danger);
  }

  p {
    font-size: 14px;
    line-height: 1.5;
    color: var(--text-muted);
  }
`;

const StatusLine = styled.div`
  border-top: 1px solid var(--border);
  padding: 20px 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;

  strong {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 16px;
    font-weight: 700;
  }

  svg {
    flex: none;
    color: var(--danger);
  }

  p {
    font-size: 14px;
    line-height: 1.5;
    color: var(--text-muted);
  }
`;

const EmptyLine = styled.p`
  border-top: 1px solid var(--border);
  padding: 20px 0;
  font-size: 15px;
  color: var(--text-muted);
`;

const retryStyle = `
  margin-top: 6px;
  height: 36px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: var(--surface);
  color: var(--text);
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
`;

const RetryButton = styled.button`
  ${retryStyle}
`;

const RetryLink = styled(Link)`
  ${retryStyle}
`;

// 최근 레시피 큰 카드. 큰 화면에서는 2열, 760px 이하에서는 1열로 쌓는다.
const CardGrid = styled.ul`
  list-style: none;
  padding: 4px 0 16px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;

  &:empty {
    display: none;
  }

  @media (max-width: 760px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
`;

// 지난 레시피는 눈에 덜 띄게 접어 두고, 펼치면 목록 줄로 보여 준다.
const OlderArea = styled.div`
  border-top: 1px solid var(--border);
  padding: 8px 0;
`;

const OlderToggle = styled.button<{ $open: boolean }>`
  height: 40px;
  margin: 0 auto;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--text-muted);
  padding: 0 14px;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;

  svg {
    transform: rotate(${(props) => (props.$open ? "180deg" : "0deg")});
    transition: transform 0.18s ease;
  }

  &:hover {
    background: var(--surface-soft);
    color: var(--text);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    svg {
      transition: none;
    }
  }
`;

const RecipeList = styled.ul`
  list-style: none;

  &:empty {
    display: none;
  }
`;

// 패널 맨 아래 줄에 더 보기 버튼을 둔다.
const MoreArea = styled.div`
  border-top: 1px solid var(--border);
  padding: 12px 0 16px;
  display: grid;
  justify-items: center;
  gap: 4px;

  button[aria-disabled="true"] {
    cursor: not-allowed;
    opacity: 0.5;
  }
`;

const MoreError = styled.p`
  font-size: 14px;
  line-height: 1.5;
  color: var(--danger);
  word-break: keep-all;
`;
