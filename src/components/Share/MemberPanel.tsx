/*
 * 냉장고를 함께 쓰는 멤버 카드다.
 * 맨 위 줄에 초대 코드 영역을 두고, 그 아래에 멤버 목록을 보여 준다.
 * 주인 넘기기·내보내기·나가기는 되돌리기 어려워서 화면 맨 아래 위험 구역(DangerZone)에 따로 둔다.
 */
import type { ReactNode } from "react";
import styled from "@emotion/styled";
import type { MemberRole } from "../../api/fridge";
import type { FridgeMember } from "../../api/fridgeShare";
import Chip from "../Common/Chip";
import { Avatar, PanelTitle, RoleTag, SidePanel, getAvatarTone } from "./shareStyles";

type MemberPanelProps = {
  members: FridgeMember[];
  // 멤버 목록 위에 넣을 초대 코드 영역
  invite: ReactNode;
};

const roleLabel: Record<MemberRole, string> = {
  OWNER: "주인",
  MEMBER: "멤버",
};

function MemberPanel({ members, invite }: MemberPanelProps) {
  return (
    <SidePanel aria-labelledby="share-member-title">
      {/* 내보낸 멤버 줄이 사라지면 위험 구역이 포커스를 이 제목으로 옮긴다. */}
      <PanelTitle id="share-member-title" tabIndex={-1}>
        멤버 <Count>{members.length}</Count>
      </PanelTitle>

      {invite}

      <List aria-label="멤버 목록">
        {members.map((member) => {
          return (
            <li key={member.userId}>
              <Row>
                <Avatar aria-hidden="true" $tone={getAvatarTone(member.nickname)}>
                  {member.nickname.slice(0, 1)}
                </Avatar>
                <Name>
                  <span>{member.nickname}</span>
                  {member.isMe && <MeTag size="sm">나</MeTag>}
                  <RoleTag size="sm" $owner={member.role === "OWNER"}>{roleLabel[member.role]}</RoleTag>
                </Name>
              </Row>
            </li>
          );
        })}
      </List>
    </SidePanel>
  );
}

export default MemberPanel;

const Count = styled.span`
  color: var(--text-subtle);
`;

const List = styled.ul`
  list-style: none;
  border-top: 1px solid var(--border);
  padding: 8px 20px 12px;
  display: grid;
`;

const Row = styled.div`
  padding: 10px 0;
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
`;

const Name = styled.p`
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 16px;
  line-height: 24px;
  font-weight: 600;

  span:first-of-type {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

// 닉네임과 붙어 이름처럼 읽히지 않게 작은 테두리 칩으로 둔다.
const MeTag = styled(Chip)`
  flex: none;
`;
