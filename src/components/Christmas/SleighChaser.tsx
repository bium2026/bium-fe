/*
 * 산타 썰매 뒤를 쫓아 날아오는 연두색 장난꾸러기 꼬마 괴물이다. 동글동글한 한 덩어리 몸에 작은 뿔 둘, 큰 눈과
 * 송곳니 두 개가 삐죽 나온 함박웃음을 하고, 등에 몰래 챙긴 선물 자루를 멘 채 나무 눈썰매를 타고
 * 뾰족한 손톱을 산타 쪽으로 뻗는다. 무섭지 않게 둥글고 볼이 발그레하게 그린다.
 * FlyingSleigh의 Track 안, 썰매 뒤쪽 금빛 꼬리 끝에 붙어 같이 움직이므로 경로·속도·간격이 썰매와 같다.
 */
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";

function SleighChaser() {
  return (
    <Chaser>
      <svg viewBox="0 0 150 110" width="100%" height="100%" aria-hidden="true" focusable="false">
        {/* 썰매 뒤로 날리는 눈 가루 */}
        <g fill="var(--snow)" stroke="var(--snow-edge)" strokeWidth="1">
          <circle cx="16" cy="92" r="5" />
          <circle cx="6" cy="85" r="3.4" />
          <circle cx="9" cy="99" r="2.6" />
        </g>

        {/* 등에 멘 훔친 선물 자루: 불룩하고, 입구로 선물 상자 둘이 삐져나왔다 */}
        <rect x="27" y="22" width="14" height="13" rx="2" transform="rotate(-14 34 28)" fill="var(--xmas-red)" />
        <rect x="32" y="22" width="3.2" height="13" transform="rotate(-14 34 28)" fill="var(--xmas-gold)" />
        <rect x="40" y="20" width="12" height="12" rx="2" transform="rotate(10 46 26)" fill="var(--xmas-ornament-blue)" />
        <rect x="44.4" y="20" width="3" height="12" transform="rotate(10 46 26)" fill="var(--xmas-fur)" />
        <path d="M24 56 C20 40 30 31 42 31 C54 31 62 40 58 56 C55 66 27 66 24 56 Z" fill="var(--xmas-reindeer-light)" />
        <path d="M30 36 C36 33 46 33 52 36" fill="none" stroke="var(--xmas-gold-deep)" strokeWidth="2.6" strokeLinecap="round" />

        {/* 짧은 다리와 발가락 손톱 */}
        <path d="M82 78 C90 80 96 80 102 78" fill="none" stroke="var(--xmas-monster-deep)" strokeWidth="9" strokeLinecap="round" />
        <g fill="var(--xmas-fur)" stroke="var(--xmas-monster-deep)" strokeWidth="0.8" strokeLinejoin="round">
          <path d="M105 73.5 L110 72 L106 76.5 Z" />
          <path d="M106 77.5 L111.5 77.5 L106 80.5 Z" />
        </g>

        {/* 나무 눈썰매: 앞이 둥글게 말려 올라간 판과 금빛 날 */}
        <rect x="24" y="82" width="94" height="8" rx="4" fill="var(--xmas-reindeer)" />
        <path d="M114 86 C124 86 128 78 125 71 C123 67 118 68 119 72" fill="none" stroke="var(--xmas-reindeer-deep)" strokeWidth="5" strokeLinecap="round" />
        <g fill="none" stroke="var(--xmas-gold-deep)" strokeWidth="3" strokeLinecap="round">
          <path d="M28 98 H118 C126 98 131 93 129 87" />
          <path d="M44 90 V98" />
          <path d="M100 90 V98" />
        </g>

        {/* 작은 뿔 둘 */}
        <path d="M64.5 39 C62 34 62 29 64.5 25 C68 28 71 32 72 37 Z" fill="var(--xmas-reindeer-light)" />
        <path d="M82 37 C83 32 86 28 90.5 26 C91 31 90 35 88.5 39 Z" fill="var(--xmas-reindeer-light)" />

        {/* 자루 끈을 쥔 뒷팔 */}
        <path d="M58 58 C54 52 52 46 50 40" fill="none" stroke="var(--xmas-monster-deep)" strokeWidth="6.5" strokeLinecap="round" />
        <circle cx="50" cy="38.5" r="4" fill="var(--xmas-monster-deep)" />

        {/* 몸: 머리와 몸이 한 덩어리인 동그란 몸, 밝은 배, 등의 짙은 점무늬 */}
        <ellipse cx="76" cy="58" rx="23" ry="24" fill="var(--xmas-monster)" />
        <ellipse cx="80" cy="70" rx="13" ry="9" fill="var(--xmas-monster-light)" />
        <g fill="var(--xmas-monster-deep)" opacity="0.7">
          <circle cx="60" cy="50" r="3.2" />
          <circle cx="62" cy="62" r="2.3" />
          <circle cx="67" cy="40" r="2" />
        </g>

        {/* 큰 눈: 한쪽 눈썹을 치켜올린 장난스러운 표정 */}
        <circle cx="78" cy="48" r="6" fill="var(--xmas-fur)" />
        <circle cx="91" cy="48.5" r="5.2" fill="var(--xmas-fur)" />
        <circle cx="80" cy="48.5" r="2.8" fill="var(--xmas-ink)" />
        <circle cx="92.6" cy="49" r="2.5" fill="var(--xmas-ink)" />
        <circle cx="81" cy="47.4" r="0.9" fill="var(--xmas-fur)" />
        <circle cx="93.5" cy="48" r="0.8" fill="var(--xmas-fur)" />
        <g fill="none" stroke="var(--xmas-monster-deep)" strokeWidth="2.2" strokeLinecap="round">
          <path d="M73 39 C76 36.5 80 36.5 83 38.5" />
          <path d="M88 42 C90 41 93 41 95 42" />
        </g>

        {/* 송곳니 두 개가 삐죽 나온 함박웃음과 발그레한 볼 */}
        <path d="M78 58 C82 60 92 60 98 55 C98 63 92 68 86 67 C81 66 78 62 78 58 Z" fill="var(--xmas-red-deep)" />
        <path d="M84 64.5 C86 62.5 90 62.5 92 64.5 C90 66.6 86 66.8 84 64.5 Z" fill="var(--xmas-cheek)" />
        <g fill="var(--xmas-fur)">
          <path d="M82.5 58.8 L86.5 59.6 L84 63 Z" />
          <path d="M92 59 L96 57.4 L94.6 61.6 Z" />
        </g>
        <ellipse cx="73" cy="57" rx="3.4" ry="2.2" fill="var(--xmas-cheek)" opacity="0.7" />

        {/* 산타 쪽으로 쭉 뻗은 앞팔과 뾰족한 손톱 셋 */}
        <path d="M90 70 C96 69 101 66 106 62" fill="none" stroke="var(--xmas-monster)" strokeWidth="7" strokeLinecap="round" />
        <circle cx="107" cy="61" r="4.4" fill="var(--xmas-monster)" />
        <g fill="var(--xmas-fur)" stroke="var(--xmas-monster-deep)" strokeWidth="0.8" strokeLinejoin="round">
          <path d="M109 56.5 L113.5 52.5 L111.5 58.5 Z" />
          <path d="M110.8 59.6 L116.4 58 L111.6 62.4 Z" />
          <path d="M110 63 L114.6 65.6 L108.8 65.6 Z" />
        </g>
      </svg>
    </Chaser>
  );
}

export default SleighChaser;

const bob = keyframes`
  0%, 100% { transform: translateY(-1px) rotate(1deg); }
  50% { transform: translateY(-7px) rotate(-2deg); }
`;

// 썰매(Track)의 왼쪽, 금빛 꼬리 끝 바로 뒤에 붙는다. 썰매와 박자가 어긋나게 출렁여 따라잡으려 애쓰는 느낌을 낸다.
const Chaser = styled.div`
  position: absolute;
  right: calc(100% + 50px);
  top: 4px;
  width: 50px;
  height: 37px;
  animation: ${bob} 1.4s ease-in-out -0.5s infinite;

  @media (max-width: 1210px) {
    right: calc(100% + 46px);
    width: 46px;
    height: 34px;
  }

  @media (max-width: 760px) {
    right: calc(100% + 42px);
    width: 40px;
    height: 29px;
  }
`;
