import styled from "@emotion/styled";
import sunset from "../../assets/kitchen/sunset.webp";
import moon from "../../assets/kitchen/moon.webp";
import { useThemeStore } from "../../store/themeStore";

function KitchenScenes() {
  const dark = useThemeStore((state) => state.theme === "dark");

  return (
    <Stage aria-hidden="true">
      <img src={sunset} alt="" fetchPriority={dark ? "low" : "high"} />
      <img src={moon} alt="" fetchPriority={dark ? "high" : "low"} />
    </Stage>
  );
}

export default KitchenScenes;

// 같은 구도의 노을과 밤을 겹쳐 두고 창밖의 빛을 전환한다.
// 작은 화면에서는 냉장고와 고양이를 기준으로 잘라 폼 위에 놓는다.
const Stage = styled.div`
  --form-start: calc(100% - var(--gutter) - var(--panel-width));
  position: fixed;
  z-index: -1;
  inset: 0;
  overflow: hidden;
  pointer-events: none;

  img {
    position: absolute;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 21% 50%;
  }

  img + img {
    opacity: 0;
    transition: opacity 0.85s ease-in-out;
  }

  html[data-theme="dark"] & img + img {
    opacity: 1;
  }

  &::after {
    content: "";
    position: absolute;
    inset: 0;
    background:
      linear-gradient(115deg, color-mix(in srgb, var(--kitchen-shade) 50%, transparent), transparent 18%),
      linear-gradient(100deg, transparent calc(var(--form-start) - 15%),
        color-mix(in srgb, var(--kitchen-shade) 85%, transparent) calc(var(--form-start) + 2%),
        var(--kitchen-shade));
  }

  @media (min-aspect-ratio: 2/1) {
    img {
      width: min(90%, 210svh);
      mask-image: linear-gradient(to right, var(--kitchen-shade) 70%, transparent);
    }
  }

  @media (max-width: 760px) {
    position: absolute;
    height: var(--scene-height);

    img {
      width: 100%;
      object-position: 29% 55%;
      mask-image: none;
    }

    &::after {
      background: linear-gradient(to bottom,
        color-mix(in srgb, var(--kitchen-shade) 68%, transparent), transparent 24%,
        transparent 65%, var(--kitchen-shade) 100%);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    img + img { transition: none; }
  }
`;
