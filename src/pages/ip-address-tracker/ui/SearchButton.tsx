import { LoaderCircle } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/shared/ui/button";

const LOADING_ICON_DURATION = 0.8;

export const SearchButton = ({ pending }: { pending: boolean }) => (
  <Button
    type="submit"
    aria-label="Search"
    aria-busy={pending || undefined}
    className="h-[58px] w-[58px] shrink-0 rounded-l-none rounded-r-(--radius) bg-primary p-0 text-base text-primary-foreground hover:bg-(--primary-hover) focus-visible:ring-(--ring-on-card)"
  >
    {pending ? (
      <motion.div
        aria-hidden="true"
        animate={{ rotate: 360 }}
        transition={{
          duration: LOADING_ICON_DURATION,
          ease: "linear",
          repeat: Infinity,
        }}
      >
        <LoaderCircle />
      </motion.div>
    ) : (
      <img
        src="/ip-address-tracker/images/icon-arrow.svg"
        alt=""
        aria-hidden="true"
      />
    )}
  </Button>
);
