import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuRadioGroup,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { IMPERIAL, isImperial, METRIC, type Units } from "../model/units";
import { ICON_DROPDOWN, ICON_UNITS } from "./assets";
import { GhostButton } from "./BareButton";
import { MenuItem, MenuLabel, MenuPanel, MenuRadioItem } from "./Menu";

const UnitGroup = <K extends keyof Units>({
  label,
  unit,
  units,
  onChange,
  options,
}: {
  label: string;
  unit: K;
  units: Units;
  onChange: (units: Units) => void;
  options: [value: Units[K], text: string][];
}) => (
  <DropdownMenuGroup>
    <MenuLabel>{label}</MenuLabel>
    <DropdownMenuRadioGroup
      value={units[unit]}
      onValueChange={(value) => {
        // 라이브러리는 값을 any로 넘긴다. 이 그룹의 선택지 중 하나일 때만 반영한다.
        const option = options.find(([optionValue]) => optionValue === value);
        if (option) onChange({ ...units, [unit]: option[0] });
      }}
    >
      {options.map(([optionValue, text]) => (
        <MenuRadioItem key={optionValue} value={optionValue} closeOnClick>
          {text}
        </MenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  </DropdownMenuGroup>
);

export const UnitsMenu = ({
  units,
  onChange,
}: {
  units: Units;
  onChange: (units: Units) => void;
}) => {
  const imperial = isImperial(units);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <GhostButton className="flex gap-2.5 rounded-lg bg-card px-4 py-3" />
        }
      >
        <img src={ICON_UNITS} alt="" width={16} height={16} />
        Units
        <img src={ICON_DROPDOWN} alt="" width={13} height={8} />
      </DropdownMenuTrigger>
      <MenuPanel align="end">
        <MenuItem onClick={() => onChange(imperial ? METRIC : IMPERIAL)}>
          {imperial ? "Switch to Metric" : "Switch to Imperial"}
        </MenuItem>
        <UnitGroup
          label="Temperature"
          unit="temperature"
          units={units}
          onChange={onChange}
          options={[
            ["celsius", "Celsius (°C)"],
            ["fahrenheit", "Fahrenheit (°F)"],
          ]}
        />
        <DropdownMenuSeparator />
        <UnitGroup
          label="Wind Speed"
          unit="wind"
          units={units}
          onChange={onChange}
          options={[
            ["kmh", "km/h"],
            ["mph", "mph"],
          ]}
        />
        <DropdownMenuSeparator />
        <UnitGroup
          label="Precipitation"
          unit="precipitation"
          units={units}
          onChange={onChange}
          options={[
            ["mm", "Millimeters (mm)"],
            ["in", "Inches (in)"],
          ]}
        />
      </MenuPanel>
    </DropdownMenu>
  );
};
