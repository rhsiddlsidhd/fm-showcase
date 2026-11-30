import { lazy } from "react";
import type { Units } from "../model/units";
import { ICON_DROPDOWN, ICON_UNITS } from "./assets";
import { GhostButton } from "./BareButton";
import { LazyDropdown } from "./LazyDropdown";

const UnitsMenuPanel = lazy(() =>
  import("./UnitsMenuPanel").then((module) => ({
    default: module.UnitsMenuPanel,
  })),
);

export const UnitsMenu = ({
  units,
  onChange,
}: {
  units: Units;
  onChange: (units: Units) => void;
}) => (
  <LazyDropdown
    trigger={
      <GhostButton className="flex gap-2.5 rounded-lg bg-card px-4 py-3">
        <img src={ICON_UNITS} alt="" width={16} height={16} />
        Units
        <img src={ICON_DROPDOWN} alt="" width={13} height={8} />
      </GhostButton>
    }
    panel={<UnitsMenuPanel units={units} onChange={onChange} />}
  />
);
