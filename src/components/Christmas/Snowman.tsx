/*
 * 화면 아래 눈 언덕 위의 눈사람이다. 머리를 크게, 눈을 낮게 두고 볼을 발그레하게 칠해 귀엽게 그린다.
 * 흰 바탕에서도 모양이 보이도록 눈덩이 둘레와 오른쪽 아래에 옅은 하늘빛 그늘을 둔다.
 */
type SnowmanProps = {
  className?: string;
};

function Snowman({ className }: SnowmanProps) {
  return (
    <svg className={className} viewBox="0 0 80 100" aria-hidden="true" focusable="false">
      {/* 나뭇가지 팔 */}
      <g fill="none" stroke="var(--xmas-trunk)" strokeWidth="2.6" strokeLinecap="round">
        <path d="M22 66 L7 55" />
        <path d="M11 58 L6 60.5" />
        <path d="M58 66 L72 54" />
        <path d="M68 57.5 L71 51.5" />
      </g>
      {/* 몸통 */}
      <circle cx="40" cy="75" r="22" fill="var(--xmas-fur)" stroke="var(--xmas-fur-shade)" strokeWidth="1.2" />
      <path d="M58 64 C64 78 56 94 40 97 C52 92 59 80 58 64 Z" fill="var(--xmas-fur-shade)" />
      {/* 석탄 단추 */}
      <circle cx="40" cy="69" r="2.4" fill="var(--xmas-ink)" />
      <circle cx="40" cy="78" r="2.4" fill="var(--xmas-ink)" />
      <circle cx="40" cy="87" r="2.4" fill="var(--xmas-ink)" />
      <g fill="var(--xmas-fur)" opacity="0.6">
        <circle cx="39.2" cy="68.2" r="0.7" />
        <circle cx="39.2" cy="77.2" r="0.7" />
        <circle cx="39.2" cy="86.2" r="0.7" />
      </g>
      {/* 머리 */}
      <circle cx="40" cy="40" r="18" fill="var(--xmas-fur)" stroke="var(--xmas-fur-shade)" strokeWidth="1.2" />
      <path d="M54 30 C60 42 54 56 40 58 C50 52 55 42 54 30 Z" fill="var(--xmas-fur-shade)" />
      {/* 목도리 */}
      <path d="M23 55 C30 60 50 60 57 55 L57.5 60.5 C50 65.5 30 65.5 22.5 60.5 Z" fill="var(--xmas-red)" />
      {/* 늘어진 목도리 끝. 금빛 줄무늬와 술을 단다 */}
      <path d="M46.5 60 L53 60 L55 75 C53 76.5 49.5 76.5 47.5 75 Z" fill="var(--xmas-red-deep)" />
      <g stroke="var(--xmas-gold)" strokeWidth="1.6">
        <path d="M47 65.5 L53.8 65.3" />
        <path d="M47.3 69.5 L54.3 69.3" />
      </g>
      <g stroke="var(--xmas-red-deep)" strokeWidth="1.3" strokeLinecap="round">
        <path d="M48.5 75.8 L48 79" />
        <path d="M51.2 76.2 L51.2 79.5" />
        <path d="M54 75.8 L54.6 79" />
      </g>
      <circle cx="49.5" cy="60" r="3.4" fill="var(--xmas-red)" />
      <g stroke="var(--xmas-fur)" strokeWidth="1.2" strokeLinecap="round" opacity="0.8">
        <path d="M28 59.5 L29.5 62" />
        <path d="M34 60.6 L35.2 63.2" />
        <path d="M40 60.8 L40.6 63.5" />
      </g>
      {/* 털모자 */}
      <path d="M23 34 C23 20 31 14 40 14 C49 14 57 20 57 34 Z" fill="var(--xmas-green)" />
      <path d="M40 14 C49 14 57 20 57 34 L50 34 C50 24 46 17 40 14 Z" fill="var(--xmas-green-deep)" />
      <rect x="21" y="30" width="38" height="8" rx="4" fill="var(--xmas-green-deep)" />
      <g stroke="var(--xmas-green)" strokeWidth="1.6" strokeLinecap="round">
        <path d="M27 31.5 V36.5" />
        <path d="M33 31.5 V36.5" />
        <path d="M39 31.5 V36.5" />
        <path d="M45 31.5 V36.5" />
        <path d="M51 31.5 V36.5" />
      </g>
      <circle cx="40" cy="13" r="5.2" fill="var(--xmas-fur)" stroke="var(--xmas-fur-shade)" strokeWidth="1" />
      {/* 얼굴 */}
      <circle cx="33.5" cy="44" r="2.3" fill="var(--xmas-ink)" />
      <circle cx="46.5" cy="44" r="2.3" fill="var(--xmas-ink)" />
      <circle cx="34.2" cy="43.2" r="0.8" fill="var(--xmas-fur)" />
      <circle cx="47.2" cy="43.2" r="0.8" fill="var(--xmas-fur)" />
      <circle cx="29.5" cy="49.5" r="3" fill="var(--xmas-cheek)" opacity="0.75" />
      <circle cx="50.5" cy="49.5" r="3" fill="var(--xmas-cheek)" opacity="0.75" />
      <path
        d="M40 47 L52 49.2 L40 51.2 Z"
        fill="var(--xmas-carrot)"
        stroke="var(--xmas-carrot)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M36.5 53.5 Q40 55.5 43.5 53.5" fill="none" stroke="var(--xmas-ink)" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export default Snowman;
