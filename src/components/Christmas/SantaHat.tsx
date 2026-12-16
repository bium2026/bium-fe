/*
 * 크리스마스 테마에서 헤더 로고에 씌우는 작은 산타 모자다. 끝이 오른쪽으로 축 늘어지고 흰 방울이 달린다.
 */
type SantaHatProps = {
  className?: string;
};

function SantaHat({ className }: SantaHatProps) {
  return (
    <svg className={className} viewBox="0 0 32 24" aria-hidden="true" focusable="false">
      <path d="M4 18 C5 8 11 3 18 3 C25 3 29 7 29 14 C27 10 23 9 20.5 11 C18.5 13 19 16 19 18 Z" fill="var(--xmas-red)" />
      <path d="M18 3 C25 3 29 7 29 14 C27 10 23 9 20.5 11 C21 7 20 4.5 18 3 Z" fill="var(--xmas-red-deep)" />
      <circle cx="28.6" cy="15.4" r="3.3" fill="var(--xmas-fur)" stroke="var(--xmas-fur-shade)" strokeWidth="0.8" />
      <rect x="1.5" y="15.5" width="21" height="6.5" rx="3.25" fill="var(--xmas-fur)" stroke="var(--xmas-fur-shade)" strokeWidth="0.8" />
    </svg>
  );
}

export default SantaHat;
