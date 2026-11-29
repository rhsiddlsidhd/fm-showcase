import type { Challenge } from "../model/challenge";
import { ChallengeCard } from "./ChallengeCard";
import { EmptyChallengeCard } from "./EmptyChallengeCard";

interface ChallengeRailProps {
  challenges: readonly Challenge[];
}

export const ChallengeRail = ({ challenges }: ChallengeRailProps) => (
  <ul
    // 768px 미만에서 카드 2장이 한 번에 보이지 않도록 목록의 보이는 폭을 제한한다(max-w-96).
    className="mx-auto flex w-full max-w-96 snap-x snap-mandatory scroll-px-(--rail-inset) gap-5 overflow-x-auto p-(--rail-inset) md:grid md:max-w-none md:snap-none md:grid-cols-2 md:overflow-visible md:p-0 lg:grid-cols-3"
    // 포커스는 카드 제목 링크가 받는다. 카드 전체와 포커스 표시가 보이도록 그 카드의 목록 항목을 스크롤한다.
    // 격자(md 이상)에서 카드 높이는 포커스 표시 여유만 남기고 화면 높이에 맞춰지므로, 스크롤 여백도 그 여유만 둔다.
    onFocus={(event) =>
      (event.target.closest("li") ?? event.target).scrollIntoView({
        block: "nearest",
        inline: "nearest",
      })
    }
  >
    {challenges.length === 0 ? (
      <li className="w-(--card-width) flex-none md:w-full">
        <EmptyChallengeCard />
      </li>
    ) : (
      challenges.map((challenge) => (
        <li
          key={challenge.slug}
          className="w-(--card-width) flex-none snap-start scroll-my-(--rail-inset) md:w-full md:snap-align-none md:scroll-my-[calc(var(--focus-offset)+var(--focus-width))]"
        >
          <ChallengeCard challenge={challenge} />
        </li>
      ))
    )}
  </ul>
);
