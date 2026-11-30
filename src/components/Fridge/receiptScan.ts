/*
 * 냉장고 화면과 영수증 모달이 함께 쓰는 영수증 사진 검사와 읽기 요청이다.
 * 컴포넌트 파일에서 함수를 함께 내보내면 Fast Refresh가 동작하지 않아 따로 둔다.
 */
import { ApiError, NETWORK_ERROR } from "../../api/client";
import { getMyFridge } from "../../api/fridge";
import { scanReceipt, type ScannedReceiptItem } from "../../api/receipt";

// 고를 수 있는 사진 형식이다. 서버(Claude API)는 HEIC·HEIF를 받지 않아서, HEIC는 브라우저에서 JPG로 바꿔 보낸다.
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const HEIC_TYPES = ["image/heic", "image/heif"];
const HEIC_EXTENSIONS = ["heic", "heif"];
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
// 서버는 Claude API 한도(사진 하나 base64 5MB, 원본 약 3.75MB)에 맞춰 큰 WEBP를 거절하므로, 이보다 크면 JPG로 줄여 보낸다.
const SEND_IMAGE_BYTES = 3.5 * 1024 * 1024;
// 영수증은 긴 변이 이 정도면 글자를 충분히 읽을 수 있다. 휴대폰 사진(4000px 안팎)은 줄여서 보낸다.
const MAX_IMAGE_SIDE = 2560;
const SHRUNK_IMAGE_QUALITY = 0.9;

// HEIC 형식을 모르는 브라우저에서도 사진 고르기 창에 HEIC 파일이 보이도록 확장자를 함께 적는다.
export const RECEIPT_IMAGE_ACCEPT = [...IMAGE_TYPES, ...HEIC_EXTENSIONS.map((extension) => `.${extension}`)].join(",");

export type ReceiptScanResult =
  | { status: "error"; message: string }
  | { status: "done"; fridgeId: number; items: ScannedReceiptItem[] };

// 모달은 id가 바뀔 때마다 처음(읽는 중) 상태로 다시 그린다.
export type ReceiptScan = {
  id: number;
  result: Promise<ReceiptScanResult>;
};

const serverMessageCodes = [
  "INVALID_RECEIPT_IMAGE",
  "RECEIPT_NOT_RECOGNIZED",
  "IMAGE_TOO_LARGE",
  "RECEIPT_IMAGE_TOO_LARGE",
  "FRIDGE_NOT_FOUND",
  "TOO_MANY_REQUESTS",
  "RECEIPT_SCAN_FAILED",
  "AI_QUOTA_EXCEEDED",
  NETWORK_ERROR,
];

let nextScanId = 1;

function getScanErrorMessage(error: unknown) {
  // 서버가 보낸 문구로 무엇이 문제인지(사진 형식·크기, 요청·AI 사용 한도, 읽기 실패) 알려 준다.
  if (error instanceof ApiError && serverMessageCodes.includes(error.code)) return error.message;
  return "영수증을 읽지 못했어요. 잠시 후 다시 시도해 주세요.";
}

// 일부 브라우저는 HEIC·HEIF 사진의 형식(type)을 비워 두므로 확장자로 채운다.
// 서버도 형식으로 사진을 거르기 때문에 채운 파일을 그대로 보낸다.
function withImageType(file: File) {
  if (file.type) return file;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!HEIC_EXTENSIONS.includes(extension)) return file;
  return new File([file], file.name, { type: `image/${extension}`, lastModified: file.lastModified });
}

// 큰 사진은 올리는 데 오래 걸리고 AI가 읽는 데도 오래 걸려, 긴 변을 줄인 JPG로 바꿔 보낸다.
// HEIC는 크기와 상관없이 JPG로 바꾼다. 브라우저가 열지 못하는 사진은 null을 돌려준다(크롬의 HEIC 등).
async function shrinkImage(file: File) {
  const isHeic = HEIC_TYPES.includes(file.type);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return isHeic ? null : file;
  }

  try {
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
    if (!isHeic && scale === 1 && file.size <= SEND_IMAGE_BYTES) return file;

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    // 투명한 부분이 있는 PNG를 JPG로 바꾸면 검게 칠해지므로 흰 바탕을 먼저 깐다.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", SHRUNK_IMAGE_QUALITY));
    if (!blob) return isHeic ? null : file;
    if (!isHeic && blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]*$/, "") || "receipt";
    return new File([blob], `${name}.jpg`, { type: "image/jpeg", lastModified: file.lastModified });
  } finally {
    bitmap.close();
  }
}

async function readReceipt(original: File): Promise<ReceiptScanResult> {
  const typed = withImageType(original);
  if (!IMAGE_TYPES.includes(typed.type)) return { status: "error", message: "JPG, PNG, WEBP, HEIC 사진만 올릴 수 있어요." };
  const file = await shrinkImage(typed);
  if (!file) return { status: "error", message: "이 브라우저에서는 HEIC 사진을 열 수 없어요. JPG로 바꿔 올려 주세요." };
  // 서버의 크기 제한을 크게 넘으면 오류 응답 없이 연결이 끊길 수 있어 보내기 전에 거른다.
  if (file.size > MAX_IMAGE_BYTES) return { status: "error", message: "사진은 10MB까지 올릴 수 있어요." };

  try {
    const fridge = await getMyFridge();
    if (!fridge) return { status: "error", message: "연결된 냉장고가 없어요." };
    const items = await scanReceipt(fridge.id, file);
    return { status: "done", fridgeId: fridge.id, items };
  } catch (error) {
    return { status: "error", message: getScanErrorMessage(error) };
  }
}

// 사진을 고른 이벤트에서 바로 요청을 보낸다. 모달의 effect에서 보내면 Strict Mode에서 AI를 두 번 부른다.
// 실패해도 던지지 않고 모달이 보여 줄 결과로 바꿔 돌려준다.
export function startReceiptScan(file: File): ReceiptScan {
  return { id: nextScanId++, result: readReceipt(file) };
}
