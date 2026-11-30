/*
 * 냉장고 재료로 AI 레시피를 추천받는 화면이다.
 * 내 냉장고를 불러온 뒤 이 냉장고의 레시피 목록과 유통기한 임박 재료, 추천 생성 버튼을 보여 준다.
 * 레시피 목록은 서버에서 최신순으로 받아, 추천받은 레시피와 만들고 싶은 음식 레시피를 다른 기기·멤버도 함께 본다.
 * 만들고 싶은 음식 이름으로 레시피를 만드는 입력 영역도 함께 둔다.
 */
import { useEffect, useState } from "react";
import styled from "@emotion/styled";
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
import { playSound } from "../../sound/soundEffects";

type FridgeState =
  | { status: "loading" }
  | { status: "success"; fridgeId: number }
  | { status: "error"; message: string };

// 냉장고·다시 시도·새 레시피 저장마다 requestKey가 바뀌어, 그 요청의 결과인지 구분한다.
type ListResult = { requestKey: string; fridgeId: number } & (
  | { status: "success"; recipes: Recipe[]; nextCursor: number | null }
  | { status: "error"; code: string; message: string }
);

// 더 보기 요청 상태. 목록을 새로 받으면 이전 목록의 더 보기 상태는 쓰지 않는다.
type MoreState = { requestKey: string; status: "loading" } | { requestKey: string; status: "error"; message: string };

const skeletonKeys = ["s1", "s2", "s3", "s4"];

function getErrorInfo(error: unknown) {
  if (error instanceof ApiError) return { code: error.code, message: error.message };
  return { code: "UNKNOWN_ERROR", message: "요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요." };
}

function RecipePage() {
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
            ? { status: "success", fridgeId: myFridge.id }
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

  const reloadFridge = () => {
    setFridge({ status: "loading" });
    setFridgeAttempt((prev) => prev + 1);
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
      <Header>
        <Title>AI 맞춤 레시피 추천: 냉장고 재료 활용</Title>
        <ToggleLabel>
          <ToggleInput
            type="checkbox"
            checked={prioritizeUrgent}
            onChange={(event) => setPrioritizeUrgent(event.target.checked)}
          />
          <ToggleTrack aria-hidden="true" $on={prioritizeUrgent} />
          <ToggleText>임박 재료 우선 사용</ToggleText>
        </ToggleLabel>
      </Header>

      <TargetRecipeForm fridgeId={fridgeId} onFridgeRetry={reloadFridge} />

      <ContentGrid>
        <RecipeGrid aria-busy={isLoading}>
          {isLoading && skeletonKeys.map((key) => <RecipeSkeletonCard key={key} />)}

          {listError && (
            <StatusBox role="alert">
              <strong>레시피 목록을 불러오지 못했어요.</strong>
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
            </StatusBox>
          )}

          {fridge.status === "error" && (
            <StatusBox role="alert">
              <strong>냉장고 정보를 불러오지 못했어요.</strong>
              <p>{fridge.message}</p>
              <RetryButton type="button" onClick={handleFridgeRetry}>
                다시 시도
              </RetryButton>
            </StatusBox>
          )}

          {recommendError && (
            <StatusBox role="alert">
              <strong>레시피를 추천하지 못했어요.</strong>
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
            </StatusBox>
          )}

          {/* 받은 레시피를 모두 지워도 다음 페이지가 남아 있으면 빈 목록이 아니다. */}
          {shownList?.status === "success" && !isGeneratingHere && !recommendError && recipes.length === 0 && nextCursor === null && (
            <StatusBox>
              <strong>아직 레시피가 없어요.</strong>
              <p>
                냉장고 재료로 AI 추천을 받거나 만들고 싶은 음식을 입력하면, 만든 레시피가 여기에 쌓여 멤버와 함께 볼 수
                있어요.
              </p>
            </StatusBox>
          )}

          {recipes.map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} onDelete={handleDelete} />
          ))}

          {nextCursor !== null && (
            <MoreArea>
              {moreState?.status === "error" && <MoreError role="alert">{moreState.message}</MoreError>}
              <RetryButton
                type="button"
                onClick={handleLoadMore}
                aria-disabled={moreState?.status === "loading" || undefined}
              >
                {moreState?.status === "loading" ? "불러오는 중" : moreState?.status === "error" ? "다시 시도" : "레시피 더 보기"}
              </RetryButton>
            </MoreArea>
          )}
        </RecipeGrid>

        <UrgentBox>
          <h2>내 냉장고 임박 재료</h2>
          {fridgeId !== null ? (
            <UrgentIngredientList fridgeId={fridgeId} onFridgeRetry={reloadFridge} />
          ) : (
            <Empty>{fridge.status === "loading" ? "임박 재료를 불러오는 중이에요." : "냉장고 정보가 없어요."}</Empty>
          )}
          <GenerateButton type="button" onClick={handleGenerate} disabled={fridgeId === null || isGenerating}>
            {isGeneratingHere ? "추천 생성 중" : isGenerating ? "다른 냉장고 추천 생성 중" : "AI 추천 생성"}
          </GenerateButton>
        </UrgentBox>
      </ContentGrid>
    </Wrapper>
  );
}

export default RecipePage;

const Wrapper = styled.section`
  display: grid;
  gap: 24px;
`;

const Header = styled.header`
  display: grid;
  justify-items: start;
  gap: 14px;
  border-radius: 16px;
  background: var(--block-lilac);
  padding: 24px 28px;

  @media (max-width: 760px) {
    border-radius: 0;
    margin-inline: -12px;
    padding: 22px 20px;
  }
`;

const Title = styled.h1`
  max-width: 840px;
  font-size: clamp(26px, 4vw, 38px);
  line-height: 1.16;
  font-weight: 480;
  letter-spacing: -0.26px;
`;

const ToggleLabel = styled.label`
  min-height: 44px;
  border-radius: 50px;
  background: var(--surface);
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 16px 6px 6px;
  position: relative;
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
  width: 42px;
  height: 24px;
  border-radius: 999px;
  background: ${(props) => (props.$on ? "var(--text)" : "var(--border)")};
  position: relative;
  transition: background 0.24s ease;

  &::after {
    content: "";
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--surface);
    position: absolute;
    top: 3px;
    left: ${(props) => (props.$on ? "21px" : "3px")};
    transition: left 0.24s ease;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;

    &::after {
      transition: none;
    }
  }
`;

const ToggleText = styled.span`
  font-size: 16px;
  font-weight: 480;
`;

const ContentGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 280px;
  align-items: start;
  gap: 28px;

  @media (max-width: 900px) {
    grid-template-columns: 1fr;
  }
`;

const RecipeGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(240px, 1fr));
  gap: 22px;

  @media (max-width: 760px) {
    grid-template-columns: 1fr;
  }
`;

const StatusBox = styled.div`
  grid-column: 1 / -1;
  min-height: 220px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface-soft);
  padding: 28px;
  display: grid;
  align-content: center;
  justify-items: start;
  gap: 10px;

  strong {
    font-size: 24px;
    font-weight: 700;
  }

  p {
    max-width: 540px;
    font-size: 15px;
    line-height: 1.55;
  }
`;

const retryStyle = `
  margin-top: 6px;
  border: 1px solid var(--text);
  border-radius: 50px;
  background: var(--surface);
  color: var(--text);
  padding: 10px 18px;
  font-size: 15px;
  font-weight: 480;
  text-decoration: none;
  cursor: pointer;
`;

const RetryButton = styled.button`
  ${retryStyle}
`;

const RetryLink = styled(Link)`
  ${retryStyle}
`;

const MoreArea = styled.div`
  grid-column: 1 / -1;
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
  word-break: keep-all;
`;

const UrgentBox = styled.aside`
  border-radius: 24px;
  background: var(--block-lime);
  padding: 24px;
  display: grid;
  gap: 18px;

  h2 {
    font-size: 24px;
    font-weight: 540;
    letter-spacing: -0.26px;
  }
`;

const Empty = styled.p`
  font-size: 14px;
`;

const GenerateButton = styled.button`
  border: 0;
  border-radius: 50px;
  background: var(--text);
  color: var(--surface);
  padding: 12px 18px;
  font-size: 16px;
  font-weight: 480;
  cursor: pointer;

  &:disabled {
    cursor: default;
    opacity: 0.62;
  }
`;
