import type { ComponentProps } from "react";
import { Link } from "react-router";
import { motion, useReducedMotion } from "motion/react";
import { Badge } from "@/shared/ui/badge";
import type { Challenge } from "../model/challenge";
import { challengePath } from "../model/challenge-path";
import {
  CARD_FLOAT_DURATION,
  CARD_FLOAT_EASE,
  CARD_FLOAT_Y,
  CARD_SHEEN_POSITIONS,
} from "./card-motion";

interface ChallengeCardProps {
  challenge: Challenge;
}

const ChipBadge = ({
  className = "",
  ...props
}: Omit<ComponentProps<typeof Badge>, "variant">) => (
  <Badge
    variant="secondary"
    className={`h-auto rounded-[999px] px-2.5 py-1 tracking-[0.06em] uppercase ${className}`}
    {...props}
  />
);

// 링크는 제목 글자만 감싸 링크 이름이 보이는 글자와 같다(WCAG 2.5.3).
// 링크의 ::after가 카드 전체를 덮어 카드 어디를 눌러도 이동하고, 포커스 표시와 강조는 카드가 그린다.
export const ChallengeCard = ({ challenge }: ChallengeCardProps) => {
  const shouldReduceMotion = useReducedMotion();
  return (
    <motion.article
      // 카드 높이가 포커스 표시 여유를 포함해 화면 높이를 넘지 않도록 폭을 제한한다.
      className={`relative isolate mx-auto flex aspect-(--card-aspect-ratio) w-full max-w-[calc((100dvh-2*(var(--focus-offset)+var(--focus-width)))/var(--card-height-ratio))] flex-col gap-(--card-content-gap) overflow-hidden rounded-(--card-radius) border border-(--card-border-color) bg-(--card-surface) bg-(image:--card-texture) bg-size-(--card-texture-size) p-(--card-padding) text-card-foreground shadow-(--card-shadow) outline-offset-(--focus-offset) outline-ring backdrop-filter-(--card-backdrop-filter) before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-(--card-noise-color) before:[mask-image:var(--card-noise)] before:[mask-size:var(--card-noise-size)] has-[a:focus-visible]:outline-(length:--focus-width) has-[a:is(:hover,:focus-visible)]:bg-(--card-highlight-surface)`}
      animate={
        shouldReduceMotion
          ? { y: 0, backgroundPosition: CARD_SHEEN_POSITIONS[0] }
          : { y: CARD_FLOAT_Y, backgroundPosition: CARD_SHEEN_POSITIONS }
      }
      {...(shouldReduceMotion
        ? {}
        : {
            transition: {
              duration: CARD_FLOAT_DURATION,
              ease: CARD_FLOAT_EASE,
              repeat: Infinity,
              repeatType: "loop",
            },
          })}
    >
      <h2 className="line-clamp-2 font-heading text-xl font-bold tracking-[-0.015em]">
        <Link
          to={challengePath(challenge.slug)}
          className="outline-none after:absolute after:inset-0 after:rounded-(--card-radius)"
        >
          {challenge.title}
        </Link>
      </h2>
      <ChipBadge className="self-start">{challenge.difficulty}</ChipBadge>
      <ul className="flex flex-wrap gap-2">
        {challenge.stack.map((stack) => (
          <li key={stack}>
            <ChipBadge>{stack}</ChipBadge>
          </li>
        ))}
      </ul>
      <p className="line-clamp-3 text-muted-foreground">
        {challenge.description}
      </p>
    </motion.article>
  );
};
