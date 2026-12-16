/*
 * 눈 언덕 뒤에서 가끔 고개를 쏙 내밀었다 들어가는 루돌프다. 빨간 코가 반짝인다.
 * 언덕(앞 언덕)이 이 그림보다 위에 그려져, 내려가 있을 때는 언덕에 숨는다.
 * 움직임 줄이기를 켜면 고개를 내민 채로 멈춘다.
 */
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";

type PeekingReindeerProps = {
  className?: string;
};

function PeekingReindeer({ className }: PeekingReindeerProps) {
  return (
    <Peek className={className}>
      <svg viewBox="0 0 90 92" width="100%" height="100%" aria-hidden="true" focusable="false">
        {/* 뿔 */}
        <g fill="none" stroke="var(--xmas-antler)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M33 34 C29 24 24 17 16 13" />
          <path d="M27 24 C21 24 17 21 15 17" />
          <path d="M23 18 C22 13 23 9 26 6" />
          <path d="M57 34 C61 24 66 17 74 13" />
          <path d="M63 24 C69 24 73 21 75 17" />
          <path d="M67 18 C68 13 67 9 64 6" />
        </g>
        {/* 귀 */}
        <ellipse cx="19" cy="47" rx="10" ry="5.5" transform="rotate(-24 19 47)" fill="var(--xmas-reindeer)" />
        <ellipse cx="19.5" cy="47" rx="6" ry="2.6" transform="rotate(-24 19.5 47)" fill="var(--xmas-reindeer-light)" />
        <ellipse cx="71" cy="47" rx="10" ry="5.5" transform="rotate(24 71 47)" fill="var(--xmas-reindeer)" />
        <ellipse cx="70.5" cy="47" rx="6" ry="2.6" transform="rotate(24 70.5 47)" fill="var(--xmas-reindeer-light)" />
        {/* 목과 머리 */}
        <rect x="29" y="66" width="32" height="30" rx="12" fill="var(--xmas-reindeer-deep)" />
        <ellipse cx="45" cy="56" rx="24" ry="22" fill="var(--xmas-reindeer)" />
        <path d="M30 40 C34 35 40 34 45 37 C41 38 37 40 35 44 Z" fill="var(--xmas-reindeer-light)" opacity="0.55" />
        {/* 주둥이 */}
        <ellipse cx="45" cy="68" rx="14.5" ry="10.5" fill="var(--xmas-reindeer-light)" />
        {/* 눈과 볼 */}
        <circle cx="35.5" cy="53" r="2.9" fill="var(--xmas-ink)" />
        <circle cx="54.5" cy="53" r="2.9" fill="var(--xmas-ink)" />
        <circle cx="36.4" cy="52" r="1" fill="var(--xmas-fur)" />
        <circle cx="55.4" cy="52" r="1" fill="var(--xmas-fur)" />
        <ellipse cx="29.5" cy="61" rx="3.6" ry="2.6" fill="var(--xmas-cheek)" opacity="0.8" />
        <ellipse cx="60.5" cy="61" rx="3.6" ry="2.6" fill="var(--xmas-cheek)" opacity="0.8" />
        {/* 빨간 코와 빛 */}
        <NoseGlow cx="45" cy="63" r="11" fill="var(--xmas-nose-glow)" />
        <ellipse cx="45" cy="63" rx="6.4" ry="5.4" fill="var(--xmas-nose)" />
        <ellipse cx="43" cy="61.4" rx="2" ry="1.3" fill="var(--xmas-fur)" opacity="0.8" />
        <path d="M41 71 Q45 74 49 71" fill="none" stroke="var(--xmas-ink)" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </Peek>
  );
}

export default PeekingReindeer;

// 14초 중 앞의 절반은 숨어 있다가, 쏙 올라와 고개를 한 번 갸웃하고 다시 들어간다.
const peek = keyframes`
  0%, 48% { transform: translateY(104%) rotate(0deg); }
  55% { transform: translateY(-4%) rotate(0deg); }
  58% { transform: translateY(0) rotate(0deg); }
  66% { transform: translateY(0) rotate(-8deg); }
  74% { transform: translateY(0) rotate(6deg); }
  80% { transform: translateY(0) rotate(0deg); }
  88%, 100% { transform: translateY(104%) rotate(0deg); }
`;

const glow = keyframes`
  0%, 100% { opacity: 0.35; }
  50% { opacity: 1; }
`;

const Peek = styled.div`
  transform-origin: 50% 100%;
  animation: ${peek} 14s ease-in-out 3s infinite both;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
    transform: none;
  }
`;

const NoseGlow = styled.circle`
  animation: ${glow} 1.2s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
    opacity: 0.7;
  }
`;
