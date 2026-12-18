/*
 * 냉장실·냉동실·실온 구역의 순서와 이름, 색을 정한다.
 * 페이저는 이 순서대로 넘어가고, 냉장고 보드는 구역 색으로 칠한다.
 */
import type { SectionId, ZoneId } from "./fridgeTypes";

export type ZoneMeta = {
  id: ZoneId;
  title: string;
  tone: string;
};

export const zoneOrder: ZoneId[] = ["fridge", "freezer", "pantry"];

export const zoneMeta: Record<ZoneId, ZoneMeta> = {
  fridge: { id: "fridge", title: "냉장실", tone: "var(--zone-fridge)" },
  freezer: { id: "freezer", title: "냉동실", tone: "var(--zone-freezer)" },
  pantry: { id: "pantry", title: "실온", tone: "var(--zone-pantry)" },
};

export const sectionTitle: Record<SectionId, string> = {
  shelf: "선반",
  leftDoor: "왼쪽 문칸",
  rightDoor: "오른쪽 문칸",
};

export function isZoneId(value: string | null): value is ZoneId {
  return value === "fridge" || value === "freezer" || value === "pantry";
}

export type ZoneDirection = "prev" | "next";

// 페이저처럼 양 끝에서 반대쪽 끝으로 이어진다.
export function adjacentZone(zoneId: ZoneId, direction: ZoneDirection): ZoneId {
  const index = zoneOrder.indexOf(zoneId);
  const step = direction === "prev" ? zoneOrder.length - 1 : 1;
  return zoneOrder[(index + step) % zoneOrder.length];
}
