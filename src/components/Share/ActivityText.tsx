/*
 * 활동 기록 한 줄의 문장이다. "닉네임 · 우유를 넣었어요"처럼 누가 무엇을 했는지를 짧게 적고, 재료와 대상 멤버 이름을 굵게 한다.
 * 연달은 기록을 묶은 줄은 "오이를 8번 옮겼어요"처럼 횟수를 붙인다.
 * 옮긴 기록은 문장 아래에 "냉장실 → 냉동실"처럼 옮기기 전·후 위치를 작게 적는다.
 */
import type { ActivityRow } from "./activityRows";
import { actionMeta, getItemNamesText, getRowPlaceText } from "./activityRows";
import { getObjectParticle } from "./shareFormat";

function ActivityText(row: ActivityRow) {
  const { nickname, action, itemNames, targetNickname, repeats } = row;
  const { verb } = actionMeta[action];
  const actor = <span className="actor">{nickname}</span>;
  // 내보낸 기록과 주인을 넘긴 기록은 재료가 아니라 대상 멤버를 알려 준다.
  if (targetNickname) {
    return (
      <>
        {actor} · <b>{targetNickname}</b> 님{action === "TRANSFER_OWNER" ? "에게" : "을"} {verb}
      </>
    );
  }
  if (itemNames.length === 0) {
    return (
      <>
        {actor} · {verb}
      </>
    );
  }
  const itemsText = getItemNamesText(itemNames);
  const placeText = getRowPlaceText(row);
  return (
    <>
      {actor} · <b>{itemsText}</b>
      {getObjectParticle(itemsText)} {repeats.length > 1 && `${repeats.length}번 `}
      {verb}
      {placeText && <span className="place">{placeText}</span>}
    </>
  );
}

export default ActivityText;
