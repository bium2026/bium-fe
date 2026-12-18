/*
 * Bium 로고 마크다. 둥근 냉장고 윤곽에 손잡이 두 개를 두고, 위 칸만 라임색으로 채워 재료가 남은 칸을 나타낸다.
 * 색은 테마 토큰으로 칠해 라이트·다크에서 함께 바뀐다. 탭 아이콘은 public/favicon.svg에 같은 모양으로 둔다.
 */
type BiumLogoProps = {
  // 높이(px). 폭은 냉장고 비율(24:28)에 맞춰 정한다.
  size?: number;
};

function BiumLogo({ size = 28 }: BiumLogoProps) {
  return (
    <svg width={(size * 24) / 28} height={size} viewBox="0 0 24 28" aria-hidden="true" focusable="false">
      <rect x="1.5" y="1.5" width="21" height="25" rx="6" fill="var(--surface)" stroke="var(--text)" strokeWidth="2.2" />
      <rect x="3.1" y="3.1" width="17.8" height="6.4" rx="4.5" fill="var(--block-lime)" />
      <path d="M3 10.5h18" stroke="var(--text)" strokeWidth="2" />
      <path d="M6.5 5.5v2.5M6.5 13v4" stroke="var(--text)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default BiumLogo;
