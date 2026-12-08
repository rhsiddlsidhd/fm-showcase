import { expect, test } from "@playwright/test";

// 카드의 부유 애니메이션은 검증 대상이 아니다. 움직임이 없는 상태에서 링크를 누른다.
test.use({ reducedMotion: "reduce" });

test("쇼케이스에 Multi-step form 카드가 난이도·기술 태그·한 문장 설명과 함께 보인다", async ({
  page,
}) => {
  await page.goto("/");

  const card = page.getByRole("article").filter({
    has: page.getByRole("link", { name: "Multi-step form", exact: true }),
  });
  await expect(card).toBeVisible();
  // 난이도는 챌린지 자료(.challenge/multi-step-form-main/AGENTS.md)의 Advanced다.
  await expect(card.getByText("Advanced", { exact: true })).toBeVisible();
  // 설계는 태그 조합과 설명 문구를 고정하지 않는다.
  const technologyTag = card.getByRole("listitem").first();
  await expect(technologyTag).toBeVisible();
  await expect(technologyTag).toHaveText(/\S/);
  const description = card.getByRole("paragraph");
  await expect(description).toBeVisible();
  await expect(description).toHaveText(/^[^.!?。]*[가-힣][^.!?。]*[.!?。]$/);
});

test("쇼케이스에서 Multi-step form 카드 링크를 누르면 개인 정보 단계 제목이 보인다", async ({
  page,
}) => {
  await page.goto("/");

  await page
    .getByRole("link", { name: "Multi-step form", exact: true })
    .click();

  await expect(page).toHaveURL(/\/multi-step-form$/);
  await expect(
    page.getByRole("heading", { name: "Personal info", exact: true }),
  ).toBeVisible();
});
