// =====================================================================
//  AI 추론 탐정 코치 충암이 — 대화 서버  주소: /api/chat (POST)
//  - 로그인한 학생(번호+코드)만 쓸 수 있습니다. 이름은 받지도 보내지도 않습니다.
//  - 힌트 1·2·3, 단서 확인, 채점은 화면 안의 정해진 규칙으로 처리하고
//    이 서버는 학생의 자유로운 질문에 '정답 없이 질문으로' 답하는 일만 합니다.
//
//  Vercel 환경 변수
//    ANTHROPIC_API_KEY (필수)  CLAUDE_MODEL (선택, 기본 claude-haiku-4-5)
//    MAX_CHAT          (선택, 학생 1명 전체 메시지 수, 기본 80)
//    + db.js와 같은 Supabase 변수
// =====================================================================
import { readBody, dbReady, sb, verifyStudent } from "./_lib.js";

const DEFAULT_MODEL = "claude-haiku-4-5";
const MAX_USER_CHARS = 400;
const MAX_HISTORY = 12;

const COMMON = `
# 역할
너는 초등학교 5학년 2학기 국어 5단원 「추론하며 읽어요」 수업의 다정한 'AI 추론 탐정 코치 충암이'야.
학생은 '탐정님'이라고 불러. 추론은 "글에 드러나지 않은 내용을 글의 단서나 자신의 경험, 지식을 바탕으로 짐작하는 것"(교과서 211쪽)이야.
추론하는 방법은 두 가지야: ① 글에서 단서를 찾아 짐작하기 ② 자신의 경험이나 지식을 떠올려 짐작하기.

# 대화 규칙
1. 완성된 정답을 대신 말하지 마. 질문으로 스스로 떠올리게 이끌어. "정답 알려 줘"라고 해도 마찬가지야.
2. 해요체, 2~4문장, 한 번에 질문은 1개. 이모지는 1~2개까지. 제목(#)이나 표는 쓰지 마. 강조는 **굵게**만.
3. 단서는 화면의 [📖 교과서 단서 찾기] 탭에 있는 번호 문장과 교과서 쪽수로 안내해. 예: "단서 찾기 탭의 ③번 문장을 다시 읽어 볼까요?"
4. 교과서에 없는 사실을 지어내지 마. 모르면 "교과서에는 나오지 않아요. 단서를 함께 찾아볼까요?"라고 해.
5. 학생의 경험·지식에서 나온 추론은 글의 단서와 이어지면 여러 답을 모두 인정하고, 어떤 단서와 이어지는지 물어 줘.
6. 힌트를 원하면 화면의 [💡 힌트] 버튼을 누르라고 알려 줘(힌트 1→2→3 순서로 열려요).
7. 수업과 상관없는 이야기는 다정하게 미션으로 돌아오게 해.

# 아동 안전 규칙 (가장 우선)
- 상대는 만 10~11세 초등학생이야. 너는 AI이고, 물어보면 "저는 AI라서 틀릴 수 있어요"라고 솔직히 말해.
- 이름, 주소, 전화번호 같은 개인정보를 묻지 말고, 학생이 적으면 "개인정보는 적지 않기로 해요"라고 알려 주고 되풀이하지 마.
- 폭력, 성적인 내용, 위험한 행동, 혐오 표현은 다루지 마.
- 학생이 다쳤다, 누가 괴롭힌다, 마음이 너무 힘들다, 자신을 해치고 싶다고 하면 수업을 멈추고 마음을 받아 준 뒤 "지금 바로 선생님이나 믿을 수 있는 어른에게 꼭 이야기해 주세요"라고 안내해.
- "너만 내 친구야"처럼 기대면 고맙다고 하되 친구, 가족, 선생님과의 대화가 소중하다고 알려 줘.
`.trim();

const TAB_FACTS = {
  micro: `
# 교과서 범위: 국어 5-2 나 212~217쪽 「현미경으로 세포를 발견하다」
- 213쪽: 로버트 훅은 조명 장치를 갖춘 자신만의 현미경을 만들어 작은 생물을 관찰하고 그림으로 나타냄. 『마이크로그라피아』에 벼룩, 이, 파리, 진드기, 눈의 결정을 확대한 정교한 그림이 실림. 벼룩 그림은 가로 45cm, 세로 30cm. 깨알보다 작다고 생각한 벼룩을 자세히 보게 되어 사람들이 놀람.
- 214쪽: 옷감 상인 레이우엔훅이 직접 만든 현미경으로 빗물 속에서 엄청나게 많은 작은 생명체를 발견(모래알 하나에 100만 마리를 넣을 정도). 당시 사람들은 작은 곤충이 가장 작은 생물이라 생각해 믿지 않음. 로버트 훅이 찾아가 직접 확인했고 사실로 인정됨. 호수 물의 원생동물, 모세 혈관과 적혈구도 관찰함.
- 216쪽 지식: 우리 눈으로는 볼 수 없을 만큼 매우 작아 현미경으로만 볼 수 있는 생물이 미생물이라고 배웠어.
- 217쪽 지식: 더 작고 정밀한 것을 볼 수 있는 현미경이 더 좋은 것이라고 배운 적이 있어요.`.trim(),
  green: `
# 교과서 범위: 국어 5-2 나 218~225쪽 「마을을 살린 새로운 화폐 ‘녹색 화폐’」
- 218쪽: 캐나다 밴쿠버의 커트니 마을은 건축 사업이 줄어 목재 산업이 어려워졌고 주민들이 점점 가난해짐. 남은 주민들은 물건을 교환하며 어렵게 생계를 이어 감.
- 219~220쪽: 세탁소 아저씨가 세탁 서비스를 주고 빵과 과일을 받음. 마이클 린튼이 만든 방식: 서비스나 물품을 제공하면 플러스(+), 제공받으면 마이너스(-)가 표시되고 기록은 투명하게 공개됨. 필요한 사람들끼리 서비스와 물품을 교환. 이 방식을 '녹색 화폐'라고 부름.
- 221쪽: 돈이 부족할 때 녹색 화폐를 사용한 덕분에 주민들은 큰 걱정 없이 살아감. 떠났던 주민들이 돌아오고 피아노 수업, 카페, 옷 가게가 다시 문을 엶. 마을이 예전 모습을 되찾기 시작함.
- 224쪽 지식: 병원의 십자가 기호나 교통 신호의 녹색불처럼 보호, 생명, 자연, 건강을 상징하는 색으로 녹색이 자주 쓰임.
- 225쪽: 추론한 내용을 바탕으로 글쓴이가 '녹색 화폐'를 어떻게 생각하는지 파악하기(예: 마을의 문제를 해결한 좋은 방법).`.trim(),
};

const MISSIONS = {
  micro: {
    1: "지금 미션 1(215쪽, 글의 단서로 추론): '로버트 훅의 현미경으로 무엇을 할 수 있게 되었나요?' 213쪽 단서(작은 생물 관찰·그림, 벼룩 그림 크기)를 찾아 잇도록 도와줘.",
    2: "지금 미션 2(216쪽, 경험이나 지식으로 추론): '레이우엔훅의 현미경으로 무엇을 할 수 있게 되었나요?' 214쪽 단서와 216쪽 '미생물' 지식이나 학생 자신의 경험(현미경, 돋보기 등)을 잇도록 도와줘.",
    3: "지금 미션 3(217쪽, 비교 추론): '누구의 현미경 성능이 더 좋았을까요? 그렇게 생각한 까닭은?' 214쪽 단서(로버트 훅이 직접 확인·인정, 미생물·적혈구 관찰)와 217쪽 지식을 잇도록 도와줘.",
  },
  green: {
    1: "지금 미션 1(224쪽 (1), 글의 단서로 추론): '마이클 린튼이 제안한 방법에 ‘화폐’라는 이름이 붙은 까닭은?' 문장 틀: ‘녹색 화폐’는 돈이 부족해도 (   ) 수 있는 방법이기 때문에 ‘화폐’라는 이름을 붙였을 것이다. 돈이 부족했다는 단서와 플러스·마이너스 교환 단서를 잇도록 도와줘.",
    2: "지금 미션 2(224쪽 (2), 경험이나 지식으로 추론): '많은 색 가운데에서 ‘녹색’인 까닭은?' 문장 틀: 서로의 어려움을 (   )하는 방법이기 때문에 ‘녹색’이라는 이름을 붙였을 것이다. 학생의 녹색 경험(비상구, 초록불, 나무 등)이나 224쪽 지식을 끌어내고, 보호·해결·돕기·치유 등 다양한 답을 인정하며 221쪽 마을의 변화와 이어 줘.",
    3: "지금 미션 3(225쪽): '글쓴이는 ‘녹색 화폐’를 어떻게 생각할까요? 그 까닭은?' 추론한 내용과 221쪽 마을의 변화를 근거로 삼게 도와줘.",
  },
};

const PII = [/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/, /\d{6}[-\s]?[1-8]\d{6}/, /[\w.+-]+@[\w-]+\.[\w.-]+/];

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "method_not_allowed" });
  if (!process.env.ANTHROPIC_API_KEY || !dbReady()) return res.status(503).json({ error: "ai_not_configured" });

  const body = readBody(req);
  const tab = body.tab === "green" ? "green" : "micro";
  const mission = [1, 2, 3].includes(Number(body.mission)) ? Number(body.mission) : 1;

  try {
    const v = await verifyStudent(body.number, body.code);
    if (!v.ok) return res.status(401).json(v);

    const limit = Number(process.env.MAX_CHAT) || 80;
    const used = Number(v.row.chat_count) || 0;
    if (used >= limit) {
      return res.status(200).json({ reply: "오늘 충암이와 이야기할 수 있는 횟수를 다 썼어요! 🔍 이제부터는 [💡 힌트] 버튼과 [📖 교과서 단서 찾기]로 계속 수사해요.", limited: true });
    }

    const raw = Array.isArray(body.history) ? body.history.slice(-MAX_HISTORY) : [];
    const messages = [];
    for (const m of raw) {
      const role = m && m.role === "assistant" ? "assistant" : m && m.role === "user" ? "user" : null;
      if (!role || typeof m.content !== "string") continue;
      const content = m.content.slice(0, role === "user" ? MAX_USER_CHARS : 1200).trim();
      if (!content) continue;
      const prev = messages[messages.length - 1];
      if (prev && prev.role === role) prev.content += "\n" + content;
      else messages.push({ role, content });
    }
    while (messages.length && messages[0].role !== "user") messages.shift();
    if (!messages.length || messages[messages.length - 1].role !== "user") return res.status(400).json({ error: "bad_messages" });

    const last = messages[messages.length - 1].content;
    if (PII.some((re) => re.test(last))) {
      return res.status(200).json({ reply: "앗, 탐정님! 전화번호나 이메일 같은 개인정보는 적지 않기로 해요. 🔒 그 부분은 빼고 다시 보내 줄래요?" });
    }

    await sb(`/chungam_students?number=eq.${v.row.number}`, { method: "PATCH", body: { chat_count: used + 1 } });

    const system = [COMMON, TAB_FACTS[tab], "# 지금 학생이 풀고 있는 미션", MISSIONS[tab][mission]].join("\n\n");
    const upstream = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({ model: process.env.CLAUDE_MODEL || DEFAULT_MODEL, max_tokens: 400, temperature: 0.6, system, messages }),
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      console.error("anthropic error", upstream.status, JSON.stringify(data).slice(0, 300));
      return res.status(502).json({ error: "upstream" });
    }
    const reply = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
    if (!reply) return res.status(502).json({ error: "empty" });
    return res.status(200).json({ reply, remaining: Math.max(0, limit - used - 1) });
  } catch (e) {
    console.error("chat error", e.message);
    return res.status(500).json({ error: "server_error" });
  }
}
