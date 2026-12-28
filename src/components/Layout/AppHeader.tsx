/*
 * 로그인 뒤 화면들이 함께 쓰는 상단 헤더다.
 * 브랜드와 냉장고·식재료 도감·AI 레시피·장보기 목록·냉장고 공유·냉장고 피드 메뉴를 보여 주고, 지금 보고 있는 화면의 메뉴에 밑줄을 긋는다.
 * 오른쪽에서는 지금 보고 있는 냉장고를 다른 냉장고로 바꾸거나, 효과음을 켜고 끄거나, 유통기한 알림 설정으로 가거나,
 * 계정 버튼에서 닉네임을 보고 계정 설정으로 가거나 로그아웃할 수 있다.
 */
import { useEffect, useRef } from "react";
import styled from "@emotion/styled";
import { BellRing, BookOpen, Bot, Newspaper, Refrigerator, ShoppingCart, Users } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router";
import AccountMenu from "./AccountMenu";
import ChristmasToggle from "./ChristmasToggle";
import FridgeSwitcher from "./FridgeSwitcher";
import SoundToggle from "./SoundToggle";
import ThemeToggle from "./ThemeToggle";
import BiumLogo from "../Common/BiumLogo";
import HeaderGarland from "../Christmas/HeaderGarland";
import SantaHat from "../Christmas/SantaHat";
import { useChristmasStore } from "../../store/christmasStore";

const menus = [
  { to: "/fridge", label: "내 냉장고", icon: Refrigerator },
  { to: "/library", label: "식재료 도감", icon: BookOpen },
  { to: "/recipes", label: "AI 레시피", icon: Bot },
  { to: "/shopping", label: "장보기 목록", icon: ShoppingCart },
  { to: "/share", label: "냉장고 공유", icon: Users },
  { to: "/feed", label: "냉장고 피드", icon: Newspaper },
];

function AppHeader() {
  const { pathname } = useLocation();
  const menuRef = useRef<HTMLElement>(null);
  const christmas = useChristmasStore((state) => state.enabled);

  // 좁은 화면에서는 메뉴가 한 줄을 넘쳐 가로로 밀리므로, 지금 화면의 메뉴가 가운데 보이도록 메뉴 줄을 옮긴다.
  // 메뉴가 다 들어가는 넓은 화면에서는 옮길 곳이 없어 그대로다.
  // 처음 열 때는 글꼴이 늦게 들어와 메뉴 폭이 바뀌므로, 글꼴이 다 들어온 뒤에 한 번 더 맞춘다.
  useEffect(() => {
    let ignore = false;
    const centerActive = () => {
      const menu = menuRef.current;
      const active = menu?.querySelector<HTMLElement>('[aria-current="page"]');
      if (ignore || !menu || !active) return;
      const menuRect = menu.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      menu.scrollLeft += activeRect.left - menuRect.left - (menuRect.width - activeRect.width) / 2;
    };
    centerActive();
    document.fonts.ready.then(centerActive);
    return () => {
      ignore = true;
    };
  }, [pathname]);

  return (
    <Header>
      <Brand to="/fridge" aria-label="Bium 홈, 내 냉장고로 이동">
        <LogoMark>
          <BiumLogo size={32} />
          {christmas && <LogoHat />}
        </LogoMark>
        <BrandName>Bium</BrandName>
      </Brand>

      <Menu ref={menuRef} aria-label="주요 메뉴">
        {menus.map((menu) => {
          const Icon = menu.icon;
          return (
            <MenuLink key={menu.to} to={menu.to}>
              <Icon size={16} aria-hidden="true" />
              {menu.label}
            </MenuLink>
          );
        })}
      </Menu>

      <Actions>
        <FridgeSwitcher />
        <ChristmasToggle />
        <ThemeToggle />
        <SoundToggle />
        <NotificationLink to="/notifications" aria-label="유통기한 알림" title="유통기한 알림">
          <BellRing size={16} aria-hidden="true" />
        </NotificationLink>
        <AccountMenu />
      </Actions>

      {christmas && <HeaderGarland />}
    </Header>
  );
}

export default AppHeader;

const Header = styled.header`
  position: sticky;
  top: 0;
  z-index: 30;
  height: 56px;
  border-bottom: 1px solid var(--border);
  background: var(--surface);
  box-shadow: 0 2px 16px color-mix(in srgb, var(--fridge-shadow) 20%, transparent);
  padding: 0 max(32px, calc((100vw - 1280px) / 2));
  display: grid;
  /* 메뉴가 가운데에서 벗어나는 정도는 (왼쪽 칸 - 오른쪽 칸) / 2라서, 왼쪽 칸을 오른쪽 칸에 되도록 가깝게 둔다.
     오른쪽 칸 418px = 이름 140px + 냉장고 버튼의 나머지 68px(테두리·여백·아이콘 둘·간격) + (간격 6px + 버튼 36px) × 5(크리스마스·테마·효과음·알림·계정).
     왼쪽 칸(브랜드는 86px)은 100% - (오른쪽 칸 418 + 칸 사이 간격 둘 + 메뉴 폭)만큼 남겨 둔다.
     메뉴 폭은 글자 폭 621px + 항목 좌우 여백 24px + 항목 사이 간격 5개라서, 여기서는 621 + 24 + 10 × 5 = 695px이다.
     헤더 본문 폭이 1265px(세로 스크롤바 15px을 뺀 폭)이면 왼쪽 칸 136px로 메뉴가 141px, 1280px이면 151px로 133.5px 왼쪽에 온다.
     냉장고 이름이 잘리지 않는 쪽을 메뉴가 정가운데 오는 것보다 앞에 둔다. */
  grid-template-columns: clamp(86px, calc(100% - 1129px), 418px) minmax(0, 1fr) 418px;
  align-items: center;
  column-gap: 8px;

  /* 헤더 좌우 여백 32px로는 브랜드 86 + 메뉴 695 + 오른쪽 칸 418 + 간격 16이 1279px부터 들어가서,
     그보다 좁으면 좌우 여백을 16px로 줄인다. 메뉴 폭은 그대로 695px이다. */
  @media (max-width: 1278px) {
    padding: 0 16px;
  }

  /* 여백 16px로는 1247px부터 들어가서, 그보다 좁으면 메뉴 폭을 671px(항목 사이 간격 10px, 항목 좌우 여백 없음)로 줄인다.
     1211px에서 브랜드 86px, 메뉴 671px, 오른쪽 칸 418px, 칸 사이 간격 둘 12px, 좌우 여백 24px이 들어간다. */
  @media (max-width: 1246px) {
    padding: 0 12px;
    grid-template-columns: clamp(86px, calc(100% - 1101px), 418px) minmax(0, 1fr) 418px;
    column-gap: 6px;
  }

  /* 메뉴 여섯 개가 한 줄에 들어가지 않는 폭(1210px 이하)부터는 첫 줄에 브랜드와 냉장고 바꾸기, 둘째 줄에 메뉴를 둔다.
     좁은 폰에서 오른쪽 버튼들이 로고 자리까지 밀어내지 않게, 로고 칸은 제 폭을 지키고 냉장고 이름이 줄어든다. */
  @media (max-width: 1210px) {
    height: auto;
    padding: 8px 14px 0;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 4px 12px;
  }

  /* 좁은 폰(320px까지)에서 첫 줄에 로고 26px, 냉장고 버튼, 버튼 다섯 개가 넘치지 않게 여백과 간격을 줄인다. */
  @media (max-width: 400px) {
    padding: 8px 10px 0;
    column-gap: 8px;
  }
`;

const Brand = styled(Link)`
  justify-self: start;
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--primary);
  text-decoration: none;

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;

// 크리스마스 테마에서 산타 모자를 로고 왼쪽 위에 비스듬히 씌운다.
const LogoMark = styled.span`
  position: relative;
  display: flex;
`;

const LogoHat = styled(SantaHat)`
  position: absolute;
  left: -6px;
  top: -10px;
  width: 25px;
  height: 19px;
  transform: rotate(-16deg);
  pointer-events: none;
`;

const BrandName = styled.span`
  font-size: 24px;
  font-weight: 820;
  letter-spacing: -1px;

  /* 첫 줄에 브랜드 86px, 오른쪽 칸 336px(이름 58px + 냉장고 버튼 나머지 68px + 버튼 다섯 개 210px), 헤더 좌우 여백 28px, 간격 12px(합 462px)이 들어가지 않는 폭에서는 냉장고 이름을 지키려고 글자를 숨기고 로고만 남긴다. 5px은 여유로 둔다. */
  @media (max-width: 467px) {
    display: none;
  }
`;

const Menu = styled.nav`
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-width: 0;

  @media (max-width: 1210px) {
    grid-column: 1 / -1;
    grid-row: 2;
    justify-content: flex-start;
    overflow-x: auto;
    gap: 16px;
    /* 손가락·트랙패드로 밀면 되고 막대는 메뉴 밑줄과 겹쳐 보여서 숨긴다. 지금 메뉴는 위 효과가 가운데로 옮겨 준다. */
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }
`;

// NavLink는 현재 주소와 맞으면 active 클래스와 aria-current="page"를 붙인다.
// /recipes/:recipeId 같은 하위 주소에서도 상위 메뉴가 활성으로 남는다.
const MenuLink = styled(NavLink)`
  height: 100%;
  border-bottom: 2px solid transparent;
  color: var(--text-muted);
  font-size: 16px;
  font-weight: 460;
  text-decoration: none;
  padding: 0 2px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;

  &:hover,
  &.active {
    color: var(--primary);
  }

  &.active {
    border-bottom-color: var(--primary);
    font-weight: 680;
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: -2px;
  }

  @media (min-width: 1211px) and (max-width: 1246px) {
    padding: 0;
  }

  @media (max-width: 1210px) {
    height: 42px;
  }
`;

const Actions = styled.div`
  justify-self: end;
  min-width: 0;
  max-width: 100%;
  display: flex;
  align-items: center;
  gap: 6px;

  @media (max-width: 400px) {
    gap: 4px;
  }
`;

// 유통기한 알림 설정 화면으로 가는 링크. 옆의 효과음·로그아웃 버튼과 같은 모양이고, 알림 화면에 있으면 NavLink가 aria-current="page"를 붙인다.
const NotificationLink = styled(NavLink)`
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  color: var(--text);
  display: grid;
  place-items: center;

  &:hover {
    background: var(--surface-soft);
  }

  &.active {
    border-color: var(--text);
    background: var(--surface-soft);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;
